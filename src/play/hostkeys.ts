// The host's keys on the game screen, by where they apply (a key can mean another thing in another round, like N or
// D): the keys window's During the game part (spec §6.8; the editor's are in editor/editorkeys.ts).
import type { KeyGroup } from '../lib/keylist';
import type { Session } from '../lib/model';
import { CHECK, VERBS } from './host/verbs';
import { liveQuiet, type QuietKind } from './host/goon';

/** The pre-game screen's group: listed only there, first. */
export const BEFORE = 'Before the game';

/** The blue button's and the check's group (right after Everywhere). */
export const BLUE = 'The blue button and the check';

/** A kind of item the check was told not to ask about again this game ("Don't ask about … again this game"). */
export type Silenced = QuietKind;

/**
 * What the check doesn't ask about this game, for the keys window's list with Ask again: each kind once, in the words
 * of its tick ("landings", "rolling"), with Ask again's name for screen readers.
 */
export function silencedRows(kinds: readonly NonNullable<Session['goonQuiet']>[number][] | undefined): { kind: Silenced; words: string; again: string }[] {
  // (A board game's old 'landing' and 'roll' mean nothing now: not listed.)
  return [...new Set(kinds ?? [])].filter(liveQuiet).map((kind) => ({ kind, words: CHECK.quiet[kind], again: `Ask again: ${CHECK.quiet[kind]}` }));
}

/** The group the list starts with in each kind of round (a Jeopardy board's come right after Everywhere and Tools). */
export const KEYS_FIRST: Partial<Record<string, string>> = {
  rpg: 'RPG',
  boardgame: 'Board game',
  final: 'Final',
  tiebreaker: 'Tiebreaker clue',
  slides: 'Slides round',
};

