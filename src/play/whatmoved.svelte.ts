// "What moved lately", for a host who knows the old places: what changed place or name, in ❔ Help's
// words, at the top of its part (During the game; the editor's once something moves there), with the renames
// (keylist's RENAMED). ❔ Help shows a dot until its part's list, as it is now, was shown on this computer. Each change
// that moves something adds its line here: that alone brings the dot back (the list's stamp changes), nothing to bump.
import { RENAMED } from '../lib/keylist';

export type MovedPart = 'game' | 'editor';

/** What moved, by the keys window's part, one line each. */
export const WHAT_MOVED: Record<MovedPart, readonly string[]> = {
  game: [
    'The blue button is only Next or Reveal now (Show question ▶, 👁 Reveal answer, ▦ Done ▶ board, Next turn ▶…): it never spins, rolls, sends cards, opens the buzzers, gives points or judges. ✔ Right / ＋ Give is green, never blue.',
    'Those are in their boxes, once each, ringed when they’re due: 🎡 Spin for a partner (W) in front of the players, 📤 Send and start or ⏱️ Start the countdown (Enter) at the 🤝 box’s foot, 🎡 Spin! or 🎲 Roll! (W, D) in the tool’s box, 🎲 Roll then ▶ Move (D, Enter) in one place in a board game’s turn box, 🔔 Open the buzzers (U) and 🏁 Roll-off: who answers (O) in the buzzers’ row, ✔ Right and ✘ Wrong (C, X) in the Final’s rows, ❓ Tiebreaker clue in the tie box.',
    'The check: the blue button with something left asks first, “First:” (a box’s step not done) or “Before you go on” (points, answers or a tie would be lost), with a button for each fix, Not yet (Esc) and a quiet “… anyway” (N again; R at an answer).',
    'Shift+click on the blue button goes on without asking. “Don’t ask about … again this game” turns one kind off: this window lists them, with Ask again.',
    'A tool’s box has no ✕ Close: the blue button (Show question ▶, ▦ Done ▶ board, Next ▶) or Esc puts it away. A question pop-up keeps ✕ Close until its answer is up. The partner wheel’s Next ▶ puts it away and shows the pair.',
    'The stage’s right-click menu starts with the blue button’s step (N), then the moment’s own actions.',
    'In one window, the quiet 👁 Reveal answer and ▦ Done ▶ board over a partner clue’s blue button are gone: the blue button is that step, always in view.',
    'A click on the stage does the moment’s safe step (PARTNER UP!, a Daily Double’s splash, the Final’s spotlit card, a partner clue’s countdown), or says what to do in the status line at the panel’s top.',
    '▶ Play: Start game ▶ asks before throwing away a game in progress.',
    '▶ Play: the 📱 Phone buzzers card goes in the order you use it (▶ Start the room right under Phone buzzers on), its options under ▸ Buzzer options.',
    '▶ Play: one ✅ Before you start card, at the foot of the right column under 📺 On stream (after the players on a narrow window): the stream’s tips and warnings (what viewers see in one window, the sound, a closed audience window, no longer under 🖥 Display), then the game’s checks, each with Fix ›. 📺 On stream folds into one line that says what’s set; the start scores are behind ± Start scores.',
    '↩ Put back (keep tile) (Shift+Esc) is at the far left of the clue’s row beside the blue button (it was in the status line), ▦ Done ▶ board a quiet skip at that row’s right end, and 🙈 Hide answer in its place once the answer is up.',
    'The bar: 🔊 Sound is beside 📺 Audience now, with ▭ Scores window (↶ Undo ↷ Redo · 📜 Log 👥 Players ⚖ Rules · ⬛ Be right back ⛶ Stage only · 🔊 Sound 📺 Audience ▭ Scores window · ❔ Help 🚪 Exit).',
    'The Final: finishing early is Finish now… at the left of the box’s foot, beside “2 still to judge” (it was a second Finish game ▶ at the right, by the verdicts). The reveal rows are in straight columns, ✔ Right and ✘ Wrong at the right end; the wager screen’s first line says whose wager it waits on.',
    'The results screen: ▶ Next game… and 🔁 Rematch are on the left now, after 📋 Copy standings (they were at the far right), 🔁 Rematch last and set apart.',
    'The tiebreaker clue: Who won? 🏆 Ann 🏆 Bob (the tied players only) settles it in one click; the Amount row is behind ± Also give points… (a number, then Enter, still picks the winner).',
    'A player’s menu starts with this moment’s verbs for them (✔ Right / ✘ Wrong in a clue, ★ Ann picked it and 🤝 Make Ann the partner on PARTNER UP!, ⭐ Ann found it, the Final’s), then a line and Select, ★ Make the picker, ✎ Set the score… (they were first); with the buzzer room up 📱 Free seat and ↩ Let back, then ⛔ Kick from phone and 🗑 Remove player, red and last.',
    '🎭 Deal…: its button says how the deal stands (“🎭 Spy night · sent”, “· on screen” while Who was who is up), orange when a phone missed its card. Inside, by purpose: On phones (↻ Send again, ↩ Take the cards back), On stream (🎭 Show who was who), and apart, This deal (🎭 Deal a new one, 🗑 End this deal).',
    'The wheel edit’s and a shop’s questions: Cancel first, the answer last (💾 Save, Replace, Sell anyway, Set). The wheel edit’s Overwrite is 💾 Replace “…”….',
    'An RPG round’s box: the movement pad and the minimap come right after the selection line at every height, with a tool’s box (a shop, a wheel, a question) and an object’s card beside them (the tool’s box was at the top of the panel). ✎ Edit screen, ＋ Screen…, the looks, ＋ Text, ✏️ Draw and 💾 Keep in game are under ▸ ✎ Improvise after them (open until you fold it).',
    'An RPG object’s right-click menu starts with its card’s buttons (✋ picks up, 🚪 Go through, 💬 Talk, 🛒 Shop, its actions, ▶ Run all), then 🗂 Open its card, ✎ Edit, Hide and 🗑 Remove; ▶ Run all skips 💬 Talk and 🛒 Shop. A right-click on a ware in the shop on the stage: 🛒 Buy for each player, 📦 Change the stock….',
    'Showing and hiding is one verb for pictures, RPG objects and board spaces: 👁 Show to viewers / 🙈 Hide from viewers in every menu and card. The panel’s 🙈 Covered row is 🙈 Hidden here (✨ Show all, 🙈 Hide them all again), and on an RPG screen it lists the hidden objects; Q (👁 Show next) shows the next one there too.',
    'A board game’s space can be hidden from viewers mid-show, secret or not: 🙈 Hide from viewers in its right-click menu (beside 👁 Show to viewers) or on its card; viewers see a “?” in its place.',
    'A board game’s box starts with the turn: the turn box (🎲 Roll then ▶ Move, Steps, ◀ Back, 📍 Send … to…, which was at the right of the row), the round’s own dice under it (they were on top), then the landing box. Beside the stage that part is at the column’s foot, by Next turn ▶. The turn order is one line under it, ✎ Change opening its chips and 🔀 Shuffle (it was the first row), and ✎ Edit board (E), 📍 Spaces… and 📺 The board are on the line after that (🛒 Shop… is on the tools row).',
    'One window: the stage keeps one size and place the whole game (a crop set on the board fits the Final), the host panel under it one height in every round, each moment’s rows scrolling in it. RPG and board-game rounds keep the panel under the stage too (beside it only with the audience window open). 👥 Players, ⚖ Rules and ? keep their title and Done in sight as they scroll there.',
    'The status line’s ⏱️ Start and its seconds box are there only where a countdown fits: a clue, the Final’s wagers and question, the tiebreaker, a board game’s turns and a question pop-up (not a round’s title card, the board, a slides round, an RPG round with no question up, or Game over). T, or ⏱️ Start the countdown in the stage’s right-click menu, starts one anywhere, and its ⏱️ shows while it’s up.',
    'Go to round: ↓ and ↑ only move the list now (it asked at once and took the keys): Enter asks to go to the round it shows, Esc puts it back. The rounds’ names come first, their signs after, so typing a first letter goes to one.',
    'The Final’s reveals in one window: when the rows don’t all fit, the tools row (🎲 Dice, 🎡 Wheel, 🏁 Roll-off…) folds away so more of them do; ⋯ Tools in the status line brings it back.',
    'On a phone held upright that’s 700 px tall or less, the tools row (🎲 Dice, 🎡 Wheel, 🏁 Roll-off…, with the round’s ◀ / ▶) folds behind ⋯ Tools in the status line at every moment, and the status line’s tip keeps to one line (whole in its tooltip). In one window a slide whose clips’ rows would push the bar out of sight (three at 1280×720) folds it the same way.',
    'Tokens and stats: each player’s are under their row in 👥 Players, in every round (RPG and board game rounds too: their box keeps a line of the players’ names, each with 🗂 to open 👥 Players at theirs). I opens 👥 Players at the selected player’s; Shift+I puts the selected player’s sheet on screen (it was I in RPG and board game rounds). A player’s menu: 🗂 Open their card is 👥 Their tokens & stats (I), and each of their tokens has − 1, ＋ 1 and ✎ Set…. ⇄ Convert (score to any token the players hold, and back) is one line at the top of 👥 Players, with 🏦 The game’s tokens. 🛒 Shop… is on the tools row in every round (the RPG’s and board game’s boxes had their own), and a player’s menu has 🛒 Shop for them. The game’s tokens, plated or not, are one 🏦 chip on the tools row, its menu − 1, ＋ 1, ✎ Set…. A token in 👥 Players drags onto another player’s card; its ⬇ Drop here puts it on their screen.',
    'Counters and items are one thing now, 💠 tokens: in 👥 Players each player has one row of token chips (− n ＋), a one-of-a-kind one by its picture and name. A chip’s right-click (or its ▾) has ▶ Spend 1 (▶ Use for kept gear, which was an item’s Use), Wear and Take off (Equip and Unequip), Give to…, ⬇ Drop here, Set… and 👁 Show on the plates / Hide from the plates, for this show; ＋ Item… is ＋ Token…, its Something else… is Something new (this show only)…. A game token’s plate menu has Hide from the plates too, and 👥 Players’ 🏦 The game a right-click with 👁 Show on the plates.',
    'On the board, who picks is a ★ chip on the status line (“★ Maya picks”): its menu ★s another player, ★ Next seat picks (Shift+P, in every round but a board game) and 🏁 Roll-off: who picks (O), and says the round’s Who picks next. The status line’s own ⏭ is gone; the picker’s right-click menu has ★ Next seat picks too.',
    'The tools row: 🏁 Who goes first is 🏁 Roll-off, 🏅 Rank (Shift+Q) is there, and the 📊 Scoreboard button is gone: S still puts the scoreboard on screen (and takes it off), with 📋 Copy standings.',
    '⚖ Rules mid-game opens with This round: the round being played’s own rules, kept in the editor as one step. A game rule the round sets otherwise says so beside it.',
    '🚪 Exit: Discard & leave is red and set apart from Keep & leave. ✖ is gone: a 🤫 card’s ✖ Take back reads ↩ Take back, and the card window’s ✖ Close the card window reads ✕ Close the card window. In the 🎡 box, a wheel spun along with another comes off it with 🗑 (it was ✕), as a slice does in ✎ Edit wheel (it was −).',
    'The bar’s ⬛ Cover is ⬛ Be right back (▶ Back on while it’s up), its tooltip quoting your card’s words; K and B still work.',
    'The bar’s 🙈 Hide (H) is ⛶ Stage only: your controls go away (H brings them back), so 🙈 means only “viewers stop seeing this”.',
    'One window: 👁 Show secrets in 👥 Players, a hidden object’s 👁 Show, 🤫 Send a card’s 👁 Show, ✎ Edit board’s 👁 Show and 👁 Show its buttons, and the Final’s 👁 are one 🫣 Peek: held to see (👥 Players, the Final’s wagers), or on until its box closes where you type or click behind it (a question button’s Answer has one too). While one is on, the status line’s ⚠ Viewers see this says so.',
    '📜 Log: a score’s ↶ Undo just this score (and in Scores ↶ Undo / ↷ Restore) is ✕ Don’t count / ↩ Count again: Ctrl+Z never touched it, only ↩ Count again brings it back.',
    '📜 Log is one list, newest first: the 🕘 History, Scores and Rolls tabs are gone. Its Only scores tick keeps the score changes (and the steps with points inside); a score’s ⋯ (or right-click) has Give to Bob (it was ⇄ Give to), Change to ✔ / ✘ (⇄ Switch to), ↩ Put back on the board and ✕ Don’t count; ▸ 3 players opens a score for several players, one player’s part at a time; a roll says who it was for.',
    'Every way to play a used tile afresh is ↩ Put back on the board: a tile’s right-click (it was ↶ Reopen this tile), a 📜 Log row’s (↶ Reopen tile) and the status line’s menu, ↩ Put back on the board… ▾ (↶ Reopen a tile… ▾). The status line’s quick ↶ Reopen <tile>, which opens the clue closed last as it was, keeps its name.',
    'The Final’s reveals: Enter / Shift+Enter judge the spotlit player right / wrong (C / X still do), in the check too, where ✔ Right shows ⏎ and ✘ Wrong ⇧⏎; right after their answer or wager goes up, Enter asks for a second press.',
    'The green and red buttons say their job: ✔ Right Ann +$400 / ✘ Wrong Ann −$400 on one player at the clue’s value (the other one switches the verdict, as their chip’s ✔ / ✘), ＋ Give / − Take on top otherwise (they were ＋ Award / − Deduct). Enter in the Amount box does what they show, and the check’s fixes say the same (✔ Right Ann $200 ▶ board).',
    'U resets the buzzers once everyone has missed, as 0 and ↺ Reset buzzers do (it said “0 lets everyone buzz again”).',
    'Esc on a wheel or dice with its score effect not given asks in the check, as N does (it said so in the status line); Esc again there goes on without it. A board game’s own roll or movement wheel still says so in the status line first.',
    'R on a wheel or dice tile before its question asks in the check (spin, roll or close it first), as N does; R again there shows the answer anyway.',
    'A partner clue’s countdown started by a click on the stage: its note’s ↶ Undo is ⏹ Stop the countdown (Ctrl+Z never took it back).',
    'The Final’s Ignore the limits is Ignore the limit, as on a Daily Double, and its line says the max the same way: “(max: their score, or $2,000 if they have less)”, ticked “(no max now)”.',
    'Leaving a round has one name everywhere: Next: <round> ▶ when another round follows (it was Next round ▶, the Final’s name ▶ or Go to … ▶), 🏆 Results ▶ when none does (it was End game ▶ and Finish game ▶).',
    'Only a click leaves a round: on a slides round’s last slide N says to click Next: … ▶, as on a played-out board (Enter too; Space on the button is a click). In an RPG round N says where its ▶ is. The Final still takes N twice, and so does a Final nobody plays.',
    'The folded points row is ± Points… everywhere (it was ± Adjust score, a partner clue’s ± Other points… and the tiebreaker’s ± Also give points…); its tooltip says what the points are for.',
    'The windows are named as their buttons: ❔ Help (it was ⌨ Keyboard shortcuts; its first part is ⌨ Keys), 🔊 Sound (it was 🔊 Test the sound) and ⚖ Rules (it was ⚖ Game rules), which mid-game has This round, then Every round.',
    'When the buzzers open (Open the buzzers) is in ⚖ Rules › Countdown, before and during the game (it was under ▸ Buzzer options and in the 📱 list; the 📱 chip’s pop-up says it now, with ⚖ Rules ›).',
    '⬛ Be right back’s words: right-click it for ✎ The card’s words… (⚖ Rules › 📺 On stream, also during the game); before the game the field is ⬛ Be right back card (K) (it was Cover card (K)).',
    'A player’s tokens and stats are their sheet: their menu’s 👥 Their tokens & stats (I) is 👥 Their sheet, and 👥 by a name in an RPG or board game box says “Ann’s sheet”. 📺 Show their sheet (Shift+I) is unchanged.',
    '⇄ means only Swap now: 👥 Players’ ⇄ Convert is Convert, 🤫 Send a card’s ⇄ Everyone else is Everyone else, and a board-game link’s ⇄ Both ways (✎ Edit board) is ↔ Both ways.',
    'The Final’s reveals: the blue button’s Show answer ▶ and Show wager ▶ are Show their answer ▶ and Show their wager ▶; a ✍ clue’s 📺 Show answers is 📺 Show their answers.',
    'A tie at the end: 🤝 Declare co-winners is 🏆 Declare co-winners (🤝 is only for partner clues).',
    '💾 Keep in game (✎ Edit board, an RPG screen) and an object card’s 💾 Keep are 💾 Keep for next time, and their notes say the changes last for tonight unless you press it. The wheel edit’s 💾 Save as new wheel… and 💾 Replace “…”… are 💾 Keep as a new wheel… and 💾 Keep, replacing “…”…, and their questions answer 💾 Keep (they said 💾 Save and Replace).',
    'A board game’s turn: ◀ Back 3 is ⤺ Move back 3 (the slot: ⤺ Move Ann back: 3); a wrong count, Ctrl+Z puts it back (the Steps box says so).',
    'The stage’s plate for who answers says 🎤 Ann is answering (it was 🔔: the bell is for buzzing in).',
    'A Daily Double: ⭐ Ann found it (the stage’s and a player’s menu) is ★ Ann picked it, and the box asks Who picked it? (it was Who found it?), as PARTNER UP! does. The stage’s splash still says who found it.',
    'With teams, ⛔ Kick all (on the team’s row in 👥 Teams) asks before taking everyone off a team: Keep them, or ⛔ Kick all. A person’s own ⛔ still acts at once.',
    'The phone switches say what each does: ▸ Buzzer options’ Let new players join from their phone is New players can ask to join from their phone (you ✔ Add them), saved with the game; 🔒 Lock seats is 🔒 Lock seats (tonight), for tonight’s room only.',
    'The join code on the stream reads 📱 Join on your phone while new players can join (it was 📱 Buzz in, and 📱 Buzz from your phone on the cover and the Starting soon card) and 📱 Players’ buzzers when they can’t, the Starting soon card too.',
    'A tile’s or a board-game space’s right-click shows its own lines first, then the stage’s menu: ↶ Undo · ↷ Redo and ⬛ Be right back are there too.',
    'A menu line shows a key only while that key does it: a player’s number sits on one line (on PARTNER UP! who picked it or the partner, in the Final’s reveals 🔦 Spotlight, otherwise Select), ▦ Done shows Esc only once Esc would close the clue (before that, Esc puts the tile back), and an unlocked picture’s 🗑 Take it off shows Delete. ❔ Help lists the number keys on PARTNER UP!.',
    'A shop on the stage closes with ✕ Close shop (it was 🚪 Leave shop): 🚪 only means 🚪 Exit.',
    'A Final wager in shows on the stage’s plate as a dot in the player’s colour (it was a ✔, which means right), and in the ✍ box an answer in reads 📨 beside the name (it was ✔).',
    'PARTNER UP!’s choices read the same in the stage’s menu, the 🤝 box’s, the player’s own menu and the check: 🤝 Make Bob the partner, and for the one who picked it 🤝 Ann plays it alone (Solo).',
    'In the Final’s wager rows, a wager in from a phone reads 📱 📨 (it was 📱 ✔: ✔ means right).',
    'Every roll-off is 🏁 and says what it decides: on a board 🏁 Roll-off: who picks (it was 🏁 Roll for it), in a buzzer tie 🏁 Roll-off: who answers (it was 🎲 Roll for it), at the end 🏁 Roll-off for the win (it was 🎲 Tiebreaker roll-off). Passing the pick is ★ Next seat picks (Bob) (it was ⏭ Pass to Bob), and with nobody picking yet ★ First seat picks (Ann) (it was ⏭ Start with Ann).',
    'D with no dice on screen puts the last dice up ready (it rolled them straight onto the stream): D again rolls them.',
    '🎡 Wheel’s 📋 Ready-made wheel ▾ (it was 📋 Spin a ready-made wheel…), 🛒 Shop… ▾ and a wheel’s ＋ Spin another wheel too… ▾ are menus, not list boxes: an arrow key on one looks through it and puts nothing on stream until you pick.',
    'Moving a player reads one way in RPG and board game rounds: 📍 Send Ann to… from a player’s menu (it was 🗺️ Send to…) or a party’s (it was 🗺️ Move this party…), and 📍 Move Ann here from a place: a space’s menu and card (it was 📍 Put Ann here) and the map (it was ▶ Move Party here). The party’s sign is 🚩: 🤝 Regroup is 🚩 Regroup (G), so 🤝 means only partner clues.',
    'A buzzer clue’s ⏭ Skip Ann is ⏭ Ann passes (the player’s word; the host’s pick verb is ★ Next seat picks).',
    'In a board game, D with side dice up (a space’s 🎲 Roll d6, 🎲 Dice) rolls those (it rolled the move over them), and the move waits until they’re put away; W spins the movement wheel (it opened the first saved wheel).',
    'In a board game, who’s up is whose turn it is: P then a number makes it their turn (it set a picker nobody saw), Shift+P is Next turn ▶, the 🎯 Pick a player wheel offers 🎲 Make it their turn, and the stage’s right-click menu has 🏁 Roll-off: who goes first.',
    '📊 Scoreboard is 📊 Standings: S puts the standings on screen, headed Standings (it was Scores), and takes them off again.',
    'One token menu: a token chip’s menu in 👥 Players starts with − 1 · ＋ 1 · ✎ Set… (its Set… is ✎ Set…), then ▶ Spend 1, Wear / Take off, Give to…, ⬇ Drop here and 👁, the same lines in the same order as everywhere else; ▶ Spend never asks (Ctrl+Z takes it back).',
    'A player’s menu: a token’s name opens its token menu in the same place (▶ Spend 1, Wear, Give to…, 👁), so the ▶ Spend 1 lines for what they hold are gone from the player’s menu; in one window the “▶ Spend or use 🔒 Token 1” lines stay.',
    'A right-click on a token on a player’s score plate (or their card on the stats strip) opens that token’s menu, not the player’s; its ✎ Set… and Give to… ask in the host panel’s strip.',
    '👥 Players shows each player’s score first under their row, with ✎ to set it (its own ↶ Undo step); ✎ Set the score… on a player’s menu always asks in the host panel’s strip.',
    'Each player’s phone is on their row in 👥 Players (I), with 📱 Free seat, ↩ Let back and ⛔ Kick; with teams, each team’s people are under it, with Move to… and ⛔.',
    'The 📱 chip’s pop-up and the 📱 Phone buzzers card are the room (its code, who’s asking, 🔒 Lock seats) with a line of who needs you, or Everyone’s in: each player’s phone and its buttons are on their row in 👥 Players (I), and a name in that line takes you there.',
    'The 📱 chip’s pop-up can put the join code on stream mid-game for a latecomer: 📺 Show the join code (its QR code and link on the ⬛ cover; Esc or K takes it down), and its Join code on stream: ☐ in a corner tick turns the corner code on or off, as ▶ Play’s does before the game.',
    'Someone asking to join reads ✔ Add as a new player in the 📱 card and pop-up (it was ✔ Add), beside Give them Ann’s seat (lost) for each seat they could take instead: a lost phone’s, or one no phone has.',
    '📺 Show the join screen is 📺 Show the Starting soon card, the first line of ▶ Play’s 📺 On stream (it was under 🖥 Display); on the card, its own line can ✔ Add someone asking to join and start or stop the countdown.',
    'A row in 👥 Players has its right-click menu during the game too (🎨 Color…, ✎ Rename, its phone, 🗑 Remove player…), and a player’s menu anywhere has ✎ Rename… and a line into their row (👥 Their row in Players, I, in a game without tokens or stats).',
    '🤫 Send a card… and 🤫 N cards out are one button, 🤫 Cards (· 2 out, orange when a phone missed one). Its box starts with ▸ Out now (2), folded, then Send a card; the 🪟 card window’s picker is in it, and while that window is open its button reads 🪟 Card window: Ann (it was 🪟 Cards: Ann). A 🤝 partner clue’s sent cards are in Out now too, under their tile. 🎭 Deal… stays its own button.',
    'A countdown button on an object, a board space or a token’s Spend reads ⏱️ Start 30 s (it was Countdown 30 s), as a wheel slice’s does; a slice’s or face’s ⏱️ Start is in its row of buttons, in its list’s order (it was beside Who was it for?).',
    'U on the tiebreaker: the tied players buzz on their phones (U, or the Buzzers open setting, opens only theirs; 0 resets them, O rolls among them, Shift+Enter marks one wrong). It was answered out loud.',
    '⚖ Rules › Countdown: Start the countdown when a question shows (it was Start the countdown automatically when a clue opens) starts the tiebreaker’s and a question pop-up’s countdown too, with their own seconds or the game’s.',
    'A question pop-up’s box is ❓ Riddle cat: question (it was 🖼️ Question). Its players are judged as on a clue: ✔ Right / ✘ Wrong at its worth from Enter, their menu and the check (＋ Give / − Take for another amount), their chips show the mark, a second ✔ or ✘ switches it, and 📜 Log says “Riddle cat · question” (it said Adjustment) with Change to ✔ / ✘.',
    'Playing now: every long sound viewers hear has a row under the status line (🎵 Intro music, 🎵 Think music, 🔊 Sound, 🎵 Screen music, and the slide’s clips), with ⏸, volume and ■. 🔇 Stop sounds and Shift+M stop all of it, the slide’s clips too.',
    'RPG rounds: right-click a screen on the minimap or the ⤢ Full map for 👁 Show on map or 🙈 Hide from map (the viewers’ map; walking still shows screens by itself).',
  ],
  editor: [
    'Every right-click and ⋯ menu goes in one order: ✎ Edit (what a click does), what it can do or be made (Make it a…), ✎ Rename · ⧉ Duplicate · 📋 Copy · 📋 Paste, ▲ ▼ / ◀ ▶ and ＋ Insert, its own extras, its row’s or column’s own group, then ⌫ Clear and 🗑 Delete last, with each item’s key.',
    'A tile’s row items are under “Row 2 · $400” (▲ Move up, ▼ Move down, ＋ Insert above, ＋ Insert below, 🗑 Delete row 2), and ⌫ Clear clue is last. A category’s menu starts with 🖼️ Image…. An RPG screen’s column and row have groups of their own.',
    'Lists: a row’s ⧉ and ▲ ▼ are in its ⋯ now (Ctrl+D and Alt+↑/↓ still work), with 🗑 apart at the row’s end. A wheel slice’s ↻ Spin again is in its ⋯ too, and a slice that spins again says “↻ again” after its label. ▶ Play’s players keep their ▲ ▼.',
    '▶ Play: a player’s menu starts with 🎨 Color…, 🖼️ Picture… and ± Start score…, then ✎ Rename.',
    'The slide editor: the selected item’s 🔒 Lock, ⧉ Duplicate and 🗑 Delete moved from the foot of its panel to a bar pinned at the panel’s top, with its name, its edit (✎ Edit image…, ✎ Edit video…, Test link ↗…, which were in the panel) and ⋯ for its menu; a ⋯ by the selection on the slide opens the same menu.',
    'Slide tabs: right after them, the open slide’s group, always there: ＋ Add slide, ⧉ Duplicate slide, 📋 Copy slide, 📋 Paste slide (as a new slide; its ▾: over this one), ◀ ▶, 🗑 Delete slide apart. 📋 Copy slide and 📋 Paste slide left the slide’s toolbar (◀ Earlier and Later ▶ are ◀ ▶), and a 🤫 card’s 🗑 Delete card is in that group now. A right-click on a tab gives its menu; Ctrl+C / Ctrl+V on a tab copy and paste the slide.',
    'The sidebar’s Checklist is pinned at its foot (“Checklist · ⚠ 2 · ℹ 1 ▾”), in view however many rounds there are; a new game with no rounds has none (the first screen says what to do). Its heading folds it to the counts, and on a window under 800 px high it starts folded (a click opens it, and that’s remembered).',
    'A slides round’s Text box is under its slide tabs (it was above them), and how the round plays is in the header’s line under its name.',
    'A board round’s ⭐ Daily Doubles and 🤝 Partner clues have a line of their own under Row values (they were at its end), side by side, each hint under its box. A category’s menu has 📋 Copy category and 📋 Paste category here after ⧉ Duplicate (Ctrl+C / Ctrl+V on its ⋯).',
    'An RPG map has a ＋ column past its right edge and a ＋ row under it: a click adds a screen there, the map growing. On a screen, Background ▾ is at the right, beside ▶ Preview.',
    'The slide editor’s Shape ▾ is in sections: Shapes, then Draw (✏️ Draw a line is ✏️ Freehand line…, and its line is called “Freehand line”, not “Drawing”; 🖌 Drawpad…), with ⬚ Hotspot on an RPG screen only. Background ▾ shows the picture with Change… and ⌫ Clear picture (🖼️ Picture… is 🖼️ Add a picture…).',
    'The slide editor’s right-click menu goes in that order too, headed by the item’s name: ✎ Edit, 🔁 Use another picture… (video…, sound…), ✎ Rename, ⧉ Duplicate, ✂ Cut, 📋 Copy, 📋 Paste, the restacks, Align ▸, 🔒 Lock, 👁 Hide while editing, 🗑 Delete. Beside a full-slide question’s words it’s the slide’s own menu (＋ Text here, 📋 Paste here, 📋 Copy slide, 📋 Paste over this slide, 🎨 Background…, Select all), and a Layers row has the item’s menu too (right-click, or Shift+F10).',
    '✎ Edit image, 🖌 Drawpad and ✎ Edit video go alike along the top: ↶ Undo, ↷ Redo, Reset apart (it was Reset all; the Drawpad’s ↶ ↷ and Clear were in its tools), then Cancel, Apply or Insert drawing (Ctrl+Enter), ✕. A video’s Cancel is only at its foot. ✂ Crop pressed reads ✓ Done cropping (that was a button of its own); in ✎ Edit image, C, D, T and S pick ✂ Crop, 🖌 Draw, 🅣 Text and 😂 Sticker.',
    '🖼️ Media: a card’s 🗑 is at the right end of its name row, by ⋯ (its menu; a right-click on the card too); its foot is ✎ Edit video… (or sound…), Replace everywhere… (it was Replace…) and the one fix. “used 3× ▾” lists where the file is used and goes there.',
    'A video’s or sound’s panel: Start at (s) and Stop at (s) are one row, “Plays from [0:00.0] to [the end]” (83, 1:23 or 1:23.5; ↑ ↓ 0.1 s), with ▶ Try it; Autoplay, Loop, Start muted and Volume are under When it plays, and Fit and the speaker icon above them.',
    'A 🤫 card’s ⧉ Same as the answer is in the corner of its words box while the card is empty (it was on the card’s bar, by Goes to), and the checklist’s line about an empty card has a ⧉ too. A tile with an answer made a 🤝 partner clue by hand starts with Card 1 a copy of it, as 🔀 Randomize’s do.',
    'A 🤝 partner clue’s rules: the game, Who describes and what it comes to in money are one line, always in view; the picker on the wheel, the typed guess, After a miss, Points and the part words are under ▸ More rules (⚙ More is gone). The Points choice Describe it’s reads As in Describe it.',
    '＋ Tiebreaker (optional) is ＋ Add tiebreaker (optional), and one click adds it (☑ Include a tiebreaker clue on its page takes it out).',
    'A board-game space’s 🏁 Make it the start, ⧉ Duplicate and 🗑 Delete space moved from the foot of its panel to right under its name, with ＋ Add a space after it; several selected, their buttons are at the top too. ＋ Add space is on the board’s tools row. An RPG screen’s 🗑 Delete is at the right end of its row.',
    'An RPG screen’s Ways out folds to one line (▸ Change… for its boxes, the diagonals only when the map allows them or one has a rule). ⋯ Advanced is ▸ Advanced, and an item’s More is ▸ More.',
    'The notices under the header end with a ✕ at the far right whose tooltip says what it does: a new version’s Not now, its steps’ Done, a file’s Keep it as it is or OK, the folders’ Got it. The desktop app’s note that it keeps its data in a folder on this PC is a line on the first screen, with ℹ See where.',
    '💾 Save reads 💾 Save • while the game has changes no file has yet; in a browser the header’s ✓ Autosaved reads ✓ Kept in this browser.',
    '📂 Open… (Ctrl+O) is one window: Recent games, then the desktop app’s Your saves (BrainrotSaves), which had a window of its own (BrainrotSaves…), and Browse for a game file… at the foot (it was Browse…). ↑ ↓ and Enter in the lists; Delete or a right-click on a recent game.',
    '🎨 Theme: ⬇ Export theme, 📋 Copy theme code, 📥 Import theme…, ⌨ Paste theme code… and 📂 Use a theme from another game… are under ▸ Share or bring in a theme (it was Share, always open). Glow size is beside Tile glow in Colors (it was in Tiles). A click on the preview finds its setting.',
    'New names: the tile menu’s ⭐ Make it a Daily Double, 🤝 Make it a partner clue and ⬚ Leave this tile empty → its Make it a… group · Deselect → Clear selection · 🏁 Make it Start → 🏁 Make it the start · − Remove from shop → 🗑 Remove from shop · My themes’ ✏️ Rename… and 🗑 Delete… → ✎ Rename and 🗑 Delete theme… · 🔊 Sounds’ ↺ and − → ↺ Built-in and ⌫ Clear file · a die’s Count and Sides d → How many and Sides · an RPG map tab’s and a look’s ◀ Move earlier / ▶ Move later → ◀ Move left / ▶ Move right · the slide editor’s 🔊 Audio → 🔊 Sound · a slide item’s Replace… → 🔁 Use another picture… (video…, sound…) · 🖼️ Media’s Replace… → Replace everywhere…, Check link → 🌐 Check it still loads, Check ↗ → Test link ↗ · ✎ Edit image’s ✋ Move → ✋ Select (M), Reset all → Reset, the Drawpad’s Clear → Reset · Empty tile (not playable) → ⬚ Empty tile (not played) · ＋ Card → ＋ 🤫 Card · a choice’s ✔ Right → Mark right (✔ Right once pressed).',
    '＋ Add round: 📥 Import rounds… and 📋 Paste round come right after the five kinds of round (they were at the foot, past the templates), and each template is one line, what it is in its tooltip.',
    'A clue’s Everyone must play (no Pass) is 🚫 No Pass (everyone must play); a tile ticked it wears 🚫 on the board, and its right-click menu has 🚫 No Pass after ✍ Everyone answers.',
    'A round’s 🗑 Delete is the last button of its page’s header, after ⋯ (it was before it), and 🕘 History’s 🗑 Clear history… sits apart at the end. With several spaces, screens or 🖼️ Media files selected: ⧉ Duplicate, 📋 Copy, Clear selection, then 🗑 Delete 3 spaces (🖼️ Media’s 🗑 Delete selected (3) is 🗑 Delete 3 files). A picture’s ✕ or − beside it reads ⌫ Clear (a tile’s, a category’s, the theme’s background and banner, an outcome’s).',
    'A window’s buttons: Cancel and the main one together at the right, anything else at the left. 📂 Open…’s Browse for a game file… is beside Cancel; Start new anyway (Open anyway), 📥 Import rounds’ Tick all, a shared theme’s 💾 Save to my themes and ▶ Watch it are at the left. Every import reads 📥: 📥 Import rounds…, 📥 Import theme…, 📥 Import CSV… (they were 📂).',
    'A round’s ⚖ This round’s rules says, closed, the rules the round plays by (its own, then the game’s), and ends with a ⚖ Game rules… link that opens the game’s rules in a window (a partner clue’s After a miss has it too). ⚖ Game rules comes in parts (Scoring, Turns, Final & specials, Countdown, Round intro, Host panel), and its Who picks next (it was a tick, Player who gets points picks next) offers a round’s four choices.',
    'The Final’s players at 0 or less moved from the tick beside its timer into its ⚖ This round’s rules: As ⚖ Game rules say, Can play or Sit it out.',
    '💠 Tokens & stats (it was 📊 Stats & items): a stat’s Who sees it and its On the score plates tick are one Shows select, and the plates’ settings are a Score plates block after the stats. Each player’s own starting values moved to ▶ Play › 👥 Players › ± Starting values (only 🔒 host-only stats’ stay here, in a fold of their own). New names: Currency → a shop’s Charges, a button’s 📊 Change a stat → 💠 Give or take tokens, an item’s Secret tick → its 🔒 Host only.',
    'Questions that give tokens: on a board round’s page each row value and each category has ＋ also gives under it (in a game with tokens), and a tile’s clue has 🎁 Gives… beside its Value.',
    '💠 Tokens & stats: counters and items are one Tokens list (＋ Add a token, with its presets), then Stats, Shops and the plates. What an item had is in a token’s ▸ More (Spending one does…, Kept when spent, Worn on, One of a kind), and a shop’s Charges picks Points or any token (the Spent in shops tick is gone). A button’s 🔢 Change a counter and 🎒 Give / take an item are one 💠 Give or take tokens, and a map object’s gold and item piles one 💠 Tokens pile.',
    '⇄ means only Swap now: a board-game link’s ⇄ Both ways is ↔ Both ways, an RPG screen’s ⇄ Make it the main look is ★ Make it the main look, and the map’s ⇄ Move <name> here is 📍 Move <name> here.',
    '▶ Play’s start scores say they’re for tonight: the column reads Start score (tonight), and ± Start scores’ and ± Start score…’s tooltips say they aren’t kept with the game (each player’s own starting tokens and stats are).',
    'A button’s Who: The picker (★) is Whoever’s up (★ picker, 🎲 turn): on a board the ★ picker, in a board game whose turn it is.',
    '⚖ This round’s rules › The plates show (a board, an RPG or board game round, a Final; ⚖ Rules mid-game too): As 💠 Tokens & stats says, Nothing but the score, or Only these, ticked one by one. Its Big number’s steps read “Big number in round …: Tickets” (they read Plates show Tickets).',
    '💠 Tokens & stats: a token’s or stat’s Shows is Everyone, 🔒 Only its holder or 🔒 Host only (Everyone, on the stats strip and Everyone, on the player sheet are one Everyone), and its On the plates tick says where, in every round: under the score on a board, on each player’s card in RPG and board game rounds. Text and tags have the tick too (for the cards).',
    'A wheel slice’s or die face’s ▸ More: what happens when it lands is one list, When it lands (it was Buttons when it lands), in the order the host gets it: buttons to press and score cards to confirm. Its ⏱️ Countdown box is a ⏱️ Start a countdown button in the list, and Affects score is a 💯 Change the score with Host confirms as a card ticked (＋ points at the list’s head adds a +500 one first; steal, swap, set, multiply and dice total are its kinds).',
    'One name for the players’ row in every round, Plates: 🎨 Theme › Score bar → Plates, its colour Score bar → Plates background, the Score plates looks → Plates (↺ Plain score plates → ↺ Plain plates), and 💠 Tokens & stats › Score plates → Plates (The score plates show → The plates show).',
    'One 🙈 Hidden in play for what viewers don’t see until you show it: a slide item’s Covered in play, an RPG object’s Secret tick and a board space’s Secret tick (Secret (viewers see “?” until you reveal it)) are each a 🙈 Hidden in play select. A space’s is Not hidden, Hidden as ? or Hidden, blurred, and several spaces’ ❓ Make them secret / 👁 Not secret → 🙈 Hide them in play / 👁 Not hidden.',
    'A button’s 👁 Reveal an object / 🙈 Hide an object → 👁 Show to viewers / 🙈 Hide from viewers, in every list: it aims at an object on its screen, a space on its board, or (a Show) the next hidden thing on stage.',
    'An ❓ Ask a question button’s Edit slides… is ✎ Question…: one window with a tile’s slide tabs (＋ Add slide for more, shown in order with N; ⧉ Duplicate, 📋 Copy and 📋 Paste slide, ◀ ▶ to reorder, their keys and the tabs’ right-click menu; its 🤫 cards’ too), Worth, Who answers (Everyone, or Whoever set it off), ✍ Everyone answers with its choices, ⏱️ Countdown (s) and 📝 Host notes. Its row has Who answers too.',
    '❔ Help’s and ⋯’s ⌨ Keyboard shortcuts → ⌨ Keys, as the keys window’s first part is called (? still opens it; 🎮 Keys during the game opens it on During the game).',
    'An RPG object’s 💬 Talk and 🛒 Shop are buttons in its Buttons list: reorder, copy or delete them like any other, and a character can have more than one shop. ＋ Add dialogue slide still adds its 💬 Talk. Changing an object’s kind keeps its buttons (all but Scenery, 🚩 Arrival point and ⛔ No-go area).',
    'A 🤫 Send a card button can hand out one of the 🤫 Cards: pick it in the row’s first select, Which card (Its own card is the old way).',
    'A 🚪 Doorway’s Leads to and Arrive at are a 🚪 Go to a screen button in its Buttons list: ＋ Add where it leads (beside Locked) makes the first, and every Go to a screen on a Doorway is a way through. Any Go to a screen button has Arrive at in its row.',
    'A board game’s 🌀 Off-board zones are in the ⬤ Spaces view (the third view’s button is gone): listed beside the board while nothing is selected, above the tips. A click on a zone’s name sets it up in the panel a space uses: its Name, ✎ Edit its screen…, Host notes and a Buttons list of its own. Alt+↑/↓, Ctrl+D and Shift+F10 work from its row; Esc in its panel goes back to the list.',
    'A tile’s No answer (just its slides) tick is a Type: 📽️ Just slides, last in its Type box and in its right-click menu’s Make it a…. A Daily Double, partner clue, wheel or dice tile ticked No answer before stays what it is, with no answer step: ＋ Give it an answer step, in its window, brings the Answer tab back.',
  ],
};

