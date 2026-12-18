# Changelog

What changed in Brainrot Games Maker, newest first. Every push to `main` is released as a numbered version
(`vX.Y.Z`, from 1.0.0 on: see "Versions and releases" in docs/development.md), whose release notes are the lines it adds here;
entries are grouped by the day they were pushed (Pacific time, PST/PDT). Each entry names the commits
it covers, so it also serves as the readable record where a commit title says little (see
[Notes on the history](#notes-on-the-history)).

How to add to it: commit the line with the change (or the merge that brings it in) under a heading written exactly
`## Unreleased` at the top (add it if missing: the stamp removes it), then `### Added`, `### Changed`, `### Fixed` or
`### Removed`, in plain words for the people who make and host games. Once the commit hashes are known, add them to the
line. When pushing, run `node scripts/version.mjs stamp`, which moves the Unreleased lines under the day's heading
(Pacific time), and commit that with the hashes as `Changelog: …`.

## Unreleased

### Changed

- Phone buzzers: ⬛ Be right back shows the QR code with the join code and the link, as the join screen does, not the code and link alone. With a banner over it the card is a little smaller so it all fits. (bad7d31)

## 2026-12-17

### Added

- Board game: **Move by** in the turn box while you host. Change what the round moves by in the middle of the game: this game's saved dice, the standard dice (d4 to d100, 2d6), your own (✎ Type your own dice…, like 3d4), one space a turn, or one of the game's wheels. It counts from the next roll to the end of the round, tonight only; Ctrl+Z takes it back, and 💾 Keep for next time (in ✎ Edit board) keeps it in the game with the board. Shift+D opens it (Esc hands the keys back to the show); the stage's right-click menu has 🎲 Move by…. (0301e9c, 3b51513, 4f8548d, da895ea, 02c94a1, 3e52b85, 28cbfca, da5267b, 60837b9, d61c452)
- Partner clues: **The guessers buzz in on their phones** (▸ More rules). Once the countdown starts, the buzzers open for the guessers only (or on your key, U); Enter if whoever buzzed is right, Shift+Enter if they're wrong. Without phones, pick who answers by their number. The 🤝 box says where the buzzers are. (0fc6e14, 3c99254, edb85c4, c963cfc, b970920, 7706acd, 6a5decf, 20faa5b, 2aa36a3, 33eff43)
- Partner clues: **a race** (Who describes: nobody). The picker against everyone else, partners the wheel picks, or two teams: nobody describes, everyone buzzes, and the side of whoever gets it wins. When a side gets it, each of them scores in full, they split it, or only whoever answered scores. (0fc6e14, 18c0616, 3c99254, db08c70, c4166fd, 8ec9d6a, 301aee7)
- Partner clues: **A wrong guess costs** a share you set for the clue, taken only from whoever guessed, who can't guess again; the describer loses only if nobody gets it. (0fc6e14, 18c0616)
- Partner clues: **The guessers lose together**. Every wrong guess costs each of the guessers, and the clue goes on until all of them have guessed or passed. Guessers can Pass from their phones on a clue that buzzes. (0fc6e14, 18c0616, edb85c4)
- Partner clues: **each for themselves** now also works with partners the wheel picks, so a selection of the others races to guess (or each describes) and the rest watch. (4c4bd5f, a7386d7)
- Phone buzzers: **a pass can be final**. A new rule in ⚖ Game rules, "📱 A pass is final (no taking it back)", ticked in every new game: a player who taps Pass is out of that clue, and the button says so ("Pass (final): I’m out of this one"). Games you already saved keep the take-back until you tick it. You can change it live, and Ctrl+Z takes that back. (698426f, 85016e3, 5fb0d24, a4da643)
- Phone buzzers: **everyone sees who passed**. Every phone has a line under Pass ("Passed 3 of 8: you, Bob, Cat"), the stage says "⏭ Passed" with their names while the clue is open (and "⏭ Everyone passed"), and a passed player's plate wears ⏭ in the scores window. (698426f, a4da643, 5167700, 4d10ad0)
- Phone buzzers: **↩ Take back Ann’s pass** on a player's right-click menu, for the host, whether passes are final or not: their phone can buzz again. (698426f, eae6133)
- Stage: a video file can go on the stage during a game, as a picture can. Drop it on the stage, copy the file and press Ctrl+V, or right-click the stage for 🎞️ Video here…. It goes on at its own shape, paused on its first frame: Space plays it while it's picked, and its Stage video row in Playing now has the rest. Cover it, pin it to every screen, resize it and turn it as a picture. (5a76f9a, b6e89eb, 4997a84, cf20264, 6da813e, be21df0)

### Changed

- Board game editor: Move by is one list in place of a list and a Dice text box: this game's dice, the standard dice, ✎ Type your own dice…, one space a turn, the wheels, ＋ Add dice… and ＋ Add wheel…. Typed dice are checked before they are used (half-typed text is never saved as the round's dice), and every change is its own step for Ctrl+Z. (0301e9c, 258b8ee)
- Board game: Shift+D no longer rolls (it opens Move by); D rolls as before. (3e52b85)
- 🎲 Dice: dice it can't read are refused with "Use dice like d20 or 2d6: 1–20 dice of 2–1000 sides". (0301e9c)
- Adventure, one window: the round's box uses the panel's whole width, the pad and the map stand beside the top row at the box's full height, and the players' chips and the Objects here line fold what doesn't fit behind “＋N more ▾” instead of scrolling. A chip keeps its name and score. (9a11b58, 4ceb125, 7914fbb, 61ccc77, 0d0b3ed)
- Adventure: an object's card opens over the whole box and the tools row (with the audience window, over the host notes under the stage), wide and short: Hide, Make it a token and Remove are on its top row, and Compare opens from ⚖ Compare. (351f660, 1a5866c)
- Adventure: the selection line says how many are selected (“Selected: 3 players · 1 object”; the names are in its tooltip), the screen's and the round's notes open whole from 📝 Notes, and a screen picked on the minimap gets its buttons on a row of their own, its name whole. (4186f66)
- A “Host picks who” button names two players at most (“→ Ann, Bob +6”); its tooltip names them all. (6852a80)
- Right-click menus: one too tall for its room is laid out in two or three columns instead of scrolling (← → move between them), a long line wraps instead of ending in “…”, and a menu the window can hold whole goes over the pointer rather than scroll. (1aa3dd2, 1ea566d)
- 💠 New token: one row where there's the width, and in the 🏦 Bank in one window it takes the list's place while it's open. (782f8a4)
- Sheets: a player with no stats has their tokens across the whole of 📺 their sheet. (21e7c1d)
- Phone buzzer on a computer, or on a tablet on its side: the buzzer is on the right and the question, its answer, the cards and the name and score are on the left, at any window size. A big window no longer stacks them in a narrow column that scrolled, a tablet on its side no longer scrolls, and the question's side is wider (the page up to 1280 px across, in the middle of a very large screen). Phones, upright or on their side, are as before. (16e3339)
- Phone buzzer in a tall window (820 px or more) with the question beside the buzzer: Pass and "Press Space to buzz" are under the buzzer, as they are on a phone, and BUZZ! doesn't move for them. In a shorter window they stay beside it. (d17d73b)
- Phone buzzer: ＋ Pick any color opens at the bottom left on a computer and on a tablet on its side, so the whole buzzer shows the colour as it moves. (16e3339)
- Phone buzzers: a describer's phone says "You're describing!" while the guessers' buzzers are open, not "You're not in this one" (reload a phone page that was already open). (d9f3296)
- The buzzer server needs this update for final passes, who passed and ↩ Take back: on an older one players can still take a pass back, phones don't list who passed, and ↩ Take back is greyed (⚖ Game rules says so). (698426f, 5fb0d24)
- Playing now: a video or sound you put on the stage reads Stage video or Stage sound. Space, ← → and M go to the slide's own video first, unless the stage one is picked. (300e84e)
- A video on the stage is where you left it, paused, when its screen comes back (and after Undo and Redo), not back at its start. (800f666)

### Fixed

- Adventure: with wider fonts (Linux's), the one-window 🏦 Bank's ＋ New token… box keeps its two ticks on one line, so the Bank's menu no longer scrolls with eight players at 1280×720. (8ef833d)
- Adventure: the host box no longer scrolls sideways: not by the 2 px it always did, not when an object's card had several players picked, and not in the host notes under the stage with the audience window. (c3a250a, ba49d90)
- Adventure, one window: the map is no longer cut at the box's foot at 1280×720, and the Objects here line and ✎ Improvise are no longer under the fold with eight players. (4ceb125, 7914fbb)
- The full map's screen names take two lines before they are cut. (c3a250a)
- Players: 👥 Their sheet (I) opens 👥 Players at that player’s row in one window. It used to open scrolled to the wrong place, with the player asked for out of sight. ✎ Rename… and a game with no tokens the same. (d2b991a, 1adaa35)
- Bank: ＋ New token… brings the 💠 New token box into view when the Bank is scrolled down, so the name you type is in sight; a question the Bank asks and “… is ready: click who gets it” the same. (d625895)
- Sheets: 📺 Show their sheet (Shift+I) no longer cuts off a player’s tokens. With many, they go into columns and smaller lines so all of them show; past what fits at the smallest size, the last line says “+N more”. (21e7c1d, 3031be4)
- A phone with a keyboard no longer says "Press Space to buzz" after its player passed and Pass can't be pressed. (a4da643)
- Playing now: a video or sound file this browser can't play says so, with no Open link button that did nothing. (8652053)

## 2026-12-13

### Added

- Shared Lists: Score distribution, a chart of how each account scores: its scores counted as bars, and over them the curve of the distribution that fits them best, every account on one plot in its own colour. Bars and Curves put either away. The accounts under the plot are its switches: click one to hide it or show it (Shift-click: it alone), point at one to bring it to the front. Each says which distribution was chosen (of Gaussian, Student’s t, skew-normal, beta and gamma, by AICc), its parameters, and whether it fits, is close or is rough (a chi-square test; a rough curve is dashed). An account with under 10 scores, every score the same or only two different scores gets its bars and a line saying why it has no curve. (e9bcf42)
- Shared Lists: On their own scales, a chart that measures each score from its own account’s usual (its mean, in its standard deviations), so a 7 from a harsh account and a 9 from a kind one can be the same praise. A grid says how far each two accounts agree on what both scored (100% the same, 0% unrelated, below 0 opposite); a square opens their titles, each where the one puts it (under, at or over its usual) and where the other does, as a plot and as a list, furthest apart first. (e9bcf42)

### Fixed

- Shared Lists: going back to all the charts (Esc) from a chart shown alone, just after clicking one of its squares, no longer throws an error in the page: the square's tip was put away in the middle of the page's own update. (e848df1)

## 2026-12-12

### Added

- Shared Lists: it says when a newer version with changes to it is out, under the header, with what changed (it checks when it starts and every hour; ⓘ About can turn that off). The desktop app updates itself in place: ⬆ Update checks the download is signed by the project, keeps the comparison and restarts. The page offers the new file to download. (0309786, 893ea4b, baa47b7)
- Shared Lists: ⓘ About, beside its name: the version, Check for updates and what’s new. (893ea4b)
- In a show, 💠 Make it a token… is on two more kinds of thing viewers can see: an adventure screen's picture or words that have no name (right-click it; made a token, it stays on the map, as scenery, while an object with a name leaves it), and in a board game a space (the box starts with its picture or emoji and its name) and a picture or words on the board. Nothing hidden offers it. (ff20f67, 109a042)
- Any button can need a token ("Go through: needs 🗝 Old key"), one the players hold, with a tick to use it up: it runs for whoever holds it (the one holder among those it's for, else among everyone on the screen; in a board game only the one it names, the selected player or whose turn it is), its card asks which when two do (a button for Everyone or The party goes to them all, and the one picked pays), and "Nobody here holds 🗝 Old key" offers Run it anyway (or Shift+click, on a board game's space, zone and move buttons too). A door never moves anyone while it asks. The step says "Bob uses 🗝 Old key: …". In a board game ▶ Run all and the blue button run none of a list while a token stops one of it, and with Spaces act by themselves that list waits on the blue button. In one window a 🔒 token is "a token" there and nothing says who holds one, its tooltip included. (5cd07ed, ba42550, d58bb09, 94d6a08)
- Board game: reaching the finish shows "🏁 Ann wins the race" on the stage, in the winner's colour, and the round's way out (Next: … ▶ or 🏆 Results ▶) wears the ring. It stays a click: the blue button's first press after the win says where to click, and a second press plays on. (6fd7d8b)
- Board game: at a fork the ways are lit on the stage (for viewers too) and an arrow key picks the way that lies that way; each way's button shows its arrow (← Shop · → Again). On a one-space board, a turn with more than one way on is picked the same way (its buttons show their arrows too). An arrow no way lies along says "No way lies that way". (0eb5c10, 19a7f51)
- Editor: 💠 Make this a token… on any picture or text box of a tile or an adventure screen makes a token from it in one small box (its name, its look, one of a kind, on the plates, 🔒 host only), and the thing gives it: a prize on a tile, a pile on a screen. A text box's words start its name; a file's name never does. Words as a token's pile or prize reads ("🪙 Gold", "💠 Peach") are that token's name, so the box uses it rather than making a second. On a tile, the box opens scrolled into sight. (36db934, 3a46d1d, fc156e4)
- Editor: every list of tokens ends with ＋ New token… (a button's 💠 Give or take tokens, a 🎁 reward's, a pile's token, a shop's ＋ Add token to sell ▾), made in place and picked; 💠 Tokens & stats' ＋ Add a token is ＋ New token…, the same box. A board space has ＋ Token on this space…, which makes the token from the space's look and name and a landing button that gives it to whoever lands there. A shop's ＋ New token… given a name the shop sells already or charges says so, and adds nothing. (e5e7e16, 5339251)
- Prizes work on a Slides round's slides, the Final's question and answer, a tile's answer slide and a board game zone's screen: their pictures and words can be 💠 Prizes (💠 Make this a token…, 💠 Prize, 💠 Tokens ▾), and in a show the 💠 Give row hands them out while that slide is on stage (a zone's on the board game's tools row), to the player picked, or in a board game to whose turn it is. The checklist and the 🖨 Answer key cover them too. (d859fba, f54bb27, d89de43)
- Editor: ✎ This token…, beside a pile's token, a 💠 Prize's and a button's, opens that token's row from 💠 Tokens & stats in a small box where you are (its look, name, who sees it, On the plates, One of a kind), with 💠 Open in Tokens & stats for the rest. (1d76ed3)
- A token made up during a show has ✎ This token… on its menu: the 💠 New token box again, to change its name, its emoji, One of a kind, On the plates and 🔒 Host only, each change one step. One of a kind waits while two players hold some. In one window, a name viewers mustn't hear of (a 🔒 token, a 💠 Prize not out yet) answers "Pick another name". (c0606c1, 7d26c2e, 24bb015)
- In a show, in any game (one with no tokens included): a player's right-click menu has ＋ Give a token…, which opens the 🏦 Bank with them picked, or with no token yet its 💠 New token box, "For Bob". The Bank's ＋ Something new… and a player card's Something new… are ＋ New token…, the same box: a name, an emoji, One of a kind, On the plates and 🔒 Host only (in one window, from the token's menu after). Shift+B in a game with no tokens says where to go. (ee883f6)
- Show: right-click a picture or words viewers can see on the stage (one you put there, one placed on a slide or the board, an adventure's object, and its card) › 💠 Make it a token…: the New token box, with that picture as its look, given to the player selected, the one marked right, whoever picked the tile or whose turn it is (else you pick); an adventure's object leaves the map, and on a slide that gives tokens it's listed as given (a picture that's a 💠 Prize already keeps giving its own), even when the name typed is a token the game has, which is given instead; never on a covered, secret or not-yet-shown thing, nor while something is over the stage. (4415c8f, 6a356e5, f3c81d9, 37f7971, 24bb015, 4d1dc8a, c1abdad)
- Show: 💾 Keep for next time on a token made in a show (its menu, and its ✎ box) writes it into the game as it is now, with its picture, and the picture placed on a slide (unless it's a 💠 Prize already) or the adventure's object it was made from gives it next time; then it reads ✓ Kept for next time until it changes. (aa11f4f, 8f53735, f3c81d9, b9d98f8)
- Board game: a round rule "Spaces act by themselves", on for every new board game and in the built-in templates: after a roll the piece moves, and points, tokens, moves, skipped turns and "roll again" happen as it passes or lands, each one step Ctrl+Z takes back (a landing that Ctrl+Z, Ctrl+Y or a turn brings back never runs by itself, after a reload too). Games you already have keep confirming. (2e8f0f2, 6553d5f)
- Board game: the stage says what a space did, in a line under the turn banner ("Ann: Coins +2", "Bob skips a turn"; "?" for a secret space not shown yet, "a token" for a 🔒 one), and the move's die sits small in the board's corner so the board and the pieces stay in sight. (4a4b1cf)
- A roll can carry its results ("5 or more: escape"), on a space, a zone or an object: once the dice land (🎲 Rolling… till then), the total's result is the blue button, and only D or ↻ Roll again keeps them for another roll. A secret space not shown yet is "?" in what they say, the checklist says when a total has none or two overlap, and their files count as used in 🖼️ Media. A zone's turn is its roll, with a tick "Leaving ends the turn". (6fdeb29, 02d9257, b620c16, dc49f5b, 1c98457, c9a1e8d, 528c582)
- Adventure: a round rule "Players take turns": the stage shows whose turn it is, the blue button is Next turn ▶ (N, Shift+N the turn before), and an object's "Host picks who" buttons go to them. Points given never change whose turn it is. (fe1d447, 8a1634f)

### Changed

- Board-game and adventure rounds have the big player chips, as Jeopardy has, in place of the small Players line: a click selects, a right-click opens the player's menu (👥 Their sheet is on it), and whose turn it is wears the ★. A board game's are under the status line, its box right under them, and its box's two small rows are one; an adventure's lead its box's right half, where the Objects here line now has each hidden object's own 👁 (once in 🙈 Hidden here), a ✨ Show all for its own hidden objects alone (🙈 Hidden here's shows and hides only what it lists), and ✎ Improvise's button at its end. Many players scroll in their own box, two rows in sight (one beside the stage on a short window). (81a98b3, 0b3f3a4, 837a00a)
- Board-game and adventure rounds: opening the Amount row (a player's number, or ± Points…) moves nothing in their box, and with the audience window its Clear selection is a ✕, so picking a player no longer makes the row taller. In one window an adventure object's card opens under the players' chips, over the tools row, and a board game's dice, wheel or shop box and a zone's card open above the blue button, instead of pushing the round's box down. Every button and menu in these rounds is at least 28 px tall (32 on a touch screen). (bf9e716)
- A "Host picks who" button goes to the selected player, else to whose turn it is, else it asks (one click or a number key, with "Everyone here" among the choices), and its name says who before you press it ("Potion +2 → Bob", "→ ?" when it will ask). With nobody selected it used to go to everyone on the screen. On an object's card, a button for the selected players asks the same way while nobody is selected, and goes to whoever is picked there; every name unpicked there is nobody, so its buttons ask. A button no pick can answer (Whoever's up, with nobody up) says why instead of asking. A shop's buyer follows the same rule: with nobody selected and no turn, the shop's box asks "Who’s buying?" in place of picking the first player, and the one a number key or a click picks stays the buyer. In the editor the choice reads "Whoever is selected (else whose turn it is, else it asks)". (c40b67d, 2b1df3f, d8b9cf5)
- Board game: the blue button is the turn. It reads 🎲 Roll ▶, then ▶ Move Ann: 5, then what the space does, then Next turn ▶, and N or Enter presses it. N on a space's actions now runs them; skipping is its own small Skip button, and a toast says what didn't run (at a fork too, for a Start bonus passed on the way). Shift+P passes the turn only while the blue button is Next turn ▶: on a space's actions it says to press N or Skip, and never runs them. (Everywhere else, the Final included, "N again" still goes on anyway.) A press within a second of one that changed what the button says only says what it is now, so a key pressed twice never runs a space unseen. The space's list of actions sits above the blue button. The check before going on no longer asks about a board game's turn, so its "Don't ask about … again" for landings and rolls is gone (a kept show that had it off plays as the blue button says). A space's actions that move the piece don't say "▶ next turn": where it lands comes next. (1baef33, 77ae5d1, 839bfe9, 292b1b7)
- Editor: a tile's new token (💠 Tokens ▾ › ＋ New token…, or the 💠 Prize list's last line) is made in one 💠 New token box that shows its look and has ticks for One of a kind, On the plates and 🔒 Host only. Made from a picture it starts one of a kind and on the plates; from a name alone, with an emoji box, it starts as a count. A name the game has says so, and its button uses that token. (d93b2c9)
- Adventure screens: the "Token N" maker is gone. 💠 Tokens ▾ › ＋ New token… opens the same box and asks for a name first (with a picture or text box selected that has no class yet, that thing becomes the new token's pile; a pile, a character or a doorway selected stays as it is, and a new pile goes down), and setting a thing's Class to 💠 Tokens opens it instead of taking the game's first token (Cancel leaves the class as it was). A thing made a pile (by its Class or 💠 Make this a token…) says what it lost, a character's stats or a doorway's lock, with Undo. (36db934, 0cac073, 472c6af, 79e5932)
- Adventure screens: a pile's token list no longer offers "One named after it"; one saved with no token reads "None yet (made up when picked up)" until one is picked. (e5e7e16)
- Editor: a pile follows its token's name: renaming a token renames its piles that said the old name and changes a text pile's words, in the same step, unless you gave the pile a Name or words of its own (typed in its Name box, or a text pile's words in its Text box). A pile that says a count before the name, as a dropped or 💾 kept one does ("2 🧪 Potion"), follows too, and keeps its count. (1d76ed3, e971f22)
- 💠 Tokens & stats: One of a kind is on the token's row, no longer in ▸ More. (1d76ed3)
- Board game: ✎ Edit board's 💾 Keep for next time brings along what the kept spaces' buttons use that the game in the editor hasn't (a token made there with ＋ New token…), as an adventure's Keep does, and says so. (12425dc)
- A player's right-click menu has a token's ▶ Spend (or ▶ Use) first on its line, when spending it does something. (627cd89)
- A player's tokens are one list on their chip's menu, on their card in 👥 Players and in the 🏦 Bank ("What Ann holds", with one player picked there): a line a token, "🧪 Potion ×2" ("⛑ Helmet ×2 (1 worn)", a one of a kind by its name), with ▶ Spend on it when spending it does something; the line opens that token's menu (− 1, ＋ 1, ✎ Set…, Give to…, ⬇ Drop), and ＋ Give a token… comes at the end (on a card, where ＋ Token… was). A card's line drags onto another player as its chip did. In one window a 🔒 token keeps its masked lines and chip. (e31a13a)
- 👥 Players with tokens opens on each player's name and their card (score, tokens and stats); the roster's name boxes, colours, pictures, order, phones and ＋ Add player fold behind ✎ Edit players at its top, remembered on this computer (✎ Rename… opens it for that time). An RPG object's card leads with its buttons: its name, class, ✎ Edit and 💾 Keep for next time wait behind ✎ at its title's end, and while its own 💬 Talk or 🛒 Shop is on the stage the card is just its title. (f3c5930)
- ❔ Help's keys catch up: 👥 Players' cards and ✎ Edit players, a token's line on a card and the Bank's What Ann holds, and on an object's card 1–9 / 0 when it asks who and Shift+click to run a button without the token it needs. (d7e9141)

### Fixed

- Desktop app: ℹ About's Check for updates, pressed while a new version is in place and waiting for its restart, keeps ⟳ Restart. It offered a newer version instead, whose ⬆ Update then failed, saying wrongly that the folder needs administrator rights. (7a3c915)
- Board game and adventure, with an audience window: selecting a player no longer wraps the Amount row and moves the turn box, and the player's name stays whole on ＋ Give and − Take (the word Amount is the box's placeholder there, as on a phone on its side); only a long name is cut short (cf253216, 60065b7c, c8b0f5ae).
- 💠 Tokens & stats: a token's row is one line again on a laptop (1280 px wide) in every font: One of a kind sits under On the plates, the two ticks in one column, instead of pushing ⋯ 🗑 onto a second line (672a6bd7).
- Adventure: the player chips in the round's box sit a little closer together, so three named like Player 1 fit in a row at 1280 px wide in wider fonts too (eight players: two rows show, the rest scroll), and with a round's headline token (❤ 100) two to a row where some fonts had one; each chip is still as wide as its name and score, so every name shows whole unless it is very long (c4f174c1, 56572f5a, 729a8bcc).
- Adventure, one window: ✎ Edit screen's lists no longer show what viewers mustn't see. A 👁 Show / 🙈 Hide button's list, and the object's card in play, named an unnamed picture by its file ("Hide secret.png (Field)"): it's "Picture" now. 🔊 Play a sound named its file, and its Choose sound… listed the game's sounds: it takes a file from this computer now, as a sound dropped on it does, and no toast names one. A 🚪 Go to a screen (and ＋ Add where it leads) listed screens nobody has stood on by name ("? (not visited) 2" now), and its Arrive at the hidden objects there. A pile's token list and 💠 Tokens ▾ named 🔒 tokens ("🔒 Token 2" now, and so is a pile of one put on the screen). (0c30525, f6c3bca)
- Adventure, one window: an object's card no longer names a screen nobody has stood on, nor an object there, when its 👁 Show / 🙈 Hide button aims at an object on another screen (as a character copied from one screen to another keeps): "Hide an object (? (not visited))", "Show 🙈 Hidden object 1 (? (not visited))", in its toast, the 📜 Log and ↶ Undo too. (1fd86e3)
- Adventure, one window: a file dropped on the stage is "a picture" (or a video, a sound) in its toast, the 📜 Log, ↶ Undo and its card, never named after its file, and no toast names a file of the game's with the same bytes. (c66915f, f6c3bca)
- One window: the Font list in a show's slide editors and the picture's captions names the game's uploaded fonts "Uploaded font 1", "Uploaded font 2"…, not by their files. (d404d1b, f6c3bca)
- Pre-game screen, one window: a player's picture (its round button, 🖼️ Picture… on their row's menu, or a picture dropped on it) comes from this computer, no longer from a picker that listed every picture in the game by name, and no toast names a file. (aabf99f, f6c3bca)
- Adventure, one window: ✎ Edit screen no longer names a picture's file (an unnamed picture's layer showed its file name, on stream). (a8d9e5b)
- Adventure, one window: a picture, video or sound added in ✎ Edit screen (or put in place of an unnamed one's file) stays unnamed scenery, as with an audience window open: it was named "Picture", which made it an object (a click opened a card, and 💠 Make it a token… took it off the map). Its layer still reads Picture, never its file's name. (b531bc6)
- One window: the slide dialogs opened from a show's editors no longer name files (viewers see them): a character's dialogue slide and a button's pop-up slide in ✎ Edit screen, a board game's ⚙ Buttons… pop-up slide and ❓ Question…. Their 🖼️ Picture, 🎞️ Video and 🔊 Sound take a file from this computer instead of listing the game's files by name, and an unnamed picture's layer reads Picture. (0d983b6)
- Board game: when a 🎲 Roll dice result's one-of-a-kind token isn't given ("Ann has Crown: not given"), the stage's line no longer says it was ("Bob rolled 3: Crown +1"); with nothing else given it says just "Bob rolled 3". (bd31e8d)
- A 🎲 Roll dice button's result for the selected players, with nobody selected, asks who it's for and keeps the dice up, in a board game too: pick a player (1–9) and press again. The dice used to go, nothing was given, and the stage's line said it was ("Ann rolled 3: +$7"). (f67d069)
- Board game: Skip the turn pressed while the dice still roll no longer fills the next player's Steps box with that roll (▶ Move Bob: with Ann's roll). (00d9207)
- Board game: when a space's one-of-a-kind token isn't given ("Ann has Crown: not given"), the stage's line no longer says it was ("Bob: Crown +1"). (afb227a)
- A 🎲 Roll dice button's result for "Host picks who" with nobody picked (and no turn to go by) asks who it's for and keeps the dice up: pick a player (1–9) and press again. The dice used to go and the result was lost. (099ee64)
- Board game, one window: with a side die's, a wheel's, a question's or a shop's box up over the blue button's column, the Amount row's ✔ Right / ✘ Wrong (＋ Give / − Take) are whole again at laptop sizes (they were cut off under the tools row), and the shop's box shows its Buy row first, in sight, its buyer row under it. (86e7a9f)
- Board game on a phone: with the player chips in, the round's box has room again, its 🎲 Roll in sight and the bar with 🚪 Exit on screen. Held upright, two rows of chips give way to one (the rest scroll) and the how-to keeps to one line; on its side (under 640 px tall) the how-to goes up beside the round's name and the turn's first line keeps to one line. (60aa9d3)
- Board game: Skip the turn (or Next turn anyway) after a roll no longer hands that roll to the next player: their blue button is 🎲 Roll ▶, not ▶ Move Bob: with Ann's roll. Back to Ann, her roll is hers again. (77ae5d1)
- Board game: a piece moved by hand (dragged, 📍 Send … to…, a player's menu) shows its space's buttons by the blue button without running them, and the blue button stays what it was. While the turn's move still owes something (a Start bonus passed, a landing), putting even the mover's own piece right leaves that list and the blue button as they were (the piece's space has its card). A space's button that moves someone after a hand move lists their new landing, and the turn stays played (no second roll). A question's points are still offered to the player whose turn it was, not to one put on a space by hand after it. (0eb5c10, b2246b6, 77ae5d1)
- Adventure screens: ✎ Edit screen in a show in one window (viewers see it) keeps an object's buttons as the host panel does: a 🔒 token's name, a ❓ question's answer and a 🤫 card's words are masked there. Its 💠 New token box has no 🔒 tick and answers "Pick another name" to a 🔒 token's name, and its lists of tokens offer no ＋ New token…. (40e6cd9)
- Board game: the check before Next turn ▶ now names what a piece passed as well as where it landed, and its button runs both. A passing bonus was never asked about. (5392777)
- Board game: after picking the way at a fork inside the check, Enter runs what the button says. (1b398ee)
- The check's "Don't ask about landings again" says that Next turn ▶ will skip them, and each skipped landing is said. (1b398ee)
- A token made up during a show is on a score plate only while that player holds some (it read "Mushroom 0" on every plate), has no "▶ Spend 1" that did nothing, and is toasted when given from 👥 Players. (2d942cc)
- Bank: a new token's name waits for you to click who gets it, and a name the game already has gives that token. (3d7f874)
- Editor: on a tile, a picture given an existing token's name becomes that token's picture if it had none. (28d29d7)
- A one-of-a-kind token given from the Bank or a player's card takes its pile off the map (Undo puts it back). (28d29d7)
- A "Host picks who" button that gives a one-of-a-kind token asks who gets it. A question space starts with the player who landed picked. (0ba8fde)
- Board game: a passing bonus paid while the piece waited at a fork stays paid once the way is picked (the check asked for it again, and Enter paid it twice). (9645d79)
- Board game: a passing button pressed on the space's own card counts for the move, as the turn box's does: it's ticked there and on the card, and the check doesn't ask for it again. (0e6713b)
- Board game: a one-of-a-kind token given from the turn box's landing row with several players picked asks who gets it, as the space's card does. (0e6713b)
- Board game: a question space run from its card or its right-click menu starts with the player it ran for picked, as from the landing box. (0e6713b)
- Board game: when a passing action in the check before Next turn ▶ moves the piece on, the space it left no longer runs its landing; the next check asks about where it is now. (0e6713b)
- A token's ▶ Spend that moves a piece no longer uses up the turn's roll, and its landing runs or is owed as any move's. (627cd89)

## 2026-12-11

### Added

- 💠 Give: Shift+click a one-of-a-kind prize someone else has to move it at once, without the “Bob has Mario: move to Ann?” question. A plain click still asks, and its ✓ or Ctrl+Z gives it back. (087641f4)
- Score plates: click a plate’s “+N” for the rest of that player’s tokens. Drag one onto another plate, or click it for Give to…. “+N” also says what it stands for when you point at it. With the controls hidden (⛶ Stage only), a click on it picks that player, as the rest of the plate does. (257610d6, bf682e72, efe9bb0f, 1b960e52)
- 🏦 Bank (the 🏦 on the tools row, or Shift+B): every token in the game in one list, with who has each one-of-a-kind token and how many of the others are held. Click who gets one, then click it; with several players picked, each gets it as one step. A one-of-a-kind token someone else has asks before it moves (Shift+click: at once), and ＋ Something new… makes up a token for the show. In one window a 🔒 token shows as “🔒 Token 2” and a prize viewers haven’t seen isn’t named, until 🫣 Peek. (48b103ba, 6eb76dca, 68fb44b4, 81f46b77, 50595f70, 6fdf83d5, a1ace6ee, 8ed0bd32, efe9bb0f, 1b960e52, e7b67b45)
- 🏦 Bank: drag a token onto a name in it, or onto a score plate while it’s open, and that player gets it (How many of it), as a click would give it. Hold Shift as you drop to move a one-of-a-kind token someone else has without the question. Something on the stage over a plate takes no drop. (902f9dc9, b84f2207)
- 👥 Players: the 🏦 Bank is at its top too, folded (“▸ 🏦 Bank: give a token”): pick who gets a token there and click it, or drag it onto a player’s card. It stays open or closed as you last left it on this computer. (74674e08, 4217301b, 8715c871)
- Board: a tile can be 💰 Everyone wagers (its Type, or Make it a… in its right-click menu): everyone wagers in private, the question shows, each answer and wager is revealed as in a Final, and the board comes back. Its 🎁 reward goes to every player judged right. An older app plays it as a plain tile. (c01832da, 2ca27fa3, 4dcee02f, ed549aea, a5093c80)
- Editor: 📋 Question ▾ by the slide tabs of a tile’s, a Final’s and the tiebreaker’s editor has 📋 Copy question and 📋 Paste question, which move a whole question (its slides, answer, notes, choices and 🤫 cards) between them, in this game or another. Each keeps its own clock and its own typed-answers tick, and a tile its Type and Value (but a Just slides tile becomes Standard when the question has an answer); pasted on an ⬚ Empty tile, the question brings the tile back into play. A Final’s or the tiebreaker’s question copied this way pastes on the board as a clue too. (e275f8e9, d3c67731, e20deca8, 0a646bf1)
- Board: a tile’s menu has “Use as the Final’s question”, which puts the tile’s question on the game’s Final in one step (with several Finals, a line for each). (8514ace9)
- 🖨 Answer key: it lists the questions that ❓ Ask a question buttons ask (a board game's spaces and zones, an RPG world's objects, wheel slices, die faces and tokens), each by where its button is, with what it's worth and who answers, and the tiebreaker's 🤫 cards (932eb1da, 5a5cc120, 32d79a21).
- 🖨 Answer key: under each question, what every covered card holds (“Card 3: cat.png”, “Card 4: gives Mario”). (ab6204b8)
- A picture or words on a tile’s slide can be a prize that gives a token (💠 Prize in its settings, or ＋ New token from this picture… there). In a show, once viewers can see it, the host panel’s Give row hands it to the selected player, to the one just marked right, or to whoever picked the tile. What a covered picture gives is never shown first. Once a prize is given, Esc uses the tile up, as it does after points; ↩ Put back (Shift+Esc) keeps it on the board. (e23e2873, acda8b5b, 5cbd2721, 6fef3824)
- 💠 Tokens ▾ on a tile’s slide puts a token’s picture there, already set to give it, or makes a new token and puts it there. (f3f6d309)
- A tile’s value can be hidden: tick 🙈 Hidden in play beside its Value. The board shows what Tile shows says, or “?”, until you press 👁 Show value (V) in play, or give points for it. A whole row or category can be hidden from its menu. An older version of the app doesn’t hide it: update before hosting. (d73293ca, 108b7421, e87cf9ba, 770cd12e, da46ae00, c5aa93c1, edbdbb16, 321bfeea, fc7bde86, b0fb1ef6)

### Changed

- The 🏦 chip opens the Bank in place of its menu: the game’s own tokens are at its top, with − and ＋ and a box to type a value in. It now shows in any game with tokens. (68fb44b4)
- Shift+B opens the Bank and no longer covers the stage (B and K still do). (68fb44b4, a1ace6ee, efe9bb0f)
- ✍ Everyone answers is greyed on a Just slides tile, in its editor and in its right-click menu, as there’s no answer to judge the typed ones against (its tooltip says so). A tile that had both plays without typed answers now: with phone buzzers, its players buzz once you press U. Its tick and its multiple choices are kept, and are back when you make it a Standard tile. (90d4a5e1, 86ce42b8)
- Theme: a new ❓ Ask a question button's question and answer start in the game's clue text, as a new tile does. Buttons already made keep their look (c50ae2ce).
- Ask a question: its window has the slide and card tools a tile's editor has (duplicate, copy and paste, reorder, the keys and the right-click menu on the tabs; a card can be duplicated and moved), and an undo shows the tab it changed (791123ba).
- On a tile ticked No answer the phone buzzers stay off until you press U, whatever Buzzers open says. Until then 1–9 only picks a player, and 0 lets go of the pick without opening them. Once you press it, viewers see “🔔 Buzz now!”. (0f8a743a, d14dcbe2)
- ▦ Done ▶ board on a tile ticked No answer asks about a picked player with no points, or ✍ answers not judged, only when there are points to give (the Amount box, or the tile’s value). (26f99af9, c46953b6)
- Just slides is a Type now (the Type box and Make it a…), in place of the No answer tick: its editor has no Answer tab or box, and a line says Next goes back to the board. Tiles ticked No answer are Just slides tiles; one that is also a Daily Double, a partner clue or a wheel or dice tile stays as it is, and its editor says so. The board page no longer shows a red No answer on one. (a98ab321, 18f1958c)

### Fixed

- Tokens: in one window, a 🔒 token that can’t be moved (a drag, Give to…, or a prize’s Give) says “That token can’t move” instead of naming who holds it. (f285eacf)
- 👥 Players: in one window, a player’s ＋ Token… list no longer names a token that a tile’s picture or words give, before viewers have seen it (until someone holds one, or it’s been given as a prize). 💠 Give hands it over once it’s in sight. (ea2cf10a)
- 👥 Players: in one window, Convert no longer names a token that a tile’s picture or words give, in its list or on its buttons, before viewers have seen it (until someone holds one, or it’s been given as a prize). (a9185c9f)
- Object card: in one window, an NPC’s Compare no longer lists a token that a tile’s picture or words give, before viewers have seen it (until someone holds one, or it’s been given as a prize). (a9c848a7)
- A wheel, dice or partner tile that was a ✍ Everyone answers tile before: where its players buzz, their phones offer Pass and say ✔ Right or ✘ Wrong, as on any such tile, and the 🖨 Answer key no longer tags it ✍ Everyone answers. (90d4a5e1)
- 🖨 Answer key: a tile’s multiple choices are listed only while its players type their answers. Choices kept from before on a Daily Double, a wheel, dice or partner tile, or one with ✍ unticked, which the show never plays, are left out. (a5468520)
- Hosting: on a narrow window or a phone, 👁 Show value and 🙈 Hide value no longer make the line above the players wrap onto a second row, which moved the buttons under it. (082a8c47)
- Editor: double-clicking a very small picture on a slide opens it (or goes to 🔁 Use another picture… when its file was deleted) when the click lands on one of its resize handles too. (fc37dba6)
- Editor: a long message over an open window takes two lines, instead of being cut off at the end of one (aa56ecb9).
- Edit board in a show: a question button's window checks a card's name, shows the countdown's default and styles new text by the game being played, not the editor's copy (a4cee647).
- The tiebreaker's and an Ask a question button's answer preview show the question above the answer when 📺 On stream has it on, as the stream does (7ef47d6c).
- History: a change to a button on a die face or a dice total is named by the button ("Changed value of button “Ask the question”"), not the dice, as a wheel slice's is; and an undo in its question's window shows the tab it changed (df3ee475).
- Media: the “used 3× ▾” list names a file on a die face's or a dice total's button by its place there (“Dares › question”, “Dares › pop-up”), as a wheel slice's is, not only “a face” or “a total” (68f357c5).
- Dice: a board game round pasted or imported from another copy of the game rolls the same dice from its Move by as from its 🎲 Roll dice buttons, when it says them by name and its own dice came in as a copy (“d6 (copy)”). The Move by rolled this game's “d6” (7eadc625).
- Import rounds…, Paste round: a round from another copy of the game no longer brings a second token, shop or wheel named “… (copy)” that is the same as this game's, when a button on it rolls saved dice by name and the round brings other dice of its own (a2fd1150).
- Editor: Alt+← on the Answer tab of a Final's, the tiebreaker's or an Ask a question button's slides no longer goes back a page in the browser (aee14183).
- Checklist: a ❓ Ask a question button's multiple choice and 🤫 cards, and the tiebreaker's 🤫 cards, are checked as a tile's are (an empty choice or card, two choices the same, a card a phone can't show whole). An empty card of the tiebreaker's gets ⧉ Same as the answer beside its line. Before the game, the note on what a game uses phones for counts them, and the cards that 🤫 Send a card buttons send (d2f34d58, 7a8b0f66, 593e6a05).
- ▶ Play in one window: a line under The game, and its tooltip, no longer give away an answer by saying the name of a question's 🤫 card: one whose name repeats the answer is “check its cards’ names”, and an empty one or one with a file phones can't take is “card 1”. A deleted or missing file on such a card, or on a 🔒 token, is said without where it is. The editor's checklist still says which card and why (e345a275, 64f31b43, e11ee121).
- 🖨 Answer key: opened before the game, it no longer says Start game puts more Daily Doubles on the board when no tile is left for one (a box asking for more than one a category, or a board of 💰 Everyone wagers tiles) (b822f91c).
- ✅ Before you start in one window: a line about a missing file says which slide it was on, not the file's name, which could be the answer (5b0dbaeb).
- A Daily Double or a partner clue placed at random never lands on a tile ticked No answer. (92d82f7a)
- A tile ticked No answer no longer shows an Answer in the host's info box, “Answer hidden” in the host panel, or its unused answer slide in Find. The checklist no longer offers to copy that unused answer onto a 🤫 card, and calls an empty one “a tile with nothing on its slide”, not “a clue with no question”. (1d40cda4, 963cb67f)
- A 🤝 partner clue ticked No answer, once judged or missed by everyone, says ▦ Done ▶ board comes next, not 👁 Reveal answer, which it doesn't have. (f8804ea1)
- A clue with several question slides, on one before the last: a 🤝 partner clue's box, once it's judged, says Next slide ▶ comes next, as the blue button does, and `Enter` once everyone has passed says `N` shows the next slide. They skipped ahead to the answer or the board. (fbb78a54)
- The answer a tile with no answer step keeps unused no longer turns up in its editor: ＋ Multiple choice starts with four empty choices, a 🤫 card's bar no longer says the card shows the answer, and a 👁 Show or 🙈 Hide button doesn't offer a card hidden on it. The History calls such a tile's slides Slide 1, Slide 2…, not questions. (1c216324)
- 📥 Import clues, with Replace the board: a tile ticked No answer before is a plain tile again, as a wheel or ✍ one is. (c38e06a5)
- ⚙ Advanced edit on the stage’s items: what you paste is called Picture, Video or Sound in its Layers, not by the name it had in the editor, which could be a 🔒 token’s, on stream. (fd34ba16)
- A ❓ Ask a question pop-up over an open tile: once it's put away, the Amount box has the tile's value again, not the pop-up's. (770cd12e)

## 2026-12-10

### Added

- Shared Lists: a separate tool, now in every release. It compares several accounts' anime and manga lists from MyAnimeList, Kitsu and AniList: which titles they have in common, each account's score and status for them, and what the shared titles are (genres, themes, studios, years), in charts and a table. Get `shared-lists-portable.exe` (Windows, no install, reads all three sites) or `shared-lists.html` (opens in a browser, reads Kitsu and AniList only) (569eefca, 7217631f, 39113098).
- A picture on a question pop-up's slide can be 🙈 Hidden in play (in ✎ Question…) and uncovered by a click on the stage, the 🙈 Hidden here row or Q; it's covered again each time the question is asked, and one ticked 🏅 Ranked when uncovered is ranked afresh each time (an earlier time's placement points stay). A 👁 Show button aimed at such a picture names it in play in one window by its card only ("card 1"), never the secret space, 🔒 token or object it's on. An older version keeps such a picture covered (57b30327, 36c731f5, b2ceb529, 1ebfdd12).
- 📺 Show their answers on a ✍ question pop-up: once its answer is up, its box puts the typed answers on the stage, grouped (or how many picked each choice), with names if you like, in the pop-up itself; it comes down when you hide the answer or put the pop-up away (efcc413b, 36c731f5).
- A 🚪 Go to a screen button has Arrive at, so a lever, a character, a token's Spend or a wheel slice can choose where the party arrives (2e741b2f).
- A token's Spend can move its player ±N spaces, skip a turn or roll again in a board game: once the game has a board-game round, its ＋ Add button offers ↔ Move ±N spaces, ⏭ Skip next turn and 🔁 Roll again, for whoever spent it. Spent outside a board-game round, or where the move has nowhere to go, it says so and the token is kept, a which-way still waiting for them too (615df25c, a4d4cb88, 0682e484).
- A wheel slice or a die face can hold ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again for a board game: one press on "Back 3" puts the wheel away and moves the piece (whoever the spin was for, else whoever's turn it is). A score card of that spin not given yet is asked about first, the check naming the move where the blue button was (`Esc` there is Not yet; `N` again moves without it), and the slice's other buttons wait in a row under the landing box until Next turn ▶. A move with nowhere to go leaves the wheel up. In single-window mode a landing on a secret space still says "? (secret)" (81a20293, 23367a41, c3444bb5, f361dd23, 6b6e9664, 9db7eda9).
- A board game's How to win line in the host panel has 👁 Show to viewers and 🙈 Hide from viewers, so you can put the rule on the board, or take it off, during the show (one step for Ctrl+Z, for tonight only: the game keeps its "Show it on the board" tick) (c79e7d17).
- A 👁 Show to viewers or 🙈 Hide from viewers button can aim at a board game's 🏆 How to win, so a space can reveal the real rule when someone lands on it. A space's list offers it, and so do a token's Spend, a wheel slice and a die face once the game has a board-game round. Its button says "Show How to win", never the rule. Pressed outside a board-game round, it says so and changes nothing (d8d57281).
- An off-board zone has its own buttons (a shop, a wheel, an "Escape: roll dice"), run from its card: a zone's line in 📍 Spaces… and its label on the stage open the card, with its notes and buttons (not while ✎ Edit board is on) (e9976c34, 8330d257, ecbb57d3).
- When the turn comes to a player in a zone, the zone's buttons show in the host panel for that player (f42a4be6).
- A 💯 Change the score button on a board space, a zone, an RPG object or a token's Spend can set, multiply, steal or swap scores, and can ask you to confirm as a card: press the button, then pick who on the card under it and Confirm (or Skip). The card starts with whoever set it off; it is exact (a Bankrupt or a steal can take a score below 0); a token's Spend card shows at the top of the panel and the token stays spent if you skip it (a second Spend adds its own card); a landing's card is asked about at Next turn ▶, also when pressed on the landed space's own card; Undo of the Spend or the landing takes the card off (an Undo of another button pressed after the landing leaves it, and so does the player moving again in the turn, such as the landing's own Back 1, or another player moving after it, even if they're then removed from the show, or removed and put back); a player removed from the show counts for nothing on it, and Next turn ▶ doesn't name them. In single-window mode its heading keeps the quiet words of what ran it ("? (secret)", "spends or uses a token", "A hidden object") (faeeabca, 47fe346e, 4f397343, 3c65fb24, 4d74d4a5, fe20910d, 307cd0c2, 8ba4201b, 561ff6ef, b552a305, 0e0e0dc1).

### Changed

- Use this style elsewhere › Everything in the whole game now makes that look the game's clue text in 🎨 Theme: the whole look (size, weight, outline, shadow, glow, box, alignment), not only a font and a colour. New tiles, Finals, slides and 🤫 cards come in it, saved and shared themes carry it, and it reaches 🤫 cards (each keeps its title on the phones). 🎨 Theme › Clue text shows the look in one line, with ✕ Reset look (cf60e2f4, 954eb8e9, d27391ad, a18c9c46).
- The Final's category on stream is drawn in the clue text's whole look, so it keeps matching the Final's question; a long one still shrinks to fit its place (56da6580, 41419b44).
- A multiple-choice tiebreaker or question pop-up with ✍ Everyone answers shows its choices on stream, as a clue does (with or without phones), with the ✍ pill naming who answers ("✍ Ann and Bob answer") and the dots of who is in (no pill once nobody asked is left, as when points settle the tie); a pop-up in a board game has one pill with whose turn it is. 👁 Reveal answer warns while their answers are still coming (a pop-up's only about its own: asked out loud over a ✍ clue or the ✍ tiebreaker, it doesn't warn about theirs), and the host's info lists the choices (in a single window, on the status line once the answer is up) (dac830f9, a3573fce, 3a2c4e67).
- 📺 On stream's "Show the question above the answer" also works on the tiebreaker and on question pop-ups: their answer shows the question's words in a band across its top, as a clue's does. The tiebreaker's TIEBREAKER label moves down under that band, and under the ✍ pill, onto the top of the slide drawn smaller (993cc66e, 3a2c4e67).
- A partner clue's typed guesses show in the same ✍ answers box as every other typed answer, so the host sees who is still typing and who has no phone (they answer out loud, and the count says so). The guessers are listed in their side's order (and the count names those answering out loud in that order too), and played each for themselves, a racer judged before sending reads as no answer. In one window viewers see that too; a guess's words still wait for the answer, show whole once it's up, and go again if you hide it (55037f69, 349142c2, ed99f612, 99b8a357, 5c34d686).
- A 🚪 Doorway's Leads to and Arrive at are now a 🚪 Go to a screen entry in its Buttons list; old games are moved over as they open. A door can lead two places with two entries, and changing a doorway into another kind keeps the entry as a plain button. On a Doorway every Go to a screen button is a way through: it reads "Go through", asks when the door is locked, plays the door sound and is left out of ▶ Run all. This also applies to a Go to a screen button you had already added to a doorway. An object of another kind that still held an old Leads to gets a Go to a screen button for it. A game saved now and opened in an older version shows each door as "leads nowhere yet", with a plain Go to button under it. On a doorway that leads nowhere yet, ＋ Add where it leads opens its screen list with the keys on it (Esc, selecting another object, or changing its Class away and back, puts it away again), and two ways through to the same screen say which is which: "🚪 Go through to Cave, way 2 (party)" (e80ba048, d51610cf, 64935306, f648bc6a, 1249ece1).
- The map editor's Doorways list and a screen's 🚪 badge count every way to another screen, a lever's or a character's button included (0da8eb85).
- Copying a 💯 Change the score button from a wheel slice to another list keeps its kind and its card (only "+ dice total × N" stays a die face's). The checklist now flags only that one off a die face: "Only a die face can do that" (3c65fb24, 47fe346e).
- A board game's Off-board zones are edited in the Spaces view's side panel, listed beside the board while nothing is selected, each in the same panel as a space (its name, notes, screen and a Buttons list); Esc in that panel or on the board goes back to the list (Esc in a dialog opened from its buttons closes only the dialog), and undoing a zone's move keeps the list up; the third view's button is gone (be7c1b45, 44918470).
- Pasting a clue, a category, an RPG screen, board spaces, buttons, a slide or slide items from another game now uses this game's own token, shop or 🤫 Card when it has the same one, and says so ("Used this game’s “Gold”"); one of the same name that differs comes in as a named copy ("Gold (copy)"), as a pasted round's do. A pasted thing that names one this game already has keeps this game's, and says so when the copied one was different. During a show the note gives only a count, naming nothing. A token is the same only when it's held the same way too (a players' Gold isn't the game's pot, nor one opponent's HP another's), and one whose Spend button gives another token, or opens a shop, matches once that one does: two games made from the Mini quest share one Potion, Sword and Village shop. A second paste of the same thing uses its first copy, also after a paste into the show. A button pasted into a 🎁 reward list that gives the game's or an opponent's token is left out, and the toast says it can't work there (f4e147d7, 6403df60, 9acaf5a1, e71cd231).

### Fixed

- A question in the host panel's strip is no longer asked afresh while you answer it: ✎ Set… on a token as the audience window closes or opens, ✎ Set the score… as a score changes, ⛔ Kick all on a team as a phone joins or leaves, and ✎ Edit its words… on a stage text box as something else on the stage is undone or deleted. What you typed stays, and a press in the moment after counts. A score box, there and in 👥 Players, follows the score until you type in it (d6128901, 9c536d02).
- If the audience window closes while ＋ 1 asks to move a 🔒 one-of-a-kind token from whoever holds it, the question no longer keeps the token's name and its holder's on stream: it says “Someone else has 🔒 Token 1” at once (9c536d02, f6174960).
- If the audience window closes while something is open that one window wouldn't open, it no longer stays on stream: ✎ Edit its words…, the picture editor and ⚙ Advanced edit on things still covered, ⚙ Edit the slide…, the list of the game's files, and a right-click menu close. In 🛒 Shop, Other price… in a 🔒 token goes blank, and 📦 on a 🔒 one-of-a-kind token no longer tells whether someone holds it (a314b839, f6174960).
- If the audience window closes while 🚪 Exit asks, the question isn't asked afresh any more: a press on Keep & leave or Discard & leave in the moment after is no longer ignored (6d913920).
- Adding a row or a category, importing clues, 🔀 Randomize partner clues or making a tile a partner clue no longer restyles the clues already on the board: only the new ones take 🎨 Theme's clue text, so a clue you styled yourself keeps its look (e3d2d53f).
- The tiebreaker's 🤫 cards follow 🎨 Theme's clue text, as a tile's and a Final's do: a font or colour change and Everything in the whole game reach them now, not only a new card (dcefa289).
- A 🤫 Card 1 made as a copy of the answer (making a tile a partner clue, 🔀 Randomize partner clues) is an exact copy again: it keeps the answer's look, one you set by hand included, instead of taking 🎨 Theme's clue text, so its title on the phones is the answer's (fc9aed0d).
- With a question pop-up over an open clue, screen readers hear the pop-up's question, not the clue under it (and a pop-up on a board, an RPG screen or a board game is read out too) (993cc66e).
- In a seat-order round, or when taking turns after a miss, the pick now passes to the seat after the player the host named on a Daily Double ("Who picked it?") or a partner clue ("Ann picked it · Change"), also when nobody was picking before. Before, it counted from whoever was picking as the tile opened, or went to the first seat. The ★ still doesn't move when you name someone there (b9f6b6d5).
- A wheel's or dice's score card no longer loses points to a player removed from the show: a steal's share goes to the others, and a card left with nobody to give to or take from waits for you to pick someone (36071216).
- In one window a Go to a screen button no longer names a screen the party hasn't visited yet (e80ba048).
- In one window a board game's How to win that isn't on the board no longer shows in the host panel, where viewers can read it: it says "How to win (secret)", and you hold 🫣 Peek to read it until you show it (c79e7d17).
- A 🎲 Roll dice button keeps working when its saved dice are renamed, the checklist names one whose dice were deleted, and copying it to another game brings the dice. Making a 👹 Boss space or an enemy, or pasting a Roll dice button, a round (📋 Paste round, 📥 Import rounds…) or something that brings a wheel or token along, or adding a board game round (a blank one, a template or the sample game) or picking 🎲 Dice in its Move by, while you have saved dice of the name it rolls ("d6") no longer makes the next reload start the undo history again, and Undo of renaming dice from the list comes back to the dice, also when the rename linked a button on a space (fb6021c5, 3dd6e9ef, fef2832b, e6fb754c, a1bfcd6c, 5569044c, 82cb895e, b66814ec, 844ada4a, 5fa9a4ce, df049ff8, 8c4803b6, d6cde453).
- Typing saved dice's name in a board game's Move by box, or in a 🎲 Roll dice button's, is now one step for `Ctrl+Z`: before, the key that finished the name made a second step, so `Ctrl+Z` left the box one letter short (760283bc).
- A pasted card button's picture, copied from another game, brings its 🗜 smaller copy for phones too: the one the game has when you copy, not one held from an earlier copy, and none once you've removed it. Copying something else in another game that has the same file keeps the copy it was held with, and so does copying a round there whose file has its own copy (f4e147d7, 6403df60, f26d2731, f62837c0, 5e92ae77, 277fecf5).
- A copied slide or slide item keeps a picture that only one of its buttons' own 🤫 cards shows when you copy the other (items, or a whole slide) afterwards, so pasting it into another game brings the picture (277fecf5).
- A copied category keeps its pictures when you copy a slide item afterwards, so pasting it into another game still brings them (f26d2731).
- 📥 Import rounds… (a round or a 🎭 deal, and a copied round pasted into another game) now uses this game's own Potion, Sword and shop when it has the same ones, also where a token's Spend button gives another token (a Potion that heals HP), instead of bringing in "Potion (copy)", "Sword (copy)" and a second shop. A players' token of the same name as the game's pot or an opponent's token (one a deal's wheel slice gives, too) now comes in as a copy instead of being taken for it (9acaf5a1, 385e8265).

## 2026-12-05

### Added

- A 🤫 Send a card button's own card shows 📱 On their phone in its Edit card… window, as the 🤫 Cards do: the card exactly as a player's phone gets it, beside the slide (above its inspector in a smaller window, so the slide keeps its size). It's off until you press it, and in single-window mode Edit card… stays off as before, so it never shows on stream (2906e46d, 1592d879, 3caffbb6, f4b3c1c5).
- A 🤫 Send a card button (on an RPG object, a space, a token, a wheel slice or a die face) can hand out one of your 🤫 Cards instead of its own: pick it in the button's first box, Which card. Write the card once, and the 🤫 Cards list marks it · out, with ↻ Send again after you change it; the same card already out to a player isn't sent to them twice. Its Lasts can be "as the card says". Deleting such a card still goes at once, with Undo; the checklist then lists the button, and pressing it says "That card no longer exists" (d7f82560, 47621dbd).
- An RPG object's ＋ Add button offers 💬 Talk, and making an object a 🛒 Shop adds its 🛒 Shop button (with a new shop if the game has none; in ▶ Play's ✎ Edit screen, none is made, and the button's ＋ New shop… makes one) (cf3026a7, b25210ca).
- ▶ Play's 👥 Players: click a 🔒 token's 🔒 (on a player's token, or on 🏦 The game's line) to reveal it to viewers. It asks first, "Reveal 💍 Cursed ring to viewers?": 👁 Reveal puts it on the plates and sheets for every player holding it, for tonight only, and `Ctrl+Z` takes it back; Not yet changes nothing. In one window it asks "Reveal 🔒 Token 2 to viewers?", never naming it. Answered with the keys, they stay on the token's chip (9ce93da9, 46b7737f, d98f6ef5, d5d3aedc, 883b4756).
- The round intro's music, the Final's think music and a button's long sound (8 seconds or more) each get a row under the status line, named by what they are, with ⏸, volume and ■, so you can see they're still playing and stop or lower just that one (fbb8340d).
- In an RPG round the map's or screen's music has a row too: pause it, turn it down, or ■ silence it until the next track (27bb7494).
- In an RPG round, right-click a screen on the minimap or the ⤢ Full map to show it on the viewers' map before anyone gets there (👁 Show on map), or to hide it again, even one they've visited (🙈 Hide from map). The full map's side has the same button for a picked screen, under a line that says whether it's on the viewers' map and visited. Walking onto a screen shows it again, and each is one step for `Ctrl+Z`. In one window the words never name a screen nobody has visited ("Show ? (not visited) on the map"). On a map hidden from viewers the lines are greyed (ea0387ec).
- A button can show a screen on the viewers' map before anyone gets there, or hide it again (“you read the old map: the Cave appears”): 👁 Show to viewers / 🙈 Hide from viewers lists the game's map screens under Screens (the viewers’ map), and a deleted one asks you to pick another. It does nothing on a map hidden from viewers. In one window the button's words and the 📜 Log never name a screen nobody has visited (“Show ? (not visited) on the map”), and the editor's list says only “A map screen” (998fe4ce).

### Changed

- 🔇 Stop sounds shows whenever something viewers hear is playing, and it (and Shift+M) now stops everything: the slide's video and sound too, a button's sound and the RPG music. M still mutes the slide's media. Where the tools row folds behind ⋯ Tools (a slide's clips, the Final's reveals, a phone held upright), 🔇 folds with it: `Shift+M` and each row's ■ still work (12a3d347, d6309993).
- An older version of the app resuming an RPG show saved by this one puts a visited screen you hid back on viewers' map (ea0387ec).
- RPG rounds: which screens are on the viewers' map is now kept with everything else you've shown or hidden, and the host's minimap and ⤢ Full map shade screens as the viewers' map has them (on a map shown whole, a screen nobody has visited yet is shaded as on the map, not as unknown). An older version of the app resuming an RPG show saved by this one forgets which screens viewers' map showed that nobody has visited yet: they come back unknown (9a63fba4).
- An RPG object's 💬 Talk and 🛒 Shop are now buttons in its Buttons list, so you can move, copy or delete them, and a character can open more than one shop. Changing an object's kind keeps its buttons, except to Scenery, an Arrival point or a No-go area. ▶ Run all on an object's card no longer runs 💬 Talk or 🛒 Shop buttons (it skipped Talk and Shop already; now it skips 🛒 Open a shop buttons in the list too) (1fe56b96, 8dbb6d1b).
- Copying buttons, or a round, into another game (📥 Import rounds… too, which says so) brings the 🤫 Cards they hand out (a round brought in uses a card of the same name and content there instead; an untitled card is never taken for another untitled one, and comes in still untitled) (2755b78b, 0be4afdc, 5e838f48, 5be732b4).
- Older versions of the app can't hand out a 🤫 Card from a button that points at one: it shows as an empty card there, and can't be sent (d7f82560).
- Older versions of the app show an RPG character's 💬 Talk as “Show slide” and its 🛒 Shop as “Open <shop>”, and say a 🛒 Shop object has no shop (1fe56b96).

### Fixed

- 📱 On their phone on a 🤫 card in an ❓ Ask a question button's ✎ Question… window now shows the card as a player's phone gets it (pressing it did nothing before): beside the slide, or above its inspector in a smaller window, so the slide keeps its size. In single-window mode it's off, even with 🫣 Peek, as viewers would see the card's file names (ca358480, cf6afa36).
- In a narrow window (under 900px), a slide's Edit window (a pop-up slide, an object's dialogue, a board zone's slide, a card button's Edit card…) scrolls, so the bottom of its inspector can be reached instead of being cut off (1592d879).
- A token's Spend buttons, an item's Use buttons and a wheel slice's buttons can have a 🙈 Hide from viewers aimed at a map screen even when the game has no hidden slide items (＋ Add didn't offer it, and pasting a copied “Hide Cave from the map” there said “Those buttons can’t work here”) (5120319c).
- In one window, a button that shows or hides a map screen the party has already been to now tells you and the 📜 Log what its card says (“Old map: Show Cave on the map”, “Ann uses Map: Show Cave on the map”), where before it said only “Show a screen on the map”. A screen nobody has visited is still never named (088e4e8e).
- Moving a screen to another map in the World editor keeps the 👁 Show / 🙈 Hide buttons aimed at it working (before, they said the screen no longer existed), and deleting screens counts those buttons in the buttons that now lead nowhere (35271fa3).
- A 🛒 Open a shop button added while the game had no shops now says it has no shop chosen, not "That shop no longer exists": greyed out on an RPG object's card in ▶ Play ("No shop chosen: pick one with ✎ Edit"), and "No shop chosen" where it runs on a board space, a token or a wheel slice (df6896a9).
- A game last edited in an older version, reopened: `Ctrl+Z` no longer brings back an RPG object's dialogue slide or shop as that version kept them, out of sight in the editor and in play (they came back as a 💬 Talk or 🛒 Open a shop button only on the next load). Its undo history starts again there instead (0c76f127).
- In an RPG round in one window, 💬 Talk on a hidden character showed its name at the top of the host panel, on stream. It now says “🙈 Hidden object 1” until you show the character (ace42a2f).
- During the show, a change in ⚖ Rules (this round's or every round's), in its 📺 On stream part, or to a buzzer setting (new players from their phone, players picking their color, when the buzzers open), and 👥 Players' Raise Most players, is now one step in the 📜 Log, in plain words ("⚖ Allow negative scores: off"). A typed one, such as Points symbol, is one step once it's in, and closing the window with `Esc` straight after typing keeps it. `Ctrl+Z` on the game screen takes that change back, where before it skipped it and took back the score before it. `Ctrl+Shift+Z` brings it back, and the game in the editor follows both. Reduce motion on stream is a setting of this computer, not of the game, so it isn't a step: if you change it, the next `Ctrl+Z` tells you so instead of quietly undoing something older (f10f1d1d, 7b7e3cab, ae37bc63).
- After Resume with my edits, `Ctrl+Z` no longer stops on a step that only changed the game itself (a setting or a rule, a board or a screen edited in play): the edits replaced it, so it changed nothing and still said "Undid …". Those steps leave the 📜 Log then (fb83baa7).
- RPG rounds in one window (viewers see the host panel): the minimap and the ⤢ Full map (`J`) no longer name screens viewers haven't been to. They name only the screens viewers have visited (on a map hidden from viewers too, the screen the party is on included, as viewers saw them on stage), and a screen nobody has found yet is grey; you can still pick it, move there and jump to it. The pad's tooltips and a screen's right-click menu say "? (not visited)" too. In the full map, its tabs call a map viewers aren't shown "Map 2" (all but the one the party is on), and a picked screen's look and 📝 notes stay hidden until you press 🫣 Peek, which shows the names as well (e5b885bc, ad286d45, a37f39eb).
- RPG rounds in one window (viewers see the host panel): in the ⤢ Full map (`J`), a picked screen viewers have been to no longer shows its hidden objects faded in its preview, nor its arrival points; it shows the screen as viewers know it, and 🫣 Peek shows the hidden ones too (05baf92c).
- The host panel's bar under the stage stays on one line with a wider system font (Linux's), ❔ Help and 🚪 Exit at its right: its buttons sit a little closer together, up to 1180px wide. Checked with a mouse at 1041, 1024, 985, 961, 911 and 853px wide, and on a tablet held upright 820px wide (accea2ed, d7db1e28).
- ▶ Play's 👥 Players: with the buzzer room up, each player's row keeps ▲ ▼ 🗑 on its line at 1280px wide with a wider system font (Linux's): the name box gives way a little more, and the ⋮⋮ grip takes the same room in every font (e7afc88b).
- RPG rounds: screen music you paused with ⏸ in Playing now, then ▶ pressed on it under ⬛ Be right back, now plays on ▶ Back on. Before, it stayed silent while its row said it was playing (4ef31351).
- 🔇 Stop sounds (`Shift+M`) pressed under ⬛ Be right back, while it held a slide's video or sound, now goes away at once. Before, it stayed in the tools row until ▶ Back on, and pressing it again did nothing (42f6ebf8).
- RPG rounds: after clicking or right-clicking a screen on the minimap, the number pad's 8, 4, 6 and 2 (NumLock off) move the party again, as 9, 3, 1 and 7 did. Before, they only moved the minimap's highlight from screen to screen. The arrow keys still do that on the minimap, and in the ⤢ Full map the pad does too (3e65170c).

## 2026-12-04

### Added

- 🤫 A question pop-up and the tiebreaker can hand out 🤫 cards, as a tile does: ＋ 🤫 Card in an ❓ Ask a question button's ✎ Question… dialog (to whoever set it off, or everyone) and on the tiebreaker's page (to the tied players only); in play they're sent from the question's box with 📤 Send and come off the phones when it's put away (the tiebreaker's at ↩ Back to results). Their 📋 Copy words name a secret space or 🔒 token as “? (secret)”, and 🤫 Send a card… offers the pop-up's slide as what's on stage (780d7710, df2459bc, 4ab216d9, 9dfd3897).
- ✍ The tiebreaker can be typed on the tied players' phones, with multiple choice: tick ✍ Everyone answers on its page, then judge their answers under Who won? (✔ Judge all gives the 🏆 to the one right player, never over a winner you picked with 🏆). Once its answer is shown their answers stay locked, hidden again or not (47fd6b4d, eae41003, b61f2e26).
- A button can show or hide one covered picture or text box on a slide: 👁 Show to viewers / 🙈 Hide from viewers lists the game's hidden slide items by where they are (“Round 2 › Debate #3 (question) › Card 2”) (e6ad2998, 37673fa4, 3063b128).
- A button can show or hide a board space, or show the next hidden thing on stage, so a wheel slice or a dice face can show the next card: 👁 Show to viewers / 🙈 Hide from viewers (they were 👁 Reveal an object / 🙈 Hide an object) aims at an object, a space, or the next hidden thing (0031fe83, a49e16b4, 594c9d0f, 719ae6f1, d3b6f931, 3063b128).
- A secret board space can be blurred for viewers instead of a “?”: a space's 🙈 Hidden in play (it was the Secret tick) is Not hidden, Hidden as ? or Hidden, blurred, in the editor and in ✎ Edit board (6a5a96d8).
- RPG objects can be hidden under a numbered card or blurred, as slide pictures can: an object's 🙈 Hidden in play (Not hidden, Under a numbered card, Blurred, Gone) is in its panel and its right-click menu (it was the Secret tick), and the slide editor's Covered in play reads 🙈 Hidden in play too (2ddd73c9, a36eb0af, 4a7ff710, 86c94de9, a56c7742, 1444c699).
- A board space can be hidden again, or hidden mid-show, from its menu or its card (🙈 Hide from viewers): viewers see a “?” in its place until you show it (b7401682).
- 💠 **Tokens: counters and items are now one thing.** Tickets, Lives, Gold, the Pot, Boss HP, Potions, Swords, Mario: anything someone has a count of is a token, set up in **💠 Tokens & stats** (it was 📊 Stats & items). A token keeps everything counters and items could do: 🔒 Host only, a Spend or Use result, one of a kind (one in the whole game), never going down, gear to wear in an RPG (two of the same show as one chip, "⛑ Helmet ×2 (1 worn)"), map and space pickups, dragging between plates, shop prices, question rewards and wagers. Each token has its own **On the plates** tick, and there's **Nothing but the score**. Older games and shows open with their counters and items as tokens (25a99ed3, 5e6143c2).
- 💰 **Gold is a token too:** there's no currency tick any more. A shop's **Charges** picks which token it takes (or the score) (25a99ed3).
- 👁 **Reveal a token mid-show:** in ▶ Play's 👥 Players, a token's **Show on the plates** puts a 🔒 token on the score plates for every holder (and **Hide from the plates** takes it off), for this show only, as one step `Ctrl+Z` takes back. It never changes the game you made (25a99ed3).
- 📱 **Phones show each player's tokens and stats** when the game has any they may see: a line on the phone and a **Your tokens** list, with the game's own tokens under "The game". A new **🔒 Only its holder** setting shows a token on its holder's phone and to you, nobody else. When a game has one and seats aren't locked, the host panel suggests **🔒 Lock seats** so players can't switch seats and peek (25a99ed3).
- 📝 **In one window, a ✍ clue's or the Final's waiting host notes have a 🫣 Peek:** hold it to read them before the answer is up (viewers see them too while you hold it) (e437388f).
- In the Final's reveals, `Enter` judges the spotlit player right and `Shift+Enter` wrong (`C` / `X` still work), in the check too; right after their answer or wager goes up, or the spotlight moves to them (the reveals starting, `N`, `Shift+N`, a number key, a click on their name or plate), it asks for a second press, naming only the player (f32d9742, d8ba5964).
- A slides round can give points: pick a player and type an amount, as on a board (debates, drawing contests). The points row stays folded until you press a player's number, so intro and break slides stay clean, and nothing asks about points on a slide (1f03cc6f).
- The stage's right-click menu has **↷ Redo** (`Ctrl+Y`) beside ↶ Undo, on one line: "↶ Undo Ctrl+Z · ↷ Redo Ctrl+Y" (be11f8d3, 5e0f2b10).
- **📺 On stream** (the cover card's words, the captions, the join-code corner, Reduce motion on stream) is at the foot of **⚖ Rules** during the game: a change counts at once, and is kept with the game (c5684f00).
- Before the game, **⚖ Rules** says under each rule which rounds set their own ("Double Jeopardy! sets its own") (6b79b179).
- Board games: a space's right-click menu on the stage has ✎ Edit this space, which opens ✎ Edit board with that space picked (in one window a hidden space's name stays behind 🫣 Peek) (f128b2e0).
- Board games: a race to the finish. When the board has one end space and a player stands on it, the status line says "🏁 Ann reached Finish" and ▶ to the next round (or the results) goes on without asking (7abf6d18).
- 📱 A phone's line under the name says where the player stands all game, from the scores on stream: **Ann · $400 · 2nd of 6** ("tied for 1st of 3"); before the game starts it shows only the name and score (needs the buzzer server deployed again) (8b707db6).
- 📱 Once a player's ✍ or Final answer is in, their phone says whom it still waits on ("Waiting on Bob & Cat…"), as the Final's wagers do: only players with a phone, not one who answers out loud, on a line of its own so nothing moves as it comes and goes (needs the buzzer server deployed again) (0e0cfc12, 0af07c2b).
- 📱 The buzzer room can carry each player's result in one place, for older apps too (needs the buzzer server deployed again) (fa7b17f9).
- 📱 The app now sends each phone one result for every kind of ruling: buzz-in, ✍, Daily Double, partner, the Final and 🏅 (fa7b17f9, b08f4553).
- In a round whose big number is a token, the leader's glow carries a small $ (the points symbol): the score still decides who wins. A screen reader reads it as "Leads on points" (94c2bfa2, 5bd6f0e6).
- Right-click a token on a player's score plate, or on their card on the stats strip in an RPG or board game round, for that token's menu (− 1 · ＋ 1 · ✎ Set…, ▶ Spend 1, Give to…, 👁…), as in 👥 Players; ✎ Set… and how many to give are asked in the host panel's strip (b8ffc98c).
- In **👥 Players**, each player's row shows their phone (📱 in, 📵 lost 0:12…) with **📱 Free seat**, **↩ Let back** and **⛔ Kick**, during the game too (d69cdd77).
- With teams, **👥 Teams** lists the people on each team with **Move to…** and ⛔, during the game too (b594709f).
- **👥 Players** shows each player's score first under their row, with ✎ to set it; **✎ Set the score…** in a player's menu always asks in the host panel's strip (2f1df2e9, 71dfc651, 63603609).
- During the game, right-click a row in **👥 Players** for 🎨 Color…, ✎ Rename, the phone and 🗑 Remove player…; a player's menu anywhere has **✎ Rename…** and a line into their row, in every game (07093a04).
- Someone asking to join can be given the seat of a player whose phone was lost (**Give them Ann’s seat (lost)**), or of one with no phone yet (**Give them Cy’s seat**), not only added as a new player (**✔ Add as a new player**) (7b759c0f).
- The **📱 chip** can put the join code on stream for a latecomer (**📺 Show the join code**, QR included) and turn the corner code on or off mid-show (4e839ec6, c3beba7a, cee18e24, b5a84538, 2d275e11).
- The **📱 chip**'s pop-up has **Players can pick their color on their phone**, as ▸ Buzzer options does, so it can change mid-show (54ab0beb).
- **🔔 Test the buzzers between clues:** the 📱 chip's pop-up has it on the board with no clue open, to check a phone mid-show; opening a tile ends a test that's running. No buzzer server update needed (99ef84d8, cee18e24, 8cb552e3).
- ⚖ This round's rules › **The plates show**: a round can show nothing but the score, or pick its own tokens and stats (**Only these**), on a board's plates or an RPG or board game round's cards. The ▭ Scores window follows it. A round's **Big number** step now reads "Big number in round …: Tickets" (8e112ecf).
- A wheel slice's or die face's **💯 Change the score** button (＋ Add button, in its ▸ More) can be a card you confirm, **Host confirms as a card** (a new one starts that way), and can steal, swap, set or multiply the score too. A slice or face can have several, each its own card in play, in the list's order. Copied to an object, a space or a token, a card is a plain button and a steal or swap is left out (it only works on a slice or face) (5e7a4fa0).
- ❓ Ask a question can have several slides, host notes, a countdown and who answers: its ✎ Question… (it was Edit slides…) opens one dialog with all of them, and N shows its slides in order in play. A board game's new ❓ Question space asks whoever lands on it (0c7ed1ad, 32cd845f, 1441a507, d0d9a2fc).
- A question pop-up can give tokens for a right answer, like a tile: 🎁 in its ✎ Question… dialog, named on ✔ Right and the chips' ✔ while it's up (cf2bf34b).
- Players can answer a question pop-up (an RPG riddle, a question space) on their phones, typed or multiple choice, until its answer is shown (94b3f302, 7618f9d8).
- The tiebreaker can mark a wrong answer (✘), so a player who missed shows it: their chip's ✘, their menu, or their number then Shift+Enter, with no points (one step: Ctrl+Z takes it back). Its points and marks say they're the tiebreaker's in 📜 Log, which can change them to ✔ / ✘ (24af409d).

### Changed

- A show saved with a 🤫 card out from a question pop-up or the tiebreaker, resumed in an older version of the app, takes that card off the phones (the rest stay out) (780d7710).
- ⏱️ Start the countdown automatically now covers the tiebreaker and question pop-ups: in ⚖ Rules it reads **Start the countdown when a question shows**, with a line under it saying the Final always starts its own countdown and a partner clue starts it on 📤 Send and start. The tiebreaker has its own ⏱️ Countdown in the editor, and a question pop-up has the status line's ⏱️ Start (not on a slides round) (7b1f3d9e, bfac22d5, 1d5d4067).
- 💠 A token's or stat's **Shows** is **Everyone**, **🔒 Only its holder** or **🔒 Host only**, and its **On the plates** tick puts it on the plates in every round: under the score on a board, on each player's card in RPG and board game rounds (text and tags can be ticked too, for the cards). Saved games show what they showed: a round whose cards had other tokens keeps them as its own choice in ⚖ This round's rules; a game open in the editor across the update keeps its undo history when the update changes nothing else in it (309278db, 9afa5a0c).
- **Nothing but the score** now covers RPG and board game rounds' cards too, except rounds that keep their own choice (309278db).
- An older version of the app opening a game saved by this one shows names and scores only on RPG and board game rounds' cards (309278db).
- 🎨 Theme › **Score bar** and its colour are **Plates** and **Plates background** (the Score plates looks are **Plates** too), and 💠 Tokens & stats › **Score plates** is **Plates**: one name for the players' row in every round (29bf46ef, 210b9949).
- The **📱 chip** and the ▶ Play **📱 Phone buzzers** card no longer list every player again: they show the room (its code and link, who's asking to join, 🔒 Lock seats…) and a short line of who needs you ("Bob 📵 lost 0:40"), or **Everyone’s in**. Click a name for their row in 👥 Players (110595ca).
- **📺 Show the Starting soon card** (was 'Show the join screen') is in 📺 On stream beside the card's words and countdown, and the card's own host line can ✔ Add someone asking to join and start or stop the countdown, so the setup page stays off stream (e3735fe4, cee18e24).
- **📱 Free seat** with the seats 🔒 locked: besides its toast, the 📱 chip says so while it lasts ("📱 3/4 · Ann waiting, seats 🔒"), until you untick 🔒 Lock seats (3a076d5e, c6bc921c, cbfa44b7).
- **Player fixes made during the show are kept:** a name, colour or picture fixed in 👥 Players mid-show is kept with the game (one step the editor can undo), so next week's show has it right. Players added or removed mid-show stay tonight's: at the end, **Keep tonight's players for next time? (＋ Dee, − Cy)** offers **💾 Keep them** (14479bd8, 22a9cc8f).
- The bar's **⬛ Cover** button is **⬛ Be right back** (**▶ Back on** while it's up), and its tooltip quotes your card's words; `K` and `B` still work. On a tablet held upright the bar can take a second line (the stage keeps its size), and on the smallest phones it shows as ⬛. With a mouse, the bar's buttons show as their signs under about 990 px wide (it was 940), so the longer words never take it to a second line (4c048d05, 5edb0f05).
- The bar's **🙈 Hide** button (`H`) is **⛶ Stage only**: your controls go away, and in one window viewers see only the stage. 🙈 now only ever means "viewers stop seeing this" (895dea01).
- In one window, **👁 Show secrets** (👥 Players), **👁 Show its buttons** and the Name box's **👁 Show** (✎ Edit board), a hidden object's and 🤫 Send a card's **👁 Show**, and the Final's **👁** are one **🫣 Peek**: held to see (👥 Players, the Final's wagers), or on until its box closes where you type or click behind it. A ❓ question button's masked Answer in ⚙ Buttons… has one too, and with it on, its **Edit slides…** goes on to the answer slide. A 🔒 stat that's masked in 👥 Players has a **✎ Set…** for its new value. While a peek is on, the **⚠ Viewers see this** chip lights, and a small one shows beside the Peek (bbf64c99, ead25b06, 33c2569a, 5a14591e, 4fb60912, e8679546).
- In one window, where the host panel is on stream, a 🔒 token is never named there: it's "🔒 Token N" in menus, the checklist and the score log, and History and Undo leave hidden reward parts out (25a99ed3).
- A question's reward that comes back (Redo, ↩ Count again, Give to…) never puts a player past a token's max or gives a second of a one-of-a-kind token: the part that doesn't fit is left out, and the toast says so (25a99ed3).
- A game made with this version, opened in an older version of the app, keeps its tokens' counts but loses their icons, Spend results and worn looks (25a99ed3).
- 📜 Log: a single score's **↶ Undo just this score** (and in Scores **↶ Undo** / **↷ Restore**, **↶ Undo all** / **↷ Restore all**) is **✕ Don't count** / **↩ Count again**: it never was an Undo step (`Ctrl+Z` doesn't touch it), and only ↩ Count again brings it back (df90803e).
- Every way to play a used tile afresh says **↩ Put back on the board**: a used tile's right-click (it was ↶ Reopen this tile), a 📜 Log row (↶ Reopen tile) and the status line's menu, **↩ Put back on the board… ▾** (↶ Reopen a tile… ▾). The status line's quick **↶ Reopen <tile>**, which opens the clue you closed last just as it was, keeps its name (092ddeea).
- `U` lets everyone buzz again once everyone has missed (`0` still does): it's one ↺ Reset buzzers step `Ctrl+Z` takes back, and the buzzers' row says "Everyone missed: reveal the answer, or U / ↺ Reset lets them all buzz again" (4ae9749a).
- The award row's green and red buttons say their job: **✔ Right Ann +$400** / **✘ Wrong Ann −$400** when they judge (one player at the clue's value, or a Daily Double's wager: the other one switches the verdict, as the player's ✔ / ✘ do), **＋ Give** / **− Take** when they add on top (another amount, several players, no clue open). They were ＋ Award / − Deduct. Each keeps its width when its job changes, and on a Daily Double's question with nobody picked they name its player (dca49b01).
- The check's fixes say their job as the green and red buttons do: "✔ Right Ann $200 ▶ board" / "✘ Wrong Ann −$200 ▶ board" judge one player at the clue's value (or the Daily Double's wager, a steal, a board game's question), "＋ Give Ann $300 ▶ board" / "− Take" add on top with another amount, and a question pop-up's is "＋ Give … and close it" (1b623f62).
- `Esc` on a wheel or dice whose score effect isn't given yet asks in the check, as `N` does (about that only), and `Esc` again there goes on without it; it used to only say so in the status line. A board game's own roll or movement wheel still says so there first, and `Esc` again closes it without it (7d542a8f, 498b3a73, 68d9539a).
- `R` on a wheel or dice tile before its question asks in the check, as `N` does: spin or roll it first (🎡 Spin! / 🎲 Roll!), wait while it turns, or close it (Show question ▶); `R` again there shows the answer anyway. It used to only say so in the status line, and with the controls hidden in one window it now holds, so nothing shows on stream. With the scores (`S`) over the wheel or dice it asks too, and its fixes put the scores away first (65a552bf, 75361a11).
- Putting a used tile back on the board with points still given for it no longer shows a toast as well: the panel's strip alone says who keeps the points, with ↶ Take them back · Keep them (b593447f).
- A click on the stage that starts a 🤝 partner clue's countdown says "Countdown started" with **⏹ Stop the countdown** (it said ↶ Undo, but `Ctrl+Z` never took it back) (79e5ac48).
- A question in the panel or a window with no text box puts the keys on its Cancel, so `Enter` or `Space` never answers it by accident: a locked door, 📜 Log's "Undo 5 steps", a token's Move, the sound warnings' ↻ Restart and the editor's Discard and history questions (87d0055e).
- The Final's **Ignore the limits** reads **Ignore the limit**, as on a Daily Double, and the line beside it says the max the same way: "(max: their score, or $2,000 if they have less)", or "(no max now)" once ticked. The "type less" tips say the same (b79334d3).
- Leaving a round says where it goes: **Next: <round> ▶** ("Next: Double Jeopardy! ▶"), or **🏆 Results ▶** after the last (it was Next round ▶, the Final's name ▶, End game ▶ or Finish game ▶), on the blue button, the round's ▶, the stage menu, the Final and the question that asks first ("12 clues are left in Jeopardy! Go on to Double Jeopardy!?"). A long round name is cut short (…) on the buttons, in full in their tooltips. Go to <round> ▶ is only for a jump to a round picked in Go to round that isn't the next one (2bb9db93).
- On a slides round's last slide, `N` no longer jumps to the next round: click **Next: … ▶** (`N` and `Enter` say so; `Space` is a click only on the button reached with `Tab`: with the keys left there by a mouse click it plays or pauses the slide's video, as anywhere; with a player picked, `Enter` there still gives the points), as on a played-out board, so only a click leaves a round. In an RPG round `N` says where its ▶ is, and a Final nobody plays takes `N` twice, as its reveals do (6b408409, 2b1fa1b0, ffe9fb7e, f56f7997).
- The folded points row is **± Points…** everywhere (it was ± Adjust score, a partner clue's ± Other points… or the tiebreaker's ± Also give points…); its tooltip says what the points are for there (af869f27).
- The windows are named as their buttons: **❔ Help** (it was ⌨ Keyboard shortcuts; its keys are under **⌨ Keys**), **🔊 Sound** (it was 🔊 Test the sound) and **⚖ Rules** (it was ⚖ Game rules), which during the game has **This round**, then **Every round**. The pre-game card is ⚖ Rules too, the ⚖ button's tooltip names 📺 On stream with the rules, and the full-game notes ("⚖ Rules › Most players") and 🕘 History ("Play › Rules") say it the same way (1bcd5f8f, 9fa2bbdc, acb3e7aa).
- When the buzzers open (**Open the buzzers**) is in **⚖ Rules › Countdown**, before and during the game, shown while phone buzzers are on (the 📱 list says it and links there; it was under ▸ Buzzer options). Changed during the game, it counts from the next clue, and the editor's 🕘 History files it under ⚖ Rules (its Go there opens them) (c53e3341, f3923844).
- Right-click **⬛ Be right back** for **✎ The card’s words…**: it opens ⚖ Rules at 📺 On stream with the keys in the card's words. Before the game the field is **⬛ Be right back card (K)** (it was Cover card (K)), and 🕘 History says "Be right back card text …" (764d5372, 1833d408).
- A player's tokens and stats are **their sheet**: their menu's 👥 Their tokens & stats (`I`) is **👥 Their sheet**, and 👥 by a name in an RPG or board-game box reads "Ann’s sheet" (bb53f28c).
- ⇄ means only Swap: **Convert** in 👥 Players, **Everyone else** in 🤫 Send a card, **↔ Both ways** on a board-game link, **★ Make it the main look** and **📍 Move <name> here** in the RPG editor (each had a ⇄ in front) (81e6137a).
- The Final's reveals say whose: the blue button is **Show their answer ▶** / **Show their wager ▶** (it was Show answer ▶ / Show wager ▶), and a ✍ clue's 📺 Show answers is **📺 Show their answers** (1d171376).
- A tie at the end: **🤝 Declare co-winners** is **🏆 Declare co-winners**, so 🤝 means only partner clues (6fb2b8e8).
- What you change during the show says how to keep it: **💾 Keep for next time** (it was 💾 Keep in game on ✎ Edit board and an RPG screen, and 💾 Keep on an object's card), the notes say the changes "last for tonight unless you press 💾 Keep for next time", and the wheel edit's buttons are **💾 Keep as a new wheel…** and **💾 Keep, replacing “…”…**, whose questions answer **💾 Keep** too (they said 💾 Save and Replace) (441fd488, 84d4d8e5).
- In a board game's turn, **◀ Back 3** is **⤺ Move back 3** (the slot reads "⤺ Move Ann back: 3"), and the Steps box's tooltip says Ctrl+Z puts a wrong count back (c705e554, f0cf7fca).
- The stage's plate for who is answering reads **🎤 Ann is answering** (it was 🔔, which is for buzzing in) (fc706404).
- A Daily Double's player is **who picked it**, as on PARTNER UP!: the menus' ⭐ Ann found it is **★ Ann picked it**, and the box asks **Who picked it?**. The stage's splash is unchanged. ❔ Help's filter still finds them by the old words (“found it”) (b44f075d, 1a84df79).
- With teams, **⛔ Kick all** asks before taking everyone off a team ("Take everyone off Red? The 3 phones on it can’t join it again for 2 minutes."). A single ⛔ Kick still acts at once (2fd23d89).
- The two phone switches say what each does: **New players can ask to join from their phone** is saved with the game, **🔒 Lock seats (tonight)** is for tonight's room only (no new phones, no switching seats) (c8026a21, 3172e3ff).
- The start score column reads **Start score (tonight)**: start scores aren't kept with the game (each player's starting tokens still are), as the tooltips and the 👥 Players line now say (ee6864d7).
- The join code on the stream reads **📱 Join on your phone** while new players can join and **📱 Players’ buzzers** when they can't, the Starting soon card too (it said "Buzz from your phone" even when nobody could join) (d77f4ec9).
- A tile's or a board-game space's right-click shows its own lines first, then the stage's menu, so ↶ Undo · ↷ Redo and ⬛ Be right back are there too (a space's lost them) (6772acf5, 341157ad).
- A countdown of a minute or more reads in minutes on the stage and in the host panel: **5:00**, not 300 (the check's "4:59 left" too) (81e7a0a3, 87351bab).
- A shop on the stage closes with **✕ Close shop** (it was 🚪 Leave shop), so 🚪 only ever means Exit (08846ec9).
- A Final wager in shows on the plates as a dot in the player's colour, not a ✔ (✔ means right); in the host panel a phone's wager in reads **📱 📨** (it was 📱 ✔), and the ✍ answers box marks an answer in with 📨 (3595e060, 6c50cab3, ac6153ec).
- PARTNER UP!'s choices read the same everywhere: **🤝 Make Bob the partner**, and for the one who picked it **🤝 Ann plays it alone (Solo)** (their own menu said "Make Ann the partner"); ❔ Help's filter finds their row by the old words, a name in them (173640e5, 1a84df79).
- A button for “the picker” now means whoever's up: in a board game, whose turn it is (its Who reads **Whoever’s up (★ picker, 🎲 turn)**; it was The picker (★)). So does a wheel's score card with nobody tagged, and a shop's buyer. The ▭ Scores window lights whose turn it is in a board game (c8499173).
- Points given in a board game (a question space, a pop-up) no longer decide who picks in the next board round (47939b8e).
- Board games: `P` then a number makes it that player's turn (the status line says "Whose turn: press 1–N", and their menu's 🎲 Make it their turn shows `P, 2`), and `Shift+P` is Next turn ▶, asking first as `N` does while the turn isn't played. The stage's right-click menu has **🏁 Roll-off: who goes first** (`O`) beside 🔀 Shuffle the turn order (1826f6b6).
- ⏭ Pass to Bob is **★ Next seat picks (Bob)** (with nobody picking yet, **★ First seat picks (Ann)**), and every roll-off is 🏁 and says what it decides: **🏁 Roll-off: who picks** on a board (it was 🏁 Roll for it), **🏁 Roll-off: who answers** in a buzzer tie (it was 🎲 Roll for it), **🏁 Roll-off for the win** on a tie for first at the end (it was 🎲 Tiebreaker roll-off). The roll-off's box says the same, and the ★ chip's tooltips say you can click a plate too; on a phone held upright, "Who picks first?" drops its "· or ★ a player" (still in its tooltip), so the longer button keeps the line on one row. ❔ Help finds each by its old name (4e884211, 20491bff, 0eae0104).
- A board game's turn banner shows 🎡 for a movement wheel and no sign for one space a turn (🎲 stays for dice) (62e97d5d).
- `D` with no dice on screen puts the last dice up ready instead of rolling them straight onto the stream: `D` again rolls them. Over a wheel or dice whose score effect isn't given yet, it asks in the check first, as `Esc` does (3a6e7d9a).
- Board games: with a space's dice (or 🎲 Dice) on screen, D rolls those, and the move waits until they're put away instead of replacing them: the turn box's 🎲 Roll (or 🎡 Spin to move) is greyed meanwhile, without its `D`, its tooltip saying why (7f493cf3, ef507204).
- RPG and board game rounds: moving a player reads one way, 📍 Send Ann to… from a player's or party's menu (it was 🗺️ Send to… and 🗺️ Move this party…) and 📍 Move Ann here from a place (it was 📍 Put Ann here and ▶ Move Party here). The party's sign is 🚩: 🤝 Regroup is 🚩 Regroup (G), so 🤝 means only partner clues (157b7a1b).
- Phone buzzers: ⏭ Skip Ann is ⏭ Ann passes (pass is the player's word) (0a3293bf).
- 📱 A phone's place in the buzz queue now reads **You’re 2nd in line** (it said "You're 2nd", which read like a place in the game), and a 🏅 place **🥈 2nd place · +$3** (needs the buzzer server deployed again) (150ba241).
- 📱 Phones say **your name** where they said "seat": **Pick your name**, **Every name is taken**, "The host freed your name", "Someone is already playing as that name", "A card went to you before this phone joined"; a lock reads **The host has locked the player list**. The note while the host is away is the same on the names screen and the buzzer, and a player's says "You’re still in" (needs the buzzer server deployed again) (06a1aa83).
- 📱 On phones, **Your tokens** is now **Your sheet** ("Your team’s sheet" on a team), as the host's 👥 Their sheet. With no token of their own to sum up, the line under the name says what's in it ("Stats", "The game’s tokens"), never a 🔒 one; with nothing to name, the link stands alone instead of beside an empty line (needs the buzzer server deployed again) (2a6aa065).
- 📱 A phone says a wager or answer is in with **📨 Sent** (and "📨 Al sent $300 for your team", "📨 Sent: B"), not ✔, which means right; after a dropped connection it reads "Sending again…" then 📨 Sent (needs the buzzer server deployed again) (767a7ba9, 8d8c8b55).
- 📱 A phone opened on a link to a game that's gone offers "Join another game", the same button every other end screen has (was "Enter another code") (needs the buzzer server deployed again) (f086e31c).
- 📱 The buzzer room now knows which phone page each phone runs, so older ones keep working through updates (needs the buzzer server deployed again) (77c45edf).
- A player's phone shows every ruling the same way, in green or red with the points and tokens won: the Daily Double now shows "✔ Right! +$1,000" over "Your Daily Double", a partner clue each player's own share ("✔ Got it! +$200"), and the end of the game "You came 2nd of 6" (needs the buzzer server deployed again) (15403605, 7a2a1c65, 53c85fea, 785a18ea, ccf5f372, f031535e).
- 📱 Phones on the new page no longer get the old verdict fields; a phone still showing the page from before keeps getting them until it reloads (needs the buzzer server deployed again) (ea9c5d75, 63a836fd).
- 📱 ⬛ Be right back reaches the phones in the card's own words ("Be right back", or yours), between clues too, not only mid-clue as "Paused" (needs the buzzer server deployed again) (0d8442b7).
- The 🏦 chip on the tools row always lists every game token (the Pot, a boss's HP), whether or not its plate is on the stage, so it no longer comes and goes; ❔ Help's keys list and What moved lately say so (3892997e, 060f07af).
- S puts 📊 Standings on screen (it was the Scoreboard, headed Scores); removing a player says their points leave the standings (296a9a8d).
- **▶ Spend** never asks first, from a token chip's menu or a player's menu (▶ Use, and in one window ▶ Spend or use 🔒 Token N, too): it's one step `Ctrl+Z` takes back (bfbf3e45).
- A token chip's menu in 👥 Players is the one token menu, headed by the token and whose it is ("🎟 Tickets · Ann"; in one window a 🔒 one is still "🔒 Token 2"): it starts with **− 1** · **＋ 1** · **✎ Set…** (its Set… reads ✎ Set…, as everywhere else), then ▶ Spend 1, Wear / Take off, Give to…, ⬇ Drop here and 👁 Show on the plates (64805a06, facd28d8, a4ae126c, 54a7553d, 96ff13ac).
- A player's right-click menu: a token's name (on its − 1 · ＋ 1 · ✎ Set… line) opens that token's menu in the same place, with ▶ Spend 1, Wear, Give to… and 👁, so the ▶ Spend 1 lines for what they hold are gone from it (in one window the ▶ Spend or use 🔒 Token N lines stay). A game token's plate and the 🏦 chip use the same menu, with the same lines as before (c7fdc15a, 9f43546d).
- **📜 Log** is one list, newest first, with an **Only scores** tick (the 🕘 History, Scores and Rolls tabs are gone); each score's **⋯** (or its right-click) has **Give to…**, **Change to ✔ / ✘**, **↩ Put back on the board** and **✕ Don't count**, a score for several players opens (**▸ 3 players**) to take back one player's part, and a roll says who it was for (72f606e7, 12551b67).
- The editor's 🎁 reward note says switching the verdict (✘ after ✔) takes a reward back (it said ⇄ Switch, and ⇄ now means only Swap) (4c85d6f4).
- 🤫 Send a card… and the cards out are one button, **🤫 Cards** (“🤫 Cards · 2 out”, orange when a phone missed one): its box starts with **Out now**, folded, then **Send a card**, with the 🪟 card window's picker. A card already out to the players you picked says so with an **Out now ▴** that opens its row. While the 🪟 card window is open, its button reads **🪟 Card window: Ann** (it was 🪟 Cards: Ann) (01cb1d93).
- Saves: a partner clue's sent cards are kept with the other cards out (older saves move over when opened; an older app opening a newer save drops them from the phones until ↻ Send again) (d15dfaae, fa9cda3a).
- 🤫 Cards › Out now lists a partner clue's sent cards too, under its tile, with ↻ Send again and ↩ Take back, and counts them on the button (cf6e440f).
- Help: the hosting guide says where the cards out are now (7386c8c5).
- A countdown button on an object, a space or a token says ⏱️ Start 30 s, as a wheel slice's does (it said Countdown 30 s). A slice's or die face's ⏱️ Start sits in its row of buttons now (it was beside Who was it for?) (d4287d8e).
- 🎡 A wheel slice's or die face's countdown and score effect are in its **When it lands** list (in ▸ More), in the order you get them in play: the ⏱️ Countdown box is a **⏱️ Start a countdown** button, and Affects score is a **💯 Change the score** with **Host confirms as a card** ticked; **＋ points** at the list's head adds a +500 card first. Saved games, and a show left open mid-spin, move over when opened, with nothing given twice (if their undo history could bring the old score effect or countdown back, it starts again). Older versions of the app open such a game with plain buttons instead: a card as a plain points button, a steal, swap, set, multiply or dice total as a "+$0" button that does nothing, a countdown as "Countdown 30 s"; no points go wrong (315c8651, 3c6ac035, 3d30ed6d).
- A show saved by an older version keeps what you'd shown, and Undo still works through it, when it's resumed (6fee1dd7, 46f4a176).
- Revealing and hiding is 👁 Show to viewers / 🙈 Hide from viewers everywhere (objects, spaces, pictures), and a hidden object's number no longer changes when another is shown. A hidden object's and a secret space's card says 👁 Viewers see it or 🙈 Hidden from viewers (b155d281).
- 🙈 Covered is 🙈 Hidden here (✨ Show all, 🙈 Hide them all again), and on an RPG screen it lists the hidden objects; Q (👁 Show next) shows the next one there too (cb4e4443).
- Older versions of the app show a carded or blurred RPG object as gone and a blurred space as “?”, and forget what you showed during a show when they resume it (2ddd73c9).
- In a board game, Next turn ▶ asks first when a 🏅 ranked card was shown and nobody was placed on it, and leaving a round says so too; the check now reads "Scenario 4 shown, no placements given" (it said "uncovered"). In an RPG round the status line notes it while it's pending (02762e47).
- An older version of the app opening a show saved by this one while a question pop-up was up doesn't show that question (b13caed6).
- With phone buzzers, the tied players buzz in on the tiebreaker (U opens their buzzers only, or they open at once as ⚖ Rules › Countdown says; 0 resets them, O rolls among them); before, it was answered out loud. A wrong answer locks that player out and the other one answers; once both have missed, U opens them again, and a miss then locks them out again and passes it on. A reload keeps who is answering. The other phones say they're not in this one, and the winner's says “🏆 You won the tiebreaker!” (never for points given during it) (that line needs the buzzer server deployed again) (9cc7ae26, 5aa040d9, 89757fea, 4c754ab6, 93235c7d).
- A question pop-up's points say where they came from in 📜 Log, and its players can be marked ✔ Right / ✘ Wrong as on a clue (one worth nothing too, for its 🎁): its box says what asked it (❓ Riddle cat: question) (25b68a95, 7618f9d8).
- In the editor, ❔ Help's and ⋯'s ⌨ Keyboard shortcuts is ⌨ Keys, as the keys window's first part is called (`?` still opens it) (399f20a2).

### Fixed

- A damaged or hand-edited save no longer lets ↶ Undo of ▦ Done send a partner clue's card to more phones than it went to (one person on a team read as the whole team): its sends in the step log are checked when the save opens, like the cards out (e50211dc).
- **The chroma-key warning follows player colours during the game:** a phone can no longer pick a colour the stage's chroma key would take out (it keeps its colour), and during the game **👥 Players** shows the same ⚠ on a row whose colour the key would remove (0ef41277).
- **🚪 Exit on the results screen keeps the results**, as ▶ Next game… does: it asks "Leave the results? They stay in the editor", and the editor shows **🏁 Finished game › View results**. Before, Leave threw the finished game away. Only that line's **Discard** throws it away now. In a player-only file, which has no editor, it says the results stay on its start screen (**View results** / **New game**) (665d2015, 189410b2).
- 📱 **Your tokens** no longer disappears from everyone's phone when the only player holding a token drops out or spends it, which told the room who held it. Phones now show **Your tokens** ("Nothing yet") whenever the game has tokens or stats players can see, even before anyone holds one. A buzzer server you run yourself needs deploying again for this (630792c5).
- In one window, editing a space's buttons mid-show no longer shows a question's answer on stream: in ✎ Edit board › ⚙ Buttons…, a **❓ Ask a question** button's Answer shows as **••••** (you can still type it), and its **Edit slides…** stops after the question slide unless the answer's 🫣 Peek is on (767356c1, 4fb60912).
- In one window, editing a space's buttons mid-show no longer shows a 🤫 card's words on stream either: in ✎ Edit board › ⚙ Buttons…, a **🤫 Send a card** button's words show as **••••** (you can still type them), and its **Edit card…** is off there (edit the card's pictures in the editor or with an audience window) (6e8c9249).
- In one window, where the host panel is on stream, the **📱 chip's list no longer shows the join code** when you hid it from the stream: it says **••••**, and **📋 Copy link** still copies the link (b486c818).
- In one window, a **✍ clue's 📝 host notes wait until the answer is shown**, as the Final's do: while players type their answers, the notes (which viewers can read there) might give the answer away. Buzz-in clues, slides and the tiebreaker still show them at once. They stay hidden while a new buzzer room is being started mid-clue too, and the answers already sent are kept (3fdeda53, fdc1c97e).
- 📱 On a player's phone, the **line under their name no longer shows 🔒 tokens only they can see** (a secret role a neighbour could read), not even as a count: it shows only the others. **Your tokens** lists them with "🔒 only you". While any player has tokens, every seated phone shows the line and **Your tokens** ("Nothing yet" when there's nothing), so a phone that holds a 🔒 token doesn't stand out. A token you show on the plates mid-show is no longer secret there either. A buzzer server you run yourself needs deploying again for this (6856ca17, 7a60fd40).
- 📜 Log › Scores: a score's **✕ Don't count** and **⇄** no longer sit on top of each other at 1280×720 ("U⇄do"): they're side by side (df90803e).
- `Enter` in the Amount box at the clue's value switches a verdict, as the buttons and `Enter` elsewhere do, instead of giving the points twice (dca49b01).
- With the controls hidden in one window, `Esc` no longer closes a wheel or dice with its score effect not given, unseen: it waits (the pill pulses), and so does a second `Esc` or `N`; `H` shows the check (7d542a8f).
- With the controls hidden in one window, a hint (such as N's "Round complete: click … to go on") pulses the **Show controls** pill instead of a toast nobody could see (b0086c77).
- In a wide board font (such as Press Start 2P), the join code's corner badge on stream no longer spills over a slide's words: the corner kept for it is as wide as the badge, or it shows just the code (d84eaa7d).
- Menu lines show a key only when that key does it right then, and the keys list matches. With a picture or a stage item picked, ▦ Done ▶ board shows no `Esc` (`Esc` puts the picture down first), and on a Daily Double's splash a player's number shows only on ★ … picked it, not on their Select too (2fcc1b01, 569ad0c7, 6423008b, e08f7332, fc14cbed, 6595d3de).
- Board games: `P` and `Shift+P` no longer set a hidden picker (a board game has none, and it carried into the next board round), and the 🎯 Pick a player wheel offers **🎲 Make it their turn** (or says "🎲 It’s Ann’s turn.") instead of ★ Make Ann the picker; as `P` then a number, it waits under the round's title card (a2b6df36, 1826f6b6, cce5056c, c196020c).
- Board games whose move is a wheel: W spins the movement wheel (it opened the first saved wheel) (7f493cf3).
- 🎡 Wheel's 📋 Ready-made wheel ▾ (it was 📋 Spin a ready-made wheel…), 🛒 Shop… ▾ and ＋ Spin another wheel too… ▾ are menus now, so an arrow key can't put a wheel or a shop on stream by accident (3673eea1).
- A roll-off on a board says "Who picks first?" and "Ann picks first!" on the stage, as the panel's 🏁 Roll-off: who picks does (it said "goes first") (fb683263, 0eb4a99f).
- RPG rounds: with NumLock on, the number pad's digits pick players, as the number row's do; the pad moves the party only with NumLock off (it moved the party either way) (fe410b3e, e6a5a711).
- 📱 On an iPhone a new private 🤫 card now gives the soft beep, as a pick or a verdict does (it only vibrated, which an iPhone can't). Sending a card again (↻ Send again) still doesn't nudge (needs the buzzer server deployed again) (006db0b8).
- 📱 A Daily Double's wager box on a phone no longer says only the host sees it (the host panel is on stream in one window, and the wager goes on stream): it says **shown on stream with the question** when ⚖ Show the Daily Double wager is on, or **shown on stream if the host shows it** (needs the buzzer server deployed again) (13a13e50).
- 📱 A wager or answer sent just as a phone lost its connection is sent again by itself once it's back ("Sending again…"), instead of asking the player to send it again; not if someone else put a newer one in meanwhile, and if the round closed meanwhile before it got there the phone says it wasn't sent (needs the buzzer server deployed again) (8d8c8b55, d0787369, 37852a57).
- In RPG and board game rounds, a game or opponent token on the plates (the 🏦 Pot, 👹 Boss HP) shows as a card of its own after the players' instead of vanishing; right-click it for − 1, ＋ 1, ✎ Set…, as ❔ Help's keys list says (4fbb0dcf, df56406c).
- A token shown on the plates mid-show (👁) now shows in RPG and board game rounds too, and Hide takes it off there as well (c4483d8a).
- 📱 A player judged on a question pop-up sees how it went on their phone (“✔ Right! +$100”), typed or out loud, as on a clue (b9e65abf).
- A question pop-up (❓ Ask a question on an object, a space or a wheel slice) survives a reload, the countdown no longer covers its words, and Ctrl+Z takes back Ask the question. A wheel, the dice or the scores opened over it go over it, and it's there again once they're put away; a second question waits until the first is put away. In a board game its band names whose turn it is. A saved one that can't be drawn is put away on load, and going to another round with one up still clears a wheel or the dice left under the scores (b13caed6, 6c0fd89c, ca2ac186, aa17853b).

## 2026-12-02

### Added

- 🎁 **A whole category can give tickets or items.** Under each category's name on the round's page (in a game with counters or items) is the same **＋ also gives** as under a row value (or **🎁 Also gives…** in its ⋯ menu): every tile in it gives that, instead of its row's, and a tile's own still wins. The tile's 🎁 chip says when it goes by its category's ("As the category's: 🎟 1"), the board shows the badge as before, and moving, duplicating, copying or pasting the category takes it along (c13d5ed8, 802ca133, 75f2fd8d).
- 🎁 **Questions that give tickets or items.** A row (under its value: **＋ also gives**) or one tile (**🎁 Gives…**, beside its Value) can give a counter or an item to each player you mark right, with the points or instead of them (a value of 0). Viewers see a small badge on the tile until it's played, the pop says it ("✔ Ann +$1,000 · 🎟 +1"), ＋ Award and the undo step name it. `Ctrl+Z` and ⇄ Switch take it back with the points, and a wrong answer never costs any. Each player gets it once a question, and on a partner clue only whoever guessed it, never whoever described it. A host-only counter or a secret item is given quietly, never shown on the tile. (77e76ec2, 3d03fc94, b81bd6cf, 643c142f, b776cbaa)
- 🤝 Partner clues, **each for themselves, on phones and the stage:** each racer's phone says how it went for them as they're judged ("✔ Right! +$400", "✘ Wrong", with anything else it gave), the picker's phone says "🗣️ You're describing!" while the others' say "🎯 Race to guess!", and while they type their guesses the stage's badge has a ✍ dot per racer that fills once their guess is in (never the words). (1cb0faad, 69174a1b, d71034d7)
- 🤝 Partner clues: **the picker against everyone else, each for themselves.** Set **Everyone else** to *each for themselves* in the clue editor: the picker keeps their part (they describe and the others race to guess, or ⇄ Swap the other way round), and you mark who got it under **Who got it?** (or their number, then `Enter`). They alone get the share and the board; the rest get 0, and ✘ Missed gives each of them their missed share. (26799f75, 4f90447f)
- At the top of **👥 Players**, in a game with stats or items: **🏦 The game**, the game's own counters (a 🏦 Pot, the Boss's HP) to change or set, and **⇄ Convert**, which turns score into a currency (or the currency back into score) for the players you pick, as one step `Ctrl+Z` takes back. Anyone who hasn't enough is left out and named. A player's right-click menu has **🛒 Shop for them** in a game with shops. (dfed55b7, 445bd1f6)
- The clue editor's and the Final's **answer tab** say when 📺 On stream › Show the question above the answer is on ("📺 The question shows above this answer on stream", with **Turn off**), and its **▶ Preview** draws the question's band over the answer, the slide a little smaller under it, as viewers will see it. (050e2734, 846927a2, 87c3e87b)
- **± Starting values** on the ▶ Play screen's 👥 Players, in a game with stats: each player's own starting stats under their row ("all mammals start with 4 gold"), blank for the stat's Start. In one window (this screen is on stream) 🔒 host-only stats aren't listed there: theirs are set in 📊 Stats & items › 🔒 Host-only starting values. (3a40ad69, 846927a2, 87c3e87b)
- After 🏅 Rank, each placed player's phone says where they came ("🥈 2nd · +$3", gold for 1st), between clues too, until another tile opens. That line, and a buzz-in clue's verdict, also say what changed on that player's score plate in the same step, as the stream's pop does ("✔ Right! +$200 · 🎟 +1"). (b88831be, 6f9626a7, e17516e2, 6c563410)
- A count on a score plate that changes during a clue or a slide (＋ Tickets, an item given) says so at the foot of the stage ("Ann 🎟 +1"), where before nothing showed it; the plates don't say it again when the board comes back. (c9019988, 2548e453, 6c563410)
- **📺 Show answers** on a ✍ clue with multiple choices keeps the A–F choices on the stage, each with how many picked it ("Stockholm ×2"), the right one still lit; **📺 With names** adds who picked each under it. (42972b0a, 89cdbb17)
- A buzzer room started again mid-game (📱 chip › Start a new room, after one was lost or closed): the 📱 chip says how many phones aren't back yet ("· 2 not back") and its list names them, with **📺 Show the new code**: the cover goes up with the new room's code and link on it, even if you hid the join code from the stream. `Esc` takes it down, and it comes down by itself once they're all back (a cover you put up yourself with `K` stays up, only the code comes off). On the phones, the box for the new code under "The room closed mid-game" is now the first screen's code box. (ab4b7a17, e49eac36, 89cdbb17)
- ▶ Play › 📺 On stream › **Show the question above the answer**: each clue's and Final's answer has the question's words in a band across the top, the answer slide drawn a little smaller under it. On in a new game; a game made before it keeps its answer slides as they were until you tick it. (708b87c5)
- **📺 Show answers** on a ✍ Everyone answers clue, once the answer is up: the players' typed answers go on the stage, grouped ("Persian ×2") with your ✔ / ✘, and **📺 With names** adds who wrote each. Never before the answer; one step `Ctrl+Z` takes back, and it comes off when you hide the answer or close the clue. (68acb868, 942c0ae4, f41d31a2)
- **🏫 Classroom board**, on the first screen beside ✨ Try a sample game: a game for a class, ready to play. A 4 × 5 board of school questions, four teams (Team 1–4, to rename) who take turns in seat order, misses that cost nothing, and no phones needed. ＋ Add round has a Classroom board template too: the board alone, with turns in seat order and misses that cost nothing as its own rules, the game's settings and players left as they are. (b8bc5f5b, 4e903238)
- ⚖ Game rules › **🏅 Placement points**: what 🏅 Rank gives 1st, 2nd, 3rd… in every round without its own ("5, 3, 2, 1, 0"; places past the last get 0). Blank, it's N down to 1 as before. The rules' summary shows it once set, and Ctrl+Z takes a change back. (04428da6)
- **⚖ This round's rules**, a fold on each round's page: whether misses cost points in this round, its 🏅 placement points ("5, 3, 2, 1, 0"), the counter that's the big number on the plates, and on a board who picks next (whoever scores, the picker keeps it, in seat order, or whoever scores else the next seat). Each one left as "As ⚖ Game rules say" goes by the game's rules. While ⚖ Game rules' Classic Final is on, a Final's own "players at 0 or less can play it" box is greyed and says why. (4e62f0ff, 6d0c490f, 99826517, 5dafe817)
- 📊 Stats & items: each stat says whose it is (each player or team, the game, or an opponent with its name, such as The Boss), who sees it (on the stats strip, only on the player sheet, or 🔒 host only), whether it's **On the score plates** (greyed for a host-only one) and, for numbers, whether it **Never goes down from play**. An item's Secret tick is now Everyone sees it / 🔒 Host only. New presets: 🎟 Tickets, ❤ Lives, 🏦 Pot and 👹 Boss HP. **The score plates show** at the top of the page picks items and counters, items only, or nothing but the score. Each change is one step Ctrl+Z takes back. (c98d3413, 8ed54851, 7935a082)
- A covered item can be **🏅 Ranked when uncovered** (a tick under Covered in play in the editor), for a debate's scenarios or a task's entries: uncovering it opens 🏅 Rank headed with its card's words ("Scenario 3", never what's under it). Going on to the next slide, round or the board with one uncovered and no placements given asks first: "Scenario 3 uncovered, no placements given", with 🏅 Rank Scenario 3. (ee832fc1, 4f5a8d3c)
- **🏅 Rank** (`Shift+Q`, or 🏅 Rank on the tools row) gives placement points, for a debate, a drawing or any task you judge by ranking: press the players' numbers best first (`=` ties one with the one before, anyone left out sat out), then Enter gives them all as one step Ctrl+Z takes back, with a 🥇🥈🥉 pop over each plate. Points are N down to 1. The Rank row sits where the Amount row is, so the stage keeps its size. Ranking the same clue or round again replaces the ranking before (Ctrl+Z brings it back), and the 📜 Log tells a ranking as one line: "🏅 Debate: Cat 1st +4, Ann 2nd +3". (02b10b40, 942c0ae4, 5c2560c0, a019b943, f41d31a2)
- Drag an item from one player's score plate onto another's to give it to them, as one step Ctrl+Z takes back. A count that changes on a plate ("🎟 +1", "Mario +1") blips over it for a moment; the plate keeps its size. (30451d30)
- Stats and items work in every round of a game that has them: **I** opens the players' cards (stats and items: give, take, pass on, use) over the host panel, and a player's right-click menu has 📺 Show their sheet, − / ＋ for their first three counters, ▶ Use for what they hold and 🗂 Open their card. In one window the menu never shows a value, leaves out host-only counters and calls a secret item "an item". Outside RPG rounds an item's Use does what it can (points, stats, items, sounds, wheels, dice) and says when a move needs an RPG round. A game without stats or items is as before. (8870865f, e6e943fe)
- **🛒 Shop…** on the tools row in every round of a game with shops: the shop goes on the stage for the selected player (else whoever picks), as in RPG and board game rounds. Buying is one step Ctrl+Z takes back. (a996938e)
- A round can make a counter its headline: the big number on the score plates (and the stats strip) in that round, with the score moving onto the plate's row. Not on the Final or the end screen, and the winner is still whoever has the most points. The checklist warns when a round's headline counter is gone, host only, or not each player's own number. Set it on the round's page, in ⚖ This round's rules › Big number on the plates. (3bc8178c, 4e62f0ff)
- A game's or opponent's counter (a 🏦 Pot, the Boss's HP) has a chip on the tools row with − and ＋, and, when it's marked for the score plates, a plate of its own after the players' that you can right-click for − 1, ＋ 1 and ✎ Set…. Each change is one step Ctrl+Z takes back. In one window a host-only one has no chip and no plate. (64006b9e, 091de7eb, 2c668f5d, f41d31a2)
- The score plates show what players hold: once anyone has an item (or a counter marked for the plates), each plate gets one thin row under the name with those counters ("🎟 2") and items (a picture, else the name), "+3" past what fits. The plates and the stage keep their size, and a game with none looks as before. Host-only counters and 🔒 secret items never show there. A game that already hands out items now shows them on its board rounds' plates too. To keep plates as they were, pick 📊 Stats & items › The score plates show: Nothing but the score. (4fe63324, c98d3413)
- A **🔊 Play a sound** button (an object's, an item's Use, a wheel slice's, a board space's) can play one of the game's sounds from 🔊 Sounds, such as Right or Wheel lands, with no file to add: as 🔊 Sounds plays it, at its volume. In one window it says "Play a sound", never the file's name. (28891295, 091de7eb)
- **Shift+P** passes the pick to the next player (the last one wraps round to the first), as one step Ctrl+Z takes back. In a round played in seat order (or by whoever scores, else the next seat), the board's status line has ⏭ for it too and says the round's rule: "Maya picks (in seat order: Bob next)"; a round in seat order starts with the first seat picking, without asking who picks first. (247e2d19, 942c0ae4)
- ⚖ Game rules › **Classic Final: players at 0 or less sit it out**, for games with a Final: as on TV, whatever each Final's own "players at 0 or less can play it" box says. Their wager row says "sits out: classic rules", and you can still tick them in. (7b7053fd, 6d0c490f)
- ⚖ Game rules › **Misses cost nothing**: a wrong answer takes no points. ✘, a Daily Double's miss, a partner clue's ✘ Missed and a wrong Final mark the player wrong (still locked out of the buzzers) and pop "✘ Ann $0"; the buttons say $0, the Log says "✘ cost nothing (was −$200)", and ⇄ Switch to ✔ gives the points. − Deduct with no question up, ✎ Set the score…, the shop and wheels, dice and buttons that take points still lower scores (✅ Before you start warns about those). The Final shows ✘ WRONG · $0. (47a29ef1, f3aa1550, f41d31a2, c9b0483d, dac54651, cb3371d9, 6bec99de)
- ✅ Before you start says when you'll copy cards by hand: a game without phone buzzers that has 🤝 partner clues or 🎭 deals gets a note (no more "✓ Nothing to check"), with 📱 Use phone buzzers and 🤝 Make them normal clues. The second is for tonight only: the partner clues play as normal clues (anyone can buzz, and with phone buzzers players can Pass), the saved game keeps them, and Ctrl+Z takes it back. The editor's checklist notes deals without phones too. (12a38320, d0be4096, 5bd96cd3)
- 🔔 Test the buzzers, on the pre-game screen's 📱 card once a phone is in: a practice buzz before the game. Phones say "Get ready…" then light up (too early still waits, as in the game), and you see who buzzed in what order with their reaction time, and which phones never buzzed in time (⚠ no buzz in time: too early and not again, or a phone not working). The phones say it's a practice ("You were first!", "Ann was first"), never that someone is answering. No points, nothing in the log. (1fb0f12d, 00c16b3e, 68e26d19, 64e78d04)
- 📺 Show the join screen, on the pre-game screen in one window: viewers see the Starting soon card on the stage (the title, the countdown, who's playing and, with phone buzzers, the room's QR code and code), the same size and place as the game's stage. Esc or ◀ Back to setup goes back, and Ctrl+Enter goes back to start the game, so a question Start asks shows. (7f3a717c, 7ad2d108)
- 🖨 Answer key: every round's clues, answers and host notes, the Final and the tiebreaker, on a printable sheet in a window of its own (or 📄 saved as a file, to open on your phone). On the pre-game screen under the mode cards, and in ❔ Help during the game. In one window, where you don't see answers before revealing them, it's the sheet to keep at hand; it's never shown on the stage or the host panel. (d6916678)
- Phones give a soft nudge (a short buzz and a quiet beep, no flash) when something comes for that player alone: "Your pick!", their Daily Double, "Your turn!", a wager or answer box opening, their verdict, everyone waiting on their wager. Once each. (55c26a69, 890f47e7)
- Phones show the answer once it's on screen: "Answer: …" under the question after 👁 Reveal answer, and in the Final from its answer on through the reveals (never before). (723c7ab5, 890f47e7)
- The player holding up the Final is told: once a player's wager is in, their phone says whom the question still waits on ("Waiting on Cat…"), and the last phone missing says "Everyone's waiting on your wager". (282bf09b, 890f47e7)
- A phone's wager box says where the player stands, as well as their score and max: "2nd of 3 · $400 behind" the leader, or "1st of 3 · $200 ahead" of the next (teams: among the teams). (f9059e3e)
- Phones in a board game round say whose turn it is, and "Your turn!" on that player's phone (their team's, with teams). (96aadcff)
- The board's status line says who picks: "Maya picks · pick a tile (arrows + Enter)". Before anyone does, with two or more players, it asks "Who picks first? 🏁 Roll for it · or ★ a player", and 🏁 Roll for it rolls for everyone. (92f34efd, a5c6f4ec)
- Start game ▶ asks first when phone buzzers are on and some players' phones haven't joined: "Bob and Cy haven’t joined on their phones. Start anyway?" (it goes once they're all in). With teams it names the team: "Red has nobody on a phone yet". (8a63144b, 209f03f9)
- Scores on the stage count to their new value (about 0.7 s) instead of jumping: the score plates, and the Final's spotlit total. With Reduce motion on stream they change at once. (a18e1d1a, d0930935)
- After a miss, when the buzzers open again for the others, the stage says so: "🔔 Buzzers open" across the top, with each player, those who missed it struck through. (1829623a)
- ⚖ Game rules › "Show the Daily Double wager when the question opens": viewers see the stake as soon as the question is up, without pressing Show wager (off by default, as before). (0c02481c)
- The screen stays awake during a game: the ▶ Play screen (from the pre-game screen to the results) and the audience window while it shows the game hold a screen wake lock, asked for again when the window comes back into view. (326095f0)
- ⇄ Give to <player> for points given to the wrong player: on a score's row in 📜 Log › 🕘 History (right-click) or Scores (⇄), it moves the same points, for the same clue, to another player in one step Ctrl+Z takes back, the picker left as it is. ⇄ Switch to ✔ / ✘ there changes a verdict given on a clue. (10b80096, e564d6c8)

### Changed

- **📊 Stats & items**: a number or Yes/no stat has one **Shows** select (on the plates and the stats strip, on the plates only, on the stats strip, only on the player sheet, or 🔒 host only) in place of Who sees it and the "On the score plates" tick; a game's or an opponent's counter: on a plate of its own, everyone sees it, or 🔒 host only. A **Score plates** block after the stats has "The score plates show", the counters on the plates, and the rounds whose ⚖ rules make a counter the big number. 🎨 Theme › Score plates points there. (df252187, 87c3e87b)
- **📊 Stats & items** words: "Stats and counters" (was Player stats), ＋ Add a stat, Kind "Number (a counter)", "Spent in shops" (was Currency, now only for each player's own number; the preset is ＋ 🪙 Gold (spent in shops)), and a button's **🔢 Change a counter** (was 📊 Change a stat). A round's Big number on the plates says "The score (the game's default)". A board game's 🗂 Spaces… list is **📍 Spaces…**. (df252187, 34ed8069, 846927a2, 87c3e87b)
- Each player's own starting values moved from the table at the foot of 📊 Stats & items to ▶ Play › 👥 Players › ± Starting values (the page points there); only 🔒 host-only stats' stay there, in a fold of their own. (3a40ad69, df252187, 846927a2, 87c3e87b)
- **⚖ Game rules › Who picks next** is one choice for every board: whoever scores, the picker keeps the pick, in seat order, or whoever scores, else the next seat (before, only a tick for "Player who gets points picks next"; the other two were a round's own). A round's ⚖ This round's rules offers the same four, in the same words. The 🏫 Classroom board now sets seat order for the whole game. (70b23a4f, 273f27cd)
- **⚖ Game rules** comes in parts (Scoring, Turns, Final & specials, Countdown, Round intro, Host panel), and its closed line names every rule that isn't the default. (70b23a4f, f234bd63, 273f27cd)
- A round's **⚖ This round's rules** says, closed, the rules the round plays by, its own and the game's ("In seat order · as ⚖ Game rules: misses cost points · 🏅 1 for last, +1 each place up"), and ends with a **⚖ Game rules…** link that opens the game's rules in a window (a partner clue's "After a miss" has it too). (70b23a4f, 273f27cd)
- Mid-game, **⚖ Rules** opens with **This round**: the round being played's own rules, changed there and kept in the editor as one undoable step. A game rule the round sets otherwise says so beside it ("this round: misses cost points"), and the ⚖ button's tooltip says what this round sets. (70b23a4f, 273f27cd)
- **The Final's players at 0 or less** is in its ⚖ This round's rules: *As ⚖ Game rules say* (they play, unless the Classic Final is on), *Can play* or *Sit it out*. A Final's own choice now beats the Classic Final. The tick beside its timer is gone: a ticked one goes by ⚖ Game rules, an unticked one sits them out, as before. Their wager row says which rule sat them out. Changed while that Final's wagers are being taken, the rule says who plays is set already: tick players in or out there. (70b23a4f, f234bd63, f4782bcb, 273f27cd)
- On the board, **who picks is a ★ chip** on the status line ("★ Maya picks"): its menu ★ makes another player the picker, **⏭ Pass to** the next seat (`Shift+P`, in every round), **🏁 Roll for it** (`O`), and says the rule. The picker's right-click menu has ⏭ Pass to the next seat too. The status line's own ⏭ is gone. (70b23a4f, 273f27cd)
- The tools row's **🏁 Who goes first** is now **🏁 Roll-off**, and so is its box in the host panel while it rolls. (70b23a4f, f4782bcb, 273f27cd)
- **👥 Players** in a game with stats or items shows each player's stats and items under their row, in the one window: before, they had a window of their own that only `I` or a player's 🗂 Open their card opened. `I` and 🗂 Open their card now open 👥 Players (at their card). (03811bab, 592b4d72)
- Stats and items have one home, **👥 Players**, in RPG and board game rounds too: their box keeps a line of the players' names, each with 🗂 to open 👥 Players at theirs, in place of the cards it had. `I` opens 👥 Players at the selected player's in every round; **`Shift+I`** puts the selected player's sheet on screen (it was `I` in RPG and board game rounds). A player's menu: 🗂 Open their card is **👥 Their stats & items** (`I`), and each of their counters has **− 1**, **＋ 1** and **✎ Set…** (it had − / ＋ for three). **🛒 Shop…** is on the tools row in every round (RPG and board game rounds had their own in their box), for the selected player, else the party's first or whose turn it is. The game's counters without a plate on the stage at the moment (all of them in RPG and board game rounds, or while a clue is open) are one **🏦** chip on the tools row, whose menu has each one's − 1, ＋ 1 and ✎ Set…. A card's item drags onto another player's card; to put it on the screen, use its ⬇ (the stage is out of reach while 👥 Players is open). (dfed55b7, 28920f4b, e7413205, 445bd1f6, 89e854b6)
- One pop per plate: a player's score pop sits on their plate wherever the plates are up (the board, the Final's wagers and reveals, and now the ▭ scores window too), and a count on their plate that changed in the same step joins it ("✔ Ann +$200 · 🎟 +1") instead of a second pop. A newer pop takes the old one's place. With Reduce motion on stream the coin blip now shows for its moment, still. (c9019988, e17516e2, 2548e453, 6c563410)
- Every number on the score plates counts to its new value: a round's headline counter and a game's or opponent's counter plate (🏦 Pot, the Boss's HP), as the scores already did. A round whose big number is another counter shows it as it is. (c9019988, 6c563410)
- 🛒 Shop… on a board leaves the score plates in sight: the shop stops above the score bar, the buyer's plate is lit, and when their plate already shows what they pay with it says "Ann is shopping" instead of the balance again. RPG and board game rounds keep the whole stage. (c9019988, 6f9626a7, 6c563410)
- In one window, a clue's status line says "Answer hidden (one window: check your 🖨 answer key)", and the 🖨 answer key there is a link: it opens the sheet in a window of its own (keep that one off your stream), with **📄 Save** beside it to save it as a file. (2b55ef15, c51b6843, b151b2fc, 89cdbb17)
- The desktop app's audience and scores windows: the cursor, the ✕ and drag strip, and the "Host window closed" notice now come and go together, once the mouse has been still for 2 seconds, and that notice sits in the strip instead of a bar of its own. (97f186d3, 89cdbb17)
- ❔ Help's keys window lists where things went: **🆕 What moved lately** has the ★ picker chip, 🏁 Roll-off, 🏅 Rank on the tools row and no 📊 Scoreboard button (`S` still), ⚖ Rules' This round, and in the editor ⚖ This round's rules with its ⚖ Game rules… link, 📊 Stats & items' Shows select, ± Starting values and a question's ＋ also gives / 🎁 Gives…. Its filter finds 👥 Their stats & items, 🏁 Roll-off and Who picks next by their old names, and its Renamed line has Spent in shops, 🔢 Change a counter and 🔒 Host only too, and its During the game list has a player's whole right-click menu, ⏭ `Shift+P`, dragging an item between score plates, a game counter's plate menu and the 🏦 chip, 🛒 Shop… and 📺 Show answers. (5003216e, 699bccf1)
- **👥 Players in one window** has room for the players: it takes the band under the stage's whole width, its words are in the title's ⓘ and **Done** sits beside ✕, and each player's stats (narrow boxes), items (a chip each, with **Give →** and 🗑), **＋ Item…**, **👁 Show secrets** and **📺 Show sheet** share one line, so three players are in sight on a 1280×720 laptop where one was. 🏦 The game and ⇄ Convert share a line too. (7e81d1c4)
- The 👹 Boss HP preset's counter is named **HP**, so it reads "The Boss: HP" on its plate and menus, not "The Boss: Boss HP". (7e81d1c4)
- 📺 **Show the new code** puts the join screen's card on the cover (a QR code, the code big, the link), titled "📱 New buzzer code", in place of one small line. On a phone whose room closed mid-game, the code box reads "4 letters" in light type (not a code-like "BKTZ") and the old code leaves the header. (0eea9654)
- The stage's 🛒 shop: a long item name takes two lines at most, so its price and stock always show, and a sold-out ware has a bright **SOLD OUT** ribbon across it instead of dim red words cut off at its foot. (0eea9654)
- A player's right-click menu puts each counter on one line ("🎟 Tickets  − 1  ＋ 1  ✎ Set…"), so with two or three counters it still fits a laptop's window. (0eea9654)
- The tools row's counter chip reads "🏦 Pot 500 · 1 more ▾" (was "🏦 Pot 🏦500 +1 ▾": the 🏦 twice, and a "+1" that read like a gain); a counter with no symbol of its own shows 🔢, and its tooltip lists every counter's value. (0eea9654)
- A 🤝 partner clue played each for themselves says so in the same words everywhere in its box: "Each for themselves (press to leave one out)", **Ready:** Show question ▶ (not "Pair set": there's no pair), and "Who got it first? Click them (✘ Missed if nobody)" until one is marked (its foot has their chips, not a ✔ Got it). With a sheet or the scores up over a partner clue, its box says the blue button puts that away first. (065d21b4)
- **📊 Stats & items**: **＋ Add a stat** gives the new stat the next color, and in a game with no RPG or board game round it shows on the score plates from the start. The Shows choice for the stats strip says where that is ("On the stats strip (RPG and board game rounds)"). A shop's **＋ Add everything** leaves out 🔒 host-only items (they sell as a mystery item: add them one by one, marked 🔒 in the list). (c290ac7f)
- A question that gives something but is worth 0 shows **🎁 Mario** (what it gives) on its tile, on the stage and in the editor's grid, in place of $0; the grid marks a tile that also gives something with a 🎁. (c290ac7f)
- The counters and items under a score plate's number are a little bigger and bolder, with a shadow, to read off a stream. (214d9f0d)
- Words: the button by a name in an RPG's or a board game's box that opens 👥 Players is 👥 (was 🗂); a board game's **📍 Send to Start** (was 🏁), the tiebreaker's **↩ Back to results** (was 🏁), the picker's menu **☆ Clear the picker** (was ★ No picker), and a Final's rule says **Players with a score of 0 or less**. (214d9f0d)
- In a round whose plates show another counter as the big number (🎟 Tickets, say), each player's row in the host panel shows it beside their score, so you don't have to open 👥 Players to see it. (98824f66, 9f670015)
- The ★ picker chip's menu: the picker's own line, "★ Cy picks now · ☆ Clear", clears the pick; with nobody picking yet, ⏭ says **⏭ Start with Ann** (not "Pass to"). (98824f66)
- 🏅 Rank on the tools row is 🏅 (its name in its tooltip) on every screen up to 1520px wide, a clue's too: before, it was 🏅 on the board and 🏅 Rank in a clue. (98824f66)
- Rules in plain words: placement points left blank say **"1 for last, +1 each place up"** (was "N down to 1"), and a Final's "Players with a score of 0 or less" choice says *As ⚖ Game rules say (can play)*, the same words as its closed line. (98824f66)
- ＋ Add round: with a round open and no slides round yet, **📽️ Slides after “Jeopardy!”** adds the slides right after the open round (not after a Final: new rounds stay before it); **📽️ Slides (an introduction, at the start)** still puts a game's first slides round first. (98824f66, 9f670015)
- Words: the player sheet's list is **Items** (was Inventory), an RPG stage's right-click **🔤 Text here…** (was ＋, as on every other stage), a board game's stage menu **🔀 Shuffle the turn order** (was 🔀 Shuffle), and the clue editor's reward chip **🎁 Gives…** (was cut to "Also giv…"). The partner clue settings lose their stray "·" separators, and say "each for themselves" in their hint too. (98824f66)
- The "Category 3 $600 used up" toast is shorter, and goes as soon as another tile opens. (98824f66)
- On the ▶ Play screen in one window, the line about 🔒 host-only stats under ± Starting values is said once under the players, not under every player. (98824f66)
- Phone buzzers: when the room closes mid-game (closed, or lost), phones say "The room closed mid-game" with a box for the new code, instead of "The game is over". Players type the code you put on screen and tap their name. (d9c13dfe)
- The 📊 Stats & items page says its stats, items and shops are for every round: players' cards, sheets and score plates show them, and RPG and board game rounds have a stats strip too. (8870865f, e59c1ed2)
- With ⚖ Game rules › Scorer picks next off, the board's status line says the picker keeps the pick: "Maya picks (keeps the pick) · pick a tile". (247e2d19, 2f45e9d7)
- ✅ Before you start warns about a 🔊 Play a sound button whose file was deleted, or that has none chosen (in play it only says so). (28891295)
- A stat with a broken "where it shows" setting in a hand-edited save is now host only, instead of showing on the player sheet. (091de7eb)
- In one window, the Single window choice, the Going live note and the status line ("Answer hidden (one window: check your answer sheet)") now say that you won't see the answers before you reveal them: keep your own answer sheet, or use the separate audience window. (d17480c9)
- In the desktop app, the computer doesn't go to sleep during a game either: the ▶ Play screen keeps Windows awake (the screen was already kept on), and lets it sleep again back in the editor. (3780f04a)
- Desktop app: the audience and scores windows have no frame, so only the game is on stream. Drag an edge to resize one; move the mouse over it and a strip along the top (to drag the window by) and ✕ Close show, gone again once the mouse is still or leaves the window. They have no shadow either, so no white edge shows round them on stream. (26b1366, 768cd31, 329d3431)
- docs/SPEC.md §6.2 says who sees stats and items (src/lib/visibility.ts), docs/GAMES-MAKER-SPEC.md gives the round rules, and docs/keyboard-shortcuts.md lists Shift+P, Shift+Q and I. (0f077f9b)

### Fixed

- **👥 Players in one window** fades its last rows at its bottom edge again while more players are below, as ⚖ Rules and the keys do: since its Done moved up beside ✕, a list cut at the edge of the band under the stage gave no sign it went on (e5aa1f77).
- 👥 **Enter in a player's name goes to Done again in one window.** In the game's 👥 Players over the host panel, Enter in a name now puts the keys on Done (by ✕) and a second Enter closes the window, as it does elsewhere; it had only left the box, so the window stayed open (5488aa40).
- 📊 Stats & items on a phone no longer scrolls sideways: the Score plates block's "The score plates show" menu gives
  way to the page's width instead of stretching to its longest choice (7426bade).
- A slides round's page shows its whole slide again on a laptop screen: ⚖ This round's rules, folded, stays on the line with Round name and Host notes however long its summary (cut short there, in full in its tooltip), instead of taking a line of its own and shrinking the slide (928c90f5).
- In one window, 👥 Players named a 🔒 host-only stat ("Doom 🔒") on a player's card, on 🏦 The game line and on ⇄ Convert's buttons: it's **🔒 Counter 1** there now (numbered among the host-only ones) until **👁 Show secrets**, as a secret item is "🔒 Item 1". (7e81d1c4)
- ⇄ Switching a verdict (✔ then ✘) left the old "✔ Ann +$1,000" pop beside a new "✘ Ann −$2,000" (the net change, read as a $2,000 loss): the new pop replaces the old one and says the verdict it is now, "✘ Ann −$1,000", as her chip in the panel does. (0eea9654)
- A purchase made while a win's pop was still up joined that pop ("+$1,000 · 🎟 −1 · Mario +1", as if the shop paid out): a change on a plate joins a pop only in the same step; a later one says itself in place of the pop. (0eea9654)
- Going back to the board after a clue, the verdict's pop at the foot of the stage faded out over another player's plate for a moment: it goes at once now (the plate's own pop says it). (0eea9654)
- A pop or a change on an end plate ("🎟 −2 · Sword of a Thousand Truths +1") ran past the plate and off the stage: it shrinks to the plate's width, the name going first, the points and the rewards kept. (0eea9654)
- The player who picks next after 🏅 Rank saw only "Your pick!" on their phone, never their place: their phone says the place first ("🥈 2nd · +$2"), with "Your pick! Tell the host which clue" under it. (0eea9654)
- In one window on a laptop (1280×720), a 🤝 partner clue's box left ↩ Put back, ± Other points… and ▦ Done ▶ board half cut off under it: when they don't all fit, the tools row folds behind **⋯ Tools** (as in the Final's reveals), and the box's "🤫 No cards on this clue" line shares the line with who describes. (065d21b4)
- A shop that sells nothing yet is listed in the 📊 Stats & items checklist ("Shop “X” sells nothing yet") and left out of 🛒 Shop… and a player's 🛒 Shop for them; opened anyway, its box says to stock it in 📊 Stats & items. (c290ac7f)
- A player's color picker in a short host panel (👥 Players on a 720p screen) stays in the panel, beside the color box and scrolling, instead of opening over the stage. (c290ac7f)
- 🛒 A shop's box in a short host panel (1280×720) showed only its name and the Buyer row, with Buy cut off: the shop's name is on the Buyer line now, so the Buy row is in sight. (98824f66)
- A question worth 0 whose tile shows its reward ("🎁 Mario") was still called "$0" in the host panel (↶ Reopen, the "used up" toast, the log): it's "Category 3 🎁 Mario" there too. (98824f66)
- The ▭ Scores window (and an audience window opened or reloaded mid-game) showed a right answer's pop without its reward ("✔ Ann +$1,000", no "· 🎟 +1"): each window worked the reward out from what it had seen change, so one that came in late had nothing to add. The host now puts the reward on the pop itself, so every window says it, one that came in late too. (25d8cdb1, 4271b661)
- In an RPG or board-game round on a laptop, the tools row and the round's ◀ / picker / ▶ stay on one line again since 🏅 Rank joined the row: up to 1520px wide 🏅 Rank shows as 🏅 beside the round's navigation, and in those rounds 📊 Scoreboard as 📊 (their tooltips say them), so the host panel keeps its height and the stage its size. (87e5b22e)
- The first screen's ✨ Try a sample game and 🏫 Classroom board have their icon beside their words, not above them, so 📂 Open a game… is in view again under a notice in a 1280×720 window with a wider font (as on some Linux desktops). (f28404e7)
- A classic Final's wager row with a long name on a phone-wide window: "sits out: classic rules" stays on the name's line, ending in "…" where it doesn't fit, instead of dropping under it and making the row taller. (fdb416e4)
- 🤫 Send a card…: Tab to the card's words box when only its top shows over 📤 Send scrolls it up clear of the pinned foot, as it already did when none of it showed (the browser's own scroll leaves a box alone while any of it is in sight; wider fonts put it there as the box opens). (2fd4ee1a)
- In one window, a stat button that changes a 🔒 host-only stat (an object's, a wheel slice's, a space's or an item's Use) reads "a counter changed" on the button, in the step and in the message, instead of the stat's name and amount. (2c668f5d, 8444705d, 6919655a)
- The Daily Double badge on stage shows the player's name as a chip filled with their color, readable, instead of colored text on dark navy. (0c02481c)
- A reflex Ctrl+Z on an open clue no longer quietly undoes something from before it (a tile marked as played minutes ago): while nothing in the clue can be undone yet, the first Ctrl+Z asks ("Undo Sports $1,000 marked as played (from before this clue)? Ctrl+Z again"). (e0f54393)
- A reflex Esc on an open clue no longer uses its tile up: with no points given and the answer not shown, Esc puts it back (as ↩ Put back, Shift+Esc), still to play. Once points were given or the answer shown, Esc still goes back to the board at once, and a toast says Ctrl+Z or ↶ Reopen opens it again. (26234ae0)
- A click on the status line's ↶ Reopen while the keys were on a board tile no longer misses: the line named the tile until the press took the keys off it, then got shorter, moving the button from under the pointer. (0673aee0)
- Closing a clue too soon can be undone: Ctrl+Z after ▦ Done ▶ board opens it again just as it was (its ✔ / ✘ still its own, a Daily Double's wager, the partner clue, who was answering and who already missed it), so judging it again switches a verdict instead of giving points twice. The status line's ↶ Reopen does the same for the tile closed last while no other tile has opened since, and says who keeps points; a tile put back on the board to play afresh says who keeps points too ("Jordan keeps +$200"), and the panel offers ↶ Take them back. (0673aee0, e564d6c8, 1e9c7632, d2c977e3)
- The status line's ↶ Reopen no longer brings back an old play of a tile put back on the board and then marked as played since (it opened the earlier play with its answer showing): it puts the tile back on the board instead. (e4f35f06)
- ✓ Mark as played (skip it) now updates the status line's quick ↶ Reopen: it names the tile changed last, played or skipped (it kept naming the clue played before). (5451c64f)
- A reload or crash mid-countdown no longer loses the clock, on stage or on the phones: Resume brings the countdown back with the time it had left, paused (T starts it again) when the game comes back covered or a while later. (e21cc72e)
- ⬛ Cover now pauses the phones too, not just the clock: under it no buzz counts and none is too early (no penalty), answers and wagers wait (their boxes come back with what was typed), and phones say "Paused". Taken off, the buzzers open afresh, so BUZZ! lights up again for everyone. The host panel says the buzzers are paused. (3317f074)
- 🤫 Send a card…'s 📤 Send is no longer cut off at the bottom of its box: Lasts and 📤 Send (now full size) stay at the box's foot, in sight as it opens, and what's above them fades there while the box has more to scroll. (fbe4741f, f9e6835c)
- On a touch screen, a long press on a player or a board tile while hosting opens its menu and it stays open when the finger lifts (it closed at once, leaving no tap way to ★ Make the picker, ✓ Mark as played, 📱 Free seat or ⛔ Kick). (d8717ae2)
- A phone that buzzed during its early-buzz lock while someone else answers no longer says "Wait" after the lock is over: it counts the lock down ("Too early · Ann is answering · buzz again in 1s"), then says "You can still buzz" as the other phones do. (0e545fd9)
- In one window, leaving a game in the middle no longer puts the editor, with every question still to play, on stream: Exit › Keep & leave, and closing the tab then opening the app again, now open on the game's "Be right back" card (as a reload already did), with Resume game and Go to the editor under it. Exit's question says so. (d19568b0, e9b9f85e)
- In one window, a player's card in an RPG or board game round no longer shows a 🔒 host-only stat's value or a 🔒 secret item's name on stream: they wait for the card's 👁 Show (the item reads "🔒 an item"), and the steps, the 📜 log and the toasts about a secret item say "an item" ("Ann gives 2 items to Bob"). (fc001558, f2947a33)
- In one window, a Final wager you type no longer shows on stream as you type it: it shows as dots, and its box is empty again once it's in ("hidden", as a phone's wager is). Hold 👁 over the wager boxes to check the ones you typed. A wager typed in the reveals shows as dots too. (877013a3)
- In one window, a 🔒 secret item's name no longer shows on stream when it's used (the points it gives, in the 📜 log), picked up, listed in a player card's ＋ Item… list ("🔒 Item 1" until 👁 Show), or given or taken by the buttons of an object, a space, an item or a wheel slice: they say "an item". (8f21f1e9, f2947a33)
- A shop on the stage no longer names a 🔒 secret item: it's "🔒 Item 1", with no picture or description, and a 🔒 host-only currency's balance shows as •••. In one window the shop's box, a ware's menu and the toasts say "🔒 Item 1" too, and buying one says "Ann buys an item" (its points in the 📜 log too); short of a host-only currency, it says "Not enough", not by how much. (1528de60, fc68a744)
- In one window, a 🔒 host-only stat's number no longer shows on stream from a player card's − / + (its step says "Ann: a counter changed"), converting score to or from a host-only currency (no amount of it in the steps, the 📜 log or the toasts), or picking up a pile of one (nor "can't carry any more Gold (at most 30)"). A 🔒 secret item dropped on the stage shows as "📦 🔒 an item", not by its name or picture. (f2947a33, fc68a744)
- The board tile your keys are on is easier to find: the status line names it ("Enter opens Memes $200 · arrows move"), even while one window shows no ring on it, and its ring stays at least 3 screen pixels wide when the stage is shown smaller. (ccdad398, ea7cd649, babe4eb5)
- The score pop on stage for a right or wrong answer no longer looks like a win when it's a loss: it leads with ✔ on green or ✘ on red, as the Final's CORRECT / WRONG stamp, with the player's name in their colour inside ("✘ Bob −$200" no longer shows on Bob's green). It does for a question pop-up's answer in an RPG or board game round too, and a board game turn's question. (640ca77d, c9248954, 3236db83)
- The phone e2e files run on Windows too: `startBuzzer()` in tests/e2e/helpers.mjs starts the local buzzer server with node and stops it with taskkill there, and smoke's About check takes the 8-letter build hash git gives in a big repo. (61d85ad7)

### Removed

- The **📊 Scoreboard** button on the tools row. `S` still puts the scoreboard on screen (and takes it off), with 📋 Copy standings. (92e6b7c6)

## 2026-11-30

### Added

- Reveal boards: `Q` uncovers the next covered item, in the order of their cards (1, then 2…), one key a reveal. It's 👁 Uncover the next in the stage's menu too. (a479af5)
- A picture placed on a slide that you covered during the game can have its cover taken off again (✕ Take its cover off in its menu), as the stage's own items can. (a479af5)
- A text box on the stage has 🔠 Bigger text and 🔡 Smaller text in its menu, so a quick caption can be resized without the advanced editor. (a479af5)
- Dragging a picture or text box on the stage snaps it to the stage's middle and edges and to the other items, with a guide line while you drag. Hold `Alt` to move it freely. (a479af5)
- Copy a picture or text box on the stage to another screen: pick it and press `Ctrl+C` (or 📋 Copy in its menu), then `Ctrl+V` on the answer, the next clue or the board puts a copy there, in the same place. (a479af5, 293dae5)

### Changed

- Dragging a picture or text box on the stage is lighter: the game in progress is saved once it's let go, not all through the drag. (52ada0e, a321a98)
- On a touch screen, the handles and the turning knob of a picked picture or text box on the stage are big enough for a finger, and the knob sits further from the top handle. (e3fbb52)
- The keys reach the pictures and text boxes on the stage: Tab picks one (then the arrows, Delete, Enter and Ctrl+D act on it, until Tab goes on past it), and Shift+F10 opens the picked one's own menu. Screen readers hear each one's name (what it is, its number and its cover's label, never its words or file), and what adding, taking off, copying, moving, uncovering and covering again did. (e3fbb52, 0306c1f)
- The 🙈 Covered row's buttons say what they do to a screen reader ("Uncover 2", "Cover 2 again"), are big enough for a finger on a touch screen, and say "tap it on the stage" there; each cover on the stage is named by its label too. (e3fbb52)
- The menu of a shape, video or sound on the stage says ⚙ Edit the shape… (video, sound) for `Enter`, not Edit the picture…. (995cda1)
- The `?` key list's Pictures and text on the stage part now has `Tab` (picks one), `Shift+F10` (its menu) and `Shift` while dragging; the keyboard shortcuts page and the hosting guide say so too. (a9698e1)

### Fixed

- One window: ⚙ Advanced edit on the stage's items never shows a picture's, video's or sound's file name. One with no name of its own reads Picture, Video or Sound in Layers, the selected item's bar, its right-click menu and to a screen reader. (6fd1d49)
- Resume with my edits: the pictures and text you put on a clue's first question slide stay with it when that slide has nothing on it and was moved after another slide with nothing on it in the editor. They were dropped. (971e978, a6690d2)
- Partner clues, the picker against everyone: correcting who picked it (Someone else picked it) now leaves the new picker alone against everyone else, the old picker included, and takes them back in if they'd been left out. It used to turn the sides inside out. The stage says "everyone else" only when the host's panel does. (2e2bcb7)
- Partner clues with several on a side: with nobody on the other side, the check before Show question no longer offers a Solo that couldn't happen. It says nobody is on the other side and offers each player to put there, or Put back. `W` spins no wheel when it's the picker against everyone. (2e2bcb7)
- Partner clues with several on a side: a player's menu and the stage's menu say what the press will do ("Cat → the other side", "Cat → Ann's side", "Leave Cat out") instead of "Make Cat the partner", which could take a partner off. The stage's menu lists each player once. (2e2bcb7)
- Partner clues with several on a side: the score log names everyone who played ("Bob & Dan described, Ann & Cat guessed"), not only the first on each side. (2e2bcb7)
- 🤝 Partner clues by sides: taking the partner's side's lead out of the game no longer stops the countdown or closes the wheel; the next one on that side leads and the clue goes on. (7a6d6a1)
- A picture or text box turned on the stage can no longer be dragged or turned all the way off it: part of what shows of it always stays in sight. (7a6d6a1)
- In one window, a hidden covered item on the stage (or an unlocked placed picture) no longer shows its outline or frame on stream when the pointer passes over it. (7a6d6a1)
- Pasting covered items or a copied slide where nothing can uncover them (a card, an RPG screen, a wheel slice's slide; a copied slide pasted over a card), or ⧉ Same as the answer, no longer brings their covers along, which stayed on all game. (7a6d6a1, 8337db2)
- A game in progress saved with damaged stage items loads and plays on instead of breaking the stage's right-click and keys. (7a6d6a1)
- Holding an arrow key to move a picture or text box on the stage is one step: one Ctrl+Z puts it back where it was, and a long hold no longer pushes the rest of the undo history out. (52ada0e)
- On a touch screen, a long press on a picked covered picture or text box on the stage opens its menu without also uncovering it for viewers, and a finger sliding to a menu entry no longer moves it. (e3fbb52)
- On a touch screen, a long press on the stage beside a picked picture or text box opens the menu at once, instead of only putting the item down. (e3fbb52)
- On a touch screen, a finger that drifts a little while holding a picture or text box on the stage no longer nudges it (and logs a move step), and a tap on a picked covered one uncovers it as it should. (e3fbb52)
- A second finger on the stage (a pinch, a palm on a tablet) no longer makes a dragged picture or text box jump between fingers, and the first drag stays its own Ctrl+Z step. (e3fbb52)
- In one window, Enter, a double-click or the menu's Edit on a shape, video or sound pasted on the stage no longer opens the full editor while an item on that screen is still covered (it says to uncover them first, as ⚙ Advanced edit does). (995cda1)
- In one window, the stage items' ⚙ Advanced edit no longer opens the game's media list for 🖼️ Picture, 🎞️ Video, 🔊 Sound or 🔁 Use another…: it takes a file from your computer's own window instead, and what you add is listed in Layers as Picture, Video or Sound, never by its file's name. (995cda1, 0367816)
- Pressing `Esc`, `Ctrl+Z` or `Ctrl+Y` (or touching beside the item with a second finger) while resizing, turning or dragging an item on the stage no longer leaves the drag half open: it ends there as one step, so the item doesn't go on resizing under the pointer, and Undo and Redo stay in order. (995cda1)
- A turned picture or text box can no longer be pushed all the way off the stage at a corner: part of the item itself always stays in sight, at any angle. (995cda1)
- Deleting an item on the stage that was reached with `Tab` no longer picks the next item, so a second `Delete` can't take off one you didn't choose. (995cda1)
- Pasting an RPG screen's 🤫 secret object or hotspot on the stage no longer leaves an invisible item there: a hotspot isn't pasted, a secret object is pasted as a plain one, and what's announced counts only what was pasted. (995cda1)
- Resume with my edits: pictures and text boxes you put on a clue's (or a Final's, a slides round's, the tiebreaker's) question slides stay with their slide when you reordered, added or took out slides in the editor, instead of showing on whichever slide is now first. (995cda1)

## 2026-11-29

### Added

- During the game, right-click a picture placed in the editor (on a slide, or one of the board's 🖼️ Board images, under a tile too) for its own menu: 🔓 Unlock it to move it (then drag, resize and turn it), 🎨 Edit the picture…, ⚙ Edit the slide… (with the audience window open), bring to front or send to back, uncover it or cover it again, and take it off. The changes last for this game only, and each one is a Ctrl+Z. (3d3955c, 5f6b670, b1071ea)
- Pictures and text on the stage while you host: right-click the stage (or a tile on the board) for 🔤 Text here…, 🖼️ Picture here… or 📋 Paste a picture, or drop or paste a picture file on it. Drag one to move it, pull its handles to resize it and its knob to turn it; right-click it to edit its words or the picture (filters, crop), ⚙ Advanced edit…, duplicate, bring to front, lock, show it on every screen, cover it or delete it. Each stays with the moment you put it on (the board, a clue's slide, its answer, the Final…) and every change is one Ctrl+Z. (b6a67bc, ecb56c6, c681ac1, 847bb5f, 65a6cb3)
- Covered items: in a clue's (or the Final's, a slides round's, the tiebreaker's) slide, an item can be Covered in play, under a numbered card (its own words and color), blurred or hidden. In play click it, or press its button in the host panel's 🙈 Covered row, to uncover it; ✨ Uncover all shows the rest. Phones and screen readers get a covered text box's words only once it's uncovered. (b99c408, c681ac1, 847bb5f)
- No answer (just its slides) in the clue editor: a tile that is only its slides, such as a board of covered pictures players pick from. There's no Reveal step: ▦ Done ▶ board follows its last slide. (b99c408, c681ac1)
- 🤝 Partner clues can be played by sides: the clue editor's Who plays sets the picker and partners the wheel picks (how many), the picker against everyone else, or two teams you make when the tile opens. Either side can give the clues (⇄ Swap still turns it round). Everyone on a side gets its share, or under More rules they split it. The stage shows "Ann, Bob vs Cat, Dan" and who describes and guesses, and every phone on a side gets its line. (5ed7828, af0faea, da44366, 8ca5d74, 21b994b, b7840a2, fae9eca)

## 2026-11-26

### Added

- 🕘 History in the editor: right-click an undone step › ↷ Redo just this (or R) brings back only that step, and the steps undone before it stay undone. Right-click a done step › ↶ Undo just this (or U) takes back only that step and keeps the ones after it. When a step depends on another, its item is greyed out and says which step, pointing to ↷ Redo to here (or ↶ Undo to here). (ff68578, 42d3fa4, 0f73175, 91c62a5)
- 📜 Log › 🕘 History in the game: ↷ Redo just this on an undone score brings back only that score, greyed out with the step it depends on when it can't. It replaces ↷ Restore there; a score turned off in the Scores tab keeps ↷ Restore. (514d31c, 91c62a5)

### Changed

- 🕘 History in the editor and 📜 Log › 🕘 History in the game both say ↶ Undo to here / ↷ Redo to here, and the editor asks "Undo N steps, back to …?" before a long jump. (229afd5)
- In one window, the blue button stays in one place under the stage, whatever the moment. It no longer jumps between a plain clue and a wheel, dice or card tile, a board-game turn or the Final's steps (on windows wider than 600px). (0f260d4, 4953368, 12d5038)
- On a tablet held upright, the host controls also use the black space around the stage, so a board game's and an RPG's boxes have room; the stage keeps its size. (b61a6ed)
- On a phone held sideways, the host controls are a column beside the stage for the whole game. The stage is much wider (about twice as wide on a big phone), and ↶ Undo … 🚪 Exit, the RPG's movement pad and the board game's 🎲 Roll are in sight without scrolling. A short window too narrow for the column keeps the controls under the stage. (48f8cf5, 5093ed6, 63deac9, ec906fc, 4fa378f)
- On a touch screen, the host panel's bottom bar (↶ Undo … 🚪 Exit), ⋯ Tools and the Final's reveal buttons are bigger to tap, and ✔ Right / ✘ Wrong sit further from ½ Halve / 0 Nullify. The RPG's and board game's menus (＋ Screen…, 📍 Send to…, 🗂 Spaces…) are bigger too. (9640d27)
- On a touch screen, the host's bar keeps its words where it has room (▭ Scores window, 📺 Audience and 🙈 Hide always, except on a phone on its side), and the tools row keeps 🤫 Send a card…, 🎭 Deal… and 📊 Scoreboard, since a tap shows no tooltip. (8bf2d84, b521b77, 779fc0d)
- In the Final's wagers, pressing Show question ▶ with a wager missing (or not a whole number, or over the limit) no longer repeats the names already in the line under it: the status line says only what to do. (59f5bb4, c07b2df)
- In one window, ⚖ Rules, 🔊 Test the sound and 🎭 Deal… use the panel's width, so more of them shows without scrolling, and Deal… shows a ready-made deal's whole name and two parts side by side. (cac05bb, 8a01f35)
- 🕘 History's 🗑 Clear history… asks its question in the button's place, with Cancel ready for Enter or Esc, instead of at the far left under the filter. (2a6690c, af85918)
- The countdown no longer shrinks the question slide when nothing on the slide is under it. (e58405a, a4b3af2)
- Dice on stream are bigger, and the "d6" under a die only shows when the roll mixes kinds of dice. (18641bd, e37df30, c46b60b)
- A category that's one long word is hyphenated at a readable size in every theme, instead of shrinking to a thin line in Classic. (f69f5d9, b78d25e)
- Phones: words sent by themselves read the same on every line, with ⏱️ as on the host's row ("⏱️ Sent when time ran out, unfinished: “…”"), and the open box ends "Finished? Tap Send answer to mark it done." (4987792, 529bd81)
- Phones: when it's your pick, "Your pick!" is the big line on the buzz button, with "Tell the host which clue" under it, instead of your name. (aae99c5)
- ⬛ is Cover's own sign now, in the stage's menu, the tools row and the status line. ⏸ only ever means pause, and the countdown's pause buttons draw as a clear pause sign. (9574b38, 11c9402, 12d5038)
- The ⏱️ countdown is called that everywhere (it was also "the clock" or "a timer"): the Final's and the partner clue's checks, the 🤝 box, the keys list, ⚖ Game rules, the status line's buttons and the editor, with seconds written "30 s". (e46f2d0, 4eaa0ab, 82b5f45, 12d5038)
- Slides rounds have their own icon, 📽️, so 🖼️ only means pictures and 🖼️ Media. (ddc0f0b)
- The slide editor's 🖼️ Image button is now 🖼️ Picture, and a selected picture's panel is headed Picture. (71332e2)
- ▶ Play: ✅ Before you start's tips are headed "Going live", so "📺 On stream" names only its own card. (5f0227d)
- The editor's sidebar says 🎡 Wheels, dice & deals and 📊 Stats & items, in the same case as the rest of the app. (f305521)
- On a phone, the editor's first screen shows ✨ Try a sample game and the kinds of round before the sidebar's list. (5b99ffe)
- ❔ Help's "🆕 What moved in this version" is now "🆕 What moved lately", and its dot comes back whenever it has new lines (it had stayed off since 2.38). (57be5f3)
- The 🎡 Wheel button has a tooltip saying that W spins it, like the other tool buttons. (61602d5)

### Fixed

- 🕘 Log › History lists the undone steps in the order ↷ Redo brings them back, with the right counts, even after a score is restored and undone again. (2a0154a)
- In one window on a laptop (1280×720 or taller), a 🤫 cards, wheel or dice tile no longer hides the last row of players' chips: they stay whole with their ✔ / ✘, and the tile's box scrolls instead, with "▾ more" while there's more below. On a shorter window the chips keep one whole row and fade at their foot. (bfd9a5b, 7a42124, 98a7d92, c0d0ab6)
- A partner clue's hand-out in one window on a laptop: the Next line reads whole ("Next: 📋 Copy, then ⏱️ Start"), and "▾ more" on ✔ Got it says the card rows go on below. (87cd78d, d421a77, 22d33f7)
- In one window, an RPG round's move pad and minimap are in sight on a laptop: the Amount row folds behind ± Adjust score in the tools row in RPG and board-game rounds, opening with that button, a player's number key or points waiting in it. On a tablet held upright the selection line shows who's picked and Clear selection in words. (2644c72, 631e9c3, 05ac80a, 2f67dfd, fe6f0ed, ae0a37a, 8b7ed45, da14cea)
- On a short window (a laptop at 200% zoom), the players' chips under the stage fade at their foot when more players are below. (06159bf, ec7024c)
- On a phone, the host panel's status line no longer shows a stray letter or a hanging "·" when its words are squeezed out, and under 395px wide ⚠ Viewers see this shows as just ⚠. (29001d2, 1cd98c2)
- RPG and board-game rounds: the Amount row and ＋ Award's tooltip say "Pick who gets them", not "Pick who answered". (aaebf01)
- On a touch screen, the host panel's hints say tap instead of click and name no number keys, and the cut-off "Pick who answered" hint is gone on phones and narrow tablets. (9f21771, f4cae1d, 29e50a1)
- On a 320px phone, the players' chips stay on one line in a clue, so two players' ✔ / ✘ are in reach. (4554d64)
- On a touch screen, ⋯ Tools, the countdown's buttons and the 🎲 Dice, 🎡 Wheel and 🏁 Who goes first menus are at least 32px to tap. (0db539b, c9ffa49)
- The editor's sidebar no longer turns bold while it has more to scroll. (62e56c5)
- 🖼️ Media's 🗑 Delete unused sits a little apart from the button before it, as 🗑 does on every page. (3f2b9b7)
- The checklist's line about an empty 🤫 card puts the keys in its words box, and a line about a card, stat, item, shop, wheel or dice puts them on its row. (dce5324, 47bc0cc)
- Clue window on a laptop: the slide's buttons no longer float above the Question/Answer tabs; they drop under the tabs together. (c198a89)
- Jeopardy round page: 📥 Import clues… and 🖼️ Board images… stay together at the right when the window is narrow. (a3367b6)
- Board images and the clue window: ✕ stays in the top corner when the window is narrow. (490e8b3)
- Leaving ▶ Test this round puts the keys back on ▶ Test this round (or the round's tab, if its menu started the test), not on ▶ Play. (60b01f1)
- The slide editor's ▶ Preview no longer drops onto a line of its own on a laptop (🤫 Cards at 1280, any slide at 1024). While previewing, its place shows ↻ Replay and ■ Stop. (9829e09)
- A picture file that can't be shown (damaged, or not really a picture) is refused with a message when you add it, and one already in a game says "Couldn't show this picture" on its slide in the editor. (6e65cac)
- End screen and Scoreboard: a negative score stays on one line beside a long name. (5805df3)
- RPG and board-game stats strip (6 players or fewer): short names stay whole beside long ones. (bdb26e6)
- A wheel slice's long label goes onto two lines at a readable size, instead of one tiny line. (2f006fc, 19c638a)
- With many players, a score pop on the board stays on its player's plate and no longer covers the next players' names. (9b1fad5)
- Phones: a typed answer's red line shows right under its box, above Send answer, as a wager's does. (c122a86, f5882fe)
- Phones: a three-line question no longer makes a 320×568 phone scroll a little. (7a0023c)
- Phones: an answer, a tapped choice or a wager sent as the connection silently dies says "The connection dropped… send it again" within seconds, and "Sending…" is grey, not the green of "✔ Sent". (85246a9, 143025f)
- Phones: on a small phone, a long typed-answer question shows more of itself before ▼ More (and "Type an answer first." still never moves Send answer), and on a small phone on its side Send answer and the note under it fit on screen. (ba9e355, 8eb2458, b9b0779, 0e354ac, 735ee1b, 77b4e4f, a24032f)
- On a phone or a narrow window, the editor's header keeps saying ⚠ Autosave unavailable here when storage is blocked or full. (cb1eff6)
- ▶ Start the room says it couldn't reach the buzzer server and to check that this computer is online, instead of the browser's own words ("Load failed"). (b0b0033)
- Open… names the file and says what to do when a .brainrot has no game inside, a .json can't be read, a web page has no game, or a game was made with a newer version. (f16442a)
- A picture, video or sound whose file is missing is marked ⚠ in Layers and in its panel, pointing to 🔗 Find missing files… in 🖼️ Media. (c076b84, 6c80cb4)
- ✅ Before you start: each check's Fix ›, 🎲 Place now and 🗜 Make smaller now tell a screen reader which check they're for. (8cc0f15)
- 👥 Players: the note on the number keys gives the same range as ⚖ Game rules. (a290429)
- Screen readers say the countdown's time when you use the status line's ⏱️ buttons, as they do for T and Shift+T. (dc44583)
- During a round's intro, the status line says when the board comes up and names each category as it's revealed, for screen readers too. (93d7234, 4cc4bd8, a97f357, fe761ad)
- In the editor, screen readers can tell rows apart: each wheel slice's, dice range's and face's ▸ More and 🗑, and other repeated buttons, say which row they're for. (51190b1, 6668346)

## 2026-11-25

### Added

- When your computer asks for less motion but Reduce motion on stream is off, ⚙ Settings and the 📺 On stream section before the game say that the stage viewers see still moves until you tick it. (c1fec58, 33d6b46)
- `node scripts/e2e-shard.mjs` runs the e2e files you name (`node scripts/e2e-shard.mjs hostlayout smoke --quiet`), with --quiet and --jobs as for a shard. (b5e630a, 020cd65)

### Changed

- A ✍ answer typed on a phone but not sent is now sent automatically when time runs out or the answers lock. The phone says "Sent automatically when time ran out: unfinished" (or "when answers locked"), and the host sees ⏱️ beside it, without the words in one window. The same goes for the Final's typed answers and a partner clue's typed guess, whose locked line on the phone says "Sent automatically, unfinished: “…”". A buzzer server you run yourself needs deploying again for this. (5f784de, 11f87c4, d44a7a9, 78eb877, 0940d19, 55b4f90, 877e4de)
- On a Daily Double, the phones show the category with "Daily Double" over the wager, then the question once it's on screen, as on any clue. A buzzer server you run yourself needs deploying again for this. (35f7a64, a8e5082)
- On a phone held upright that's 700px tall or less, the tools row (with the round buttons) folds behind ⋯ Tools, and the status line's tip (or "Pick a tile on the board.") keeps to one line, whole in its tooltip, so the moment's controls have room. (d4cc9c9, be6cf9f, 8e06474, c8ca444, 11f6774, c349a15, 33c3f2b)
- A video file has one icon everywhere, 🎞️ (it was 🎬 in the editor and the stage controls), and an online video (YouTube, Drive, Streamable) is ▶️, so 🎞️ never means a link. (7d2ce19, ad236b4, dcc3f81, 65ee121)
- The sound window is titled 🔊 Test the sound, as its button says (it was 🔊 Streaming the sound, and the keys list called it 🔊 Sound help). (fa32a91, bc7367c, f012ea7, 0bb4871)
- The tools row's pop-ups (🎲 Dice, 🎡 Wheel, 🤫 Send a card…, 🎭 Deal… and the rest) close when Tab or Shift+Tab leaves them, as a click outside does; the app moving the focus by itself leaves them open, with what's typed in them. (66bd89f, 6aeea20, e0230dd)
- On a touch screen, the ▶ Play page before the game has bigger buttons and headings to tap: every button is at least 32px, small ones too (▲ ▼ 🗑, ✎ Rename, ± Start scores, 🔊 Test the sound…), and so are the ⚖ Game rules and 📺 On stream headings, with 🗑 further from ▼. (e88d4d7, a803b58)
- CI: the e2e shards start with the build job instead of after it, so a run's result comes about 3½ minutes sooner. (b754812)
- CI and `npm run gate` type-check the e2e files marked // @ts-check (`npm run check:e2e`). (cb2671a, 020cd65)
- `npm run format:check` keeps Prettier's cache, so a repeat check takes about 3 s. The cache starts over when Prettier, its Svelte plugin or .prettierrc change, and CI checks without it. (8ed7576, 13dd847, 020cd65)
- Before it runs an e2e file, `scripts/e2e-shard.mjs` deletes that file's old failure pictures and trace, so the ones in test-results/ are from its latest run. (af93acc, 020cd65)
- Three e2e checks run past the app's timers on a fake clock instead of waiting them out, about 21 s less. (6cfcc2d, 9c97e81)
- CI's release build builds the app once before its quick test, and its Chromium install gets the same time limit and retry as the e2e jobs. (1b01542)
- The e2e jobs on CI finish closer together: two slow test files moved out of the longest one. (6f518b4)

### Fixed

- On a phone held upright, the host controls use the black space around the stage, so Skip intro, a board game's 🎲 Roll and ▶ Move, a roll's buttons and every other moment's buttons can be seen and tapped. The stage keeps its size. On a window too short for both (a small phone with its browser's bars showing), the stage gives way as before, so ↶ Undo … 🚪 Exit stay on screen. (3307a3c, 9c3b44f, 8ea8b84)
- A picture, video or sound whose file you deleted in 🖼️ Media is marked ⚠ on its slide (and in 🖼️ Board images), in Layers and in its panel, since it isn't saved with the game. Undo in 🕘 History brings it back, or 🔁 Use another picture… replaces it. (346982e, e026592, 7c823cf, 98e1d90)
- 🕘 History marks ▶ Played when a game starts (Start game ▶ or ▶ Resume), not when ▶ Play opens the pre-game screen and you go back. (7662cf6)
- On a phone on its side, a covered 🤫 card beside BUZZ! or a box shows whole, instead of being cut off mid-cover. It's full size where there's room and a little smaller on short screens. (b789830, 95561db, ea024c3)
- On a 320px-wide phone, the pre-game bar fits the screen: ◀ Back to editor reads "◀ Back" and Start game ▶ drops its Ctrl+⏎ hint. (88d6bca)
- On a 320px-wide screen, the round buttons' last button (e.g. Final Jeopardy! ▶) no longer runs off the edge; the round picker gets narrower instead. (c355b92)
- The check before going on lays itself out again when the window is resized, so its words, its buttons and the blue button's spot stay in place. (5986c4b)
- On a wrapped status line (a phone), a tap's note no longer covers ⏱️ Start and the seconds box. (43b99c7)
- On a 320px-wide phone (or with a long name), a player's chip no longer runs past the screen: its ✔ / ✘ fold under the name and score. (400ecc1)
- 💾 Save keeps the keyboard focus: after a save (after naming the game first too, or after a message about missing files) the next Tab goes on from Save instead of starting at the top of the page. (2c79a04)
- On a phone, the board game editor's ⬤ Spaces / 🖼️ Board backdrop / 🌀 Off-board zones buttons wrap onto two lines instead of making the page scroll sideways. (e92c0dc, ec4c65d)
- 🔊 Sounds: on a narrow window a sound's row wraps onto a second line, controls at the right, instead of squeezing its name or making the page scroll sideways; a long file name is cut short first. (07ed558, 8f928bb, ec4c65d)
- 📊 Stats & Items: on a narrow window a stat's row goes on more lines (⋯ 🗑 beside its name, Who sees it and its colour under it) instead of drawing the colour over Who sees it and scrolling the page sideways. (24b8245, ec4c65d)
- "Answer slide (hidden until revealed)" is cut short with … where there isn't room for it (on a phone, or in a clue's window on a smaller laptop), so the Question and Answer tabs both show. (43f7783, ec4c65d)
- A quick card's 🗑 on an online video is read out as "Take the online video off the card" (it said "Take the online off the card"). (234ffdf)
- The theme editor's Score bar › Hidden points to 📊 Scoreboard (S), the button's name now (it said "📊 Scores overlay"). (4ea6bfe)
- The tiebreaker roll-off's box and the stage's menu are headed 🎲 Tiebreaker roll-off, like its button (they showed 🏆). (9ca0f75)
- A board game with a movement wheel names its button 🎡 Spin to move, as the button says: in the turn box's first line, on the touch status line and in the stage's menu (they said 🎡 Spin). (63c1136, a94c3dd)
- The keys list names the tile menu's ▶ Open as the menu does (it said "▶ Open it"). (fa32a91)
- 📜 Log's History reads as a proper list for screen readers: no empty list while nothing has happened yet, and its round names and ● Now line are items like the rest. (ff6f0ac)
- Screen readers name the 🎲 Dice tool's custom-roll box ("Custom dice, like 3d37"), not just by its "e.g. 3d37" hint. (45a96a3)
- Grey help words inside a button stay readable while the mouse is over it. (794b243)
- With the computer set to reduce motion, the pre-game screen's jump buttons move the page at once instead of scrolling smoothly. (73f9895)
- Phones: going offline no longer says "Still trying to reconnect…" before it has tried; it says there's no internet and that the page reconnects by itself. (262946f)
- Phones: a lit BUZZ!'s glow no longer tints the last line of the question just above it. (04d0324)
- After Resume with my edits, 🕘 History files each change under the round it was made in, "Last:" and Undo's round name stay right, and a reload no longer skips a round's intro. (01a1859, df5d147)
- After Undo, Undo, Redo, Redo, Ctrl+Z (and History's "Undo to here") takes back the newest change first, as 🕘 History lists it. Before, a halved Final wager or a purchase paid in points was taken back ahead of a newer score. (5b4ff14, da10366)
- Board game: ◀ Previous turn then ▶ Next turn no longer loses a 🔁 Roll again the player had earned, and the turn gone back to no longer says "again" by mistake. (74b134b, 4cd2103)
- Final: a Final left during its reveals no longer gets stuck on a player removed in another round. A player put back, in another round or at the reveals, is back in them with their wager, and Undo or Redo of either change keeps the reveals right. (9a09396, a1a09d7, 2f41b00)
- `node scripts/version.mjs stamp` stops with an error on a heading that is nearly `## Unreleased` (such as `## [Unreleased]`) instead of saying there's nothing to stamp. (ce98e3e, 6de0cbf)

## 2026-11-24

### Added

- 📥 Import rounds… can bring in the other game's 🎭 deals, each with the wheel it draws from; a deal the game already has isn't added again, and nothing comes with it. Its hint and its ＋ Add round menu line say what comes along and what stays behind. (ba22988, 340c96b)
- On a touch screen, ✎ Edit board explains itself in taps (↶ Undo to take an edit back) and has a ☐ Select several button, so a tap can select more spaces, as Shift+click does; a long press on one of them opens its menu with all of them still selected. (9941b56, 76e175a)
- `npm run gate` runs CI's checks in one command (all but the desktop app's builds and Rust tests): version numbers, type checks, unit tests, the e2e shard check and the build, stopping at the first failure, then the end-to-end files three at a time; it prints each step's time. (107407c, c1a356a)
- `node scripts/e2e-shard.mjs <target> --jobs N` runs end-to-end files side by side, and the buzzer tests no longer risk getting the same port. (99efc58, 1e2febb, 40c5fcc, 5adc2d0)
- `--quiet` (or `E2E_QUIET=1`) on e2e-shard prints one line for a passing file and the last 80 lines of a failing one. (94dd3e6, a875320)
- `node scripts/version.mjs stamp` moves the changelog's Unreleased lines under today's date in Pacific time, merging them into that day's sections if it already has a heading, so the date is never worked out by hand. It refuses a date that isn't a real day and says why it stopped instead of changing anything. (37cc5e3, 7c93b6a, 773ffec)
- The repo has an .editorconfig (UTF-8, LF line ends, 2-space indents, 4 in the Rust files, a final newline), so editors save files the way the code is already written. (658684b)

### Changed

- The code is now laid out by Prettier: `npm run format` formats it (now and then a file needs a second run) and `npm run format:check`, now in CI and `npm run gate`, checks it. Nothing in the app changes. (085e9b8, 199c4de, 468ff5e, 15e725e, 9fb1850, 01c43d3, f81b33f)
- `git blame` can skip the one big reformat commit: run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once (see docs/development.md). (9fb1850)
- The end-to-end tests find the stage, the host panel and its status line, player rows, award and tools rows and confirmation strip, the board and its tiles, toasts, the Final's controls, the round navigation, the editor's round tabs, the status bar and the slide inspector by a fixed data-* hook (with a helper each in tests/e2e/helpers.mjs) instead of by their CSS classes, so a restyle doesn't break them. The parts carry the hook beside their class, and it never holds a value. (97094b8, 7d6241f, 911bb7f, 6801000)
- docs/development.md explains the hook helpers, which parts carry a hook and which selectors stay as classes; CLAUDE.md points to it. (b51bf59, f2e4e65)
- The end-to-end tests share one assert, assertEq, sleep, until, section heading and browser launcher from tests/e2e/helpers.mjs instead of each file's own copy; section headings now print as "---------- … ----------". (a8aabd2, eff78d4, 0924c34)
- The seven phone end-to-end files that started their own buzzer server now use startBuzzer(). (9721e50, e5781cb)
- The e2e shard check refuses a test file with its own assert, sleep, until loop, Chromium launch or buzzer server start. (4c4a0d8)
- New `npm run check:e2e` type-checks helpers.mjs and the end-to-end files marked `// @ts-check` (36 so far; not in CI yet), with @types/node as a new dev dependency. (5a4aeb4)
- docs/development.md says how to write an end-to-end file with the shared helpers and how check:e2e works; CLAUDE.md lists both. (8563854)
- The host screen's code is split: the phone buzzers, the pre-game screen, partner clues and the mid-game players and board-game moves moved out of Play.svelte (7,775 lines, now 5,804) into src/play/host/phones, pregame, partner and midgame .svelte.ts, with no change in what they do; the docs and comments say where each now lives. (de39bf0, d289eda, c7c2aed, de28e6e, 6d9d3d6, edaea75, 5a09b67)
- A window taller than the screen (⚙ Settings on a 1280×720 laptop, the big editors on a phone) now scrolls only between its title and its buttons: the title and ✕ stay at the top and Done at the bottom, and whatever Tab or ⚙ Set up phone buzzers… brings into view stops clear of both. (68f215a, 69a973e, 829abf3)
- ✎ Edit video… / ✎ Edit sound… say "Ctrl+Z (or 🕘 History) puts the old file back" once, beside the buttons, instead of also under the title. (397eb25)
- 🖼 Media shows 🗑 Delete unused (N) only while some file is unused, instead of a greyed-out red "🗑 Delete unused (0)". (02618ab)
- Icons that some systems drew as grey outlines now show in colour: 🗺 RPG, ♟ Board game and 🖼 Slides (in ＋ Add round and the sidebar), the sidebar's 🖼 Media, 😈 Punishments, 🃏 Truth or dare, ⏱ Time limit and 🗺 Locations (📋 Ready-made wheel…), 🕵 Odd one out (📋 Ready-made deal…), and 🗣 Describe it / ✏ Draw it (partner clues, on stream and phones too). (1d8f471, 671aa00)
- ⚙ Settings › Undo says what it did: a number out of range says "Set to 20, the lowest it goes" (or 2000, the highest, or 300, the default, for 0), and lowering it says "Forgot the 17 oldest changes in 🕘 History". If the window closes straight after typing, a toast says it instead; Back to the defaults says what it forgot too. (861f651, ee977ec, 973d827)
- A wheel tile's Which wheel lists the game's wheels and a "Ready-made (adds a copy to the game)" group (Point wheel, Double or nothing, Rewards…): picking one adds it to the game and the tile uses it, in one undo step. (fa2ca20, c85733d)
- In play, a wheel or dice tile with no question says "🎡 Wheel tile · spin it (W)" or "🎲 Dice tile · roll it (D)" in the host panel's status line, then "· spun" / "· rolled", instead of "No question on this tile". (fa2ca20)
- With no phone buzzers, a handed-out 🎭 deal stays handed out past the round's end (copied cards can't be unsent), 🎭 Deal… no longer offers "Lasts until the round ends", and ↩ Take the cards back says it only marks them. (7011cd4)
- Leaving a round now says when the 🎭 deal's cards or 🤫 cards go with it, naming the round left ("Go to Round 2? The 🎭 Odd one out cards go with Round 1."). (d805bb7, 1564eab)
- 🎭 Deal… marks a ready-made deal or wheel the game already has as "· already in this game". (42682a8)
- The changelog rule in CLAUDE.md, docs/development.md and at the top of CHANGELOG.md says the real steps: commit the line under Unreleased, add the hashes once known, and stamp the date when pushing. (fc46722, 3e6dcc7)
- CLAUDE.md gives a map of the repo, setup, the checks fastest first with their times, the rules not to change, and the commit title style, and /gate and /changelog commands walk through the checks and the changelog steps. (eeb22b5, f730916, 98547e9)
- CI reads the Node version from .nvmrc, keys its npm cache on the buzzer room's lockfile too, gives the release job a 15-minute limit, and a svelte-check warning now fails `npm run check`. (1ac015c)
- `npm run test:quick` builds the app first, and every end-to-end file stops with "dist/index.html is older than <file>: run npm run build (or set APP_FILE)" instead of quietly testing an old build. Editing a unit test doesn't count. (9ba9d89, e615346, 96923d3)
- The end-to-end tests' browser uses the same fonts as CI (tests/e2e/fonts.conf: this machine's fonts minus Inter), however a file is run, unless FONTCONFIG_FILE is set. Before, boardimages, update and phonewager always failed where the system font is Inter. (01e7527, 96923d3)
- `npm run test:buzzer` works out which files start a local buzzer server and goes on past a failing file. It now includes pass.mjs and leaves out themes.mjs. (e615346)
- The repo says it needs Node 22.18 or newer (package.json `engines`, `.nvmrc`). (454b1a1)
- `node scripts/version.mjs next`, run outside CI, says which release tag it found here and how many commits ago, and suggests `git fetch --tags` first. (4ec9057)
- CI's run page says which end-to-end file failed (a table per shard with each file's time, and an error mark per failed file), and the desktop app's Rust tests run on every push. (5dfab1e, feafd24)
- docs/development.md covers setup, the tests' browser, the environment variables, how long each check takes, a fuller map of the code and the changelog rule. The specs say which parts are built. (ed839bc, 3fa470f, bf285c3, 3dd1221, 60b4f13)
- ℹ About's links that open the browser (the guide, GitHub, Latest release, Report an issue, the library sources) end in ↗, like the app's other outside links. (7d4afcb)
- 🎡 Dice: ＋ Add range is the same size as the page's other ＋ Add buttons. (29393ad)

### Fixed

- Final Jeopardy's reveal rows on the host panel no longer draw buttons over each other (names over scores, Show wager over the wager box, ✔ Right / ✘ Wrong over ½ Halve / 0 Nullify) on windows about 900 to 1300 px wide or on a phone: where the columns don't fit, the rows wrap onto two lines, so fewer fit in the box without scrolling. A scrolled panel stays where it was as a row changes. (f61c4c3, cbdf28e, f2b2eec, 804d4a8)
- 🖼️ Media's file icons, the History, Find, the card and info panels, phones, and every button, menu and message that names 🖼️ Media, 🎞️ videos, 🗺️ maps, the ⏱️ clock, ✏️ Draw, 🗣️ Describe it or 🕵️ Odd one out now show those icons in colour, not as grey outlines. (449792b, 080f6f8, 2617b97)
- On a phone or tablet, the host's how-to lines (a board game's "🎲 Roll, then ▶ Move · ◀ Previous turn to go back", title cards, slides, the tiebreaker, PARTNER UP! and the Final) name the buttons to tap instead of keys like D, Enter and Shift+N; with a mouse and keyboard they still show the keys. (0764aac, e290bbe)
- On a phone, the "Go to <round> ▶" answer when you leave a round no longer runs off the screen: a long round name is cut short with "…", the ▶ stays, and the full name shows in its tooltip. (04d5c14, 5c52fc0, 96b91b9, c4f3028)
- The desktop app's Rust tests no longer fail now and then on CI: two of them shared a temp folder while running side by side. (2bfef9d)
- The 🚫 No Pass end-to-end test waits for Ctrl+Z to reach the phone before checking it, so it no longer fails now and then on CI. (bc00661)
- CI: the Pages site no longer fails to deploy with "No artifacts named github-pages were found": it is uploaded in one job and deployed in the next. (5b32160)
- The reload-cover end-to-end test waits for the resume question's focus before pressing Enter, so it no longer fails now and then on CI. (1e2e629)
- Hosting from a phone, the 📱 Phone buzzers card no longer sticks out sideways: on a narrow phone (under about 395px wide) Free seat and Kick show as just 📱 and ⛔, each player stays on one line, and Start game ▶ can be tapped. The in-game 📱 list keeps their words. (9b21391, 680b77c)
- After a reload mid-game in one window, the "Be right back" card sits where the stage is, at its size, so a capture of just the stage shows the whole card and none of the host's buttons. (ae7ea34)
- The Final's and ✍ clues' answer counts agree: the answers box and the check before 👁 Reveal answer both say e.g. "1 of 2 phones answered · Player 3 answers out loud", and "All phones answered" once the last one is in. (db34031, cb7f43d)
- Board games: with the dice still up after a roll, clicking a space in ✎ Edit board now picks the space instead of moving the player. (49ad714, cdfd31b)
- Board games: opening ✎ Edit board after a roll no longer scrolls its heading and ✓ Done editing out of sight under the stage. (e0805a9)
- Final: in the "answers still coming" check, T now pauses the clock (⏸ Pause the clock), as in the clock check; it used to do nothing. (e0c2fa6, 1e5f662)
- Final and ✍ clues: when the last answer arrives while the check is open, its line says "All answers are in" instead of the old count. (e0c2fa6)
- Host panel on a phone: the Final's reveal rows use the full width, so ½ Halve and 0 Nullify are no longer cut off. (c10df72)
- Host panel on a phone: the check before going on uses its full width, so its lines and the "Don't ask…" tick are no longer squeezed and cut, and a second tap where the blue button was still does nothing. (a0f2dcb, 44496be, bb30a21)
- The check before going on: its "Don't ask … again this game" tick no longer takes a tap in the moment the check opens, or the rest of a double tap, so a quick second tap can't turn the check off for the game. (1abf17e)
- 🎭 Deal… in one window: after ✔ Hand them out, the first 📋 Copy button comes into view and gets the keys instead of sitting below the box's fold. (8950dcc)
- Reload cover on a phone: the "Be right back" shadow shrinks with the words, so the title no longer looks doubled. (06325c5)
- 📥 Import theme… given a .brainrot game or an exported .html game now says it's a game, not a theme, instead of "it may be cut off or damaged". Any other file that isn't a theme (a CSV, say) is now called "not a Brainrot theme file", and a damaged theme file's message no longer says "can't be used as a theme" twice. (b016274, 0315ec2)
- 📊 Stats & Items › 📥 Import CSV… reads files saved with semicolons (Excel in much of Europe) instead of making every line an item. It also reads prices like "$12" and says which prices it couldn't read ("8 gold") instead of dropping them silently, and an exported price such as 1.125 comes back as it was. (b1ea058, 5830f80)
- 🎡 Wheels, Dice & Deals: the empty page no longer reads "Ready-made deal…." with an extra full stop. (4e16070)
- 🎡 Wheels: a slice's ⋯, 🗑 and percentage sit level with its label box instead of 5px higher. (51e9220)
- 📊 Stats & Items: an item's ⋯ 🗑 are at its row's right end, like a stat's and a shop's. ＋ Add item lines up with 📥 Import CSV… and ⬇ Export CSV. (ee958fe)
- ℹ About: "Latest release" starts where the other lines do instead of 10px further right. (7d4afcb)
- Sliders (🔊 Sounds volumes, 🎨 Theme, the image editor, and the host's video and sound controls during play) reach the end of their track at their maximum, so 100% no longer looks like about 80%. (812ce5c, 6db0dc3)
- ✎ Edit video › ✂ Crop: the crop box's top and bottom handles show whole instead of cut in half. (f990b2a)
- With the update notice up in a 1280×720 window, "📂 Open a game…" on the first screen stays in view with a taller UI font (Inter on some Linux desktops). (2fe60bd)
- The hosting guide's paragraph on the Final's think clock says once what pausing does, and that 👁 Reveal answer goes on once the clock is out or paused, even with a phone's answer missing. (230fb8e, e0c2fa6)
- A failing end-to-end file now always leaves a full-page screenshot of each open page, as <name>-failure.png in SCREENSHOTS (which CI uploads) or test-results/. Before, most files saved none. smoke.mjs's trace is now smoke-trace.zip in the same place. `e2e-shard.mjs --check` keeps new files on these helpers. (b6cb21d, 7e8e3d5, 96923d3, cf7a3b1)
- `npm test` inside buzzer/ runs the buzzer room's unit tests instead of failing with "Missing script". (b476e06)
- `npm run desktop:dev` no longer opens its window on another dev server: `npm run dev` fails if port 5173 is taken instead of moving to another port. (84126e8)
- The phone buzzer server is only updated once the app's checks, unit tests and quick end-to-end test have passed, so a broken update no longer goes live. (7fa8f6d)
- The development tools' npm audit warnings are fixed, within the current version ranges. (2b3c67d)

## 2026-11-22

### Fixed

- Final Jeopardy with answers typed on phones: a player who sent no answer keeps his own Show wager button in the reveals while he's spotlit, and it does what the blue Show wager ▶ does. Before, his was the only row left with no button to show anything, so it looked as if his wager couldn't be put on screen. (969022d)
- Final Jeopardy with answers typed on phones: once the clock has run out or is paused, 👁 Reveal answer (the blue button, N or Enter) shows the answer even if a phone never sent one. Before, it kept asking about that phone, and only R got past it. (f1b4f6d)

## 2026-11-17

### Added

- The Final's "The clock is still running" check has ⏸ Pause the clock (T). It closes the check with the clock paused, so the next 👁 Reveal answer shows the answer at once. (17f97d3)
- Screen readers now hear a clue's question as it goes on screen and its answer once you reveal it, after the clue's name ("Memes $400 · Answer hidden. …"). This works for the Final and the tiebreaker too. Only the words viewers can see are read, and only when they see them. Secret text boxes are never read. Nothing is read while a Daily Double's splash, PARTNER UP!, a wheel, dice, the scoreboard, a pop-up or the cover hides the slide; it's read once they go. A text box that comes in later is said when it shows. (5deb45e, ea72264, 6534510).
- 🖼 Board backdrop shows the board's spaces and links faintly on top while you edit, so you can line pictures up with the path. Clicks go through them, and the remembered ⬤ Spaces over it button hides them (b6953b3)
- Reloading the page while editing brings you back to the page or round you had open, with the clue editor reopened on the same clue. This is remembered per tab, for that game only. (e68883c)
- When a new change throws away steps you had undone, a note now says "Dropped N undone steps" with ↶ Undo. That Undo takes the change back and restores those steps, still undone, so ↷ Redo works again, even after a reload. The note also appears over the clue editor, and a deletion's own note ("Deleted card 3 · dropped 1 undone step") says it too. With a window open, Shift+Tab reaches the note's ↶ Undo, and a toast goes under the note, not over it. (58d8d82, cbea37d, d65189f, 72f0812, cbc894b).

### Changed

- A file of the wrong kind is now described the same way everywhere, in the wording ＋ Add files… uses, with curly quotes: “notes.txt” isn’t a picture or video file. This covers a file dropped on a slot, the board images, an RPG map or a board's tiles. The HEIC photo message also uses curly quotes. (f919b38)
- Go to round: ↓ and ↑ on the closed list now only move it, and the keys stay in the list, so you can reach any round. Typing a round's first letter also works, because the names now come before their signs ("Adventure 🗺"). Enter asks to go to the round shown, Esc puts the list back, and the keys window names Alt+↓ to open the list. Before, ↓ asked at once and took the keys, so rounds after the next one couldn't be reached. (653aa92, 91b74fa)
- In one window, the check before going on now spans the panel's whole width whenever its edge would cut a tools-row button, so no stub of 🎭 Deal… or 📊 Scoreboard sticks out beside it (1280×720, 1366×768). On a wide window, where nothing is cut, it stays 720px wide. (f80a33e)
- In one window, the tools row folds behind ⋯ Tools during the Final's reveals only when the reveal rows don't all fit with it showing. At 1920×1080 it stays, with 📊 Scoreboard in reach; at 1280×720 it still folds. (14c352f)
- Starting soon: when the countdown reaches 0, the card says "Starting now!" for about 30 seconds and then goes back to its own words, so it no longer says "Starting now!" for as long as the host takes. The host's ▶ Start countdown comes back at the same time. (3058a61)
- RPG templates: Mini quest and 3 × 3 dungeon give their map a real place name, so it no longer reads as a label ('Map · Forest', an overlay titled 'Map') (960e4d0)
- ✎ Edit board in play now uses the board-game editor's gestures. Shift+click selects several spaces: drag one to move them all, or Delete removes them in one step. Connect two spaces with Alt+drag or 🔗 Connect to… (Shift+click no longer connects). (14cd51e, a5fb2ab).
- The slide editor uses the words of the place it's open in. The RPG screen editor talks about objects and screens, the board-game backdrop about pictures and the board, and slides rounds still say items and slides. (7ed5148, ccae5b9).
- 🖼 Media offers 🗜 Make smaller… only on files used on 🤫 cards. Phones only ever get those, so a phone copy of any other file just made the game bigger. (9eedf20, 43efe8c).
- On a wide screen, the slide of the Final and of the tiebreaker now fills the width, as a slides round's does. Their fields stay at the readable width, and on a laptop the Final's slide is never smaller than before. The clue editor window now takes the whole window width instead of stopping at 1800 px. (e261d6e)
- In the browser, once a link's site has refused to let the game save a copy, its 🖼 Media card says so. Instead of 💾 Store in game, which only failed again, it offers ⬇ Download it… (opens the file in its own tab) and then Replace everywhere… to put the downloaded file in, with 💾 Try again in case the site now allows it. The desktop app is unchanged. (e74572a)
- Phones: when a phone still can't reach the buzzer room after a few tries but its own internet is working, it now says "Can't reach the game's buzzer server right now: the host has been told. Keep this page open." It only tells players to check their Wi-Fi or mobile data when the phone itself is offline. If you run your own buzzer server, redeploy it to get this. (91504f2)
- 🖼 Media cards now say in plain text why a file won't play or plays without its sound, and what to do about it. Before, the reason was only in a tooltip, though the checklist says "🖼 Media says why" (8752114).

### Fixed

- On a light theme such as Pastel, going back to the board from a clue no longer dips to black. The board's background colour now sits under every screen of the stage, so the Final, the slides and the end screen also come in over it instead of black. The RPG and board-game screens keep their own black. (dc6505d, b133dc3)
- A long cover-card text now uses wider lines, at most three, and shrinks if it is still too long. The tallest banner above it and the phones' join code below it stay on the stage; before, a four-line text pushed the join code off the bottom. The text's shadow is no longer cut off at its edge. (dc6505d, b133dc3)
- Shop: after Other price… with a price that is still short, the question comes back with the keys on its Cancel, instead of on a buyer's chip at the top of the shop's box. The Enter that answers a question's box no longer presses a button that comes up in its place. (6d18610)
- A slide with several clips now checks again whether the tools row needs to fold whenever the window changes size with the clue up. Shrinking the window (leaving fullscreen, snapping to half the screen) no longer leaves Undo, Cover, Hide and Exit below the edge, and growing it brings the tools row back. (cb4e4f8)
- Editor header between 901 and 1100 px wide (a laptop at 125% zoom, half a screen): the title and buttons no longer slide left when a file job starts and back when it ends, and ▶ Play stays whole at 901 px. (0a6c14a)
- On a phone, the job pill in the header shows its sign, percentage and Stop without its words, which were cut to a letter or two. (0a6c14a)
- If another tab holds a Drawpad drawing not yet inserted, or an image edit or trim not yet applied, a second tab now says taking over would throw it away (“The other tab has a drawing or an edit not put in yet”) and asks before Throw it away and edit here. Before, Edit here instead discarded it without a word. The desktop app also asks before closing its window while such work is open. (9c91732)
- On a tablet or narrow window, the Final's reveal rows now all have ✔ Right / ✘ Wrong in the same place, together at the row's right end. The spotlit row's verdicts no longer wrap apart from the others. On a touch screen, the how-to above the rows no longer lists keys. (63175ce, a285041)
- Long category names shrink while their words stay whole before any word is hyphenated. When a word has to break, it breaks between syllables and keeps at least 4 letters on each side, so you get "ESTAB-LISH-MENT" and never "UNIVE-RSE" or "ESTABLI-SHMENT". (c0fed56)
- One window: after Esc or N, the board tile that gets focus no longer shows its keyboard ring on stream. The ring appears only once the host moves around the board with Tab or the arrow keys. (c5a1327)
- On the board, a score pop now lies over its player's name on the score plate and stays inside the score bar. It no longer covers the bottom row of tiles, or the category row when the bar is at the top. (eee7633)
- Final reveals: the spotlight card is the same width for every player, sized for the longest name in the Final and kept within the stage. Its frame no longer grows and shrinks from one player to the next. (08eeb47)
- The Final follows 🎨 Theme › Score bar. With Top, the plates stay at the top during the wagers and the reveals, and each wager's ✔ sits under its plate. With Hidden, the Final shows no plates either: the reveal card shows each player's total, and the host spotlights players from the panel or with the number keys. The panel's how-to no longer says to click the stage in that case. (2bad2b7, 53f124d)
- Board game beside the stage: the turn's first line can wrap onto a second line instead of being cut off with '…' (b027c96)
- RPG round in one window: the screen's 📝 note has its own fixed slot in the top row. It is cut short, with the whole note in its tooltip, so the parties, 🗺 Map on stream, the pad and the minimap stay in place when you move between screens (fe4ca99)
- RPG round beside the stage: an object's card gets the empty room where the NEXT button would be before the box scrolls, and opening a card never leaves a row cut in half or tucked under the pinned pad and map (e88a697)
- On a phone or a narrow window, a message that pops up while a window is open now wraps onto two or three lines instead of being cut off mid-sentence. Windows leave room at the top for it, so it doesn't cover a window's title or buttons. (dce3dbe, b519212)
- Esc on any answer of a question in the host panel (Keep & leave, Discard & leave, Go to … ▶) now cancels the question, the same as on its Cancel. Before, during a clue it closed the clue and used up the tile, and the question stayed open. (c920756)
- On the ▶ Play screen, the keys no longer drop to the page. After ▶ Start the room they go to 📋 Copy link, or back to Start the room if it failed. After the Deleted note's ↶ Undo they go to the name brought back, and after its ✕ to ＋ Add player. Hiding or showing the On stream tips puts them on the button that changes them back. (2436d2f)
- Screen readers now name a player's score button with the player and the score ("Ann's score: $0", not just "$0"), and name the box it opens "Ann's score". (704a058)
- Phone buzzers: a player who takes a seat with the keyboard (Enter or a number key) keeps the keys. On a computer they go to BUZZ!, and on a touch screen to the "Your buzzer" heading. Before, they dropped to the page. (e6b8cbf)
- Screen readers now hear what H, V and I change: "Host controls hidden: H shows them" / "Host controls shown", "Map on stream" / "Map off stream", and "Ann's sheet on screen" / "Sheet off screen". (faa956e)
- When a countdown ends, screen readers now read "Time's up" as its own part of the status line ("Answer hidden · Time's up"), not run on from the words before it. (370fe47)
- N and Shift+N on a board with tiles left used to do nothing. They now say "Pick a tile on the board: click it, or Enter on it". C or X before the Final's reveals now say to start the reveals first, instead of doing nothing. (0333a03)
- With a chroma-key stage background, a clue opening, the board coming back after a clue, the title card and the end screen no longer flash black (or dark green) round the edges. The stage under them is the key, so OBS keeps it see-through, in the audience window and in one window (0acb286).
- The ▭ scores window opens at 1440×195, the same shape as its score strip, so there's no empty band above the plates to crop in OBS (dafbc31).
- Opening a clue on a light theme such as Pastel no longer flashes the stage black. The clue zooms in over the board's background colour, or over the key on a chroma-key stage (ab12091, a85388c).
- Wheel, dice and Who goes first titles are white when the theme's value colour is too dark on their black pill (Pastel's purple), as the Scores overlay's already were. Other themes keep their colour (ab12091).
- A short wheel title such as "Partner for Ann" fits on one line in its pill instead of wrapping onto two (ab12091, a85388c).
- A long cover-card text (K) wraps in even lines next to the ❚❚ and stays well clear of the stage's sides (ab12091).
- In one window with the controls hidden (H), a tile under the still, hidden mouse pointer no longer stays lit. Viewers could take the lit tile as a hint at the next pick. It lights up again when the mouse moves (ab12091).
- A round added from a template no longer repeats its name in Undo and 🕘 History ("Added round “Mini quest”", not "Added round “Mini quest” (Mini quest)") (6c97237, 9b6a823)
- Board games: running a space named for its action, such as Roll again, says it once ("Roll again: Player 1"), and the turn box says "Player 1 rolls again: Next turn ▶ (N)" instead of saying the turn is played (d50d067, 9b6a823)
- RPG shop: when the buyer is short of money, the question (Cancel, Give it free, Other price…, Sell anyway) now scrolls into view in the round's box with the keys on Cancel. The toast names the item. A price typed in that is still too low no longer moves the keys (57016af, 00b4825, 6dc2dd2)
- RPG: ⤢ Full map opens scrolled to the party's screen, so on a 3 × 3 map their bottom-row screen is no longer below the fold (f8a5455, 6dc2dd2)
- RPG and board-game rounds under the stage: the round's box fades at its foot while there's more to scroll, so a row cut off at the bottom reads as "more below" (f859376, 6dc2dd2)
- RPG: opening ▸ Players: stats & inventory scrolls the first player's sheet into view, and the toggle stays in sight (0af8c52, 6dc2dd2)
- Board games beside the stage: the go-on card's long "Next turn anyway: …" button now wraps inside the card instead of sticking out past its edge (0349ce2, 6dc2dd2)
- 🔄 Convert no longer turns an MPEG-2 video into one with no picture. These are .mts and .m2ts files from DVDs, TV recordings and older camcorders. The card used to promise "nothing lost" and then swapped in a black video. Now the card says the video is MPEG-2 and suggests converting it with another app (HandBrake is free), with Replace everywhere… as its main button. A convert that would lose a video's picture is refused, and the original is kept (8752114).
- The copy for phones (🗜) and ✎ Edit also refuse a video whose picture the app can't read, instead of making a copy with sound only (53e72cd).
- In play, a video or sound whose file is missing from this computer now gets a row in the host panel saying so. Before, the slide was just blank with no sign. The row never names the file (82f9348).
- Two videos (or two sounds) on one slide get their numbers (1, 2) on their media rows. Only the row that Space, ← →, M and Y control shows those keys in its tooltips (82f9348, 53e72cd).
- On a laptop screen (1280×720), a slide with three clips no longer pushes Undo, Cover, Hide and Exit off the bottom of the host panel. The media rows are thinner, the tools row folds behind ⋯ Tools as it does in the Final's reveals, and the stage keeps its size (82f9348).
- When you start a ✎ Edit, 🗜 Make smaller or 🔄 Convert job, the header's buttons stay where they are. The job's pill now sits where "✓ Kept in this browser" was. At 1280 px it shows the percentage and Stop, and its tooltip has the rest; before, it read "✂ Saving a …" with no percentage (aaf4f6a, c562e70).
- ✎ Edit video: pressing ↶ Undo right after ✂ Crop now lifts ✂ Crop again. Before, the window stayed in crop mode with no crop box, and Free did nothing (aaf4f6a).
- ✎ Edit video / sound: a Start or End time that can't be used now shows the reason under the boxes. An End past the clip's end is set to the end, with a note saying so. Ctrl+Enter doesn't apply a time that was refused or changed (aaf4f6a).
- A finished sound edit or sound copy for phones now has ▶ Listen / ⏹ Stop instead of ▶ Watch it. ✎ Edit's "Saved as a new file" line now gives the new file's length and size (aaf4f6a).
- ＋ Add files… now describes a file the game can't use in the same words as dropping it does. When you add several files at once, one message covers them all: which were already in 🖼 Media and which couldn't be used. Before, one message replaced another (aaf4f6a).
- One window: reloading the page mid-game (F5) no longer shows the editor, with every clue still to play, on the window viewers see. It opens on the game's cover card, with Resume game (still covered if ⏸ Cover was on) and Go to the editor. Ctrl+O and Ctrl+S do nothing there. After Keep & leave, after a finished game, or with an audience window, the editor opens as before (b51a561, ee62154).
- Closing or reloading the tab now asks first while a Drawpad drawing isn't inserted, image edits aren't applied, or a video or sound trim isn't applied. Before, they were lost without a word (7886d94).
- Final reveals in one window at 1280×720: with four players, the fourth row's ✔ Right / ✘ Wrong are no longer half hidden (ee833d3).
- In one window, the stage's countdown, the status line and the go-on check's "(26 s left)" no longer disagree by a second for a moment (7c70638).
- If the browser's storage never answers when the app starts, the loading screen now says so after a while and offers ⟳ Reload, instead of showing "Loading…" forever (f9d7439, c11555e).
- ⚙ Settings now says when this browser can't keep them, for example a buzzer server you typed in. Before, they were gone after a reload with no warning (ca6ffc6).
- Opening an empty game file (0 bytes, from a failed copy or download) now says the file is empty, instead of saying it isn't a game (d41de26).
- On a touch tablet, the first screen's line about what the app is now shows in full instead of being cut off (e9e3280).
- On a phone, the editor's sidebar list fades at the bottom when it has more to scroll, so 🕘 History isn't hidden (e9e3280).
- On a touch screen, the go-on check no longer shows the keyboard hint "Next time: R reveals at once · Shift+click …" (4ded519).

## 2026-11-16

### Added

- The first screen starts with a muted line that says what the app is. In a browser it says there's nothing to install, and the copy online ends with a "Get the app ↗" link to the Releases page. 📂 Open a game… still fits a 1280×720 laptop, even under the new-version notice. In a narrow window the line is cut short, with all of it in its tooltip (6fa28a6, a64ceff, c9f29a3).
- On a phone, a note under the header says the editor is made for a computer and that players join from their phones with the host's code. Its ✕ closes it for good, and 💡 Show all tips again brings it back (69284e0, a64ceff).
- A link to the app shared on Discord, Slack or a search page now shows a short description of what it is, not just the bare title. (8b41e14)

### Changed

- The tab's title is "Brainrot Games Maker" alone until the game has a name (not "Untitled Game · …"), and "▶ Playing · <game>" on the ▶ Play screens, so the host's tab stands apart from the audience window's in the tab strip and in OBS's window list (9bad365).
- With no rounds yet, ▶ Play and 👥 Players & rules ▶ look quiet (dimmed, with "Add a round first…" in their tooltips). They can still be clicked: a click says to add a round and moves the keys to ✨ Try a sample game (b78df21).
- When the editor's header wraps (a tablet, or 200% zoom), 🔍 Find, ❔ Help, ⋯ and ▶ Play stay together at the right, and the notes beside them ("✓ Kept in this browser", "⚠ Autosave unavailable here") are cut short instead of wrapping (f4a79bd, c9f29a3).
- On a touch screen with no mouse, buttons and menus don't show their keys, and neither the first screen nor 📂 Open a game says to drop a file. The keys window still lists every key (69284e0, 8d285b4).
- The editor's Checklist folds: click its heading ("Checklist · ⚠ 5 · ℹ 2 ▸") to fold it down to the counts or open it again. It starts folded on a window under 800 pixels high, so it no longer covers the sidebar's tabs, and your choice is remembered. When more of the sidebar is below, a fade at its foot shows that it scrolls. (e8ef15b)
- When a round has two or three things to fix, its checklist line names them ("Final Jeopardy!: no question, no answer") instead of saying "2 things to fix". Longer lists are still counted. (e8ef15b, 838fdae)
- An empty tiebreaker gets one checklist line ("Tiebreaker: no question, no answer") instead of two. Clicking it goes to the first side left empty. (e8ef15b)
- On a wide screen a round's header (its name, ▶ Test this round, ▲ ▼, ⧉ Duplicate, ⋯, 🗑 Delete) is the same width on every round's page, so its buttons no longer jump when you switch rounds. Under it, the Final's settings still stop at a readable width. (f08c0cb, ae5209a)
- On a wide screen a slides round's slide uses the full width, as boards and maps do: at 1920×1080 it grows from about 860 to 1228 px wide. Round name, Host notes and Text stay at the readable width. (f08c0cb, ae5209a)
- ＋ Add slide and ＋ 🤫 Card are the same small button as the other slide buttons beside them (they were dimmed). (f08c0cb, ae5209a)
- Every import uses the 📥 icon: 📥 Import rounds…, 📥 Import theme… and 📥 Import CSV… (they were 📂), matching 📥 Import clues…. 📂 now means opening a game or a folder. (f08c0cb, ae5209a)
- Every window puts its buttons the same way: Cancel and the main button together at the right, and anything else on the left. In 📂 Open a game, Browse for a game file… now sits beside Cancel and the drop hint is on the left. Start new anyway / Open anyway, Import rounds' Tick all, a shared theme's 💾 Save to my themes, ✎ Edit video's Only this item / Save as a new file and ▶ Watch it all moved to the left. On a phone the left part goes on its own line above. (f08c0cb, ae5209a, aa59661)
- The ✔ / ✘ buttons on each player's chip are bigger (at least 36×32 px, was 28×24) and 6 px apart, so they're easier to hit and harder to mix up. The chips stay the same height, and no wider than before, so the row doesn't wrap any sooner and the stage keeps its size. (eca2121, 372cc0c, 5f3921f, 4ede6e0)
- In a single window, the tools row (🎲 Dice … 📊 Scoreboard) now folds away during the Final's player reveals. That gives the reveal list its room, so three or four players' ✔ Right / ✘ Wrong fit at 1280×720 (the third row used to be cut in half). **⋯ Tools** in the status line brings the row back. The row stays visible while something in it is on (📊 Scoreboard on screen, a deal, cards out). (c05a2bc)
- **⏱ Start** and its seconds box now appear in the status line only where a countdown makes sense: a clue, the Final's wagers and question, the tiebreaker, and a board game's turns. They're gone from title cards, the board, slides and RPG rounds, and Game over. `T` still starts a countdown anywhere, the stage's right-click menu now has **⏱ Start the countdown** in every moment, and a running countdown always shows its controls. (de08d1e, 0f11fb9, 0779981)
- In a single window, the warning in ✅ Before you start now says exactly what viewers see in the game: wagers as you type them, the players' typed answers once the answer is up, and host notes. It no longer mentions answers or hidden objects, which the panel doesn't show. (2f32770)
- In RPG and board-game rounds under the stage, the round's box (Party, Split off selected, Send Ann to…, Change…) stays the same width from the title card to play, so its buttons no longer jump sideways when the round starts. (d0c440a)
- The confirmation strip's answers (Keep playing / Go to … ▶, Stay / Keep & leave…) are now the same size as the panel's other buttons instead of small ones. In a single window the strip still covers only the tools row. (03c9e91)
- Long toasts now stay up long enough to read: 2 s plus 200 ms a word, still between 2.5 and 8 s. A 22-word how-to toast now stays 6.4 s instead of 3.6 s. (d79baec)
- What’s new, in the update notice and ℹ About, now reads “What’s new ↗” with the tooltip “The release notes on GitHub”, like the app’s other links that open the browser. (509e8ab)
- Phones: a new player whose name is already taken stays on the name form. The reason shows under the box and the name is selected to change. The message says “If it’s you, go Back and tap your name.” Before, the phone went back to the seat list, where ＋ I’m new could be off the bottom of the screen. (81a976f)
- Phones: on both name forms (new player and team), the red reason now sits right under the name box, above the buttons, and screen readers read it with the box. When a team name is refused, the box is focused and the name selected. (81a976f)
- Phones: while a wager or answer shows a red reason for what was typed (like “Type a whole number, 0 or more.”), the “Not sent yet: tap Send wager” line under it is hidden. (81a976f)
- Phones: the “Sound on” / “Muted” label in the header is a little bigger (13px, was 12px). (81a976f)
- Phones: when the host has locked the seats and the phone has no seat it can take back, the seat list heading says “Seats are locked” instead of “Tap your name” (or “Pick your team”). A phone that can still take its own seat back still sees “Tap your name”. (81a976f)
- When the hourly check finds a newer version, its notice no longer pops up while you're clicking, typing or dragging in the editor (it pushed the editor down). It waits for a pause: another page or round, coming back from a game, or a few seconds without a click or a key. The notice at start-up still shows at once, and ℹ About shows the newer version straight away. Screen readers hear about it when the notice shows. (2f12d26, 0401f1e, 7d1ef9b, a8f1797)
- Clicked the wrong ✔ / ✘ on a player's chip? Pressing the other one now changes their verdict instead of adding to it: Ann ✘ −$200, then ✔, ends at +$200, not $0. The stage shows one pop with the change to the score ("Ann +$400"), the chip reads the new verdict, and one Ctrl+Z puts the ✘ back. It works the same in a Daily Double (the wager), on a partner clue (their share), and from Enter / Shift+Enter on one player at the clue's value. The ＋ Award / − Deduct buttons still give or take more, and another player's verdict on the same clue (a second buzzer, a steal) stays their own. In 📜 Log › Scores, ↷ Restore on the mark a switch replaced takes the switch back, so the old mark never counts twice. (7fc2803, 27df89d, 2473977, 014710d, ae19ccb)
- The undo message and 🕘 History say when a step changed a verdict, e.g. "Undid +$400 (Ann, ✘ → ✔)". (7fc2803)
- In the Final, while the think clock is still running, 👁 Reveal answer asks first instead of showing the answer. This covers the blue button, N, a click on the screen and the screen's menu. The panel says "The clock is still running (27 s left)." with ⏱ Let it run (Enter; Esc does the same) and 👁 Reveal anyway (R). A stray click can no longer spoil the Final. If the clock has run out or you paused it (T), the answer goes up at once, as before, and R still shows it at once. (d6e610a, cba9cf0)
- If the Final's clock runs out while that question is open, its line changes to "✓ Time's up" and N shows the answer. (cba9cf0)

### Fixed

- The header's buttons no longer move left when 💾 Save gets its unsaved dot: the dot's room is kept when there's no dot (b3723c2).
- ▶ Play's ✅ Before you start groups a board's problems into one line the way the editor's Checklist does, so the "⚠ 2 to check" next to Start game matches the editor's ⚠ count for the same game. (e8ef15b)
- On a laptop screen, the "… on the board" lines under ⭐ Daily Doubles and 🤝 Partner clues now line up, even when Partner clues' Plays and 🤫 Card menus drop to a second line. (f08c0cb, ae5209a)
- Phones: after tapping a multiple-choice answer on a short phone, the page scrolls so the “✔ Sent: B…” line is on screen. Before, with 5 or 6 choices it could sit below the bottom of the screen. (81a976f)
- On the website copy, a blocked popup (the audience window, the scores window, a 🪟 card window or a media link) now says to allow popups for this site, not "for this file". (4753790)
- On the website copy, ℹ About now shows the version as "(online)" instead of "(single HTML file)". It also says the site keeps its own games apart from the downloaded file and the desktop app, and that you move a game across with 💾 Save and 📂 Open…. (4753790)
- With JavaScript turned off, the page now says it needs JavaScript (turn it on, or use a recent Chrome, Edge or Firefox) instead of showing "Loading…" forever. (8b41e14)
- ⚙ Settings › Back to the defaults… no longer promises a "built-in" buzzer server in a copy that has none: there it says the buzzer server address is cleared. The question also uses the window's full width instead of a narrow column next to Done. (0d56b76)
- A round's page on a tablet-sized window (about 701 to 1000 px wide, with the sidebar beside it) no longer squeezes the round's name to nothing under ▶ Test this round and the other buttons. The buttons now go under the name when there isn't room for both (aebc9be).
- A page or round picked in the sidebar, or a round just added, opens at its top, not as far down as the last page was scrolled (aebc9be, 5a9b183).
- At 1280×720 the sample game's sidebar fits: 🕘 History is no longer cut off above the checklist (aebc9be).
- On a 1280×720 laptop, 📂 Open a game… on the first screen stays in view when the "… is out" update notice is showing (aebc9be).
- ＋ Add slide and ＋ 🤫 Card are the same size as the other buttons in their row (Slides rounds, the clue editor, the Final and the tiebreaker) (aebc9be, 5a9b183).
- In a Slides round, the slide's 🅣 Text / 🖼 Image row no longer sits right on the Text box's border (aebc9be).
- ⌨ Keyboard shortcuts: a long key that wraps onto two lines now shows as a whole chip on each line, not two half-boxes (aebc9be).
- The host's leave-round question no longer doubles the punctuation after a round name: "12 clues are left in Jeopardy! Go to Board game?" (e267d80).
- With no players yet, the pre-game line now says "Add players above to start, or". It used to include a "＋ Add player" that looked like a button but did nothing when clicked (e267d80).
- The toast after 📋 Copy slide in the clue editor is no longer cut off mid-sentence over the window. It now reads “Slide copied: 📋 Paste slide by the tabs adds it as a new slide, here or in another clue or game”. The slide tabs' Copy slide toast and a round tab's Copy round toast are shorter too. (2bcd0ac)
- Screen readers now hear when the editor's notice says a newer version is out, once per version, even when the hourly check finds it while you're busy. (2bcd0ac)
- After ⬇ Download, the steps notice under the header keeps its ⬆ with its words on a narrow window, instead of leaving the ⬆ alone on a line. (2bcd0ac)
- A notice that appears under the header while a window (such as ⚙ Settings) is open is now out of reach behind the window, like the rest of the page. (2bcd0ac)
- Screen readers name the ⌨ Keyboard shortcuts window for the part it shows: “Editor keyboard shortcuts” or “Keyboard shortcuts during the game”. Before, it said “Editor keyboard shortcuts” even while showing the game's keys. (2bcd0ac)
- A Daily Double or the Final's wagers that can't go on yet (nobody picked, no wager, over the max, wagers still to come) now say why in the host panel's status line when you press the blue Show question ▶, N or Enter, as a click on the stage does, not in a message at the foot of the window. Where the status line is too narrow for all of it, it's said in full at the foot as well (1ca1794, 1f5e485).
- Undo of a score change takes its pop ("−$200") off the stage right away, so it no longer stays up after the score has gone back (1ca1794).
- Clicking a score to fix it no longer widens that player's chip and pushes the other chips sideways (1ca1794).
- The Game over screen no longer shows the ★ "picks next" star on a player's chip, where it looked like a winner's mark (1ca1794).
- Partner clue wording: the check reads "First: Bob needs a partner." (not "…a partner first."), and the cards line says "you’ll copy it" or "phones get it" when there's one card (1ca1794).
- On a short phone with a clue up, tapping "Not you? Change player" now scrolls down to its question (Keep playing / Give up), instead of opening it below the screen so the tap looked like it did nothing (88ba5ab).
- On a phone, "The host isn't connected right now" under the seat list now stays on screen, held at its foot while the list is longer than the screen. Before, with many names it was below them all, out of sight (88ba5ab, 1f5e485).
- On a phone joining a team, a refused name ("A team or someone in the game already has that name…", "The game is full…") now shows in red, like the new-player form's errors, not in grey (88ba5ab).
- Typing a room code that can't be one (too short, or with a vowel) and tapping Join now puts the cursor back in the box with the code selected, so a phone's keyboard stays up to fix it (88ba5ab).
- A negative score on a phone (like "You came 6th with −$600") no longer breaks between the minus sign and the amount (88ba5ab).

## 2026-11-15

### Added

- The app is online at https://vampiricwulf.github.io/Brainrot-Game-Maker/: open it in a browser with nothing to download. It's the same file as the release's, put up again with every release. When a new version is out, it offers ⟳ Reload instead of a file to download. (9e3923c, 07d3d3a)
- While it's open, the app checks for a newer version every hour, not only when it starts, and says so in the editor when one is out. The check is quiet: nothing on screen changes while it asks, or when it can't reach GitHub. ⚙ Settings turns it off along with the start-up check. (1f94914, b4edda8)

## 2026-11-12

### Added

- A board's category can be copied and pasted whole: **📋 Copy category** and **📋 Paste category here** in its menu (after ⧉ Duplicate), or `Ctrl+C` / `Ctrl+V` on its ⋯. Its name, picture and clues go over the column you paste on, into another round or another game, with the pictures, sounds, wheels and dice they use; Undo takes it back. (c43b544, f6db895, e0248d4)
- **Pass** on the phones: on an ordinary buzz-in clue, each phone has **Pass: I won’t buzz on this one** under the buzzer (`P` with a keyboard), and a pass can be taken back until the clue is answered or its answer shows. A passed player can’t buzz; with teams a pass counts for the whole team. You see “Passed: Ann, Bob” in the buzzers’ row, and once everyone who could still buzz has passed, it says **Everyone passed** and 👁 Reveal answer wears the ring. Clues players type or pick an answer to, the Final, partner clues and Daily Doubles never offer it, nor does a clue you tick **Everyone must play (no Pass)** in the clue editor. Phones get Pass once the buzzer server is updated. (0ed36a6, eab4b84, 4f1d7b4, e4dee02, c9a8d22)
- Phones hear their Final verdict: once you judge a player in the Final's reveals (the stream shows ✔ CORRECT or ✘ WRONG), their phone says **✔ Right! +$1,200** or **✘ Wrong −$2,000** over their wager and answer, instead of staying on “Answers locked”. (ca07384)
- Phones say whether the player was right or wrong outside the Final too: on a buzz-in clue the judged player's phone shows “✔ Right! +$400” in green or “✘ Wrong −$200” in red the moment you mark them, and on a ✍ clue each phone shows its own as you judge it. An Undo takes it away. (9244761)
- Phones show the countdown over the answer box on a ✍ clue and in the Final (and over the Final's wager box): “⏱ 12 s left”, amber in the last 5 seconds, following your pause, +10 and −10, and gone when you put it away. At 0 they say “Time's up: the host may still take a late answer”; answers stay open until you lock them, as before. (fdf3ac6)
- A tile ticked **🚫 No Pass** wears a small 🚫 on the editor's board, so you can see which clues players can't pass on, and its right-click menu has **🚫 No Pass** after ✍ Everyone answers to turn it on or off (one undo step; ticked and greyed on a ✍ clue, a Daily Double or a partner clue, where it's always on). (8675e86)
- A category's menu has **📋 Paste as new category right**: the copied category goes into a new column beside it in one step (it took ＋ Insert category right, then 📋 Paste category here). Pasting over an empty column now says so too, with ↶ Undo (only the old “Copied…” toast showed). (c38c729)
- A picture, video, sound or font dropped just beside the slide (or anywhere nothing takes it) goes into **🖼 Media** with a short toast, “Added “pic.png” to 🖼 Media” (Ctrl+Z takes it out). Any other file gets one line that names it, instead of a 50-word paragraph. (9979ecc)

### Changed

- The editor's **Checklist** is pinned to the foot of the sidebar, its heading counting what's left (“Checklist · ⚠ 1 · ℹ 1”), so it stays in view on a 1280- or 1366-wide laptop however many rounds the game has; a long list scrolls in its own box. Until the game has a round it leaves out “No rounds yet”, “No players yet” and the untitled game's note (the first screen already says what to do), so a new game has no checklist. (504a4e1)
- Sidebar buttons are no longer cut to “…”: **＋ Add tiebreaker** and **📊 Stats & Items** show “(optional)” on a small line under their name. (504a4e1)
- The first screen's two notes are one short line (“New here? ✨ Try the sample, then ▶ Play it. Your work is kept in this browser; 💾 Save makes a file.”), so the cards and **📂 Open a game…** fit a laptop's screen. (5e57f1e)
- A slides round's page (the sample game's Introduction among them) shows its whole slide on a 1280×720 or 1366×768 screen: the slide is no taller than the room left, how the round plays is said in the header's line under its name, and the slide's **Text** box sits under the slide tabs that pick the slide. (fa1ff7a)
- On a board round's page, **⭐ Daily Doubles** and **🤝 Partner clues** have a line of their own under the row values, side by side, with each hint under its box: the box you type in no longer jumps to another line as its hint grows, nor when partner clues turn on or the rows change. (3c6aee4, f6db895)
- Unticking **✍ Players type their answers on their phones** on a Final with multiple choice no longer makes the choices vanish: they stay in sight, dimmed, with a line saying they're kept and to tick ✍ again to use them. (624cfdb)
- An RPG map shows a ＋ column past its right edge and a ＋ row under it (until it's 16×16), so a full map, like the sample's Adventure, can still get a screen in one click: the map grows by that column or row with the screen in it, and Undo takes both back. The arrows reach them, and Enter adds. (65a84be, f6db895)
- On an RPG screen's editor, **Background ▾** sits at the right beside **▶ Preview**, so on a laptop the add buttons wrap to a second line instead of Background dropping there on its own; and a screen opened with the page scrolled down to the map no longer shows the round's title cut in half above it. On a phone, the map's settings go under the map instead of squeezing it to nothing. (4673820, f6db895)
- **▶ Play**: on a wide window **✅ Before you start** sits at the foot of the right column, under **📺 On stream**, so the game's checks stay in view beside Start while the 📱 Phone buzzers card makes the left column long. On a narrow window it stays under the players. (64110b1, be24115)
- **▶ Play** says each stream warning once, in **✅ Before you start**: what viewers see in one window (now with what they see in the game: the wagers as you type them, answers and host notes), the audience window's sound, and a closed audience window. **🖥 Display** keeps only the choice of mode. (66dfb92)
- **▶ Play** on a tall screen (1920×1080) keeps the Start bar at the foot of the window, instead of right under the last card with empty space below. (64110b1)
- In one window, **❔ Help**, **📜 Log**, **👥 Players**, **⚖ Rules**, **🔊 Sound**, **🗜 Make smaller**, the RPG's **⤢ Full map** and ✎ Edit board's **⚙ Buttons** opened during the game scroll inside the host panel's own space: the stage viewers see keeps its size (it shrank to make room for them). (3f32531, 3148f01)
- The Final's spotlight card on stream gives a typed answer more room: three lines show at about 53px on the 1920 stage (they were 28px), with the name, wager, verdict and score a little smaller so the card keeps its height. (155e936)
- When the host's connection drops, phones say “The host's connection dropped: waiting for them…” and, after a minute, how long the host has been away and that their seat is kept, instead of promising “they'll be back” for as long as the room lasts. (51a382e)
- **🎨 Change your color** on a phone shows the colors other players have in their own color, struck through with a dashed edge (they looked like darker colors to pick), and a tap on one says another player has it. (50e7f8d)
- A phone's wager box has one label, “Your wager (only the host sees it)”, with the score and max right over the box, instead of saying “wager” three times and putting the max under the Send button. (28126fc)
- Once a phone has sent its answer or wager, its button is a quiet **✔ Sent** (pressing it sends nothing) until the box changes, when it's the blue **Change answer** / **Change wager** again; the line under the box says “✔ Sent.” without repeating the answer the box already holds, and what the host has is quoted on one line. (a1d5e3c)
- **Everyone must play (no Pass)** shows in the clue editor for every kind of clue: on ✍ clues (and their multiple choice), Daily Doubles and partner clues, and in the Final's editor, it's ticked and greyed, its tooltip saying why, since those never offer Pass. (09bf0bd, 570e66e)
- A board-game space's **No emoji** and **No icon** buttons read as what they do: **⌫ Take off emoji** and **⌫ Take off icon**. (640f20a)
- In 🖼 Media, a video's or sound's **✎ Edit…** is **✎ Edit video…** or **✎ Edit sound…**, the name the slide's item bar gives the same window. (2a2b687)
- Opening a file that isn't a game names it and says, in plain words, which files are games: “bad.json” isn’t a game this app can open. Game files are made with 💾 Save (.brainrot, or .jbr from Jeopardy Builder), ⬇ Export as a web page (.html) or { } Export JSON (.json). (It talked of a “rounds” list, or of a “game pack”.) (978db53)
- A deal part's **Their card also shows** reads **nothing more**, **a wheel slice everyone shares** or **a wheel slice of their own** (it said “nothing from the wheel” before the deal had one), as the host's 🎭 Deal says it; picking a slice with no wheel chosen yet takes you to **🎡 Wheel its cards draw from**. (15ca3b9)
- A third Jeopardy board is named **Jeopardy! 3** (then Jeopardy! 4…), not “Round 3”, which read as its place in the game (“Round 7 of 8”). (2f266af)
- With phone buzzers, who passed is easy to see with a big table: the buzzers' row puts the count first (“Passed 6 of 8: Ann, Bob…”, in the room the 🔔 Buzzers open hint had), and the chips of players who passed fade, with “passed” on them. Once everyone has passed, the row also says ↺ Reset lets them all buzz again (after a hint, say). (9127c43)
- One window: the stage viewers see keeps one size and place for the whole game, so a crop set in OBS on the board fits every round. Before, it moved and changed size from round to round (the Final's and the results' were the smallest of the night, an RPG or board game's moved to the left edge). The host panel under it is now one height in every round, the Final's, and each moment's rows scroll inside it; RPG and board-game rounds keep their controls under the stage too (beside it only with the audience window open). (df21e41)
- One window: 👥 Players, ⚖ Rules and the keys (?) keep their title and **Done** in sight as they scroll inside the host panel, with a fade at the bottom while there's more below (Done was out of sight, and nothing showed that they scroll). (b18a084)
- Phones: once everyone has passed on a clue, every phone says **Everyone passed** (a player who passed can still take it back; ↺ Reset buzzers puts the phones back to BUZZ!), instead of each still saying “Take the pass back to buzz”. (4682265)
- The clue editor's **Everyone must play (no Pass)** tick is **🚫 No Pass (everyone must play)**, and on a laptop (under 1600 wide) it reads **🚫 No Pass** (it read “Everyone must play”, next to ✍ Everyone answers, which sounded like the same thing). The Final's editor and 🕘 History use the same name. (8675e86, f6bde00)
- **＋ Add round** puts **📂 Import rounds…** and **📋 Paste round** right under the five kinds of round, and each template is one line (what it is shows in its tooltip), so on a 1280×720 laptop the whole menu fits under the button instead of hiding those two past the bottom. (27fbdf7)
- 🖼 Media's **🗑 Delete unused** says in its tooltip that files used only on 🤫 cards count as used, and that an older copy of the app would delete them. The checklist no longer has a long line about it for every game with a picture or video on a card. (4abcbff)
- After 📄 New or Open…, the “… was replaced · ↶ Reopen previous game” note under the header goes away with your first change to the new game (it stayed all session, a line of a laptop's screen). The game is still in Open… → Recent games. (8834cd8)
- **＋ Multiple choice** on a ✍ clue or the Final starts choice A with the answer, marked ✔ Right, and the keys in B, when the answer is one short line (a note says so, with ↶ Undo). It started A to D all empty. (272bbf5)
- A YouTube item's **Plays from … to …** has a line under it saying to try that part with **▶ Preview** (sound on), since a YouTube link has no ▶ Try it. (39f1950)
- An 🗺 RPG round's line under Host notes and a ♟ board game's tips say how to add things once (the map's 💡 Tips and the board's tools row already said it), so the map and the board start higher up on a laptop. (c706f8a)

### Fixed

- On a 1280- or 1366-wide laptop, the Final's and the tiebreaker's slide buttons (＋ Add slide to 🗑 Delete slide) drop under the slide tabs when they don't fit beside them, instead of running off the right edge and making the editor scroll sideways; on a wide screen with many slides they stay beside the tabs, which scroll. (761092f, 3d93f81)
- **✎ Edit image**'s **Apply** is greyed until you change something (“Nothing changed yet”), and `Ctrl+Enter` with nothing changed just closes the window, as in ✎ Edit video / sound. Before, it saved a copy of the picture anyway (a new “-edited” file in 🖼 Media, and a JPEG lost a little quality each time). (4622501)
- A first run has no dot on **❔ Help**, and the keys window keeps **🆕 What moved in this version** folded: that list is for hosts who knew the old places, who still get the dot and the open list. (d927ea2)
- On a 1280-wide laptop the header's **✓ Kept in this browser** is whole again (it read “✓ Kept in this brow…”): the game's title box gives way first. (fd85467)
- The line beside **🤝 Partner clues** (and **⭐ Daily Doubles**) no longer says “all placed” when some can't go: it says how many can't, and why (“3 can't go yet: write a question and answer on more tiles first”). With no tile written yet, **🔀 Randomize** is greyed and says so. (bab7831)
- **✎ Edit video / sound** opened from a slide item whose file is used only there no longer names a “Save as a new file” button that isn't in that window. (83d0481)
- The **🤫 CARD** and **ANSWER** badge at a slide's top-left is drawn under the selected item's frame and handles, so a picture or video placed near the top can still be grabbed by its corner, and the badge goes see-through while something is selected. (a8841a0)
- On a 1280-wide laptop the clue editor's Type row stays on one line with **🖼 Tile image** on it, so the slide below gets its height back: the Value, Countdown and Tile shows boxes are narrower, and under 1300px the two ticks read **⬚ Empty tile** and **✍ Everyone answers** (their tooltips keep the rest). (84a93b7)
- In a browser, **⚙ Settings › Saving** now says where the game is kept (in this browser as you work, a replaced game in 📂 Open… → Recent games, 💾 Save for a file to move or share) instead of naming Resume game and desktop-only settings, and the buzzer line says plainly when this version has no buzzer server set. The game's title box shows **Untitled Game** when it's empty, and its tooltip says the title shows on stream and names the saved file. (28846d8)
- In the wheel and dice editors the preview stays in view beside a long list of slices or faces, so **🎡 Test spin** and **🎲 Test roll** play where you can see them (as on 🎨 Theme). (7dedf38)
- The checklist notes a board's categories still under a made-up name like “Category 5” (the names show on stream as they are), the way it notes a game still called “Untitled Game”; its line goes to the first such name. A new board still says only its clues to finish. (e363a23)
- In the slide editor, ⤒ and ⤓ now only mean the layer order: a text's place in its box is ▔ ▬ ▁ (top, middle, bottom), and the order buttons read **⤒ To front** and **⤓ To back**, with the same signs in front of the item menu's **⤒ Bring to front**, **↑ Bring forward**, **↓ Send backward** and **⤓ Send to back**. (e8f5962)
- A new **🔊 Sound** on a slide goes beside the speakers already there (along the bottom, then up the right edge) and clear of the text where there's room, instead of landing exactly on the last one, where only the top speaker could be clicked. (608e7ce)
- In **🖼 Media** every card has its buttons at the same height: a sound's player sits inside its box, and the foot gives each button a row of its own (✎ Edit…, then **Replace everywhere…**, then the one fix), with ✎ Edit…'s place kept empty on a picture. (7fd48c0)
- **🎨 Theme**'s preview of **❓ A clue** or the Final no longer shows an empty blue box while nothing is written yet: it shows sample words (“This is how a clue looks on stream”, and a sample category for the Final) in the clue text's font and color, and a click on them finds Clue text. The game itself isn't changed. (00f2ccb)
- On a phone, a wager over the max now says what to type as soon as it's typed ("Type $2,000 or less, then tap Send wager."), in one line instead of a red refusal beside a "tap Send wager" line. A red "Type a whole number" or "Type an answer first." goes as soon as the box is fixed. (1a55e0a)
- A room code typed on the phone page with no game behind it stays in the box, selected, with "No game ZZZZ: check the code on the stream" under it, so one wrong letter is one letter to change (a link to a game that has ended still shows its own screen). The code box's example is now one that could be a real code (BKTZ: codes have no vowels). (1a55e0a)
- The “Before you go on” card's last line no longer seems to contradict its own **Not yet [Esc]**: it says “Next time: Esc on the clue closes it without asking” (or, naming what's over the stage, “Esc on the wheel goes on without asking”, the dice or the question), where it said “Esc closes at once”. (619be5c, 2cab506)
- Two first lines no longer lose their ends at 1280×720: a board game's turn box reads “Bob's turn: 🎲 Roll, then ▶ Move (or click the dice)”, and a partner clue with the clock running “Did they get it? ✔ Got it or ✘ Missed”. The keys they named are on the buttons under them. (2502dd1)
- Every key hint in the host panel has the boxed keycap look: the results screen's **🎲 Tiebreaker roll-off** showed its O as a plain letter that read like a zero, and a partner clue's ✔ Got it ⏎ / ✘ Missed ⇧⏎ showed bare symbols. (d081f25)
- In a single window, a right-click menu opened in the host panel (a player's chip, Shift+F10 on it, a box's buttons) stays inside the panel, scrolling there if it's taller, instead of opening over the stage viewers see, as the panel's other pop-ups already did. A menu opened on the stage stays where it was. (e7a9d00)
- In the game's **👥 Players**, Enter in a name keeps it and goes to **Done** (Enter again closes the window), instead of adding another player, who showed on stream at once. Before the game Enter still adds the next player. (aaa5d5e)
- The Final's reveals: the spotlit player's row stops above the sticky **Finish now…** row as it scrolls into sight, so their ✔ Right / ✘ Wrong can be seen (from the third or fourth player on at 1280×720, it was half or wholly behind it). (587b56a)
- The results screen: a tie box's heading “Tie for first: Bob & Cat” is one line again (it took two, pushing ▶ Next game… and 🔁 Rematch under the tools row at 1280×720), and with no tie the keys rest on the results box after Finish game, with no focus ring on ◀ Back to final reveals. (298eea5)
- **⚙ Set up phone buzzers…** opens ⚙ Settings scrolled only as far as its Phone buzzers part needs, so the window's title and ✕ aren't cut off at its top. (fc5aac5)
- After a wrong buzz, the buzzer row no longer names the same player twice: a player struck out in the buzz order isn't listed again after “Missed:”, which now names only those who missed without buzzing (picked by hand). (fc5aac5)
- In the Final's wagers, the line when a wager is missing says how to let the game go on without it: “Waiting on Dee's phone: type their wager, or untick them to sit out” (it ended “or Sits out”, a label that isn't on screen: the tick box before each name is what sits a player out). (619be5c)
- In a board game's editor, the space you click shows its dashed yellow ring at once (it only showed on a space picked before). (623b29c)
- The sample game's board, and a game file with partner clues made by hand, open with **🤝 Partner clues** counting the ones on the board (it said 0 beside “1 on the board”, with 🔀 Randomize greyed). (1645136)
- A video or sound the app can't read (an old .avi, say) is no longer a dead end: its card in 🖼 Media says, where it stays, to convert it to MP4 (H.264) or MP3 with another program and then **Replace everywhere…** (now the card's strong button), and the checklist's line points there. (eca2660)
- ⚙ Settings on a 1280×720 laptop keeps **Done** and **Back to the defaults…** whole and in sight while the rest scrolls under them (as does any window taller than the screen). A failed buzzer server **Test** says where it asked and what to check, and the line saying there's no buzzer server goes once you type one. (d05cf2e)
- Small editor fixes: the tiebreaker's **Answer slide (hidden until revealed)** tab is no longer cut under ＋ Add slide on a 1280-wide screen; a board's category headers are all as tall as the longest name, as on stream; 🤫 Cards with no cards yet says once that a tile can have cards of its own; 🕘 History after an undo shows one **● Now**, not a second “Now” on the row under it; and 📄 New (or Open…) puts away the sample's “press ▶ Play to try it” message. (a750c39, fab2c55, cf0828d, 17d64fd, 4e13c18)
- Once everyone has passed, the status line says just “Answer hidden · everyone passed” (the buzzers' row says to reveal the answer, once), and Enter says “Everyone passed: N reveals the answer” instead of “Select a player first”. (6f8c014)
- After **↶ Reopen** (the status line's button or a tile picked from **↶ Reopen a tile… ▾**) the keys go to that tile, so the arrows and Enter go on from it, and Esc in the Amount box opened with **± Adjust score** gives them back to the board, not the top of the page. (12f98a1)
- The board tile the keys are on has a clear white ring in a dark band, instead of a thin blue line lost on a blue tile (still none on stream while the controls are hidden in one window). (3d6a524)
- One window, the Final's reveals: a wager you typed stays hidden in its row (“hidden”, as a phone's already did) until **Show wager** or a verdict, so viewers no longer see every wager before its reveal; typing one in the row replaces it. In one window a wager's step is just “Ann’s wager set” or “Ann’s wager changed” in the 📜 Log and in ↶ Undo’s and ↷ Redo’s messages, with no amount (the audience window's host still sees the amounts). (d62c9fb, ab16541)
- One window: a question in the strip (🚪 Exit, leaving a round with clues left, Rematch) lies over the tools row instead of adding a row, so the stage viewers see no longer shrinks and grows back for a question only you see; the tools under it are out of the keys' reach until you answer. (736b01e, 413b610)
- The Amount box takes no minus sign: ↓ in an empty box stops at 0 and a typed −100 reads 100, so **＋ Award** and **− Deduct** always do what their label says (before, a −1 in the box gave +$1). (0e7c1e2)
- The tiebreaker clue no longer shows the “📱 Players’ buzzers” join code on stream: it’s answered out loud, so nobody buzzes (as on a Daily Double). (2cb8167)
- On stream, the Final’s green ✔ (wager in) sits wholly above each player’s plate instead of over the top of their name. (6523ea8)
- Two windows: while a Daily Double waits for its question, your right column says “Ann’s wager is in ($300)” once it’s typed or sent from a phone, instead of still “waiting for the wager”. The Final’s wager rows: each phone’s tag is a short **📱 …** (still to come) or **📱 ✔** (in), the same width, with the amount and who sent it in its tooltip, so rows no longer wrap and push the buttons down as wagers arrive. The reveal rows give a typed or picked answer at least 12em (a long name is cut shorter, whole in its tooltip), and “✘ not A” stays on one line. (1c9e971)
- Phones in the Final: once you judge a player in the reveals, their phone's **✔ Right!** is green and **✘ Wrong** red (both were the grey of “Answers locked”), and at the end whoever came 1st (or shared it) sees their place in gold. The Final's wager and answer boxes now say **(shown on stream at the reveals)** instead of promising that only the host sees them, and a ✍ clue's box says **only the host sees it until the answer is up**. A buzzer server you run yourself needs deploying again for the phones' changes. (c536e0e)
- The player who found a Daily Double gets **You're answering!** in their colour (with their wager under it) once you show the question, as on any clue they buzz in on, not a grey “Wager locked”. (c536e0e)
- A sent wager no longer says ✔ Sent twice: the button says it, and the line under the box only says, quietly, that it can change until the question shows. (c536e0e)
- **Not you? Change player** asks on the page under the link (**Keep playing** or **Give up Ann**; Esc keeps playing) instead of the browser's own box, which some apps' built-in browsers never show. (72576ba)
- With every seat taken and no new players let in, the phone's heading says **Every seat is taken**, with what to do on its own line, instead of “Tap your name” over names that can't be tapped. A new player's name box says **Your name (everyone sees it)**, as the team one does, and the wait names who they asked to join as. (0fbe84c)
- A phone that loses its network shows **Reconnecting…** over the buzzer at once, instead of a lit BUZZ! for about half a minute, and connects again as soon as it's back online. (0fbe84c)
- On a small phone (360×640), BUZZ! with **Pass** under it fits the screen, so a quick press doesn't scroll the page. (0fbe84c)
- On a partner clue, the picker's phone says **Your partner is being picked…** until you spin, and “Spinning for your partner…” only while the partner wheel is up. (8dec6ab)
- With an audience window, opening 📜 Log no longer squeezes the host panel until its clue buttons lose their words: the Log takes its room from your stage preview instead. 📜 Log shows pressed while it's open. (fbe4361)
- On a Daily Double's question, pressing the player's number out of habit (which let them go) and then Enter judges them anyway, instead of saying to select a player first. (0bf4be8)
- Once everyone has passed, a running countdown stops, so the stream doesn't count down to “Time's up” for nobody. Ctrl+Z brings it back with the time it had left. (9127c43, 0e9fd68)
- ↺ Reset buzzers (0, right next to 9) can be undone: Ctrl+Z puts the buzzers back as they were, with the buzz order, who missed it and who passed (with the buzzer room updated to this version; an older one still forgets the passes). (9127c43, f008550)
- Seconds typed in the host's ⏱ box are for that clue only: the next clue (or the Final) starts its own countdown again. A number typed once used to replace every later clue's own time for the rest of the game. (7c67f86)
- In 🤫 Cards on a 1280- or 1366-wide laptop, **📱 On their phone** opens beside the slide, in sight, as in a clue's 🤫 card tab (it opened far down the page, under the whole slide editor, so the button seemed to do nothing). It sits above the slide's settings, so the slide keeps its size and the selected item's buttons stay in sight beside it. (21f3eff, 28e909e)

## 2026-11-08

### Added

- **½ Halve** and **0 Nullify** beside each player's wager in the Final's reveals: halve a wager (rounded down) or make it 0, for a house rule or a penalty. If the player is already judged, their points change with it, and `Ctrl+Z` puts it back. (8e18ae9)
- Players can pick any color on their phone, not just one of the swatches: the **＋** swatch at the end opens a color picker. A color another player already has is still taken. (8e18ae9)
- A YouTube video on a slide can be **Sound only (hide the video)**: on the slide, the players hear it but never see the video or its picture, and you still play, pause, seek and turn it up or down as before. **Players see** picks what goes in its place: nothing, a 🔊 speaker, or the speaker with a time bar showing how far it has played and how long it is (just the part it plays, if you set one). It's for slides only: on a 🤫 card the video still shows. (d27c76c, 9abf331, 1225e13, 715a10a, d5d85c3, db9c013, 27522d2)
- Players can type an answer over a few lines on their phone: the phone keyboard's Enter key starts a new line and **Send answer** sends it (with a computer keyboard, Enter still sends and Shift+Enter starts a line). The box grows with the lines; your answers list, the phone's “✔ Sent” line and the Final's reveal card show them (the card as one paragraph, “ / ” between the lines, when short lines over a long one don't fit its answer line, rather than cut off at the top and bottom), and one-line places (the Final's reveal rows, the phone's “Answers locked” line) put “ / ” between them. A buzzer server from before puts them on one line. (2ab46f4, 5570d54, 3e4ba01, c10bd53, 98fddbd, 7de32ec, 8f03042, ce1de6c)

### Changed

- **＋ Pick any color** on a player's phone opens a picker on the page itself, with an **OK** button: the buzzer shows the color as they drag it or type it, and it's sent when they press OK or tap off the picker. **Cancel** keeps the color they had, and a color another player has can't be picked. Before, the phone's own picker showed nothing until it was closed. (8aef41b, 014d81f)
- Wagers have a limit again by default: on a Daily Double or in the Final a player can wager up to their score, or up to $2,000 if they have less (at $0 or below too). A player with $3,500 can wager $3,500; one with $500 or −$300 can wager $2,000. The $2,000 is a game setting in **⚖ Game rules** (“Wagers go up to their score, or at least”), for games with other point values; older games get $2,000. A Daily Double no longer goes by the round's top value. **Ignore the limit(s)** still lets you take any wager, but starts unticked on each Daily Double and Final, and phones show each player's max and refuse more. (334b75b, 7d7ab0e, 87822a3, 8fb445e, 036ff59)

## 2026-11-06

### Changed

- The README is short again: what the app does, how to get it and start, with pictures. The long explanations moved into guides in `docs/` (making games, hosting, saving, the buzzer server, streaming the sound), and ❔ Help's “How to host” and the buzzer server link open those guides. (97795cd)
- The guides in `docs/` are rewritten short and plain (hosting went from about 10,000 words to 2,500), and the keys have their own page, Keyboard shortcuts. (390431e)

## 2026-10-31

### Added

- **🆕 What moved in this version**, at the top of the ⌨ Keyboard shortcuts window (During the game), for a host who knows the old places: the blue button is only Next or Reveal; 🎡 Spin for a partner, 📤 Send and start, 🎡 Spin! / 🎲 Roll!, 🎲 Roll then ▶ Move, 🔔 Open the buzzers, 🎲 Roll for it (O), ✔ Right / ✘ Wrong and ❓ Tiebreaker clue are in their boxes, ringed when due; the check before going on (“First:” and “Before you go on”, Not yet, “… anyway”), Shift+click to go on without asking and “Don't ask … again this game”; ＋ Award green; no ✕ Close in a tool's box; a click on the stage doing the moment's step; ▶ Play's Start game ▶ asking first, the 📱 Phone buzzers card in its order, one ✅ Before you start card and the folds; ↩ Put back (keep tile) at the far left of the clue's row; 🔊 Sound beside 📺 Audience; the Final's Finish now… and its straight reveal columns; the results screen's ▶ Next game… and 🔁 Rematch on the left; the tiebreaker clue's Who won? 🏆; a player's menu starting with this moment's verbs; 🎭 Deal… saying how the deal stands, its buttons by purpose; the wheel edit's and a shop's questions with Cancel first; and every new name (old → new). It's open the first time and folded after, and ❔ Help on the game screen shows a dot until it's been seen on this computer. The editor's part of the window has its own list too (the menus' one order, the lists' ⋯ and 🗑, the new names), and the editor's ❔ Help shows a dot until it's been seen. (c635fb2, 22c2eab, e8ada7a, d15857a, ccc4d9b, fe351f2)
- **The check before going on**, on the game screen. Pressing the blue button (a click, N, Enter where Enter means Next, a click on the stage, or the stage's menu's first item) while something is still left no longer goes on by itself: a small card opens inside the host panel, over its right side (never over the stage, the status line or the bottom bar, and never a button where the blue button was), says what's left and offers the fix on the line under it, in sight as it opens even in one window's short panel (the “Next time” keys line and the “Don't ask” tick come after it). Its heading is **First:** when what's left is the box's own next step: the phone buzzers never opened (🔔 Open the buzzers, U), a buzzer tie (🎲 Roll for it, O, or who answers), ✍ answers still coming in (⏱ Start the countdown, T), a tile's 🤫 card not sent yet (📤 Send it), a wheel or dice tile not spun or rolled yet (🎡 Spin!, W), a board-game turn not played. It's **Before you go on** when going on would lose something: a player picked with no points yet (**＋ Award Ann $200 ▶ board**, Enter, or − Deduct, Shift+Enter), ✍ answers not judged (✔ Judge all ▶ board, ✍ Judge them, ✘ The rest are wrong), a wheel's score effect not given, a tiebreaker with nobody its winner. What it asks in a partner clue, on a wheel or dice, in the Final and in a board game is said in their lines below. What must be done first (who picked a partner clue, the partner, the spotlit Final player's verdict) has no “anyway”; the rest has a quiet **▦ Done anyway: no points** (N again) or **👁 Reveal anyway** (R: N never shows an answer), beside **Not yet** (Esc). Revealing an answer with a player picked and no points doesn't ask (they can still be judged after); closing the tile does. For its first 0.6 seconds it takes no key or click, so a double press never goes on by mistake (what it would have pressed lights up), an Esc right after Not yet doesn't close the clue, and the keys go back to what opened it. A double-click on one of its buttons does one thing, however long it's been open: its second click never presses what came in that button's place (the next picked player's ＋ Award) nor what was under the card once it closed. 1–9 still pick players while it's open (a number one of its fixes shows, a tie's “Ann answers 1” or a steal's, presses that fix), and once that leaves nothing to do, Enter awards them as outside: 2 then Enter gives Bob the points, never the answer. The cover and the media keys still work. Shift+click on the blue button goes on without asking, Esc still closes a clue at once and R still reveals at once. What's left also gets a ring on its own button in the panel, and “Don't ask about … again this game” turns one kind off (landings, rolling, opening the buzzers, a tile's wheel or dice, typed answers still coming; the keys window lists them, with Ask again). With the controls hidden in one window, what can wait goes on as before (points not given at ▦ Done), and a reveal or something that must be done first changes nothing on stream: the Show controls pill pulses, and H shows the panel with the card open. In two windows the controls come back while it's open and hide again after. The card never shows what players typed, picked or wagered, nor a 🤫 card's words. (30b4fee, 819d5f5, f20fb0c, 677fe26, 4c9dbfb, 47cb5b9)
- On the game screen, every button that stands for a player opens that player's menu, as their score chip does: who picked a 🤝 partner clue (and the people on a team), who found a Daily Double, who gets a 🤫 card or a 🎭 part and who's dealt in, the Final's wager and reveal rows, the ✍ answers' rows, a wheel's “Who was it for?”, a score card's players and a shop's buyer. Right-click it, press Shift+F10 (or the menu key) with the keys on it, or hold a finger on it on a touch screen. The menu is headed by their name only, and shows each item's key (Select 2, ★ Make the picker P, 2, the Final's ✔ Right C). These gave the browser's own menu (or nothing) before. (7ba1934, 819d5f5)
- A right-click on the game screen's stage (or Shift+F10 on the blue button, or a long press) gives the moment's own menu, built from the same steps as its keys. Its first item is the blue button's step (Show question ▶, 👁 Reveal answer, ▦ Done ▶ board, Next turn ▶…, with its key N), which asks first when something's left, as the blue button does. Then come the moment's own actions, never a second copy of that step: on PARTNER UP!, 🎡 Spin for a partner, Make Bob the partner… and ⇄ Swap; in a clue, ⏱ Start the countdown, ▦ Done ▶ board (before the answer, asking first too) and ↩ Put back (keep tile); a wheel's 🎡 Spin! and ✎ Edit wheel; a Daily Double's who found it; the Final's ✔ Right / ✘ Wrong; a tie's ways to settle it; a board game's roll, move and ◀ Previous turn. Each item shows its key, ↶ Undo and ⏸ Cover the screen end every one, and it works with the controls hidden (H). An item that can't be used now is greyed, not left out. In one window it shows only what the panel shows, and ↶ Undo doesn't name its step. It offered only ⏸ Cover the screen before. The ? list of keys says where each of these menus opens. (60599db, 0fa9754, 2ac4997, 121aab1, 0d2d522, 819d5f5, 7c3731e)
- Board games on the game screen by keyboard: the board is one Tab stop, the arrows go to the nearest space that way, Enter opens its card and Shift+F10 its menu (📍 Put them here, ▶ Run its landing actions…), so these aren't mouse-only any more. A click on the board lets the space go, so D, a click, then Enter still moves the token. The RPG stage is a Tab stop too: Shift+F10 there opens the selected player's or object's menu, or the round's own. (30818dc)
- Enter closes the windows that are only for reading, as their Done does: ℹ About, ⌨ Keyboard shortcuts, 🔊 Sound help and ⚖ Rules during the game. It works on the window or its words; in a box, on a link or on a button inside, Enter does what it did. (88a5d8f)
- ✍ Multiple-choice clues: once the answers are locked, Enter with nobody selected does ✔ Judge all, by the choice marked right (its button shows ⏎ then), and one Ctrl+Z takes it back. It said “Select a player first”. With players selected, Enter still awards them. (3dfdd0b)
- RPG rounds on the game screen: **drag a box** on an empty part of the stage to select the players, and the things they can pick up or use, inside it, then drag any one of them to move them all (one undo step). `Shift`, `Ctrl` or `⌘` adds to what's selected (a box on a touch screen adds too), and `Esc` while drawing puts the selection back. Doors, zones, shops, hazards, scenery and 🔒 locked things stay out of a box (`Shift`+click still adds one). `Alt`+drag draws a box even from a player or an object, and the stage's menu has **▭ Select in a box** (for Linux desktops where `Alt`+drag moves the window) and **Select everything here**. One line near the top of the RPG box says what's selected, with one **Clear selection** for players and objects, and **↩ Select them again** brings back a selection cleared or replaced in the last 5 seconds. With the audience window open the host's stage draws the box in yellow and rings what it catches as it goes; in one window a thin dashed box and dashed outlines show while you hold the button and for a moment after, and pressing one of a selected group outlines it all before it moves. Dragging a big object on its own says, the first time in a game, how to lock it or box over it. Players sent to another screen go without the objects selected, and the toast says what stays (“Ann & Bob → Meadow · Sword stays on Start”). (6572219, 84cba08, bf14732)
- The editor's Game list starts with **👥 Players & rules ▶** (with how many players there are). The players, ⚖ Game rules and phone buzzers are set on the ▶ Play screen before the show, and this opens that screen at 👥 Players; nothing starts until you press Start game ▶. With no rounds yet it says to add one first. (37c1bad)
- ▶ Play: a player's row has one full menu, in the editors' one order: 🎨 Color… · 🖼 Picture… · ± Start score… · ✎ Rename (F2) · ▲ Move up (Alt+↑) · ▼ Move down (Alt+↓) · 🗑 Delete player. A right-click on the row opens it, or Shift+F10 (the menu key) with the keys in the row, its name box too, and so does a right-click on the player's row in 📱 Phone buzzers. F2 in a row renames it (the keys go to the name, ready to type over). The menu had only Rename, Move and Delete, and the 📱 rows had none. On the game screen, a player's row in the 📱 phones list opens their player menu, as their score chip does. (8369dea, bed8975)
- ▶ Play: while the buzzer room is up, each 👥 row says how its phone is, in words, where the name's colored chip was: 📱 in, 📱 waiting, 📵 lost 0:12, ⛔ kicked 1:40 (how long ago; that phone can come back after 2 minutes), 🔒 locked out. Point at it for what it means. (8369dea)
- ▶ Play: with 📺 Separate audience window picked, a line under the two cards says whether the window is open: “📺 Audience window: not open yet (Start opens it)” with **📺 Open it now**, or “📺 Audience window open ✓” with **Bring it forward** and **Close it** apart at the far end, which asks first as the game screen's 📺 does (your stream capture goes black); the reminder to click the window once for sound is right under it. Clicking the 📺 card again brings an open window forward. A (open or bring forward) and Shift+A (the scores window) work before the game as in it; they did nothing there. (b787cbc)
- Menus can show what an item does as a muted line under it. In the editor's **＋ Add round**, each template and ✨ The sample game say what you get there (“Nine rooms, a treasure chest and a spider”), where it was a tooltip you had to hover for. (ba96358)
- **❔ Help** in the editor's header, between 🔍 Find and ⋯ (its word shows on a wide window, its sign on a narrow one): ⌨ Keyboard shortcuts (?), 🎮 Keys during the game (the keys window open on the host's keys), 💡 Show all tips again (the ones on the page open at once), 📖 How to host (guide) ↗ and ℹ About. ⋯ keeps them too, in their places. The first screen says where to start: “New here? ✨ Try the sample, then ▶ Play it as a host. ❔ Help (top right, or ?) has the keys and the guide.” (2cd11d4)
- The editor's first screen: each kind of round's card offers at most two templates to start from, inside it (“Start from: Mini quest · 3 × 3 dungeon”; ＋ Add round still has them all), and the arrow keys move between the cards. A line under them is for a game someone sent you, “Have a game file? 📂 Open a game… or drop it here.”, with your three newest Recent games as buttons on it (“Quiz Night · 3 rounds · 2:05 PM”) that reopen them. (2bc5707)
- The board editor: **Alt+← / →** on a tile or a category's name moves the category, and **Alt+↑ / ↓** on a tile moves its row, the keys going with it (only the menus and dragging did it); the menus show these keys. A tile's right-click menu has a **Make it a…** group, the kind it is now ticked: Standard · ⭐ Daily Double · 🤝 Partner clue · 🎡 Wheel tile… · 🎲 Dice tile…, then ✍ Everyone answers and ⬚ Empty tile, each on or off. A wheel or dice tile opens the clue with the keys in its Which wheel / Which dice box. It had only ⭐ Make it a Daily Double, 🤝 Make it a partner clue and ⬚ Leave this tile empty. (b6d0dcc, 6815b57)
- A round's page has its menu too: **⋯** at the end of its top bar, or a right-click on the bar, opens the same menu as a right-click on its tab, in one order with the tab's keys: ▶ Test this round · ✎ Rename (F2) · ⧉ Duplicate (Ctrl+D) · 📋 Copy round (Ctrl+C) · 📋 Paste round after it (Ctrl+V) · ▲ Move up (Alt+↑) · ▼ Move down (Alt+↓) · 🗑 Delete round (Delete). **Ctrl+C** and **Ctrl+V** on a round's tab copy the round and paste a copied one after it (they did nothing); text selected on the page still copies as text. (1451d29, 6815b57)
- 🕘 History in the editor: a right-click on a step (or Shift+F10 on it) goes back to just after it or redoes up to it, Go there ›, or 📋 Copy step name, and a right-click on the header's ↶ Undo or ↷ Redo opens 🕘 History, as on the game screen (they gave nothing). During the game, a right-click on a row of the 📜 Log's 🕘 History opens its menu, headed by the row's own words: ↶ Back to here (or ↷ Redo to here), ↶ Reopen tile, and for a score ↶ Undo just this score (or ↷ Restore), which takes back only that one. (2f16b93, 6815b57)
- The slide editor: a double-click on any item, or **Enter** with it selected, opens its editor: a text box's text, a picture's ✎ Edit image, a video's or sound's ✎ Edit video / sound (or **✎ Edit the part it plays**, its Plays from box, when its file can't be edited here), a link's Link box, a shape's Fill (a line's Color). It did something only for text and pictures, and Enter only for text. The item's right-click menu has its ✎ Edit with “Double-click / Enter” for every kind, and **F2** on anything but a text box renames it in the Layers list (on a text box it still edits the text). After you add a picture, video, sound or link (from its button, a drop or a paste), the keys are on the slide, as after a shape, so Delete, the arrows and Enter work on it at once (they stayed on the toolbar's button). (6e98d7e, 6815b57, aa4c26a)
- 🤝 Partner clues: a card's 📋 Copy words (or 📋 Copy picture) shows a ✓ once you've pressed it, at the 🤝 box's foot (in its row once the clock runs) and in the check, for who gets the card then (given to someone else since, it's to copy again). Once each card to copy by hand is copied, the box's first line reads “Next: ⏱ Start the clock (the cards are copied)”. (d9adcc6, 2c3018c)
- On the game screen, **a click on the stage** does more of the show, and says what to do where it can't, in the status line at the top of the host panel (not a message at its foot). On PARTNER UP! (its “?” too) it's Show question ▶, asking first for who picked it and the partner. On a Daily Double's splash it's its Show question ▶ for the wager typed; with who found it or the wager missing it says so, and the names or the Wager box flash. On the Final's wagers it never shows the question: it says who it waits on (“Waiting on Bob's phone & Cat…”) or “All wagers in: Show question ▶ (N)”. On the spotlit player's card it's Show answer ▶, Show wager ▶, then Next player ▶; with their verdict due it asks for it (a click never judges), and once everyone is judged, finishing takes a second click. On the tiebreaker clue's answer it's 🏁 Back to results, asking first who won (a click there did nothing). While a 🤝 partner clue's cards are handed out with none to send to a phone, a click starts the clock (the status line says “Clock started” with **↶ Undo** for a few seconds); with a card to copy by hand not 📋 copied yet it says “Copy the card to Bob first (📋 in the 🤝 box), then click again to start the clock”. With the controls hidden, a click that can't go on opens the moment's menu where you clicked, those words at its top. A double-click is one click, never the “click again”. (fac5e9e, 4b99365, 7c3731e)
- A right-click on a ware in the shop on the stage (RPG and board-game rounds): **🛒 Buy for** each player (the shop's buyer changes to them; greyed when it's sold out), then **📦 Change the stock…**, asked in the shop's box. It gave the stage's own menu. (79e1e1d)

### Changed

- **Deleting looks and sits the same everywhere**: 🗑 Delete is the last button of its row, a little apart, in red, and its tooltip says Undo brings it back. A round's 🗑 Delete comes after ⋯ in its page's header; 🤫 Cards' and Wheels, Dice & Deals' sit apart from ⧉ Duplicate; 🕘 History's 🗑 Clear history… is at the far end, apart from ↶ ↷; an RPG object's 🗑 Remove, Take the choices off and a player's 🗑 in 👥 Players during the game (it was −) are red too. 🚪 Exit's **Discard & leave** is red and set apart from Keep & leave, and the kept game's Discard on the editor's line is red too. With several things selected (board-game spaces, RPG screens, 🖼 Media files) the bar reads ⧉ Duplicate · 📋 Copy · **Clear selection** · 🗑 Delete 3 spaces (🖼 Media's 🗑 Delete selected (3) is **🗑 Delete 3 files**; one RPG screen's 🗑 Delete is **🗑 Delete screen**), and menus say Clear selection (it was Deselect). (ab07118, 1b58c06, 7c3731e)
- The **📱 Phone buzzers** list (on ▶ Play and the game screen's 📱) says what the 👥 rows say, one word per state: **📱 in**, **📵 lost 0:12**, 📱 waiting, ⛔ kicked 1:40, 🔒 locked out, 📱 out of reach (it said ✔ joined, 📵 offline 0:12, … phone away). Taking phones off a team is **⛔ Kick all** and each person's **⛔**, in red (they were ✕ All and ✕). (a0583e2)
- **One meaning per sign**: ✕ only closes (the award row's Clear selection aside, which shrinks to ✕ where the row is narrow, as before), ⌫ empties a slot (a tile's, a category's, the theme's background and banner pictures and an outcome's media read **⌫ Clear**, the file staying in 🖼 Media; they were ✕ or −), 🗑 removes a thing (a wheel from a button, a 🎭 part from a deal, a picture off a quick card, a phone copy, an item off an RPG player, a wheel spun along with another in the 🎡 box, a slice in ✎ Edit wheel during the game: they were ✕ or −), − is only for numbers, and ✖ is gone (taking a card back is ↩, and the phones-full notes say “↩ Take one back first”). (ab07118, 2f87f2a, bf14732, 3c33fd9, 7c3731e)
- While a box is open on the game screen (a 🤝 partner clue's, a Daily Double's wager, a tile's own 🎡 / 🎲, the Final's), **the tools row steps back**: 🎲 Dice, 🎡 Wheel, 🤫 Send a card…, 🎭 Deal… and the rest lose their fill (the same words, edges and places, and every tool still works), so the box is what the eye finds. (f09c3c2)
- **"Selected" looks different from "press me"**: the round, slide or tab on screen and a tool or toggle that's on (✏ Pen, **B**old, ⬤ Spaces, 📱 On their phone, 📊 Scoreboard, 📺 Audience…) have one look everywhere, a light blue tint with a blue edge and the usual text. Solid blue is only the one button to press: ▶ Play in the editor, the blue button on the game screen, a window's main answer (the current round's tab and the clue editor's Question tab were solid blue too, and looked like them). A player's colored chip, the color picker's Hex | RGB and the green ✔ / red ✘ keep their own, and the tiebreaker's 🏆 winner shows pressed in this look. In the host panel solid blue is the blue button, the answer to a question it asks you (Go to Double Jeopardy! ▶) and a pop-up you opened: a media link's ▶ Open on YouTube ↗ is plain (it was blue). (fbeb269, f09c3c2, 7c3731e)
- Words on the game screen, one name for each button (the ? list of keys finds them by their old names too): Spin! → **🎡 Spin!**, Spin again → **↻ Spin again**, Roll! → **🎲 Roll!**, Roll again → **↻ Roll again**, 📊 Scores → **📊 Scoreboard** (pressed while it's on screen), ▭ → **▭ Scores window**, ↩ Cancel (keep tile) → **↩ Put back (keep tile)**, ◀ Prev round → **◀ Previous round**, 📤 Distribute → **📤 Hand out the cards**, change ▾ → **Someone else picked it ▾**, change partner ▾ → **Another partner ▾**, ↺ Undo edits → **↺ Reset slices**, ✎ Change it (🎭 Deal) → **✎ Edit deal**, “This was for” → **“Who was it for? (optional, kept in 📜 Log)”**, a used tile's ↶ Put it back on the board → **↶ Reopen this tile** (as ↶ Reopen a tile… and the history's ↶ Reopen tile), the ± Adjust score row's Done → **✕ Close**, the Final's Reveal answer ▶ → **👁 Reveal answer**, as on a clue, a 🤫 card's ✖ Take back → **↩ Take back**, and the card window's ✖ Close the card window → **✕ Close the card window**. The 📜 Log's Undo and Restore show ↶ and ↷, and a ✍ clue's answer rows' ✔ / ✘ look and read like the score chips' quick ✔ / ✘ (“Right: Ann +$200”, “Wrong: Ann −$200”). (819d5f5, d971948, b770b2d, ab07118)
- The editor's right-click and ⋯ menus go in **one order**: what a click on the thing does (✎ Edit, Enter), what it can do or be made (Make it a…), ✎ Rename · ⧉ Duplicate · 📋 Copy · 📋 Paste, ▲ ▼ / ◀ ▶ and ＋ Insert, its own extras, its row's or column's own group, then ⌫ Clear and 🗑 Delete in red, last. Each item shows its key, the Mac way on a Mac (⌘ for Ctrl, ⌥ for Alt, ⇧ for Shift). On the board, a tile's menu has its row's own group, headed “Row 2 · $400” (▲ Move up, ▼ Move down, ＋ Insert above, ＋ Insert below, 🗑 Delete row 2), and ⌫ Clear clue last; a category's starts with 🖼 Image…. A right-click in a category's name or a row value opens its menu unless you're typing in it (then it's the browser's Cut, Copy and Paste); Shift+F10 there always opens it. A row a shop sells: **🗑 Remove from shop** (it read − Remove from shop). One of My themes in 🎨 Theme: **✎ Rename** and **🗑 Delete theme…** (they read ✏ Rename… and 🗑 Delete…). A board game's space: **🏁 Make it the start**, as in the RPG map (it read 🏁 Make it Start), and its menu has 📋 Paste. An RPG map's screen: its menu gains ✎ Rename (F2), 📋 Paste and ◀ ▶ ▲ ▼ moves (Alt+arrows), and its column and row each have their own headed group (“Column B”: ＋ Insert left, ＋ Insert right, 🗑 Delete column B), its own 🗑 Delete screen last; a map's tab and a look move with ◀ Move left / ▶ Move right (they read Move earlier / later), and a look's delete reads 🗑 Delete look. In an RPG round on the game screen a party's menu says ✎ Rename (it read ✎ Rename…). (f8247e3, 23fd557, 82996ae, c5c380a, 1e4fbe6, 1ff2f9c, f6064eb, 3d95498, 7c3731e)
- The editor's lists have **one row pattern**: ⋮⋮ to drag the row (or Alt+↑/↓), its fields, then **⋯** (the row's menu, the same as a right-click on it or Shift+F10 in it: ⧉ Duplicate, ▲ Move up, ▼ Move down…) and, apart at the row's end, a red 🗑 (Undo brings it back). ⧉ and the ▲ ▼ buttons moved into ⋯; their keys stay. In 📊 Stats & Items: stats, items, shops and what a shop sells (its 🗑 was ✕); a stat's dropdowns say what they are: **Kind**, **Shown as** and **Who sees it**. A list of buttons (an object's, an item's, a space's, a slice's) and a board game's off-board zones too. A 🎭 deal's parts get the lists' keys: drag ⋮⋮ or Alt+↑/↓, Ctrl+D, Enter in a part's name for the next part, Backspace in an empty one, and a menu; their dropdowns say **How many get it** and **Their card also shows** (nothing from the wheel, the slice they all share, or a slice each). A die says **How many** and **Sides** with what it rolls (“1d6”), and a die and a range of totals have their menu (⧉ Duplicate, 🗑 Delete). A ✍ clue's multiple choices: ✔ Right stays on the row, ▲ ▼ go into its menu (✔ Mark right, ▲ ▼, 🗑 Delete choice; drag ⋮⋮ or Alt+↑/↓), and its delete is 🗑 (it was ✕). 🔊 Sounds: a sound's row has a menu (▶ Test, 📁 Choose file…, ↺ Built-in; ⌫ Clear file for a sound with no built-in one), its buttons say **↺ Built-in** and **⌫ Clear file** (they were ↺ and −), and a click on its name ticks its box. The ❓ Tiebreaker's entry in the round list has a menu (❓ Open it and, red at its end, 🗑 Turn it off; ＋ Add tiebreaker while it's off, as a click on it does), and so does each Checklist line (◀ Fix it, and 🗜 or 🔄 when the line offers it). An RPG round's world ⋯ adds **✎ Rename world** and **⧉ Duplicate world** (this round plays the copy) to 🗑 Delete world, and a screen's other looks get the lists' keys too (Alt+←/→ in a look's name moves it, Ctrl+D, Shift+F10), with ⋯ and 🗑. ▶ Play's players keep their ▲ ▼ in sight, with 🗑 a little apart. (527e05b, 84a0cbe, 9f42c75, 3be9cf0, e50a23a, dc7c7c6, 7396c3e, 13fe513, b2d9cb4, 3d95498, 3087ebe)
- 🎡 Wheels: a slice's words get the room, so a laptop shows them whole (“Do 10 push-ups”): its row is ⋮⋮ · color · label · ×weight · % · ⋯ · 🗑. **↻ Spin again**, ⧉ Duplicate and ▲ ▼ moved into its ⋯ (the same menu as a right-click, or Shift+F10 in its label; ↻ Spin again ticked when it's on), and Ctrl+D and Alt+↑/↓ still work. A slice that spins again says **↻ again** after its label (a click turns it off), and its ▸ More has the tick **Spin again when it lands here**. (bfcbb63, 3d95498)
- The game screen's **blue button** is only ever the show's next step now, **Next or Reveal**, in words that say what goes on stream next: the round's intro, Next slide ▶, 👁 Reveal answer, ▦ Done ▶ board, Show question ▶, Next player ▶, Next turn ▶, Next round ▶, and a bare **Next ▶** to put away what's over the stage. It never spins, rolls, sends cards, starts the clock, opens the buzzers, gives points or judges: each of those has one place, in its own box, beside the choices it's an alternative to, and the one due now wears a ring. No button shows twice any more (a 🤝 partner clue's 🎡 Spin for a partner, ▶ Show question and 📤 Send and start were in its box and on the main button). **＋ Award** is green, never blue (it was the blue button while a player was answering), and **🔔 Open the buzzers** (U) and a buzzer tie's **🎲 Roll for it** (now with its own key, O) are in the buzzers' row instead of on the main button. N is always the blue button, and Enter means Next only where it did (a round's intro, a slides round, PARTNER UP!, a Daily Double's and the Final's wager boxes); W, D, U, O and Enter elsewhere do the boxes' jobs, as before, and never ask. A host who used N for a box's job (spin a wheel tile, send a partner clue's cards, open the buzzers) now meets the check first, with that job's button and key in it. ▦ Done ▶ board with a player picked and no points, or answers not judged, asks in the check instead of the “N again closes without points” note. A played-out board's Next round ▶ goes on only from a click, as before. (30b4fee, 7c3731e)
- The game screen's fixed bar is grouped by what its buttons are for: **↶ Undo ↷ Redo · 📜 Log 👥 Players ⚖ Rules · ⏸ Cover 🙈 Hide · 🔊 Sound 📺 Audience ▭ Scores window · ❔ Help 🚪 Exit**. 🔊 Sound moved from beside ↷ Redo to beside 📺 Audience, with what goes to the stream. **▭ Scores window** is ▭ alone on a window up to 1340 px wide and shows ● while it's open, as 📺 Audience does; its tooltip says what it is, “A window with only the scores, for OBS”. Beside the stage (RPG and board-game rounds) ↶ Undo and ↷ Redo keep their words (they were bare ↶ ↷ there). ↷ Redo's tooltip gives both its keys, Ctrl+Y or Ctrl+Shift+Z. (b99e25f, 7c3731e)
- On the game screen, **↩ Put back (keep tile)** is at the far left of the clue's row beside the blue button, the row's width away from ▦ Done ▶ board, instead of up in the status line (on a Daily Double's splash it leads the Wager row; on PARTNER UP! it has the row to itself). Same key (Shift+Esc), and it does the same: the tile goes back on the board unused. The row's other buttons keep their places as the clue goes on: ◀ Slide, 👁 Reveal answer while the blue button is still on a slide, and a quiet ▦ Done ▶ board at its right end, where 🙈 Hide answer comes once the answer is up; a place not in use stays empty, and the blue button keeps one width through the clue (Next slide ▶, 👁 Reveal answer, ▦ Done ▶ board), so nothing moves under the pointer. On a crowded row their words go (their signs stay) rather than the row wrapping, ↩ Put back's first on a clue with several question slides, so from 1240px wide a player picked leaves ▦ Done ▶ board where it was; the row stays in sight at the panel's foot as the rows above it scroll (a wheel or dice tile's score effect comes into view above it, its Skip and Confirm in sight, as it lands and after the check's Choose in the box). On a played-out board the round navigation keeps Next round ▶'s place empty (the blue button is Next round ▶), so ◀ Previous round keeps its; up to 1440 px wide it shows as ◀ alone (its name in its tooltip), so the tools and the round's buttons stay on one line beside 📊 Scoreboard. (2ac4997, 0533669, 819d5f5, 03a0349, b571566, 7d22c29, e002394, 7c3731e)
- 🤝 Partner clues: the blue button doesn't spin the wheel, send the cards or start the clock any more; it's only the show's next step. On PARTNER UP! it reads **Show question ▶** (N, or Enter), and **Next ▶** while the partner wheel is up (greyed while it turns): it puts the wheel away so the pair shows, as a click on the landed wheel or Esc does (the wheel's own box has no ✕ Close any more). Then it's 👁 Reveal answer and ▦ Done ▶ board, as on any clue. **🎡 Spin for a partner** (W) is only in the 🤝 box, in front of the players, and **📤 Send and start** (or ⏱ Start the clock, Enter) only at the box's foot; the one due now wears a ring. The foot's “the cards come next ▶ Show question” and the copies on the main button go, and so do the quiet 👁 Reveal answer and ▦ Done ▶ board over the main button in one window (two of each): the blue button is always in view, while the clue row's quiet ▦ Done ▶ board (closing it without the answer) and 🙈 Hide answer may scroll out of sight on a laptop, where Esc, R and the stage's menu do them. With the clock running, ✔ Got it and ✘ Missed are an equal pair at the box's foot, neither blue (its first line: “Did they get it? ✔ Got it (Enter) or ✘ Missed (Shift+Enter)”). Pressed with something left, the blue button (or a click on the stage) asks first, in the check: on PARTNER UP!, who picked it (their number), the partner (🎡 Spin for a partner, Enter or W, or the players by number: it closes, so the pair shows first), who describes, or with nobody to partner with Solo or ↩ Put back (Shift+Esc), each to be done first; at 👁 Reveal answer, the cards not handed out or the clock not started (📤 Send and start, Enter, or ⏱ Start the clock, Enter or T as outside, and 📋 Copy Card 1's words), the pair still playing (✔ Got it ▶ reveal, ✘ Missed) or a steal open, and N there never shows the answer (R does); at ▦ Done ▶ board, not judged. Keys: W spins, Enter on PARTNER UP! is Show question ▶, then Enter sends and starts the clock and is ✔ Got it, as before; N never spins, sends or judges. A stage click while cards wait for a phone or the pair are playing opens the check (what else a click does while the cards are handed out is in the line on clicks on the stage, under Added). The box's first line names the buttons (“Next: 🎡 Spin for a partner, or choose one”, “Pair set: Show question ▶ (the blue button, or N) puts the question up”, “Next: 📤 Send and start”), PARTNER UP!'s ↩ Put back (keep tile) shows its key, ⇧Esc (the stage's menu and the “Nobody to partner with” hint say Shift+Esc too), and the tooltips give each button's own key only (“W: the wheel spins over the other players”). With “Partner from the same team” ticked, only the describer row's ↻ Spin again shows (the partner row's greyed one is gone). (121aab1, 5d6bc80, 30b4fee, fac5e9e, 9b8d78b, 4e3789e)
- 🤝 Partner clues: T (or the status line's ⏱ Start) while the cards are handed out does what **⏱ Start the clock** does when no card is waiting for a phone: the clue goes live, and the first Enter after it only says “Clock is running: Enter again for ✔ Got it”, so T then Enter never judges by habit. It only started the countdown, the clue still waiting on ⏱ Start the clock. With phone cards still to send, T starts the clock only: the 🤝 box's foot reads **📤 Send the cards (clock running)**, the status line “Clock running: Enter sends the 2 cards”, and Enter sends them. ⏱ Start the clock says what it counts down from: “⏱ Start the clock (45 s)”. (364e76a, 121aab1)
- 🤝 Partner clues: under the 🤝 box, the Amount / ＋ Award / − Deduct row folds behind **± Other points…**, since ✔ Got it and ✘ Missed give the points (it was a second way that competed with them, and took a row the box needs on a laptop). It opens by itself once you pick a player with their number, so 1–9 then Enter awards them as before, or once points were given by hand on the clue, and stays open for it. A steal keeps its Amount row open. (a7c8daf)
- 🤝 Partner clues: on PARTNER UP!, where the one choice is the partner, the cards' details (who each card goes to, how they reach the players, their files and ⇡ Get it ready now) fold into one quiet line, “🤫 2 cards · 📋 you'll copy them”, that opens on a click, or Enter with the keys on it (this computer remembers it). It opens by itself, and stays open for the clue, when there's something to see before the question: a player a card goes to has no phone here (“📵 Cat has no phone here: you'll copy theirs”), an older buzzer server, or files that won't reach the phones. (8c374b4)
- 🎡 Wheels, 🎲 dice and pop-ups on the game screen: **🎡 Spin!** (or **🎲 Roll!**) is in the tool's box only, first, then **↻ Spin again** / **↻ Roll again** in its place, greyed while it turns, then ✎ Edit wheel and ＋ Spin another wheel too… and the result. It was only on the main button. The blue button never spins or rolls: it's the show's next step. On a wheel or dice tile it's **Show question ▶** (**▦ Done ▶ board** on a tile with no question), greyed while it turns; over a wheel or dice from the tools row, 📊 Scoreboard, a player's sheet or a roll-off it's **Next ▶**, which only puts it away (N too, in every round); on a question pop-up it's **👁 Reveal answer**, then **Next ▶**. The boxes have no Close any more (it was there twice, with the main button's): the blue button or Esc puts the tool away, and only a question pop-up keeps **✕ Close** until its answer is up, to put it away unseen. On a tile not spun yet, 🎡 Spin! wears a ring (and ↻ Spin again on a “Spin again” slice), and the blue button (or a click on the landed tool) asks first in the check: 🎡 Spin! (W, or Enter; a tile with no question can also close without it and stays on the board, and “Don't ask again this game” turns this off), or ↻ Spin again on a “Spin again” slice. A score effect not given asks too, before it's lost: **✔ Give Ann +$100 ▶ question** (Enter), or **Choose in the box** for a steal, a swap or nobody chosen; Esc still says so first, as before. A question pop-up's Next ▶ with a player picked and no points asks for ＋ Award Ann $200 and close it. A tool from the tools row never asks whether it spun. Enter on a tile not spun says “Spin the wheel first: W”. Who a score effect is for stays as you picked it when the controls are hidden and shown again. A click on the box's slot leaves Enter, W and Esc with the blue button, and the rest of a double-click on a box's button (a 🤝 partner clue's too) is dropped wherever it lands. A board game's own roll goes in the roll log as the turn player's, with no “Who was it for?” to tick (its turn box's 🎲 Roll rolls again). (b99d1d0, 30b4fee, 819d5f5)
- ⭐ Daily Double: **Show question ▶**, the blue button, is never greyed (N, or Enter in the Wager box). Pressed with who found it or the wager missing, below 0 or over the max, the keys stay in the Wager box, the players or the box flash, and the status line says what to do: “Type a wager (Ann can wager up to $1,000), or True Daily Double”, “Waiting on Ann's phone: type their wager here if it doesn't come”, “Over Ann's max ($1,000): type less, or tick Ignore the limit” (it was greyed). In one window on a laptop the box opens at its top, “Daily Double! Who found it?” leading the players' row, so the heading, the players and the Wager row are in view with the keys in the Wager box (it opened scrolled down, its heading cut off). Where the row is narrow the max's words are cut short (point at them for the whole). (4437dc5, b99d1d0, 30b4fee, 7c3731e)
- 🏆 The Final, the tiebreaker clue and the results screen: the blue button is only the show's next step. In the Final it's **Show question ▶** (N, or Enter in its last wager box), never greyed: with a wager missing, not a whole number or over the max, the keys go to the first box to fill, its row flashes, and the status line says whose: “Waiting on Bob's phone & Cat: type their wagers, or Sits out” (it was greyed, “Every wager in first”). Then **👁 Reveal answer**, Start player reveals ▶, and one by one Show answer ▶, Show wager ▶ and Next player ▶, then Finish game ▶ (N twice once everyone is judged, as before); Show wager ▶ for a player with no wager in puts the keys in their row's wager box. The verdicts are only in the players' rows, **✔ Right** (C) then **✘ Wrong** (X), always in that order (the blue button was “✔ Ann right”, and clicking only it marked everyone right); with multiple choice the verdict a pick points to gets a ring in its row, instead of swapping places. The spotlit player's own Show answer or Show wager is left empty while the blue button does it (the other rows keep theirs, to show a player out of turn), and finishing early (Finish now…, below) isn't offered while the blue button is Finish game ▶ itself. The check asks about the Final's own 🤫 card not sent at Show question ▶ (📤 Send it), typed answers still coming at 👁 Reveal answer (⏱ 10 more seconds, Shift+T), and, to be done first, the spotlit player's verdict at Next player ▶ or Finish game ▶: ✔ Right or ✘ Wrong there judges them and closes it, so the verdict, the wager and the new score land on stream before N goes on (N, C, N, as before). On the results screen a tie for first is settled in its tie box, which now holds **❓ Tiebreaker clue** too (it was the blue button), before 🎲 Tiebreaker roll-off (O) and 🤝 Declare co-winners: that screen has no blue button, and N says to settle the tie there, the box flashing. The tiebreaker clue's 🏁 Back to results, on the blue button or its row, asks in the check with nobody its winner, offering **🏆 Ann won ▶ results** for each tied player (the one picked with their number takes Enter), instead of the “N again goes back without one” note. (89c34cd, 30b4fee, b770b2d, c409e00, 7c3731e)
- 🏆 The Final's reveals: each player's row is in straight columns, so every button is in the same place on every row whatever the row holds (a typed answer or a 📱 mark pushed the buttons along, so Show wager sat at four places in one list): the player, their typed answer (cut short with …, whole in its tooltip), Show answer, the score and wager, Show wager, then ✔ Right and ✘ Wrong at the right end. A long team name is cut short there too. Finishing early is called **Finish now…** (it was a second “Finish game ▶”) and sits at the left of the box's foot, beside “2 still to judge”, away from the verdicts; it still asks first. The wager screen's first line says whose wager it waits on (“Waiting on Bob's phone & Cat”), or “✓ All 3 wagers in: Show question ▶ (N)”, where it was at the box's foot; in one window, its ⚠ line about viewers seeing the wagers is the status line's ⚠ Viewers see this chip, as for the other boxes. (c409e00)
- 🏆 The results screen: after the show, its buttons are all on the left, in one place whether or not there was a tie: ◀ Back to final reveals, 📋 Copy standings, **▶ Next game…**, then **🔁 Rematch** last and set apart (it still asks first). ▶ Next game… and 🔁 Rematch were at the far right, so with a tie settled ▶ Next game… slid into where the blue button had been. The status line says the tie to settle (“Tie for first: settle it in the tie box below”), or who won and that the show is over: “🏆 Bob wins · the show is over: 📋 Copy standings for chat, or 🚪 Exit” (it said “Click a score to fix it”, which it still says after). (2c36c19)
- 🏆 The tiebreaker clue asks **Who won? 🏆 Ann 🏆 Bob**, for the tied players only: one click settles the tie with no points, as selecting the winner and ＋ Award with Amount 0 did (that still works: their number, then Enter), and another 🏆 changes it. All the players could be picked before, and its Amount row was always open: it folds behind **± Also give points…** now, for points as on any clue. The status line says “Who won the tiebreaker? Click their 🏆, or press their number then Enter”, then “🏆 Bob won · 🏁 Back to results (N)”; Enter with nobody picked says the same instead of “Select a player first”, and the stage's menu has the 🏆 too. (6d0e2af, 95c0172)
- ♟ Board games on the game screen: the blue button is **Next turn ▶** (`N`), ◀ Previous turn (`Shift+N`) quiet beside it; it doesn't roll or move any more. The roll and the move are the turn box's, in one place: **🎲 Roll** (`D`) becomes **▶ Move Ann: 3** (`Enter`) once the dice land, greyed while they roll and ringed while it's what's next, with the Steps box and ◀ Back beside it (the second ▶ Move button is gone), under a first line that says what to do (“Ann's turn: 🎲 Roll (D), then ▶ Move (Enter, or click the dice once they land)”). A click on the landed dice (or movement wheel) now moves the token, with Enter's checks (it put them away; `Esc` still does). Pressed while the turn isn't played, Next turn ▶ (or `N`) asks first, and one check walks the turn: 🎲 Roll (`D` or `Enter`), “Rolling…”, ▶ Move (`Enter`) or a fork's ways, “Moving…”, then the landing's actions not run yet: **▶ Run Lucky's actions ▶ next turn** when they're all done at once, **▶ Start Lucky** when a roll, spin or question decides the rest, or **▶ Run Lucky's actions** when one puts something up or asks who. Each line ticks as it's done (“✓ Ann rolled 4”), ending on “✓ Ann's turn is played” with Next turn ▶. A question worth points that nobody got this turn asks too (＋ Award Ann $200 ▶ next turn). However the landing's actions are run (its row, its space's card, ▶ Run all, the stage's menu) it counts, and an Undo of them asks again. Nothing asks for a turn that ends without a move (in a zone, a wheel slice naming no number, nowhere to go); `D` and `Enter` never ask (so `D`, `Enter`, `N` is still three presses with nothing left), Shift+click on Next turn ▶ goes on without asking, and “Don't ask about rolling / landings again this game” turns those off. While ✎ Edit board is open there's no blue button: **✓ Done editing** (`Esc`) is in its panel. The main button was 🎲 Roll, then ▶ Move, then Next turn ▶, and `N` went to the next turn whatever was left (at a fork it only said to pick the way). (1a8bc32, bea3e2f, 30b4fee)
- Leaving a round with clues left says what leaving does, and its answers name it: “End the game now? 7 clues are left.” **Keep playing** / **End game ▶**, or “7 clues are left in Jeopardy!. Go to Double Jeopardy!?” **Keep playing** / **Go to Double Jeopardy! ▶** (an RPG or board-game round: “Leave Adventure for Board game?”). It asked “7 clues left · go on?” Cancel / Yes. The question stays while the pointer is on it, as it does while the keys are in it. (6f0f886, 30b4fee)
- ⌨ Keyboard shortcuts: one window for the editor's keys and the host's during the game, a switch at its top, **[ Editor | During the game ]**, and the filter in both (a key that's only in the other part is a click away: “5 in During the game ▸”). ? in the editor opens it on Editor; ? on the game screen, and the host panel's **❔ Help** at the end of its bar (a bare ⌨ before), on During the game, the round's keys first. In the filter ? types, and Esc empties it before it closes the window. Its foot has 📖 How to host ↗ and 💡 Show all tips again, which opens the editor's 💡 Tips again and brings back the game screen's first-time notes (🙈 Hide's, the Final's how-to). During the game it has the blue button's keys and the check's in a group of their own, right after Everywhere (N, Shift+N, Shift+click, where Enter is Next and what it does elsewhere, and in the check Enter, Shift+Enter, N, R, Esc and the fixes' own keys), and lists what the check was told not to ask about this game, each with **Ask again**. The editor's list only said to press ? while playing, and the game's had no filter. Up to 1040px wide ❔ Help is its sign only, so the bar stays on one line. (012f3bd, b32165b)
- RPG rounds on the game screen: a click on an empty part of the stage clears the selection (it did nothing), a press on a 🔒 locked object or on a picture as big as its screen draws a box instead of moving it (a click still opens its card). One `Esc` clears the players and the objects selected at once (it took two), and the award row's Clear selection gives way to the selection line's, for both. Locked and screen-sized objects stay put when the group they're in is dragged. (6572219, bf14732, 7c3731e)
- The editor's Game list always shows 📊 Stats & Items, muted and marked “(optional)” until an RPG or board game round uses it or it has anything in it (it only showed up then). 🔊 Sounds says in one line where the players and rules are, pointing to 👥 Players & rules ▶ (its own ▶ Play button goes: the list's button does that). (37c1bad)
- ▶ Play: while the buzzer room is up, the bar by Start game ▶ is the room's live line. Someone asking to join from their phone shows there with the 📱 card's ✔ Add and ✕ No (“📱 Dee wants to join”; two or more, “📱 2 want to join” with Show ↓ to the card's list), so you needn't scroll down to let them in; otherwise it says who's in and who it's waiting for (“📱 Room CPQL · 1 of 3 joined · waiting for Bob, Cat”), plain until everyone is in, then green (it was green even at 0 of 3). It stays one line high, so the bar doesn't jump. The 5-second toast about it goes before the game (the line says it), and the turn-away button on a join request reads ✕ No, on the card and in the game's 📱 list too. (fb105a0)
- The editor's header buttons are in groups with a gap between them: the game's title, ↶ Undo and ↷ Redo, then 📄 New, 📂 Open… and 💾 Save (↷ Redo touched 📄 New). (2cd11d4)
- The editor's ⋯ menu starts with **Save a copy as**: **⬇ Export as a web page… (play-only)**, “Plays without this app. Shows the answers: keep it to yourself.”, and **{ } Export JSON (text only, no pictures)**, “For editing by hand.”, each said on a line under it (they were tooltips). The play-only file has one name now, the **play-only web page**: in the export's message (“Exported a play-only web page (3.1 MB): Trivia-Night.html. Double-click it to play.”), 🕘 History, the desktop app's list of saves in Open… and the header while it's made (it was a “playable HTML file”, “Exported HTML” and an “exported game”). An untitled game's first export asks **⬇ Name your game**, with **Export** (it said 💾 and Save, as a Save does). (15332e7)
- The editor's ▶ Play isn't greyed any more while the game has no rounds: a click says “Add a round first” and puts the keys on ✨ Try a sample game (only its tooltip said so). (2bc5707)
- Updating the HTML file: once **⬇ Download 99.0.0** has opened the new file in a new tab, the editor's notice and ℹ About say what to do with it, “Downloading 99.0.0 in a new tab. Then save it over your old Brainrot file (same name, same folder) and open it. Your games come along.”, the notice with What's new and a ✕ at its end, “Done: put these steps away” (back to the notice). Nothing on the page changed before, and the steps were only in a tooltip. The desktop app is the same as before. (3ec24cb, 7c3731e)
- A board's 🤝 Partner clues box goes up with the partner clues made or pasted by hand, as ⭐ Daily Doubles does (it stayed at 0, “0 · 1 placed”), and its Plays and 🤫 Card choices show once any partner clue is on the board. Both boxes' hints read alike, “2 on the board · Start places 1 at random” or “· all placed” (they said “2 placed (Start places 1 at random)”), and both 🔀 Randomize tooltips say the same things in the same order. (daed8ee)
- 🎭 Deals in the editor: a part's **Edit card…** opens its card as the 🤫 Cards are laid out, its words, the slide editor and **📱 On their phone** beside it (on at first), with its notes on what reaches a phone, under the title “🎭 Wolf’s card (only its players see it)”. The phone shows its part (“You’re the Wolf”), and a part that draws from the deal's wheel shows a sample slice under its words (“+ a slice of Locations: Beach”). It was a plain slide editor, which didn't show what the Wolf sees. (d0a155a, 6815b57)
- ✎ Edit image: its side panel says what each part changes, **This caption** / **This sticker** for the one selected and **Whole picture** for the rest, and the picture's sliders are called **Straighten** and **Picture size** (there were two “Size” sliders). **✋ Move** is called **✋ Select** (`M`), “Select and move captions and stickers”. A right-click on a caption or sticker (or Shift+F10 with it selected) gives ✎ Edit text · ⧉ Duplicate · 🗑 Delete, and a double-click on a caption puts the cursor in its words. (57305fa, 6815b57)
- A slides round's last slide: a click on the stage says “Last slide: click again (or Next round ▶) to go on”, and the next click goes on (one click went straight to the next round, on stream). `N` and the blue button still go at once. (fac5e9e)
- ▶ Play: a game kept to resume says what it is, at the top of the screen: “⏸ Game in progress: Meme Night · Jeopardy! (round 2 of 5) · Ann $400, Bob $200 · saved 2:41 AM” (it only gave the time it was saved), and the bar by Start game ▶ says “⏸ A game in progress is kept”. When that game has points, a tile played, a roll or a step of play (an RPG's party moved, a stat or an item changed; a token moved by hand), **Start game ▶** (or `Ctrl+Enter`) asks first, in its bar, instead of throwing it away: “Start a new game? The game in progress (Jeopardy!, round 2 of 5) is discarded.” **Not yet** (it has the keys) · **▶ Resume it instead** · **Start new game** (red). A held or doubled `Ctrl+Enter` doesn't answer it (the keys stay on Not yet), nor does another click on Start game ▶ beside it (the question flashes, the keys on Not yet); a later `Ctrl+Enter` does. A game only started (nothing played, or only its players changed) is replaced without a question, as before. With phone buzzers on and no room too, it's one question, “Start without phones, and discard the game in progress?”, and on its own the room's question now reads “Phone buzzers are on, but the buzzer room isn't started”, with **📱 Start the room** the button to press (filled) and Start without phones plain. (24f0cfd, 02735cd, 5d07ef8)
- ▶ Play's **📱 Phone buzzers** card goes in the order you use it: **Phone buzzers on** (Buzzer mode) with **Teams** beside it; **▶ Start the room** right under them (it was below five options, at the foot of a laptop's screen), then the code, link and QR code; who's asking to join first, then each player's phone, **📱 Free seat (new phone)** first and **⛔ Kick** apart at the end in red (the two looked alike); the other four options folded under **▸ Buzzer options** (when the buzzers open, new players, colors on phones, the early-buzz wait), its line saying how they're set (“Buzzers open with the clue · new players: no · colors on phones · 1 s early wait”), remembered on this computer and opening by itself only when the buzzer server can't do one; and at the foot **🔒 Lock seats** and, apart, **⏹ Close the room…** (it was ✕ Close the room, touching 📋 Copy link), which now asks whenever any phone is in the room, one still on the join screen too. With phone buzzers off, the card says what the game uses phones for: “This game uses phones for 🤝 partner cards (3 clues) and ✍ multiple choice. Without phone buzzers you copy the cards to the players yourself, and they say the letter.” The bar over the editor says **⏹ Close the room…** too, and in the game's 📱 list a seat reads 📱 Free seat and ⛔ Kick, asking to join first. (2b7e859, 3e6229e, 7c3731e)
- ▶ Play: one **✅ Before you start** card, in the players' column, instead of the “Going live?” checklist and the folded ⚠ list in the other column. It has two groups: **On stream** (in one window it leads with “Viewers see this page now”; then the audience window, the room and who's in, and the sound, with **🔊 Test the sound…**, the sound window's one name now, where it was “🔊 Sound for Discord / OBS…” in 📺 On stream and “Test the sound” in the checklist), whose ✕ folds only these tips (**Show them** brings them back, where 🖥 Display had “✅ Show the Going live? checklist”), and **The game**, the warnings, never folded, each with its own **Fix ›** to that place in the editor (◀ Fix in editor, which goes to the first, stays), and 🎲 Place now and 🗜 Make smaller where they apply. In one window, where this page is on stream, those lines never say which tile has a 🤫 card or is a partner clue (“A tile in Jeopardy!: card 1 is empty”), nor name a secret board-game space or a secret RPG object (“a secret space”, “a hidden object”); its Fix › still goes to the very place. The bar by Start game keeps one pointer, “⚠ 2 to check” (or “ℹ 1 note”), which brings them into sight; its “⭐ 1 Daily Double not placed yet” and “🤝 1 partner clue…” notes are lines in the card now. (c76c9d2, a63f4cb)
- ▶ Play's rare parts fold away, one click from sight: **📺 On stream** (the Starting soon and cover cards, the captions, the join code, Reduce motion) is one line that says what's set, “📺 On stream · “Starting soon” card · cover card · captions on”, and opens by itself while its countdown runs; the 👥 list's **Start score** column (which a new host took for the live score) is behind **± Start scores** by ＋ Add player, and shows by itself whenever a start score isn't 0 (a player's ± Start score… opens it too). This computer remembers whether each was left open. (eda8bb4)
- On the game screen, **a player's menu starts with this moment's verbs for them**: in a clue **✔ Right +$400** / **✘ Wrong −$400** (with Enter and Shift+Enter shown for the one selected; a 🤝 partner clue's ✔ Got it / ✘ Missed with their share, a steal's ✔ Stole it), on PARTNER UP! ★ Ann picked it / 🤝 Make Ann the partner, on a Daily Double ⭐ Ann found it, from inside 🤫 Send a card… 📤 Send to Ann only / ＋ Add Ann, at the Final's wagers Plays / Sits out this Final and ✎ Set wager…, in its reveals 🔦 Spotlight, Show answer, Show wager, ✔ Right, ✘ Wrong. One that doesn't fit them is greyed, saying why, so the rest stays in place for everyone: then a line and Select, ★ Make the picker, ✎ Set the score… (they were first), the round's extras with 🗂 Open their card last, while the buzzer room is up 📱 Free seat (new phone) and ↩ Let back, and, red and last, **⛔ Kick from phone (2 min)…** and **🗑 Remove player…** (Remove team… with phone buzzer teams; greyed for the last one left, as 👥 Players' 🗑 is), both asking first. (ccc4d9b, da3f023)
- 🎭 Deal… on the game screen: once a deal is dealt, its button in the tools row says how it stands, its name and “· not sent”, “· sent”, “· cards back”, or “· on screen” while Who was who is up (it read 🎭 Deal… whatever had happened), orange when a phone missed its card (the name is cut short, whole in the tooltip, and on a narrow window the words go as the cards out's do). Inside, once it's sent, its buttons are grouped by purpose: **On phones** ↻ Send again · **↩ Take the cards back** (it was ✖ Take back), **On stream** **🎭 Show who was who** / 🙈 Hide who was who (it sat among the phone buttons), and set apart, **This deal** 🎭 Deal a new one · **🗑 End this deal** (it was ✖ Put it away; it still asks first while the cards are out). When the phones are full, the message names ↩ Take the cards back too. (d15857a)
- The wheel edit during the game and an RPG shop ask the way the rest of the host panel does: **Cancel** first, the answer last. The wheel edit's Overwrite is **💾 Replace “Bonus wheel”…**, one verb with its question (“Replace the slices of “Bonus wheel” with these 2?”), answered **Replace** in red with the keys on Cancel, so Enter there never replaces it; 💾 Save as new wheel… asks Cancel · 💾 Save. A shop short of money asks Cancel · Give it free · Other price… · **Sell anyway** (Sell anyway was first, where Cancel usually is), its other price Cancel · Sell and its stock Cancel · Set. In a box Enter still answers and Esc cancels. (e8ada7a)
- ♟ Board games: the host panel's box starts with the turn. The turn box (🎲 Roll then ▶ Move, the Steps box, ◀ Back and **📍 Send … to…**) is first, the round's own dice (or movement wheel) under it once rolled (they were on top of the panel), then the spaces' buttons in a framed **landing box** right under it. Beside the stage that part sits at the column's foot, by Next turn ▶, in sight as the rest scrolls. The turn order, which was the first row, is one line under it, “Turn order: Ann → **Bob** → Cat ✎ Change”: ✎ Change opens its chips (drag, Alt+←/→, a click for their turn) and 🔀 Shuffle, and this computer remembers it open. ✎ Edit board (`E`), 🗂 Spaces…, 📺 The board and 🛒 Shop… are on the line after it. (ffb7ec0)
- 🤫 A card a button offers (a board space's, an RPG object's, a wheel slice's or a die face's 🤫 Send a card) shows under what offered it, its landing box, its card or the tool's box, where the button was pressed (it was at the top of the panel, far from it). Once that's gone it moves to the top, without taking the keys again. (cff7b5e)
- RPG rounds: the host panel's RPG box puts the movement pad and the minimap first at every height, right under the parties and the selection line (on a taller window the improvising tools were above them), with the box of a tool on the stage (a shop, a wheel or dice, a question) beside them over the object's card (it was at the top of the panel). The improvising tools (✎ Edit screen, ＋ Screen…, the looks, ＋ Text, ✏ Draw, 💾 Keep in game) are under **▸ ✎ Improvise** after them, open until you fold it, and this computer remembers; its questions and a dropped picture work folded too. An object's card's and the full map's buttons are plain, not blue: the RPG box has no blue button. (c0364ae)
- RPG rounds: an object's right-click menu (on the stage, or in Objects here) starts with its card's buttons, in the card's words and order: ✋ Ann picks up 🪙5, 🚪 Go through, 💬 Talk, 🛒 Shop, its actions and ▶ Run all, then 🗂 Open its card, ✎ Edit, 🙈 Hide from viewers and 🗑 Remove last (`Delete` while its card is open). It had only Open its card, Hide and Remove. One that asks something first (who it's for, a locked door) opens the card. (79e1e1d, 174c863, a6269db, 7c3731e)
- The slide editor's right-click menu goes in the editors' one order, headed by the item's name: ✎ Edit… (Double-click / Enter) · 🔁 Use another picture… (video…, sound…: only this item) · ✎ Rename (F2) · ⧉ Duplicate · ✂ Cut · 📋 Copy · 📋 Paste · the four restacks · Align ▸ · 🔒 Lock · 👁 Hide while editing · 🗑 Delete, with each key (an RPG object adds 🤫 Secret and ＋ Add button…). A right-click beside the words of a full-slide question (where a left click starts a selection box) gives the slide's own menu instead of the text box's, the text box to pick in its “Select an item here”: ＋ Text here · 📋 Paste here · 📋 Copy slide · 📋 Paste over this slide · 🎨 Background… · Select all, led by the question's ✎ Edit text and Align ▸ while it's the slide's only item. 🎨 Background… opens the toolbar's Background box where you clicked (🖼 Background… opened a picture picker). A Layers row has the item's menu too (a right-click, or Shift+F10 on it), and 🖼 Board images' menu is in the same order (with F2 to rename an image in its Layers list). (8c61197, e606db1)
- The slide editor's side panel starts with **the selected item's bar**, pinned at its top as it scrolls: the item's name and **⋯** (its menu), then its edit (✎ Edit text, ✎ Edit image…, ✎ Edit video… / sound…, or Test link ↗ for a link: they were in the panel), **⧉ Duplicate**, **🔒 Lock** and, apart at the right, **🗑 Delete**. 🔒 Lock, ⧉ Duplicate and 🗑 Delete were the panel's last row, out of sight under the item's settings; with several selected the bar says “3 items selected” with the same buttons, and it keeps one height whatever is selected, so the Layers list under it never moves between a double-click's two clicks. On the slide, a small **⋯** just outside the selection's top-right corner opens the same menu as a right-click (beside a corner logo's left edge, never over the item; it's never in a preview). 🖼 Board images has the same bar. (dce5067, 6c123b3, 767f23a)
- **Slide tabs** (a clue's, a Final's, the tiebreaker's, a slides round's): right after the tabs is one group for the open slide, always there (greyed where it can't act): ＋ Add slide · ⧉ Duplicate slide · 📋 Copy slide · **📋 Paste slide** · ◀ ▶ · then 🗑 Delete slide apart at the right. 📋 Paste slide puts the copied slide in as a **new slide after this one** (before the answer from the Answer's tab); its ▾ pastes over this one, one undo step. 📋 Copy slide and 📋 Paste slide were on the slide's toolbar and Paste only overwrote; ◀ Earlier · Later ▶ · ⧉ Duplicate · 🗑 Delete slide showed only with two slides or more. On a 🤫 card's tab the group is the card's: ⧉ Duplicate card, ◀ ▶ to move it among the cards, and **🗑 Delete card** (it was on the card's bar). A right-click on a tab (or Shift+F10 on it) opens it with its menu: ⧉ Duplicate slide · 📋 Copy slide · 📋 Paste as a new slide after it · 📋 Paste over it · ◀ Move earlier · ▶ Move later · 🗑 Delete slide (the Answer's: 📋 Copy slide, its pastes, ＋ Add a question slide before it; a card's: ⧉ Same as the answer, 📱 On their phone, ✎ Rename, ⧉ Duplicate card, 📋 Copy slide, ◀ ▶, 🗑 Delete card). **Ctrl+C / Ctrl+V** on a focused tab copy the slide and paste it as a new one (items copied since still paste onto the slide, and the tab's menu then shows no Ctrl+V), and Ctrl+D and Alt+←/→ work on a card's tab too. A tab's tooltip starts with its slide's first words (“S3 · House rules”). The row stays on one line on a laptop: the tabs scroll first. (f8438da, 7a70f2a)
- The slide editor's **Shape ▾** is in sections: Shapes (▭ ◯ ― ➝), then Draw (**✏ Freehand line…**, was ✏ Draw a line, and 🖌 Drawpad…), with ⬚ Hotspot only on an RPG screen, where it does something (one already on another slide keeps showing). A freehand line is called “Freehand line” in Layers and the History (“Freehand shape” when closed), not “Drawing” as the Drawpad's picture is too. **Background ▾** shows the picture as a thumbnail, with Change… and **⌫ Clear picture**, which takes off only the picture (↺ Reset background, which took off the color too, is apart at the box's foot), or 🖼 Add a picture… (was 🖼 Picture…); its Color has ↺ Theme color, and the toolbar's swatch shows the picture. Each is one undo step. (7aadf0c)
- **✎ Edit image, 🖌 Drawpad and ✎ Edit video / sound work alike.** Along the top: ↶ Undo, ↷ Redo, **Reset** apart (the image editor's was “Reset all”; the Drawpad's Clear, now beside them, clears the drawing and Ctrl+Z brings it back), then Cancel, Apply (Insert drawing) and ✕. The video window's Cancel is only at its foot, by Save as a new file / Only this item and Apply (it had two). The Drawpad's ↶ ↷ have their words and moved up from its tools, `Ctrl+Enter` inserts the drawing, and its question is “Discard this drawing?” **Discard** / **Keep drawing** (it said Cancel). **✂ Crop** is a toggle in both the image and video windows: pressed, it reads **✓ Done cropping** (the image editor's separate Done cropping button goes), its shapes and Remove crop by it. In ✎ Edit image, `C`, `D`, `T` and `S` pick ✂ Crop (`C` again: done cropping), 🖌 Draw, 🅣 Text and 😂 Sticker, as `M` picks ✋ Select, each key in its tooltip (not while typing in a box). (a830dae)
- 🖼 Media: **each file's card keeps its buttons in the same places.** Its name row ends with ⋯ (its menu) and, apart at the right end, 🗑 (it was at the end of the buttons, wherever they wrapped); its foot is ✎ Edit… (a video or sound), **Replace everywhere…** (it was Replace…: every place it's used follows, on stream too) and the one fix that applies (🔄 Convert…, ↻ Make it a…, or 🗜 Make smaller…). **used 3× ▾** is a button now: it lists where the file is used (slides, the theme, 🔊 Sounds, tile and category pictures, wheels, RPG and board-game things), and a click on one goes there and flashes it (it said so only in a tooltip). A right-click on a card (or Shift+F10 in it, a long press, its ⋯) gives its menu: ✎ Edit…, Replace everywhere…, the fix, ✎ Rename (F2), 🔍 Show where it's used ▸, 🌐 Check it still loads (a link's, which was Check link) and 🗑 Delete file; with several selected, 🗜 Phone copies for N… and 🗑 Delete N files. It gave the browser's own menu (Save image as…). (8f0ca33)
- The slide editor's video and sound panels: **Start at (s)** and **Stop at (s)** are one row, **Plays from [0:00.0] to [the end]**, in clock time: type 83, 1:23 or 1:23.5 (empty is the start or the end; ↑ / ↓ step 0.1 s, Shift 1 s), and **▶ Try it** plays that part right there (pressed again, it stops). A line under it says it's only this item, and that ✎ Edit video… (or sound…) cuts the file itself. Autoplay, Loop, Start muted and Volume are under **When it plays**, a video's Fit and a sound's speaker icon above the row. A picture's, video's or sound's **Replace…** is **🔁 Use another picture… / video… / sound…** (only this item; it says so), the same in its right-click menu, and 🖼 Media's online players have **Test link ↗** (it said Check ↗), as a link's panel does. **🔊 Audio** is **🔊 Sound** in the slide editor (its button, the panel's heading, ⬆ Upload sound file…, and the History: “Deleted sound “beep.wav””, “Changed where video “clip.webm” plays from”). A file of another kind uploaded in a picker says it's in 🖼 Media (it said 📁). (e606db1)
- 🤝 A partner clue made by hand (the clue's Type, the tile menu's Make it a…, or a paste) on a tile with an answer starts the way 🔀 Randomize's do, with 🤫 Card 1 a copy of the answer (a pasted one only when its Card 1 goes to the giver, its other cards kept as they were): an empty Card 1 turned the tile orange with a checklist warning. A toast says so, one Ctrl+Z takes it back, and the round's 🤫 Card choice “empty, to fill in” keeps it empty. A card's **⧉ Same as the answer** sits in the corner of its words box while it's empty (it was on the card's bar), in the clue and the Final editors, and the checklist's line about an empty card has a ⧉ beside it that does the same. (c5ed763, 6337cfc, 7c3731e)
- 🤝 A partner clue's rules in the clue editor: the game and **Who describes** are always in view, on one line with what the clue comes to in money (on a laptop they started folded behind a grey line, and Who describes was easy to miss). The rest, the picker on the wheel, the typed guess, After a miss, the points and their table, The partner never loses points and the part words, is under **▸ More rules**, which this computer remembers open or folded and, folded, says what's set. The paragraph under them is one sentence (what the buzzer server keeps is in 📱 On their phone's tooltip), and the Points choice “Describe it's” reads **As in Describe it**. (6119d71)
- Editor words: **＋ Add tiebreaker (optional)** in the list of rounds adds the tiebreaker clue in one click (one Ctrl+Z takes it back), with the keys in its question; it only opened a page with a tick box to find, which stays there to take it out. An empty tile has one name, **⬚ Empty tile**: the clue editor's box is “⬚ Empty tile (not played)”. **＋ Card** reads **＋ 🤫 Card**. A ✍ multiple choice's button reads **Mark right**, and ✔ Right once pressed. The Final's hint ends at “…revealed player by player” (how a wager is held to a score is said on the wager screen, by Ignore the limits). (35d2ae9)
- ♟ Board-game editor: a space's buttons are right under its name, **🏁 Make it the start · ＋ Add a space after it · ⧉ Duplicate**, then **🗑 Delete space** apart at the row's end (they were the last row of a long panel, two scrolls down on a laptop); with several selected, their bar (⧉ Duplicate · 📋 Copy · Clear selection · 🗑 Delete 3 spaces) is at the top too. **＋ Add space** on the board's tools row, left of Names on the board, adds a space after the selected one (none selected: after the last) and selects it. An RPG screen's 🗑 Delete sits apart at the right end of its row. (68e4223, 7c3731e)
- RPG and 📊 Stats & Items editors: the rare parts fold the same way, ▸ and a line of what's set. An RPG screen's **Ways out** is one line, “Ways out: → Forest · ← ↑ ↓ nothing there ▸ Change…”, with a box for each side only once opened, and only the four straight sides unless the map allows diagonals or a diagonal has a rule (it showed eight boxes on every screen); it opens by itself on a screen with a side Blocked or leading somewhere else, and after ⛔ on the map, and this computer remembers it open or folded. **⋯ Advanced** reads **▸ Advanced: carry this adventure into another round** (⋯ is for menus), says the world folded, and is remembered too; an item's **More** reads **▸ More** and says what's in it. (9e6a22f)
- **⚙ Settings' Back to the defaults… asks first**, in the window's foot, where it is: "Put every setting here back? The buzzer server goes back to the built-in one." with Cancel (which has the keys, and Esc) and a red Put them back. It can't be undone, and it used to forget a typed buzzer server in one click. (a847c0e)
- **The notices under the editor's header look and close alike**: an icon and words, the actions (the main one first), then a **✕** at the far right whose tooltip says what it does. A new version's Not now is that ✕ (“Hide until a newer version is out”); a file that won't play has ✕ for Keep it as it is (or OK); “… was replaced” has ✕ “Hide (it stays in Open… → Recent games)”; the desktop app's folders moved from Jeopardy Builder, ✕ for Got it. The note about a file that won't play looks like the others now (it was plain words). The desktop app's one-time notice that it keeps its autosave and media in a folder on this PC is a line on the first screen instead, with ℹ See where (ℹ About shows the folders, as before). (83b7665, 7c3731e)
- **💾 Save says whether the file is up to date**: it reads **💾 Save •** while the game has changes no file has yet (with “not saved as a file” beside it where the header has room), and its tooltip says when it was last saved as a file (“Last saved as a file at 2:05 PM”, or “Not saved as a file yet”). In a browser the header's note says what it is, **✓ Kept in this browser** (“(💾 Save makes a file)” after it where the header has room; it said ✓ Autosaved, which read as if a file was kept); the desktop app's stays ✓ Autosaved · file 2:05. New and Open… no longer ask about the sample game as it came: it's kept in Recent games, with ↶ Reopen previous game. Changed, it asks as before. (aab7862)
- **📂 Open… is always one window**, “📂 Open a game”: Recent games, then in the desktop app **Your saves (BrainrotSaves)** newest first with their date and size and 📂 Saves folder (they were a second window behind BrainrotSaves…), and at its foot **Browse for a game file…** (it was Browse…; blue when there's nothing listed) “or drop a game file anywhere on the editor” (a file dropped on the window opens and the window goes). A browser with no recent games opens the window too, instead of going straight to the file picker. **Ctrl+O** opens it (it was the browser's own Open); on the game screen and in a player file it says where Open… is instead of opening the browser's. ↑ / ↓ go from game to game and Enter opens one; Delete on a recent game asks to delete it; a right-click or Shift+F10 gives its menu (▶ Open, 📁 Show in folder, 🗑 Delete from Recent games…); a recent game's 🗑 sits at its row's far end, red. (4dd1a04, e880c2f, 8cbe675)
- **🎨 Theme: the settings start higher up.** Sharing folds into one line, **▸ Share or bring in a theme · file, code, another game** (this computer remembers it open; a theme file dropped on the editor opens it), and My themes with none saved is one line, “None yet: 💾 Save as new theme… keeps this look for any game.” **A click on the preview finds its setting**: a value, a tile, a category, a score plate, the score bar or the board opens its section and flashes the setting (“Click the board to find its setting”); on a clue, the Final's question or a slides round, the text finds Clue text and the rest of the slide Tiles & slide background. **Glow size** sits beside the Tile glow tick in Colors (it was in Tiles, with a note to turn the glow on in Colors first). (a449608, b7ee8bd)
- The README's pictures show the app as it is now: the blue button that's only Next or Reveal, the game screen's bar in its groups with ❔ Help, the wheel's box with its own ↻ Spin again, and the editor's header with 💾 Save's dot and ❔ Help. (14a2fac)

### Fixed

- A double-click on a list row's 🗑 (a wheel's slice, a stat, an item, a shop, a button, a die…) or on 🗑 Delete slide deletes one thing: the next row (or slide), come up under the pointer, was deleted too, and the note at the bottom named only that one. (54806ee)
- Ctrl+D in a row a shop sells (its price or stock box) duplicated the whole shop; it does nothing there now. (297cc6b)
- On a Mac, a right-click on a word in a category's name or a row value gave the browser's menu (a Mac selects the word under a right-click) instead of the category's or row's; it gives theirs unless you're typing in the box. (20dc8fe)
- RPG rounds on the game screen: an object dropped where it was, or a group held back at the stage's edge, no longer leaves an undo step that changes nothing, and a move of many reads “Move Ann, Bob, Cy & 5 more”. (7f69572, 7c3731e)
- 🤝 Partner clues: while the cards are handed out, a card to copy by hand has one 📋 Copy words (or 📋 Copy picture), at the 🤝 box's foot beside ⏱ Start the clock. Its row no longer shows a second one just above it. Once the clock runs, the row's is the one. (2c3018c)
- A click on a Daily Double's splash no longer takes the keys out of its Wager box, where the next digits typed picked players instead of the wager. (fac5e9e)
- ♟ Board games in one window (viewers see the host panel): a secret space not revealed yet is “? (secret)” in the turn box's **📍 Send to…** and **🗂 Spaces…** lists too (they named it), and the undo steps, 📜 Log lines, points and 🤫 card offers its buttons make say “? (secret)” even when they were made with the audience window open (they kept its name once that window closed). Revealing it is “Reveal ? (secret)” in the history, so an Undo that hides it again doesn't leave its name there. Its 📝 Host note buttons wait for 👁 Reveal space, as its name and its notes do: the landing box, its card and the toast of ▶ Run all, the stage menu's ▶ Run its landing actions and the check's ▶ Run its actions leave them out (the toast read “? (secret): −$100: Ann · Trap door! They fall to the Dungeon”), and so do the 📜 Log and Undo there. A 📝 Host note's box says “A reminder for you (off stream, except in a single window)”, as the notes fields do (it said “never on stream”). (a8772c3, 486934f, 7c3731e)
- A wheel slice or a die face in a game file edited by hand with a board-game move on it (📍 Send to a space, ↔ Move ±N spaces, ⏭ Skip next turn, 🔁 Roll again, which the editor only offers on a space) no longer gets a button that did nothing and, in one window, named a secret space. (5d5d82a)
- RPG rounds in one window (viewers see the host panel): a secret object is never named. Objects here lists it as “🙈 Hidden object 1”, its card keeps its name, its buttons and ✎ Edit behind 👁 Show (the live editor lists it by name), and its menu, the Remove toast, the panel's Last: line, the 📜 Log and Undo say “a hidden object”, for steps about it (renaming it, its class, its card's buttons, Lock, an NPC's stats, Reveal) taken with the audience window open too (they named it). A button on another object that reveals or hides a secret one doesn't name it either, nor its picture's file name: on that object's card and in its menu it reads “Reveal 🙈 Hidden object 1 (Start)”, and its toast, the 📜 Log, Undo and Redo say “a hidden object” (they said “Reveal Golden Idol (Start)”). (79e1e1d, 1a6893c, 7c3731e)
- A few words that ran into the one before them have their space back: 🖼 Media's “· ⚠ won't play here”, “· ⚠ plays without its sound here” and “· may not play”, a text box's “Max size · showing 24”, a sound switched off “Off (keeps intro.wav)”, a Final wager sent from a phone “$500 📱”, and the 📱 before a name on the audience window's Starting soon lineup. (6f72841)
- RPG and ♟ board-game rounds: the screen no longer shrinks into place as the round comes on screen (it eases only when the stats strip changes), so viewers see it still and a host's first drag lands where it's let go. (81b81ca)
- 🖼 Media's “Filter by name or kind” finds pictures by “picture” and sounds by “sound”, the editor's words (only “image” and “audio” worked). (f6678c3)

## 2026-10-30

### Added

- ▶ Play: a double-click on the game's title, or F2 with the keys on it, renames it, as ✎ Rename does. (42337a2)

### Changed

- 🎡 Wheels, Dice & Deals: ＋ Add wheel, ＋ Add dice, ＋ Add deal and the 📋 Ready-made ones open the new one with the typing in its name, all of it selected, so you can name it straight away. Enter on a wheel, dice, deal or 🤫 card in its list goes into it, at its name (it took a dozen Tabs). (d819654)
- 🤝 Partner clues: every step is in the 🤝 box too, beside the choices it's an alternative to, not only on the main button. **🎡 Spin for a partner** comes first in the partner row, in front of the players to choose from by hand (after a spin or a pick it reads **↻ Spin again**, in the same place; greyed while the wheel turns), and a team's **🎡 Spin for the describer** likewise, in front of its people. The box's foot, always in view, holds ✔ Got it and ✘ Missed (quiet until the clock runs) and, at its right end, the next step: **▶ Show question** once the pair is set, then a 📋 for each card you copy by hand and **📤 Send and start** (or **⏱ Start the clock**); when a step is done nothing moves into its place, so clicking there again never judges. The box's first line says what to do next (“Next: spin for a partner, or choose one”, “Next: 📋 copy each card to its player, then ⏱ Start the clock”, “Did they get it?”). A click there gives the keys back to the main button, so Enter, N, W and Shift+Enter mean what they meant; the rest of a double-click that redrew the box is dropped (a double-click on a name never spins the wheel, even a slow one on who picked it, and one on ▶ Show question never judges). 📤 Send and start (or ⏱ Start the clock), in the box and now on the main button too, ignores a click within a second of the question, saying so, as Enter does. While a team plays it among itself, the partner row's ↻ Spin again is off (its wheel would give the clue to another team): untick “Partner from the same team” first. The tick reads “Ann can be on the wheel (alone if it lands on them)”. (9006852, df046b6)
- One window: the orange “⚠ Viewers can see this window…” lines in a 🤝 partner clue's box, a tile's or the Final's 🤫 cards, a Daily Double's wager box and a ✍ clue's answers are one **⚠ Viewers see this** chip in the status line, always in view (point at it for the whole sentence; screen readers read it too). In a partner clue, once its question is up, 👁 Reveal answer and ▦ Done ▶ board sit quietly at the top of the main button's cell, apart from it, so they stay in view while the 🤝 box scrolls: on a laptop they were scrolled out of sight under it. The status line's words, and the 🤝 box's first line, are cut short (…) on a narrow window rather than taking a second line, the whole of them in their tooltip. (ae412d2, df046b6)
- Nothing turns blue any more when you click, double-click or drag, nor with Ctrl+A on the game screen (in one window a highlighted word showed on stream, a double-click on the audience window for full screen too). Only the boxes you type in, links, the room code (one click takes it whole), error lines, ℹ About's version and folders and 🔊 Sound help's switch and folder select, and with the audience window open the host's own column, typed answers and the 📜 Log, to copy into chat; what's selected there is let go of when that window closes. On the phone page only its boxes select. (f179d8f, b798b1b)
- A right-click where the app has no menu of its own (a gap in the host panel, a button, a picture) shows nothing, in every window: the editor, the game screen, the audience and scores windows and the 🪟 card windows. The browser's own menu showed there, on stream in one window, and in the desktop app it offered Reload. Boxes you type in, links and selected words keep it, for cut, copy and paste. (d057e5f)

### Fixed

- 🤝 Partner clues: a click on the stage while the cards were handed out, while the pair was still describing, or during a steal put the answer on stream (and ended the steal). Until the clue is judged (a steal stolen, or missed by everyone) or its clock runs out, a click now leaves the answer hidden and says what's next (📤 Send and start or ⏱ Start the clock, ✔ Got it / ✘ Missed, or how the steal goes on; R shows the answer anyway); after that a click shows it, as before. (05b87ef, efe48b9)
- On the game screen, Shift+Enter with the keys on a button reached with Tab (✔ Got it, a player's ✔, ＋ Award) pressed that button, giving the opposite of the ✘ Missed or − Deduct you meant. Shift+Enter always means ✘ Missed or − Deduct now, on any button or tile the keys are on; Enter and Space still press the button (a tile opens with Enter or Space, not Shift+Enter). (cb9ed88, 419722f)
- Wheel and dice tiles with a question: 👁 Reveal answer (and R, or N with the controls hidden) showed the answer while the wheel or dice was still up, skipping the question. 👁 Reveal answer comes once the wheel or dice is closed and the question is up; before that, R says to spin, roll or close it first, and R again shows the answer anyway (for a wheel that won't spin). With the controls hidden, N spins or rolls it, then closes it, as a click on it does. (da0da7f, 440f8dd)
- Board games in a single window: picking a secret space (not revealed yet) in ✎ Edit board showed its real name to viewers, in its right-click menu, the edit panel and its hints, the undo steps (Undo's tooltip, the last step's line, 📜 Log) and its toasts. They all say “? (secret)” now (a step taken with the audience window open too, once that window closes), its Name box shows the name only after 👁 Show (until another space is picked), and its ⚙ Buttons… window shows its buttons and host notes only after 👁 Show its buttons. With an audience window nothing changes. (5493e8b, e941435)
- 🖌 Drawpad: on a laptop screen its bottom strip sat under a scroll, so the slide's bottom edge couldn't be drawn on. The pad takes its size from the window now, and the whole slide fits. (bd74ece)
- 🎨 Theme: in 💾 Save as new theme… (and ✏ Rename…, a built-in theme’s 💾 Save a copy as my theme…) a name typed went on the end of the one filled in ("Untitled Game themeMy show"). The name is selected when the window opens, so typing replaces it. (a11f846)
- Phone buzzers: closing the room before the game started told the phones waiting on the seat list (or for the game) "The game is over". They say "The host closed this room · If the game is still on, ask for the new code" now, and ✕ Close the room's question says it sends the phones out (it said they'd be told the game is over). A buzzer server you run yourself needs deploying again for the phones' words. (2418951, 419722f)
- Board-game editor: a space with a picture couldn't be dragged by its picture (the picture dragged off on its own). Pictures never drag off as files now. (f179d8f)
- A double-click counts once on a button that changes the screen (the first screen's cards and ✨ Try a sample game, ▶ Play, Start game ▶, Resume game and View results, a game in Open…'s Recent games, a tile in the board editor): its second click did something on the new screen. Double-clicking the Final or Board game card added a 🤫 card or a space too, and double-clicking a tile opened the clue with that click in the slide's text box, where Esc no longer closed it. A double-click on a player's score plate made them the picker and took it away again; it makes them the picker now. A fresh click always goes through. (42337a2)

## 2026-10-29

### Changed

- Color boxes open the app's own color picker instead of the browser's: drag in the square and along the color bar, or type the color as Hex (#ff00e6) or RGB (three numbers, 0–255). Both show side by side, the one in use filled in: Hex at first, then whichever you used last (HSL is gone). A click in the Hex box selects the color there, so one typed or pasted takes its place. The color it was sits beside the new one, and a click on it puts it back. Enter or ✓ Done keeps the color as one undo step, and Esc puts back the one it had with nothing to undo. Ctrl+S and Ctrl+F still save and find while it's open. In a single window it stays in the host panel or a window over it (👥 Players), beside its box when there's no room under or over it, off the stage viewers see. (296a7ed) (296a7ed, 71fbc66)

### Fixed

- Desktop app: the eyedropper in the color picker did nothing on some PCs. The app's own color picker has 💧 Pick from the screen, which works there: it picks a color from anywhere on the screen, with a magnifier to aim (click the pixel, or press Enter; the arrow keys move one pixel, ten with Shift), and Esc, a right-click or switching to another window cancels. In Chrome and Edge, 💧 is the browser's own eyedropper. (e5b5d0b, b2a162d) (e5b5d0b, b2a162d, 296a7ed)
- With animations turned off on the PC (Windows' Animation effects), pop-ups that drop from a button (🎲 Dice, 🎡 Wheels and the host's other tool menus, the 📱 phones list, the slide editor's ◼ Shape ▾, Background ▾ and 🌐 Link, the list of the game's pictures and sounds to pick from) opened off to the right, often outside the window. They open at their button again. (71fbc66)

## 2026-10-24

### Added

- The game screen's stage and host controls are named regions (Stage, Host controls), so a screen reader can jump from the board to ＋ Award or 🚪 Exit instead of tabbing through every tile. (1a57022)
- Phone buzzers: for the 2 minutes after ✕ Kick, the player's row offers ↩ Let back, which lets that phone take the seat again (a kick by mistake, the wrong row; Free seat, once another phone has taken the seat, keeps the kicked one off), and the kick's toast says “Took Player 2's seat back from their phone…”. A buzzer server you run yourself needs deploying again for ↩ Let back. (101eb53, c2a5ce4)

### Changed

- In the editor the tiebreaker is ❓ (its button in the round list and its empty page), as it is in play, where 🤝 means a partner clue or 🤝 Declare co-winners. (c6629b1)
- The asks on the 📱 Phone buzzers card (✕ Close the room, ticking Teams) and 👥 Players' − put the safe answer first (Keep it open, Keep teams…, Keep) and the red one after it, as every other ask does. (c6629b1)
- ＋ Add round's sample game is ✨ The sample game, as on the first screen (it was 🎁). Undo steps for a board's rows, categories, random partner clues and imported clues name it as round “Jeopardy!”, as other steps do. Open… says “its undo history” when one recent game is listed. (c6629b1)
- README and the spec say players can answer on their phones too; the spec's lines on going online, where players are set (and that a game takes up to 20) and the host panel's bar match the app. (c6629b1, 61568ba)
- The accent blue (links, focus rings, blue labels) is a touch lighter, so small text in it reads at 4.5:1 on the panels, and Start game ▶'s Ctrl+⏎ is no longer faded. (1a57022)
- Teams: the bar by Start game and ✅ Going live? count people on teams as the 📱 card does (“3 people on 2 of 3 teams”), not “2 of 3 joined”. (6327489)
- Teams: phones say “Your team’s pick! Tell the host which clue” and “Daily Double — your team’s up!”, and a wager the host typed reads “The host has your team’s wager as $100”. A buzzer server you run yourself needs deploying again for that last one. (6327489)
- Teams: the Daily Double panel says “A phone on the team can send its wager”, 🤫 Send a card…'s 🪟 Card window is “for a team with no phone”, and the editor's checklist says “No teams yet” and “Two teams share a color”. (6327489)
- Undo, 🕘 History and the undo notes say game rules, clue countdowns and adventure screens as the page does: “Reveal categories: all at once” (not “Category reveal = off”), “Changed the countdown of Streamers $800 to 15 s” and “Changed the tile face of Streamers $800”, and an RPG screen's step is under its round's name (“Adventure › Overworld”), not “World 1”, unless several rounds play that world. (f9c76ea)
- The ▶ Play screen's “⚠ N things to check” counts only warnings: a Daily Double or partner clue that Start places is an ℹ note there, as in the editor's checklist (“ℹ 1 note” when that's all there is), and the bar by Start no longer says it twice. (f33b417)

### Fixed

- On the board, the join code at the end of the score bar keeps clear of the last score plate when it reads “📱 Players’ buzzers” (seats locked or all taken), whatever the theme's font. With 4 or more players it ran under that plate. (9e8d49e)
- Phones on a played-out board say “Jeopardy! is done” (the round's name) instead of who picks the next clue, and the picker's phone no longer asks them to choose one. (9e8d49e)
- `N` on a played-out board says to click the main button (Final Jeopardy! ▶, Next round ▶…) to go on, instead of doing nothing. (9e8d49e)
- One window: the stage on stream keeps its size when a ✍ Everyone answers clue's answer is shown, however long the answers. Until then the host panel lists each player in the row their answer goes in (✔ once it's in), with room kept for a multiple choice's counts and ✔ Judge all; then the answers take that room, and long ones scroll in it. (c0deca7, 69017ed)
- The answers box says “no answer” for a phone that sent none once the answers are locked (one window: “—”, not “…”), instead of “waiting…”. (c0deca7)
- A phone sitting out the Final says “You’re not in this one” under the question and through the reveals, instead of the Final's name a second time. A buzzer server you run yourself needs deploying again for this. (c0deca7)
- 📜 Log › History's times are on one line and written as the editor's 🕘 History writes them (“5:34 AM”, not “05:34” over “AM”), as is the time in “Undid 3 steps (back to …)”. (c6629b1)
- ⋯'s tooltip and screen-reader name list 📖 How to host (guide) with the rest of its menu. (c6629b1)
- What a screen reader or voice control calls ✕ Kick and Free seat starts with their words (“Kick Ann: …”, “Free seat: Ann’s …”), so “click Kick” finds it. (c6629b1)
- 🎨 Theme › Share: a button that wraps lines up under the row's first button, not under its label. (c6629b1)
- After a reload mid-game, the ▶ Play screen says the game in progress's phones wait in its buzzer room and that ▶ Resume it goes back to them (not once that room has ended); Going live and Start game no longer say no phone can join. A room started there that no phone joined closes on ▶ Resume it or ◀ Back to editor (then Resume game goes back to the phones), instead of taking the game and telling the phones in its own room that the game is over. (17743fe, f8aea0f)
- Screen readers hear what's said while a window is open: the tile when you go to another clue in the clue editor, toasts, ↶ Undo and ↷ Redo, a player moved in 👥 Players, buzzes and scores. Until the window closed, none of it was read. (b40789c)
- 🔍 Find gives the focus back to what had it (a tile, a round tab, the 🔍 Find button) when it closes with Esc, ✕ or a click beside it, and after a Go there that has nothing to take the focus. It was lost to the page, and the next Tab started at the top. (b40789c)
- Tab from a window's last control goes round to its first when the window ends in a list picked with the arrows (🔍 Find's results, the RPG's ⤢ Full map). It lost the focus for one press. (b40789c)
- A screen reader hears when a phone's wager comes in, for a Daily Double and in the Final (“Player 1’s wager is in (from their phone)”, then “All wagers are in”), never how much. (b40789c)
- At 200% zoom on a laptop (a 683×384 or 640×400 page), the host panel keeps a row of ＋ Award and the main button in sight: the row shrank to a sliver and the main button sat over a player's chip. What doesn't fit scrolls instead. (1a57022)
- With the computer set to reduce motion, your own copy of the stage beside the audience window comes up still (a Daily Double, a clue, the Final's spotlight no longer zoom in there). What viewers see still follows Reduce motion on stream. (1a57022)
- On a narrow window (under 700 px wide, as at 200% zoom) the editor's round list takes at most 30% of the height and scrolls in its box, leaving the rest for editing. (1a57022)
- A game file made by hand or by a chatbot where ids repeat (a round or category pasted twice, “q1” in every category) opens as if they were unique: each tile plays once (playing one no longer takes another off the board), the editor shows every round, clue and tab, and ▶ Play and 📂 Import rounds… work. Of two files with one id, the first is kept. (96ecb92)
- A text item written with just its words gets a new text box's font, size and color (and an item without a place, one): its clue opens on stream and in the editor. It did nothing on stream and broke the editor. (96ecb92)
- A game's theme is checked as a theme file is: a color or font that isn't one (a number, CSS text that would load a picture from another site) is its preset's, or goes when the theme can do without it. Such a game broke the editor, left an exported page on “Loading the game…”, and passed it on through 📂 Use a theme from another game…. (96ecb92)
- Open… repairs more small slips in a hand-edited game instead of showing a bare error: a stray entry in its list of files, a file or round named with a number, a currency symbol that isn't text. (96ecb92)
- Open… opens a game with an RPG round whose world is gone (that round says what to fix, as after Import rounds…), instead of refusing the whole file. (96ecb92)
- On the board, a player picked first (`2`), then `Enter` with the keys on a tile, takes the keys to the Amount box (“Type the points, then Enter”), and its `Enter` gives them back to that tile, so the arrows and `Enter` go on with the board. It opened that tile on stream. With the keys in the Amount box (± Adjust score), the chips hide their number keys, since those type points there (50, then 2, read 502), and `Enter` there with nobody picked says who to pick next (“Now pick who gets +$50 (1–3), then Enter”). (07e19c7, 9539c6b)
- One window with the controls hidden (`H`): opening a clue from the keyboard no longer moves the keys to the hidden **Show controls** button, which then showed in the top-right corner, on stream, with its focus ring. (07e19c7)
- `Enter` on a wheel or dice tile's **Spin!** / **Roll!** says to spin (`W`) or roll (`D`) first, or `N`, instead of “Select a player first”. (Not with the controls hidden, `H`, where the hidden panel's button may be out of date.) (07e19c7, 9539c6b)
- `Enter` on the Final's main button says which key goes on (“Press N for Reveal answer ▶”). It did nothing and said nothing. (07e19c7)
- After the last ✍ answer is judged, or ✔ Judge all, the keys go on to the main button (▦ Done ▶ board), not 🙈 Hide answer, and `Enter` there says everyone is judged instead of “Select a player first”. (07e19c7)
- `Ctrl+Y` with nothing to redo says “Nothing to redo”, as Undo does. (07e19c7)
- The end screen with a tie for first: the keys go on from its main button (❓ Tiebreaker clue, or 🎲 Tiebreaker roll-off) instead of the tie box's first button, and `N` or `Enter` there says how to go on (a click, or `O` for a roll-off) instead of doing nothing (not with the controls hidden, where it would name a button from before). (07e19c7, 6024601, 9539c6b)
- One window: a secret board-game space's host note waits for 👁 Reveal space, as its name does, and its card (a click on its “?”, or 🗂 Spaces…) says “?” without its name or note until 👁 Reveal to viewers; a button sending players to a secret space says “?” there too. The host panel, on stream, showed them as soon as someone landed there or the card opened. (bbbd6ee, 9539c6b)
- One window: marking players ✔ or ✘ in a clue no longer widens their score chips, so the chips' row doesn't wrap and the stage on stream doesn't shrink mid-clue. Each chip keeps room for the round's largest mark and score change from the board on (counted from its score before the clue, so a ✔ taking it past $9,999 doesn't widen it either), and the ★ of who picks next sits on the name's corner instead of taking room. (6024601, 9539c6b)
- One window: a wheel or dice tile keeps one stage size from its wheel or dice to its question, as a 🤝 partner clue does (it zoomed down and back up twice in one tile). The outcome's score effect comes into view as it lands, its buttons in sight. (6024601)
- One window: the stage keeps one size from the Final's reveals through the results, a tiebreaker roll-off (rolling, landed and closed) and the tiebreaker clue, and a board-game round under the stage (a 4:3 window) keeps one size through its turns, instead of changing at each step. The host panel scrolls there instead: a move's landing row (the space's buttons) comes into view, and at the end and in the tiebreaker clue every player's score chip stays whole while the part under them scrolls. (6024601, 9539c6b)
- One window up to 1180 px wide: the stage no longer drops a few pixels as a ✍ multiple-choice clue's answer goes up and comes back after ✔ Judge all; the room kept for ✔ Judge all is as tall as the button. (6024601)
- One window: the RPG's ⤢ Full map (`J`) and ✎ Edit board's ⚙ Buttons… open over the host panel, as 👥 Players does, instead of covering the stage on stream (the full map names screens nobody has found yet; under the stage, a picked screen's card sits beside the map, its Move buttons in sight). ✎ Edit screen, too big for the panel, says viewers see the editor in one window (📺 Audience edits off stream), not “viewers see changes as you make them”. (bbbd6ee, 9539c6b)
- Phones: an answer or wager typed but not sent yet says so in amber (“Not sent yet: tap Send answer to send it.”), as an edit not sent does. Typing alone sends nothing, and the phone said nothing until the box locked with “None sent”. The line under the box keeps room for two lines, so it never moves what's under it. A buzzer server you run yourself needs deploying again for this. (ef74e3a)
- After a Daily Double is judged, the phones say how it went (“Player 1 got the Daily Double”, and “You got it!” on theirs; or “missed the Daily Double”, “Not this time”), as they do on any clue, instead of “Player 1 is answering” and “Wager locked” until the board came back. ↶ Undo of the mark brings those back. (ef74e3a)
- Phones held upright: a covered 🤫 card over an answer or wager box is smaller, so the box's Send and its choices stay on the screen (on a small phone they were below it, and the question was cut short). A buzzer server you run yourself needs deploying again for this. (ef74e3a)
- Phones held upright: five or six multiple choices are tighter, under a shorter label, so the last one is on a small phone's screen too. A buzzer server you run yourself needs deploying again for this. (ef74e3a)
- The Final's locked wager stays on the phones through the player reveals (“Answers locked · Your wager: $40 · Yours: …”). It went just as the reveals began. (ef74e3a)
- On a team, **Change team or name** asks “Leave Team Red to pick a team and your name again? Your team plays on.” instead of “Give up this team and pick again?”, which sounded as if the whole team would quit. A buzzer server you run yourself needs deploying again for this. (ef74e3a)
- Hand-made game files: a board-game space, an RPG screen, an object on a screen (or one of its buttons), a 📊 stat, an item or a shop copied with its id left as it was opens as if the ids were unique. Clicking its round's tab (or 📊 Stats & Items) showed “This game can't be shown”, and **Try again** showed the same page; it now goes to another tab. (6b5e5bd)
- Hand-made game files: one without its players list (players are added on ▶ Play) or its version opens; one without a rounds list says that's what it's missing. Both were refused with “This file is not a Brainrot Games Maker game.” (6b5e5bd)
- Hand-made game files: a clue type the app doesn't know is a plain clue (“daily_double” or “DD”, a Daily Double), and a value written as text (“500”) is that number. The tile showed an empty Type box, and the board's rows went back to $200, $400…. (6b5e5bd)
- 📥 Import clues reads a value with a comma as its decimal mark, as a sheet's currency format writes it there: “200,00 €” is 200 and “1.000,00 €” is 1,000 (they read as 20,000 and 1). (6b5e5bd)
- An Excel file dropped on 📥 Import clues says, in the window, that it can't be read there (copy the cells and paste them, or save the sheet as CSV), instead of a toast cut off mid-sentence about where pictures go. (6b5e5bd)
- 🖼 Board images: after a choice in the right-click or `Shift+F10` menu, the keys stay on the preview, as on a slide, so `Shift+F10`, `Tab` and `Enter` go on with the images. They went to ＋ Add image, where `Enter` opened the picker. (39ad7c1)
- Words pasted on a slide (`Ctrl+V`) make a text box low on it, where 🅣 Text puts one, instead of across the middle of the question's words. (39ad7c1)
- Undo steps for slides name what they're on: “Added slide 2 to round “Introduction””, “Added question slide 2 to “Final Jeopardy!””, “… to the tiebreaker” (it was “the round’s slide 2”, “Final question slide 2”). 🕘 History shows ❓ for the tiebreaker's steps, as the editor does, not 🏁. (39ad7c1)
- The checklist says “1 Daily Double placed, but ⭐ Daily Doubles says 0 (it plays)”, not “1 Daily Doubles placed … (all 1 play)”. (39ad7c1)
- Undo, then Redo, of a wrong answer after the next player had buzzed leaves the phones as the host has them: the one who missed is out and the next in line answers (with nobody in line, everyone else can buzz). The phones were stuck: “You're answering!” for the one who missed, and nobody could buzz. A buzzer server you run yourself needs deploying again for this. (65a80a4)
- When the host's network drops and comes back, or the app comes back into view, it checks its line to the buzzer room at once and reconnects within a few seconds. A dead line went unnoticed for about 40 seconds, the phones missing the clue while 📱 said all was well. (65a80a4)
- After the buzzer server restarts (an update, say), the host is back within about 5 seconds of it, as the phones are, instead of up to 15. (65a80a4)
- A reload in a busy moment (Final Jeopardy! just begun, the wagers coming in from phones) comes back to the game as it was on stream. It sometimes came back to the board, the move to the Final and the wagers gone. (da32e4c)
- A phone that reloads (a pull down on the page, or the phone reloading the tab in the background) puts back an answer or wager typed and not sent, under “Not sent yet”, while that round is open. A pull down no longer reloads the phone page. A buzzer server you run yourself needs deploying again for this. (da32e4c)
- 🤫 Send a card… in a team game: ⇄ Everyone else after a card to one person picks the rest of their team too, not only the other teams, so the card after “you're the spy” reaches the spy's teammates. (9363613)
- A player taken out keeps their place on the 🤫 cards, even through a ↻ Send again while they're out: after Ctrl+Z or ↩ Restore they're back on them, and ↻ Send again gives them theirs, as 🎭 deals already did. The cards out never read “Card 1 → Ann, ?” once an added player is undone, and a card for them alone isn't counted while they're gone. (9363613, 6e63aaa)
- The slice a 🎭 deal's card drew (the place, the prompt) is the card's big line in the 🪟 card window, and on phones for a deal with no parts (🧠 Everyone's own prompt), over “The location:” or “Your secret prompt:”. It was the smallest line on the card. (f7411ef)
- 🎭 Deal… and the host's column beside the stage say what became of its cards: “Its cards went when that round ended” (back in that round too; 📤 Send puts them out again for this round) or “Its cards are taken back”, not “Its cards are back (or over)”. A screen reader hears “Odd one out: 2 cards sent” (or “1 card sent”), without “one to each player” when some dealt in have no part. (073e4ab)
- A 🤫 card open on a phone stays readable when ↻ Send again moves it to the top. In browsers built on Chromium 141 it went blank. A buzzer server you run yourself needs deploying again for this. (f7411ef)
- RPG rounds: moving the party viewers follow to another screen (the keys, the pad, the map, a doorway, a drag) closes a shop or an object's pop-up (a 💬 Talk slide, a question) left up on stream, as a new round does. Viewers kept seeing the shop over the stage and never saw the move. (d21b364)
- RPG rounds: a diagonal key on a map without diagonal moves says “Diagonal moves are off on this map (Map settings › Diagonal moves)”, and so does the pad's tooltip, instead of “Nothing to the north-west” with a screen right there on the map. (d21b364)
- RPG rounds name an object's class in words: “Undid Spikes: Character” (not “npc”), “Object: Character” on the stage for an unnamed one, and “Character” in a doorway's Arrive at list. (d21b364)
- Picking up says what was got: “✋ Ann picks up 🪙15 of 🪙30” when only that fits under her max, “3 × Potion” (not “3 Potion”), and “Player 1 picks up 3 × Potion (Treasure)” in the toast and Last:, not just the object's name. (d21b364)
- With two currencies, a player card's currency list shows the one its Score → buttons convert, instead of a blank. (d21b364)
- With phone buzzers in teams, the RPG host panel's fold reads “Teams: stats & inventory” (the board game's: “Teams”), as the rest of the panel does. (d21b364)
- One window: the RPG's ⤢ Full map over the host panel keeps its ✕ at the top right, its hint on a line of its own under the title. The ✕ sat alone on a third line at the left. (d21b364)
- 📂 Import rounds… and 📋 Paste round use this game's own stat where the round brings one of the same name and type (HP, Gold), so there's one HP bar and one Gold counter, not two; the toast says “Used this game’s “HP” and “Gold””. An item or shop of a name this game has is its own when it's the same otherwise; one that differs comes in as “Potion (copy)”, and the toast says so. (e35c498)
- 💾 Keep in game keeps what the screen needs: an item, shop or file made during the show (✎ Edit screen › ＋ Add new item…, a character's ＋ New shop…) comes along into the editor's game, and the toast names it (“Kept “Village” in the game, with item “Item 3””). The kept screen pointed at a deleted item and shop. (e35c498)
- ✎ Edit screen during a show places a new character, enemy, doorway, item or arrival point clear of the players standing on the screen. It landed under their avatars on stream, where clicks hit the avatars. (e35c498)
- The Mini quest template's Potion heals (Use: HP +3) and says so in the shop; its notes send the host to the player's card (Players: stats & inventory) for Use and say to pick who fought on the Boss's card before HP −1 or +500. A Potion the game already had is left as it is. (e35c498)
- With a Windows contrast theme on (forced colors), the stage viewers see keeps the game's theme: the board, splashes, the scores window and the audience window's chroma-key green were repainted in system colors (OBS's key stopped working), and so were the editor's slide canvas, previews and the 🎨 Theme cards. The host's controls keep the high-contrast look. (4a2b7fa)
- On a short window under the stage (a 1366×768 laptop at 150% zoom), the ✍ Everyone answers box keeps its answers and their ✔ / ✘ in sight, as do the Final's wager and reveal rows, the end screen's box and an RPG or board-game round's controls; the stage gives way first, then the panel scrolls. The answers box was squeezed to 2 px. (4a2b7fa)
- A roll in an RPG or board-game round no longer shrinks the round's own controls to nothing under the dice's result (at 125% zoom on a laptop): they keep a few rows, and the column scrolls. (4a2b7fa)
- Under about 940 px wide (a laptop at 150% zoom or more), the host panel's fixed bar shows ↶ ↷ 🔊 📜 👥 ⚖ 🙈 📺 as their signs (still read out by name), so it stays one line with 🚪 Exit at the right and the stage keeps its height. 🚪 Exit dropped under ↶ Undo, and at 200% the bar was below the window. (4a2b7fa)
- A touch screen with the controls hidden: a tap shows Show controls, and does nothing else (it turned the slide on stream); the first-time note says to tap. 📜 Log's ↶ Back to here, 🕘 History's Go there › and the ⛔ between screens on an RPG world's map in the editor show on a screen without hover, so a tap never presses one unseen. (4a2b7fa, f03172c)
- Exported game files: Ctrl+S on the ▶ Play screen says the game is kept in this browser once it starts (a refresh before that starts the setup again), instead of saying the file keeps its progress by itself. (2d00f86)
- Exported game files: ✎ Edit screen, ✎ Edit board and a space's ⚙ Buttons… say the changes last for this game only, instead of pointing to a 💾 Keep in game the file doesn't have. (2d00f86)
- ⬇ Export as a web page with media files missing: one message says where the file went, that it needs internet (when it does) and which files it plays without. The result was cut to one line under the missing files' window. In the exported file, the check for a missing file says where the first one was used. (2d00f86)
- Exported game files: the chroma-key notes on the ▶ Play screen ask for a copy with other colors instead of pointing to 🎨 Theme, and Reduce motion's tooltip no longer points to ⚙ Settings. (2d00f86)
- An exported file's ⬇ Download as .brainrot says “1 file wasn’t in this copy” (it said “weren’t”). (2d00f86)
- An exported file's first screen shows its logo in the game's own values font from the start (it did only after ▶ Play and ◀ Back), and a screen reader can jump to it as the page's main region. (2d00f86)
- An exported file's ? list before the game no longer lists Ctrl+Z / Ctrl+Y, which do nothing there. (2d00f86)
- 📺 Audience opened mid-clue: its window picks the clue's video or sound up where the host had it in one window (at its time, playing or paused, muted and at its volume), instead of from 0:00 with sound at full volume. Closed again, the host's copy goes on muted if it was muted there. (8290b2d)
- A clue's video or sound keeps the volume and 🔁 Loop the host set when its slide comes back (the answer shown and hidden again) and when the audience window reloads, as it already kept its place and mute. (8290b2d)
- The Final's think music: 🔇 Stop sounds is on the tools row while it plays (over the question's own video or sound, say), as it is for a round intro's music. (748128a)
- A wheel slice's or die face's video or sound gets a media row like any clip on stage: Space, M, the volume and 🔁 reach it, the host's copy stays silent beside an audience window, and the cover (K) holds it. A video with sound looped on out of the host's reach. (748128a)
- The 🪟 card window plays a card's video or sound from its Start at to its Stop at, then goes back to its start, as phones do (it played on past Stop at). (748128a)
- One window: the stage keeps one size when a slide with two clips comes up (a video and a sound, say), in a board round and now in a slides round too: the host panel keeps room for as many media rows as the round's busiest slide has. (748128a)
- RPG screen music waits under ⏸ Cover (K) and goes on after (viewers heard it under “Be right back”). (748128a)
- Screen readers: each of the host's media rows is named (Video, Audio; numbered when two share a name), its sliders read “30%” and “0:01 of 0:08”, and −5 / +5 read “Back 5 seconds” / “Forward 5 seconds”. (748128a)
- A sound deleted in 🖼 Media while 🔊 Sounds and slides still use it: the checklist says where it's still used (“1 deleted file still used on … Undo the delete in History”) besides the 🔊 Sounds line, and its 🔊 Sounds row says its file was deleted (Undo in 🕘 History, or Change…) instead of missing. A file missing on opening that's used both in 🔊 Sounds and on a slide gets both lines too. (044a399)
- ✎ Edit: a slide item the trim cuts short (it played from before the new start, or on past the new end) is named with what it will play, instead of being said to play the same moments, and the toast after Apply counts them. (044a399)
- A video or sound added in the clue editor that won't play here (or plays without its sound): the toast points to its panel's 🔄 Convert…, not to the note at the top that the clue editor covers. Added in a window with no such panel (a wheel slice's, say), the toast says to see the note at the top once the windows are closed. (044a399, a059bea)
- Board games: ◀ Previous turn (Shift+N) then Next turn ▶ (N) comes back to the turn as it was. A player who had moved has moved, with their landing buttons (“+$100”) back, instead of their turn starting afresh with 🎲 Roll and the buttons gone. (8bb6d3d)
- Boards that move one space a turn: once the player whose turn it is has moved, a click on a space opens its card instead of moving them one more space, and the host's copy stops marking the ways on (the panel's → buttons still give an extra step). (8bb6d3d)
- A movement wheel that lands on a slice with no number (“Lose a turn”): Enter says “No number on “Lose a turn”: N for the next turn, or type the steps”. Before a spin it says “Spin first (D)” on a wheel board, not “Roll first (D)”. (8bb6d3d)
- A player in a zone (the Shadow Realm, say): ▶ Move or Enter with a count says “Ann is in Shadow Realm: 📍 Send them to a space first” and keeps the roll for the zone's escape, instead of moving nobody and throwing the count away. With a count in, the main button is Next turn ▶, not ▶ Move. (8bb6d3d)
- Board-game words: a move back reads “Ann goes back 3” in 🕘 History, the 📜 Log and Undo (it said “moves -3”); the move buttons read “▶ Move Player 2: 2”; the editor's ✨ Make it a… says “↩ Go back” (it said “Back 3 spaces” for a space whose button goes back 2). (8bb6d3d)
- One window: right-clicking a secret space on the stage before it's revealed shows “? (secret)” as its menu's heading. It showed the space's name, on stream. (f8ed123)
- Board games: 7 or 8 players on one space (Start on the 20-space loop, say) stand round its rim as smaller tokens, instead of reaching over the space next to it, where viewers read the end ones as standing there. (f8ed123)
- ✎ Edit board: a space or a link picked on the stage brings its settings into view in the host panel. In one window at 1024×768 they were below what the panel showed, so a pick seemed to do nothing. (f8ed123)
- 📍 Send … to…, 🗂 Spaces… and Connect to a space… tell spaces with the same name apart: “Bonus (after Space 6)”, or “Go back (2nd)” when that's the same too. The 20-space loop has three “Go back” and two “Bonus”. (f8ed123)
- One window: taking out the only player holding a 🎭 deal's part (the spy, say) no longer turns the deal panel, on stream, to “Its cards went when that round ended” with 📤 Send, nor empties its 📋 Copy list, which told viewers who held it. It keeps “Sent to 1”, the list of the others, ↻ Send again and ✖ Take back, which takes back the card held for that player too, and 🎭 Deal a new one and ✖ Put it away ask first as before. A seat freed for a new phone still says to ↻ Send again the deal. The two-window host column no longer says the cards went either. (495a699, e9e7bdc)
- The ▭ scores window on a chroma green: a Final wager's ✔ is blue, as in the audience window (OBS keyed the green out), and the countdown's box is solid black over the key, paused too, when only its digits dim (see-through, it came out dark green, and OBS took it out too: paused, the whole clock). (495a699, 192aabe)
- One window, a Final with phones sending the wagers: the keys stay on the wager list as the wager screen comes up, so the host panel no longer scrolls to the next button, cutting its “⚠ Viewers can see this” line in half on stream. (495a699)
- Audience window: “🔊 Click to enable sound” sits in the top-left corner, no longer over the join code in the bottom right while players join. (495a699)
- Teams: someone you move to another team (📱 › Move to another team) during the wagers or the typed answers no longer sees that team's wager or answer on their phone: they're told one is in, as someone who joins late is. A buzzer server you run yourself needs deploying again for this. (6327489)
- A team or player taken out mid-clue leaves the buzz order (the rest move up) instead of staying as “Al (?)”. (6327489)
- The pre-game 👥 Players and 👥 Teams rows keep ▲ ▼ 🗑 together in a narrow window (about 600 px wide), wrapping them as one instead of splitting them. (6327489)
- A wheel or dice tile: ▦ Done ▶ board and ↩ Cancel (keep tile) or Shift+Esc take its own wheel or dice off the stage with it (it stayed on stream over the board, and Shift+Esc only closed it), though not while it's still spinning or rolling; with its score effect not given yet, the first Done says so. ↩ Cancel waits for an Undo once that score effect or a slice's points were given, as it does after an award, even with the wheel or dice closed. (dca2753, 36390e7)
- Esc while a wheel spins or dice roll says to wait for them to land, as W and D do, instead of closing them before viewers see the result and without offering its score effect. (dca2753)
- After a reload with a wheel or dice tile's own wheel or dice on stream, closing it finishes the tile as before (it left an empty slide, still in the clue). (dca2753)
- After a wheel lands, dice come up or a score effect is confirmed or skipped, the keys are on the main button (Close, Close ▶ board, 👁 Reveal answer) instead of a side button such as ↩ Cancel (keep tile). (dca2753)
- Ctrl+Z after taking a player out mid-clue gives them back their part: the Daily Double is theirs again (its badge, ✔ / ✘ and Enter), and a partner clue goes back to its pair and its question, with its countdown and the time it had left, instead of PARTNER UP! with someone else. (cd88228, 989f746)
- N (▦ Done ▶ board) on a ✍ Everyone answers clue with answers in and none judged says so first (“2 answers not judged yet…”), as it does with a player picked; N again closes it. (cd88228)
- The Final's reveals show each row's number key (1–9 spotlight a player by their number, which isn't the row's place), so two players with the same name can be told apart. (cd88228)
- ＋ Add round is a step of its own, so the name and fields typed right after it are steps too: one Ctrl+Z takes back the last one, not the whole new round. (f9c76ea)
- On the ▶ Play screen, ◀ Back to editor opens the tab you pressed ▶ Play on (🎨 Theme, the Final…) instead of the first round, and ◀ Fix in editor goes to the first thing to check, as its line in the editor's checklist does (a Final with no answer: its Answer box). (f33b417)
- Ticking Include a tiebreaker clue puts the keys in its question box, ready to type. (f33b417)
- An empty game's “No rounds yet” line in the checklist puts the keys on ✨ Try a sample game, the first card that adds a round (it did nothing). (f33b417)
- A second picture, or a video, added to a slide that has its question and a picture goes beside what's there, clear of the question (smaller if it must), instead of on the first picture or over the question's words. This is so on clues, Slides rounds, the Final and the tiebreaker. (afe550e)
- A phone you turned away (✕) that asks to join again shows on the 📱 card and chip again, with its “wants to join” note, so you can ✔ Add it (it stayed hidden, and the phone waited for good). (101eb53)
- With 🔒 Lock seats on, a player no phone can get into (put back with Ctrl+Z or ↩ Restore, or added while locked) reads “🔒 locked out” on the 📱 card and chip instead of “waiting”, and a phone whose player was put back says the seats are locked and to ask you to unlock them, instead of “Tap your name” over a greyed name. A buzzer server you run yourself needs deploying again for the phone's words. (101eb53)
- The tiebreaker clue greys the phones' buttons and says the tied players answer out loud, instead of showing a button that looked live and did nothing. (101eb53)
- ✕ Close the room in the bar over the editor asks first when phones are in the room, Keep it open first, as the 📱 card does (it closed at once). (101eb53)
- A phone that opens the link when every seat is taken says so once (“Every seat is taken. If one is yours on a new phone, ask the host to free it.”), and each name just “Taken”. A buzzer server you run yourself needs deploying again for this. (101eb53)
- After you settle a tie by picking who answers, the other tied phone says “Tie: the host picked Player 2” instead of “0.00 s behind Player 2”. A buzzer server you run yourself needs deploying again for this. (101eb53)

## 2026-10-23

### Added

- Exported game files: a “Get Brainrot Games Maker” link under ⬇ Download as .brainrot, to the app's download page, so whoever was sent the file can find the builder to edit it in. (8f83268)
- With the audience window open, your own board marks the tiles still to play that are a Daily Double (⭐), a 🤝 partner clue or a ✍ Everyone answers clue, in their corner (and a screen reader names them), Daily Doubles placed at random too. Viewers' board never shows them, nor does the board in one window. (9d02105)
- ⋯ › 📖 How to host (guide) ↗, and a Guide line in ℹ About: the README's guide to hosting (phone buzzers, 🤫 cards, 🎭 deals, teams, the audience window) on GitHub, opened in your browser. (89acedf)
- `?` on the ▶ Play screen before the game lists the keys, that screen's own first (Ctrl+Enter starts the game, Ctrl+Z / Ctrl+Y, Enter in a name adds the next player), from a box just ticked too, as in the game. It did nothing there. (89acedf, b7e37a6)
- The audience and ▭ scores windows opened on their own (as when the address is pasted into an OBS Browser source) say to capture them with OBS's Window Capture instead: a Browser source can't reach the host page. (647420e)

### Changed

- ⬇ Export as a web page: when much of the file is 🖼 Media files nothing in the game uses (over 10 MB of them), its size question says how much, and that 🖼 Media › 🗑 Delete unused leaves them out. They still go in unless you delete them (a quick 🤫 card can pick one in play). (8f83268)
- The README's pictures show the app as it is now (the host panel's bar, ± Adjust score, the ⋯ menu, 🤫 Cards). (9483820)
- The in-game ⌨ / `?` list starts with the keys of the round being played (RPG, Board game, Final, Tiebreaker clue, Slides round), so they're on its first screen in the host panel beside the stage. It always started with Everywhere, the RPG keys six screens down. (89acedf)

### Fixed

- Final reveals: judging a player (C / X, or ✔ Right / ✘ Wrong in their row or on their plate) before N has put their typed answer on stream puts it up with the verdict and the wager. Before, the stream showed a blank answer line over ✔ CORRECT, and N never showed that answer. (d0a2ea0)
- Final reveals with multiple choice: when a player's pick isn't the one marked ✔ Right, the main button offers “✘ … wrong” (X), with ✔ Right beside it, instead of “✔ … right”. (d0a2ea0)
- ✍ Everyone answers: an answer you judge (✔ / ✘, or an award) while answers are still open is final: that player's phone says “Answers locked” with it, and the room takes no change to it, so the mark never ends up beside other words (Ctrl+Z on the mark opens it again, and once they change it, ↷ Redo doesn't bring that mark back). A buzzer server you run yourself needs deploying again for this. (663293d, da8aaa5)
- After 🔁 Rematch in the same buzzer room, the phones still in it keep their 📱 on the score plates and in the “Rematch! Starting soon…” lineup, the Final's “✍ Answers on phones” shows on stream again, and the answers box says “waiting…” instead of “No phone connected”. (663293d)
- The stream's “✍ Everyone answers” (or the Final's “✍ Answers on phones”) no longer comes back when the answer is hidden again: the answers are locked by then. (663293d)
- The answers box says “locked (the answer is showing)” while the answer is up, and “locked (the answer was on screen)” only once it's hidden again (a Final's said “was on screen” while it was still up). (663293d)
- A right-to-left answer (Arabic, Hebrew) sits by its player's name in the answers box, not at the far end of the row. (663293d)
- The editor's board marks a ✍ tile whose multiple choices have an empty one, only one, or two the same (“Empty choice” on the tile, as “No answer” is), so you can see which tiles the checklist's line means. (944d2e9)
- In the clue editor, taking the choices off (Take the choices off, ✕ on the last one, or Ctrl+Z of ＋ Multiple choice) leaves the keys on ＋ Multiple choice instead of Next ▶, so the next Enter no longer jumps to another clue. (944d2e9)
- Take the choices off, and ✕ on a choice with words in it, say so in a note, as deleting a card does (Ctrl+Z puts them back). (944d2e9)
- ↶ Undo and 🕘 History name the Final's settings plainly: “Final Jeopardy!”: players at 0 or less sit it out (or can play it), and Set the think time of round “Final Jeopardy!” to 45 s. (944d2e9)
- Phones: with a 🤫 card in the buzz button's place, the line over it says what the button would: “Answers locked” with your answer or pick (in the Final, your wager too), “Wager locked” with your wager, or where you came, and a screen reader hears it. Before, it showed the host's line (“Daily Double — you're up!”, the Final's name again) or nothing. (bceb77a)
- Phones on a computer: a ✍ answer box opening while the keys are on a card's “Click to see” takes them, so what you type goes in and Enter sends it, instead of opening the card. The keys also go from the Final's wager box into its answer box, and to a card's Click to see when it takes the buzzer's place, instead of being lost. (bceb77a)
- Phones: an answer or a wager changed but not sent says so in amber (“Not sent yet: tap Change wager to send it. What the host has: $600”). The wager box said “✔ Sent: $600” in green beside a different amount. (bceb77a)
- Phones: a question of three lines over multiple choice shows whole on a small phone, with no ▼ More over its last line. (bceb77a)
- Touch phones: no white ring around BUZZ!, a choice or a card's Tap to see after a reload. It looked like the lit buzzer's border, or a pick. (bceb77a)
- Phones: a screen reader hears the end as one sentence: “You came 1st with $1,300 🎉”. (bceb77a)
- ✎ Edit video on a laptop's screen: the trim, its “How it’s cut” choice and the window's buttons no longer run over one another (the picture is smaller on a short screen, and the window scrolls when it must). (de99b54)
- ✎ Edit video: ✂ Crop pressed with nothing else changed no longer makes Esc or Cancel ask “Discard your edits?”. (de99b54)
- ✎ Edit, 🗜 Make smaller and 🔄 Convert: once the window says what was made, Ctrl+Z does what it says, closing the window and taking it back. Before, Ctrl+Z did nothing until the window was closed. (de99b54)
- 🗜 Make smaller: after Stop, the button says “Make it” (“Try again” after a failure), not “Make it again”, when nothing was made. (de99b54)
- ✎ Edit image on a moving GIF: closing the window while it saves (Esc, ✕, or Discard) stops the save and changes nothing. Before, the edit was still put in a moment later. The tools, ↶ Undo, ↷ Redo and Reset all (and Ctrl+Z) wait while it saves, so what's saved is what you see, and the question asks Discard or Keep editing. (5c2c231, 67aaf77)
- ✎ Edit image says how big the edited picture came out (“Image edited (original kept): 2.9 MB, was 206 KB”): a moving GIF can come out many times bigger. (5c2c231)
- New, Open… and reopening a recent game ask first (Keep working / Stop it) while a ✎ edit, 🗜 copy or 🔄 conversion is still being made, as ▶ Play does. Before, they stopped it at once, with only a toast to say so. (6591bda)
- The editor header's pill for a ✎ / 🗜 / 🔄 job keeps its Stop in sight in a narrower window (1366 px or less): its words end in “…” instead. (7106315)
- One window, mid-game: 🗜 Make smaller's window opens in the host panel, as 👥 Players and 🔊 Sound do, never over the stage viewers see. (38280aa)
- 🗜: a copy that still comes out too big for the buzzer server (an encoder can go over on a busy picture) says so (“still too big for this buzzer server (1.3 MB; it takes 1.0 MB)”) instead of “Phones get the smaller copy now”. 🗜 again then offers only copies smaller than it: a smaller picture, or only the part the cards play (ticked), their sizes as far over as that one went. Where none can be smaller (a GIF's, or a sound's its cards play all of), it says to add the file from a link instead, and the host panel's line and the checklist offer no 🗜 for it. (38280aa, 9917ad3)
- 🗜 Make smaller with a buzzer server that takes less than 16 MB a file (one you run yourself) picks the biggest size that fits it, not one that's only under 16 MB. (9917ad3)
- Discarding a kept game while its 🤫 cards were still out on phones (the room left open) no longer stops autosave for good (“⚠ Autosave unavailable here”, and a question on closing the tab), nor sends the discarded game's cards back to the phones after a reload. (8f83268)
- Ctrl+S on the pre-game or game screen, or anywhere in an exported game file, no longer opens the browser's own Save page (a copy of the app, not the game): it says what keeps the game (“The game saves itself as you play”, or “This game keeps its progress in this browser by itself”). (8f83268)
- Exported game files: ✎ Rename on the pre-game screen is kept through ◀ Back, ▶ Play again and a rematch, as the players and rules are. (8f83268)
- Exported game files: 🎭 Deal…, 🤫 Send a card…, the cards of a tile or a partner clue, the tiebreaker button, the room's ✕ and the pre-game notes no longer send the host to an editor the file doesn't have. (8f83268)
- Exported game files: after 🚪 Exit, ◀ Back or Start over › Discard, the keys go on from ▶ Play or Resume game instead of the top of the page. In the builder, Discard on a kept game puts them on ▶ Play too. (8f83268)
- Exported game files: ⬇ Download as .brainrot's message reads as one sentence (“… To edit it, open it in Brainrot Games Maker.”). (8f83268)
- Desktop app: ⬆ Update no longer restarts the app by itself when a game was started while it downloaded (the stream went black and the phones lost the host): the button becomes ⟳ Restart into …, for when the game is over. While a ✎ / 🗜 / 🔄 job runs, it asks first. (860a6bd)
- Desktop app: a failed ⬆ Update says why in a message that stays until OK, instead of a toast gone after 5 seconds. During a game it waits for the editor (a toast says so), so nothing pops up over the stage. (860a6bd, 9066c60)
- Desktop app: closing the window while autosave can't write (a full disk, or storage that's blocked) asks first, as a browser tab does, instead of losing the game in progress or the changes since the last Save. Stay keeps it open. (860a6bd, 9066c60)
- Desktop app: Open… › BrainrotSaves says why a save can't be opened (moved since the list was made, or open in another program) instead of nothing. (860a6bd)
- Desktop app: ⚙ Settings' link to the guide for your own buzzer server, and ℹ About's mediabunny and omggif links, open in the browser instead of “Couldn't open the browser”. (860a6bd)
- Desktop app: New, Open… and Recent games say games are kept “on this PC”, not “in this browser”, and a 🪟 card window or the scores window that doesn't open says “Couldn't open the window. Try again.” instead of naming a browser's popups. (860a6bd)
- Desktop app: Open… › BrainrotSaves shows each save's date and size in full (under a long name, such as an autosave's), dated as Recent games are. (860a6bd)
- Desktop app: a game file opened from Explorer during a game says it opens when you go back to the editor, instead of nothing. (860a6bd)
- ℹ About: each 📂 Open folder button tells a screen reader which folder it opens. (860a6bd)
- RPG rounds: players arriving on a screen stand clear of its characters, items, doorways and other objects with a class where there's room, as they keep out of No-go areas, so viewers see those and clicks on the host's stage reach them (not of the object they arrive at, nor of one viewers can't see yet). In the 🗺 Mini quest template the Shopkeeper stands up and to the right, out of the party's starting row: the avatars covered him. (dba880b)
- RPG shops that buy back: a sale never takes a currency past its max. At the max the host is told (“Player 1 can’t carry 🪙2 more Gold (at most 🪙50)”) and the player keeps the item, as with a pile picked up. (1d963c4)
- 📊 Stats & Items: a stat with no color of its own shows the color viewers see on the stats strip (red for a bar or hearts, white for a number) instead of yellow. (1d963c4)
- RPG rounds: screen readers hear where the party is after the minimap's Move here, a doorway's 🚪 Go through (“Party went through Cellar door to Cellar”) and a regroup (G, ⊙, 🤝 Regroup: “Everyone is together in Village”), as after a step. (1d963c4)
- A key held down counts once: a held N no longer runs through every slide and on into the next round on stream, and a held R no longer flashes the answer on and off (nor K, S, T, Space…). The arrows still repeat. (c49ae8a)
- With the keys on the main button in a slides round, or on a round's title card or its categories coming up, Enter does what the button says (as N), instead of nothing or “Select a player first”. (c49ae8a)
- Enter and Space on a button the app put the keys on (when the one that had them went away, or after H twice) no longer press it outside clues. In the Final's wagers, Enter took the show back to the round before; after H, H, Space started a countdown; after the dice were closed, Space put the slide before back instead of pausing the video. (c49ae8a)
- After a player's last item is used up, removed or dropped in an RPG round, the keys go to a button on their card instead of “＋ Item…”, so the next arrow key moves the party instead of giving them an item. Wherever the app moves the keys for you, it no longer puts them on a list or a number box. (c49ae8a)
- One window: with the controls hidden (H), nothing on the stage shows a focus ring on stream until you move the keys yourself (Tab, or the board's arrow keys: then you see which tile Enter opens). (c49ae8a, 1f898f9)
- One window: the host notes of a slides round, the tiebreaker and the Final (once its answer is up: before that they could give it away while the players write) show in the host panel, as a clue's do. They only showed with the audience window open. (c49ae8a, 1f898f9)
- Host notes fields say “off stream, except in a single window” instead of “never shown on stream”: in a single window, the host panel that shows them is on stream. (1f898f9)
- Screen readers hear the buzz order once, as it ends up, never an out-of-date one beside it. (b8239bb)
- Resume game (and testing a round) says so to screen readers and puts the keys on the board or the main button, as Start does. (b8239bb)
- Screen readers hear P then a number (“Bob picks next”), S (“Scores on screen” or “off screen”), T (the countdown starting or pausing) and Shift+T (“+10 s: 24 s left”, or the countdown starting when none is up). (b8239bb, 1f898f9)
- A double-click on the stage is one step: on a tile it opens the clue without also putting its answer on stream, and on the answer (or the round intro's last step) it goes back to the board without opening the tile under the pointer. (aa6aafb)
- One window: a Daily Double wager sent from a phone stays hidden in the host panel once its question is up (“DD 📱”, the Amount box “hidden”, no amount on ＋ Award, − Deduct or ✔ / ✘), until Show wager or until you type an amount over it. Before, viewers saw it as soon as the question showed. (aa6aafb)
- Daily Double: a second Enter right after the one that showed the question (a double press, or Enter on 👁 Reveal answer, where the keys go) no longer gives its player the wager as right before they've answered. It says to press Enter again. (aa6aafb)
- Daily Double: marking its player wrong stops the countdown, as a right answer does, so TIME'S UP no longer goes on stream after they've missed (Ctrl+Z brings the countdown back). (aa6aafb)
- ± Adjust score puts the keys in the Amount box, so you type the points and then pick who gets them. Before, the keys were on Done, and typing 50 selected players instead. (aa6aafb)
- One window: the stage viewers see keeps one size through a board round. A Daily Double's splash holds the host panel to the board's height (its chips and Wager box in sight, the rest scrolls), a round with a video, sound or embed on its clues keeps the media controls' room from the board on, the “Pick who answered” hint takes only the room its row has left (cut short with …), and up to 1100px wide a clue with several question slides shows ◀ Slide and ▦ Done ▶ board as ◀ and ▦ (without the hint), so its row no longer wraps. Before, the stage zoomed down and back up at each of these. (9d02105, a9689a2)
- One window: 📜 Log says “… rolling” for dice or a roll-off until they land on stream, as it says “… spinning” for a wheel. Before, it showed the result (the tiebreaker roll-off's winner too) while the dice still tumbled. (3baea91)
- A tiebreaker win (the roll-off or the clue) settles only the tie it was won in. A score fixed later into a tie with someone who never rolled is a tie again, to settle, instead of the old winner still winning. (3baea91)
- Closing a wheel or dice with its score effect neither confirmed nor skipped (Esc, Close, or a click on the stage) says so first; closing again goes on without it. Before, the effect was dropped without a word, with nothing to undo. (3baea91)
- A wheel or dice tile with no question closed before it spun or rolled (Esc, or ✕ Close) stays on the board, instead of being used up. (3baea91)
- A name cleared in 👥 Players mid-game and left blank goes back to what it was (a new row: “Player N”), so no player plays nameless on stream, on the end screen or in the log. (3baea91)
- 📜 Log › Scores › Undo all on a step for several players (✔ Judge all) gives back the picker it made, and Restore all takes it again, as Undo on one player does. (3baea91)
- Phones: a player (or team) the host took out of the game and put back (Ctrl+Z, or ↩ Restore in 👥 Players) is told so on their phone (“The host put you back in the game. Tap your name.”), instead of still reading “The host took you out of the game.” A buzzer server you run yourself needs deploying again for this. (22790e0)
- Screen readers hear how the game ended: who won, “Tie for first: Ann & Bob”, or “Co-winners: Ann & Bob” when you declare them. Before, they heard only “Game over.” (22790e0)
- The end screen's panel: the tie box and the “… won the tiebreaker” or “Co-winners declared” line no longer sit flush on the buttons under them. (22790e0)
- 🎭 Deals: taking a player out takes only their card off the phones. Their part stays with the deal, so Ctrl+Z or ↩ Restore brings it back (↻ Send again then sends their card), and the counts on stream (“Dealt to 4: Spy ×1, Villager ×3”, “Sent to 4”) never change as someone leaves. Before, their part was lost for good, the counts dropped (in one window telling viewers what part they had), and taking out the only one with a part put the whole deal away. (b5ee721)
- One window: a deal that leaves some players without a part (🧢 Team captain) says only “Sent to N”, never “✓ seen by 1 of 2”, which ticked as a player with a part opened their card. (b5ee721)
- A tile's card for “whoever picked it” stays with the player who picked the tile. Before, a right answer that moved the picker on moved the card's default with it (and “everyone else” swapped too). (b5ee721)
- 🪟 Card window: a partner clue's card shown with 🪟 Show says the part and what to do (“You're the Describer”, “Describe it to Ann: don't say what's on it!”), as a phone does. (b5ee721)
- One window: after 📤 Send of a quick card, 👁 Show is off again, so the next card's words are hidden as they're typed (pressed, the button reads 🙈 Hide). Before, it stayed on and the next secret card was typed in plain view on stream. (5b83e05)
- One window: “Deal a new one?”, “Put the deal away?”, a partner clue's “take it back and send it to Cat?” and “Swap anyway?”, and ↩ Cancel (keep tile)'s “Put the tile back anyway?” are asked in the host panel (the deal's in its 🎭 Deal… menu), as other questions in play are. Left unanswered, ↩ Cancel (keep tile)'s question goes when its tile closes, and gives way to a newer question. Before, a box came up over the stage and dimmed it for viewers. (5b83e05, 26886d3, c13a7c7)
- Without phones, ↩ Cancel (keep tile) asks first when a card for that tile was shown in the 🪟 card window (“Card 1 went to Dan. Put the tile back anyway?”), as it does with phones. Before, the tile went back with no word, though the player had seen its card. (5b83e05)
- 🤫 Send a card…: after 📤 Send, the ✓ line and its 📋 copy for a player with no phone scroll into view, with the keys on them. Before, in one window they sat below the menu's fold (and the keys jumped to the top of the menu as 📤 Send turned grey). (5b83e05, e610789)
- Partner clues: a card given to someone else since it went reads “changed, not sent yet” (before, “changed:”), and the two who played it see “You've had your go on this one” on their phones during a steal, not “You already answered this one” (one of them only described). A buzzer server you run yourself needs deploying again for the phone's line. (5b83e05)
- Phones: once you tick 🔒 Lock seats, a player's “Not you? Change player” warns that they can't get back in until you unlock them (and stops warning once you do). Before, only a phone that saw the seat list after the lock knew. A buzzer server you run yourself needs deploying again for this. (1e5e091)
- In the editor, the “📱 Buzzer room … is still open” bar says Resume game goes back into it when the game in that room is kept to resume. Before, it said ▶ Play, which starts the game over and shows every phone at $0. (1e5e091)
- Phones don't offer “＋ I'm new” once the game has its most players (⚖ Game rules › Most players), and anyone waiting to be let in is told the host isn't taking new players. Before, they waited forever while ✔ Add was greyed out. (1e5e091)
- The host panel's 📱 phones list keeps each player on one line (“✔ joined”, “📵 offline 0:03”, Free seat and ✕ Kick all inside it), a long name cut short instead. Before, rows wrapped onto two to four lines and ✕ Kick was cut off at the right. (1e5e091)
- After a wrong answer or ⏭ Skip, and through Ctrl+Z or Ctrl+Y of a wrong answer, the buzz order stays as they buzzed: those who missed are struck out where they were, the one answering now is in bold, and times stay against the fastest buzz. Before, the one answering jumped to the top, and a player who had missed could read “faster, but arrived late”. A buzzer server you run yourself needs deploying again for this. (1e5e091, 1e62a39)
- A buzzer tie's 🎲 roll leaves the stage once you judge, ⏭ Skip or take → Next in line, instead of covering the question and who's answering until Esc. (1e5e091)
- Teams: the ✕ that takes everyone off a team reads “✕ All”, so it isn't mistaken for the ✕ of the person under it. (1e5e091)
- Teams: after a tie roll, a team's phones read “Tie — your team rolled 2nd”, not “you rolled” (one of them may not have buzzed). A buzzer server you run yourself needs deploying again for this. (1e5e091)
- Enter or Space on a board tile opens it even right after a click on the stage: the guard against double-clicks took it for a second click and did nothing. (18ed1be)
- ＋ Add slide (and ⧉ Duplicate) in a Slides round, the tiebreaker and a Final put the keys in the new slide's text box, as the clue editor's does. Before, they stayed on the button: what you typed went nowhere, and each Space added another empty slide. (ecd091a)
- A mouse wheel over a number box you're typing in (Rows, Categories, a row value, a clue's value or countdown, the host panel's amounts) scrolls the page instead of changing the number. Before, Chrome and Edge changed it a step a tick, and a lower Rows or Categories then deleted clues on the next click. (ecd091a)
- Right-clicking a new category's made-up name (“Category 1”) opens the category menu, not the browser's own. (ecd091a)
- ⭐ Daily Doubles: the hint beside the box says how many Start game places by the checklist's rule, and when the box asks for more than one a category allows (“0 placed (Start places 6 at random: one a category, 6 at most)”). 🔀 Randomize says so when it places fewer (“Placed 6 of 8 Daily Doubles: one a category”), and is greyed at 0 (“Say how many first”), as the partner clues' is. (ecd091a)
- Screen readers: moving to another clue in the clue editor (Ctrl+Enter, Alt+arrows, ◀ Prev / Next ▶) says which tile it's on (“Category 2 $400”). (ecd091a)
- Fewer categories: ↶ Undo and the note name the category removed (“removed “Topic F””), or say how many weren't empty, instead of “removed 1 with clues in” for one that had only its name. A made-up “New category” counts as empty. (ecd091a)
- A round with its name cleared: the clue editor's and 🖼 Board images' headers show the name it plays under (“Round 2”), as its tab does, and a Slides round's name box suggests that name instead of “Introduction”. (ecd091a)
- 📥 Import clues › Fill empty tiles keeps each category's clues in value order when the sheet's values aren't the board's rows (a 100–500 sheet on a $200–$1,000 board came out $200, $400, $100, $300, $500), and on a board with nothing on it yet the rows take the sheet's values, as Replace the board does. The preview shows each imported tile's value with its question. (1f3cbdd)
- 📥 Import clues reads “1.000” as one thousand (a CSV from where a comma is the decimal mark), and a value with its currency sign after it (“200 €”). (1f3cbdd)
- 📥 Import clues reads header rows as sheets word them (“Point Value”, “Clue Text”, “Correct Answer”, “Correct Response”, “Category Name”…), and says before you import when none of the clues found has an answer (“is there an “Answer” column?”). (1f3cbdd)
- A whole sheet (several categories) pasted on a category's name opens 📥 Import clues with it, instead of putting every category's clues in that one column. A column pasted there says what it did once, in the note at the bottom (with “N didn’t fit: add rows first”), not in a toast over it too. (1f3cbdd)
- 📥 Import clues opens with the keys in its paste box, so Ctrl+V pastes the cells copied at once. (1f3cbdd)
- A CSV or TSV file dropped on 📥 Import clues is read in, as Choose file… does. Dropped elsewhere in the editor, the note says where a sheet of clues goes. (1f3cbdd)
- With the browser's storage blocked or full from the start (a private window, blocked site data), the first screen says your game isn't being kept and to 💾 Save it to a file before you close the tab, instead of “Your game is kept in this browser as you work”. (5b999de)
- The checklist says what a finished board's notes are (“Jeopardy!: 1 Daily Double and 1 partner clue not placed yet (Start game places them)”, with “· 1 more note” when there are others), not “0 things to fix”. (5b999de, 28e8855)
- The checklist's “deleted file still used” line names where (“on Introduction › Slide 1 › Image”) and goes there, instead of to an empty 🖼 Media page, and says the delete can be undone in 🕘 History. (5b999de)
- 🤫 Cards and 🎡 Wheels, Dice & Deals: deleting the card (or wheel, dice or deal) that's open opens the one now in its place, or the one before, and deleted from the list (Delete, or its menu) that one's row takes the keys. Before, the first card opened and took them, so a second Delete deleted it. (5b999de)
- In the clue editor, a choice in a slide's right-click menu (or Shift+F10's: Bring to front, 🔒 Lock, Duplicate, 📋 Copy, Hide while editing…) leaves the keys on the slide, so Delete deletes the item and Enter edits the selected text box. Before, they went to 🅣 Text: Delete did nothing and Enter added a text box. (c0d9175)
- A small item or a thin line on a slide drawn small (a laptop's clue editor) moves when you drag it by its middle: on a short side its handles sit outside it. Before, they covered it, so a drag resized it. (c0d9175)
- A video, or a YouTube, Google Drive or Streamable link, added to a slide goes beside its question, or moves the question into a band under it, as a picture does. Before, it landed in the middle and hid the question. A new 🅣 Text box starts low on the slide, under where a question's words usually are, not on them, and each one after it (added or pasted) steps across, wholly on the slide. (c0d9175, 3033287)
- Right-click › Paste here near the slide's edge puts the pasted items wholly on the slide, as a drop does (they hung mostly off it, with handles out of reach). (c0d9175)
- The Layers list scrolls to the item picked on the slide (a click, or Tab), so its row shows. (c0d9175)
- ✏ Draw a line draws in white as you drag, the color the line is saved in (it showed yellow, then turned white). (c0d9175)
- ↶ Undo and 🕘 History name slide items' settings as the panel does: “Changed stop at of video “clip.webm””, start at, start muted, speaker icon, autoplay, thickness, border (a line's color), corners, type, all caps (they said “end at”, “stroke width”, “radius”…). ↺ Reset background says “Reset the slide background”, and items pasted from another game are named by their file (“Pasted image “face.png”” instead of “Image”). (1bc34f7)
- A Slides round's “Use this style elsewhere” offers “The other slides in this round” (and the whole game's), not questions and answers it doesn't have. (1bc34f7)
- A font uploaded from a text box's ＋ says “Font added and used for this text box”, as it already is, not “pick it from the Font list”. (1bc34f7)
- A text box's style buttons wrap by whole groups (B I U AA, left/center/right, top/middle/bottom), so ⤓ no longer sits alone on a second line in the clue editor. (1bc34f7)
- Pastel (any light theme): a score below zero is white on its dark red band with a black shadow, as on dark themes. Before, it had a pale copy of itself beside it. (5c3d760)
- The 🎨 Theme page's preview, 📂 Import theme…'s and 🖼 Board images' show the board as the stream does, without the host's ⭐ / 🤝 / ✍ tile badges. (5c3d760)
- Light themes: a 🤝 partner clue's card for a blank question shows its category in the theme's slide text color (it was white on Pastel's pink), and the Starting soon words get the theme's own shadow, not a hard black one. (5c3d760)
- 🎨 Theme previews the board when the round last open was a Slides, RPG or board-game round, so changes to tiles and categories show (it stayed on that round's slide). (5c3d760)
- With a Chroma green or magenta Stage background, Lines around tiles and Background gradient say they don't show, as Used tiles does. (5c3d760)
- 💾 Save to my themes of a theme file with pictures or fonts says how to bring them in (📂 Import the file again and 🎨 Use in this game; using the saved theme doesn't), and ⬇ Export theme says why each file was left out (only big ones are “too big”). (5c3d760)
- ↶ Undo and 🕘 History name theme fonts as the font lists do (“Theme: category font Bebas Neue”, “Theme: value font Pixel Party (uploaded)”), not by their CSS or a file's id. (5c3d760)
- A long saved theme name is cut short with … on the save bar's button instead of running past it, and a copy's suggested name stays different from it (“… 2” within the 60 characters). (5c3d760)
- Screen readers: 📂 Import theme…'s and ⌨ Paste theme code…'s preview is skipped (it read out made-up tiles and players), and 🔊 Sounds' volume sliders say “30%”, not “0.3”. (5c3d760)
- 💾 Save as new theme… says the theme is kept in this browser (on this computer in the desktop app), as the rest of the page does. (5c3d760)
- ℹ About, in a browser, says where your games are kept as it is: in Chrome and Edge every copy of the app opened from a file shares one storage (another browser starts empty), and with phone buzzers what the phones show and send, and 🤫 cards' files, go through the buzzer server. It said nothing was uploaded, and that a copy in another folder starts empty. (89acedf)
- Exit › Keep & leave in the middle of a show (to fix a clue in the editor): the audience window shows the cover card (“Be right back”, or your own cover text, with the banner and the join code) until you resume, and the bar over the editor says so. It showed the game's title and “Starting soon…”. ▶ Next game… and a finished game still show Starting soon. (647420e)
- The stage's entrances now play, in the audience window and in one window: a clue zooms in from its tile as it opens, the Daily Double and 🤝 PARTNER UP! splashes zoom in, so does the round's title card at the start, the board fades back in after a clue, the Final's steps and the first slide of a Slides round or the tiebreaker fade in, the first spotlit player in the Final's reveals flies in, and the end screen's places fly in from last to first. Hiding the answer again (R, R) or going back to the first slide brings the question back quietly, instead of zooming it in from nothing. ⚙ Settings › Reduce motion on stream still turns them off, and the editor's previews come up still. (8f2f6ee)
- The audience window draws each step as one picture, as your own copy does: a question whose countdown starts with it (every Final question) no longer shrinks under the clock just after it comes up, an answer no longer grows in from smaller, and a wheel or dice tile's question no longer shows for a moment before its wheel. (c62f544)
- One window: a tile or score plate under your mouse keeps its theme color on stream (a tile just a little brighter). It turned the app's flat grey, with the value still on it. (38d1233)
- The audience window hides the cursor over the board and the score plates too once the mouse is still, so OBS's Window Capture doesn't show a hand or an arrow there. In one window with the controls hidden (H), the cursor over the stage goes while the mouse is still, and comes back when it moves. (38d1233)
- The ▭ scores window: the plates stay where they are when a countdown starts or stops (with more players than fit beside the clock, they still make room for it), and the Final's ✔ for each wager that's in shows there too, as on the stage. (38d1233)
- Board games: a new turn starts with an empty Amount box, so Enter with a player picked and a count waiting moves them, as ▶ Move says, instead of giving them points typed on an earlier turn (or a space's question's). Points typed on the turn itself stay, for giving them to several players in a row. (d80cd3e)
- Board games: Enter while a space's question is up judges whoever answered, as on a clue (“Select a player first” until you pick them; Shift+Enter for wrong). It said “Moved this turn: N for the next turn” and gave nobody the points. On the next turn, with the question still up, Enter moves the next player, as the main button says. (d80cd3e, ea97b40)
- Board games that move one space a turn: until the move is made, the main button is the way on (→ Space 2, Enter), or 🔀 Pick a way at a fork, and Enter at a fork says which ways there are. The main button was Next turn ▶ from the start of the turn, and Enter at a fork said “Select a player first”. (d80cd3e)
- Board games: under the round's title card, the host panel's 🎲 Roll, ▶ Move and → buttons say to start the round first, as D and Enter do. The dice rolled over the title card, and the token moved where nobody could see it, using up the turn. (d80cd3e)
- One window: a secret space nobody has revealed yet is “?” in the host panel, its toasts and the 📜 Log (“Landed on ? (secret)”, the → buttons, a fork's “which way?”), as on the board, until 👁 Reveal space, however a player gets there: a move, a space's or an item's button (“Back 3 spaces”, a Send to), a token dragged onto it, 📍 Send to. A space's own card and the Spaces… and Send to lists still name it for you. With an audience window you still see its name everywhere. (d80cd3e, ea97b40)
- Board games: the buttons of the space someone passed or landed on, in the host panel, name the space in the 📜 Log (“+$200 (Player 1) · Start: +$200”) and in their toast, as the space's card does. The log said “+$200 (Player 1) · +$200”, not where the points came from. (d80cd3e, 7419122)
- The “Race to the finish” template names Start and Finish on the board, Finish with a 🏆, and landing on Finish offers +500 for the first one there (its note says the most points wins the game). Finish looked just like Start, and reaching it won nothing: the end screen crowned the points leader, or called a tie. (cbb1049)
- The “20-space loop” template has 8 spaces along the top and bottom and 2 down each side, so the names Bonus, Nap time and Go back no longer sit under the next space, and a token on a side space is no longer drawn over the space above it. (cbb1049)
- Board games: Move by › ＋ Add wheel… makes a wheel of 1 to 6, so a spin moves as far as its slice says. It made “Option 1” to “Option 4”. (cbb1049)
- Team games, a 🤝 partner clue the picking team plays itself: until its describer is picked, PARTNER UP! on stream says “Red · its own team!”, and the host's tag “🤝 Red · its own team”. They said “Solo!”, though the team's phones said “Your team plays this one!”. (6e30318)
- Phones in a team game: a screen reader hears a card sent to that one person (a 🧢 Team captain's, a describer's) as “A card only you can see”, as its heading says, not “only your team can see”. (6e30318)
- The pre-game 👥 Teams list: deleting a team people are on says they pick a team again (“Deleted Les Incroyables: its 2 people pick a team again”), since ↶ Undo brings back the team, not its people. (6e30318)
- The 👥 Teams list says team where it said player: “⚠ Teams share a name…” (with no initial to add), “Another team already has that color”, “The game needs at least one team”, its moves in ↶ Undo and 🕘 History, and what a screen reader hears for a row with no name. (6e30318)
- Phones in a team game: a screen reader hears “Al is answering for your team.” as one sentence, not “Al is answering. for your team.”. (6e30318)
- The answers box has a space before who sent an answer (“A · Paris · Al”) and before the choice a typed answer names (“= B”), the Final's too. (6e30318)
- The 📱 card's options that Teams turns off (new players joining from their phone, players picking their color) look greyed, as disabled buttons do. (6e30318)

## 2026-10-22

### Added

- Final: with phone buzzers, players type their answer on their phone once the question shows (on a team, anyone on it), and can change it until you show the answer. Only you see the answers (in one window, not until you reveal each one, or open the audience window to read them first). In the reveals, N puts the spotlit player's answer on stream, then C / X judges them and shows their wager, as on TV; players without a phone answer out loud as before. “✍ Players type their answers on their phones” in the Final's editor (on unless you untick it) goes back to answers on paper. During the question the stream shows “✍ Answers on phones” and who has answered, never what. A buzzer server too old for ✍ Everyone answers can't take them either: players answer out loud, and the host panel says so. (6db232b, f82271c)
- Multiple choice on ✍ Everyone answers clues: ＋ Multiple choice under ✍ in the clue editor gives the clue choices (A to D to start; 2 to 6, up to 80 characters each), and ✔ Right marks the right one. Players tap theirs on their phone (A–F on a computer) and can change it until you show the answer. Once the answer is up, “✔ Judge all: B is right” marks everyone at once, as one Ctrl+Z step (or judge each as before). Only you see who picked what and how many picked each (in one window, once the answer is up). The checklist warns of an empty choice, only one, or two the same, and Find finds the choices' words. A buzzer server you run yourself needs deploying again for the buttons; until then phones get the answer box, and a typed letter or the choice's words count as that choice. (c92ac11, a5ce9c3, e2aa3b1)
- Multiple choice in the Final: under “✍ Players type their answers on their phones” in its editor, the same choices as a ✍ clue's go on phones with the question, and each player's pick shows in their reveal (“B · Stockholm”, on stream too), with a note in the host panel saying whether it's the one marked ✔ Right. The checklist and Find cover them too. (9a5005c)
- Multiple choice on stream: a ✍ clue's or a Final's choices show under the question (the slide is drawn a little smaller to make room, and the caption, slide dots and score pops sit above them), and the one marked ✔ Right lights up with the answer (in blue on a green stage background, so OBS's Chroma Key doesn't make it see-through). Without phone buzzers the choices still show, and players say the letter (the checklist says so). (efe7587, c4a99a4)

### Changed

- Phones show a long question better: it takes the room between the top of the screen and the buzzer (or the answer box), its text gets smaller to fit, down to a size still easy to read, and past that it scrolls, with a faded edge and ▼ More (▲ Top at the end). Past three lines it's left-aligned, its line breaks stay (“A) … B) …” each on its own line, without the slide's blank lines), and a long link or word wraps instead of running off the side. The category and value sit above it and no longer scroll away. A player keeps their place in it as BUZZ! lights up, and with the keyboard up the question stays above the answer box and Send stays in sight. A screen reader says the question once as the answer box opens, not again with each “✔ Sent”. (50e4457, 3e8cced)

### Fixed

- Phone wagers: while the host ignores the limits (the default), the wager box says "No limit" instead of a max. A player at $0 or below was told "Max $0" though any amount is taken. (0cdf24a)
- Phones get up to 1,000 characters of a question (500 before), ending in “…” when cut: the end of a long question, where the actual question usually is, was lost. (50e4457)
- On a computer, the phone page no longer says “Press Space to buzz” under “Wager locked” or “… is answering · Daily Double”, when nothing buzzes. (50e4457)
- After 🔁 Rematch in the same buzzer room, a ✍ Everyone answers clue no longer shows a phone the answer it sent in the last game (“✔ Sent: …”) while the host panel says “waiting…”: each game's answers are its own. (9a2769c)
- With a green stage background (for OBS's Chroma Key), the Final's ✔ CORRECT and the ✔ over a plate once that player's wager is in are blue instead of green: OBS made their green see-through. (c4a99a4)

## 2026-10-18

### Added
- A video or sound this browser can't play is noticed as soon as it's added: a note at the top of the editor says why, and 🔄 Convert puts a copy that plays in its place, everywhere it's used (on stream too). It's quick, with nothing lost, when only the file type was the trouble (an MKV, or an .mts whose sound plays here; a camcorder's .mts usually loses its Dolby Digital sound); otherwise it's made again, with a window that says what it becomes and about how big first, progress and Stop. When its sound is Dolby Digital or DTS, which this browser can't read, it says so and offers the picture without the sound. Several files added at once get one note (saying whether they won't play or play without their sound) and one window, a step each. 🖼 Media's cards, a slide item's panel and the checklist offer 🔄 too, and a file used on a 🤫 card that phones can't open (an MKV, a MOV) can be repackaged for them with ↻, in 🖼 Media or the 📱 preview. Camcorder .mts and .m2ts files can be added now. Ctrl+Z puts the old file back. (c058619, b236550)
- ✎ Edit… on a video or sound in 🖼 Media (or ✎ Edit video… in a slide item's panel and its right-click menu): trim it to the part you want, and crop or shrink a video (1080p, 720p, 480p, 360p), with a preview, the size it will come out at, progress and Stop. Every place that uses the file shows the edited one, on stream too, and slide items' Start at / Stop at move with the trim so they play the same moments (it says first which items play only a part you cut out). Trimming an MP4 or a sound keeps its quality, and a WebM can be trimmed quickly from the nearest point where it can be cut as it is. Save as a new file keeps the original too, Only this item edits it for one slide item, and a 🤫 card's file can get its smaller copy for phones made again. Ctrl+Z puts the old file back. (9f529b3, b236550)
- 🗜 Make smaller in play too, for the files of the cards in the game: on the host panel's line about a 🤫 card's files that are big for phones or too big for the buzzer server, on the pre-game checklist's line about one (or about a file phones can't play), and beside each such file in the two-window host column. The copy goes into the game being played and into the editor's (the pre-game screen's Ctrl+Z takes it back), and a card already out switches over to it. In one window its window names no file and shows no preview. It warns that the stream may stutter while it works (it's best done in the editor before the show), and uses the computer's graphics chip where it can. (7886a85, b236550)
- 🗜 Make a smaller copy for phones (on a GIF's card in 🖼 Media, or 🗜 in the 📱 preview and the checklist for a big one) turns a 🤫 card's GIF into a small looping video that phones get and show like the GIF (with ▶ Play on a phone set to reduce motion, or one that won't start a video by itself), while the show keeps the GIF. A buzzer server you run yourself needs deploying again for this; until then phones get the GIF itself. Where the browser can make an MP4 (H.264), the copy is one every phone plays; elsewhere (Chrome on Linux, for one) it makes a WebM, which some iPhones may not play, and says so. It's made in the background (the header shows how far it got, with Stop; ▶ Play and closing the app ask first), and Ctrl+Z takes it back. ℹ About names the code it's made with (mediabunny and omggif) and their licenses. (1dee35d, a7eeac3, 7670d00)
- 🗜 also makes smaller copies of videos and sounds for phones (720p, 480p or 360p, or only the part the cards play), and copies phones can play of files they can't (a .mov, a FLAC: "🗜 Make a copy phones can play" in the 📱 preview and the checklist). 🖼 Media's "🗜 2 files are big for phones: make smaller copies…" makes them all at once, one Ctrl+Z step each. Where the browser makes no AAC, a sound's copy is an OGG (Opus), which some iPhones may not play, and the window says so. (f851dc7, a7eeac3)
- On a buzzer server that takes 🤫 card files over 16 MB, such a file gets a note instead of being turned away: the editor's 📱 preview and checklist, and the host panel (counted, never named), say phones on mobile data may wait a while for it (WiFi or a computer is fine). Only a file over the server's own limit is too big ("too big for the buzzer server"), and only those are on the pre-game screen's list. (8caed91)
- Uploading a 🤫 card's file shows how far it got (“uploading 1 of 2 (34%)…”), and a phone shows how much of a big file has come (“🎞 Video coming… 40%”). (8caed91)

### Changed
- ✎ Edit's 📐 Size takes a percent too (type it beside 1080p, 720p, 480p and 360p), for a video of any shape, and says the size in pixels it comes out at, whichever is picked. (fe778af)
- The buzzer server takes 🤫 card files up to 90 MB each (16 MB before), 900 MB a room (64 MB before) and 4,000 MB in any 24 hours (2,000 MB a day before), just under what Cloudflare's free plan allows; until a buzzer server has said what it takes, the editor goes by these too. buzzer/measure-files.mjs now tries 16, 48 and 90 MB files and says how much of the budget it uses. (8b01b7f)
- The buzzer server counts its budget for 🤫 card files over any 24 hours instead of by UTC day, and deletes a file 20 hours after its upload began even if a card still uses it (the app puts it up again), and stops an upload still going an hour after it began (the app tries again), so the files it keeps can never fill its storage. Turned away for the budget, a host is told about when to try again (“try again in about 5 hours”) instead of “try again tomorrow”. (3ea2144, 1131d29)
- A 🤫 card's file stops uploading as soon as its card is taken back; a file the buzzer room already holds isn't uploaded again; one that stops moving for a minute, or that the buzzer room turned away while it took another (from a second window, say), is tried again; and a file over 16 MB that didn't get through is tried again once on its own (a smaller one still three times). (8caed91, 514f0cd)
- The app asks the buzzer server how big a 🤫 card file it takes (in the editor too, before any room is open) instead of assuming 16 MB: a server you run yourself sets it in buzzer/wrangler.jsonc (FILE_MB a file, ROOM_FILES_MB a room's files together), and the 📱 preview, the checklist and the uploads go by its number. An older server is taken as 16 MB a file and 64 MB a room. ⚙ Settings › Buzzer server › Test says what it takes, and a file over the limit is turned away with "Too big for the buzzer server (90 MB at most)". (8fff059, 8b01b7f, f473243)
- The buzzer server stores a 🤫 card's file a 1 MB piece at a time as it arrives, and sends it to phones a piece at a time, so a big file takes no more of its memory than a small one. An upload cut off partway (the room closed, or the server restarted) leaves nothing behind, and a phone fetches a card's files two at a time, so on a slow line the first ones come sooner. A room sends 24 files at once (more wait their turn), 4 at most to one phone, and ends a download whose phone has taken nothing of it for 5 minutes, so one player, or phones gone to sleep, can't hold up everyone else's. (2eface4, fb841c6)

### Fixed
- 🗜 Make a copy phones can play on a 🤫 card's video whose sound this browser can't read (an MKV with Dolby Digital sound) makes the copy without its sound, and says so, instead of refusing. (14d2cc7)
- 🖼 Media and the checklist now find out whether a video or sound really plays in this browser, from what's inside it: an MKV or MOV this browser plays is no longer called “may not play”, one that won't play says “⚠ won't play here” (point at it to see why, and what to do: an iPhone's HEVC video, say), and a video whose sound won't play here (Dolby Digital or DTS, in most browsers) is named as playing without its sound. A file the app can't read is still called “may not play”, as before. (019236f, b236550)
- A window open over the editor, such as 🗜 Make smaller's, keeps the editor under it out of reach: once the game changed while it was open (a copy made, so History's count went up), clicks and keys could reach the editor under the window. (b236550)
- 🎨 Edit image on a moving GIF keeps it moving: the edits (crop, turn, size, filters, drawing, captions, stickers) go on every frame, and it's saved as a GIF again, each frame as long as before and looping as it did. Before, it became a still picture. 🖼 Media › Replace… with another moving GIF does the edits again on each of its frames too. (4e05459)
- A phone whose download of a 🤫 card's picture, video or sound broke off partway tries again, instead of saying it won't come. (2eface4, 68b1694)

## 2026-10-17

### Added
- A board game that moves by a wheel whose slices name no number (“One”, “Lose a turn”) says why a spin fills in nothing: Move by in the editor and the checklist warn about it (name the slices “3”, “Move 3”, “Back 2”), and in play the host is told to type the steps once it lands. (bcfdd8a)
- The editor's checklist notes a board-game space so near the top of the board that the turn banner, the win notes or a zone's label can cover it on stream (near the bottom, when the scores are at the top), and says to move it down (or up) a little. (4f6fdd9)
- 🎨 Theme › Fonts › Your own font file: ＋ Category names… or ＋ Values & scores… uploads a .ttf, .otf or .woff font (or picks one already in the game, or takes one dropped on the button) and puts it on the board. From then on it's in every font list there, Clue text's too. Until now a font could only be added from the slide editor or 🖼 Media, and the Theme page didn't say so. (deb5e1f)
- With a chroma-key Stage background (🎨 Theme › Board), the Theme page and the pre-game screen name the theme's colors OBS's Chroma Key would make see-through on stream, worked out as OBS does at its default settings: Brainrot Neon's green values (and its cyan category names) on the green key, its tiles and glow on the magenta one, or Classic's blue tiles on magenta. The pre-game screen names only the colors the game shows (with no Jeopardy board, not the category names, the glow or the board's other looks). Both suggest the other key only when it would leave every color alone, the players' too on the pre-game screen, where the note about a player's color close to the key no longer suggests a key that would take out the theme's colors. (009d00d, de79cae)
- 🎭 Deal… warns before 📤 Send when the deal's cards would fill the phones (they hold 8 cards at once, all phones together, so a deal to 8 players fills them): until you take its cards back, or the round ends, no other 🤫 card could reach a phone, a partner clue's included. (175d51c)

### Changed
- The buzzer server streams a 🤫 card's pictures, videos and sounds through to its room instead of reading and copying each file first, so its front end does far less work per file: on Cloudflare's free plan, a 2–4 MB upload took 3 to 5 times the 10 ms of CPU a request gets. buzzer/measure-files.mjs measures what files cost on your own server (buzzer/README.md, "Card files"). (994cdf9)
- The buzzer server has Cloudflare's Workers Logs on, so its dashboard lists each request's own CPU time (the room's work included), with the query strings of addresses left out so a room's host token is never logged; buzzer/measure-files.mjs can then send a request every few seconds instead of one a minute. (665a11e)
- The buzzer server's room reads an uploaded 🤫 card file a whole 1 MB piece at a time instead of in network-sized bits, which took it about 20 ms of CPU a MB. buzzer/measure-files.mjs --analytics reads each request's CPU time from Cloudflare's analytics itself. (6e5628e)
- A 🤫 card's own pictures, GIFs, videos and sounds can be up to 16 MB each on the phones (4 MB before: about half a minute or more of phone video instead of 10–15 seconds), a buzzer room holds 64 MB of them (16 MB before), and the buzzer server takes 2,000 MB of them a day by default (300 MB before). buzzer/README.md has what a file costs the server. (189a131)

### Fixed
- ⚙ Settings › Buzzer server: an address typed without its https:// (as Cloudflare's dashboard shows it, like buzz.example.workers.dev) is kept with it, and one saved that way before works too. Starting a room with it used to fail with only "Couldn’t reach the buzzer server". One typed with HTTPS:// in capitals is kept in small letters, so Test takes it. (52b47e3, 8671771)
- 🎨 Theme › Colors › Used tiles says “(not shown: Played tiles is Dimmed)” (or Hidden) while Tiles › Played tiles doesn't use it: changing it there seemed to do nothing. It can still be set, for when Played tiles goes back to Used-tile color. (d7faea3)
- 🎨 Theme: unticking Tile glow, Line under them, Alternate colors or a gradient (Background, Tiles, Categories) for a moment and ticking it again brings back the color it had, instead of starting over from pink, black or a shade of the first color. (36d10b3, 167a900)
- With phone buzzer Teams on, the pre-game screen says teams throughout: “Add teams to start” by Start game (and in its tip and the Ctrl+Enter note), ⚖ Game rules (“8 teams at most”, Most teams, Team who gets points picks next, the number keys pick teams), Raise Most teams, and 🔒 Lock seats (people already on a team can come back). (3212405)
- With phone buzzer Teams on, the built-in 🎯 wheel is “Pick a team”: viewers no longer see “Pick a player” over a wheel of teams. It's called that wherever it spins (🎡 Wheel, a wheel tile, Spin another wheel, a button, a board space's ▶ Start, ▶ Run all or ▶ Run its landing actions, an RPG item used), and in the roll log. (321cbcb, e743683)
- Teams: nobody can join a team under a team's name (“Sharks” on the Jets, whose buzz read as “Sharks (Jets) buzzed”): the phone says a team or someone in the game already has that name. (fcf5348)
- A team game with 24 phones on teams (the most a buzzer room holds): the next person to join a team is told on their phone that the game is full until someone leaves, instead of going back to the name form with no message, and the host's “Room full” note says so instead of promising it sorts itself out. With Teams ticked, the 📱 card says up to 24 phones can be in the room. (9ed0a5c)
- A buzzer room kept for the next game (▶ Next game…, Exit › Keep & leave) keeps its teams: playing another game in it, or reloading the page with another game in the editor, no longer turns Teams off and sends every phone back to “Tap your name”. ▶ Play's question and the bar over the editor count the room's teams, and the button reads Keep room & teams. The game you keep it for gets Buzzer mode, Teams and the room's players in the editor too (one step there, which Undo takes back), so they stay through Ctrl+Z on the pre-game screen (it turned Teams off and emptied the list) and Resume with my edits (offered with nothing edited, it sent every phone back mid-game), and the players stay with that game once the room is closed. (6dcdc22, 7430ddf)
- Ctrl+Z on the pre-game screen takes back only the change it undoes: going back into a buzzer room left open with sample players or teams in it, undoing a rule no longer takes them off the list (and their phones back to picking again). (a55deae)
- A board game's backdrop or off-board zone, or an RPG screen, with its background reset (↺ Reset background): the slide editor shows the color viewers will see (the board's green, the zone's purple, the screen's green) instead of the theme's tile color, and white words stay white there as on stream. The button no longer says it goes back to the theme's background. (e892a46)
- Space and M (and ← →) go to a slide's sound or video before a looping, muted video such as a GIF: on a clue with a GIF they used to pause the GIF or unmute it, and the sound never started. (eead443)
- ▶ (or Space, or a click) on a video or sound stopped at its Stop at plays it again from its start: each press used to play a moment of the part after the cut, and never replay it. (eead443)
- A video, sound or YouTube video that plays by itself waits for its entrance animation's Delay: it starts as it shows, instead of at once while it was still hidden (viewers heard it before seeing anything, and missed the start of the picture). It waits again if its slide comes back (the answer shown and hidden), or the audience window reloads, before it has shown. (e2a1004, db7fdcd)
- After leaving a game mid-clue, the slide editor's ▶ Preview of that clue plays its video or sound from the start, and so does ↻ Replay, while Resume game still picks it up where the game left it: the preview used to pick it up there, and once it had ended it stayed stuck on its end, even on stream after Resume game. (52b2aeb, d9f84a2)
- Opening the 📺 audience window while a clue's video or sound is playing in one window: your copy stays silent when you mute and unmute it (🔇 🔈 or M), instead of playing along with the audience window's, out of step. Closing the audience window mid-clue: the clip you now hear keeps its media controls row, and Space and M still work on it. (016d841)
- On a board game's board, the name of a space near the left or right edge moves in to stay on the board, in the editor and on stream (a long one was cut off at the edge). (67c2ae3)
- A board-game player sent back exactly onto Start (by a “Back 3” space, or ◀ Back) is no longer offered Start's “when passed” buttons, as one sent back past it never was; a Start they passed earlier in the turn is still offered. (b620a83)
- A board space's buttons (💯 score, 📊 stat, 🎒 item, 📍 Send to…) said "Host picks who" in their Who box, though they always go to the player they're for: whoever landed there or passes it (or the players picked on the space's card). The box now says "Whoever landed there" or "Whoever passes it"; to have the host pick, choose "Selected players". (89e6833)
- Board games that move by saved dice with faces of their own move by what a face says: one reading “Back 2” moves the player back 2, as viewers see, instead of forward 5 (its place on the die). A face with no number still moves by its place. A face or a movement wheel's slice saying “Move back 2”, “Go back 2” or “◀ 2” moves back too (a slice like that used to move forward 2). (1b65c97, bff1f55)
- Deleting a fork space, in the editor or with ✎ Edit board in play, no longer cuts the path there (players coming from Start used to stop at the space before it for good): the space before it now leads everywhere the fork did, as deleting any other space joins the path up over it. (c387461)
- Phones and the 🪟 card window show a 🤝 partner clue's cards on top, newest first like any other card: they used to land under older ones (a 🎭 deal's part, a card from 🤫 Send a card…), often below the bottom of a phone's screen. A card sent again with ↻ moves to the top too. (d8b0a57)
- With no phones getting cards, 🪟 Show (in 🤫 Send a card…, a tile's cards and a partner clue's) no longer stops at 8 cards out, saying "8 cards are out on the phones": that limit is the buzzer room's, and the 🪟 card window has none. After a 🎭 deal to 8 or more players, the card window works again. If the phones join later with more than 8 cards out, a card that can't go says how many are out and how many to ✖ take back (it said "8 cards are out on the phones: ✖ Take one back first", and still did after you had). (3f8db3d, 7ea4774)
- When the phones have no room for a partner clue's cards (📤 Send and start, a card going to two parts, a new partner's 📤 Send changes), the reason now counts right: how many cards are out, how many this sends and how many to ✖ take back (it always said "8 cards are out" and "take back another one", even with 7 out and 3 to send). It also says how many of those out are the 🎭 deal's and how many the partner clue's, so you know where to take them back, and so does a deal's 📤 Send. The 🎭 deal panel says the phones hold 8 cards at once all together, not 8 each. (4267864)
- When the phones are full, a tile's cards and a 🤝 partner clue's Distribute list now say why in an orange line under the cards, as 🤫 Send a card… and 🎭 Deal… do: before, their 📤 Send (and 📤 Send and start, or a partner card's 📤 Send changes) only went grey, with the reason in a tooltip. (367bce1, 5407035)
- 🤫 Send a card… to a player with no phone here: after 📤 Send, the line under it says so ("📵 Eve has no phone here: copy it to them") and has its own 📋 Copy words (and 📋 Copy picture) for them. With no phones at all, 🪟 Show does the same for the players it didn't show the card to ("copy it to Ann"). A quick card's words are cleared once it goes, so the dialog's 📋 Copy words used to be greyed just when it told you to copy it; now the 📵 line above shows only while the card has something on it, and the greyed 📋 Copy words makes way for the one under 📤 Send. (614e5f4, 1bf518c)
- The host panel's buttons and its Amount box keep one height whatever fonts the computer has: on some computers ＋ Award's ＋ is drawn in a taller font, so the panel's row grew when a clue opened and the stage got a little smaller from the board to each clue. (788eebf)
- With a chroma-key Stage background, the pre-game screen also names the colors of board-game and RPG rounds OBS would make see-through, in a note of its own that says to change them in their round's editor: a board game's backdrop (a new board's green, mostly gone on a green key), its spaces (the green and cyan ones on green; the red, purple and magenta ones on magenta) and off-board zones (purple, partly gone on magenta), and RPG screens (green as they come). The notes, and the Theme page, no longer suggest the other key when it would take these out: Classic on magenta with a board game no longer says "or a green key". (6adabb1)
- With a chroma-key Stage background, the Daily Double splash turns green on a magenta key (its pink and purple were see-through there), and 🤝 PARTNER UP! turns pink and purple on a green key (its greens were), so OBS no longer punches a hole in the middle of the stage on each one. (85ad183)
- The chroma-key notes (🎨 Theme and the pre-game screen) no longer name Tile glow or Border color when its size is 0, where it doesn't show (it also kept the other key from being offered), and they name a Tile or Category gradient whose middle OBS would make see-through, though both its colors are clear of the key (orange to blue on magenta). (85ad183)
- With a chroma-key Stage background, the pre-game note about a player's color close to the key now works it out as OBS does, as the theme's note does: it warns about the palette's red (the first player's color) on a magenta key and its yellow on a green one, which OBS makes see-through, and no longer suggests the other key when it would take a player's red or yellow out. (8977cdd)
- With phone buzzer Teams on, a button that spins the 🎯 wheel reads “Spin Pick a team”, as the wheel on stream does, and so does what the host is told when it's pressed: a board space's buttons (as it's landed on or passed, and on its card, ▶ Start too), an RPG object's or item's, and a wheel slice's or a die face's. They said “Spin Pick a player”. (627325e)
- A buzzer room kept for another game: after ◀ Back to editor, Ctrl+Z there takes back the step ▶ Play made for the room (Buzzer mode, Teams and its players) without closing the room, so the phones stay in it (they were told the game is over, and Ctrl+Y couldn't bring them back). Ctrl+Y puts the step back, and ▶ Play goes back into the room. Undoing your own Buzzer mode step still closes the room, as turning it off does. (869938a, 61bd04d)
- After leaving a game mid-clue, opening 🎨 Theme (or its 📂 Import theme…) or 🖼 Board images… no longer makes Resume game start the clue's video or sound again from 0:00, playing: it's paused where the game left it, as after the slide editor's ▶ Preview. (3a8c5fd)
- The buzzer server no longer counts every card file a phone fetches as an error in Cloudflare's dashboard ("client disconnected"), as it did in 2.22.0, though the phone got all of it. (6e5628e)

## 2026-10-16

### Added
- 🎭 Deal… in the host panel's tools row, next to 🤫 Send a card…, gives everyone a secret part on their own phone. Ready-made: 🕵 Odd one out (one spy; everyone else gets the same location drawn from a wheel), 🐺 Secret roles (a wolf, a seer and villagers), 🧢 Team captain (one on each team) and 🧠 Everyone's own prompt (each player draws their own slice of a wheel); or make your own in the editor's 🎡 Wheels, Dice & Deals tab (＋ Add deal or 📋 Ready-made deal…: parts with a card each, how many get each, and a wheel to draw from). Parts are dealt at random (with the audience window open you can choose who gets one, and the column beside the stage shows who got which; in one window the panel only counts parts). Nothing goes until you press 📤 Send, each player's card on its own; ↻ Send again and ✖ Take back work on the whole deal, without phones you copy (📋) or use the 🪟 card window, and a deal comes back after a reload. 🎭 Who was who puts everyone's name and part on stream when you press it, and Ctrl+Z takes it off. Two new ready-made wheels: 🗺 Locations and 🧠 Secret prompts. (0e73e7c, 2bab8fe, 2fd29e9)
- Steal on a miss for 🤝 partner clues: ⚖ Game rules' "A miss on a partner clue lets the others steal it", or a clue's own "After a miss". After ✘ Missed, the buzzers open for everyone else with the two who missed locked out, or you pick who steals, for the tile's value; Ctrl+Z takes it back. (c702d66, 2bab8fe, 2fd29e9)
- A 🤝 Partner clues box next to ⭐ Daily Doubles on each board: 🔀 Randomize places that many at random on tiles with a written question and answer, never on a Daily Double (pressed again, it leaves the old ones plain tiles). Start game places any still missing, each with a copy of its answer as its card, and the pre-game checks offer 🎲 Place now. (c702d66, 2fd29e9)
- 🤫 Cards, a new tab in the editor's sidebar: make private cards before the show (words, pictures, GIFs, videos, sounds or a link on each; 📱 On their phone shows one as a phone gets it), each with a name you pick it by and, if you like, "Stays until you take it back". During play, 🤫 Send a card… › One made in the editor lists them first, by name and counted, never what's on them (" · out" on one that's out now): choose who gets it and press 📤 Send, and ↻ Send again, ✖ Take back, 📋 Copy and the 🪟 card window work as for any card. One changed in the editor after it went (▶ Resume with my edits) comes off the phones until ↻ Send again, keeping its place among the cards the phones hold, and one deleted is taken back. With the audience window open, the dialog shows what's on the card you picked, and the cards out say which 🤫 Card each is. Add, rename (F2), ⧉ Duplicate (Ctrl+D), move (Alt+↑/↓ or drag) and 🗑 Delete them as you do wheels; 🔍 Find, the checklist, 🖼 Media's Delete unused and Undo know them. In one window viewers can read a card's name in that dialog, so keep the secret on the card. (417cacd, abbab2b, 13273ed, cf1931d, c5c61dc)
- Name a tile's 🤫 cards: a Card name box on the card's bar in the clue editor (F2 or a double-click on its tab goes there; Enter goes back to the tab). The name shows on the card's tab and words box, in the host panel (a tile's cards, a partner clue's Distribute list), 🤫 Send a card…, the checklist, 🔍 Find, 🖼 Media and Undo; a card with no name is still "Card 2". Phones never get a card's name, nor does 📋 Copy words. In one window viewers can read it in the host panel, so the editor says to name a card for what it's for, and the checklist and the card's bar note a name that repeats what's on the card, its question or its answer, or two cards called the same. (e6a4871, 51821de)
- 🤫 cards on the Final: ＋ Card in the Final's editor, beside its question and answer, each with a name and who it starts with (everyone playing it, or nobody). In play the Final's panel offers them from the wager screen to the last reveal, to everyone playing it by default (following the wager screen's ticks), and they last until the Final ends; 🤫 Send a card… lists them too (in one window only once the Final's category has been on screen). With many players, 🤫 N cards ↓ in the Final's step row goes to them, and on a phone a card sits above the wager box. (b233b60, 2820b07, 51821de)

### Changed
- The editor's 🎡 Wheels & Dice tab is now 🎡 Wheels, Dice & Deals, and 🔍 Find finds deals. (2fd29e9)
- Partner clue settings: while "The partner never loses points, whichever part they play" is ticked, the partner's "If it's missed" box is greyed and shows what they really get (0, not a loss), so the checkbox no longer looks like a second way to set the partner's miss share; untick it and the share you typed is back to edit. Its tooltip says it also covers "Who describes: the picker" and ⇄ Swap during play, and, when the picker describes, what a Solo miss still costs. (87e42d9, f7007f5)
- Opening the builder in a second tab while a game is being played (or its audience window is open) now says so and suggests closing it; taking over asks first, because it stops that game (kept for Resume game) and closes its audience window, so a stream showing it would go dark. (acb2400, 9e5efbf)
- 🤫 Send a card…: a card made in the editor that's already out to the same players, for as long, can't be sent to them a second time by accident (📤 Send says so and points to ↻ Send again in the cards out, or to ✖ Take back with no phone buzzers); one out only until its tile closes can still go again to last the round. (13273ed, c5c61dc)
- A tile's card you named is kept when you change the tile's type or partner game, when 🔀 Randomize moves a partner clue off it, and by ⌫ Clear clue. With the audience window open, the cards out say which tile or Final each card came from ("· Movies $200 · Clue tip"). (e6a4871, 51821de)

### Fixed
- The Windows desktop app builds again: the update that brought 🤫 Send a card… (b7cebf9) had no desktop app, because two of its file names differed only in capital letters, which Windows treats as the same file. A test now catches such names.
- Partner clues in the editor: the rules no longer fold shut after each change on laptop-sized screens (typing a share lost keys); setting a tile to 🤝 Partner clue and back no longer leaves an empty card, a 45-second countdown and a checklist warning; 🧩 Split clue on a new partner clue gives both halves a card; a card copying a picture-only answer is known as the answer (🔀 Randomize removes it again); 📱 On their phone sits beside the slide editor instead of covering its toolbar and layer buttons; wording ('an Act it out partner clue', 'The answerer loses it all'). (c11e516, 5bf6cf3)
- The checklist warns when a 🎭 deal part's card or a 🤫 Send a card button (item, wheel slice, die, RPG object, board space) has a file phones can't get; 🔍 Find finds words on those buttons; Undo and History name deal part changes properly ("Renamed part “Doctor”", "Added image" in "Secret roles › Spy’s card"). (c11e516, 5bf6cf3)
- 🎭 A one-window deal with phone buzzers names a player dealt in who has no phone ("📵 Eve has no phone here: copy theirs") with 📋 Copy and 🪟, so they get their part (they never did), without saying who got which. 🎭 Who was who comes off the screen when you open a tile, change round, open the tiebreaker or move on in the Final (Esc too; Ctrl+Z puts it back), so it no longer covers the next question. (b0aa769, b4fa6eb)
- Partner clues: once everyone who could steal has missed, the panel, status line and Enter say nobody stole it and point to 👁 Reveal answer; a clue with no cards tells you to start the clock with T when it doesn't start by itself; on PARTNER UP! the status line asks who picked it until you say, and always says the same as the main button. (b0aa769, b4fa6eb)
- Phones: a card that arrives while the buzzers are open appears under BUZZ! instead of pushing it down, and ignores taps for a moment, so a tap meant for BUZZ! can't open a secret card; a card left open closes when the next clue's buzzers open; ↻ Send again no longer closes a card a phone already had open, buzzes it again or clears ✓ seen; changing who can see a card updates its lines without restarting a playing video or player. (62d164d, 015ec98)
- Phones on their side: an open card scrolls in its own area beside the guess box or the buzzer, the box no longer slides over the header, and a card under a long clue keeps room for its Tap to see; opening a card after scrolling no longer throws its words above the screen; Tab goes through things in screen order. (62d164d, 015ec98)
- 🤫 Send a card… › 'The slide on screen' no longer sends what viewers can't see yet (a hint that comes in later, a see-through box). In one window, adding an SVG already in the game to a quick card no longer shows a toast with its file name. (301fbb5)
- 🎭 A deal handed out to more than 8 players before the buzzer room took cards says how many cards reach the phones and lists everyone to copy their card to (with the audience window open, who's missing); cards it pushes off the phones say so in the cards-out list; the 'room is full' message counts right. (301fbb5, efcd0c4)
- The buzzer room makes space for a new picture or video by deleting files from cards that ended over a minute ago, instead of saying it's full (and only once the new file is stored); when it really is full, the panel says so and suggests taking a card back. (301fbb5, efcd0c4)
- Single window: the stage keeps one size from the board to a clue again on laptop-sized windows (down to 960px wide). Up to about 1240px wide, 🤫 Send a card…, 🎭 Deal…, 🔇 Stop sounds and the cards out show as just 🤫, 🎭, 🔇 and 🤫 2, with their full names in their tooltips and read out, so the tools row stays on one line. (2343263, 4962686)
- In one window, the 🎭 deal panel's late-phone count no longer gives away who got a part: it counts every phone that came to a seat dealt in after the cards went, part or not, including one that left its seat and came back ("1 phone came after the cards went: ↻ Send again"), and a phone that was only asleep isn't counted. (76d731a, de1462e)
- When a 🎭 deal won't fit on the phones, the deal panel says how many cards are out, how many the deal adds and how many to take back (it always said "8 cards are out: take one back"), and after ✖ Take back its status no longer points to a greyed-out 📤 Send. (76d731a)
- Phones: BUZZ! stays put when a card arrives. Held upright, a tap on the lower part of where BUZZ! was lands on the new card, not on "Not you? Change player" or 🎨; on its side, BUZZ! no longer slides down next to a long clue, and a late phone's note no longer takes a card's worth of room; on a computer, a wager or answer box next to a card no longer jumps as the card comes or opens. (7dd4127)
- ↻ Send again leaves a player's open card as it was: its YouTube clip keeps playing, a video keeps its sound, it isn't read out again, and a picture that didn't load is tried again. (7dd4127, e98fe02)
- In a single window, the host's tools row stays on one line when 🔇 Stop sounds (the round intro's music) or cards out are showing, so the stage keeps one size from the board to a clue. On windows up to 1520px wide ◀ Prev round shows as ◀, and with both showing 🔇 and 🤫 show without their words; up to 1000px 📊 Scores shows as 📊; Next round ▶ shortens a long Final name (…) but always shows ▶. Each keeps its full name and tooltip. (5de7054, 1dc21f6)
- 🔀 Randomize no longer leaves a 45 s countdown on a tile it moves off after you switched that tile's partner game to Help a friend or Split clue, and it still keeps a 45 s countdown you set yourself in such a round. (7368e45, 06a80f2)
- An edit made the moment a game opened (or a new one started) could count as part of the game itself: opening another game didn't ask about it, and Ctrl+Z couldn't take it back. The editor now takes edits only once the game is ready for them, a moment after it shows.
- With phone buzzers in one window, a Final or Daily Double wager sent from a phone no longer shows in the host panel viewers watch: the box says "hidden" and the row "📱 from phone ✔" until you show the wager at the reveals, ↶ Undo and the 📜 Log never name a phone's amount (even one sent while the audience window was open), and the panel no longer says "only you see it" there. (3f5af38, 5cf0327)
- On a Daily Double, once a player is picked, the player chips drop their 1/2/3 key labels (number keys then type the wager), and the line says "Who found it? Click another to change." (3f5af38)
- Single window: during a 🤝 partner clue the stage viewers see keeps one size from PARTNER UP! to the answer (it shrank at each step); the host panel's rows scroll instead, with ✔ Got it / ✘ Missed, the players' chips and a wheel's or dice's bar kept in sight. (257e637, 6523f28)
- 📋 Ready-made wheel… and 📋 Ready-made deal… show each name in full, with its description as the tooltip, and the editor's 🎡 Wheels, Dice & Deals tab is no longer cut to "Wheels, Dice & De…". (257e637)
- The 🎲 Dice pop-up's Roll button is as tall as the box beside it, the ▶ Play screen's 📺 On stream options use the same text size as ⚖ Game rules, and "colour" reads "color" everywhere, as in the rest of the app. (257e637, 6523f28)
- The buzzer room no longer drops for about a minute every few minutes while the host's window is hidden (another tab in front, minimized, or covered by Discord or OBS); coming back to it, or the network coming back, reconnects at once. (25d5a9f)
- When the buzzer room ends mid-game (or another window takes it), the host panel and the 📱 chip say so in plain words, a toast tells you once, and the phones list no longer offers the dead room's code or 📋 Copy link. (25d5a9f)
- Closing the buzzer room (✕ Close the room, Exit › Discard & leave, leaving the results) makes sure the room got it, and while the room is out of reach for a moment it closes once it answers, so phones are told the game is over instead of saying "Hang on" for hours; ✕ Close the room says the phones are told if it answers within a minute. (25d5a9f, 0b75a1c)
- A 🤫 card's picture that didn't reach the buzzer server shows in the cards out (its row orange, with ↻ Send again or 📋 Copy picture), and the 🤫 N cards out button turns orange when a card isn't fully on the phones; an upload cut off by a network blip is tried again by itself, and never gets stuck on "uploading…". (25d5a9f, 0b75a1c)
- README says correctly when the buzzer room stays open (Keep & leave, ▶ Next game…) and when it closes. (25d5a9f)
- In a big game, moving spaces in ✎ Edit board or things in ✎ Edit screen during play with the audience window open no longer freezes the host screen and the stream: the audience window gets only what changed. Typing players' names on the ▶ Play screen no longer lags, and ▶ Play opens noticeably faster. (acb2400, 9e5efbf)
- The ? list and README say what a wrong answer in Buzzer mode does (the next player who buzzed answers at once; the buzzers open for the rest only once nobody who buzzed is left), and that on a partner clue with no picker marked yet you press the picker's number first. (0a1ace2)
- The editor checklist no longer says "Deduct on wrong is off" after you untick ⚖ Game rules › Show quick ✔/✘ buttons: that only hides the one-click buttons, and a miss still costs points. (0a1ace2)
- The tools row's tooltips (🤫 Send a card…, 🎭 Deal…, the cards out, 🔇 Stop sounds) start with the button's name, so they still say what each is when only its emoji shows. (0a1ace2)
- Editor ⌨ Shortcuts lists Ctrl+A on the RPG map and says the list keys (F2, Delete, Ctrl+D, Alt+↑/↓, right-click) work on deals too; the ⋯ › ⚙ Settings hint lists what the dialog holds; screen readers name a deal's editor "Wheel, dice or deal". (0a1ace2, 3df90c1)
- 🔊 Streaming the sound: with a single window (or in ▶ Test this round, or after the audience window was closed mid-game), the Discord, OBS, Mac and Linux steps say to share this window, not an audience window that isn't open. (0a1ace2, 3df90c1)
- README: the theme save button has its real name (💾 Save as new theme…), the host panel's tools include 🤫 Send a card… and 🎭 Deal…, and ⌨ sits beside 🚪 Exit. (0a1ace2)
- A game with only 🎭 deals (or 🤫 Cards) in it no longer counts as empty: New and Open… ask before replacing it, and it's kept in Recent games. (417cacd)
- A tile's 🤫 card changed in the editor while it's out (▶ Resume with my edits) keeps its place among the 8 cards the phones hold: ↻ Send again, or a Resume that undoes the change, no longer drops an older card off a player's phone. (c5c61dc)
- With no phone buzzers taking cards, a private card changed in the editor while it was out says to ✖ Take it back and show it again in the 🪟 card window, and a late phone is no longer listed once the buzzer room has gone; the rows used to point at a ↻ Send again that isn't there. (54be8d2, 8934398)
- ▶ Test sound in ▶ Test this round plays the chime in this window, as the sound help says, even with the audience window left open on Starting soon, so stream viewers don't hear it, and the result says where it played. (54be8d2)
- Typing player names on the ▶ Play screen no longer lags in a big game while a game is kept to resume; Resume with my edits appears a moment after a change. (54be8d2, 8934398)
- After renaming something in place (a 🤫 card, wheel, dice or deal, a round or map tab, a slide's layer, a file on 🖼 Media, the game's name on the ▶ Play screen), clicking another field or row puts you there, in Safari and on a Mac too; the focus used to jump back to what you renamed, so the next Backspace or Delete deleted it. (7cc1f4d, 7629b89)
- A hand-edited game where one tile has two cards with the same id now gives the second its own id, so sending one no longer sends the other. (e6a4871)

## 2026-10-15

### Added
- 🤝 Partner clue, a new tile type (Type › 🤝 Partner clue, or right-click a tile). A wheel picks a partner for the player who picked it: the picker is left off unless you tick them on, 1–9 chooses anyone, and landing on the picker plays it Solo. Nobody buzzes. The partner describes and the picker guesses (⇄ Swap turns it round). After ▶ Show question, the 📤 Distribute list sets who gets each 🤫 card (anyone, several or nobody); for now you hand cards to players with 📋 Copy words or 📋 Copy picture, then ⏱ Start the clock. ✔ Got it (Enter) and ✘ Missed (Shift+Enter) score both players in one step: by default the describer gets the tile's value and the guesser half, and a miss costs the guesser half and never the partner. The guesser picks next, and one Ctrl+Z takes it all back. (810a3da, 9151c9f, 99061fc, 86537d8, 60d0f21)
- 🤫 Card tabs on a partner clue, in the clue editor: slides only the players you hand them to will see, never on stream, with ＋ Card (up to 6), Goes to, ⧉ Same as the answer and 🗑 Delete card. Each partner clue has its own game (Describe it, Draw it, Act it out, Help a friend, Split clue or Custom) and points, shown in money on the tile's value. Find, Delete unused, Clear and copy/paste handle cards; the checklist warns about empty cards, and says which partner clues still cost points on a miss when ⚖ Deduct on wrong is off. The sample game has one (Internet $400). (810a3da, 60d0f21)
- A 'Partner clue' sound in 🔊 Sounds, played with the PARTNER UP! splash (the tile-open sound when none is chosen). (9151c9f, 60d0f21)
- 🤫 Partner clue cards now go to players' phones when you send them from the 📤 Distribute list (📤 Send for one card, 📤 Send and start with Enter, ↻ Send again, 📤 Send changes, ✖ Take back, ⇡ Get it ready): words, pictures, GIFs, videos and sounds, your own files included (pictures are shrunk first), and YouTube, Drive and Streamable videos. On the phone the card shows behind "Tap to see" (🙈 Hide covers it again), and the panel says ✓ seen once it's opened. Only the phones you send a card to get it; a phone that takes the seat, joins the team or is moved onto it afterwards doesn't (↻ Send again reaches a player's new phone). (f4f776d, 464b21b, cc5bf66, 4f63257, 493fe43)
- 📱 On their phone, in a card's tab in the clue editor, shows the card as a phone will get it and says which pictures or videos won't reach a phone and why. Partner clues can let the guesser type their guess on their phone (☐ The guesser types their guess on their phone), shown to you in the partner panel. (464b21b)
- With teams, ☐ Partner from the same team (or the wheel landing on the picker's own team) spins a wheel of that team's people: the card goes to the one who describes, the rest of the team is told who's describing, and the team scores once. (493fe43)
- The buzzer server keeps a sent card's pictures, GIFs, videos and sounds for the phones it went to: at most 4 MB a file and 16 MB a room, deleted 10 minutes after no card uses them, with a daily limit for the whole server (300 MB by default, FILES_MB_PER_DAY in buzzer/wrangler.jsonc; 0 turns files off). Over a limit, uploads are refused with a plain message and you copy the card instead. (f4f776d)
- 🤫 Send a card… in the host panel's tools row sends a private card to any players, teams or people on a team (or ⇄ everyone else), at any time and in any round: a tile's card made in the editor, or a quick one with words, a picture, video or sound (from a file or pasted), or a link. Only they see it, on their phones behind Tap to see; it never goes on stream. It lasts until the round ends or until you take it back. "🤫 N cards out" lists them by a name the app gives each ("Card 2 → Ann · ✓ seen"), never what's on them, with ↻ Send again and ✖ Take back, and they stay out through a reload of the host page. (684f719, de96eeb, 88a011c)
- Any tile can have 🤫 cards (＋ Card in the clue editor), not only partner clues. A standard or Daily Double tile offers them in its panel, starting with the player who picked it (a private question, or a tip before a Daily Double's wager); nothing goes until you press 📤 Send, and the card goes away when the tile closes. (684f719, 88a011c)
- A 🤫 Send a card button for RPG objects, items, wheel slices, die faces and board spaces, with its own card and who gets it (whoever set it off, the party, a player you pick then, or everyone else). Pressing it in play only offers the card in the host panel; it goes when you press 📤 Send there. (4237c9e, 88a011c)
- 🪟 Card window, for a player with no phone: a window with only that player's private cards, pictures and videos included, to share with them alone (a Discord DM call, or a second screen). Open it from 🤫 Send a card…; 🪟 Show puts a card there from Send a card…, an action's offer, a tile's panel or a partner clue's Distribute row. The audience and scores windows never get it. (4237c9e, de96eeb, 88a011c)

### Changed
- 📜 Log › Rolls shows a wheel that's still spinning as "… spinning" until it lands, so a log open on stream doesn't give the result away. Keys pressed in the audience window keep their held-down flag, so holding Enter there can't run through several steps. (9151c9f, 60d0f21)
- During a partner clue every phone's buzz button greys out and says who describes and who guesses; the describer's and guesser's phones say what to do. The partner panel shows 📵 on a player without a phone, counts what's uploading or won't reach phones without naming it, and offers 📋 copying only where needed (an older buzzer server, or a player without a phone); the two-window host column lists each card's pictures and videos with a small picture of each. ↩ Cancel (keep tile) asks first when a card already went out. The checklist warns about card videos or sounds over 4 MB, kinds phones can't play, or very long card words. (464b21b, cc5bf66, 493fe43)
- The phone page only loads pictures, videos and sounds from secure links, and only frames the YouTube, Google Drive and Streamable players. (cc5bf66)

### Fixed
- ＋ Card on a tile with no cards yet shows the new card right away. (684f719)

## 2026-10-13

### Added
- The phone buzzer page works on a computer too: open the same link in a browser. Space (or Enter) buzzes from anywhere on the buzzer screen except while typing a wager or answer, 1–9 pick your seat or team, the arrow keys move along the list, and Esc goes back or closes the colour picker. The page shows these keys and says when another window (the stream, say) has the keyboard. (9b9afa9, 46f7cef)

### Changed
- On a computer the buzzer page has its own layout: a laptop-sized window puts the clue beside the button so nothing scrolls (at 200% zoom too), a big window keeps everything centred, buttons show hover and keyboard-focus highlights, and it says "Click" instead of "Tap". On a phone held sideways the ✍ answer box sits beside the clue like the wager box, so nothing scrolls. (9b9afa9, 46f7cef)
- The partner clues spec is now draft 3, with the owner's answers: the host hands out every card in a 📤 Distribute step after the question shows (nothing goes to a phone by itself), the partner describes, points are set per clue, the guesser picks next, and the first phone release carries pictures, videos and YouTube. (6ea31b1)

### Fixed
- Buzzer page: holding the buzzer down with the mouse, or holding Enter on it, no longer buzzes a second time (before the buzzers opened, that restarted the too-early wait). A player using only the keyboard hears the buzzer sounds. Cancelling a request to join right away goes back to the list of names, not the name form. (9b9afa9, 46f7cef)

## 2026-10-12

### Added
- A draft spec for 🤝 Partner clues and 🤫 private cards (`docs/PARTNER-CLUES-SPEC.md`): a tile played by its picker and a partner picked by a wheel, with a card only one of them sees on their phone, and the other games the same cards make possible. Nothing in it is built yet; it ends with the questions to settle first.

## 2026-10-09

### Added
- Play: a 🔇 Stop sounds button in the host panel (and Shift+M) while a round intro's music may still be playing; it works in RPG, board-game and slides rounds, which have no tile to stop it. (29aadf5)
- 🔊 Sounds: a missing sound file can be picked again from its own row with 🔗 Find file… (it used to add a renamed copy, and the checklist warning stayed); a sound whose online link has expired says so and offers the same button. (2e64d01, 29aadf5)
- The tiebreaker has its own host notes box, shown in the host column and found by 🔍 Find as Tiebreaker > Notes. (352b56e)

### Changed
- Score plates: when they're too narrow for the points symbol, every plate on the bar drops it together ("1.2K | 800 | 2K", not "$1K | 800 | $2K"). (a75568f)
- The 'Try a sample game' card and 'The sample game' menu item say what they add; the editor's key list says ? doesn't work while a window like the clue editor is open. (c94bbf1)
- RPG action buttons and the log say where and what: "Go to Lake", "Reveal Hidden chest (Road)", "Hide …" (they said only Go there, Reveal, Hide). (3ba3958)
- '↶ Reopen a tile…' is a menu: the arrow keys look through it and Enter picks (↓ on it put a tile back at once); ↓ in 'Go to round' asks before leaving the round. (4bcc729)
- Tiebreaker: N runs its main button (next slide, the answer, then Back to results), and the ? key list has a Tiebreaker clue section; it names who's tied, asks for the winner, says when points given there settled the tie, and the first N with no winner picked warns before leaving. (352b56e, 72030e2)
- Slide dots on stream turn into a count ("3 / 45") past 20 slides, so they stay on the stage. (352b56e)
- Board games: a backward count (a wheel's "Back 2") labels its buttons "◀ Back 2" / "▶ Forward 2"; the fork's "which way?" buttons scroll into view, and in one window the hint says to click the space on the stage. (19d795b, 5549121)
- Open… lists exported .htm pages too, and Import rounds… and Use a theme from another game can pick an exported web page (.html/.htm) or a desktop backup (.brainrot.bak), from the same list of game files as Open…. (31a4e27, 83c0198)
- Host hints: "do this first" messages (Select a player first, Enter an amount first, Roll first, Start the round first, a board game's "already moved this turn" or "pick which way first", and the RPG pad under a title card) go away as soon as the host does it or the game moves on, instead of staying up into the next turn. (f4e9be0, 98d766c)
- Phone-buzzer teams: the Final's status and buttons, the Daily Double, the tiebreaker, "Ignore the limits" and a few toasts say team. (f4e9be0, 98d766c)

### Fixed
- A game sound whose online link stopped working plays its built-in sound on stream instead of nothing (round cues, dice, wheel, board moves, RPG and shop sounds), and ▶ on 🔊 Sounds says when a sound won't play. (2e64d01, 29aadf5)
- A long Round intro track stops when the first tile opens (it played under the clues to its end); a new round's intro or the Final's think music replaces one still playing. (2e64d01, 29aadf5)
- 🖼 Media: a file hidden by the filter no longer stays selected (Delete selected removed files you couldn't see); dropping an exported .html game, a .zip, a .bak or a .brainrot-theme there opens it as elsewhere; files added scroll into view and flash; pasting a link to a file already in the game says it was reused, not stored. (2e64d01)
- Tools: S (📊 Scores) over a wheel, dice, roll-off or pop-up no longer throws it away (S again, Esc or Close brings it back with its result and score card), and in a board-game round D, Enter and Move wait for the round's dice still going under the scores. (ff4f097, c4e4452)
- Wheels: a "land once" wheel edited for the spin keeps its landed slices (Restore brings them back, and Overwrite no longer deletes them); with two wheels spinning together a long name stays on one line, so the result stays on screen; "+ dice total × N" is offered only for dice. (ff4f097)
- Dice: a result with a picture or details fills the stage once the dice settle (it ran off the bottom over the dice and total); a blank custom face (a picture-only one) shows and logs its number, so the host gets the result and its score card. (ff4f097)
- After a slice's "Ask the question" or "Show slide", the keys go back to the main button (R, Esc and N work); Ctrl+Z of a confirmed wheel or dice score brings its score card back; the host's roll-off result says "goes first" like the stream; removing a player whose sheet is under the scores removes the sheet too. (ff4f097, c4e4452)
- Clearing the undo history no longer makes a game that was never saved count as saved (New and Open… asked nothing, and with autosave down the tab closed without a warning). (336da69)
- 🔍 Find: the result under a resting mouse no longer takes the highlight, so Enter opens the top result; a match on an RPG screen opens that screen's look with the object selected; tiebreaker and 'How to win' matches put the cursor in their box; a result in a world no round plays says to add an RPG round. (336da69, c2ffc3e)
- Checklist: a Final's missing question or answer opens that side, and a Slides round's empty slide opens that slide, with the cursor in its text. (336da69)
- Rounds: the sample game added to a game with rounds names its rounds apart ('Jeopardy! (2)'); Paste round names the copy in History and Undo and puts the cursor in its name; the 'Welcome and rules' template, or a pasted slides round, says when it went to the start of the game. (336da69)
- Single window: the stage no longer shrinks when a clue opens or a player is picked (a long name on ＋ Award / − Deduct is cut short with …, and windows up to 1280px wide leave out the key hints, still in the tooltips); 🔊 Sound opened during a game shows in the host panel instead of covering the stage viewers see. (a7006d3, 747c5d4)
- The board editor's columns narrow to fit the window, so all six categories show on a 1024px laptop; on a short window every Final wager box fits without scrolling. (a7006d3)
- Scores on the stage plates (and the scores-only window beside its countdown) no longer get cut off mid-number with many players: they get shorter instead ("$1K", "1,200"); hover a plate for the full score. (a679621, a75568f)
- ✎ Set the score… understands "1,000", "$500", "−$200", a dash pasted from chat and "500 pts"; if what's typed isn't a number it stays open and says so (it closed as if set). (a679621, a75568f)
- Restoring an old score change in 📜 Log › Scores no longer gives that player the board when someone else has answered since; a $0 clue can be marked right or wrong (it said "Enter an amount first"). (a679621)
- Start scores are rounded to whole points and capped at the most points allowed ("$250.5" showed on stream), and so are Final wagers; with the limits off, a Final wager box's tooltip shows the real score of a player below zero (it said $0); a Daily Double wager below 0 says so instead of "over the max". (a679621, a75568f)
- Board games: dice or a wheel that land while the scores (S) are up still fill in the Steps box, so Enter moves (it asked for a roll, and D rolled again); the score box in the host panel reads "$500", "1,000" or "500 pts" like ✎ Set the score…; with a symbol of two or more characters ("R$") a bar of many plates drops it on every plate, not some.
- Stream: an audience window left on the "Starting soon" card while you're in the editor follows every change (theme, banner, title…), and a picture, sound or font replaced in Media (or put back with Undo) changes there too, without reopening it. (b9abd3a)
- Pastel and other light themes: the room code on stream, wagers, places and the Scores overlay's title are white on their dark boxes (purple was hard to read), and a category name over its picture gets an outline that suits its colour. (b9abd3a, 00bf68f)
- 🎨 Theme: Undo and Redo of Clue text or a whole theme stay on the Theme page and name it (they opened the first clue); the page warns when the Clue text colour is hard to read on the tiles; an SVG banner or background comes in with an imported theme file; a wide banner's thumbnail keeps its buttons in the settings column. (b9abd3a, 00bf68f)
- ✍ Everyone answers in a single window no longer shows the players' answers on stream: the host panel shows who has answered until the answer is up, then the words for judging; marking one answer right no longer stops the countdown for players still typing. (26266eb, 660f904)
- Wheel and dice tiles with a question: the buzzers and phones wait until the tile's wheel or dice is closed; dice or a wheel over the question no longer hides it, restarts its countdown or clears who missed, and closing one over a revealed answer starts no countdown. (26266eb, 660f904)
- Under the cover (K), a countdown started meanwhile waits, paused, until you uncover, and automatic category reveals wait too; Undo of a right answer brings back the countdown it stopped; in buzzer mode, once everyone has missed, the main button is 👁 Reveal answer (🔔 Open the buzzers did nothing). (26266eb)
- Single window: the stage keeps its size when a clue opens with a long host note, in buzzer mode, and on a Daily Double's question. (26266eb, 660f904)
- Phones: one asleep when the buzzer room closed says "The game is over" when it wakes (it said "Reconnecting…" for ever), while one that only lost Wi-Fi for a moment keeps trying; a tab whose seat moved to another tab no longer takes it back by itself; one kicked while asleep is told so. (9edcace, d87a803)
- Buzzer room: discarding a kept game, or starting a fresh one instead, closes its room (phones waited for hours); a room left open in the editor that has ended is forgotten, with a note, and the pre-game screen offers a new one. (9edcace)
- While the buzzer room can't be reached, the phones list says so and greys out Add, turn away, Free seat, Kick and Move (a phone could be stuck waiting), and the Start bar and Going live? checklist stop showing an old joined count; Free seat with 🔒 seats locked says to untick the lock so the player can tap their name. (9edcace, d87a803)
- Help: in an RPG round the ? list and the host panel say the arrow keys move the party (← and → seek a video or sound on screen instead); in a board-game round the 🎲 Dice tooltip says D rolls the round's own dice; a repeated row about the board's arrow keys is gone. (c94bbf1, aae7945)
- The sample game's Final and Daily Double clues are right (Twitch's Just Chatting, and the 'only in Ohio' meme); rounds added from a template or the sample game use 🎨 Theme › Clue text like a blank round; the Mini quest's boss can be beaten (the shop's Sword gives +4 Power when used, and the lair's note says so). (c94bbf1, aae7945)
- Saving: the undo history no longer disappears after a reload or a reopen from Recent games once a theme preset was put on a game with its own clue font, board picture, banner or green-screen background; Replace… on a file a Recent game also uses changes it in this game only; older packs with two files of the same extension-less name open with both. (a3660dd)
- During a game: if storage fills up, the message says the game in progress isn't being saved (not "use Save"), the host panel keeps showing "⚠ Not saving" and closing the tab asks first; reloading right after awarding points or using a tile no longer loses that action; a damaged copy of the game in progress no longer leaves the builder stuck on Loading. (a3660dd, 45fbb82)
- Big files: a game pack over about 2 GB says it's too big to open (it blamed an incomplete download), Save and desktop autosave warn when they write one that big, and opening a big game shows "Opening …" in the header while the editor waits. (a3660dd, 45fbb82)
- After storage filled up during a game, discarding or ending that game no longer leaves "Autosave unavailable here: use Save" up until the next edit: a small write checks at once whether there's room again.
- Audience window: a clue's sound or video the host paused or muted stays where it was when the window is reloaded, or closed and opened again (it played again from the start with sound); RPG music the browser blocked there says so and starts on the click; TIME'S UP isn't slammed in again by a reload or by opening the scores window. (6793d3e, 0643a46)
- Board editor: a picture on a tile no longer covers its value or badges; tiles show ✍ for everyone-answers clues and their "Tile shows" text, and screen readers hear a tile's type; wheel and dice tiles say "No wheel chosen" or "No dice chosen" instead of asking for a question and answer they don't need; after Delete row, Move row or a tile drag the keys stay on the board. (dbefb23, 0577b3b)
- Clue editor: Undo of ＋ Add wheel… or ＋ Add dice… stays on the clue (it jumped to Wheels & Dice); Undo and Redo of a question slide added, moved or deleted open the slide it changed; Ctrl+D on an only question slide duplicates it (it opened the browser's bookmark dialog); History names ✍ Everyone answers being ticked or unticked. (dbefb23, 0577b3b)
- RPG rounds: wearing two copies of the same item no longer freezes the play screen and stops autosave; a question pop-up shows its answer to the host before it's revealed; an item that would change nothing (a Potion at full HP, a set value already there, damage at the lowest) is kept and says so instead of being used up; the pad and maps don't move the party under the title card. (3ba3958, 9dfe2a6)
- RPG rounds: arrival points, no-go areas and hotspots no longer offer a Reveal that did nothing; a pile's pick-up button names a player with room, and 'can't carry any more' keeps the card open; dragging a screen's dots on a map moves every party standing there. (3ba3958, 9dfe2a6)
- Keyboard: Enter and Space press the button the keys come back to after a window closes, a row moves or a strip's Cancel, but not a button you clicked with the mouse, nor a nearby one after ＋ Award or 🎲 Roll while points are being given; ▲/▼ and Keep, Remove and ↩ Restore in 👥 Players keep the keys in the list; Stay or Cancel on the panel's question strip gives them back to the button that asked; starting, changing round and leaving a game put them on the board, the main button or ▶ Play. (4bcc729, 837c156)
- Screen readers hear the Final's reveals (spotlight, wagers, judgments, 'press N again to finish'), who is selected, dice, wheel and roll-off results, RPG party moves and board-game turns, without the timer's ⏱ or stray marks read out; the hint after N with a player picked says Shift+Enter marks wrong (it said X); with the audience window open, 📜 Log opens beside the host's view instead of over the panel's buttons. (4bcc729, 837c156)
- Finals and Daily Doubles with phones: after a Final's question was seen, going back to its wagers and then round again no longer lets phones send new wagers; a phone shows the wager the host has (one the host fixed in the Amount box, an undone change, or one sent too late), not its own last send. (645e3e7, fe697e2)
- A player added or restored on a Final's wager screen plays it straight away when the round's rules let their score play (they sat out with 'no points to wager'), and Undo takes them out again; a Final straight after another Final plays the Round intro sound with its title card. (645e3e7, fe697e2)
- Media links (Open link, Open on YouTube, Test link, Check) open in a window cut loose from the host page, so a linked page can't pose as the scores window to read the answers, press the host's keys or send the host tab elsewhere; a reloaded host page takes back only its own scores window. In the desktop app links open at the link again, not a blank window. (0b41cbd, 86e9158)
- Teams: a phone that joins a team after its answer was sent no longer sees that answer (so a rival can't read it), and once the answers lock it says "The host has it" instead of "None sent". (7aae53a, 4983936)
- Phone buzzer server: one address can start at most 20 rooms a day (IPv6 counted by /56, and at most 100 a day from one /48), so one script can no longer use up everyone's daily rooms. Takes effect when the buzzer server is redeployed. (5215d64, 7ef136e)
- Ctrl+Z on the results or the tiebreaker goes back to the Final's reveals when a slides outro comes after the Final (it took back a judgment out of sight). (352b56e)
- A tiebreaker ticked on but left empty is on the checklist (its line opens the empty box), and the end screen offers it only once it has a question. (352b56e)
- Resume with my edits keeps the slide that was on screen, even when slides before it were added or taken out or it became the first. Slides rounds' host notes keep their line breaks. (352b56e, 72030e2)
- Board games: with the controls hidden (H), D then Enter moves the player (D rolled again); a spent roll stays spent after Previous/Next turn or picking another name and back; Ctrl+Z of any move puts its count back, but not into the next board round; with one space a turn, Enter after the move says so; a landing "Back 3" keeps a Start bonus passed that turn; 12 tokens in one zone wrap instead of running off the board. (19d795b, 5549121)
- Import clues: a quote that starts a cell is kept unless it closes at the cell's end ('"I'll be back" was said…'), and a quote never closed no longer swallows the rows after it; a sheet that writes each category name once (merged cells or blanks below) gives its rows that category; Choose file… and the items' Import CSV… read Excel's Windows CSVs and UTF-16, so é, “ ” and – no longer come in as �. (fb51ab5)
- Ctrl+Z right after a column pasted on a category name undoes the paste (it undid a name typed in another category). (17a77fc)
- Pasting from another game: slide items, a whole slide and board images come in as one undo step with their files; a screen, slide items or buttons bring the items, shops and stats they use (a pasted Potion pick-up no longer reads "Deleted item", and a Give item, Shop or Stat button keeps its target); Ctrl+Z or Ctrl+Y of such a paste stays where it was pasted. Ctrl+C with words selected in the slide editor copies the words. (aa2fb87, 2357927, 96ecb6c)
- Buzzer mode: with the answer on screen the buzzers' row says they stay closed, and the 🔔 Open the buzzers and ↺ Reset buttons that would only refuse are gone. R on a wheel or dice tile says there's nothing to reveal, and U that there's nothing to buzz on. (f4e9be0)
- Toasts: in one window, one said while 👥 Players, ⌨ keys or 🔊 Sound is open shows at the host panel's foot, not over the stage; beside an RPG or board-game stage they sit under the status line, clear of the 📱 chip and the ⏱ countdown. The Daily Double's player chips no longer promise a number key once someone is picked. (f4e9be0)
- Tiebreaker: the "is picked but hasn't won yet" warning goes away once a winner is given or N leaves, says how many are picked when it's more than one ("team" in a teams game), and warns again after leaving the tiebreaker another way. With the controls hidden (H), N in a clue or the tiebreaker does what a click on the stage does (the next slide, then the answer) instead of the hidden panel's last button, which could hide the tiebreaker's answer again. (b27183f)
- Board games: "Moved this turn", the 🎲 Roll refusals, "Pick which way first", "How many spaces?", "Still rolling…" and "Pick who it's for first" go away once done or on the next turn, instead of staying up over the next player's turn. (b27183f)
- Buzzer mode: an answer shown with nobody answering and then hidden again leaves the buzzers just closed (🔔 Open the buzzers is next, phones say Get ready), not "answered" with the phones saying the clue is over. (b27183f)
- Undo and redo of buttons pasted onto a wheel slice, a die face or an item's Use buttons, with the items they bring (or ＋ New shop… made there), stay on that wheel, die or item instead of jumping to 📊 Stats & Items. (b27183f)
- Keyboard hosting: a button pressed with the mouse stays a mouse button until Tab reaches it, so Shift+Enter after closing a window opened with a click marks the answer wrong instead of reopening the window; after one ✍ answer is judged, Enter judges the next; a round's first button picked for the keys doesn't take Enter from an award. (396ebfc, 50e1f4b)
- RPG screens: a new picture goes in the free space beside the screen's characters, doorways and item labels instead of moving a lone one and stretching it across the screen. Changing an object's class says what it threw away (its dialogue, shop, stats or buttons) and offers Undo. (074d854, ea63ad3)
- RPG play: a character whose shop was deleted shows a greyed-out 🛒 Shop that says why, instead of putting a blank shop on stream. (074d854, ea63ad3)
- An item's, wheel slice's or dice outcome's "Go to a screen" can pick screens from any world; item Use buttons say "Whoever uses it" (what they always did); Reveal and Hide buttons name objects as the Layers list does ("Ellipse", "chest.png"); 📊 Stats & Items says where per-player starting values come from; Ctrl+A on the RPG world map selects every screen. (074d854)
- Ctrl+Z on a slides outro after the Final goes back to the Final's reveals before taking back one of its judgments, instead of quietly changing the winner while the outro stays on stream. (c34a3e1)
- View results after a reload reconnects the audience window that's still open, so score fixes on the results screen reach the stream. (c34a3e1)
- Reloading mid-turn keeps a board game's rolled dice and an unconfirmed wheel or dice result (with the scoreboard over it too); a score card already confirmed or skipped stays dealt with, and confirming one no longer hides another with the same result. (c34a3e1, d094e48)
- A round reached backwards (Go to round, ◀ Prev round) that viewers never saw plays its title card or intro, and a slides round reached that way starts on its first slide; the Final's title card has ◀ Prev round and Go to round, so a Final opened by mistake can be backed out of without showing its category. (c34a3e1, d094e48)
- Import rounds…, Copy/Paste round and copied slide items bring the uploaded fonts their text uses, and ⬇ Export theme file on a My themes card includes the theme's uploaded fonts (or says which were left out). (009996a, a3553e1)
- A game or theme file dropped on a slide, the board images canvas, a board tile, the RPG map or a board-game board opens, as it does elsewhere in the editor (it was refused as a picture). A .zip holding a game file, or a game pack unzipped and zipped again as a folder, opens whole; any other zip says to unzip it. A theme file ending in .json opens on 🎨 Theme. (009996a, a3553e1)
- The exported play-only page no longer points the host to an editor it doesn't have. (009996a)
- Editor by keyboard: moving a category, round, slice or button from its menu or ▼/▲ keeps the focus there; Tab in an open ⋯ or right-click menu closes it and gives the focus back; after New, Open… or a recent game the focus goes to the first round; Layers list ↑/↓ move the focus with the selection; the board images preview is a Tab stop (Shift+F10 opens an image's menu) instead of trapping Tab. (7077ef1, c641491)
- Screen readers: a new game, undo, redo and History jumps are announced, and so are keyboard reorders ("moved to 2 of 4"); the board's tiles say their keys (also in the board's Tips); 🎨 Theme's picture buttons say what they choose and the look-only preview is skipped; a History step reached with ↑/↓ shows a focus ring. (7077ef1, c641491)
- Phone page: "Ask to join" with no name says "Type your name first." on the name screen; a red player's buzzer text is easy to read; the reconnecting screen's "Try again now" is a full-size button, its Wi-Fi advice is read out, and an answer or wager box being typed in gets its focus back after reconnecting; an old "BUZZ!" or "You're answering!" no longer lingers for screen readers. (ef7d938, ee2742e)

## 2026-10-08

### Added
- Slide editor: Ctrl+B, Ctrl+I and Ctrl+U work in a text box's Text field too (Ctrl+Z takes back the style first, then the typing); on a theme with dark slide text, "↺ Theme colour" beside a text box's Color puts it back to the theme's text colour. (56551cb, d213ca8)

### Changed
- Turning Teams on or off while phones are in the room asks first (every phone has to pick again), and the phones then say which way it went. (af3bdf8, 79e4ba2)
- The phone's name box says everyone sees the name (it shows on stream); with teams, the wager and answer boxes say your team sees them too. (af3bdf8)

### Fixed
- Phones on a team show the team's wager or ✍ answer as soon as a teammate (or the host) sends it, instead of an empty box; anything typed and not sent yet is kept. (af3bdf8)
- During a Daily Double, the other phones say "… is answering" once the question is up (they said "is wagering…" until the clue closed). (af3bdf8)
- After a roll-off or tiebreaker clue settles a tie for first, the winner's phone says "You came 1st" and the others "You came 2nd", like the end screen (they all said "You tied for 1st"); this needs the updated buzzer server. (af3bdf8)
- Teams: someone who changes team in the middle of a clue (moved by the host, or on their own phone) can't buzz again for the new team on that clue; they can after ↺ Reset or on the next clue. (af3bdf8, 79e4ba2)
- Teams: the host panel's 👥 Teams window (named so mid-game) adds "Team 3" rather than "Player 3", shows who is on each team, and removing a team says its people go back to picking a team on their phone; with nobody added yet, the pre-game screen says to add teams and its sample adds Team 1–3. (d911075, 625aa04)
- End of game: Ctrl+Z on the results screen, or on the tiebreaker clue before a winner is picked, goes back to the Final's reveals when it undoes a judgment there (it changed the winner out of sight or did nothing); during the tiebreaker clue the panel says who won it, and picking the other tied player changes the winner; declared co-winners count only for the tie they were declared for; the scores-only window no longer highlights the last picker on the results or during the tiebreaker. (c9c219b, 625aa04)
- After ▶ Next game… (or Keep & leave after a game), the phones say the host is setting up instead of still showing their place from the last game. (c9c219b)
- Player files: the players and rules set up before the game are kept on ◀ Back and ▶ Play again; the pre-game "things to check" no longer point to screens only the builder has (missing files and expired links say to ask whoever made the game for a new copy). (ed16d2a, 625aa04)
- Clue editor: a picture or copied slide items pasted (Ctrl+V) in the Question or Answer box go on that slide when it's the one open (items went in as the words "1 slide item", and pictures did nothing); in the other box it says to open that slide first. Words still paste as words. (56551cb, d213ca8)
- Clue editor: a question or answer typed again after its text box was deleted comes back on top of the pictures, in the theme's clue font and colour; a 🌐 Link download that stops because its box closed says so; on a theme with dark slide text, a text box's Color shows the colour the words are drawn in, and white can be picked; "Move to the slide's…" on a locked item says it skipped it. (56551cb)
- In the Final and the tiebreaker, "Use this style elsewhere … in this round" styles only their own slides (it restyled every board clue). (56551cb, d213ca8)
- Image editor: a caption font just picked shows once it loads (Apply waits for it); Ctrl+Z and Ctrl+Y work while a slider, colour or list has the focus; Remove crop and Reset all set the crop shape back to Free. (56551cb)
- Player files: a drawing or file added during play comes back after a reload or Resume game; the same file open in a second tab waits, paused, with Play here instead (both tabs overwrote the saved game); resuming in one window no longer closes another page's audience window; the start screen shows the audience window's line and warns when it's closed by accident; ⬇ Download as .brainrot shows its progress and ignores extra clicks; the buzzer-room line names the button that goes back into the room. (3ace03b, 4b3d8c8)
- In a browser that blocks site data, the builder opens its editor (it said the game was open in another tab, with no way out), and player files still play there, saying they can't save progress. (4b3d8c8)
- Stream: the join code shows on clues, in a corner the words leave free (a text box's whole frame counted as taken, so it was hidden on almost every clue). (78d7354)
- RPG rounds: a currency pile with no currency set stays put when picked up (it vanished and gave nothing), and the checklist warns about it; the shop's "Short by" row follows the buyer's money (Undo, Redo and score changes update or clear it); "Sell anyway" after "Other price…" charges the price typed; undoing a Regroup brings split view back. (78d7354, 739919e)
- Board games: deleting a space during play no longer says "? moved to Start". (78d7354)

## 2026-10-05

### Fixed
- RPG rounds: the plain arrow keys move the party (as the sample's note says), unless a video or sound on screen takes them; a question from a card's action fills in its value as the amount; Compare on a card starts on a stat both sides have other than HP (a fight's Power); G or Numpad 5 with one party says everyone is already together; taking out a player whose sheet is on stage takes the sheet off too (viewers saw a dimmed, empty stage).
- Board games: "Who goes first" makes it the winner's turn (it only named them); Next turn says when it skips a player or gives someone another roll; Enter with nothing to move says to roll first (or N once moved) instead of asking for a player.

## 2026-10-04

### Added
- The sample game opens with an Introduction (a slides round), and ＋ Add round › Start from a template has 🖼 Welcome and rules (a welcome slide, then how it plays) and 🎁 The sample game, so it can be added to a game that already has rounds.
- Phone buzzers: before the room starts, its card says it runs online (this computer and the phones need the internet, on any network), and warns when this computer seems to be offline.
- Phone buzzers: players can change their colour on their phone (🎨 Change your colour, under the buzzer), from the colours no other player has. It's on by default; turn it off with "Players can pick their colour on their phone" on the Phone buzzers card. It isn't offered with teams, where the host picks each team's colour.
- Phone buzzers: the audience sees who has a phone connected, with 📱 on the "Starting soon" lineup and on each player's score plate. It goes away when that phone disconnects.
- Phone buzzers: while someone else is answering, a phone that hasn't buzzed yet says "You can still buzz" (to get in line in case they miss) instead of "Wait".
- ✍ Everyone answers: a clue can have every player answer in secret on their phone. Tick "✍ Everyone answers" in the clue editor. When it opens, nobody buzzes: each phone shows the clue and an answer box, and the answers go to the host only. The host panel lists them with ✔ / ✘ for each player (the clue's value, as Award / Deduct). The stream shows "✍ Everyone answers" with a dot per player that fills in once their answer is in, never the words. Showing the answer locks them, and each phone keeps its own answer in sight. It needs phone buzzers; without them the clue plays as usual.
- A new kind of round, Slides: slides shown one after another, for an introduction, the rules or a break, all in one round. Add one with ＋ Add round › Slides; the first goes at the start of the game as the Introduction. Type each slide's text in the box or on the canvas, and use ＋ Add slide for more. In play, N (or a click on the stage) shows the next slide and Shift+N the one before; on the last slide the main button is Next round ▶.
- Wheels: a slice can mean "Spin again". Mark it with ↻ in the wheel editor, or add one with ＋ ↻ Spin again slice; a slice named "Spin again" or "Respin" counts too. When the wheel lands on one, the host's main button is ↻ Spin again (W), and on a "land once" wheel it never gets used up.

### Fixed
- Stream: the game's title on the Starting soon card is big again (it always shrank to its smallest size); "🔔 Buzz now!" no longer covers the clue's first line, and the pill stays solid while the stage's glow pulses; a long Final category no longer runs under "Make your wagers…" and the scores; the Final's spotlight card keeps its size when "✔ CORRECT / ✘ WRONG" comes in; one pop for several players with long names says how many ("4 players +$200") instead of cutting the names off. (1c26f90, 5050c71)
- Start game puts a Daily Double still to place on a clue with something on it (it could land on a blank one in a half-built game being tried out); the board's "placed" note says when Start will place the rest at random.
- Board editor: Backspace just after Enter in a category's name goes back to fix the name (it wiped the top clue); fewer rows or categories says how many written clues it removed.
- Ctrl+S saves from the clue editor too (it said to close it first).
- The pre-game bar has a "⚠ … things to check" button that brings the folded list into view (it could be below the fold); the Final's editor note says how wagers can be held to a player's score ("Ignore the limits").
- Phones: an answer edited and not sent says "Not sent yet" (it kept saying ✔ Sent), and a sent one shows what the host has; "Reconnecting…" covers the buzzer fully and, after a while, says to check the Wi-Fi with a Try again now button; tapping your name says "Joining as …" at once; Ask to join with no name says to type one; "Too early" says you buzzed before it lit up; a wager's error shows right under its box.
- Phones: the buzzer fits a landscape screen without scrolling; on small phones the colour picker scrolls into view; 🎨 Change your colour is hidden while the host is away (the pick was dropped) and once the game is over.
- Daily Double: with nobody picked yet, 1–9 pick who found it (they typed into the wager box), and the player buttons show their numbers.
- N on a clue with a player picked and no points given says so first (Enter awards, X marks wrong, N again closes), instead of closing the clue and losing their points.
- Final reveals: in a short window (1280×720) the how-to starts folded, so every player's row is in view.
- Wording: the "Starting soon" countdown says it shows in the audience window; the no-room question's button is "Not yet" (not a second "Back"); Settings' buzzer server note and the ⌨ list's W say what they really do; the Final's and RPG title cards mention N.
- Final: a second Final straight after another starts with "Ignore the limits" ticked again (it kept the last Final's choice); Redo back onto the Final question starts its countdown and think music again.
- ✍ Everyone answers: reopening a clue players already answered shows each phone its own answer again (phones had lost theirs, and could send a new one over it).
- Board games: Undo of a move puts its count back in the Steps box, so Enter moves it again (the roll was lost).
- ⚙ Settings: a number or buzzer server typed in and then closed with Esc is saved (it used to last only until the app restarted).
- Open…: deleting a Recent game keeps the keys in the list instead of dropping them on the page; deleting the last one shows your BrainrotSaves saves (when there are any) instead of closing; the BrainrotSaves list starts on its first save.
- Checklist: a "Go to a screen" button on an item, wheel slice or die face whose screen was deleted, a "Reveal / Hide an object" button whose object was deleted, and a Shop object with no shop chosen are listed as pointing nowhere (they weren't).
- Board games: Move by dice the app can't read ("2d6+1") says it rolls a d6, in the editor and on the checklist; saved dice are found by their name in any case; "Make it a…" offers Undo when it replaces landing buttons.
- RPG editor: shrinking a map or deleting a row or column says when the party now starts elsewhere and which doorways now lead nowhere (as deleting a screen does); "Go to a screen" works when the main map has no screens but another does (it said to add an RPG round); a screen picker shows what a side really leads to when a choice isn't taken.
- Items › Import CSV: a file with a header but no "name" column doesn't import its header as an item, and the note counts the items imported (not blank rows).
- An exported game file too big for the browser says to ask for the .brainrot (not the exporter's "Save a .brainrot instead"); exported files no longer carry the editor page's last screen-reader message; ⬇ Download as .brainrot in a player-only file says where it went and which files weren't in it, and says nothing when its save picker is closed.
- Desktop: autosave no longer fails while the "Autosaves to keep" box is empty or 0.
- Closing the audience window mid-game no longer plays the last few sounds all at once on the host (they could go out on stream).
- A wheel slice's or die face's video or sound pauses under the cover (K), as the other media do (viewers kept hearing it).
- A countdown shows over a pop-up, wheel, dice or shop on screen (it ran hidden under them, only its time's-up sound heard), and on the results screen too.
- "🔔 Ann is answering" no longer shows over the answer once it's revealed (picking who gets the points isn't someone answering).
- A board round left without a name gets "Round N" on its title card, not a blank one.
- The timer's seconds box: 0, a negative or a huge number starts the default countdown (it was an instant "TIME'S UP!").
- Phone buzzers: phones don't get question text viewers can't see yet (see-through, or coming in seconds later, like a hint); the seat list isn't redrawn when nothing on it changed (a tap mid-redraw was lost, and a screen reader's place in it); "This game is full, trying again" isn't hidden behind "Reconnecting…"; the keyboard no longer covers the ✍ answer box.
- Desktop app: an audience window that lost its host (the host page reloaded) finds it again, instead of staying frozen while a second one opens.
- Media: a file deleted while still used on slides is named on the checklist ("1 deleted file still used (3 places): not saved with the game. Undo the delete, or take it off those slides"), instead of a "media file missing" that the Media page couldn't find.
- A column of clues pasted on a category's name without tabs (a plain list) takes each line as one whole question: commas inside it no longer split it into a question and an answer.
- Import clues › Replace the board: a category that gets another name loses the old one's picture (its new name shows), and every tile is a plain clue again (not the wheel, dice, ✍ or countdown of the clue that was there); imported clues take the theme's clue text; a first row with an answer of just "A" (or a "$") is a clue, not a header; more than 10 categories says which were left out.
- Board editor: emptying the Categories or Rows box and clicking away changes nothing (it removed all but one).
- Clue editor: after Ctrl+Enter or Alt+arrows to another clue, Ctrl+Z undoes as it should, and typing in two clues is two undo steps.
- Final wagers: undoing a wager the host typed no longer wipes other players' wagers that came in from phones meanwhile (nor does a long step, like the Players dialog's, take back a step logged while it was open).
- Final wagers: once the question has been on screen, phones can't send wagers any more, even after a Ctrl+Z back to the wagers (the panel says so).
- Final: N on the question reveals the answer as the button does (with its sound; it only stopped the music); in the reveals, 1–9 spotlight player N as numbered everywhere else (it was the Nth in the reveal order); the "press N again" note says "go on" for a Final in the middle of the game; the reveal rows' buttons say whose they are to screen readers; with the limits off, a player's score shows as "their score $X (no limit now)", not "max"; N in a wager box with wagers missing says who's missing.
- Final: taking a player out after a Final was played no longer changes its reveals, and bringing them back doesn't put them in a later Final.
- Daily Double: a wager fixed in the Amount box after the question showed is the wager for the quick ✔/✘ and for Show wager too; Enter in the wager box with no player or over the max says why; True Daily Double gives the keys back to the wager box; the player picked taken out meanwhile is unpicked.
- Rematch: a ✍ clue's answers and the wagers taken from phones in the last game don't carry over.
- Phone buzzers: ✕ Close the room and turning Buzzer mode off ask first when phones are in the room (they'd all have to join again).
- The Final round editor's "Players with a score of 0 or less can play it" box shows what the game does for older games (off).
- Board games: with a movement wheel, D after the move no longer spins again (Enter would have moved the player twice); D at a fork says to pick the way first; a slice saying "Back 2" (or "← 2") moves back; being sent back past Start doesn't offer its "when passed" bonus; ▶ Run all on a space with a roll, spin or question in it (a fight) runs just that one, now ▶ Start, and the host presses the outcome (it ran the win and the loss together); a removed player's last move's buttons go with them.
- Board games and RPG rounds: D, Enter and the move keys don't act unseen under the round's title card (it says to start the round first).
- Resuming a game with the editor's changes: Undo no longer puts back the boards, screens and maps from before the changes, and a party left on a screen deleted since goes to one that's there.
- Rematch starts from the game as saved, not from the copy just played with its live changes (✎ Edit board, improvised screens, items left lying), which were for that game only unless kept with 💾 Keep in game.
- RPG and board games: a secret item worn by a player no longer shows on their avatar on stream; the ± on a stat past its limit (after Buy anyway) says where it is.
- Slides rounds: on the last slide, a click on the stage goes on to the next round, as N does (it did nothing).
- Slide editor: after a right-click menu (Cut, Select all…), the keys stay on the slide. In the clue editor, Esc with items selected deselects them first, wherever the keys are; the next Esc closes the clue. Before, it sometimes closed the clue at once.
- ✍ Everyone answers: a ✍ clue plays as usual (with buzzing) when no buzzer room is running, or the room's server can't take answers; before, nobody could buzz or answer.
- ✍ Everyone answers: hiding the answer again doesn't let phones change theirs; an answer sent just before the answer showed still reaches the host; the first right answer picks next (not whoever was ticked last); random Daily Doubles never land on a ✍ clue; a line break typed on a phone is a space ("George Washington", not "GeorgeWashington"); a phone that hasn't sent one shows "waiting…".
- Slides rounds: ◀ Slide shows in the host panel (only Shift+N went back); a countdown started on one shows on stream; with something busy on top (a wheel spinning), N doesn't skip to the next round; the theme's clue text and "Use this style elsewhere" include their slides ("this round" is the round's own slides); the player-only home lists them; adding the first one says it went to the start of the game.
- Phone buzzers: a colour picked on a phone mid-game is no longer an undo step (Ctrl+Z stays with what the host did).
- A player-only game file uses the buzzer server it was made with, even when this browser has another one saved (from another file or the app).
- Phone buzzers: showing the answer closes the buzzers. Phones say "Clue over", a press then counts for nothing (nor gets in line), a wrong answer after it doesn't open them for the rest, and U says why they stay closed.
- Phone buzzers: the join code on the stream no longer covers anything on a slide. It moves to a corner with nothing under it, shrinks to just the code if that's all that fits, and stays off a slide with something in every corner.
- Slide editor: a click that wobbles a pixel no longer nudges the item (or snaps it to a guide) when the slide is drawn small, as in the clue editor.
- Slide editor: clicking one item of several selected now selects just that one (dragging still moves them all).
- Slide editor: lining up items with a locked one selected lines them up with it (it stays put) instead of ignoring it; Space evenly shows only when three or more unlocked items are selected.
- Slide editor: Duplicate makes unlocked copies of locked items, so a copied background on top can be clicked and moved.
- Drawing pad: Clear can be undone (↶ or Ctrl+Z), and Insert says so when everything drawn was erased instead of doing nothing.
- Editing a screen live during play: dropping several files at once is one undo step again (it was one per file).
- Cover (K): Google Drive and Streamable videos stop under it too (they kept playing, and could be heard); they start again from the beginning after it.
- After the host page reloads and reconnects to the audience window, the host's media controls (and Space, M and the arrow keys) find a paused video or a Drive/Streamable player there again.
- A scores window left open when the host page reloads reconnects by itself: it shows the scores again once the game's back, Exit closes it, and keys pressed in it work. Its "host left" note no longer says to reopen the audience window.
- Audience window: a long game title on the Starting soon card shrinks to fit, and the banner gives way, so the phones' QR code is never cut off. Long player names stay on one line ("…") on the end screen, the Final spotlight and the Daily Double card instead of running off the stage. A long clue caption stops short of the join code in the corner.
- Phone buzzers: undoing a wrong answer after the buzzers had reopened (and someone buzzed) no longer makes the next clue start with that old buzz "answering" on every phone; the Buzz order list starts afresh too.
- Phone buzzers: a quick ✔ or ✘ on a player who isn't the one answering (a blurted answer) no longer reopens the buzzers and takes the turn from the one answering.
- Keys list (?): the buzzer-mode number keys now say that, with someone answering, they pick player N as well (to judge both), and how to let the one answering go.
- Phone page: "Not you? Change player" asks first, and warns when the host has locked the seats (you couldn't get back in).
- Pre-game: "Daily Doubles not placed yet" no longer stays up when the board has no room for more (one a category, on a standard tile); 🎲 Place now says so instead of "Placed 0 Daily Doubles".
- Editor: emptying the ⭐ Daily Doubles box to type a new number no longer sets it to 0; it keeps its number until you type one.
- Teams: a team whose name was left blank is called "Team 2" on stream (as its box suggested), not "Player 2".
- Final round: the Think time box keeps its number when emptied, and is at least 5 seconds (blank or 0 played a 30-second countdown it didn't show).
- ＋ Add player (or team) picks a number no one has yet, so it doesn't make a second "Player 3".
- Pre-game: Ctrl+Z bringing back a deleted player gives back their start score too, and sample players keep their place in the list (they moved to the bottom).
- Board games: a "Move ±N" for one player no longer drops another player's fork waiting for a way (and its steps left), nor takes over the last move (the main button went back to 🎲 Roll for a player who had moved).
- Board games: at a fork the main button says 🔀 Pick a way, and N says to pick first instead of quietly dropping the steps left (Next turn ▶ beside it still does, on purpose).
- Board games: D (or 🎲 Roll) after the player has moved this turn says so instead of rolling, so Enter can't move them twice; type a number for an extra move.
- Board games: 🔀 Shuffle keeps the turn with whoever had it; giving someone the turn by their name drops a pending Roll again and the last player's landing buttons.
- Board games: ◀ Previous turn (Shift+N) goes back to the turn before as it was: a skip or Roll again that the Next turn used up is owed again, and that turn's move and landing buttons come back (it gave the turn to a player who was meant to miss it, and offered 🎲 Roll again).
- Board games: a move back that stops at a fork no longer offers the space it just stepped back from.
- RPG: an item's "party" actions (a group heal, a teleport) work on the party of the player using it, not the party viewers follow; and an item whose actions did nothing ("Pick who it's for first") is no longer used up.
- RPG: undoing (or redoing) a merge or join of parties puts viewers and the movement keys back on the party they followed before it.
- RPG: Alt+Q/W/E/A/D/Z/X/C move the party on a Mac too (Option+letter types other characters there).
- Shops: "Other price…" for someone short of it says so (with Sell anyway) instead of taking their gold below zero.
- RPG: picking up a pile of currency past the player's max takes only what fits and leaves the rest on the screen (it all vanished); with no room at all it says so.
- RPG: players arriving on a screen are never placed in a ⛔ No-go area (they could land on the lava it marked); they stand along the edge beside it, or a little further in.
- Board editor: pasting a two-line category name (copied from another category) into a category's name pastes the name, instead of writing its two lines over that category's top two clues.
- Clue editor: with the 🖼 Tile image picker open, Ctrl+Enter and Alt+arrows no longer move to another clue (the picture then went on that one).
- Board editor: ×2 and ÷2 also change tiles that have a value of their own (imported clues keep theirs), and ⧉ Duplicate category gives the copy's slides their own items (as a copied clue has) and no longer names an unnamed category " (copy)".
- Find: empty tiles are no longer listed, and a match in a tile's "Tile shows" text goes to that box.
- Board editor: the "🖼 A picture on …: where does it go?" bar stays with the tile it was dropped on while the board changes (an Undo, a category moved); it put the picture on whatever tile was then in that spot. If that tile goes away, the bar goes too.
- 📁 Media: files used only on tiles left empty for now count as used, so 🗑 Delete unused no longer deletes them (making the tile playable again showed a missing file); where a file is used says "(empty tile)".
- Picking a file of another kind in a file picker (the dialog's "All files"): it's added to 📁 Media but not used there, as a dropped one isn't (a video as the theme's background showed nothing, a picture as a sound played nothing).
- Uploaded fonts: a font replaced with 🔗 Replace file… shows at once (it kept the old one until a reload), and one whose file arrived after the game opened (reopened from Recent games, found again) is used without a reload.
- 🎨 Theme: a warning when clues, answers and scores are hard to read on the tile color, and the Clue text color box shows the color clues are actually drawn in (it showed white).
- 📁 Media: a file you renamed keeps your name when you 🔗 Replace it (it took the new file's name), and Find missing files finds it by its own file name too (renamed files stayed missing).
- Shops: switching what a row sells no longer keeps the old item's price on it (a Sword sold for the Potion's 5). Prices and stock can't go below 0, stock is whole, and "Buys back at 0%" means it doesn't buy things back (it took them for nothing).
- Wheel slices and dice faces: the Steal amount keeps its number when emptied to retype (it saved Steal 0) and can't be negative, and a Timer below 0 means no timer (it offered "Start -5s").
- Dice with custom faces have at most 100 sides (the faces past 100 rolled with no label or effect), and lowering the sides says which faces went (Ctrl+Z brings them back).
- Wheels: unticking "Each slice can only land once" mid-game puts the slices that landed back on the wheel, and the Restore count no longer counts slices deleted since.
- Shops sharing a stock pool really share it from the start: the stock begins at the number any of them has, wherever the first sale is (a shop left at ∞ sold the pool's item without end, and each shop counted down from its own number).
- Screen readers: the host panel's status line no longer reads the countdown out every second (it says "Time's up" once), nor the 📱 phones list when it opens.
- Keyboard: hiding the timer (✕) leaves the keys on its Start button, and closing the 📱 phones list (✕ or Esc) puts them back on the 📱 chip (they were lost to the page).
- RPG and board-game host panels say who is selected, which party is followed and whose turn it is to screen readers (it was shown by color only), and the ⏭/🔁 marks are named. An object on the RPG stage opens its card with Space too, not just Enter.
- Keyboard: on the play screen, when the button that has the keys goes away or turns off (Stay after 🚪 Exit, ± Adjust score's Done, a score typed in a chip, ↶ Back to here in the log, the timer's buttons at Time's up), the keys go to the nearest button still there instead of being lost.
- 📜 Log in one window: it takes the keys when it opens, the host panel under it can't be tabbed into meanwhile, and closing it gives the keys back to what opened it.
- Keyboard in the editor: when the button that has the keys goes away (🗑 deleting a round, a stat, an item, a shop, a wheel slice, a die, a file, a space; a clue's last extra slide; the 🌐 Link box closing), the keys go to the nearest button still there instead of being lost.
- Screen readers in the editor: the wheel or dice open in 🎡 Wheels & Dice is announced, the score-effect boxes on slices and faces have names, the "Add many at once" box has one, 🌐 Link says whether its box is open, and the board-game editor's Spaces / Board backdrop / Off-board zones switch is announced as buttons that say which is shown (it claimed to be tabs with arrow keys).
- "Reduce motion on stream": viewers see "🔔 Buzz now!" and TIME'S UP again (they vanished at once); they show for their moment and then go, without moving.
- Reduced motion: the host's own copies of the stage (the mirror of the audience window in two-window play, and the 🎨 Theme and board-images previews) follow the computer's reduce-motion setting like the rest of the host's screen; the audience window follows only "Reduce motion on stream" (the buzz-now light stopped glowing on stream when the host's computer asked for less motion).
- Desktop: a save whose old file another program had open (antivirus, OneDrive or Dropbox syncing it) or that's read-only no longer goes quietly to Documents as if the app's folder couldn't be written (leaving two versions); it says what happened and to save again.
- Desktop: an autosave and a Save of the same game at once no longer share a temporary file (which could put half of one in place), and a save in progress no longer has its backup cleaned up as if left over from a crash.
- Desktop update: the new version is on the disk before it takes the program's name (a power cut right after could leave half a program), a failed swap that can't be undone says where both files are, a connection that goes quiet ends the download with a message instead of leaving "Updating…" for good, the download stops as soon as it's too big, its errors are in plain words (no long links), and in a folder that needs administrator rights (Program Files) it says so.
- Desktop: files opened from Explorer one right after another each open under their own name (one could get another's name, or be dropped), restarting from Sound help waits for a save or export being written, and a few errors read plainly (no "os error" codes).
- Exported games: one that's whole but too big for the browser opening it says so (try Chrome or Edge on a computer, or ask for the .brainrot), instead of "this file is incomplete, ask for it again", which only got the same file again. One opened in a preview that can't run it (an email or phone preview) says, after a while, to save it and open it in a browser. Its first screen says it can't change the game and that your own games in the builder aren't touched, and one made without phone buzzers says it has none instead of promising they can be set up.
- First run in a browser: the "Add your first round" screen says the game is kept in this browser as you work, and that 💾 Save gives you it as a file to keep.
- Phone buzzers, for screen readers and small phones: when a wager box opens the keys go into it (and back to the buzzer after), with what it's for said first; errors are said once, not twice; BUZZ! and "You're answering!" are said at once instead of after whatever was being read; the sound button is named by what it says ("Sound on" / "Muted") and is bigger; a taken seat's "ask the host to free it" is readable; long names wrap; the small line inside the buzzer stops at three lines; and on short screens a long clue takes less room so the buzzer stays in view.

## 2026-10-03

### Added
- **A Final round's question can have several slides**, like the tiebreaker's and a board clue's: ＋ Add slide in the
  Final's editor (◀ Earlier, Later ▶, ⧉ Duplicate, 🗑 Delete slide). In play, after the wagers, N (or Next slide ▶, or a
  click on the slide) shows the next one and Shift+N the one before, viewers see where it is (● ○), and the host's notes
  show the slide on screen and the next one; then Reveal answer ▶ as before.
- **The tiebreaker clue can have several question slides**, like a board clue: ＋ Add slide in its editor (with ◀ Earlier,
  Later ▶, ⧉ Duplicate and 🗑 Delete slide, and the same keys on the tabs). In play, N (or the main button, or a click on
  the slide) shows the next one and Shift+N the one before, viewers see where it is (● ○), and the host's notes show
  the slide on screen and the next one; then 👁 Reveal answer.

### Fixed
- Desktop: pressing Save while a big HTML export was still writing could make the next Save write "Game (2).brainrot" instead of replacing the game's own file. Both saves now keep their notes.
- Desktop: closing the app while an export asked "Export anyway?" no longer says a save is in progress (nothing is written while it asks).
- Desktop: opening several game files at once from Explorer could show one file's name with another's contents, or a stray "No file to open." message.
- 🔊 Sounds: a preview kept playing, with no way to stop it, when its sound was switched off or its file removed; it now stops. Clicking ▶ on two sounds quickly no longer leaves the second playing with a ▶ on its button.
- In two-window play, a cue whose chosen file the audience window hadn't loaded was silent; it now plays the built-in sound there, as the Sounds tab says.
- Update check: a failed Check for updates no longer hides the notice and Update button for a newer version already found. A failed check at start-up now says so in ℹ About instead of leaving the line empty, and Firefox's and Safari's offline errors read "Couldn't reach GitHub (offline?)" too.
- Desktop update: if the new version was put in place but the app didn't restart, the button now reads Restart into the new version instead of downloading it again.
- **Clue editor: unticking Empty tile on a Daily Double raises the ⭐ Daily Doubles count**, as the board's own menu does.
- **Clue editor: Alt+arrows leave dropdowns (Alt+↓ opens them on Windows) and, on a Mac, text boxes (Option+arrows move
  the cursor) alone**, instead of jumping to another clue.
- **Round tabs on a narrow window (in a row): dragging one drops it before or after by left or right**, not top or bottom.
- **Buttons (on spaces, items, objects): an emptied number box keeps its number**: a "set HP to" left blank no longer
  set HP to 0 in play, and an emptied Seconds no longer started a broken countdown.
- **Stats & Items: a stat's Start, Min and Max can be typed over** (a minus sign isn't lost, and an emptied Start doesn't
  jump to 0); an emptied Min or Max means no limit once you leave it.
- **Stats & Items: emptying a player's own starting text** gives them the stat's start again, not a blank.
- **A shop charging a stat that's no longer a number** charges the first currency (or points) instead, and the
  checklist says so, instead of every purchase failing with "Short by …".
- **RPG: with the main map left empty (its screens moved or deleted), the party starts on the first map that has
  screens**, instead of the round having nowhere to start.
- **RPG world editor: moving the start screen (when none was chosen) to another map says where the party starts now.**
- **RPG world editor: deleting a map says what now leads nowhere** (doorways, side exits, Go to buttons, the start),
  as deleting screens does.
- **RPG world editor: "Make it the main look" keeps doorways arriving at an object there** (at its match in the new
  picture), instead of showing "⚠ Deleted object".
- **RPG: ＋ a screen beside one during play stays within the 16 × 16 grid**, so the map can still be edited after.
- **Board editor: text dragged out of a category's name drops as text**, instead of moving the category.
- **Board editor: copying, pasting or reusing a Daily Double raises the ⭐ Daily Doubles count** (Ctrl/Alt-drag, Paste
  clue, Duplicate category, Use this tile again), so the checklist doesn't warn and 🔀 Randomize doesn't take it off.
- **After a right-click (or Shift+F10) menu, the focus goes back to the tile, card or field it was opened on**, so the
  arrow keys, Delete and Ctrl+V go on working there; so does closing the "where does the dropped picture go?" question.
- **Phone buzzers (buzzer server: publish it again to get these): after a wrong answer, places count without the one
  who missed** (Carol is told she's next behind Bob, not "3rd"); **a clue opened with the buzzers closed no longer
  brings back the last clue's buzz order** ("You're 2nd" on a clue nobody buzzed on); **kicking a phone that's asleep or
  closed keeps it off that seat** when it comes back.
- **Phone buzzers: a phone whose browser can't save anything keeps its seat through a dropped connection**, instead of
  being told to tap its name on a seat that shows as taken.
- **Undoing an award gives the picker back**: with "the last correct player picks next" on, Ctrl+Z took the points
  back but left the star (and the phones' "picks next") on that player.
- **Phone buzzers: undoing an award puts the buzzers back as they were** (the player marked wrong by mistake can answer
  again, a right answer undone reopens the clue), and Redo as they were after.
- **Phone buzzers: deducting from several players at once locks them all out**, so none of them is handed the clue next.
- **Board games: the Steps box fills once the dice (or the movement wheel) have landed on stream**, so ▶ Move can't end
  the roll early; a move pressed while it's still rolling waits ("Still rolling…").
- **Board games moving one space at a time: while someone is at a fork, the turn's way buttons step aside** for the
  fork's own (which go on with its steps left), instead of moving the fork's player 1 space and dropping the rest.
- **Board games: "Move ±N spaces" for several players keeps the first fork to pick and the mover's own landing
  buttons**, instead of the last player moved taking them over.
- **RPG: dragging a selected avatar takes along only the selected players on the same screen** (and, to another screen,
  the same party), not ones elsewhere or out of their own party.
- **Wheels & Dice in play: a score card follows "This was for"**: tagging a player after the spin lands makes its
  Confirm score them (it kept scoring the picker), until you pick on the card itself.
- **Custom dice: the host's card acts on the face viewers see**, and every other die whose face has an effect gets its
  own buttons and score card (two dice with score effects no longer drop the second one).
- **A 🎯 Pick a player wheel spun with others keeps the player it picked** when the spin is tagged for someone else.
- **Under the cover (K/B), a video or sound that starts on its own waits too** (an answer revealed meanwhile whose slide
  autoplays a song), and plays when the cover comes off, like the ones already playing.
- **An audience window opening or coming back shows the cover (or Starting soon) at once**, never the stage under it
  for a moment.
- **The scores-only window hides the plates under the cover**, so judging the Final behind it doesn't show on stream.
- **The cover card says "📱 Players' buzzers" when the room takes no new players**, not "Buzz from your phone".
- **Countdown: ↺ Restart goes back to the time it was started with**, not that time plus the +10s added since.
- **Countdown: −10 taking the last seconds off a paused countdown runs it out** (Time's up on the host panel and its
  sound), instead of the stream saying TIME'S UP! while the panel waited at 0s.
- **Final: T and the panel's Start button start the Final's own think time**, not the board's default.
- **A stat a shop took past its min or max isn't pulled back by the next change**: gold at −2 after "Buy anyway" went to
  0 on the next − (the log said −1), and gold over its max after a sale lost the extra on the next +. Now a change
  moves it by that much (never further past the limit).
- **The Log's Scores tab no longer undoes points spent or earned in a shop on their own** (the item and the stock
  stayed): those say "in a step", and 🕘 History undoes the whole purchase or sale.
- **Taking an item takes a copy that isn't being worn first** (the worn sword stays on the avatar).
- **A player card's emptied stat box keeps the stat** instead of setting it to 0 as a step.
- **Settings: emptying a number box to type another keeps its number**: an emptied "Keep N autosaves" no longer saved
  1 (and the next autosave deleted the game's older ones), and an emptied "every N minutes" no longer turned autosave off.
- **Phone buzzers: emptying "A phone that buzzes too early waits" keeps the wait** instead of setting it to 0.
- **Players: the "Deleted … ↶ Undo" note goes once Ctrl+Z has brought the player back**, so it can't add them twice.
- **Settings: "Back to the defaults" clears the buzzer server's old Test result.**
- **Final: a 0 filled in for a player with nothing to wager goes when they have points to wager again** (given in the
  round before, after going back), so they can wager them instead of the question showing with their 0.
- **Final (teams): "sent by" stays on a phone's wager after leaving the wager screen and coming back.**
- **End screen: "Co-winners declared" and "… won the tiebreaker roll-off" only show while there's still a tie**, not
  after a re-judged reveal left one player first.
- **A pasted or imported round brings everything its buttons lead to**: a wheel, dice, item, shop or stat that only an
  item's Use button, a wheel slice or a dice face points at comes along too, instead of being left pointing nowhere.
- **Wheels, dice, items, shops and stats that come in as copies are named apart** ("Potion (copy)") from this game's
  own, like worlds already were.
- **A round with no name keeps the name it showed when copied or imported** ("Round 2", not "Round") in the Paste
  menus and the History step.
- **"Use this style elsewhere › Everything in the whole game" includes the tiebreaker clue.**
- **Theme: using a whole theme (one of My themes, a theme file or code, another game's) restyles the clue text** as
  its Clue text font and color say, like ↺ Reset to… does, instead of changing only clues added later.
- **Theme: "Use in this game" says so when the theme's pictures and fonts can't be stored** (storage full or blocked),
  instead of closing with nothing changed.
- **A theme or rounds from another game keep their uploaded fonts** when this game has a different file under the
  same id (one replaced since): the text shows the incoming font, not this game's or a fallback.
- **Image editor: ↺ Reset all (or undoing past a crop) leaves the Crop tool**, so clicks on the picture work again.
- **Media: Shift+click with a filter on picks only the cards on show**, so "Delete selected" no longer takes hidden
  files with it.
- **Media: an uploaded font used as the theme's Clue text font counts as used**, so "Delete unused" keeps it.
- **On stream, a long clue caption stops short of the slide dots** instead of running under them.
- **Importing clues no longer hides them on wheel and dice tiles**: filling a board leaves its 🎡/🎲 tiles as they
  are (they already have something on them), and replacing a board or pasting a column makes a wheel or dice tile it
  writes into a question tile. Before, the clue went on the tile but play spun the wheel or rolled the dice instead.
- **A checklist line clicked right after moving or deleting a round opens the right round** (or nothing, if it was
  deleted), instead of the round now in its old place or an empty editor.
- **The checklist warns about item, wheel and dice buttons that point nowhere**: an item's Use button whose shop,
  stat, item or wheel was deleted (or with nothing chosen), and the same on a wheel's slices and on dice. Clicking the
  line opens that item, wheel or dice. Before, it said ✓ Ready to play, and the button only failed in the game.
- **Release numbers: a changelog line that only uses the word "breaking" no longer makes a major release.** v2.0.0
  was one of those (a slide-editor fix): nothing in it changed saves, and every older save still opens.
- **Final: a player put back in during the reveals can still have their wager typed** once their spot comes up, instead
  of "wager undefined" with no box and no way to judge them.
- **Wheels & Dice: after a 🎡 Test spin or 🎲 Test roll, the preview follows your edits** (slices, names, colors, sides,
  faces) instead of staying on the test, and clicking a slice finds the right row.
- **Wheels & Dice: an emptied score or range box keeps its number**: a blank "Multiply score ×" no longer set the score to
  0 in play, and a blank From/To no longer caught every total (or none).
- **Wheels & Dice: Custom faces can be turned off on a die with more than 100 sides.**
- **Wheels & Dice: new and copied wheels and dice get names nobody has** (no second "Wheel 3", "Wheel 1 (copy 2)"
  instead of a second "(copy)").
- **Phone buzzers: "Edit here instead" in another tab keeps the buzzer room** for that tab to pick up, instead of
  forgetting it (the phones were left in a room nobody came back to).
- **Phone buzzers: resuming a game without buzzers from the pre-game screen forgets the pre-game room it closed**: a
  reload mid-game no longer sends the host back to the pre-game screen.
- **Phone buzzers: picking a second player while one is answering** (to give both points) no longer opens the buzzers
  again on every phone.
- **Phone buzzers: undoing Buzzer mode on the pre-game screen closes its room for good**: a reload no longer brings back
  the closed room with Buzzer mode on again.
- **Desktop app: ⬇ Export theme works** (the app refused to save a .brainrot-theme file: "That isn't a file name the
  app can save").
- **Desktop app: a game saved as a new file is remembered as that game's**, so a later Save of another game with the same
  title (with "replace the last save" back on) never replaces it.
- **On stream, a clue slide's pictures stay under the join code, the "Buzz now!" frame, captions, pops and tools**: a
  picture stacked high in the editor could cover them (until a countdown started).
- **The Starting soon countdown no longer flashes a wrong time** (the time since the audience window opened) as it starts.
- **Board games: deleting a space in the middle of a both-ways path joins the path up** (A ⇄ B ⇄ C leaves A ⇄ C), in
  the editor and in ✎ Edit board, instead of leaving two dead ends.
- **Board games: Duplicate and "＋ Add a space after it" on a both-ways path keep it both ways**, instead of a fork whose
  other way jumps back.
- **RPG: changing an object's class drops the old class's settings**: a character turned into a doorway no longer keeps
  💬 Talk and 🛒 Shop on its card in play.
- **RPG world editor: deleting the screen "🎯 Pick on the map" started from stops picking**, instead of leaving clicks on
  the map doing nothing with no note saying why.
- **Slide editor: Duplicate and Paste keep how the items are stacked** (a caption over a picture sent to the back stays
  over the copied picture, instead of going under it).
- **Slide editor: Esc closes the Background ▾ box** first, instead of closing the clue or only deselecting.
- **Slide editor: a file uploaded through the wrong button** (an .mp4 through 🖼 Image) goes on the slide as what it is,
  not as a broken picture; Replace… with another kind of file says so instead of breaking the item.
- **RPG: ＋ New look… starts its objects as they are by now**: a key already picked up stays picked up (it can't be
  picked up twice), a moved chest stays where it was moved.
- **RPG: ✎ Edit screen keeps objects dropped in play on every look**, not only the one on screen while editing (a
  dropped sword no longer vanishes when the host switches back to the original look).
- **RPG: a tag typed twice** ("poisoned, poisoned") is kept once, so the stats strip draws it once and doesn't break.
- **Phone buzzers: a phone whose seat was freed while it slept** shows the seat list when it reconnects ("Your seat was
  given…"), not its old buzzer that no longer did anything.
- **Phone buzzers: "Tap your name to take it back here" works**: the seat another tab or phone took back is tappable
  on this one ("Yours, on another tab or phone"), and takes it back with no name to give again (teams too).
- **Importing an items CSV keeps the worn look** (picture and place on the avatar) of items already in the game; only
  the slot comes from the file.
- **Changing a stat's type resets its start** (and the players' own starts) to the new type's default: Gold starting at
  10, turned into a Yes/no, no longer starts every player ticked.
- **A shop buys back at 100% at most**: a typed 150% let players sell an item for more than they paid.
- **⚙ Settings' "Back to the defaults" leaves how games are shown alone** (the audience window, the Going live?
  checklist), which the dialog doesn't show.
- **Esc closes the clue from its Type, Value, Countdown and Tile shows fields**, as from the quick fields.
- **A double-click on ◀ Prev round goes back one round**, not two (its second click landed on the new round's ◀ Prev
  round).
- **A Daily Double wager is whole points** (150.5 becomes 151), like the Amount box and Final wagers.
- **A spent "land once" extra wheel has no result on the next spin**: its last slice's score card no longer comes back
  to be confirmed twice, and tagging who the spin was for no longer re-tags an older 📜 Log line.
- **A pasted theme code followed by words on the next line** ("have fun") reads, instead of "damaged or cut off".
- **An extra "land once" wheel whose slices have all landed stays put** when the wheels spin, instead of starting over
  on slices that already landed.
- **Short names on a crowded player wheel stay whole** ("Al", not "Al…").
- **A tiebreaker winner who's no longer first shares their place again**: after a later score fix put someone else on
  top, the winner and the player they'd beaten showed as 2nd and 3rd instead of both 2nd.
- **RPG: giving a single stackable item** joins it to the other player's stack (one "Potion × 2"), instead of a second
  row of one.
- **A copied board-game round gets its own zones**: renaming a zone in the copy renames it on that round's Send to
  buttons and in the log, not just in the editor.

## 2026-10-02

### Added
- **A guide to setting up your own buzzer server** (free, on Cloudflare, about 10 minutes) in the README's new "Set up
  your own buzzer server" section: install, log in, publish, paste the address into ⚙ Settings › Buzzer server and
  Test; updating it, publishing from a GitHub fork, and what to do when something's wrong. ⚙ Settings › Buzzer server
  links to it (**How to set up your own ↗**), so does the ▶ Play screen's ⚙ Set up phone buzzers… (it opens there).
- **🗂 Pick a category wheel**, built in: on a Jeopardy board, a slice for each category that still has clues to play.
  Spin it from the host's 🎡 Wheel menu (its ✎ leaves categories out or changes their chances); it's listed in the
  editor's 🎡 Wheels & Dice too.
- **Ready-made wheels**: 🪙 Coin flip, 👍 Yes or no, 🎱 Yes, no or maybe, 🔢 1 to 10, 🎰 Point wheel (points, a Double and a
  Bankrupt that change the score), 💰 Double or nothing, 🌀 Chaos (steal, swap, double, halve), 🎁 Rewards, 😈 Punishments,
  🃏 Truth or dare, 🔤 A to Z and ⏱ Time limit (its countdown starts when it lands). Add one to the game from
  **📋 Ready-made wheel…** in the editor's 🎡 Wheels & Dice (then change anything), or spin one as it is from the host's
  🎡 Wheel menu (**📋 Spin a ready-made wheel…**; ✎ Edit wheel's Save as keeps it).
- **The built-in 🎯 Pick a player wheel is listed in 🎡 Wheels & Dice**, with what it does and where to spin it.
- **The "Starting soon" card on stream lists who's playing**: each player (team) in their color, with a team's members
  who joined from their phones under its name. With the phones' join code on the card too, the banner and the names
  are smaller, so it all fits.
- **Board games: "Make it a…" kinds of space**: 🛒 Shop, 👹 Boss / fight, ❓ Question / clue, ⏭ Skip a turn, ↩ Back 3
  spaces and ⭐ Star (bonus points), in the space's card, its right-click menu and ✎ Edit board during play. Each fills
  in what landing on it does (replacing its landing buttons), a color and an emoji drawn in the circle; a space still
  called "Space N" takes the kind's name. A Shop space opens the game's first shop, or makes one; a Boss fight rolls,
  scores 200 for a win, and for a loss takes 1 HP (when the game has HP) and sends them back 2. One undo step each.
- **Board games: ⑂ Add a fork here** on a picked space (its card, or right-click it): a new space beside the way on,
  as a second way, that meets the first again a space later.
- **RPG: 👹 Enemy** on a screen's tools: a character with its own HP and Power (viewers see them), a 🎲 roll button and,
  when the game has HP, an HP −1 button for whoever fought; its host notes say how to fight it with Compare on its card.
- **RPG: ＋ New shop… in a character's (or a shop object's) Shop box and an "Open a shop" button's**: it makes a shop
  selling the whole catalog and picks it, and a line under the box says shops are set up in 📊 Stats & Items, with a link
  there. The box used to offer only "—" when the game had no shop.
- **＋ Add round → Mini quest**: a 3-screen adventure with a village shop (a Potion and a Sword), gold to find in the
  forest and a boss guarding a hidden treasure, with the HP, Gold and Power stats it uses.

### Changed
- **The Final's wager step says it once**: under "Category on screen · taking wagers (only you see them)" the panel now
  just says "Tick who plays and enter each wager."
- **Board games: landing on a space counts as passing it** — the host gets its "when passed" buttons too ("Landed on
  Start (counts as passing): +$100"), so landing on Start still pays. The editor says so beside "When passed" ("landing on it counts too").
- **Board games: no numbers in the spaces' circles** (a space called "Space 4" no longer shows a 4); a space shows its
  kind's emoji, its picture, or nothing, and its name under it when ticked.
- **Phones, wagers**: the wager box is headed "Your wager" under the Final's name or "Daily Double — you're up!" (it
  said "Final Jeopardy!: time to wager" and then "Final: your wager"), and a wager sent says it can change "until the question shows" (there's
  no separate lock step any more).
- **Try a sample game no longer selects its first round's name**: the focus goes to the round's tab, so a key
  pressed next doesn't type over "Jeopardy!".
- **Host panel: ⌨ (keyboard shortcuts) sits beside 🚪 Exit**, and with the controls beside the stage the bottom bar is
  three tidy rows: ↶ and ↷ (their tooltips say what they'd undo) with 🔊 Sound, Log, Players and Rules on one line.
- **RPG: the host's 🗺 Map button is now "🗺 Map on stream"** (it shows the map to viewers), so it isn't mistaken
  for ⤢ Full map.
- **Slides: Ctrl+arrows resize the selected items** from the keyboard (Ctrl+Shift+arrows: 10 pixels at a time):
  → and ↓ make them bigger, ← and ↑ smaller; pictures and videos keep their shape. Listed in ⌨ Shortcuts and the slide editor's Tips.
- The image editor's hint beside **Stickers** is no longer in shouted capitals.
- **Phone buzzers: a player back on a new phone gets their seat back without a 2-minute block.** In the phones list, a
  seat taken by a phone now has **Free seat** (for someone who moved to another phone or browser: it blocks nobody)
  next to **✕ Kick** (which still keeps that phone, and others on the same Wi-Fi, off the seat for 2 minutes). On
  the phone, a taken seat says "Taken · is this you on a new phone? Ask the host to free it", and says when the phone
  that has it is away. Free seat needs the updated buzzer server; with an older one only ✕ Kick shows.
- **With Teams on, the ▶ Play screen's list is 👥 Teams**: "＋ Add team", "each row is a team; people join it from
  their phone", and who joined each team from their phone under its row.
- **Phone, joining a team: the name box says "Your name (your team sees it)"** (e.g. Zoe), so it doesn't read like a
  name for the team.
- **Phones say where you came when the game ends**: "You came 1st" with "with $700 🎉" (or "tied for 2nd", "Your team
  came 1st"), and it stays up when the host closes the room. Needs the updated buzzer server.
- **Board games: making a space a kind (Shop, Boss, Star…) shows its name on the board**, and the space's card shows
  which kind it is (worked out from its landing buttons, also for spaces made before). The sample game's and the
  templates' special spaces (Bonus, Go back, Nap time, Roll again) show their names and an emoji, so viewers can tell
  them apart.
- **The sample game's players are red, green and yellow** (two of them were blues that looked alike on the blue theme).
- **Small laptop screens**: a round's buttons at the top are shorter (▲, ▼, ⧉ Duplicate, 🗑 Delete) so its name stays
  on one line; an adventure's host notes sit beside its name, and a board game's tips above the board take one line,
  so the map and the board start higher up. In play on a short window, an adventure's movement pad and map come right
  under the parties, ahead of the improvising tools.
- **N does the main thing on a clue too**: whatever the host panel's main button shows (the next slide, 🔔 Open the
  buzzers, 👁 Reveal answer, ▦ Done ▶ board). R and Esc work as before. When the board comes up its first open tile
  has the focus, and the status line says "Pick a tile on the board (arrows + Enter)".
- **Start game ▶ shows its key** (Ctrl+⏎) on the button, not only in its tooltip.
- **Phone buzzers: a dropped phone shows**: 📵 on that player's name in the host panel, and "📵 phone offline 0:12" in
  the 📱 phones list.
- **Phone buzzers: "🔔 Buzz now!" on stream** when the host opens the buzzers ("When I press U"): a light around the
  clue while they're open, and the words for a moment.
- **Phone buzzers: the stage's "📱 Buzz in" badge** says "📱 Players' buzzers" when nobody new can join (seats locked,
  or every seat taken and phones can't add players), and otherwise, on a clue, also says the site to go to.
- **The Final's wager screen says "max $400 (their score)"** instead of "TV max $400", and the host info's Wagers list
  follows the players' order while wagers come in, with "waiting…" for the ones still to come.
- **The buzzer room lasts the whole stream, not one game**: Exit › Keep & leave keeps the room open (phones say "The
  host is setting up", as after ◀ Back to editor) and Resume goes back into it, same code, nobody joins again; only
  Discard & leave, leaving the results or ✕ Close the room closes it. Opening another game and pressing ▶ Play asks
  "Keep buzzer room XVGZ and its 5 players?" (Enter keeps it): the players and their phones carry over, Buzzer mode on.
  The bar over the editor says ▶ Play asks to keep it once another game is open.
- **The audience window stays up between games**: ◀ Back to editor and Exit no longer close it, so OBS keeps its capture
  source; in the editor it shows the game's "Starting soon" card (with the room code when a room is open). The bar over
  the editor has a ✕ to close it (asked first).
- **Game over has ▶ Next game…** beside 🔁 Rematch: it opens Open… / Recent games for the stream's next game, keeping
  the room, its players and the audience window, and the results stay viewable from the editor.
- **Resume asks "How is it shown?" with the display you used last picked**, so Enter resumes in it.
- **The audience window's "Click to enable sound" is a small chip in its corner** instead of a big orange box over a
  dimmed stage (which was on stream), and a window already clicked isn't asked again after it reloads.
- **One status bar over the editor**: the room left open, the game kept to resume (or a finished one) and the audience
  window share one compact line that stays in sight; the page itself no longer scrolls under it.
- **A rematch's card on stream says "Rematch! Starting soon…"**.
- **Opening a game over unsaved changes says what really happens**: the button is **Open anyway** (or **Reopen anyway**,
  **Start new anyway**), not "Discard", and the note says the game you leave is kept in this browser, where Open… →
  Recent games brings it back. With the browser's storage full it says going on loses it.
- **⬇ Export HTML moved into the header's ⋯ menu as "⬇ Export as a web page…"**, which says what it's for (one file that
  plays the game in any browser, without this app). Beside Save it read like the way to host the game. While it
  exports, the header says "Exporting the web page…".
- **Open… lists Recent games and Saved files apart**: Recent games are the games New and Open… replaced (kept in this
  browser), and **Saved files: Browse…** opens a game file you saved or were sent.
- **🎨 Theme: an empty My themes points to 📂 Import theme… and 📂 Use a theme from another game…**, and saving a theme
  says it's kept in this browser (⬇ Export theme takes it to another one).
- **The sidebar's Tiebreaker shows as "＋ Tiebreaker (optional)"**, muted and dashed, until it's turned on (it looked
  like a round of every new game).
- **📊 Stats & Items is in the sidebar once there's an RPG or board game round** (or stats, items or shops in the game):
  a game of Jeopardy rounds doesn't use them.
- **Clue editor: on the last clue, Next ▶ becomes Done ✓**, which closes it (it used to just grey out).
- **💡 Tips are open the first time you see each editor page** (the board, the slide editor, board images, the RPG map,
  the board game), and closed after that unless you open them.
- **An empty category name says "Type a name, or paste a column of clues"**, and the Jeopardy board card under "Add your
  first round" mentions 📥 Import clues… for clues already in a spreadsheet.
- **Host panel: − Deduct names the player and amount like ＋ Award** ("− Deduct Bob −$200").
- **The 4th default player color is a brighter blue** (it was navy, which vanished on the Classic theme's blue tiles and
  dark score bar). Games keep the colors they were saved with.
- **Avatars with initials read at small sizes**: under 48 px they use the plain UI font, not the condensed display font
  that made two letters a blob.
- **Phones: the 🔔 button in the header says "Sound on" or "Muted"**, with a tooltip saying what a tap does.
- **RPG rounds: the top of the round is plainer**: "Players start on" (was "Party starts at"), a line on how to add
  and draw screens, and the world settings (World, World name, ＋ New world, ⋯) tucked under **⋯ Advanced: carry this
  adventure into another round** (open when the game has more than one world or the world is shared). Map settings
  say what's in them, Ways out says what it is, the screen tools say 🚩 Arrival point, and a screen's own look is
  "Normal look".
- **RPG: the editor comes back to the screen you were editing** after another tab (📊 Stats & Items…) or a test play,
  not the map grid.
- **RPG in play: an object's card says what it is in words** ("Character", "Doorway"), as does the list of objects
  here ("Old Man · Character"), never codes like "npc".
- **RPG in play: an object's card no longer scrolls the pad and the minimap away** on a short window: they stay
  pinned at the top of the panel while it scrolls to the card's foot.
- **Layers list: RPG objects show what they are** (🧙 a character, 📦 an item, 🚪 a doorway…) instead of 🅣.
- **Board games: a space's two ＋ Add button say which they are**: "＋ Add button (when passed)" and "＋ Add button (when
  landed on)".
- **The 🪙 Gold stat preset starts at 10** (it was 0, so a shop couldn't be tried at once); games made before keep theirs.
  The 20-space loop template gives 2 of the game's gold for passing Start when it has gold, and the sample game's board
  game gives 2 Gold for passing Start.
- **▶ Test this round** in the editor (at the top of a round, and in a round tab's right-click menu): plays just that
  round straight away, with the game's players (or three sample players), marked 🧪 Testing this round. Nothing is
  kept: the game you left to resume stays as it was, and a buzzer room left open stays open. 🚪 Exit goes back to the
  editor on that round.
- **A short "✅ Going live?" checklist on the ▶ Play screen**: how the game is shown, whether the buzzer room is open
  and how many phones joined, whether the audience window was clicked so it can play sound, and a link to test the
  sound for Discord / OBS. Each line gets a ✓ as it's done; ✕ hides the list (🖥 Display shows it again).
- **The game's name can be changed on the ▶ Play screen** (✎ Rename beside the title, which shows on stream), and a
  game still called "Untitled Game" says so there and in the editor's checklist (a click there goes to the title box).
- **⚙ Set up phone buzzers… on the ▶ Play screen's 📱 card**, when phone buzzers aren't set up yet: it opens ⚙
  Settings right there, at the buzzer server's box, instead of sending you back to the editor. The card says it in
  plain words.
- **The ▶ Play screen remembers how you show the game** (🖥 Single window or 📺 Separate audience window, kept on
  this computer). With the audience window picked and not open yet, Start says **📺 Open audience window & start** and
  opens it, so OBS has the right window to capture from the first second.
- **Start game with Buzzer mode on but no buzzer room asks first**, in the bar at the foot of the screen: 📱 Start the
  room first, Start without phones, or Back. It used to start a game no phone could join.
- **Starting the buzzer room scrolls its card into view**, and the bar beside Start shows the room code and how many
  have joined (at 1280×720 the code and the QR code were below the fold, under that bar).
- **Leaving a game asks once: keep it to resume later, or discard it** (🚪 Exit › Keep & leave / Discard & leave).
  A game kept is one line over the editor (Resume game, Resume with my edits, Discard, and ✕ to put the line away),
  and ▶ Play no longer asks "Start a new game anyway?": the ▶ Play screen offers **▶ Resume it** (or Resume with my
  edits) at the top, and Start game replaces it.
- **The audience window says "🔊 Click to enable sound" over the picture until it's clicked** (browsers keep a new
  window quiet until then), so it's seen in the window and in the OBS preview; the host's "Going live?" gets a ✓ once
  it's clicked. It used to be a small note shown only while the mouse moved over the window.
- **The host panel's "📱 Phones off" chip says "No buzzer room: click to start one"** when hovered (it said "who has
  joined").
- **Board games: space names are hidden from viewers unless you tick "Show name on the board"** for that space, in
  the editor's space card or in ✎ Edit board during play (or right-click a space: 👁 Show name / ⊘ Hide name). This
  applies to games made before too, so their names disappear from the stage until you show them; **Names on the board:
  Show all / Hide all** over the editor's board (and in ✎ Edit board) does them all at once. While you edit, you still
  see every name, with the hidden ones dimmed and marked ⊘. The circles' numbers and icons stay as they were, and the
  board doesn't move. Each change is an undo step ("Showed the name of “Bonus”").
- **Slide editor: several items selected get the same tools as one**: ⤒ Front / ↑ / ↓ / ⤓ Back and a **Lock** box
  (ticked when they're all locked) beside ⧉ Duplicate and 🗑 Delete, laid out as the Inspector's Position is for one
  item.
- **Slide editor: "Move to the slide's…" Left / Center / Right / Top / Middle / Bottom sits under X, Y, W and H** in the
  Inspector's Position, instead of below Lock and Delete at the very bottom.
- **Slide editor: a turn within 3° of level settles on level** (0°, 90°, 180°), so a slightly tilted item is easy to
  straighten; Alt turns freely, Shift still steps by 15°.
- **Multi-slide clues: the slide tools say ◀ Earlier / Later ▶** (not bare arrows that read like "previous / next
  slide"), and a later question slide's empty text says "Click to type what this slide adds", as its field above does.
- **🖼 Media: a card's Replace… and 🗑 Delete sit side by side** (they were stacked on two lines), and **"used 3×" says
  where** when you point at it: the slides, the theme's background or banner, 🔊 Sounds, category and tile pictures,
  board images.
- **Slide editor: tooltips on 🖼 Image, 🎬 Video, 🔊 Audio, 📋 Copy slide and 📋 Paste slide** (a greyed-out Paste slide
  says to copy a slide first).
- **Desktop app: save and open errors in plain words**: no more "(os error 32)" at the end, and a file another
  program has open or a full disk says what to do ("Close it in the other program and try again", "Free some space on
  the drive and try again"). The same for a failed ⬆ Update ("Download it and put it in place of this .exe yourself").
- **⌨ Keyboard shortcuts lists the pre-game screen's keys** (`Ctrl+Enter` starts the game, `Ctrl+Z` / `Ctrl+Y`,
  `Enter` in a player's name), `Home` / `End` on a clue's slide tabs, and `Shift+F10` for the slide's right-click menu.
- **README and the spec brought up to date**: My themes and theme sharing, ✎ Edit board in play, dragging RPG players
  and objects together, the host panel's layout, the simplified Final, the in-game keys (`Shift+N`, `E`, `?`), and
  where the desktop app keeps what.

### Fixed
- **Going back to a Final whose reveals had started (◀ Back from a later round) opens the reveals**, not the wager
  screen, where a player the Final took to $0 was over their cap and dropped from the Final on the next visit.
- **Opening a layer's rename and leaving it as it was changes nothing**: no undo step, and the layer keeps following its
  text or file name (it used to be pinned to the label it had then).
- **Desktop app on Windows: retitling a game only in case** ("my quiz" → "My Quiz") no longer deletes the autosave just
  written (Windows sees the old and new names as one file).
- **Recent games no longer loses newer entries after storage was full**: a game that couldn't be kept isn't written
  again later over the newer list, and keeping one is no longer reported as failed because another save is still
  waiting (so "Reopen previous game" shows when it should).
- **A buzzer room that couldn't be reached no longer pulls a reload back into the pre-game screen** after ◀ Back to
  editor (or takes the room back from the window that hosts it now).
- **A phone asking to join always gets an answer**: a name of only invisible characters asks for a real one, and too
  many tries in a minute says to wait, instead of "Waiting for the host…" with nothing on the host's side.
- **Emptying 📋 Most players keeps its last value**, instead of dropping it to the players listed (which turned new
  players and phone join requests away as a full game).
- **⏸ Cover keeps the stream quiet**: the party's steps, pick-ups, coins, damage, a roll or a spin the host makes under
  the cover no longer play on stream (viewers see only the cover card).
- **Board games: a space's own "Roll 2d6"** no longer fills the Steps box when the board moves with the same dice; only
  the movement roll does (Roll again on it too).
- **Desktop app: a second click on ✕ while a save is being written** no longer closes the window when the first click's
  wait runs out; it closes once the save is written, as the first click asked.
- **Saving a very big game in Chrome or Edge** downloads it when the pack took too long to build for the browser to
  open its "Save as" window, instead of saying "Save failed" and saving nothing.
- **Turning Buzzer mode off in the editor (with an undo) closes the buzzer room waiting for ▶ Play**, as turning it off
  on the Play screen does; ▶ Play no longer goes back into the room with Buzzer mode on again.
- **Phone buzzers on one Wi-Fi no longer suffer for one phone's kick or flood**: a kick keeps the kicked phone off that
  seat but not the other players already in the room from the same house; after a phone floods the room, a seated
  player on the same network who reconnects gets their seat back at once (new joins from there still wait 30 seconds).
- **A game file whose category has fewer clues than the board has rows** opens with empty tiles in the gap, as meant,
  not blank clues that showed on the board, held the round open until played, and could be picked for a Daily Double.
- **Release notes no longer repeat an older change** when only its changelog line was edited (its commit hashes added),
  and such an edit no longer makes a fixes-only release a bigger version step.
- **A double-click on the host's main button can't put the answer on stream**: its second click no longer lands on the
  👁 Reveal answer the button just turned into (after "Show question ▶" on a Daily Double, or 🔔 Open the buzzers).
- **Questions that quote a name with a dot in it** ("Forget “St. Patrick’s Day”?") keep the name whole in their title.
- **The clue editor opens another clue at its first question slide** (from Find or an undo), not at the slide number
  the last clue was on.
- **The Final's wager screen: Enter and the first focus go down the rows in the order they're shown**, also after a
  player is unticked and ticked back in (they followed the reveal order, jumping around).
- **Phone wagers: a wager the host took from a phone and then cleared** (an emptied box, an undo) no longer still says
  "✔ Sent: $500" on the phone; the player can send one again. Needs the updated buzzer server.
- **Phone wagers with teams: someone who joins a team after the wagers began** no longer sees a teammate's wager
  changed after they joined (only one they send themselves). Needs the updated buzzer server.
- **Board games: Esc while ✎ Edit board is on** closes the 📜 Log or a dice or wheel first, as anywhere, instead of ending
  the edit.
- **Board games with one player (or after 🔁 Roll again)**: the next turn offers 🎲 Roll again, instead of staying on
  Next turn ▶ for good.
- **History names an RPG round's start in its own words** ("Changed where the party starts in round “Adventure”"),
  not as a board game's ("Made “?” Start").
- **🕘 History's filter can always be cleared**: with a filter typed, its box and ✕ Show all stay even when only one
  step is left (it went on hiding steps with no way to clear it).
- **Board games: two quick Ctrl+clicks add two spaces**, not three (the double-click added one more), in the editor and
  in ✎ Edit board during play.
- **▶ Test this round's end screen has no 🔁 Rematch either** (it kept the test as the game to resume, too).
- **The ▶ Play screen's ▶ Resume it opens the audience window** when that's the display picked, as Start does (the
  game resumed in a single window, answers and host notes on stream).
- **▶ Test this round's end screen no longer offers ▶ Next game…**: it kept the throwaway test as the game to resume,
  in place of your real one (🚪 Exit goes back to the tested round, as before).
- **Phones list: "📵 offline" times stay right on the ▶ Play screen** before a game and after a rematch (they only
  counted during a game, so a phone back since could still say "offline 3:12").
- **Ctrl+arrows on a picture keep its shape exactly**, however many presses (its shape slowly drifted).
- **Board games: a space landed on after going round a loop** shows its passing buttons once, not twice (once as
  "Passed", once as "Landed on"), so they can't be pressed twice by mistake.
- **📊 Stats & Items on a small laptop**: an item's row stays on one line (its name box gives way a little), instead of
  its 🗑 dropping onto a line of its own.
- **RPG host panel: the minimap is no taller than its map**, so a small world no longer leaves an empty band under it;
  and the objects here don't repeat a kind their name already says ("Arrival point", not "Arrival point · Arrival
  point").
- **The host's notes during a Daily Double's wager** say the question is "(not shown yet)" (they said "(on screen)" while
  viewers still see the Daily Double splash).
- **↺ Reset in a wheel's ✎ edit box** brings back the slices switched off on a quick, ready-made or category wheel
  (it used to keep only the ones left on).
- **RPG minimap: a party of three or more on one screen** stays in that screen's cell (their dots overlap), instead of
  spilling down over the screens below as if some were there.
- **Adding a second adventure (the Mini quest template) opened ⋯ Advanced with its world settings.** It stays shut
  now, with one line: "Its own world (separate from Adventure)".
- **Buzzer mode: after a right answer the main button reopened the buzzers**: once someone gets the clue right, the
  main button is 👁 Reveal answer (then ▦ Done ▶ board), 🔔 Open the buzzers is only a quiet button beside it, and
  "→ Next in line" no longer offers the clue to someone else. The same with teams and after a reload.
- **The Final's reveals went round and round**: N went Show wager → Next player → Show wager… without anyone being
  judged, so "3 still to judge" never ended. Now once a wager is up the main button is ✔ *Name* right (C), with
  ✘ Wrong (X) beside it, N waits for the judging, goes only to players still to judge, and ends at Finish game.
- **The Final's wager screen kept the keys in a wager box**: with phones sending the wagers no box takes the focus, and
  N in a wager box (or Enter in the last one) shows the question once every wager is in.
- **The Final's back button named the wrong round** after jumping to the Final with the round list ("◀ Back to Board
  game" from Jeopardy!): it's now "◀ Previous round (*name*)", which is where it goes.
- **A negative score was hard to read on stream** (red on the blue plate at 720p): it's now white on a dark red band.
  RPG and board-game name tags under the avatars are bigger (they were 8–12 px tall at 720p).
- **"Added a sample game…" and other editor messages stayed up after going to play** (and back): a message goes when
  you go somewhere else.
- **Closing the audience window by accident went unnoticed** (the stage just grew): the host panel now says
  "📺 Audience window closed: viewers see nothing" with a Reopen (A) button until it's back.
- **After a reload, Resume warned "Click the audience window once…"** for an audience window that never reloaded and
  had been clicked: the window is asked whether it may play sound instead.
- **"Resume with my edits" showed when nothing had been edited** (after a reload too): it shows only when the game in
  the editor differs from the one kept.
- **Randomize Daily Doubles' tooltip gave the wrong way to set one by hand**: it said to click a tile (that opens the
  clue); it now says right-click a tile → ⭐ Make it a Daily Double.
- **Host panel: the status line during the category reveal said "Round intro"** with no progress; it now says
  "Revealing the categories: 2 of 6" and how to go on. On a cleared board it says "Round complete!" without "Pick a
  tile on the board", and the ↶ Reopen controls wait until the intro is over.
- **Daily Double: the picked player's score was hard to read** on their colored chip; it's in the chip's own text color
  now.
- **Single window: 🙈 Hide left no hint of how to get the controls back**; the first time, a short note says "Press H to
  bring the controls back".
- **Board games: arrowheads hidden under a space's name show again**: a link coming into a space from below (11 → 12
  and 12 → Start on a new board) ended under the name, so it had no arrowhead; it now stops just past the name.
- **Slide editor: Undo and the 🕘 History name what was done to the items**: a paste of a text box and two shapes was
  "Added 3 text boxes", a duplicate "Added shape", Cut "Deleted…", lining up "Moved shape" (just the one that moved),
  locking several "4 changes" and a restack "Restacked items". Now: "Pasted 3 items", "Duplicated shape “Star”", "Cut 2
  shapes", "Lined up the top edges of 4 shapes", "Spaced 3 items evenly across", "Moved image “cat.png” to the slide's
  left edge", "Locked 4 shapes", "Sent shape “Star” to the back", and ▲ ▼ in the Layers list "Brought image “cat.png”
  forward".
- **ℹ About no longer says to delete your saves when removing the desktop app**: "Delete these folders too" took in
  BrainrotSaves, where your saved games are. It now says to delete the app's two data folders and keep BrainrotSaves,
  and says the timed autosaves go there too.
- **Desktop app: Exit closes the scores-only window (`Shift+A`) too**, also after the host page was reloaded (only the
  audience window closed then).
- **Desktop app: opening a `.bak` backup or a `.brainrot-theme` file with the app** ("Open with", or dropped on the
  `.exe`) opens it, as Open… and dropping it on the editor do. It did nothing.
- **⌨ Keyboard shortcuts said a picture dropped on a tile always becomes the tile's face**: it asks (in the question,
  or the tile's face), as the 💡 Tips under the board say.

## 2026-10-01

### Added
- **🎨 Theme: Save changes to a saved theme**: when the game's theme came from one of My themes and you've changed it,
  **💾 Save changes to “Name”** puts the changes in that saved theme (it asks "Overwrite “Name” with this look?" first).
  **💾 Save as new theme…** is always there. Built-in themes are never overwritten: from one of them only Save as new
  theme… is offered (or **Save a copy as my theme…** from its menu).
- **🎨 Theme: right-click menus**: on a built-in theme (use it, save a copy as my theme, export it, copy its code), on
  one of My themes (use, save changes to it, rename, duplicate, export, copy its code, delete), and on the settings: a
  color, a slider or a whole section can go back to the theme it came from ("↺ Reset to Party night", "↺ Reset Colors
  to Classic"), and colors copy and paste between settings. **Shift+F10** or the menu key opens the same menu on the
  card or setting in focus; the **⋯** buttons stay for touch.
- **Board games: ✎ Edit board while you play** (the button above the round's controls, or `E`). Add a space (＋ Space
  then a click, or Ctrl+click or double-click the board), drag spaces to move them, Shift+click a space to connect the
  picked one to it (or 🔗 Connect to…), click a link and press `Delete` to disconnect it (or make it both ways, or
  reverse it), and delete a space with `Delete` or 🗑: players on it go to the space before it, and the path closes up
  over it (the host is told who moved where). The picked space's name, color, Secret, Start and its buttons (⚙
  Buttons…, the editor's own fields) can be changed there too, and right-clicking the stage has the same edits. Each
  change is one undo step with a name ("Added space “Space 13”", "Connected Space 5 → Bonus", "Deleted space “Nap
  time” (Ann moved to Space 7)"). The changes are made to this game only; **💾 Keep in game** copies the board into the
  game in the editor, as the RPG's does. The audience window follows as you edit, without the dashed marks the host
  sees (in a single window, viewers see them: the panel says so). Rolling and moving wait while editing; `Esc` or ✓ Done
  editing goes back to playing.
- **My themes**: on the 🎨 Theme page, **💾 Save as my theme…** keeps the game's look on this computer under a name
  (as many as you like; the one "my theme" saved before shows there as "My theme"). They sit under the presets, marked
  ★, and a click puts one on the game (one step: Ctrl+Z takes it back). Each one's **⋯** menu renames it, updates it
  from the game's theme, shares it, or deletes it (it asks first). A saved theme keeps the colors, fonts and layout, not
  the pictures: they stay with their game (pictures would soon fill this small storage).
- **Share a theme as a file or a code**: **⬇ Export theme** writes a small `.brainrot-theme` file, with the background
  picture, banner and uploaded fonts the theme uses (up to 8 MB; it says which were left out). **📋 Copy theme code**
  puts a short code (`BRT1:…`) on the clipboard to paste in a chat: colors, fonts and layout, no pictures or fonts'
  files. **📂 Import theme…** and **⌨ Paste theme code…** show the theme on your board first, then **Use in this game**
  or **Save to my themes**. A damaged or unknown file or code is refused with a message saying why, and the game stays
  as it was.
- **More theme looks**, in folding sections on the 🎨 Theme page (each one is off until you set it, so games look as
  they always did): **Tiles**: alternating colors (checkerboard, by row or by column, with a second color), a
  gradient and its direction, border color and width, rounded corners, glow size, a drop shadow, the values' shadow
  (hard, soft or none) and how played tiles look (used-tile color, dimmed, or hidden). **Categories**: their own color,
  alternating colors, a gradient, and the line under them (any color, or none). **Score plates**: rounded, square or
  pill corners, and a glow on the player in the lead. **Board**: a background gradient and the space between tiles.
  They show the same on the stage, in the audience window, the scores window and an exported HTML game; a preset takes
  them off, and ↺ Plain tiles / ↺ Plain categories do too.
- **💡 Tips**: the long help on the board, a slide, Board images, the RPG map and the board game page folds into a
  Tips line under one short hint. Open it once and it stays open (on this computer) until you close it.
- **An empty Tiebreaker page explains itself**: with no tiebreaker, the page says what one is for, with the switch to
  add it.
- **Clues with several question slides**: lead in with a clue, show more on the next slide, then reveal the answer. In
  the clue editor, **＋ Add slide** adds a question slide after the one open (in its look, empty); the tabs then read
  Question 1 · Question 2 · … · Answer slide, and the open slide can be moved earlier or later (◀ ▶), duplicated (⧉) or
  deleted (🗑), each one a step in 🕘 History. The board tile shows how many it has (▤ 3). When the clue is played, the
  host's main button goes **Next slide ▶** (`N`) through them, then 👁 Reveal answer as before; **◀ Slide**
  (`Shift+N`) goes back one, clicking the slide goes on to the next, and the status line says "Slide 2 of 3". The
  audience window and the phones show the slide the host is on, and the buzzers stay as they are between slides (you
  open them when you want). Daily Doubles play their slides after the wager. Games made before open and play exactly
  as they did (a clue there has its one question slide). Final rounds and the tiebreaker keep one question slide.
- **Team buzzers**: tick **Teams: people join a team, anyone on it can buzz for it** on the pre-game screen's 📱 Phone
  buzzers card (saved with the game). Each player is then a team: on their phone people pick their team (they see who's
  on it) and type their own name, and anyone on the team can buzz. Whoever on it buzzes first answers for the team, and
  the team scores; a teammate's later buzz doesn't take another place in the buzz order, and a wrong answer locks out
  the whole team ("Your team already answered this one"). An early buzz only makes the one who pressed wait. The host
  panel's buzz order says who buzzed ("Ann (Red team)", and "🔔 Ann (Red team) buzzed"), viewers see "Red team is
  answering · Ann", and teammates' phones say "Ann is answering for your team". The 📱 list shows who's on each team:
  **Move to…** puts someone on another team, ✕ takes one person off (or everyone, on the team's own ✕). Without Teams
  nothing changes. The buzzer server has to be updated for it (the 📱 card says so when it isn't); buzzers on keys
  were already gone, so teams are phones only.
- **Wagers from phones**: players with a phone buzzer send their wager from it, and only the host sees how much. On a
  Daily Double, once the host picks who found it, that player's phone shows a wager box with their score and max (held
  to only if the host unticks "Ignore the limit"; then a wager over it is refused on the phone, saying the max); the
  host's wager box fills in as they send, marked 📱 from phone, and the host can still type over it. The other phones
  say "Ann is wagering…". On a Final's wager screen every player ticked in with a phone gets the box (those ticked out
  see "You sit this one out"); the host's row says 📱 waiting… or 📱 $500 from phone ✔, each one sent is a step in 🕘
  History ("Ann’s wager (from their phone): $500"), and players can change theirs until the host shows the question,
  when their phone says "Wager locked: $500". A wager the host changes is the host's, and the phone shows the host's
  amount. With Teams, anyone on a team sends the team's one wager, every member sees it, and the host sees who sent it
  ("sent by Al"). Viewers never see the amounts: the audience window only gets a ✔ that a wager is in (and now gets no
  wager amount at all until it's shown, typed or sent). A phone that reloads shows its own wager again. The buzzer
  server has to be updated for it; with an older one the host types the wagers, and the wager screen says so.
- **Version numbers and updates**: the app has a version (1.0.0 to start; every push to `main` is released as the
  next one, `MAJOR.MINOR.PATCH`), shown in ℹ About. When a newer version is out, the editor says so: the desktop app
  updates itself in place (⬆ Update: it downloads the new `.exe`, checks it's signed with the project's key, saves your
  game and restarts into it), the HTML file offers the new file to download. ℹ About can check any time, and ⚙
  Settings can turn the check at start-up off.
- **Start game places a board's missing Daily Doubles**: a new board says ⭐ Daily Doubles 1 but has none placed, and
  used to play without one. Now Start puts any that aren't placed on the board at random (each board a step in 🕘
  History, as 🎲 Place now is) and says so in a toast. The pre-game screen says how many aren't placed yet next to
  Start game, not only in the folded checks.
- **A player's chip shows how they were marked on the open clue** ("✘ −$400", "✔ +$400"), and pressing the same ✔ or
  ✘ again on that clue does nothing (it's greyed out), so a second ✘ no longer takes the points twice. ＋ Award and
  − Deduct still give or take more on purpose.
- **The host's status line says when ⏸ Cover is on**: "⏸ Viewers see the cover (K to uncover)".
- **⏭ Skip** in the host panel, for the player answering on a phone buzz: they pass with no points taken (they can't
  buzz again on that clue), and the next in the buzz order answers.
- **A volume for each sound** in 🔊 Sounds (0–100%, full volume to begin with): the game plays it that loud, and
  its ▶ preview too. Games made before keep every sound at full volume.
- **An exported HTML file keeps your buzzer server**: the server set in ⚙ Settings › Buzzer server goes into the file,
  so phone buzzers work when it's played on another computer (that computer's own setting still comes first, if it
  has one). Before, the file said "Phone buzzers aren't set up in this copy" with no way to fix it there.
- **Screen readers hear the game**: the host panel's status line, awards and score changes ("Ann +$200, now $1,200"),
  the phone buzz order, a tie, who is answering, toasts and the undo notes are read out from one polite live region
  that's always on the page. A burst of changes is said once, together. (8bb6edc, c34ccb7, 8b514bd, 65c0fb7)
- **A warning before a chroma-key game** when a player's color is close to the key (a green player on a green key): OBS
  would key them out. It suggests another color or the other key. (8bb6edc)
- **The editor's checklist says when a category name is too long** to read on its board. (8bb6edc, 2c772e8)
- **Windows High Contrast**: selected players, pressed buttons and the chosen theme preset are outlined, as box shadows
  and tints disappear there. (8bb6edc)
- **📋 Game rules mid-game**: a small **📋** next to 👥 Players in the host panel opens the same rules as before the
  game. Changes count at once and are kept with the game in the editor (undoable there). When the game is full,
  👥 Players offers **Raise Most players to …** next to the greyed-out ＋ Add player. (1d355db)
- **`Ctrl+Z` / `Ctrl+Y` on the pre-game screen** undo and redo the changes made there (players, rules, buzzers, on
  stream, Daily Doubles placed), the same steps as the editor's 🕘 History, and the list and rules show it at once.
  In a name you've just typed in, `Ctrl+Z` first undoes the typing there, as in the editor. The browser's own undo no
  longer changes a field behind your back. (1d355db)
- **History's Go there for players and rules**: a step in Play › Players, Game rules, Phone buzzers or On stream now
  has **Go there**, which opens the ▶ Play screen at that part. (An undo in the editor never starts a game.) (1d355db)
- **Phone buzzers keep the room through the pre-game screen**: reloading the app on the pre-game screen comes back to
  it in the same room, with the same players, and the phones stay joined. **◀ Back to editor** keeps the room open too
  (phones say "The host is setting up — hang on", and the editor shows which room is still open, with ✕ Close the
  room); ▶ Play goes back into it. The room only closes with Exit / the end of the game, ✕ Close the room on the 📱
  card, or turning Buzzer mode off. (9c17132, 885fe51, 5272947)
- **🔒 Lock seats** (📱 card and chip): no new phone can take a seat or ask to join; players already in still come
  back after a reload. A player whose seat the host takes back (✕) can't tap the same name again for 2 minutes (they
  can take another free one). (9c17132, 885fe51, 5272947)
- **The join code on stream during the game**: small, at the end of the score bar on the board and in a corner of clue
  screens (never over the tiles), and on the cover card (K). On by default while a room is open; the pre-game screen's
  On stream options can turn it off. (5272947)
- **Phones say more**: who got the clue right ("Ann got it" / "You got it!") instead of "Get ready", what's going on
  when there's nothing to buzz ("Daily Double: Ann", and "Daily Double — you're up!" on Ann's phone; who picks next;
  the Final; an RPG or board game round; "The game starts soon"), the points symbol with the score ("Ann · −$200"),
  and "The host's connection dropped" while the host is away. (9c17132, 885fe51, 5272947)
- **Phones**: a short beep and a flash when BUZZ! lights up and when you're answering (iPhones have no vibration;
  🔔 in the corner mutes it; no flash with reduced motion), and **Not you? Change player** under the buzzer to let go
  of a seat tapped by mistake. (885fe51)
- Someone asking to join from their phone pops up a note for the host (and a soft chime when the stream is in the
  separate audience window), not only a number on the 📱 chip. (5272947)
- **Slide editor: line up several items and space them evenly.** With more than one item selected, Left / Center /
  Right / Top / Middle / Bottom line them up with each other (not all at the slide's edge, on top of each other), and
  **↔ / ↕ Space evenly** (also in the right-click menu's Align ▸) spreads three or more. Turned items count as drawn.
  (1461bb1)
- **Snapping while resizing**: the edges you pull snap to the slide and to other items, with guides, as moving does.
  Snapping reaches the same few pixels on screen however big the slide is shown, and uses turned items' real outline.
  `Alt` turns it off. (1461bb1)
- **🖼 Board images › Preview with N players**: the preview's score bar has as many players as the game can have
  (📋 Most players), or the number picked, and a warning says when an image covers a player's score. (9748fcf)
- **Online pictures** (from older games) have Fit and Rounded corners like the game's own pictures. (9748fcf)
- **RPG sound cues**: the party stepping to the next screen, a blocked way, going through a doorway, picking
  something up, coins (buying or selling in a shop) and damage (a button taking HP or another stat down) each have a
  quiet, short built-in sound. Each has its own line in 🔊 Sounds: on by default, previewable, replaceable with your
  own file, or switched off. (0ff069a)
- **Board game editor: copy and paste spaces.** `Ctrl+C` / `Ctrl+V` (and the right-click menus) copy spaces with their
  buttons and the links between them, onto the same board, another board or another game (with the wheels, dice and
  pictures their buttons use). Right-click the board to paste them where you clicked. (d61f2e5)
- **Board game editor: several spaces at once.** `Ctrl+D` and the right-click menu duplicate several spaces (the links
  between them too), and the menu also copies them, makes them secret or deletes them. `F2` (or ✎ Rename) renames a
  space. (d61f2e5)
- **The checklist goes to the screen or space.** An RPG line names the screen ("the doorway on “Cave” leads nowhere")
  and a click goes there; a board game's line goes to the space. The checklist also says when a board has fewer Daily
  Doubles than it asks for (as the ▶ Play screen did), and when a board game's movement dice were deleted. (8e0766c)
- **📦 Item ▾ with no items yet** offers ＋ New item here (made in the catalog and put on the screen) and 📊 Go to Stats &
  Items, instead of a dead end. (ad6b92d)
- **Board game: any space's card from the keyboard**: a **🗂 Spaces…** list in the host panel opens a space's card
  (its landing actions, 📍 Put … here, 👁 Reveal), as a click on the space does, with the focus in it.
- **The slide's right-click menu from the keyboard**: Shift+F10 (or the menu key) on the slide opens it for the
  selected items; ↑/↓, Home and End move through it, and Esc or Tab closes it. Tab through the items on the slide
  now tells screen readers which one it picked ("Rectangle, 2 of 5, locked").
- **🎨 Edit image without the mouse**: **＋ Add text in the middle** (🅣 Text) and **＋ Put 😂 in the middle**
  (😂 Sticker). The caption box, its font and the brush colour have names for screen readers.
- **The Layers list flags an item that's off the slide** ("⚠ off the slide"), where players can't see it.
- **Phone buzzers: a press on a connection that turned out dead still counts.** Back from the background, the phone
  says "Checking connection…" until the room answers; a press made then (or one the room never answered) is kept and
  sent again once the phone is back in its seat, if the buzzers are still open for that clue. If they aren't, it says
  "Your buzz didn't get through — press again" instead of nothing.
- **Phone buzzers: a buzz that reacted faster but reached the room after the race was decided** says so ("faster, but
  arrived late" in the host panel's buzz order and on that phone) instead of "0.00 s behind".

### Changed
- **Board-game editor: the same gestures as ✎ Edit board in play.** Double-click the empty board to add a space (after
  the space that was selected), double-click a space to rename it, and click a link to pick it: its card beside the
  board makes it both ways or one way, reverses it, or ✂ disconnects it (so does `Delete`; `Esc` lets go). Linking is
  called connecting everywhere, as in play: 🔗 Connect to…, ✂ Disconnect, and undo steps named "Connected Space 3 →
  Space 7", "Disconnected …", "Made “Lava pit” Start", "Added space “Space 13” after “Space 9”".
- **Board-game editor: a space's card shows the ways into it too** ("From: ← Space 5 ✂"), and has a **→ Connect to a
  space…** list beside 🔗 Connect to… for connecting without the mouse. The right-click menu lists Connect to… before
  Make it Start (as in play), the ⌨ shortcuts list says the new gestures, and the card is a little wider so 🏁 Make it
  Start, ⧉ Duplicate and 🗑 Delete space sit on one line.
- **🕘 History: a filter box** over the steps ("space", "Memes $400"): only the steps whose names or places have those
  words show, with how many ("3 of 40 steps"); ↓ goes to the first one, `Esc` shows them all again.
- **🔍 Find looks in a board-game space's buttons too** (a slide it shows, a question it asks, a host note), and a space
  or zone found by its notes says which one it is ("Board game › Space “Lava pit”").
- **▶ Play's pre-game screen: two columns on a laptop too** (from 1200 px wide, so 1280×720 and 1366×768): the
  players and phone buzzers on the left, ⚖ Game rules, 🖥 Display and 📺 On stream on the right, so the display choice
  is in view without scrolling. Single window has its 🖥 icon like the audience window's 📺, and the Players card's
  note is shorter.
- **Ctrl+Enter starts the game** from anywhere on the pre-game screen (a name being typed in keeps its typing); Start
  game ▶'s tooltip says so.
- **Players sharing a name are pointed out** under the player list (before and during the game), as viewers can't tell
  them apart on the scores. A name left blank shows "Player 2" (what it plays as) in its box.
- **A board's Daily Doubles not placed yet are a note, not a warning**: Start game places them at random, so a new
  board's checklist line says only "Jeopardy!: 30 clues to finish" (not "…, 1 more to fix"), and the note reads
  "1 Daily Double not placed yet (Start game puts it on the board at random)". The pre-game ⚠ checks still list it,
  with 🎲 Place now.
- **⚙ Settings in a browser**: one line on how saving works there, instead of a Saving and an Autosave section that
  each only said "this is a desktop app setting".
- **RPG rounds: the host panel's list of objects shows which are selected** (outlined in yellow, with "2 selected: they
  drag with the selected players · Clear" over it), and Shift+click (or Ctrl+click) there selects or unselects one, as
  on the stage; a plain click still opens its card. In a single window, where the stage doesn't ring them (viewers see
  it), this is where the selection shows.
- **RPG rounds: in split view, the selected players and objects drag together across the panes**: dragging one moves
  the selected ones on the other party's screen too, by as much, as one undo step (before, only the ones on the dragged
  one's screen moved).
- **RPG rounds: more feedback in the host panel.** ✂ Split off selected says who the new party is and that the pad moves
  them now ("Cy & Dee are Party 2 now: the pad moves them"); ▦ Split view with everyone on one screen says it shows each
  party's screen once they're apart; an object's card opening below the fold of a short host panel scrolls into sight.
- **RPG rounds: a look's undo step says so**: "Village: look “On fire”", "Village: original look", "Village: new look
  “On fire”" (before: "Village: On fire", "Village: the original look"). The look menu's last choice is ＋ New look…
  (its tooltip and question say it starts as a copy), and in a narrow host panel "or drop a picture on the stage" moves
  into ✏ Draw's tooltip, so the movement pad and minimap sit a line higher.
- **What viewers see, polished**: the 📱 join code on stage is in the board's fonts (the code in the value color, as
  on the Starting soon card), like the clue caption across from it; a clue's slide dots are bigger, to count on a
  scaled-down stream, and level with the caption; the end screen sits in the middle of the stage (a game of two no
  longer leaves the bottom half empty) and, with 7 or more players, shrinks only as much as the last place needs; the
  Final's category is in the game's clue font and color (🎨 Theme → Clue text) like its question and answer.
- **RPG rounds: selected players and objects drag together** on the stage. Shift+click (or Ctrl+click) an object to
  select it (a plain click still opens its card; Esc takes the selected objects off, then the players); click avatars to
  select them as before. Dragging any one of the selection moves all of it on that screen by the same amount, keeping
  their places, and stops where the first of them would leave the screen (avatars stay clear of the stats strip), so
  the group keeps its shape. One drag is one undo step ("Move Ann, Bob & Chest"), and the viewers' screen follows. Dropped
  on another screen, a party or a way out, the selected players go there as before (objects stay on their screen).
  Dragging something that isn't selected moves just it, and it becomes the selection. A dragged object now stays wholly
  on its screen, as avatars do. With someone selected, picking a screen on the minimap no longer makes the map jump
  (both clicks of a double-click land on the same screen again).
- **🎨 Theme page, tidied**: a bar at the top (it stays in view as you scroll the settings) says which theme the game
  uses and holds the save buttons; the cards are headed **Built-in themes** and **My themes**, each with a **⋯** menu;
  an empty My themes says how to fill it; the share buttons sit in two labelled rows (This theme / Bring one in); the
  Board section's pictures line up and both have the same ✕ to remove them, with no gaps between its settings; and the
  long notes are shorter. **💾 Save as my theme…** is now **💾 Save as new theme…**, and the saved theme becomes the
  game's theme.
- **Board games: the host panel's main button follows the turn**: 🎲 Roll (`D`), then ▶ Move (`Enter`), then Next
  turn ▶ (`N`). **◀ Previous turn** (`Shift+N`) is right beside it in the same place, no longer up in the corner under
  the timer, both under the stage and in the column beside it. The round's own Roll and Move buttons are quiet ones now.
- **Host panel, buzzer mode**: the buzzers' own things (how they stand, "🔔 Al (Red team) buzzed", ⏭ Skip, → Next in
  line, the buzz order and ↺ Reset buzzers) have a row of their own above the Amount row, always the same height. The
  panel (and, in a single window, the stage viewers see) no longer changes size as people buzz, miss or tie, or as the
  host steps through a clue's slides.
- **A Daily Double with several question slides**: **Next slide ▶** stays the main button until its last slide, even
  though its player is already picked (＋ Award was lit from the first slide). Then ＋ Award is, as before.
- **Viewers see where a clue with several slides is**: small dots at the foot of the stage (● ● ○), until the answer
  shows.
- **The Daily Double wager screen keeps still**: "Ignore the limit" sits next to the wager box, and the phones' line
  (📱 waiting…, 📱 from phone · sent by Al) is there from the start, so nothing moves or grows as a player is picked or
  a phone sends the wager. True Daily Double is greyed out until a player is picked (it said "$0" before), and the
  status line says "Daily Double: who found it, and their wager" (it ended in a lone "·").
- **One main button while the panel asks**: with "Leave this round?" (or Exit's question) up, its answer is the only
  lit button; the main button beside it goes quiet.
- **Board games**: rolling the round's own dice (D) no longer turns the main button into the dice's Close: moving (▶ Move,
  Enter) is next, and the main button stays the round's.
- **Beside the stage** (RPG and board-game rounds): the round's how-to goes under its name and the 📱 / ⏱ chips (one
  line less), and Amount, ＋ Award and − Deduct fit on one line.
- **On a narrow window** (about 1180 pixels or less) the fixed bar's and the action row's buttons are a little smaller,
  so 🚪 Exit stays at the right of the bar instead of wrapping under ↶ Undo.
- **The Final's wager screen says why someone sits out** when it's their score ("sits out: no points to wager (tick to
  let them play)").
- **⌨ Keyboard shortcuts** lists Enter in the Daily Double's wager box (show the question) and in the Final's wager
  boxes (the next wager to type, then show the question).
- A board game's history says "Ann’s turn" with the same apostrophe as everywhere else.
- **Phones, polished**: a long player name wraps onto two lines in the list instead of being cut off; the team name
  form says who is on the team already ("On it: Ann, Al"); a phone waiting for the host to let it in has a **Cancel**;
  "The game is over" offers **Join another game**; a locked wager says "Your wager: $1,300" (or "None sent: the host
  decides"); the max that isn't held to says "(the host may allow more)" instead of "(not enforced)"; and the line
  above the wager box says what's on screen ("Daily Double — you're up!", the Final and its category).
- **The phones say the Final's category** ("Final Jeopardy! · US Presidents") from its wager screen on, as the
  screen does.
- **The 📱 list says how many phones are still on the join screen** (not a player, or not on a team, yet), and with
  Teams the 📱 chip reads "3 people · 2/2 teams" instead of "3 on 2/2".
- **Theme page tidied**: in the folding sections a tick or a color box now lines up with the box or slider beside
  it, the controls column is a little wider, Score plates has its own **↺ Plain score plates**, the banner height
  slider shows its number, and the glow size hint says what to do ("turn on Tile glow (in Colors) first"). The history
  says "Theme: alternating tiles checkerboard" instead of "Alternating tiles: checker".
- **A warning when the category names are hard to read**, like the one for the values: a category color, the
  alternate one or a gradient too close to the names' color says so (under Colors and Categories). The values' warning
  now counts the tiles' gradient too, and shows under Tiles as well.
- **Clues with many slides keep their tabs on one line**: past four question slides the tabs read Q1, Q2… (a screen
  reader still says "Question 1"), and with more than one the answer's tab reads just "Answer". Find and the history
  call the first slide "Question 1" when there are more.
- **The slide tabs work from the keyboard**: they're one Tab stop; ←/→ (Home/End) go along them, and on a question
  slide's tab Alt+←/→ move it, Ctrl+D duplicates it and Delete deletes it (a note says so; Ctrl+Z brings it back).
  🗑 Delete slide is red like the other delete buttons.
- **A theme preview fills its window on a short screen**: Import theme… and Paste theme code… show the board 16:9,
  without black bars beside it.
- **The Final goes straight to its wagers**: there's no "Lock category, take wagers" step any more. When the Final
  starts, its category is on screen ("Make your wagers…") and the host panel shows one wager screen: a row for each
  player with a tick for whether they play (players at $0 or less are ticked out when the round says so) and their
  wager box beside it. Ticking someone out takes their box away; ticked back in, their wager is still there. With
  nobody ticked in, the main button goes on to the next round. The wagers stay secret in the audience window as before,
  and in a single window the warning that viewers can see them stays.
- **Wagers aren't held to the max unless you want them to be**: "Ignore the limits" on the Final's wager screen and
  "Ignore the limit" on a Daily Double are now ticked to begin with, so a wager over the player's score (or the round's
  top value on a Daily Double) goes through. Untick it to hold wagers to the TV max. Players at $0 still get a $0
  wager filled in for the Final, which you can change.
- **A Final wager can still be changed after it's typed**: on the wager screen, and in the reveals until that
  player's wager is shown (or they're judged), each row's wager is a box you can fix. Each change is a step in 🕘
  History that says from what to what ("Ann’s wager: $500 → $300"); after the reveal, fix the score as usual. The
  wager now remembers whether it came from the host or from the player's phone, ready for phones to send their own
  wager later (a 📱 next to it then).
- **The host panel has one layout in every round**: what's going on at the top (with the 📱 and ⏱ chips and ↩ Cancel
  (keep tile) on the right), the players, the row of what this moment needs, then the tools with the round navigation
  at their right, and a fixed bar at the foot that never moves: ↶ Undo ↷ Redo 🔊 Sound ⌨ · 📜 Log 👥 Players ⚖ Rules ·
  ⏸ Cover 🙈 Hide · 📺 Audience ▭ · 🚪 Exit. Undo, Log and Exit are in the same place on the board, in a clue, a Daily
  Double, the Final, RPG and board-game rounds and the end screen.
- **One main button at a time, always in the same place**: the next step is the one blue button, at the right of the
  action row, with its key on it (👁 Reveal answer `R`, ▦ Done ▶ board `Esc`, Show question ▶ `⏎`, Spin! `W`, Roll!
  `D`, Next turn ▶ `N`, the Final's steps `N`, ❓ Tiebreaker clue on a tied end screen). In a clue it goes 🎲 Roll for
  it (a buzzer tie) › 🔔 Open the buzzers › 👁 Reveal answer › ▦ Done ▶ board; while someone is answering, the green
  ＋ Award is the main one. ＋ Award and − Deduct show their keys (`⏎`, `⇧⏎`) too.
- **Questions that ask first are one strip above the fixed bar**: Exit, closing the audience window, leaving a round,
  🔁 Rematch and finishing the Final with players unjudged. Cancel is on the left with the focus on it, the answer on
  the right (red when it can't easily be taken back, as Leave, Close it and Rematch). The same order everywhere a
  question is asked in the app.
- **Leaving a round is a quiet button that always asks**, also from an RPG or board-game round ("Leave Adventure?"),
  where Next round ▶ used to be blue and went at once. A played-out board's Next round ▶ is the main button instead.
- **The Final keeps the panel under the stage** on a wide window (it fits); only RPG and board-game rounds put it
  beside the stage, where the fixed bar is a two-column grid with 🚪 Exit in its bottom-right corner.
- **Buzzers**: 🔔 Open the buzzers is the main button while they're closed; ⏭ Skip, → Next in line and the buzz order
  come after a divider, and ↺ Reset buzzers is last, a quiet button after another one. A tie says it once: "Tie: Ann &
  Bob · 🎲 Roll for it, or pick one" (not "Buzzers open" as well), with 🎲 Roll for it as the main button.
- **On the board the Amount row is folded** behind **± Adjust score** until a player is selected (pressing their number
  opens it too).
- **Labels**: 📺 Audience (📺 Audience ● while the window is open; closing it still asks), 🙈 Hide (for Hide controls),
  and ⏸ Cover turns into a filled orange **▶ Uncover** while viewers see the cover. ⌨ moved to the fixed bar.
- **A wheel or dice tile with nothing to ask** has one way out, the tool's **Close ▶ board** (`Esc`); it no longer shows
  ▦ Done ▶ board, ✔ / ✘ or "Pick who answered" with nothing to judge.
- **The end screen**: on a tie, settling it (❓ Tiebreaker clue, or 🎲 Tiebreaker roll-off when there's no tiebreaker
  clue) is the main button; ◀ Back is quiet on the left and 🔁 Rematch at the far right, away from 📋 Copy standings.
- **Show controls** (with the controls hidden) waits in the top-right corner, off the score plates.
- **The editor and its windows look and work the same everywhere**:
  - Every window's buttons go the same way: **Cancel** on the left, the main answer on the right (💾 Name your game:
    Cancel · Save; Start a new game?: Cancel · Discard · Save first; Import clues, Import rounds, Edit image, Drawpad
    too). Questions the app asks now have a title (the question itself), with the details under it.
  - Windows share one look: the same title, padding and corners; **Browse…** in Open… moved to the bottom, by Cancel.
  - Every page starts the same way: its title, one line about it, and its buttons on the right. A round's page is
    titled with the round's name, its mode beside it ("🟦 Jeopardy board"), and Move up / Move down / ⧉ Duplicate round /
    🗑 Delete round at the same size as other page buttons. Pages of settings and lists stop at a readable width on a
    wide screen; boards and maps still fill it.
  - Deleting looks the same everywhere: a red **🗑 Delete …** button (undoable, or it asks). A filled red button is
    only ever the answer that confirms a delete.
  - Buttons in a row are one size, and a button next to a field is as tall as the field (＋ Add next to Paste a link…,
    ⚙ Settings › Test, ＋ Add world, ×2 / ÷2, 🔀 Randomize, ▶ Start countdown).
  - A focus ring shows only when you use the keyboard, the same accent ring everywhere (fields too). Buttons change
    their background under the mouse (filled ones darken), which never looks like a selected one. Fields and outline
    buttons have edges you can see.
  - Labels sit above their fields: the clue editor's Type, Value, ⏱ Countdown and Tile shows; a board's Row values
    and ⭐ Daily Doubles; a stat's Start / Min / Max; a shop's Charges and Buys back at (%). A shop's stock has column
    headings, and the pre-game player list has one **Start score** heading instead of one per player.
  - The slide toolbar is one height, and the slide's background is one **Background ▾** button (color, 🖼 Picture…,
    ↺ Reset background) instead of BG / 🖼 BG / ↺ BG.
- **Toasts never cover a window's buttons**: while a window is open they show on one line at the top, above it. How
  long a toast stays depends on how long it is (2.5 s, up to 8 s for a long one). The "Deleted … · Undo" note looks
  like a toast, and stays under open windows: an undo or redo made in a window says so in a toast instead. Only its
  buttons take the mouse, so a drag or a click just beside them reaches the page underneath.
- **Icons mean one thing each**: Final Jeopardy rounds are 🏆 (⭐ is a Daily Double), board game rounds are ♟ (🎲 is
  dice), ⭐ Daily Doubles' **🔀 Randomize**, **📥 Import clues…**, **✎ Edit image…**, the board game's
  **🖼 Board backdrop** tab, **🎨 Use my theme**, ⚖ for Game rules in 🕘 History.
- **Same words for the same things**: "＋ Add …" for everything that adds to a list (＋ Add wheel, ＋ Add dice,
  ＋ Add item, ＋ Add shop, ＋ Add map, ＋ Add world, ＋ Add zone, ＋ Add look (a copy)…); **Delete** for what's
  gone (a 🖼 Media file, unused files, a kept game in Open… › Recent games), **Remove** for taking something out of a
  slot; **Discard** for dropping unsaved edits (the drawpad's "Throw away" too); 🕘 History's **🗑 Clear history…**;
  **💾 Store in game** for keeping a copy of a linked file (was "Save a copy"); "Color" spelled the same everywhere;
  every host notes box is **Host notes (never shown on stream)**; the Tiebreaker's tabs are **Question slide /
  Answer slide**; **▶ Move right** like ◀ Move left; ⌫ Clear its clues like ⌫ Clear clue; 🔊 Sounds' link to the Play
  screen is **▶ Play**.
- **The pre-game screen's parts look alike**: 👥 Players, 📱 Phone buzzers, ⚖ Game rules, 🖥 Display and 📺 On stream
  are cards with the same heading. A player's picture has its ✕ on its corner (no gap in rows without one).
- **The sidebar's checklist is grey** when it only has notes (orange when something needs fixing), and a new game
  shows 🤝 Tiebreaker only once it has a round.
- **A points symbol that's a word goes after the number**: "200 pts" and "−300 pts" instead of "pts200", with a
  space; $, €, £, R$ or an emoji still go in front ("$200"). The same everywhere, the phones too.
- **Scores too long for their plate are shortened** on the score bar ("$999.9M", "−1.2B pts"), never cut off in the
  middle ("$999,999,…"), and never rounded up. The host panel shows the whole number.
- **Row values are whole points, 0 or more** (like a clue's own value), and the host panel's Amount and a score typed
  in are whole points too (2.5 becomes 3), within a trillion either way.
- **A Jeopardy Builder game with Final Jeopardy switched off keeps it** when something is written in it (a category,
  a question, an answer or a picture): it's the last round, and the checklist says so, so you can delete it. An empty
  one is still dropped.
- **A player left with no name** (blank, only spaces or invisible characters) is called "Player 1", "Player 2"… when
  the game starts, instead of an empty plate.
- **A picture added to a clue's question no longer lands on its text**: with only the question on the slide, the
  picture goes in the upper part and the question's text box moves into a band under it (one undo step). With more on
  the slide, it goes beside, above or below the text where it fits best. (A picture dropped at a spot still goes there.)
- **Dropping a picture on a tile in the round editor asks where it goes**: "Put it in the question" (the default,
  Enter) or "Use as the tile's face" (shown on the board instead of the value until it's picked). Before, it always
  became the tile's face. The tip under the board says so.
- **Go to round asks first when clues are left**, like Next round ▶ does ("12 clues left · go to Double Jeopardy!?");
  Cancel puts the list back on the round being played.
- **The Final's player reveals**: the main button is the next step (Show wager ▶, then Next player ▶, as N does) until
  everyone is judged, and only then Finish game ▶; finishing early is still there as a smaller button (and still asks).
  The how-to above the players is open the first time on a computer, folded after that.
- **🔁 Rematch asks first** ("Start a rematch? Scores go back to 0."), as 🚪 Exit does.
- **After a wheel lands or the dice come up, Close is the main button**, and Spin again / Roll again a plain one.
- **The host panel's own buttons stay in one place**: 📜 Log, 👥 Players, Rules, ⏸ Cover, 🙈 Hide controls, 📺 Audience
  window, the scores window and 🚪 Exit sit together at the bottom right in every state, so they no longer jump to
  another row on a Daily Double or as the window narrows.
- **📋 means Copy standings everywhere**: the end screen's "📋 Copy results" is now "📋 Copy standings", as in 📊 Scores,
  and the host panel's rules button is "⚖ Rules" (Game rules is ⚖ on the pre-game screen too).
- **The same words for the same things**: the round intro and every title card say "click the screen or press N to
  go on"; the Final's name field is "Round name", as on a board.
- **"Show the screen's name in RPG rounds"** on the pre-game screen only shows in a game that has an RPG round.
- **A wrong answer goes to the next in the buzz order**: with phone buzzers, the next player who buzzed (and hasn't
  missed the clue) answers at once, instead of the buzzers opening again for a later buzz to jump the queue. The
  buzzers only open again for the rest once everyone in the order has had their go. A phone that's out of the clue
  says who's answering instead of its old place in the order.
- **Daily Doubles placed by hand raise the ⭐ Daily Doubles count**: making a fourth tile a Daily Double (from the
  tile's menu or the clue's Type) sets the box to 4, so it never says fewer than the board has. When it's lowered
  below what's placed, the checklist says so (they all still play).
- **A game with only a title, a theme, rules or sounds changed counts as work**: New and Open… ask first, as for any
  game with unsaved changes, and keep it in Open… → Recent games. Before, it was replaced without a word.
- **A new row gets the board's usual step**: Insert row and the Rows box now add the same value (the step most rows
  go up by), where they used to add different ones on a board with uneven values.
- **Insert category left or right names it "New category"** instead of a number that doesn't match where it went
  ("Category 8" in first place). Added at the end, it's still the next number.
- **🕘 History is one Tab stop**: Tab goes to the step the game is at, and ↑/↓ move between steps, instead of Tab
  stopping on each of up to 300 steps. **Go there** (or **G**) also puts the focus where it went.
- **Clearer step names in 🕘 History**: "Made Memes $400 a Daily Double" and "Left Memes $400 empty" name the tile,
  "Changed Memes $400 to $750" names the clue by the value it had, a category's picture taken off is "Removed the
  image of category …", and duplicating a round that's already a copy gives "(copy 2)", not "(copy) (copy)".
- **Media's file count** counts only the files this browser has, and says how many more are missing ("3 · 1 MB (2
  more missing)").
- **Category names on a crowded board** (8 to 10 categories) are a little smaller and break between words, not in
  the middle of one; **×2** and **÷2** stay together when the row values wrap.
- **The sound preview in 🔊 Sounds can be stopped**: ▶ turns into ■ while it plays.
- **A sound whose file is missing plays its built-in sound** instead of nothing, and 🔊 Sounds says so on its row
  ("… is missing: plays the built-in sound"). The checklist lists it on its own ("1 sound file missing: see 🔊
  Sounds"), and clicking it opens 🔊 Sounds.
- **Nobody playing the Final**: when every player is sat out, the host panel says "Nobody is playing this Final"
  and its button goes straight on to the next round (or finishes the game), skipping the wagers and reveals.
- **Each Ctrl+Z in the Final goes back one step**: from the player reveals to the answer, then to the question,
  then to the wagers (it used to jump straight back to the wagers). Showing or hiding the Final's answer (R) is a
  step too.
- **The Final's ✔ Right / ✘ Wrong buttons not chosen yet are outlined** instead of dimmed, so they're easier to
  read.
- **A countdown on the board sits at the end of the score bar** (the score plates and the phone buzzers' join code
  make room for it), so it no longer covers the right-most category or the last score plate. With the score bar
  hidden, the board moves down under it while it shows.
- **The audience window opens at 1280×720** (it was 1280×760), so a window capture in OBS or Discord has no black
  bars above and below the stage. So does the window "Open on YouTube" opens.
- **"Host window closed" in the audience window only shows while the mouse is over it**, like the "click once" hint,
  so viewers don't see a red bar across the stream.
- **The ? key list** says Shift+T starts a countdown when none is up, that R reveals (and hides) the Final's answer,
  and that Esc on a Daily Double splash keeps the tile playable.
- **Smaller game files, quicker to open**: Save and Export HTML pack the game's text compressed (pictures and sounds as
  before). A big text-only game's exported HTML went from 7.4 MB to 1.9 MB and opens in about a quarter of the time.
  Older `.brainrot` packs and exported files open as before.
- **Export HTML needs a round**: with no rounds yet it says to add one (＋ Add round) instead of making a file that
  can't be played.
- **Recent games keeps the last 8 games** New and Open… replaced (was 3), as long as their files fit in about 1 GB
  together. When one has to go to make room, the note says so ("Removed the oldest kept game: Quiz"). A game with only
  a title isn't kept (and New doesn't ask about it). Two versions of the same game are both kept, each marked with when
  it was kept ("earlier version · kept …"). (08a9602, 6119c64)
- **Forget** in Open… → Recent games asks first: it deletes the game, its files and its undo history for good. (08a9602, 6119c64)
- **Open… checks the file first**: a file that isn't a game says so without asking "Save first / Discard" about the
  game you have open. (08a9602, 6119c64)
- **Export HTML of an untitled game asks for its name**, like Save does. File names keep words and numbers apart
  ("Part 1/2" saves as `Part-1-2`, not `Part-12`). (08a9602, 6119c64)
- **Big downloads in a browser**: Save and Export HTML of a file over 100 MB ask where to put it and write it straight
  there (Chrome, Edge), so a download that fails can't go unnoticed. Elsewhere the message says "Download started"
  rather than claiming it's done. (08a9602, 6119c64)
- **Desktop app: the window title shows the game's name**, as the browser tab does. (08a9602, 6119c64)
- **Desktop app: closing the window while a save, export or autosave is being written asks** "Wait" (the app closes by
  itself once it's done) or "Close anyway", instead of cutting the file off after 3 seconds. (08a9602, 6119c64)
- **Desktop app: saving and opening big files no longer freezes the window** ("Not responding") while the file is
  written or read. (08a9602, 6119c64)
- Dropping a `.zip` game pack on the editor opens it, as Browse… already did; Open… says it takes `.json` and `.bak`
  files too. (08a9602, 6119c64)
- **Easier to read on a scaled-down stream** (Discord or OBS at 720p/480p):
  - Scores shrink to fit their plates instead of being cut off ("$1,60"), on the board, in the Final and in the ▭
    scores window; long player names stay on one line and end in "…", every plate's name row the same height.
  - A board's values share one size that fits its columns (10 categories of "$1,000" no longer run into each other).
  - Category names stay at 30 stage pixels or more (about 13 px tall at 480p); a word too long for its column is
    hyphenated rather than broken anywhere. Only a name too long for its cell even then goes smaller.
  - The countdown, "🔔 Ann is answering" and the Daily Double badge no longer cover a long clue's first line: the
    question moves down under them while they're up.
  - Score pops stay on the stage (a long name ends in "…", the points always show) and go above the clue caption.
  - The clue caption and the "📱 Buzz in" badge are bigger.
  - Light themes (Pastel): no hard black shadow behind dark words, the score bar no longer fades to black, the Daily
    Double splash has white words on its purple, and the Final's spotlight card and the end screen's rows are dark
    enough for their white words.
  - "Who goes first": players out of the running are dimmed less, and the tiny "d20" on each die is gone.
  - The Pick a player wheel shows initials for a name too long to read on its slice.
  (8bb6edc, 2c772e8)
- **The stats strip never covers the play** (RPG and board-game rounds): the screen or board is scaled into the room
  above (or below) the strip, so no space, avatar or line of text is hidden; past 6 players the strip is one row of
  compact cards (past 9 without the avatar). The board-game checklist no longer warns about spaces under the strip.
  The map on stream is solid, with bigger names; players' dots on the maps carry their initials. RPG nameplates stay on
  one line ("…"), so a crowd of avatars no longer overlaps. (8bb6edc, 8b514bd, 65c0fb7, 253d436, 8ce0d87)
- **New default player colors** that stay apart for colour-blind viewers (deuteranopia and protanopia) for the first 8
  players: red, sky blue, yellow, navy, orange, white, green, pink. Games keep the colors they were saved with. (8bb6edc)
- **The winner's confetti** is a short burst (about 4.5 s) of fewer, bigger pieces either side of the standings,
  never over them; with Reduce motion on stream there's none (it used to stay frozen on screen). (8bb6edc, 2c772e8)
- **The host's board is one Tab stop**: the arrow keys go from tile to tile (it used to be one stop per tile). (8bb6edc)
- **Pre-game player rows line up**: every row wraps at the same place, whatever the name's length. (8bb6edc)
- The editor's header wraps onto a second line at 200% zoom instead of running off the side. (8bb6edc)
- **Slide editor: dragging beside a text box's words draws a selection box** instead of moving the text box (a
  full-slide question used to slide off when you meant to select). Pressing its words, or dragging it once it's
  selected, still moves it; a click beside them still selects it. `Alt`+drag always draws a box (`Alt`+click still
  walks down the stack). (1461bb1)
- **Typewriter is a real typewriter**: the text appears letter by letter over the animation's duration (all at once
  with reduced motion), and picking it suggests a duration that suits the text's length. On a picture or another
  item it's called **Wipe in** (what it does there). Games keep their setting. (08ffde2)
- **The same file added again is stored once**: dropping a picture that's already in the game (on another clue, say)
  uses the one in 🖼 Media, and a toast says so. 25 clues with the same 4 MB picture take 4 MB, not 100. (0fae6a2)
- **The Layers list shows whenever a slide has an item**, so every item can be reached from the keyboard, and its 👁 🔒
  ▲ ▼ buttons say which item they're for ("Lock: cover.png"). (48fd21d)
- **History names**: the slide background's colour and picture ("Slide background color #333333"), a text box's
  outline, drop shadow and glow ("Added an outline to text box …", "Changed outline width of …"), and theme colours and
  fonts by their names ("Theme: tile color, category name color"). Changing one field and then another (a colour
  picker, say) are two steps, not "2 changes". (1461bb1)
- **Hosting a Jeopardy game, smoother on stream** (0c822f7, 35ed3c9):
  - **A group award shows one pop**: "Everyone +$200" or "Ann, Bo & Cy +$200" instead of a pop per player over the
    clue. On the board, one player's pop sits over their own score plate, above the score, on one line.
  - **⏸ Cover pauses what's under it**: the countdown, the clue's video or sound and the sound cues wait while viewers
    see "Be right back", and go on when you uncover.
  - **Resume game asks how the game is shown**: Single window or 📺 Separate audience window, the same choice as
    before the game. A game left with the screen covered comes back covered.
  - **Short sounds overlap**: a right-answer sound isn't cut off by the reveal's (three at most at once).
  - **The board works from the keyboard**: after a clue the focus goes back to its tile, the arrow keys move across the
    board, and played tiles are out of the Tab order (their right-click menu still works). Tiles say "$1,000" and
    screen readers hear "Category 1 for $200, played".
  - **`O` on a tie for first** at the end rolls off the tied players for the win (not "Who goes first?"), and a
    re-roll in a roll-off says "Re-roll!".
  - **The tiebreaker clue's Amount starts at 0**: select the winner and ＋ Award settles the tie without adding
    points (you can still type an amount).
  - **A Daily Double wagered at $0 can be scored**: right or wrong is logged as a 0 result. With no picker set,
    "Who found it?" starts with nobody selected (it no longer quietly picks Player 1).
  - **Single window: 📜 Log (`L`) opens inside the host panel**, never over the stage viewers see (it brings hidden
    controls back).
  - The award row is gone during a Final (its wagers and reveals do the scoring there), and the Final's wagers step can
    be undone: `Ctrl+Z` after the question is up goes back to the wagers, all of them kept.
- **The pre-game screen's Start game ▶ and ◀ Back to editor stay at the foot of the window** however long the page
  gets (an open 📋 Game rules fold put Start game far below the fold). On wide screens (1400 px and up) the page is two
  columns: players and 📱 buzzers on the left; rules, display and on stream on the right. (1d355db, 0ab9a9f)
- **⚙ Game rules is now 📋 Game rules**, so it isn't mixed up with the app's ⚙ Settings next to it. Its fold is a
  heading of its own (screen readers no longer file the rules under 📱 Phone buzzers). (1d355db)
- **🔊 Sounds says at the top where the players and rules went**, with a button to the ▶ Play screen (it was a small
  line at the bottom). (1d355db, 0ab9a9f)
- Adding players by typing a name and pressing `Enter`: each player added and named is one step in 🕘 History,
  called by the name typed ("Added player “Bo”"), and undoing it no longer takes back the name typed before it. (1d355db)
- **Reduce motion on stream** is also on the pre-game screen's On stream section (the same setting as ⚙ Settings), so
  an exported game file can use it too.
- **The movement wheel spins on the first press** of 🎡 Spin to move (or `D`) in a board game, instead of opening it
  first. (0ff069a)
- **Big RPG worlds**: the viewers' map (`V`) shows only the screens they know about, with one cell around them, so
  the cells stay big enough to read; on a map hidden from viewers it says "This map is hidden from viewers" instead of
  showing another map. The host's minimap shows the 7 × 5 screens around the party on a big map (⤢ Full map has the
  rest), and is one Tab stop: the arrow keys go from screen to screen. (0ff069a, 607c435)
- **Hearts on the stats strip** show as "♥ 7/10" once there are more than 5 of them (10 with up to three players),
  so a long row of hearts no longer pushes the gold under the next card. (0ff069a)
- **✂ Split off selected** won't put everyone, or players standing in different places, into one party: it says to
  🤝 Regroup, or to split off players standing together. (79dbf8e)
- **Enter in a board game**: at a fork it says to pick the way first; with a player selected and no amount typed, it
  moves (as it does with nobody selected). (0ff069a)
- The turn order's ◀ ▶ buttons say whose they are ("Ann later in the turn order") to screen readers. (0ff069a)
- **Board game editor keys work like the RPG map's.** The arrow keys go to the nearest space that way (they used to move
  the spaces); `Alt`+arrows move the selected spaces (`Shift`+`Alt` further). `Tab` no longer walks the spaces: the board
  is one `Tab` stop, and `Enter` opens the space's settings. While linking, the arrows and `Enter` pick the space to
  link to. (d61f2e5)
- **The board game's movement dice are linked to the dice themselves**, not their name: renaming them in 🎡 Wheels &
  Dice keeps them. Games saved before link up by name when opened. (8e0766c, d61f2e5)
- **Enter in a category's name** goes to its top tile (`Shift+Enter` starts a second line), and a new line left at the
  end of a name is dropped. (d61f2e5)
- **＋ buttons put the typing in what they add**: ＋ Item, ＋ Shop, the stat presets and ＋ Custom stat, ＋ Zone, a
  character's ＋ Stat and 🧙 Character (its name), and ＋ Add button (its first setting). (d61f2e5, ad6b92d)
- **`Alt`+drag on the RPG map draws a selection box from anywhere**, on a map full of screens too (as in the slide
  editor). A plain drag still moves or swaps screens. (ad6b92d)
- **Import clues… keeps what you pasted** when it's closed (Esc, ✕ or Cancel) until the next time it's opened on that
  board, and a click outside no longer closes it. Importing says so once, with Undo, at the board. (d61f2e5)
- **Clearer step names in 🕘 History**: switches say what they did ("Locked “Doorway”", "Made “Space 3” secret",
  "Showed how to win on the board of “Race”", "Set round “Jeopardy!” to 2 Daily Doubles") instead of field names, and a
  round from a template is named after the round ("Added round “Jeopardy!” (Classic board, 6 × 5)"). (8e0766c,
  d61f2e5)
- **Checklist wording**: "1 doorway(s) lead nowhere" is "the doorway on “Cave” leads nowhere", and so on. A board
  game's single end (a race's Finish) is no longer listed as a path that ends; two or more ends are. (8e0766c)
- **A wheel slice's weight** is named after its slice for screen readers ("Option 1 weight") and is never 0 or less
  (blank is 1): a slice no longer silently drops off the wheel. (8e0766c)
- **Big RPG maps show screen names**: a narrow cell shows a default name as its cell ("B3") and wraps other names onto
  two lines, instead of "Scr…". (ad6b92d)
- **A crowd on one board space stands in rows**: more than 8 players on a space stand in rows of smaller tokens over
  it, and tokens at the board's edges move in, so none goes off the side, onto the next space or under the turn
  banner.
- **Score → currency converts only what fits** under the currency's Max: the rest stays as score, and a note says so.
  Before, the points over the Max were taken and lost.
- **The last player can't be removed mid-game**: its − in 👥 Players is greyed out (a board game showed "?"'s turn
  with nobody left). Before the game, the list still needs one to start.
- **🎨 Edit image › Apply keeps the picture about the same size**: the new shape with the same area, centred where it
  was (a quarter turn just swaps its width and height). It used to shrink into the old box, a little more with every
  Apply. **Use original** goes back to the size it had before it was first edited.
- **🎨 Edit image: captions, stickers and drawing stay on the picture** through a crop, ⟲ / ⟳ 90° or a flip (they
  used to stay put on the frame, over another part of the picture), and show while cropping. Pictures edited before
  look just as they did.
- **🎨 Edit image: ⟲ / ⟳ 90° turns the crop with the picture** instead of dropping it.
- **🎨 Edit image: the chosen tool's options come first** in the side panel (🖌 Draw's brush and the stickers were
  out of sight on a 720p screen), and Adjust's eight sliders are folded until opened.
- **A box dragged on the question text selects what's on it**, not the full-slide text box as well (a box reaching
  past the text's edge still takes it).
- **Delete and Backspace remove the selected items only from the slide, the page or the Layers list**: with the focus
  on a side-panel button they do nothing.
- **Nudging with the arrow keys and Duplicate keep some of the item on the slide.**
- **Right-to-left text** (Arabic, Hebrew) lines up the right way in text boxes, the slide text field and the clue's
  Question and Answer boxes.
- **Phone buzzers are harder to cheat**: the room now times each phone's connection itself with its own probes and
  counts a low sample, a slow connection counts as 350 ms at most (was 1 s) and the slack for jitter is 70 ms (was
  150 ms). A phone that lies about its reaction time can now gain at most about 0.4 s (it was over 1 s). The price: a
  player whose connection really takes over 0.4 s there and back loses the part beyond that.
- **Phone buzzers wait as long as the slowest phone needs**: after the first buzz, the room waits for buzzes still on
  their way as long as the slowest connected player's connection takes (a quarter second to 0.8 s), instead of always a
  quarter second, so a faster reaction on a slow network isn't lost.
- **Phone buzzers: a buzz whose connection was slower than expected** counts a little later by just that much, instead
  of jumping back to its arrival time (a 0.15–0.9 s penalty before).

### Fixed
- **Jeopardy board: clicking a category's made-up name ("Category 3", "New category") selects it**, so typing replaces
  it instead of making "Category 3Memes". Names of your own keep the caret where you click.
- **🕘 History: changing a board game's Start or a space's links from the editor's boxes** is named for what it did
  ("Made “Space 4” Start", "Connected Space 3 → Space 7") instead of "Changed start of round" or "Changed links of …".
- **Start game ▶ stays at the right end of the pre-game bar**: with a note beside it (no players yet, a Daily Double
  not placed), it dropped onto a line of its own under ◀ Back at 1280 px. The notes wrap in their own room now.
- **RPG rounds: hovering an object on the stage no longer covers it with a dark box** (the buttons' hover colour): it's
  only outlined, so viewers watching a single window don't see objects vanish under the host's pointer.
- **RPG editor: a screen's default name on the map shows its space again** ("Screen B1", not "ScreenB1").
- **Viewers no longer see the join code where nobody can buzz**: it's gone over a Daily Double (only who found it
  plays) and under a wheel, dice or roll-off on screen (it showed through their backdrop); the score plates keep their
  place meanwhile.
- **The Final's ✔ marks no longer cover the scores**: with many players a "wager in" ✔ sat on the score's digits; it
  now sits over the top edge of the plate.
- **The end screen no longer pushes places off the bottom**: a long heading (a tie of two long names) took three lines
  and the last place went off screen; it shrinks to fit two lines at most now.
- **A roll-off for many players stays on the stage**: "Who goes first" with 12 players ran off the top and bottom of
  the stream; the dice and names get smaller (a long name ends in "…"), and the result line's room is kept from the
  start, so the dice no longer jump up when it comes.
- **Slanted fonts' last letters are no longer cut** on the score plates and in "… is answering · Ann" (Brainrot
  Neon's "CAT" read "CA1").
- **Edits made just after New or Open… are no longer lost**: while the old game was being kept in Recent games (a
  moment on a slow disk), the editor still showed it and took edits, which then vanished when the new game arrived.
  The editor waits for the new game now.
- **Editing several wheels at once no longer pushes the host panel up over the stage**: with a wheel added beside the
  first (＋ Spin another wheel too), both edit boxes could be open together, and the panel's lower part grew upward
  past the stage where it couldn't be scrolled (the window had to be made taller to get out). One wheel's edit box is
  open at a time now, and a panel that runs out of room scrolls in its place, under the stage.
- **A wheel or dice can be closed before it's spun or rolled**: a quiet ✕ Close in its row (Esc didn't work while
  typing in its edit box).
- **🎨 Theme: a saved theme put on a game is the one marked**, not the built-in theme it was first made from: editing
  it no longer shows "Classic (edited)" as the chosen card. The game remembers which theme it came from (a built-in one
  or one of My themes) and the page marks exactly that card, with "· edited" once you change it. A built-in theme you
  changed is outlined dashed as where it started, not shown as chosen. Older games are matched as before (a theme that
  looks exactly like a built-in or a saved one shows as that one).
- **The check for a newer version at start-up now really asks each time**: it went by what GitHub had said in the last
  six hours, and with a new version out every push, a start soon after a check (while that was the newest) never
  heard of the ones after it. Every start asks now (one small request), going by the last answer only when GitHub
  can't be reached, and ℹ About says when it last checked. It also starts before the game finishes loading, so nothing
  slow there holds it up.
- **✔ / ✘ on a player chip** no longer drop the keyboard focus (the button greys out once pressed): it goes on to the
  main button.
- **＋ Award and − Deduct, greyed out, say why** in their tooltip ("Pick who answered first (1–3)", "Type an amount
  first").
- "Who found it?Pick a player." on the Daily Double screen has its space back.
- **A wager stays secret from someone who joins late**: with the room's code, anyone could tap a free seat, or join a
  rival team under another name, during a Daily Double or a Final and read the wager the host or the team had in. A
  phone that takes its seat (or joins its team) after the wagers began is now only told that one is in, and sees just
  what it sends itself. (The buzzer server has to be updated for it.)
- **Teams: someone moved to another team after buzzing** can't buzz again for their new team on the same clue.
- **"You were first by 0.00 s"** no longer shows on the phone of a player answering because a faster one missed or
  passed; it says "Say your answer".
- **Phones with the keyboard up**: on a small phone, opening the wager box's keyboard could switch the page to its
  landscape layout and squeeze the name and score into a sliver; the box now stays in sight above the keyboard. In
  landscape, the wager box fits beside the name and score, and a long clue's category line is no longer cut off.
- **A wager sent as the phone lost its connection** no longer says "Sending…" for good: the phone says to send it again
  if it doesn't show ✔ Sent once it's back.
- A phone told it was taken off a seat no longer keeps that note when the host turns Teams on (and the other way).
- **A .brainrot-theme file opened with Open… or dropped on the editor** did nothing (or said it wasn't a game): it now
  opens 🎨 Theme and shows the theme first, as 📂 Import theme… does.
- **Color boxes showed black for a theme color written another way** (rgb(), a color name or #abc, as a theme code or
  file can have): they show the color itself.
- **Pill score plates cut long names** at their round ends: the name and score stay clear of the corners.
- **Pop-ups are always whole on screen and on top**: the 📱 phones list could run off the top or the bottom of the
  window, or be cut off by the host panel as if hidden under the stage (when the window was resized, or the panel
  scrolled), and beside the stage (RPG and board-game rounds) it hung over the stage viewers see. It now drops from its
  chip inside the host panel in a single window (scrolling if the list is long), over the stage's preview only with an
  audience window, and follows the chip as the window or the panel changes.
- **The same for every other pop-up**: 🎲 Dice / 🎡 Wheel / 🏁 Who goes first in the host panel; in the slide editor
  ◼ Shape ▾, Background ▾, 🌐 Link and the 🖼 Image / 🎬 Video / 🔊 Audio pickers (and every other "choose a
  picture / sound" picker in the editor and on the pre-game screen); and the ⋯ More, ＋ Add and right-click menus.
  Near the window's edge they move in, flip above their button when there's more room there, and scroll inside on a
  short window, instead of running off screen or behind the panels.
- **Exit and closing the audience window no longer squash the host panel**: their question pushed the panel's
  buttons over each other; it's now a strip of its own.
- **📱 The phones list opens in sight in a single window**: it opened upward, hidden behind the stage. It opens
  downward over the host panel now (which makes room for it), never over what viewers see.
- **📜 Log in a single window**: the 🎲 Dice / 🎡 Wheel / 🏁 buttons no longer show through it.
- **A double-click on Start game ▶ no longer opens the audience window**: the fixed bar ignores clicks for a moment
  after the screen changes.
- **Score chips keep their width** when a player is marked ✔ / ✘ on a clue, so the buttons beside them don't move.
- **The Daily Double's splash names the player you pick** at once (it kept showing the picker until Show question).
- Links in the editor (ℹ About) are a readable blue, and 15 px / 18 px text is gone from the editor (one type
  scale).
- **A game with a category short of clues opens**: a hand-edited game where a category had fewer clues than rows
  (or none) broke the editor after half-opening. The missing tiles are added empty (a longer category gets rows added),
  and a game the app still can't show is refused before it replaces yours.
- **A damaged `.brainrot` says so**: a pack whose game can't be read whole says it's incomplete (it said "Bug :
  uncompressed data size mismatch"), and a damaged picture, video or sound in it is left out, so the game opens with
  that file listed as missing in the checklist instead of a broken one.
- **Game files open whatever their name says**: a game saved as `.brainrot`, a pack named `.json` or an exported page
  renamed opens by what it is. An exported page cut off before its game says it's incomplete (it said "no game
  inside").
- **Playing in one window on a small or zoomed screen keeps the stage in sight**: the page no longer scrolls (the
  board went up out of the window with 12 players, and opening a clue scrolled it further). The host panel scrolls
  itself instead, the player list first, so its buttons stay in reach.
- **Right-to-left names** (Arabic, Hebrew) keep their first word when they're shortened on the score bar, the host
  panel, the player list and the phones.
- **Very long names and titles fit**: an 80-letter name ends in "…" in the host panel instead of widening it past the
  window, and a long one-word title wraps on the pre-game screen instead of scrolling it sideways.
- **The start score box is wide enough** for a 7-digit score (12400 showed as "1240").
- **A countdown saved below 1 second** in a hand-edited game ("Start -5s") is 1 second; a hand-edited list of rounds
  with a blank in it opens instead of showing an error.
- **📜 Log › Scores and 🕘 History rows no longer overlap** when a long entry wraps onto a second line.
- **New, then Open… or New again straight away, asks before replacing the game**: a title typed into a new game in
  the moment before its undo history started wasn't counted as a change, so it could be replaced without asking.
- **Exit closes the audience window** (and the scores window), also after the host page was reloaded (it no longer
  had a handle on the window) and in the desktop app, where closing it from the page doesn't always work.
- **Reopening a recent game keeps the files its undo history needs**: ↶ Reopen previous game (or Open… → Recent
  games) could delete a file that had been removed, so undoing that Remove brought it back as "missing". Forgetting a
  game in Open… no longer deletes files the open game's own undo history can bring back either.
- **🔗 Find missing files… is one undo step**, "Reconnected 2 files": Undo makes them missing again. Each file keeps
  its own name (it was renamed after the file picked, as a "Renamed file" step), and a file found under exactly its own
  name is a step too.
- **💾 Save a copy is one undo step**, "Saved a copy of “…”": Undo makes it the online link again and shows the
  picture from the link (it used to keep showing the saved copy, and called the step "Changed size of file").
- **Closing the clue editor goes back to the tile it ended on** (after Ctrl+Enter or ◀ Prev / Next ▶), not the tile
  it was opened from.
- **A clue's ⏱ countdown is whole seconds**: a negative number or a fraction no longer gives the host "Start -5s";
  blank still uses the game's default and 0 means no countdown. **A clue's Value can't be negative** any more.
- **Delete and Esc on the Media page work with the focus on a card's Select checkbox.**
- **The note after replacing a game** has a space between "…Recent games." and "Removed the oldest kept game…".
- **A reload (or a closed tab) right after a change no longer loses it**: the autosave started as the page goes away
  didn't always finish, so a round added a moment before a reload could be gone even though the header said
  "✓ Autosaved". A copy is now written instantly as the page closes, with its undo history, and comes back on the
  next start (3400acf). A reload within a second of typing no longer leaves a change in the game that undo then redo
  would lose, or wipes the undo history.
- **Two tabs no longer both play the same game**: when another tab takes over ("Edit here instead") while a game
  is being played, the first tab saves it and stops, showing "This game is open in another tab"; the phones stay in
  the buzzer room. Resume game in the other tab carries on from where it was left, not from an older copy.
- **A wager typed in during the Final's reveals keeps to the max** (unless "Ignore the limits" is ticked), and its
  box shows the max. Final wagers are whole numbers: a fraction is refused, in the reveals and in the wager boxes.
- **Coming back to a Final keeps the players you sat out** (and any you ticked in at $0): only players you didn't
  choose are checked again by their score, so someone new to it still joins.
- **A player ticked back into the Final goes back to their place** in the reveal order (lowest score first), not
  to the end.
- **The desktop app keeps the save before a replaced one**: if the app stopped right after a Save, before the
  older save became the `.bak`, it's now made the `.bak` later instead of being cleaned up as an unfinished save.
- **Screen readers**: each sound's Choose file… / Change… button names its sound; a switched-off sound's name is
  muted but still readable (it was too faint); Stats & Items has no empty lists; the editor, the pre-game screen and
  the game screen each have a main part under a heading with the game's title; the phone buzzer's Buzz and waiting
  screens have a heading.
- **Controls hidden with H hide again after a list**: ?, L, 👥 Players or 📋 Rules brings them back and
  closing it hides them again, instead of leaving the host panel on stream. A Daily Double's wager and the Final's
  wagers bring them back too (typed digits used to select players behind the hidden wager box), and they hide again
  once the wagers are in.
- **The Final's wagers start in the first wager box** still to fill, as a Daily Double's does, so a wager typed at
  once can't land in the ⏱ seconds box (where Enter started a long countdown). N with wagers missing or over the max
  now says whose ("Waiting on: …") and goes to that box, instead of doing nothing.
- **Esc or ? pressed in the audience window closes the ? key list** on the host's screen.
- **Changing round from the keyboard keeps your place**: after Next / Prev round (or ◀ Back from the Final) the
  keys go on from the new board's tile, not the top of the page, and "N clues left · go on?" stays up while the
  focus is in it instead of vanishing after 4 seconds.
- **Steal points shares fairly**: the points go to the players it's for, never back to the one robbed (their chip
  under "For:" is greyed out once they're picked to steal from), in whole points that add up to exactly what was
  taken. Stealing all of a $5 score for two players gives $3 and $2, no longer $3 each from a player who had $5.
- **Swap scores is with one player**: picking a second player under "For:" replaces the first, instead of the second
  being quietly left out.
- **"Show the total" off** in a saved dice set now hides the total on screen.
- **Number boxes in Wheels & Dice keep what they show**: a dice count is 1–20 (500 becomes 20, 0 becomes 1), a spin
  is 1–30 seconds (999 no longer locks the wheel for minutes; 0.2 shows 1), and a die's sides box always shows the
  die it is (typing 0 then 1 shows d2).
- **A "land once" wheel with every slice used** doesn't start over by itself any more: Spin is greyed out with
  "Every slice has landed: Restore to spin again" (W and a click on the wheel say so too). A board game's movement
  wheel says the same.
- **A slice with no label** shows as "Slice 3" when it lands (on screen, in the Result line and in the roll log)
  instead of nothing, and the wheel editor points out slices left blank.
- **Picking from the 🎲 Dice, 🎡 Wheel or 🏁 Who goes first menu** puts the keyboard back on the menu's button (or on
  the wheel's Spin!), instead of losing it.
- **D, W and O wait while dice, a wheel or a roll-off are still going**, with a note why, instead of replacing them
  (their result was already logged and a land-once slice used).
- **Players' initials on the Pick a player wheel stay different**: "Bartholomew The Magnificent 1/3" and "… 2/3" are
  "BTM1/3" and "BTM2/3", and names that would still read the same get a number.
- **A d4 with its own faces** is drawn square, so the face's word isn't cut off by the triangle (and no "d4" under it).
- **The Result line for many dice** puts the total first ("47 (5 + 6 + …)"), so a long roll cuts off the dice, not
  the total; the whole line shows on hover.
- **Outcomes by total**: a range typed the wrong way round (From 9, To 4) is turned round to 4–9.
- **Theme**: a warning when the Values colour is too close to the Tiles colour to read; the tile glow colour box has a
  name for screen readers; the Board settings no longer spill out of their column.
- **Wheel editor on a 1280-wide window**: the preview gives way so each slice's row fits on one line.
- **Screen readers** hear which player chips are picked ("This was for", a score effect's "For:" and "Steal from:").
- The quick dice box's hint says what it takes: "1–20 dice of 2–1000 sides".
- **Big games are quicker in play**: ▶ Play and every change to the game mid-game (ticking a rule in 📋 Game rules) no
  longer copy the whole game each time for the audience window: it gets the copy already kept for saving, and only
  while it's open. On a slow PC a big game's ▶ Play takes half as long, and a rule ticked no longer freezes the host
  window for about a second. Going back to a big board from a clue reuses the board's text sizes worked out before
  (the fitting took 170–250 ms there, now about 30 ms).
- **Typing in a big game's editor is quicker**: the sidebar checklist is worked out a moment after you stop typing,
  not on every key.
- **Player rows on the pre-game screen stay on one line** on wide windows (1400 px and up): ▲ ▼ 🗑 no longer drop
  under the name; the name box narrows a little instead.
- **A wrong answer with negative scores off counts even from a player on $0**: nothing is taken, but it's logged as
  wrong (✘), the wrong sound plays, and with phone buzzers that player is locked out of the clue and the buzzers open
  for the rest. Before, it did nothing at all, so the player could keep buzzing.
- **A reload right after changing a setting on the pre-game screen keeps it** (with a buzzer room open): the room
  remembers the screen's settings (the buzzers, 📋 Game rules), so the editor's copy not being written yet loses
  nothing.
- **Phone buzzers**: reloading on the ▶ Play screen right after turning Buzzer mode on no longer closes the room (the
  reload could come back before the setting was written, and the room was closed for it), and ◀ Back to editor then
  ▶ Play still goes back into that room.
- **Opening an older copy of a game no longer changes the pictures and sounds of the game you have open** (or of a
  game kept in Recent games). Its files were stored over the newer ones with the same name inside before the game was
  even opened, and stayed changed when you then said Keep it or the file turned out to be broken. Now a file is stored
  only once the game is really opened, and a file that differs from the one you have gets a name of its own. The same
  goes for Import rounds…. (08a9602, 6119c64)
- **Discarded work no longer disappears from Recent games** when the same game is opened again and then replaced: an
  edited version and the saved one are both kept. (08a9602, 6119c64)
- **An exported HTML file too big for the browser no longer opens as the editor** (showing another game, answers and
  all). It says "Too big for one HTML file — Save a .brainrot instead", and Export HTML refuses to make one that big
  (over about 375 MB of game) with the same message. Open… of such a file says so too instead of "Invalid string
  length". (08a9602, 6119c64)
- **A change made while Save (or an autosave) is still writing counts as unsaved**: New and Open… ask about it, and the
  🕘 History shows the save where the game was when it started. (08a9602, 6119c64)
- **Desktop app: a full disk or a file in use no longer sends saves to Documents** with a wrong reason ("the app's
  folder can't be written"): the real problem is shown. Only a folder the app may not write in sends saves to
  Documents, and Save then replaces only that game's own save there. (08a9602, 6119c64)
- **Desktop app: a save that fails leaves its backups as they were** (it used to lose the oldest `.bak2`). (08a9602, 6119c64)
- The Open… list of BrainrotSaves closes with Esc only when nothing is open over it. (08a9602, 6119c64)
- Accessibility checks: ＋ Map sits beside the map tabs (not in their tab list), ＋ Add player beside the player list,
  History's "Go there ›" and the phone page's name under BUZZ! read at 4.5:1, and the Theme tab's headings go in
  order. (8bb6edc)
- **An emptied number field in the slide Inspector** (Size, X/Y/W/H, line height, outline width, shadow, entrance
  times…) no longer saves "nothing" into the slide (which drew the text at 14 px after a reload): leaving the field
  keeps the last value, and a number out of range is pulled into it. Games saved that way open with the usual values.
  (aa4b904)
- **Text outlines, shadows and glows aren't cut off** with a hard edge at the text box's border: the box keeps room for
  them inside, and shrink-to-fit allows for it. (08ffde2)
- **🎨 Edit image › Apply after a crop or a turn** keeps the picture inside its old box (as big as fits, centred where
  it was, on the slide), instead of keeping the width and pushing it off the slide. In the image editor, Remove crop
  can be undone, clicking a caption or sticker without moving it is no longer an undo step, and a caption is picked
  anywhere on its words (not in a circle sized by its length). (f627dca)
- **🖼 Media › Replace on a picture with edited copies on slides**: the slides show the new file with their edits
  (crop, captions, stickers) done again on it; before, they kept the old edited copy while the toast said everything
  showed the new file. (0fae6a2)
- **Viewers never see the striped "Missing image / video / audio" box** for a file missing on this computer (only the
  host's view shows it, and the checklist warns about missing files before ▶ Play). (9748fcf)
- **Esc on a checkbox in the slide Inspector** (Outline, Lock…) leaves the field, as in its other fields, instead of
  closing the whole clue. (48fd21d)
- **The slide's BG colour swatch** shows the theme's tile colour when the slide has no colour of its own (it always
  showed the Classic blue). (1461bb1)
- **Items dropped near the slide's edge stay on the slide** (they were centred on the pointer, partly off it), on
  slides and board images. (1461bb1)
- **🖼 Board images**: a file that isn't a picture is refused before it's added to 🖼 Media (it used to be stored
  unused). (0fae6a2)
- **Jeopardy hosting fixes** (0c822f7, 35ed3c9):
  - `Enter` in the Daily Double wager box no longer reveals the answer on stream straight away.
  - The countdown stops after a right answer and when the answer is revealed: no more "TIME'S UP!" and buzzer over the
    answer.
  - The winner fanfare no longer plays on a tied end ("Tie for first"); it plays once the tie is settled by a
    roll-off, the tiebreaker clue or co-winners.
  - The Final's ✔ Right / ✘ Wrong buttons play their sounds, like `C` / `X`.
  - `Ctrl+Z` after the Final question was up no longer erases a locked-in wager, and a missing wager is never counted
    as $0: the reveal asks for it in that player's row before they can be judged.
  - Hiding the answer again no longer restarts the question's video from the start and unmuted: it goes on where it
    was. A video muted with `M` also stays muted when it's paused or played.
  - Wide windows: the Final's Finish button stays in sight with 8 players, messages show at the top of the side panel
    (not over 👥 Players and Exit), the host info's "Wagers" heading stays with its list, and the scores window no
    longer lights the last picker's plate through a Final.
- **A rematch keeps the players' pictures**, and changing the players before it no longer deletes their pictures from
  the saved game (a picture now only goes when you take it off with −🖼). (1d355db)
- **A game saved with Buzzer mode on plays without it in a copy that has no buzzer server**: no more "📱 Phones off",
  "🔔 Buzzers open" or ↺ Reset buzzers that can't do anything. The 📱 card says Buzzer mode is off here and you pick
  who answers; the setting stays with the game. (1d355db)
- An exported player-only file no longer tells players to look in the editor's ⚙ Settings for a buzzer server. (1d355db)
- 📋 Game rules: the default clue countdown is whole seconds, at least 1 (−5 used to show "Start −5s"); blank or 0 is
  none. A game whose Most players was below its player count (an older or hand-edited file: "6/4 players") opens with
  Most players raised to fit. The Round intro row lines up. (1d355db)
- The players' ▲/▼ buttons say whose they are ("Move Bo up"), and 🔊 Sounds' ↺ says "Back to the built-in … sound". (1d355db)
- **Phone buzzers**: a buzz won while the host's connection had dropped is picked up as soon as it's back (it used to
  be lost: the phone said "You're answering!" while the host still showed the buzzers open). While the room can't be
  reached, the host panel says phones can't buzz instead of "Buzzers open", and the 📱 chip says "Phones not
  connected" instead of a stale count. (9c17132, 885fe51, 5272947)
- **Phone buzzers**: open pages that just sit there (viewers, extra tabs) no longer fill the room and lock real
  players out with "This game is full": the longest idle one makes way, a player coming back to their seat always
  gets in, a phone turned away tries again by itself, and the host's 📱 list says "Room full". (9c17132, 885fe51, 5272947)
- **Phones**: a request to join survives a dropped connection (it used to wait forever); asking when the host isn't
  taking new players says so and leaves the name form; phones held sideways fit the screen without breaking words in
  the middle; a phone back from the background checks its connection at once, and a buzz shows "Sending…" until the
  room answers (it reconnects if it doesn't); losing a seat says why (removed, or taken back on another tab or phone);
  screen readers hear every change and can press the buzzer; a room code with vowels says codes have none.
  (885fe51)
- **Phone buzzers**: names typed on phones lose invisible and direction-changing characters, and someone can't ask to
  join under a player's name (the host also never adds a second "Ann": it's "Ann 2"). Long names end in "…" instead
  of being cut mid-word. A game too big for the room says so instead of the phones going quiet. The host sees plain
  reasons when it loses the room ("This buzzer room has ended", "open in another window") instead of "no such room" or
  "replaced". The buzzer server limits how fast one address can look up rooms or connect, so nobody can try every code
  to find live games. (9c17132, 885fe51, 5272947)
- **Import round / Paste round from another copy of the same game** no longer silently uses this game's own world,
  wheels, dice, stats, items, shops or files where the other copy's differ: the other version comes in as a copy (the
  toast says "Brought the file's “Adventure” world as a copy"), and this game's stays as it was. The same thing with the
  same content is still shared. Opening another game to take rounds or a theme from no longer overwrites this game's
  file of the same id in the browser's storage.
- Pasting a round twice names them "Adventure (copy)" and "Adventure (copy 2)", and a template added twice is
  "Jeopardy! (2)".
- **↔ Move ±N spaces**: typing a negative number turns the move round ("-4" going forward is back 4) instead of
  quietly saving 1 while the box kept showing "-4"; the box always shows what's kept. "Miss 1 turn" no longer says
  "turn(s)".
- A board game's movement dice (or a wheel) no longer stays on stream over the next round's title card.
- With this browser's storage full, the Save first / Discard question says Discard loses the game (it can't be kept
  in Recent games), and doesn't ask a second time.
- The Export HTML button's tip no longer says to share the file with players: it's the host's copy and shows the
  answers.
- The "Starting soon" countdown shows the host its time left ("Starting in 4:32 · ■ Stop").
- A toast from the editor ("Added a sample game…") no longer follows into ▶ Play over the Start game button.
- A tab paused because the game was open in another tab notices when that tab closes: it says "The other tab was
  closed" and offers **Edit here**.
- Keyboard and screen reader: Try a sample game, a template, a pasted or an imported round put the focus on the new
  round's name; Find's Go there puts it in the field that has the words (a category's name, a Final's category,
  question or answer, a space's name, a round's name) instead of losing it, and an Answer found opens with the focus
  in the Answer field. Find's results are one Tab stop (↑/↓ pick, and the box says which). Menus take `Home` and `End`.
  In-app questions are marked as modal.
- Find says "› Category" for board categories as for Finals, and board spaces have their own ⬤ icon (dice keep 🎲).
- 🕘 History names are clearer: a space's, an object's, an item's or a wheel slice's button is named as the editor
  shows it ("Added button “Back 3 spaces”"); the On stream captions say on or off and the cards' words what they say
  now; a theme change says its new value ("Theme: stage background chroma green"); and "Added the sample game" is
  placed at its rounds, not at Play › Players (its Undo / Redo note too).
- A Final's title card no longer shows the host "Category is on screen" and Lock category under "Title card…"; RPG
  and board-game rounds say "Title card · press N to start the round" too.
- 🎨 **Save as my theme** says when the theme's uploaded fonts stay with this game, and **Use my theme** in a game
  without those fonts keeps that game's font for that text (instead of a fallback font) and says so. Use my theme
  says "This game already looks like my theme" when nothing changes.
- **Import clues** reads CSV files that use semicolons (as Excel saves them where the decimal mark is a comma).
- 🔊 Sounds: switching off a sound that has your own file no longer forgets the file: it says "Off (keeps
  intro.wav)", and ticking it again plays that file, not the built-in sound. (Games saved before keep working; a sound
  they had switched off simply stays off.)
- Small wording: ＋ Add round's "📂 Import rounds…" is no longer cut off; the space card's Delete space has its 🗑;
  the "Opened “…”" toast uses curly quotes; the sample game's Final answer is "Just chatting", like its board answers.
- **Board game: a space's buttons act on the player they're for.** "Landing on it (Bob)" on a space's card, the
  landed and passed buttons and the stage's "Run its landing actions" now move, skip or charge that player, not
  whoever's turn it is. (79dbf8e)
- **RPG: an object's "the party" buttons act on the party standing there**, not the one viewers follow (a trap on the
  Village hurts the players at the Village, even in split view). (79dbf8e)
- **Board game: moving back where two ways meet goes back the way the player came**, not down the other way; and
  after moving back onto a fork, the next move asks which way again instead of taking the other way. (79dbf8e)
- **The minimap and the full map (`J`) of a big world (20 × 20)** fit their boxes: the minimap's rows no longer
  shrink to slivers, and the full map stays inside the window with its ✕ and Move buttons in reach. (0ff069a)
- **The viewers' map stays quick on a big world**: moving with a full 20 × 20 map on screen no longer slows the
  audience window down. (0ff069a)
- **Only the board game's own dice or movement wheel fill in the Steps box**: a Pick-a-player wheel landing on
  "Player 3", the 🎲 tool or a space's "Roll d20" no longer do. (0ff069a)
- **Selling sells the very item picked**: with two Swords, selling the one not worn no longer takes the worn one. Sell
  buttons mark the worn one, and a shop no longer offers to buy secret items or ones with no price. (79dbf8e)
- **Arriving players stand clear of the stats strip** (walking in from the south their names were behind it) and of
  the split-view caption, and side by side when they come in at a corner (two used to land on top of each other).
  (79dbf8e)
- **Picking something up with several players picked** gives it to the first one, and the button names just them
  ("✋ Bob & Cy picks up" gave it to Bob only). (79dbf8e)
- **Board spaces only draw a number when they're named "Space N"**: "Move +3" no longer shows a big 3. Tokens stay
  above the stats strip. (79dbf8e)
- **Ctrl+C on a board tile, an RPG screen or board spaces** copies it right after adding a round: the round's name,
  still selected from when it was added, no longer takes the copy. (ad6b92d)
- **The board game editor no longer traps the keyboard**: `Tab` from the round's settings reaches the board and goes on
  to the space's settings (it used to keep cycling the spaces with the focus lost), so every space setting can be
  reached from the keyboard. Spaces read as their names ("Space 3", not "Space Space 3"). (d61f2e5)
- **Adding an RPG screen with `Enter` or a click** keeps the focus on the map, on the new screen. (ad6b92d)
- **Move by › ＋ New dice…** no longer leaves the box saying "＋ New dice…". (d61f2e5)
- **Deleting board spaces** shows the app's usual "Deleted … · Undo" note (and History link) instead of a note of its
  own; so does deleting a character's stat or dialogue slide (which had none). (d61f2e5, ad6b92d)
- **`Ctrl+Enter` on the last clue** says it's the last one (Esc when done) instead of doing nothing. (d61f2e5)
- **Moving several RPG screens** names the step after the screens moved ("Moved 11 screens", not 22 counting the ones
  swapped out of the way). (ad6b92d)
- **A typo in a board game's Steps** no longer freezes the app: 100000 locked it up, and 500 took minutes to walk.
  Steps are whole numbers up to 99 either way (2.5 moves 3), and a move longer than 20 spaces jumps straight to where
  it ends on screen. Spaces passed more than once in a move offer their buttons once.
- **Enter in Steps at a fork** says to pick the way first, instead of replacing the steps the move has left.
- **Resume with my edits after deleting a board space (or zone)**: players who were on it go back to Start, instead of
  vanishing from the board with "Nowhere to go from here".
- **No keyboard trap in the slide and screen editors**: Tab picks the slide's items only with the focus on the canvas
  (a Tab stop now; clicking an item puts the focus there too), and past the last item it moves on to the next
  control. Enter on an RPG screen opens it with the focus on its canvas, and adding an object from a menu leaves the
  focus there, not on the page.
- **Shift+Tab from a section heading in a window** (the slide editor's Layers) goes back one control, no longer to the
  window's last one.
- **Items that don’t stack** are given 99 at most at once (their "How many" boxes stop at 99 too): 20000 swords took
  10 s to show.
- **Clearing a map's Columns or Rows** to type a new number no longer shrinks the map to 1 and deletes its screens:
  the box shows the size again.
- **Deleting a currency stat** names the shops that charged it; their Charges box says "⚠ Deleted stat — pick
  another" and the checklist lists them. They used to switch to points without a word.
- **A stat's Min above its Max, or a Start outside them**, is flagged next to the stat and on the checklist.
- **🎨 Edit image on a huge picture turned at an angle** (12000×12000 at 45°) saved a blank picture and said it had
  worked. It's now drawn at the size it's saved at, and if a browser still can't draw it, it says so and saves nothing.
- **Pasting from Word, PowerPoint or Excel** put a picture of the text on the slide: it pastes the text.
- **Ctrl+V of slide items copied in another tab or before a reload** put the words "1 slide item" on the slide: it now
  asks to copy them again.
- **A looping video with Stop at not after Start at** froze at its start: that Stop at is ignored (the Inspector says
  so), and Start at can't go below 0.
- **🎨 Edit image undo**: slider changes made with the keyboard, and a caption's text, font, size, colours and turn,
  can be undone (one step per burst of changes), and placing a sticker and resizing it are separate steps.
- **Typing into a slide with pages of text** is quicker: shrink-to-fit gives up at once when even the smallest size
  can't fit.
- **A host reload in the middle of a clue keeps the buzzers as they were**: who is answering and who already missed it
  (they stay locked out), instead of opening the buzzers afresh for everyone.
- **A phone coming back to its seat mid-clue** (a reload, a new connection) shows its place again ("You're answering!",
  "You're 2nd…") instead of losing it.
- **A phone page could end up with two connections** and see its own seat as "taken" after coming back to the tab
  while it was reconnecting; it now keeps one connection only.
- **A long player name with no spaces** no longer runs off the big BUZZ button or makes the phone page scroll sideways
  (it breaks onto the next line; on 320 px wide phones and sideways too).
- **A phone that floods the buzzer room with messages** is cut off (and kept out for 30 seconds) instead of slowing the
  room down for everyone.
- **A kicked phone can't take its seat straight back by clearing its browser data**: for the 2 minutes the kick lasts,
  that seat is closed to its address too.
- **Names with emoji are never cut in half**: a family emoji or a flag counts as one character in the 24 and 40
  character limits, and flags like England's and Scotland's keep their tag characters instead of turning into a plain
  black flag. A new player asking to join from their phone gets the same 40-character cut as everywhere else.
- **Phone page for screen readers**: the sound button is "Sound" (on or off as a toggle) instead of a label that also
  changed, the room code is read as "Room code …", the buzzer's words no longer end in "….", and the early-buzz
  countdown is said once instead of every second.

### Removed
- The "Recommended" tag on the pre-game screen's 📺 Separate audience window (Single window is the default).

## 2026-09-30

### Added
- **Remote buzzers, the server half**: a small buzzer room (`buzzer/`, a free Cloudflare Worker) and its phone page.
  Players open the link on their phone, tap their name and get one big BUZZ button in their colour; the room decides
  who buzzed first, says "Too early" (with a short lock-out) or "Too late — Ann is answering", and gives a player
  their seat back after a reload. Deploys from `main` once the Cloudflare secrets are set (see `buzzer/README.md`).
  (1c5bfc0, 5f8bc06, b525be7)
- **Phone buzzers are fair on a slow connection**: each phone times how fast its player reacted to the BUZZ! light,
  and the fastest reaction wins, not the first buzz to reach the server. The server checks each phone's timing
  against that phone's own connection speed, so a phone can't fake much of a head start.
  (bde9ae8, 9920218)
- **Every phone buzz counts, fastest first**: the host panel lists everyone who buzzed on the clue in order ("2. Bo
  +0.12 s"), and phones show their place ("You're 2nd — 0.12 s behind Ann"). After a wrong answer the buzzers still
  open again for the rest (as before), and **→ Next in line: Bo** gives the answer straight to the next one who buzzed.
  (bde9ae8, 9920218)
- **Ties**: buzzes within 0.01 s of each other are a tie and nobody is picked. The host panel says "Tie: Ann & Bo" with
  **🎲 Roll for it**: the tied players roll, and the roll sets who answers first, second… ("🎲 1st"). The host can
  also just pick one. Tied phones say "Tie! The host decides who goes first", then "Tie — you rolled 2nd".
  (bde9ae8, 9920218)
- **↺ Reset buzzers** in the host panel (or `0`): nobody is locked out of the clue any more and the buzzers open for
  everyone. (9920218)
- If the buzzer server turns down a new room, the pre-game card shows its reason in plain words. (9920218)
- **The buzzer server limits new rooms**: 6 a minute from one address ("Too many new rooms — wait a minute") and 1000
  a day in all ("The buzzer server is busy today — try again tomorrow"), so nobody can use up its free daily quota.
  (bde9ae8)
- **Phone buzzers** (the pre-game screen's 📱 Phone buzzers card): before the game, ▶ Start the room shows a
  room code, a join link (📋 Copy link for the Discord chat) and a QR code, also on the viewers' Starting soon card.
  Players open it on their phone, tap their name and get a big BUZZ button; the first one in answers, and the host
  panel shows who came next ("Bo +0.12 s"). The 📱 3/4 chip in the host panel lists the phones (✕ takes a seat back)
  and warns while reconnecting. With **Let new players join from their phone**, people can ask to join and the host
  adds them (✔ Add), mid-game too. A phone that buzzes too early waits a moment (1 s by default). A reload gets back
  into the same room; Exit closes it. ⚙ Settings › **Buzzer server** sets where rooms are made, with a Test button.
  (ea18c23, 65cd85e, f8cbaf8)
- Dice tiles can use standard dice (d4–d100, 2d6). "＋ New wheel…" / "＋ New dice…" right in the clue editor and in a
  board game's Move by. 🚪 Doorway and 🧙 Character buttons on RPG screens. A game-wide clue text font and colour in
  🎨 Theme, whose preview can show any round or a clue. (46f2a13)
- This changelog.
- README: fresh screenshots (the new host column in RPG and board game rounds) and one of the 🕘 History tab.
- **Jeopardy board editor**: drag round tabs to reorder them (`Alt`+`↑`/`↓`, `Delete`, `F2`, `Ctrl+D` on a tab); drag a
  tile onto another to swap the clues (`Ctrl`-drag copies); drag category headers and right-click them to insert,
  duplicate, clear or delete; arrow keys move around the board, `Enter` opens a clue, `Delete` clears it, `Ctrl+C` /
  `Ctrl+V` copy a whole clue (across rounds and games); insert, move or delete rows anywhere; `Alt`+arrows in the clue
  editor go to the clue above, below or beside; the Final and Tiebreaker get quick Question / Answer fields. (84d5e19)
- **Board game editor**: select several spaces (`Shift`-click or a box) and move, colour or delete them together;
  arrow keys nudge, `Tab` steps through spaces, `Ctrl+D` duplicates; `Alt`-drag (or ⊕) links two spaces, and a link's
  right-click menu makes it two-way, reverses or removes it; zones reorder and have ↶ ↷. (83427b3)
- **Lists everywhere** (wheel slices, wheels & dice, stats, items, shops and their stock, action buttons, players):
  drag ⋮⋮ or `Alt`+`↑`/`↓` to reorder, ⧉ / `Ctrl+D` to duplicate, a right-click menu, and deletes with Undo. `Enter`
  in a slice or player name adds the next one; dice faces fill from a list; "＋ Something to sell ▾" lists your items
  (or drag an item's 📦 onto a shop); action buttons copy and paste between objects and games. (83427b3)
- **Drop files where they go**: item icons, avatars, space icons, worn looks, theme background and banner, music,
  sounds, outcome media, the tile image, and any open picker (which also takes a pasted image). (0e2b57e)
- **⌨ Editor shortcuts sheet** (the ⌨ button next to ℹ About, or `?`). (0e2b57e)
- 🖼 Media page: rename a file (double-click or `F2`), drop a file on a card to replace it everywhere, select several
  and remove them with an Undo. (0e2b57e)
- Slide right-click menus: paste here, paste slide, select all, text here and background on an empty spot; cut, copy,
  paste, edit image and align on items. Layers can be renamed (`F2`). Board images use the same clipboard as slides.
  (0e2b57e)
- **RPG map editor**: drag a screen to move it or swap it with another; `Delete` deletes the selected screens with an
  Undo notice instead of asking; the grid works from the keyboard (arrows, `Enter`, `Alt`+arrows, `Ctrl+D`, `F2`,
  `Esc`); select several with `Shift`/`Ctrl`-click or a box; copy/paste screens; move or copy a screen to another map;
  insert or delete rows and columns; rename, reorder and duplicate maps from their tabs; switch looks and neighbouring
  screens from the screen editor; click ⛔ between screens to block a way; drop pictures on the map to make screens;
  a menu for each look (duplicate, make main, reorder). (4eef0fe)
- Right-click menus on what a shop sells, on zones (also ⧉ / `Ctrl+D` to duplicate a zone) and on players (now on the pre-game screen).
  (5b23a55)
- Map tabs take `Alt`+`←`/`→`, `Ctrl+D`, `Delete` and `F2`, like round tabs. Wheel slices and action buttons have a
  right-click menu. Right-click menus show their keyboard shortcuts, and the shortcuts sheet lists the board, round
  tab and map tab keys. (84ad8f2, 7180280, 86f9f05, f3405d5)
- ⚙ Settings: **how many changes undo remembers** (300 by default, 20–2000). Lowering it forgets the oldest at once,
  never a redo.
- **Buzzer mode** (now on the pre-game screen's 📱 Phone buzzers card): during a clue the first player number
  pressed answers and the others are locked out with a buzz; `0` opens the buzzers again. Players can buzz from the audience window with their own keys. Viewers see
  "🔔 Ann is answering" while one player is picked. (3a6c269)
- RPG, board game and Final rounds open on a **title card**, like boards. **Built-in sounds**, on by default (round
  intro, tile, Daily Double, buzz, right, wrong, reveal, time's up, dice, wheel, board move, winner); each can be
  previewed, replaced or switched off. (3a6c269)
- **For OBS**: a chroma green or magenta stage background, and a scores-only window (▭ or `Shift+A`) for a
  lower-third. Editable "Starting soon" and cover cards with a countdown; optional category/value and screen-name
  captions; the Final shows scores while wagers come in; 📋 Copy standings in 📊 Scores. (737022c, 3a6c269)
- **Try a sample game**, starter templates in ＋ Add round, Import round from a .brainrot, and Copy / Paste round.
  **Find** (`Ctrl+F` or 🔍) searches clues, screens, spaces, items, wheels, players and files. **Import clues…** pastes
  a board from Google Sheets, Excel or a CSV. Save as my theme. A "Most players" rule. Board game spaces can move a
  player ±N, skip a turn or roll again. (a80620f, 90b9fce)
- Desktop app: opens a game file it's opened with, lists exported HTML games in Open…, and opens `.bak` backups.
  Open… in the browser opens exported HTML games too. (769dbf8, 13b208f)
- ℹ About shows whether the browser keeps the game's storage. ⚙ Settings › **Reduce motion on stream**; the editor
  and host controls follow the computer's reduce-motion setting. (64eba3f, 4729d75)
- Keyboard and screen reader: every window keeps focus inside and returns it on close; focus stays put after adding,
  duplicating or deleting rounds and categories; icon buttons, board tiles, sidebar tabs and toggles have names. (4729d75)
- **One undo history for the whole editor**: every change, in every tab, is a step. `Ctrl+Z` / `Ctrl+Y` (and ↶ ↷ in
  the header) go to where the change was and say what was undone. Deleting no longer asks first; a
  "Deleted … · Undo" notice appears instead. Removed or replaced files come back with undo. (b950f08, 33bcb36,
  b4a0a1b, 264edcb, c66bce4, 09c5647)
- **🕘 History tab**: every step of the game, newest first, with a click to go back (or forward) to any point and
  "Go there" to see it. The history survives a reload. Changes made while hosting (Keep in game, a wheel saved in
  play…) are steps too. (c8e90c3, a09c328, 6bff90f)
- **Play timeline** in the 📜 Log: scores, RPG and board-game steps and rolls in one list, with "Back to here" /
  "Redo to here". The host's own choices (a tile marked played, the picker, co-winners, Final players and order,
  Players-dialog edits) can be undone too. (d2c21f8, 5f079cc; merged as bbb1495)
- **Drag, drop and right-click in play**: drag avatars to another screen, tokens onto spaces, items between player
  cards; reorder players, the turn order and the Final reveal order by dragging; a player menu wherever a player
  appears; Delete takes the open RPG object off the screen. (9259349, b3b9948, 6f94306, 265d715)
- **⚙ Settings**: autosaves every few minutes (desktop app, keeping the last 3 by default) and whether Save replaces
  the last save or makes Game (2), Game (3)… (e48427b)
- **Right-click menus** across the editor and play; board game editor: `Ctrl+click` adds a space, `Delete` removes
  one. (e48427b)
- **Ctrl+S** saves; dropping a `.brainrot` on the editor opens it; files can be dropped on the 🖼 Media page.
  (57fc050)
- **Copy and paste between games**: slide items and whole slides keep their pictures and sounds. (01f121a)
- Board game editor and board images have undo; the RPG map marks the start screen and can delete a world.
  (28dc502, b7e1509)
- README rewritten, shorter, with screenshots (`npm run screenshots` retakes them). (519bf7d)

### Changed
- **The editor's ⚙ Setup tab is now 🔊 Sounds**, and holds only the sounds. **Players are added on the ▶ Play
  screen** (before the game): add, rename, recolor, pick a picture, reorder and delete them there, and they're kept
  with the game for next time (undoable in the editor's 🕘 History). The rules, timers and round intro moved there
  too, in a **📋 Game rules** fold that remembers whether you left it open (the buzzer options are on the 📱 Phone
  buzzers card above it); they're still saved with the game. A game with no players can still go to ▶ Play ("Add
  players to start"); the checklist's "No players yet" line takes you there. Find no longer lists players.
  (e2032fc, 64b7501, c63c83e)
- **Buzzer mode moved to the pre-game screen**: the 📱 Phone buzzers card turns it on and sets its options (when the
  buzzers open, new players from their phone, the early-buzz wait); they are saved with the game and are no longer
  among the rules. Mid-game, the 📱 chip's list can change when the buzzers open. In buzzer mode the number keys simply
  pick who answers, by hand (over a phone's buzz); `0` resets the buzzers. The 🕘 History places these changes in
  Play › Phone buzzers. (4306034)
- **Buzzer mode: a wrong answer locks that player out of the clue** and opens the buzzers again for the others (a
  rebound); `0` still opens them for everyone, a right answer closes them, and a new tile starts afresh. New option
  (now on the 📱 Phone buzzers card): **Open the buzzers when the clue opens, or when I press `U`** (after reading it;
  the host panel's 🔔 Open the buzzers does the same). Number keys still pick a player while the buzzers are closed. (8daeb88)
- The editor sidebar groups the rounds (Tiebreaker right after them) and the game-wide tabs; the checklist is one line
  per round and a click jumps to the first unfinished tile. Categories show ⋯ for their menu and many-category boards
  fit the screen. Delete world is in a ⋯ menu. Only the header has ↶ ↷ (except windows that cover it). The first
  screen shows the mode cards two by two; "Rows (questions per category)". (46f2a13)
- **RPG and board game rounds on a widescreen window put the host controls in a column beside the stage**, so the
  stage (the stream in single-window mode) gets most of the window: 860×484 at 1280×720 instead of as little as
  487×274. (b0fbaab)
- Lists of player names read "A, B & C" everywhere (ties, the Final's waiting list, group awards). The history says
  whose turn it is ("Ann's turn") and names a regrouped party. A Final player who can only wager $0 gets it filled in.
  The 📜 Log's row buttons have their own column, so they never cover the text. (726fa84, df6ee8b)
- Editor wording: action lists say **button** throughout ("＋ Add button"); **Delete** means it's gone and **Remove**
  means it's taken off but stays in the game (a file, a wheel from a button, an item from a shop). Wheels & Dice use ⧉
  and 🗑 like the round bar, and round moves say ▲ / ▼. (62c8851)
- **＋ Add player** puts the cursor in the new name. Undoing a round's duplicate shows the original round, with focus
  on its tab. The RPG editor's help sits beside the map on wide screens. (5b23a55, 12ee23c)
- Keep in game and Resume with my edits follow screens moved in the editor; a party on a screen that no longer exists
  goes to the start. (4eef0fe)
- A Final round has its own **"Players with a score of 0 or less can play it"** option (on for a new Final). It used to
  be one game-wide rule; older games keep their choice on each of their Finals. (288972f)
- A **Daily Double's wager stays off the stream** until the host presses **Show wager**, as a Final's wagers do.
  (288972f) In single-window mode viewers still see the wager box while the host types in it.
- **＋ Add round** puts the cursor in the new round's name, selected, ready to type over (it went to the round's tab).
- The play history says who bought or sold in a shop ("Ann buys Potion") and which party moved once there are several
  ("Party 2 west"). ＋ Text in an RPG round opens the new text's card. The in-play keys list mentions `R` hiding the
  answer again, `Ctrl+Y`, and `Esc` closing a card. (1d763ac)
- **Single-window mode says plainly that viewers see everything on screen**: wagers as they're typed, answers, host
  notes and hidden objects. The display choice before the game recommends the audience window when that matters.
  (737022c)
- The stage keeps one size between the board and a clue, and through every Final step. `B` covers the stage in every
  round (it was also Esc on a clue); `V` shows the RPG map and `M` always mutes. Score pops clear on the next clue and
  sit over the scores; wheel labels are never upside down; long names fit on score plates; the stats strip is bigger.
  Closing the audience window asks in the page, next to Exit. (737022c)
- **Desktop Save replaces the game's last save** and keeps the two before it as `.bak` / `.bak2` (it used to make a
  new "Game (2)" every time). Autosaves are kept per game, and slots past the number kept are deleted. (769dbf8)
- Big RPG maps open several times faster in the editor, and host actions on big games are much quicker. (769dbf8)
- **New and Open… ask Save first / Discard / Cancel**, and the game they replace stays in **Recent games** with its
  undo history ("↶ Reopen previous game"). The first Save of an untitled game asks for its name. Only one browser tab
  edits at a time; another opens paused with "Edit here instead". (64eba3f, 3b61fc0)
- Exported player files say they're the host's copy, count RPG and board game rounds, keep their files in memory
  (an older export no longer changes the builder's pictures) and keep a game in progress per export. (64eba3f, 708fd3b)
- The editor header's Export JSON, ⚙ Settings, ⌨ shortcuts and ℹ About moved into a **⋯** menu, so the header fits at
  125% and 150% zoom. Questions and errors appear in the page instead of the browser's pop-ups. 🗑 deletes, − removes
  and ✕ closes everywhere, and every window has the same ✕ and Done / Cancel. (4729d75)
- **Readable colours**: text on player colours picks black or white by contrast, the Pastel theme's stage text is
  dark, and filled buttons are darker. (4729d75)
- Downloads are `brainrot-game-maker.html` and `brainrot-game-maker-portable.exe`; the desktop app saves into a
  **BrainrotSaves** folder next to the `.exe` and lists those saves in Open…. (b1a4b99)
- Nothing pops up over the stage mid-show: questions for the host appear in the host panel. (4c416ec, 17fa216,
  01f121a)
- Viewers see a "Starting soon…" card until Start; a tie for first isn't announced as a win until it's settled;
  rankings share places. (cf00c51)

### Fixed
- Later boards no longer keep doubling their values; long category names aren't cut off; the Daily Double count is
  capped at the playable tiles; a blank row value keeps its old value and negatives read −$100; a stat preset can't be
  added twice; focus goes to the new round after ＋ Add round; the rules' checkboxes don't shrink. (46f2a13)
- Opening a tab right after an undo or redo no longer jumps back to the undone place (a clue editor could reopen over
  the board). This was also why about half the CI builds failed. (a58527b)
- A wheel or dice clue, screen, set of buttons, slide item or slide pasted into another game brings its wheels and
  dice along instead of showing "⚠ Deleted wheel". (84ad8f2, f3405d5)
- `Delete`, arrows and `Ctrl+D` on a round tab or header button no longer also act on the selected slide items, board
  spaces, map screens or files. `Esc` leaves a slide's text field, then deselects, then closes the clue (it used to get
  stuck in the field). A toast no longer covers the "Deleted … · Undo" note; `Backspace` deletes a wheel or dice in
  the list too. (84ad8f2, f3405d5)
- The Daily Double badge on stream read "Daily Double· $500". Picking who found a Daily Double puts the cursor back in
  the wager box, so typed numbers no longer select players. Redo names a multi-player award's players in the same order
  as Undo. A shop, a player's sheet or an object's pop-up no longer stays on stream into the next round, and a card left
  open no longer swallows the first `Esc` in a later clue. `P` then `0` no longer leaves `P` waiting. (cca172e, 8318135)
- When storage was full, added files and undo history could be lost while the header said ✓ Autosaved. Failed
  writes are now tried again and the warning stays until everything is stored; closing the tab asks first. (64eba3f)
- Hand-edited games are repaired where it's obvious, and Open… names what it can't use. A cut-off export says it's
  incomplete. (64eba3f, 13b208f)
- Desktop saves are synced to disk before they replace the old file, and closing the window keeps the last edits.
  (769dbf8)
- **Typing no longer lags in big games** (was up to about half a second per keystroke). (80872b7)
- A polish pass of 122 audit findings plus two review rounds (about 50 more): keys going to the thing behind an open
  window, deletes without undo, layout at 1280×720, undo interactions between scores and RPG moves, save names with
  non-English letters, and many more. (28dc502 … c2ed8f1)
- The Windows build failed on a file-name clash that only matters on Windows. (1b53e98)

### Removed
- **Buzzing in from this computer's keys**: buzzers are phones only, since games are played online. The "Players buzz
  from" choice and the audience window's buzz-in keys are gone (older games drop them quietly; one with Buzzer mode on
  keeps it, now meaning phone buzzers). (4306034)

## 2026-09-29

### Added
- Items can have their own picture or drawing when worn, previewed on an avatar; the in-game drawpad shows the
  players. (4bf48f2)
- **Drawpad**: draw a whole object before inserting it. (306f6f9)
- Shops: click a ware to buy it, 🚪 Leave shop, prices in points, and the buyer is whoever opened the shop; give or
  drop part of a stack. (1cbdad0)
- Tiebreaker roll-off decides the winner; extra wheels can be edited; text and pictures added in play can be moved
  and edited; board games get two-way links and a one-space-per-turn mode. (d9605ac)
- RPG: a full map to jump the party anywhere; several wheels can spin at once. (90ed0ee)
- **Board game mode**: spaces, turns, spin or roll to move, zones. (914ba70)
- **RPG mode**: worlds of screens, stats, items, shops, NPCs, doorways and live improvising. (f075f05, d3e0912)
- **Round modes**: every round picks a mode (Jeopardy board, Final Jeopardy, RPG, board game); Final Jeopardy is a
  round that can go anywhere. (2769d32)
- **Online media links** (catbox, Google Drive…): save a copy, or play them live. (cedb00a, e2789c4, c81b01e)
- **Streaming sound**: Test sound, blocked-sound warnings, an output picker, and the desktop app's Discord audio fix
  (on by default, with fallbacks and an escape hatch). (b14eb91, 51754dc, 1c2e484, 556f466, a543384)
- Built-in **"Pick a player"** wheel; edit a wheel for one spin with Save as / Overwrite. (474fb0a, d2ca193)
- **ℹ About** with the version, links and where data is saved. (a3b48ef)

### Changed
- **Renamed** from Jeopardy Builder to **Brainrot Games Maker**; old `.jbr` packs and exports still open, and the
  desktop app moves its data folders on first start. (77b10ad)
- New games start with no rounds. (f6dc059)
- The desktop app ships as a portable `.exe` plus the HTML file (no installer). (93caf2f)

### Fixed
- Saving: no freezes, no lost media, and a way to fix missing files. (6206c66)

## 2026-09-28

### Added
- **Board images**: category images, a banner, tile images and freely placed images. (0585ff6)
- Slide editor **layers list** and easy selection of stacked items. (87d6f74)
- Renameable final round, click-to-act stage, hide the answer again, rolling release. (a492413)
- The milestones that built the app: core editor and play (M1), audience window and game packs (M2), slide editor
  (M3), Daily Doubles, timers, Final wagers and ties (M4), dice, wheels and roll-off (M5), image editor and themes
  (M6), HTML export and checklist (M7), the desktop app (M8). (32f5702 … 23b7fd9)
- Product and technical spec (`docs/SPEC.md`). (77db1e0)

### Changed
- Safer hosting: Exit keeps the game, guarded navigation, reopen tiles. (b84166d, edc75a4)

### Fixed
- Many slide, clue and image editor fixes (undo, handles, crop, paste, previews). (ed5d6d5, 973db30, 657ec01, …)
## Notes on the history

Commits whose titles don't say what they contain:

| Commit | Title | What it is |
|---|---|---|
| 15e725e | Format: run Prettier over the code (no change in behaviour) | The whole code reformatted by `npm run format` (Prettier 3.10.1, 160 columns, strict HTML whitespace; run twice, since three e2e files settle only on a second run) in one commit: 440 files, layout only. Listed in `.git-blame-ignore-revs` so `git blame` skips it |
| 107407c | Tests: npm run gate runs everything CI checks before a release in one command | The gate leaves out the desktop app's builds and Rust tests, and runs the full e2e suite, which the release doesn't wait for; corrected in c1a356a |
| 4356683 | Tests: the spaces check parses only the components' markup, and has room on a busy machine | The spaces check is src/lib/spaces.test.ts, which finds words run into the one before them (“▸ More rules· …”); it now reads only the components' markup, not their scripts, and may take 30 s |
| 2f87f2a | The timer box keeps its corner ✕ (a word there could wrap the status line and shrink the one-window stage) | Takes back the timer box's ✕ Close from ab07118: its ✕ is bare again, as in v2.38.0, and SPEC lists it among the corner ✕s |
| f09c3c2 | The tools row steps back while a situation's box is open; the tiebreaker's 🏆 winner and the host panel's last blues in the one look | “The host panel's last blues”: the check's lit key is tinted and a media link's ▶ Open ↗ is plain, so the panel's one solid blue is its blue button; the tiebreaker's pressed 🏆 takes the selected look (it was green) |
| 98bbb5f | Game screen state for the check before going on: buzzers' first opening, a tile's card choices, marks since the clue | Groundwork with no change on screen: the game screen keeps when the buzzers were first opened for a clue, a tile's 🤫 card choices and when the clue opened, so they hold with the controls hidden |
| b5d906c | Host screen, nothing changes on screen: a tool's ✕ Close and the leaving question's answers in the list of words | “The list of words” is src/play/host/verbs.ts, where the host screen's button words live; a tool's ✕ Close and Keep playing / Go to … ▶ / End game ▶ moved there, so a rename is made in one place |
| c058619 | 🔄 A video or sound this browser can't play is offered a fix as soon as it's added… | Its example of a quick fix with nothing lost, "a camcorder's .mts", holds only for an .mts whose sound plays here: a camcorder's is usually Dolby Digital, and loses its sound in the fix |
| bbb1495 | Merge 2 | Merge of the play timeline and undo for the host's choices (d2c21f8, 5f079cc) |
| d83cd7b | Revert "Undo covers tiles…" | Takes back fb07abe (Ctrl+Z reopening a closed tile). Tiles can still be put back with ↶ Reopen or a right-click, and closing a tile is an undoable step since d2c21f8. |
| 65ee428 | Merge branch 'worktree-agent-afc90569301405f5c' | Merge of the big-game speed-ups, the buzzer server carried into exports, no-rounds export blocked, compressed packs, one-line pre-game player rows and README fixes (33a9ac2) |
| ba3aa69 | Merge branch 'worktree-agent-a450ef6c094eea9ef' | Merge of the board game and RPG audit fixes: capped steps, the screen editor's keyboard trap, deleted spaces on resume, crowded spaces, currency and item limits (feff655) |
| b89ef5e | Merge branch 'worktree-agent-a79a8c7fd1e1f5e45' | Merge of the slide and image editor audit fixes: huge turned pictures, picture box size, overlays through crops and turns, Office pastes, drag-select, the keyboard item menu (68dbd74) |
| 6ab3b87 | Merge branch 'worktree-agent-a3d1719b6e922652d' | Merge of the editor audit fixes: recent-game files kept for undo, one-step reconnect and Save a copy, clue countdown and value fields, History focus, step labels (5f8ef83) |
| 2727ec2 | Merge branch 'worktree-agent-aa0013621a7fbcb03' | Merge of the phone buzzer stress fixes: room-measured round trips and a capped cheat window, flood closing, the phone page's one-socket reconnects and kept presses, host reload keeping the buzz state, emoji-safe names (2da8525) |
| ea568ac | Merge branch 'worktree-agent-a0b03486466f9e331' | Merge of the robustness fixes: short categories, damaged packs, files opened by content, one-window play on small screens, points symbols (9c8e5c6) |
| 6addcfa | Merge branch 'worktree-agent-a137613afaaae8d2c' | Merge of the first-time host usability fixes: pictures clear of the question, drop-on-tile asks, Daily Doubles placed on Start, steadier host panel (c8dc0f8) |
| 8b0f1cd | Merge remote-tracking branch 'origin/main' | Brings in 60b4e38 (.gitignore: the signing key's folder) |
| 749aea4 | Merge branch 'worktree-agent-aca595146e0e3416f' | Brings in 3dde2ea (editor look and feel: one style for windows, pages, buttons, toasts and the pre-game screen) |
| d5bbca3 | Merge branch 'worktree-agent-a65acfb86fee270b1' | Brings in 6d19748 (clues with several question slides) |
| e8b6e1d | Merge branch 'worktree-agent-a60d194b8ff51af6d' | Brings in 42faaad (team buzzers: people join a team from their phone, anyone on it can buzz for it) |
| a859105 | Merge branch 'worktree-agent-a35ba9cd7caa2c1b4' | Brings in a7234a0 (the Final goes from the category straight to one wager screen; wager limits off by default; wagers editable until shown) |
| f812b22 | Merge branch 'worktree-agent-a2cd6615ecb607e42' | Brings in 0adc6d6 (pop-ups always whole on screen and on top: the phones list, tool menus, slide editor menus, pickers, context menus) |
| 96c8298 | Merge branch 'worktree-agent-a50aeabb1a0a1fdf0' | Brings in 589918c (players send their Daily Double or Final wager secretly from their phone) |
| 2c6f65d | Merge branch 'worktree-agent-a21cda5a4267ff0d5' | Brings in 529b391 (saved themes shared as a file or a code, and more theme controls: alternating colors, gradients, borders, played-tile looks, plate styles) |
| 8c51705 | Merge branch 'worktree-agent-a8528ec06fe65151f' | Brings in 46aec31 (phones, teams and phone wagers polish: a late joiner can't see a seat's wager, phone layouts, wording) |
| 440a563 | Merge branch 'worktree-agent-a1c3e9d5c76149d53' | Brings in 0f345d5 (editor and themes polish: theme page layout, readability warnings, theme files open from Open… or a drop, multi-slide tab keys) |
| 2b0c71c | Merge branch 'worktree-agent-aab086842683332f6' | Brings in d5815e5 (RPG: selected players and objects drag together) |
| 7294085 | Merge branch 'worktree-agent-a51eab17137bfd25d' | Brings in 2b00fce (theme settings: a game's theme knows the theme it came from, Save changes to a saved theme, right-click menus, polish) |
| de0cc94 | Merge branch 'worktree-agent-a0507afcdb7b51df0' | Brings in 3baa022 (board game: edit the board during play; Roll, Move and Next turn as the main button with Previous turn beside it) |
| efe84a3 | Merge branch 'worktree-agent-a505055b32929844f' | Brings in 9ffa095 (pre-game polish: two columns on laptops, Start level with Back, Ctrl+Enter starts, same-name note) |
| 4acb133 | Merge branch 'worktree-agent-a2d07801aba305344' | Brings in bbc34aa (RPG polish: group drag across split view, the selection shown in the object list, no dark box over a hovered object) |
| c085ec1 | Merge branch 'worktree-agent-a7d43523363a340a3' | Brings in 38373de (viewer polish: no join code where nobody buzzes, Final ✔ clear of scores, end screen and roll-off fit, Final category in the theme's clue font) |
| fe18f30 | Merge branch 'worktree-agent-aaf8c5a3577eb5b92' | Brings in 3415a8e (slide editor and media polish: undo names for items, tools for several items, Move to sits under Position, used-where on media) |
| 34e1bb0 | Merge branch 'worktree-agent-ab6d5fd96a6ae417f' | Brings in 2d50bcd (RPG and board-game building: New shop in place, Enemy preset, space kinds, forks, Mini quest, plainer RPG round top) |
| 068bece | Merge branch 'worktree-agent-af8c8c9e9235d3a87' | Brings in ff9dff4 (going live: remembered display choice, Open audience window & start, room-first question, Going live checklist, keep-or-discard on Exit, ▶ Test this round) |
| 96b02e9 | Merge branch 'worktree-agent-a7ec9b00d4299f66c' | Brings in 74bc3f7 (host flow: Reveal after a right answer, Final reveals judge before moving on, N does the main thing, phone-offline badge, Buzz now cue) |
| 379150e | Merge branch 'worktree-agent-a446c6c80be823102' | Brings in 2721dee (stream session: Keep & leave keeps the room, rooms carry to the next game, the audience window stays open, Next game…) |
| e26f3ede | Merge branch 'worktree-agent-a64855d27495f1135' | Brings in 26b13665 and 768cd31b (desktop app: the frameless audience and scores windows, with a strip and ✕ Close on hover) and their changelog hashes (76cbdfa0, c12ae6ad) |