/** The keys (a player-only file keeps no undo history before the game: `playerOnly` leaves its Ctrl+Z out). */
export const hostKeys = (playerOnly: boolean): KeyGroup[] => [
  {
    title: BEFORE,
    keys: [
      [
        'Ctrl+Enter',
        'Start the game (from anywhere on this screen). With a game in progress it would throw away, it asks first: Ctrl+Enter again a moment later answers Start new game',
      ],
      // (A player-only file keeps no undo history here.)
      ...(playerOnly ? [] : [['Ctrl+Z / Ctrl+Y', 'Undo / redo the changes made here (players, rules, buzzers, On stream)'] as [string, string]]),
      [
        'Enter in a player’s name',
        'Add the next player (as ＋ Add player does), typing in their name. (In the game’s 👥 Players it keeps the name and goes to Done)',
      ],
      ['F2 in a player’s row', 'Rename them: the keys go to their name, ready to type over (on their 📱 Phone buzzers row too)'],
      ['Shift+F10 in a player’s row', 'Their menu, as a right-click on the row: 🎨 Color…, 🖼️ Picture…, ± Start score…, ✎ Rename, ▲ ▼ Move, 🗑 Delete'],
      ['F2 on the game’s title', 'Rename the game, as ✎ Rename or a double-click on it does (its name shows on stream)'],
      ['A', 'Open the audience window, or bring it to the front (never closes it), as in the game'],
      ['Shift+A', 'Open ▭ Scores window (the plates only, for a lower third in OBS), as in the game'],
    ],
  },
  {
    title: 'Everywhere',
    keys: [
      ['1 – 9', 'Select / deselect player N (for scoring)'],
      ['0', 'Select everyone, or no one (buzzer mode, during a clue: reset the buzzers)'],
      [
        'Enter / Shift+Enter',
        'What the green and red buttons (✔ Right / ＋ Give, ✘ Wrong / − Take) say: on one player at the clue’s value ✔ Right / ✘ Wrong, where the other one switches a verdict; otherwise ＋ Give / − Take on top',
      ],
      [
        'P then 1 – 9',
        'Make player N who’s up: the current picker (on the board, the ★ chip’s menu on the status line ★s one too), or in a board game 🎲 their turn',
      ],
      [
        'Shift+P',
        '★ Next seat picks: the seat after the picker picks (the last one wraps round to the first), in every round but a board game (there it’s Next turn ▶). On the board it’s in the ★ chip’s menu (“★ Maya picks” on the status line, with ★ another player, ☆ Clear on the picker’s own line, 🏁 Roll-off: who picks and the round’s Who picks next; with nobody picking yet it’s ★ First seat picks) and on the picker’s right-click menu',
      ],
      [
        'Shift+Q',
        '🏅 Rank (on the tools row too): place the players best first (their numbers, again takes one out; = ties with the one before; Backspace takes the last off; anyone left out sat out), then Enter gives the placement points as one step. Esc: nothing given',
      ],
      [
        'Esc',
        'Close the log, a tool (with its score effect not given, it asks in the check, as N does; a board game’s own roll or movement wheel says so first, Esc again closes it), Who was who or a card; on a clue: back to the board, the tile used up (with no points or prize given and the answer not shown: put back, still to play); else clear the selection',
      ],
      [
        'Shift+B',
        '🏦 Bank: every token. Click who gets one (their names there: they start as who is selected), then click a token; with several picked each gets it, as one step. Drag a token onto a name or a score plate. A one of a kind someone else has asks before it moves (Shift+click: at once). In one window a 🔒 token is “🔒 Token 2”: 🫣 Peek shows them',
      ],
      [
        'K or B',
        '⬛ Be right back: viewers see only your “Be right back” card (its words are yours: 📺 On stream, the ⬛ Be right back card (K); right-click ⬛ › ✎ The card’s words…), and the countdown and the clue’s video wait (again: ▶ Back on)',
      ],
      ['T', 'Start / pause the countdown, anywhere (the seconds typed in the status line’s ⏱️ box, where a countdown fits)'],
      ['Shift+T', '10 more seconds on the countdown (none up: start one, as T)'],
      [
        'Ctrl+Z',
        'Undo the last change: a score, a move, a token or stat, a tile, the picker, the turn order, Players or the Final (on a clue, one from before it asks first: Ctrl+Z again)',
      ],
      ['Ctrl+Shift+Z / Ctrl+Y', 'Redo'],
      [
        'Right-click a player',
        'Their menu: on the stage (avatar, piece, strip, score plate) or in the host panel (their score chip, their button in any box). This moment’s verbs for them first (✔ Right / ✘ Wrong in a clue, ★ picked it on PARTNER UP! or a Daily Double…), then Select, ★ Make the picker (the picker’s: ★ Next seat picks, Shift+P), ✎ Set the score…; in a game with tokens or stats 📺 Show their sheet (Shift+I), each of their tokens’ − 1, ＋ 1 and ✎ Set… after its name, which opens its token menu in the same place (▶ Spend 1, ▶ Use for kept gear, Wear, Give to…, 👁), 🛒 Shop for them (a game with shops) and 👥 Their sheet (I); ⛔ Kick from phone and 🗑 Remove player… last. In one window a 🔒 token has no line of its own there: each reads “▶ Spend or use 🔒 Token 1” (the first three), whether they hold one or not and whatever it does (it never asks: Ctrl+Z takes it back). Shift+F10 on their button, or a long press, opens it too',
      ],
      [
        'Right-click the stage',
        'The moment’s menu: first the blue button’s step (N, asking first as N does), then the moment’s own actions with their keys, what its box adds, the way out, ⏱️ Start the countdown (T), ↶ Undo · ↷ Redo and ⬛ Be right back. A key shows on a line only while that key does it. Shift+F10 on the blue button (or a long press) opens it too',
      ],
      [
        '← → in a right-click menu with columns',
        'A menu too tall for its room is laid out in two or three columns (no scrolling): ↑ ↓ go through it in order, ← → to the line at the same height in the next column or the one before',
      ],
      [
        'L',
        'Log: one list, newest first (go back to any point), the scores and rolls; Only scores keeps the score changes. A row’s ⋯ (or its right-click): ↶ Undo to here, Give to Bob, Change to ✔ / ✘, ↩ Put back on the board, ✕ Don’t count for just that score or redo just that undone score (↩ Count again one turned off); ▸ 3 players opens a score for several players to turn one player’s part off',
      ],
      [
        '↓ / ↑ on Go to round',
        'Move the list to another round (or type its first letter): nothing happens yet. Enter asks to go there, Esc puts it back. Alt+↓ opens the list',
      ],
      ['A', 'Open / focus the audience window (never closes it)'],
      ['Shift+A', 'Open / focus ▭ Scores window: only the plates and the countdown, for a lower third in OBS'],
      ['H', '⛶ Stage only: your controls go away (again: they come back)'],
      ['F', 'Full-screen'],
      [
        '?',
        'This list (❔ Help at the bar’s end opens it too). Esc, ? or Enter closes it, and Enter closes 🔊 Sound and ⚖ Rules too (not from a box or a button in them)',
      ],
    ],
  },
  {
    title: BLUE,
    keys: [
      [
        'N',
        'The blue button (bottom right): Next or Reveal, the show’s next step (Show board ▶, Next slide ▶, 👁 Reveal answer, ▦ Done ▶ board, Show question ▶, Next turn ▶…). Leaving a round it says where it goes: Next: <round> ▶, or 🏆 Results ▶ after the last, and leaving a round takes a click: N says what to click (the Final takes N twice). It never spins, rolls, sends cards, opens the buzzers, gives points or judges: those are in their boxes. With something left it asks first (the check); N again goes on anyway, except into an answer (R does that)',
      ],
      ['Shift+N', 'One step back: the slide before, the turn before, the player before (never asks)'],
      [
        'Shift+click on the blue button',
        'Its step at once, without asking (what must be done first still asks: who picked a partner clue, the partner, the spotlit Final player’s verdict)',
      ],
      [
        'Click the stage',
        'The blue button’s step, asking first as N does (PARTNER UP!, a Daily Double’s splash, the spotlit Final player’s card too), or what the stage shows: a title card, a wheel spins, dice roll (a board game’s landed dice move the piece), a pop-up’s answer, a partner clue’s countdown with no card for a phone. Where it can’t, the status line says what to do: the Final’s wagers, a card to copy first, and the last slide or finishing the Final take a second click',
      ],
      [
        'Enter',
        'Next only on a round’s title card and categories, in a slides round but not on its last slide (with the keys on the blue button), on PARTNER UP! before the question, and in a Daily Double’s or the Final’s wager box. Elsewhere it does its box’s job: ✔ Right or ＋ Give, ✔ Got it, 📤 Send and start, ✔ Judge all, ▶ Move',
      ],
      [
        'Enter in the check',
        'The fix that shows ⏎, in the green button’s words (✔ Right Ann $200 ▶ board at the clue’s value, ＋ Give Ann $300 ▶ board with another amount; never “… anyway”, nor Not yet); with nothing left, the step, or with players selected where Enter awards, ✔ Right or ＋ Give as outside (2 then Enter gives Bob the points)',
      ],
      ['Shift+Enter in the check', 'The fix that shows ⇧⏎ (✘ Wrong or − Take, ✘ Missed, the Final’s ✘ Wrong)'],
      ['N in the check', '“… anyway”, except into an answer (R there); with nothing left, the step'],
      ['R in the check', 'Before an answer: 👁 Reveal anyway'],
      [
        'Esc in the check',
        'Not yet: back as it was (a second Esc right after does nothing, so a bounced Esc never closes the clue). In a check Esc opened (a wheel’s or dice’s score effect not given), Esc again is “… without it”',
      ],
      [
        'W, D, U, O, C, X, T in the check',
        'The fix that shows that key (W spins, U opens the buzzers, O rolls for a tie, C / X judge the Final’s spotlit player as ⏎ / ⇧⏎ do, T pauses the Final’s countdown…)',
      ],
      [
        '1 – 9, K, B, M, Space, ← / →, F in the check',
        'As outside (who’s picked, the cover, the media): the check stays open. A number a fix shows (a tie’s “Ann answers 1”, a steal’s) presses that fix',
      ],
      ['?, L, A, H, Ctrl+Z in the check', 'Not yet, then as outside'],
      ['A double press', 'Never skips the check: for a moment after it opens it takes no key or click (Esc aside), and what the press would do lights up'],
      [
        'Don’t ask about … again this game',
        `The check’s tick, for ${Object.values(CHECK.quiet).join(', ')}: that kind isn’t asked about again in this game. This window lists what’s ticked, with Ask again`,
      ],
    ],
  },
  {
    title: 'Tools and media',
    keys: [
      [
        'D',
        '🎲 Roll! (then ↻ Roll again): the dice on screen; with none up the first D puts the last dice up ready, and D again rolls them (board games: the round’s own dice, or the side dice while they’re up)',
      ],
      [
        'W',
        '🎡 Spin! (then ↻ Spin again): the wheel on screen, or open the first saved wheel (none saved: 🎡 Wheel makes a quick one; a board game whose move is a wheel: spins it)',
      ],
      [
        'N with a tool on screen',
        'Its blue button: on a wheel or dice tile, Show question ▶ (▦ Done ▶ board with no question; not spun yet, it asks first: W spins); a question pop-up, its next slide (Shift+N the one before), 👁 Reveal answer, then Next ▶; any other tool, the standings or a sheet, Next ▶ puts it away. A score effect not given asks first',
      ],
      [
        'O',
        '🏁 Roll-off: who’s up, the highest wins: 🏁 Roll-off: who picks on a board, 🏁 Roll-off: who goes first in a board game (their turn); on a tie for first at the end 🏁 Roll-off for the win; in a buzzer tie 🏁 Roll-off: who answers',
      ],
      ['S', '📊 Standings on screen, or off it again'],
      [
        'I',
        '👥 Players: each player’s score (✎ to set) and sheet (their tokens, a line each, and stats) under their name, at the selected player’s (the sheet in a game that has some, and RPG and board game rounds); there ✎ Edit players brings up renaming, recoloring, reordering and each player’s phone (always there in a game with no sheets). In one window its 🔒 ones are masked: hold a card’s 🫣 Peek to see them (viewers see them too while you hold it). A player’s menu: 👥 Their sheet, and their tokens a line each (▶ Spend on it, ＋ Give a token… at the end)',
      ],
      ['Shift+I', '📺 The selected player’s sheet on screen (again: the next selected, then off). A player’s menu: 📺 Show their sheet'],
      [
        '🛒 Shop… on the tools row',
        'A game with shops: a shop on the stage, in every round, for the selected player (else the RPG party’s first, whose turn it is in a board game, or the picker). A player’s menu: 🛒 Shop for them',
      ],
      [
        'Shift+click a prize’s Give',
        'A one-of-a-kind token someone else has moves to that player at once, without “Bob has Mario: move to Ann?” (a plain click asks). Its ✓, or Ctrl+Z, gives it back',
      ],
      [
        'Drag a token from a score plate',
        'Onto another player’s plate: one goes to them, as one step (Ctrl+Z gives it back; never past the giver’s min or the taker’s max). A plate’s “+N” opens the rest of their tokens: drag one from there, or click it for Give to…. In 👥 Players, drag it from one player’s card onto another’s; in an RPG round, onto the stage to drop it there',
      ],
      [
        'Right-click a token on a player’s plate or card',
        'A player’s token on their plate, or its line on their card (a click on the line too): its token menu (not the player’s), the same from their menu’s line and the Bank’s What Ann holds: − 1, ＋ 1, ✎ Set…, ▶ Spend 1, Wear / Take off, Give to…, ⬇ Drop here and 👁; ✎ Set… and how many are asked in the host panel',
      ],
      [
        'Right-click a game token’s plate or card',
        'A game’s or an opponent’s token on a plate of its own (a 🏦 Pot, the Boss’s HP), or its card of its own in an RPG or board game round: − 1, ＋ 1, ✎ Set… (its new value, asked in the host panel) and Hide from the plates (for this show)',
      ],
      [
        '🏦 on the tools row',
        'The 🏦 Bank (Shift+B): the game’s own tokens, plated or not (− 1, ＋ 1, their value, 👁 Show on the plates), and every token the players can hold; with one player picked, What Ann holds (her token list). 👥 Players has it too, folded at its top (drag a token onto a card there)',
      ],
      ['Space', 'Play / pause the slide’s video or audio'],
      ['← / →', 'Seek the media back / forward 5 s'],
      ['M', 'Mute / unmute the media'],
      ['Shift+M', 'Stop everything viewers hear (the slide’s media too, the intro or think music, a button’s sound, the RPG music)'],
      ['Y', 'Open YouTube / online media in its own window'],
    ],
  },
  {
    title: 'Pictures, videos and text on the stage',
    keys: [
      [
        'Right-click the stage or a tile',
        '🔤 Text here…, 🖼️ Picture here…, 🎞️ Video here…, 📋 Paste a picture; a picture, video or text box put there: its menu (cover, duplicate, delete…)',
      ],
      ['Ctrl+V', 'Put a copied picture or video file on the stage (one dropped on it goes on too), or a copy of an item copied with Ctrl+C'],
      ['Space', 'A video on the stage, picked: play or pause it (← → seek it, M mutes it). Nothing picked: the slide’s own video or sound first'],
      ['Q', '👁 Show next: the next hidden thing in 🙈 Hidden here, in its order (the cards 1, 2, 3…; on an RPG screen, its hidden objects)'],
      ['V', "👁 Show value: the open tile's hidden value, or on the board the tile the keys are on (again: 🙈 Hide value, until points are given)"],
      ['Tab to one', 'Picks it, as a click does (Tab on past it puts it down)'],
      ['Shift+F10 with one picked', 'Its menu (cover, duplicate, delete…)'],
      ['Esc with one picked', 'Put it down (a click beside it does too, and opens nothing)'],
      ['Delete / Backspace with one picked', 'Take it off the stage (Ctrl+Z brings it back)'],
      ['Enter with one picked', 'Edit it: a text box’s words, or the picture editor (with players picked, Enter still awards)'],
      ['Ctrl+D with one picked', 'Duplicate it'],
      ['Ctrl+C with one picked', 'Copy it: Ctrl+V puts a copy on any screen (the question’s, the answer’s, the board…)'],
      ['Arrows / Shift+arrows with one picked', 'Move it 10 / 50 px (with a video or sound on screen they seek it, as ever)'],
      ['Shift while dragging one', 'Move it in a straight line; turn it in 15° steps; a picture’s corner stretches it (a text box’s keeps its shape)'],
      ['Alt while dragging one', 'Move it freely: without Alt it snaps to the stage’s middle and edges and to the other items, with a guide line'],
    ],
  },
  {
    title: 'Jeopardy board',
    keys: [
      ['N', 'Round intro: the next step (the title card, then the tiles and categories)'],
      [
        'N during a clue',
        'The blue button (bottom right): the next slide, reveal the answer, then back to the board. With something left (no points given, the buzzers never opened, answers still coming, a card not sent) it asks first: N again goes on (into an answer, R does), Enter does the first fix, Esc is Not yet',
      ],
      ['Shift+N during a clue', 'A clue with several slides: the slide before'],
      [
        'R',
        'Reveal the answer (again: hide it); the countdown stops. On a wheel or dice tile while its wheel or dice is up, R asks in the check: spin, roll or close it first (R again: 👁 Reveal anyway)',
      ],
      ['← ↑ → ↓ on a tile', 'Move across the board (Enter or Space opens the tile); after a clue the keys go on from its tile'],
      ['1 – 9, then Enter on a tile', 'The keys go to the Amount box: type the points, then Enter gives them'],
      ['Shift+Esc', '↩ Put back (keep tile): back to the board, the tile stays playable (not once points were given)'],
      [
        'Enter in the Daily Double wager',
        'Show question ▶, as N (its player answers it). Who picked it or the wager still missing: the keys stay in the box, and the status line says what',
      ],
      ['Esc on a Daily Double splash', 'Back to the board: the tile stays playable (no wager was taken)'],
      ['Enter on a Daily Double’s question', 'Right for its player (Shift+Enter: wrong), even with nobody selected (their number pressed again lets them go)'],
      [
        'Enter on a ✍ multiple-choice clue',
        'With nobody selected, once the answers are locked: ✔ Judge all, by the choice marked right (one Ctrl+Z takes it back). With players selected, Enter awards them',
      ],
      [
        'W on a partner clue',
        '🎡 Spin for a partner (1–9: choose one yourself). With nobody marked as its picker yet, the status line asks who picked it: their number first',
      ],
      [
        '1 – 9 on PARTNER UP!',
        '★ Who picked it, while nobody is marked yet; then 🤝 Make … the partner, over the wheel (the picker’s own number: 🤝 … plays it alone (Solo), when they can be on the wheel; with sides, onto a side, moved on or left out). Not while the wheel turns',
      ],
      [
        'Enter on a partner clue',
        'Show the question, send the cards to their phones and start the countdown (📤 Send and start; copy them to anyone without a phone), then ✔ Got it (Shift+Enter: ✘ Missed)',
      ],
      ['Enter / Shift+Enter on a partner clue whose guessers buzz in', 'With one answering: they got it / they guessed wrong'],
      [
        'T while a partner clue’s cards are handed out',
        'Start the countdown: with no card waiting for a phone the clue goes live (the first Enter after it only says so); with cards to send, Enter still sends them',
      ],
      ['Esc on a partner clue before the question', 'Back to the board: the tile stays playable'],
      [
        '1–9, then Enter, on a partner clue each for themselves',
        'Who of the others got it: they alone get the others’ share, the rest of them 0 (Shift+Enter: ✘ Missed for everyone; Enter alone only asks who)',
      ],
      [
        '📺 Show their answers on a ✍ clue',
        'Once the answer is up: the typed answers on the stage, grouped (“Doge ×2”), or on multiple choices how many picked each, never who; 📺 With names adds who. Again takes them off',
      ],
      ['1–9, then Enter, in a partner clue’s steal', 'After ✘ Missed with steals on: who steals it, then right (Shift+Enter: wrong), as on any clue'],
      [
        'Right-click a tile',
        `${VERBS.tileOpen.label}, ${VERBS.tileSkip.label} without opening it, or ${VERBS.tileReopen.label} once it’s used; then the stage’s menu (↶ Undo, ⬛ Be right back)`,
      ],
    ],
  },
  {
    title: 'Slides round',
    keys: [
      ['N (or click the stage)', 'The next slide; on the last one N says to click Next: <round> ▶ (a click on the stage there takes a second click)'],
      ['Shift+N', 'The slide before'],
    ],
  },
  {
    title: 'Buzzer mode (phone buzzers, set on the pre-game screen)',
    keys: [
      [
        '1 – 9',
        'During a clue: player N answers, picked by hand (over a phone’s buzz). With someone answering it picks N as well (to judge both); press the one answering’s number to let them go',
      ],
      ['0', 'During a clue: reset the buzzers (↺): nobody is locked out any more, and they open for everyone (Ctrl+Z puts them back as they were, passes too)'],
      [
        'U',
        'Open the buzzers (🔔 in the buzzers’ row: when they open on your key, after reading the clue; after a right answer, for the rest). While someone answers, or once everyone has missed, U resets them too, as 0 does. On a 📽️ Just slides tile the buzzers stay off until U: 1–9 only picks a player till then, and 0 lets go. Not once the answer is up; on a partner clue only when its guessers buzz in, and for its steal',
      ],
      ['O in a buzzer tie', '🏁 Roll-off: who answers (in the buzzers’ row): the tied players roll, and the order they roll in is the order they answer in'],
      [
        'Shift+Enter on the one answering',
        'Wrong: they’re locked out of this clue and the next one who buzzed answers at once (⏭ Ann passes: the same, with no points taken); once nobody who buzzed is left, the buzzers open for the rest',
      ],
    ],
  },
  {
    title: 'Final',
    keys: [
      [
        'N',
        'The blue button: start the round, Show question (a wager still missing: the keys go to its box), the answer, then in the reveals their typed answer (or their wager) and the next player. The spotlit one not judged yet, it asks first: Enter or C (Shift+Enter or X) judges them, then N goes on. Everyone judged, or nobody playing it: N twice goes on (🏆 Results ▶, or Next: <round> ▶ when a round follows; a click goes at once)',
      ],
      ['Enter in a wager box', 'The next wager still to type in; with every wager in, show the question'],
      ['Shift+N', 'Reveals: back to the player before'],
      ['R', 'The question: reveal the answer (again: hide it); the countdown stops'],
      ['1 – 9', 'Reveals: spotlight player N (as numbered in the player list)'],
      [
        'Enter / Shift+Enter',
        'Reveals: the spotlit player is right / wrong, as C / X (just after their answer or wager went up, or the spotlight moved, it asks for a second press). Before the reveals it says what starts them',
      ],
      ['C / X', 'Reveals: the spotlit player is right / wrong, as Enter / Shift+Enter (or right-click their score plate)'],
      ['Alt+↑ / ↓ on a name', 'Reveals: move them up / down the order (or drag the row)'],
    ],
  },
  {
    title: 'Tiebreaker clue',
    keys: [
      ['N', 'The blue button: the next question slide, the answer, then back to the results (nobody its winner yet: it asks first, 🏆 who won)'],
      ['Shift+N', 'The question slide before'],
      ['R', 'Reveal the answer (again: hide it)'],
      ['1 – 9, then Enter', 'The winner, as their 🏆 in the Who won? row does (no points; ± Points… gives some too)'],
      ['1 – 9, then Shift+Enter', 'That tied player answered wrong: ✘ on their chip, no points (their chip’s ✘ and their menu too)'],
      [
        'U',
        'Phone buzzers: open the tied players’ buzzers only (as the game’s Buzzers open setting says: at once, or on U); once both have missed, U opens them again',
      ],
      ['0', 'Phone buzzers: reset the tied players’ buzzers (nobody tied locked out); the others never buzz on it'],
      ['O in a buzzer tie', '🏁 Roll-off: who answers, among the tied players who buzzed at the same moment'],
    ],
  },
  {
    title: 'RPG',
    keys: [
      [
        'N / Shift+N',
        'Title card: start the round. With the round’s rule Players take turns: Next turn ▶ (the next seat’s turn), Shift+N the turn before. N never leaves the round: its way on is a click',
      ],
      ['← ↑ → ↓', 'Move the party one screen that way (not while a video or sound is on screen: ← / → seek it then, so use the numpad or Alt+arrows)'],
      ['Numpad 1–9 (not 5)', 'With NumLock off: move the party one screen that way (numpad 5 regroups); with it on, its digits pick players'],
      ['Alt+Q W E A D Z X C / Alt+arrows', 'Move the party (laptop keys)'],
      ['J', 'The full map: jump the party (or some players) to any screen'],
      ['G', '🚩 Regroup everyone here'],
      ['V', 'Show / hide the map on screen'],
      [
        'Drag on an empty spot',
        'A box: the players, and the things they can pick up or use, inside it are selected. Drag any one of them to move them all (one undo step)',
      ],
      [
        'Shift / Ctrl / ⌘ + drag or click',
        'Add to what’s selected (on a touch screen a box adds too). A click on an empty spot clears it: ↩ Select them again brings it back for 5 s',
      ],
      [
        'Alt+drag',
        'A box even from a player or an object (doors, zones, shops, hazards, scenery and 🔒 locked things stay out of a box: Shift+click adds one). On some Linux desktops Alt+drag moves the window: use the stage menu’s ▭ Select in a box instead',
      ],
      ['Esc', 'Close the object’s card, then clear the selection, players and objects at once. While drawing a box: no box, the selection as it was'],
      ['1–9, 0 (an object’s card asking who)', 'That player (two who hold what a button needs: only they); 0 is Everyone here. Esc stops asking'],
      ['Shift+click a button that needs a token', 'Run it without the token (its card’s Run it anyway does the same when nobody here holds it)'],
      ['Delete / Backspace', 'Take the object whose card is open off the screen (Ctrl+Z brings it back)'],
      ['Shift+F10 on the stage', 'Tab to the stage first: the selected player’s menu, else the selected object’s, else the round’s'],
    ],
  },
  {
    title: 'Board game',
    keys: [
      [
        'D',
        'Roll the round’s dice (or spin its wheel; W too): the result fills in the steps. With side dice up (a space’s roll, 🎲 Dice), D rolls those: the move waits until they’re put away. On the turn of a player in a zone with a roll of its own, D is that roll, once a turn',
      ],
      [
        'Shift+D',
        'Move by: change what this round moves by (other dice, your own like 3d4, a wheel, one space a turn), from now to the end of the round. Tonight only; 💾 Keep for next time in ✎ Edit board keeps it',
      ],
      [
        'N / Shift+N',
        'Title card: start the round (N); then the blue button, whatever it says: 🎲 Roll ▶, ▶ Move Ann: 5, what the space owes (“▶ Coin: Coins +2 ▶ next turn” runs it, then the next turn), Next turn ▶ / the previous player’s turn. A key held down presses nothing, and one pressed again within a second of a step that changed the button says what it is now. Once the race is won, the first press only says to click the way out (ringed); again, it plays on',
      ],
      [
        'Enter',
        'As N: the blue button. With a player selected and an amount typed, it gives them the points; with a space’s question up, it judges whoever answered, as on a clue; in the Steps box, it moves that many (a wrong count, Ctrl+Z puts it back)',
      ],
      ['Skip (beside the blue button)', 'Skip Coin: the next turn, what the space owes not run (a toast says so); Skip the turn: the next turn without a move'],
      ['P then 1 – 9', '🎲 Make it their turn (as a click on their name in the turn order, or their menu’s line)'],
      ['Shift+P', 'Next turn ▶, as N, while the blue button is Next turn ▶; else it says where N goes'],
      ['O', '🏁 Roll-off: who goes first (also in the stage’s right-click menu): everyone rolls, the highest’s turn'],
      ['Alt+← / → on a name', 'Move them earlier / later in the turn order (✎ Change opens it; or drag the chip)'],
      [
        '← ↑ → ↓ at a fork',
        'Pick the way that lies that way (its button shows the arrow: ← Shop · → Again; its spaces glow on the stage, for viewers too). Two ways that way, or none: it says so',
      ],
      [
        '← ↑ → ↓ on the board',
        'Tab to the board, then go from space to space; Enter or Space opens its card, Shift+F10 its menu (a click on the board lets the space go: Enter moves the steps again)',
      ],
      ['E', '✎ Edit board: add, move, delete and connect spaces while you play (E or Esc again: back to playing)'],
      [
        'Shift+click a button that needs a token',
        'A space’s, a zone’s or the move’s button: run it without the token (“Nobody here holds 🎟 Ticket” says so). Not ▶ Run all, nor the blue button',
      ],
      ['Shift+click a space while editing', 'Select several, as in the editor: drag one to move them all, Delete deletes them'],
      ['Alt+drag a space while editing', 'Connect it to the space you let go on (or 🔗 Connect to…, then click it)'],
      ['Delete / F2 while editing', 'Delete the picked spaces or link / rename the picked space'],
    ],
  },
];