/** The renames, as "old → new" (the keys window's filter finds each by its old name). */
export const renames = (renamed: readonly [string, string][] = RENAMED): string[] => renamed.map(([now, was]) => `${was} → ${now}`);

const key = (part: MovedPart) => `jb.whatMovedSeen.${part}`;
function read(part: MovedPart): string | null {
  try {
    return localStorage.getItem(key(part));
  } catch {
    return null;
  }
}

/**
 * Nothing of this app was ever kept on this computer (no `jb.` setting at all): read once, before anything is written.
 * With no game kept either (App's start-up), it's a first run, and there is nothing that moved for this person.
 */
export function noSettings(given?: Pick<Storage, 'length' | 'key'> | null): boolean {
  try {
    // (Inside the try: where the browser refuses site data, even reading localStorage throws.)
    const storage = given !== undefined ? given : typeof localStorage === 'undefined' ? null : localStorage;
    if (!storage) return false;
    for (let i = 0; i < storage.length; i++) if (storage.key(i)?.startsWith('jb.')) return false;
    return true;
  } catch {
    return false;
  }
}
const firstVisit = noSettings();

/**
 * A part's list as a short stamp (an FNV-1a hash of its lines, and of the renames in the game part, which shows them):
 * a line added or reworded makes a new one, so ❔ Help's dot comes back. (Never "2.38.0", what was kept before.)
 */
export function movedStamp(lines: readonly string[], renamed: readonly [string, string][] = []): string {
  const text = [...lines, ...renamed.map(([now, was]) => `${was} → ${now}`)].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `m${(h >>> 0).toString(36)}`;
}
const STAMP: Record<MovedPart, string> = { game: movedStamp(WHAT_MOVED.game, RENAMED), editor: movedStamp(WHAT_MOVED.editor) };

/** The list each part was last shown on this computer (its stamp), null for never. */
const movedSeen = $state<Record<MovedPart, string | null>>({ game: read('game'), editor: read('editor') });

/** This part has lines not shown on this computer yet (❔ Help's dot, and the list open at first). */
export const movedNew = (
  part: MovedPart,
  seen: string | null = movedSeen[part],
  lines: readonly string[] = WHAT_MOVED[part],
  stamp = lines === WHAT_MOVED[part] ? STAMP[part] : movedStamp(lines, part === 'game' ? RENAMED : []),
): boolean => lines.length > 0 && seen !== stamp;

/** The part's list was shown (the keys window opened on it). */
export function markMovedSeen(part: MovedPart): void {
  if (movedSeen[part] === STAMP[part]) return;
  movedSeen[part] = STAMP[part];
  try {
    localStorage.setItem(key(part), STAMP[part]);
  } catch {
    // Storage is off (private mode): the dot shows again next time.
  }
}

/**
 * A first run (no settings when the page loaded, and `keptGame`: no game kept from before, nor recent games): what moved
 * is for hosts who knew the old places, so both parts count as seen (no ❔ Help dot, the list folded in the keys window).
 */
export function firstRunSeen(keptGame: boolean, first = firstVisit): void {
  if (!first || keptGame) return;
  markMovedSeen('game');
  markMovedSeen('editor');
}
