# Consolidation: the build spec

Status: the items in it were approved by the owner on 2026-12-03 (the three reports and the owner's decisions); this
spec's own choices wait on the owner's answers in Part 6, and each is built as recommended unless the owner says
otherwise. Nothing in it is built yet. It gathers the eight concept merges and the round 1 and round 2 consolidation
items into one spec: ten area specs, a section of smaller approved items no area took, what the reports said not to
build (1.4), the places where areas meet, one build order and the questions still open. Line numbers are those of
`main` at c8b1f147 (Area K's were rechecked there where it says so). `docs/TOKENS-SPEC.md` is the model: every feature of every part is listed as kept, changed or new.

Which text wins:

1. The owner's decisions (Part 1, quoted from the owner's decision notes).
2. Part 4 (cross-area), which settles every place two areas touch the same thing, and Part 5 (the build order).
3. The area sections (Part 3).
4. The review reports they came from.

How to read it:

- Each area has a letter (A–K). Its steps are numbered with that letter: A6 is the Players area's step 6. Inside an
  area, "step 6" means that area's step 6 and "§5.1" means that area's section 5.1 (A.5.1).
- Each area's own build steps keep their commit titles and changelog lines. Part 5 puts every step into one order.
  Where Part 4 moved a step to another area or dropped it, the step says so in brackets.
- "One window" means the host panel is on stream (no 📺 Audience window). "Two windows" means it isn't.
- Each area spec's "What the owner chose" section is folded into Part 1, its conflicts into Part 4, and its open
  questions into Part 4.20 (settled) or Part 6 (still open). A reference inside an area to one of those sections (for
  example "§10 Q1") is answered there. An area's "§N" that names no heading of that area points the same way, except
  "each step's line (§N)", which means that area's Build steps section. An area's "QN" maps as follows where Part 4.20
  doesn't list it: A Q1 → Part 6 Q5, A Q5 → Q9; C Q3 → Q13, C Q6 → Q5; D Q1 → Q4, D Q5 → Q16; F Q1 → Q1, F Q2 → Q2; G Q1 →
  Q3, G Q3 → Q11; I Q6 → Q8; H Q5 → Q12; J 2 → Q14.

---

## Part 1. What the owner asked for, and every decision

### 1.1 The owner's words

- On the kind of review: "Consolidation review" means **concept-level merges of separate systems that operate the
  same way** (like counters and items becoming tokens, the stats window folding into 👥 Players), not renames, key
  tweaks, guards or bugs. The round 1 and round 2 decisions "were fine, just not what I was looking for": **still build
  them** (after the bug fixes), alongside the concept merges.
- The concept merges: the owner "chose to build ALL eight":
  1. phones into 👥 Players rows (📱 chip = the room + "needs attention");
  2. wheel/dice "When it lands" action list (Score with "Host confirms as a card");
  3. one "hidden until you show it" for RPG secret objects, slide covers and secret board spaces;
  4. one Question type for board clues, "Ask a question" pop-ups and the tiebreaker (the Final shares editor parts);
  5. one "Your result" on phones;
  6. plates and the RPG/board strip share one "On the bar" meaning (a per-round setting);
  7. partner-clue cards in the one "cards out" store;
  8. one "who's up" layer over the picker and the board-game turn.
- Not chosen (not asked): NPC stats as tokens, tile trigger lists, the card window as a player screen.
- Why: "fewer parallel windows/settings for one concept"; merge into existing homes rather than adding tabs.
- Order: "fix 4 bugs first … then build round 1 + round 2", with the concept merges.

Standing rules that bind every step:

- One window means the host panel is on stream: it never shows a secret (card words, file names, typed answers, picks,
  wagers, secret names, 🔒 tokens, a question's answer).
- The stage keeps its size. Boxes go over the tools row or beside the stage, never shrinking it.
- Merge into existing homes: no new windows, no tabs.
- Commits go straight to `main`, and every push is a release. The owner works only in `main`.
- Old saves must migrate.
- Phones on an older page must keep working for a release.

### 1.2 Already done in main (not specified again)

- 🚪 Exit on the results screen keeps the results (round 2 #1).
- The 📱 pop-up masks a hidden join code in one window ("••••", round 2 #2's first step).
- A ✍ clue's 📝 notes wait for the answer in one window (round 2 #4).
- Holder-only (🔒) tokens stay off the phone's face line and aren't counted there (round 2 #7; 7a60fd40).

### 1.3 Every decision, and where it's built

**Concept merges** (all eight chosen):

| # | Merge | Area | Steps |
|---|---|---|---|
| 1 | Phones into 👥 Players rows; the 📱 chip and card are the room with a needs-attention line | A | A6–A13 |
| 2 | A slice's or face's score card, countdown and buttons become one "When it lands" list; Score gains kinds and "Host confirms as a card" | B | B1–B3 |
| 3 | Hidden until you show it: one record, one Show / Hide, one hidden check | C | C5–C13 |
| 4 | One Question: tile, tiebreaker, "Ask a question" pop-up; the Final shares editor parts | D | D1–D11, D13 (the Question's 🤫 cards; Part 6 Q16) |
| 5 | One "Your result" on phones | E | E7–E11 (E12 later) |
| 6 | One bar: the plates and the RPG/board stats strip, a per-round setting | F | F4–F8 |
| 7 | Partner-clue cards in the one cards-out store | G | G2–G4 |
| 8 | One "who's up" over the picker and the board-game turn | H | H2–H4 |

**Round 1 decisions** (all six taken as recommended):

| # | Decision (owner's words) | Built in |
|---|---|---|
| 1 | "📜 Log one list + 'Only scores' tick" | I1, I12 |
| 2 | "Award/Enter button says its job and Enter matches" | I5, I6 |
| 3 | "Final Enter/Shift+Enter judge the spotlit player (C/X kept)" | I4 |
| 4 | "the game chip [🏦] lists every game token always" | F1 |
| 5 | "RPG/board stats strip counts as the plates" | F4–F7 |
| 6 | "P/Shift+P hint now and move the turn later" | H1, released on its own first; then H4 in a later release (concept merge 8's "one set of verbs" is that "later": Part 4.14, Part 5 phase 5) |

**Round 1 items** (accepted with the report):

| Item | Built in |
|---|---|
| #1 one token menu everywhere | I9–I11 |
| #2 📜 Log one list | I1, I12 |
| #3 the score in a 👥 Players row | A9 |
| #4 ＋ Award / Enter say their job | I5, I6 |
| #5 whose go: picker and turn | H1–H4 |
| #6 🤫 Cards: one button | G1 |
| #7 one "how you did" on phones | E7–E11 |
| #8 👥 Players rows get their menu mid-game; ✎ Rename… in every player menu | A8 |
| #9 a slides round can give points | K1 |
| #10 "when the buzzers open" in ⚖ Rules | J5 |
| Smaller: 🛒 Shop… and "Spin a ready-made wheel…" as ▾ menus | B7 |
| Smaller: W in a board game spins the movement wheel | B5 |
| Smaller: the 🏦 chip's list doesn't change with the stage | F1 |
| Smaller: a tile's or space's right-click leads with its own lines | K2 |
| Smaller: key tags say what the key does at that moment | K3 |
| Bug: "U⇄do" overlap in 📜 Log › Scores at 1280×720 | I1 |
| Split kept: one wording for "Ignore the limit" and the max in DD and Final wagers | K26 |

**Round 1 renames** (accepted):

| Rename | Built in |
|---|---|
| ⬛ Cover / ▶ Uncover → ⬛ Be right back / ▶ Back on | C1 (tooltip quotes the card's words), J8 (right-click › ✎ The card's words…, the field's name) |
| ↶ Reopen (two jobs) → ↶ Reopen <tile> (as it was) and ↩ Put back on the board | I2 |
| Scores tab ↶ Undo / ↷ Restore → ✕ Don't count / ↩ Count again | I1 |
| Roll-off: 🏁 on every roll-off, saying what it decides | H5 |
| 👁 for panel-only unmasks → 🫣 Peek (round 2 decision 3 replaced round 1's "🔓 Show here") | C3, C4 |
| ± Adjust score / ± Other points… / ± Also give points… → ± Points… | J3 |
| Window titles ❔ Help (⌨ Keys first), 🔊 Sound, ⚖ Rules ("This round" / "Every round") | J4 |
| Pass: "★ Next seat picks (Bob)"; "⏭ Ann passes" for Skip | H5, K24 |
| Moving a player: 📍 Send … to… / 📍 Move … here; 👥 Join <party>; the party's own sign | K22 |
| "sheet" everywhere: 👥 Their sheet (I), 📺 Show their sheet (Shift+I) | J10 (host), E4 (phone "Your sheet") |
| ⇄ only for ⇄ Swap; "Give to Bob", "Change to ✔ / ✘" | J12 (outside the Log), I12 (the Log) |
| Phone "Your tokens" → "Your sheet", its line names what's inside | E4 |
| Phone "2nd" → "2nd in line" / "🥈 2nd place" / "2nd of 6" | E1, E10 |
| Phone "seat" → "Tap your name", "Pick your name" | E3 |
| Plates / Standings (theme field too); ▭ Scores window left to the owner | F3, F8; Part 6 Q2 |
| The host-away line the same on both phone screens | E3 |

**Round 2 decisions** (all thirteen taken as recommended, two of them changed by the owner):

| # | Decision (owner's words) | Built in |
|---|---|---|
| 1 | "'🏆 Results ▶' as the one results name" | J1 |
| 2 | "leaving a round is click-only everywhere (N hints), the Final keeps N twice" | J2 |
| 3 | "panel-only secrets sign is '🫣 Peek', held to see (replaces round 1's 🔓 Show here)" | C3, C4 |
| 4 | "H's button '⛶ Stage only'" | C2 |
| 5 | "tiebreaker with phones: U arms ONLY the tied players' phones (owner chose this over a hint — reverses the out-loud design)" | D9 (Part 6 Q4) |
| 6 | "U also resets after everyone missed, 0 unchanged" | I3; the tiebreaker follows it (D9) |
| 7 | "D rolls the side dice when they're up" | B5 |
| 8 | "📺 On stream settings at the foot of ⚖ Rules mid-game" | J6, J7 |
| 9 | "⛔ Kick all asks, single Kick instant" | A2, A7 |
| 10 | "who-joins: clearer wording for the two switches" | A3 |
| 11 | "no countdown box on slides" | a guard test in D11; K1 adds no box |
| 12 | "headline round: leader glow + small '$' tag" | F2 |
| 13 | "start scores tonight-only, 'Start score (tonight)'" | A4 |

**Round 2 items** (accepted with the report):

| Item | Built in |
|---|---|
| #1 Exit keeps the results | done |
| #2 the join code during the game: one home in the 📱 pop-up; N57's headings | done (mask, without the item's hold-to-peek); A5, A12; the hold-to-peek: A14, only on the owner's yes (Part 6 Q5) |
| #3 leaving a round: one guard, one name | J1, J2 |
| #4 notes wait while players type | done (✍ clue); D5, D7, D10 (every Question); C4 (Peek) |
| #5 Esc and R ask in the check | I7, I8 |
| #6 a new private card gets the soft cue | E2 |
| #7 holder-only rows marked on the phone | done |
| #8 the Starting soon card in one place | A13 |
| #9 the tiebreaker's U | replaced by decision 5 (D9) |
| #10 a dropped wager or answer is resent | E6 |
| #11 player fixes made during the show are kept | K25 |
| #12 a question pop-up is a clue (band, ✔/✘) | D3, D4 |
| #13 one auto-start rule for the countdown | D11 (cases and the tick's words) |
| #14 "↶ Take them back" is an offer | K4 (drop the duplicate toast; the rest waits for N10's Undo note) |
| #15 one 🫣 Peek | C3, C4 |
| N10 one way to offer Undo (the small half) | K7 |
| N11 hints with the controls hidden | K16 |
| N14 ✎ Set the score asks in the strip | A9 |
| N16 ⛔ Kick | A2 |
| N17 the keys go to Cancel on a question with no text box | K8 |
| N19 the locked-seats job on the 📱 chip | K15 |
| N26 one word for showing a hidden thing; 🙈 in the RPG editor; Hide on spaces; Q in RPG rounds | C6–C8 |
| N28 phone settings mid-show (new players, colours) | A10 (new players), K11 (colours) |
| N30 📺 On stream mid-game; ⬛'s tooltip and ✎ The card's words… | J6, J7, C1, J8 |
| N32 chroma-key warning mid-game | K9 |
| N33 🔔 Test the buzzers between clues | K17 |
| N34 start scores | A4 |
| N35 pre-game ⚖ Rules names rounds with their own rules | K5 |
| N36 0 versus U | I3 |
| N37 the first D puts the dice up | B4 |
| N38 D with side dice up in a board game | B5 |
| N39 ✎ Edit this space on a board space's menu | K19 |
| N40 the number pad and NumLock | K6 |
| N41 Redo in the stage menu | K20 |
| N43 the Delete key tag on a placed picture | K3 |
| N44 help text that disagrees with the keys, and a unit test | K3 |
| N46 ⬛ Be right back reaches phones in the card's words | K10 |
| N47 "Waiting on…" for answers on the phone | K18 |
| N48 the standing on the phone's name line | K12 |
| N53 the Pot and a boss's HP on the strip | F4 |
| N54 the headline round's glow | F2 |
| N56 the countdown past 60 s shows m:ss | K13 |
| N57 join headings | A5 |
| N60 "🚪 Leave shop" → "✕ Close shop" | K14 |
| N61 who joins | A3 |
| N49–N52 "Join another game" one label | K27 |

**Round 2 renames** (accepted):

| Rename | Built in |
|---|---|
| Show their answer ▶ / Show their wager ▶ / 📺 Show their answers | J13a |
| The Final's "wager in" ✔ → a dot in the player's colour (stage), 📨 (panel), 📨 Sent (phones) | K21 |
| 🙈 Hide (H) → ⛶ Stage only | C2 |
| DD "Your wager (only the host sees it)" → "(shown on stream if the host shows it)" / "(shown on stream with the question)" | E5 |
| 💾 Keep for next time; the wheel's 💾 Keep as a new wheel… / 💾 Keep, replacing "…"… | J13c |
| ◀ Back 3 → ⤺ Move back 3 | J13d |
| 🔔 Ann is answering → 🎤 Ann is answering | J13e |
| The turn banner's sign follows the mover | H6 |
| PARTNER UP! labels from one helper | K23 |
| ⭐ Ann found it → ★ Ann picked it | J13f |
| Join headings | A5 |
| 🤝 Declare co-winners → 🏆 Declare co-winners; Regroup gets the party's sign | J13b, K22 |

### 1.4 What the reports said not to build, and the small remnants

So nothing approved looks dropped, this is every report line that is *not* a build step, and what happens to it.

**Kept apart, nothing to build** (the reports' "splits that are right" and "looked at and kept apart", accepted with
them): the score is not a token; 🎭 Deal… stays its own button; ▶ Spend versus 🛒 Shop; 🎁 rewards ride on ✔;
✔/✘ versus ＋ Give / − Take (I5 only makes the difference visible); DD and Final wagers stay two flows (K26 only
shares a wording); the Final's reveal rows stay apart from the score chips; a board game's turn order stays apart from
the seat order (H4's P then a number picks by **seat** number, never by turn position, so shuffling turns never
renumbers keys or plates); one selection where a number means "this player"; 👥 Players versus 📺 the sheet (I /
Shift+I); the 📺 Audience window, ▭ Scores window, 🪟 card window and 🖨 answer key stay apart; ⬛ Be right back versus
🙈 Hide, and the 🎲 turn roll versus the 🎲 Dice tool; the stage's CORRECT / WRONG card, one lit plate, question pop-ups
versus placed pictures; Pass versus BUZZ!, the wager box versus the answer box, private cards versus the sheet, the
"🎟 +1" said once; R / Reveal and Next slide / Shift+N as one control; the Final's one-by-one reveals versus a ✍ wall;
✔ Got it / ✘ Missed versus ✔ Right / ✘ Wrong; the feedback channels (join chime, strip versus check, red rows, the
loud cue); visibility levels versus covers and secrets (reveals are tonight's unless 💾 Keep writes one: C §3.3);
Teams stays a pre-game choice; Delete before versus Remove during the game; N stays "next" and timing guards stay
"press it again" (only "you'd lose something" moves to the check, I7 and I8); Q / Shift+Q and Alt+arrows; the phone's
lost-connection, host-away and cover screens; the countdown on phones only with a box; cards in BUZZ!'s place between
clues; 🎭 Who was who as an undoable step; the A–F strip and the answer wall; a plate click means "their moment", a
chip click means points. The concept review's "kept apart": Score as a Points token, RPG classes and space kinds as
one "thing with buttons", the player chips and For: chips, the live-editing layers, wager / answer / Pass as one Ask,
S / end ranking / phone places as one Standings (one calculation already; F3 only renames).

**Not worth it, not built** (the reports' own list): roll-off inside 🎲 Dice; one "↶ Reopen ▾"; 🔇 Stop sounds into the
fixed bar; ⇄ Convert or a token picker on the Amount row; "Ask again" into ⚖ Rules; quick ✔/✘, round intro and Big
number out of ⚖ Rules; C / X as the verdict keys everywhere; 🎭 Deal into 🤫 Cards; one 📺 On screen for both world
rounds, one For: for every card, one "Viewers see:" for spaces, one menu for both kinds of picture; S and Shift+I as one
overlay; dropping 🏁 Roll for it from the status line; one name form for solo and team joins; a late-join rule for 🔒
tokens (the 🔒 Lock seats hint stands); 🔒 starting values on the pre-game page; 📵 in the card pickers; the picture
menus' shared lines (only N43's Delete tag, K3). Round 1's "move each seat's phone controls into 👥 Players" and round
2's "one effect list for a wheel slice" (N3) were later reversed by concept merges 1 and 2 (A, B), which the owner chose.
Pops and ticks on the strip and one standings component were "only if plates/strip goes yes": 5(a) went yes, and F
keeps them for later (4.20 F Q7).

**Small remnants the reports offered as "at most" or "optional"**, not scheduled; a builder may fold one into the step
named, with its own changelog line, or leave it:
- the partner clue's chip ✔ ("Ann only" judging) gets a clearer tooltip, not removed (round 1 §4) → with K23;
- BUZZ! between clues: only its screen-reader wording (round 1 §4) → with E3;
- the phone's late-join wording, one form (round 1 §4) → with E3;
- "Open the buzzers", 📍 lists, "Skip intro", ⤢ / 📺 icons: label fixes only, if any (round 1 §4);
- the 🔒 starting-values note gets a player-only-file branch (round 2 §4) → with A4;
- 📺 on the stage-menu line that changes the stream, V (round 2 renames, 🤝 row) → with K20;
- a Shift+Q hint on Q's line (round 2 §3) → K3 (already listed there as optional).

---

## Part 2. The areas at a glance

| Area | What merges or changes | Saved model and migration | Phones and the buzzer server | Cost | Steps | Phases |
|---|---|---|---|---|---|---|
| **A. Players and phones** | The phone list's rows fold into 👥 Players; the 📱 chip and card become the room with a needs-attention line; score chip and row menu mid-game; join code mid-game; Starting soon card; who-joins and start-score words | None (start scores were never saved). `Live.coverCode` widens (not saved) | A1 keeps empty sheets (redeploy) | Medium | A1–A14 | 0, 4, 10 |
| **B. Wheels and dice** | Slice/face: one "When it lands" list (score cards, countdowns, buttons); D puts the dice up; D and W in board games; ▾ menus | `Outcome` loses `timerSeconds`/`scoreAction`; Score action gains `card`/`effect`. Migration by shape (`migrateGame`, `migrateOverlay`) | None | Medium | B1–B9 | 5, 13 |
| **C. Hidden until you show it** | One record of what's shown, one 👁 Show / 🙈 Hide, one hidden check for slide items, RPG objects and board spaces; 🫣 Peek; ⬛ Be right back; ⛶ Stage only | Game: optional looks only (`cover` on screen elements, `BoardSpace.hiddenLook`, action targets). Session: `reveals` replaces three stores (`migrateSession`, Undo steps converted) | None | Medium | C1–C13 | 1, 14 |
| **D. One Question** | Tile, tiebreaker and "Ask a question" share question parts and one editor; the pop-up is judged like a clue and can be typed on phones; the tiebreaker buzzes on the tied phones | `QuestionParts` (no field renamed); repair by shape. Session: `asked`, `tbAt`, `askRewards` | Existing fields; `notIn` rides the E8 flag | Large | D0–D13 | 0, 15 |
| **E. Your result** | One result per seat, drawn in one place with one nudge; phone wording (2nd in line, names, Your sheet, the DD box, resend, card cue) | None | `results`, `closed`, `final.of` (and D's `notIn`) under one room flag `'results'`; the page's `page` goes page → room; `wager.shows` needs no flag (an older room drops it); older pages keep the old fields (Part 4.4) | Medium | E1–E12 | 7, 8, 16 |
| **F. The plates** | One plates model drawn as thin plates or roomy cards; a per-round "The plates show"; the 🏦 chip lists every game token; "$" tag; Standings and Plates words | `audience 'hud'` retired; `RoundRules.plates`; `Game.platesVersion`; migration writes per-round lists only where a game would change | None (result extras follow the round's plates) | Medium–large | F1–F9 | 6, 12 |
| **G. 🤫 Cards** | One 🤫 Cards button with Out now; partner sends move into `Session.cards` | `SentCard.partner`, `OpenClue.cards`; `PartnerState.sent` migrated | None (byte-identical wire) | Medium | G1–G5 | 11 |
| **H. Who's up** | One read and one set of verbs over the picker and the board-game turn; P and Shift+P move the turn; roll-off and pass names; the banner's sign | None (`'picker'` keeps its stored value) | None | Small | H1–H7 | 5 |
| **I. Judging and the Log** | ✔ Right / ＋ Give say their job; the Final's Enter; U after everyone missed; Esc and R in the check; one 📜 Log; one token menu | None | None | Medium | I1–I12 | 2, 9 |
| **J. Going on and settings** | One name and one guard for leaving a round; ⚖ Rules with buzzers and 📺 On stream; window titles; ± Points…; sheet; ⇄; other renames | None | None ("Your sheet" moved to E4) | Medium (many small) | J1–J15 | 3, 4, 16 |
| **K. Smaller approved items** | Round 1 #9, round 2 #11, #14 and the N-items no area took | None, except K25 (what 💾 the roster writes) | K10, K12, K18, K21b, K27 touch phones | Small each | K1–K27 | 2–10 |

---

## Part 3. The areas

Each area below is its spec, tightened: its "What the owner chose" section is in Part 1, its conflicts are settled in
Part 4 and its open questions in Part 4.20 or Part 6. Every feature-kept list, model change, migration, test and docs
list is kept. Headings carry the area's letter (B.3 is the wheels area's section 3), and build steps carry their ID
(**B6**). A note in brackets in front of a step says where Part 4 moved it, or that it is dropped or waits on the
owner.

## Area A. Players and phones

Concept merge #1: the phone lists fold into 👥 Players rows, and the 📱 chip and ▶ Play card become the room
with a needs-attention line. It also builds round 1 #3 (the score in the row) and #8 (the row menu mid-game, ✎ Rename…),
and round 2's join code in the 📱 pop-up (#2, with N57's headings), the Starting soon card (#8), ⛔ Kick all (N16,
decision 9), who joins (N61, decision 10), start scores "(tonight)" (N34, decision 13) and ✎ Set the score in the strip
(N14). Its own departures from the reports are in Part 4.19.

### A.2 The concept and its words

**👥 Players is the one roster**, before and during the game. A row is a player (a team, with Teams on): name, colour,
picture, their phone, and, during the game, their score and tokens. Everything you do to *one player's* phone is on
their row and in their row's menu.

**The room** is everything about the buzzer room as a whole. There are two views of it: ▶ Play's **📱 Phone buzzers**
card before the game, and the **📱 chip**'s pop-up during it. The room holds the code, link and QR, who's asking to
join, the needs-attention list, the join code on stream, who may join (new players, 🔒 Lock seats), the buzzer options
and closing the room. It lists no players.

Exact on-screen labels (new or changed ones in **bold**; everything else is kept word for word):

| Where | Label |
|---|---|
| Row's phone word (kept) | `📱 in` · `📱 waiting` · `📵 lost 0:12` · `⛔ kicked 1:40` · `🔒 locked out` · `📱 out of reach` (`phonewords.ts:82-102`) |
| Row buttons (moved from the 📱 list) | `📱 Free seat` (aria "Free seat: Ann’s (moved phone)") · `↩ Let back` · `⛔ Kick` (aria "Kick Ann: take their seat back from their phone") |
| Team row (moved) | `⛔ Kick all` (aria "Take everyone off Red"), now **asks**: "**Take everyone off Red? The 3 phones on it can’t join it again for 2 minutes.**" [**Keep them**] [**⛔ Kick all**] |
| Team member sub-row (moved) | name · `📱 in` / `📵 lost` · `Move to…` (aria "Move Zed to another team") · `⛔` (aria "Take Zed off Red") |
| Row menu, mid-game (new there) | `🎨 Color…` · `🖼️ Picture…` · `✎ Rename` F2 · `▲ Move up` · `▼ Move down` · `📱 Free seat (new phone)` · `↩ Let back` · `⛔ Kick from phone (2 min)…` · **`🗑 Remove player…`** (team: **`🗑 Remove team…`**) |
| Row menu, pre-game | as today plus the three phone lines; `🗑 Delete player` stays |
| Player menu (everywhere else) | **`✎ Rename…`** (new, under `✎ Set the score…`); the line into their row in every game: `👥 Their tokens & stats` (I) with tokens or stats, else **`👥 Their row in Players`** (I) |
| Score chip in a 👥 row (new, mid-game) | `$400` (the points symbol) **`✎`**; aria "**Ann’s score: $400. ✎ Set**"; asks "**Ann’s score:** [400] **✎ Set** / Cancel" |
| Room: needs attention (new) | heading-less line in the rows' words: "**Bob 📵 lost 0:40 · Cy ⛔ kicked 1:10**", then "**📱 waiting: Dee, Eve**"; or "**Everyone’s in**" (the report's words) |
| Room: join ask (kept + new, the report's words) | `📱 Dee wants to join` [**`✔ Add as a new player`**] [**`Give them Ann’s seat (lost)`**] [`✕ No`]; one "Give them …" button per seat whose phone is 📵 lost. The Start bar's one-line ask keeps `✔ Add` / `✕ No`. |
| Room: join code (new, in the 📱 pop-up) | "**Join code on stream: ☐ in a corner**" · **`📺 Show the join code`** (today's `📺 Show the new code` keeps its name after a new room) |
| Stage headings (N57) | **`📱 Join on your phone`** while new players can join; `📱 Players’ buzzers` when not; `📱 New buzzer code` stays for a room made again |
| Who joins (decision 10; the wording is this spec's proposal, see §10) | **"New players can ask to join from their phone (you ✔ Add them)"** (saved with the game) · **"🔒 Lock seats (tonight): no new phones, no switching seats; players already in can come back"** |
| Starting soon | **`📺 Show the Starting soon card`** (was `📺 Show the join screen`), in 📺 On stream |
| Start scores (decision 13) | column heading **`Start score (tonight)`**; `± Start scores`, `± Start score…` and `± Starting values` keep their names, with new tooltips (§5.9) |

The words "phone list" and "phones list" leave the docs and tooltips. Say "their row in 👥 Players" or "the 📱 chip"
instead. The region names stay "Phone buzzers" for the card and the pop-up. About 30 e2e files find the card by
`getByRole('region', { name: 'Phone buzzers' })`.

### A.3 Model, protocol and migration

**Saved files: no change and no migration.** Nothing stored changes shape:
- A phone's state lives in the room and the `remote` store (`remote.svelte.ts`), never in the game.
- 🔒 Lock seats is already session state (`session.remote.locked`, `phones.svelte.ts:759-763`).
- Start scores are already tonight-only: `session.players[].startScore` is never written to the game. See
  `keepRoster`, `pregame.svelte.ts:584-591` ("Start scores are only for this game"), and `followPlayers`,
  `:896-903`, which carries them only across an Undo. Decision 13 is a wording change.
- The join code tick is the existing `game.settings.stream.hideJoinCode`.
- Players' own starting values for tokens stay saved with the game (`setStartStat`, `:597-600`). Only the points are
  tonight's.

**Live (not saved).** `persist.ts:28-29` saves only `cover`:
- `Live.coverCode?: boolean` (`live.ts:237`) becomes `coverCode?: 'new' | 'join'`. `'new'` is today's 📺 Show the new
  code. `'join'` is 📺 Show the join code.
- The audience window is the same build, so no old reader exists.
- Read `true` as `'new'` for a single release, in `AudienceView` and the Play effect, in case a hot reload carries one.

**Protocol (app ↔ room): the empty-sheet fix**, `buzzproto.ts`, `phonesheet.ts`, `buzz.ts`, `room.ts`:
- `cleanSheets(v, seatIds)` (`buzzproto.ts:569-597`) keeps every seat it was given an array for, **even an empty one**:
  `out[id] = rows` whatever the length.
  - Remove `if (rows.length)` and the `delete out[id]` in the byte trim. A seat trimmed to nothing keeps `[]`.
  - It returns `undefined` only when `v` isn't an object or no given seat is in `seatIds`.
  - The byte share is unchanged (by `given.size`).
- "Does this game have sheets at all" moves from "does any seat hold a row" to the game's catalogue. Add
  `sheetsOn(game, session)` in `phonesheet.ts`. It is true when `liveGame(game, session)` has:
  - any player field (token or stat) a seat may see (`statWhere` ∈ everyone/sheet/holder, or shown mid-show);
  - or any number field of the game or an opponent that everyone sees;
  - or `session.madeUp` is non-empty.

  It never asks who holds what or whose phone is connected. `sheetsFor` returns `null` when `!sheetsOn(...)`, else
  `cleanSheets(all, ids) ?? {}`.
  - **This changes a documented rule.** `docs/TOKENS-SPEC.md` §8 (`:252-257`, `:263-264`, `:270-272`) says sheets are
    left out "when no seat has a row", and `hosting.md:515-516` says "A game with nothing to list looks as before".
    Now a game whose tokens nobody holds yet (a shop's 🧪 Potion, a 🍄 one-of-a-kind) shows **Your tokens** ("Nothing
    yet") on every seated phone from the start. A game of points alone still sends nothing. Update both docs and say
    it in step 1's changelog line.
- `sheetsNow` (`phones.svelte.ts:245`) keeps its gate on `phoneSeats.length` and `roomHasSheets()`.
- `hostState` (`buzz.ts:1169-1174`) and the room's `cleanState` (`room.ts:2276-2277`) pass an all-empty object through:
  write `if (sheets) extra.sheets = sheets` exactly as now (`{}` and `{a: []}` are truthy).
- `phoneView` (`buzzproto.ts:880`) already gives every seated phone `s.sheets[seat.id] ?? []`, so nothing changes there.
- No new feature flag:
  - An **older room** drops empty sheets (today's behaviour), so the leak stays until a self-hosted server is
    redeployed. Say so in the changelog line.
  - **Older phone pages** (before 7a60fd40) hide the row for an empty sheet. Newer ones show "Nothing yet".
- The leak this closes: say only Ann holds a 🧪 Potion. Bob's phone shows Your tokens ("Nothing yet"). Today, when Ann's
  phone drops, `phoneSeats` loses her, no seat has a row, `sheets` goes `null`, and Bob's Your tokens vanishes. That
  tells the room Ann was the only holder. The same happens when the only holder spends their last one.

**Code-only types** (no saved shape):
- `PlayerList` gains `phoneActs` and `team` props, and `rowMenu` works in the game (§5.1).
- `RosterActs` gains `phone?` and `removeLabel` (§5.4).
- `phonewords.ts` gains `roomAttention(...)` (§5.6) and `roomClosed(...)`. The latter is the `closed` test moved out of
  `phones.svelte.ts:823-827`, so the stage badge and 📺 Show the join code share it.

### A.4 Who sees what

| Surface | What changes | One window (panel on stream) |
|---|---|---|
| Host panel: 👥 Players (I), pre-game list | Phone word, 📱 Free seat / ↩ Let back / ⛔ Kick, team member sub-rows, the row menu mid-game, the score chip mid-game | Names, colours, phone words, members' names and scores are public: the 📱 list shows them on stream today. No new secret is drawn. 🔒 starting values stay masked (`StartsSecretNote`). Join asks show the typed name, as today. |
| Host panel: the 📱 chip's pop-up | No roster. Needs-attention line, join-code tick, 📺 Show the join code, "Give them Ann’s seat (lost)", who-joins ticks | The code stays "••••" when hidden from the stream (`PhoneChip.svelte:132-138`). Round 2 #2 also approved a hold-to-peek there, which the bug fix left out (`SPEC.md:822`: "no peek"); A14 adds it only on the owner's yes (Part 6 Q5). The tick and the buttons show no secret. |
| ▶ Play (pre-game page; on stream in one window) | The 📱 card drops its player rows and keeps the room. 📺 Show the Starting soon card moves into 📺 On stream. | Nothing new is secret. |
| Stage | Join headings (§5.8). The cover with the join code for 📺 Show the join code. The Starting soon card's heading follows open or closed. | The stage keeps its size: the join code goes on the ⬛ cover card, and the corner badge keeps its measured box (`joinspot.ts` BADGE_FULL). |
| Audience window (two windows) | The same stage changes. The pop-up is off stream, so the code is never masked. | n/a |
| Phones | Only the sheet fix: Your tokens stays on every seated phone while the game has sheets. | n/a |
| Older phones (page before 7a60fd40) | They hide the button when their own sheet is empty, as now. Nothing breaks. | n/a |
| Older rooms | They drop empty sheets (the leak stays until redeployed). Without `'free'`: no 📱 Free seat, ↩ Let back or "Give them Ann’s seat (lost)", as `roomCanFree()` gates today. | n/a |

### A.5 Every feature of every part, and how it's kept

#### A.5.1 `PlayerList.svelte`: the row gets the phone (pre-game and in the game)

Today it gets `phone` only before the game (`Play.svelte:6506`; `pregame.svelte.ts:141-153` `rowPhone`). In the game
it gets neither `phone` nor `rowMenu` (`Play.svelte:7275-7302`), and with Teams only names (`members`, `PlayerList.svelte:421-424`).

- **Phone word.** Kept where the name's chip was (`:389-395`), with `data-phone-word`, now in the game too. Mid-game,
  `rowPhone` is computed in Play from the same `phoneWord(...)`, with a 1 s tick while 👥 Players is open (as
  `PhoneList.svelte:76-81`).
- **New prop `phoneActs?: (id) => { on, away, canFree, letBack, down }`**, plus `onfree`, `onletback`, `onkick`. Draws,
  right after the phone word, apart from the ▲▼🗑 group:
  - `📱 Free seat`: only while a phone holds the seat and `roomCanFree()`. Ghost while connected, solid while 📵 lost.
    Tooltip kept (`PhoneList.svelte:205`).
  - `↩ Let back`: only in the 2 minutes after a kick (`KICK_BLOCK_MS`), in Kick's place. Tooltip kept (`:193`).
  - `⛔ Kick`: red, **instant** (decision 9). Tooltip kept (`:214-216`) plus "**Ann stays in the game: 🗑 Remove takes
    them out.**" That sets it apart from 🗑 Remove.
  - Every one is greyed with "The buzzer room isn’t reachable right now" while `down` (`:92-95, 100`).
  - Phone verbs are not undo steps. The dialog's ⓘ text (§5.2) says "↩ Let back undoes a ⛔ Kick for 2 minutes;
    Ctrl+Z doesn't".
- **Teams: new prop `team?: (id) => TeamPhone[]`** (`{ member, name, connected }`, connected first, as `membersOf`,
  `PhoneList.svelte:88`). It replaces "On it: …" with the sub-rows of `PhoneList.svelte:142-177`, under the team's
  row, lined up with its name:
  - each sub-row: name, `📱 in` / `📵 lost` (tooltip "Their phone dropped out: it comes back by itself"),
    `📱 out of reach` while down, `Move to…` (a select, only with more than one team), and `⛔` take off (tooltip kept);
  - the team's own row: "`N on it`" / "`nobody yet`" / "`🔒 locked out`" (title `LOCKED_OUT`), "`📵 lost 0:40`"
    (`data-phone-offline`), and `⛔ Kick all`, which **now asks** inline under the row (§2 words; Esc and the focus on
    Keep them);
  - "Nobody on it yet" stays when the room is up and empty; with no room up, no sub-rows.
- **On a narrow host.** The phone group gets the container collapses of `PhoneList.svelte:340-361`:
  - below 380 px: Free seat loses "(new phone)" and a long name gives way;
  - below 320 px: 📱 and ⛔ show icons only, with their words in aria-label and tooltip.

  The 👥 row already wraps (`flex-wrap`). A pre-game row holds far more than a 📱 row did (grip, number, colour,
  picture, name, start score, ▲▼🗑), so "each row stays on one line" can't hold there. **What is promised at 390 and
  412 px wide:**
  - the phone group (word, 📱, ↩ or ⛔) stays together on one line and never splits, like ▲▼🗑;
  - nothing scrolls sideways;
  - every button is at least 32 px to tap (`touch.mjs:501`);
  - at 412 px the buttons keep their words, and at 390 px (list under 320 px) icons only.

  The row itself may wrap its phone group under the name. This is a deviation from the concept report's keep; see §10.
  The headings row (`.cols`, `:308-320`) gets an empty phone slot, so "Start score (tonight)" still lines up.
- **Row menu in the game** (`rowMenu`, `:231-250`): on in the game too. A mid-game row opens `rosterMenu` (§5.4). The
  row stays `data-place`, without `data-player-id`, so the host's `playerMenuAt` doesn't grab it first.
  - **Guard:** `below` renders inside the row (`:425`), and `menu()` (`:232-235`) checks only `rowMenu` and
    `isTextField`. A token chip's right-click (`PlayerCard.svelte:337`, `tokenMenu`) and the new score chip would bubble
    up to the row, and the row would open `rosterMenu` over the chip's own menu. So `menu()` returns when
    `e.defaultPrevented`, or when the target is inside `.below` / `.starts` / a team sub-row. Check it in `counters.mjs`:
    a right-click on a 🎟 chip in 👥 Players gives the token menu.
- **Kept, unchanged:**
  - the ⋮⋮ drag and Alt+↑/↓ ("reordering changes the number keys");
  - F2 renames; Enter in a name (adds a player before the game, goes to Done in it);
  - the 🖼️ picker and its ⌫;
  - the same-name warning; "Raise Most players"; the pre-game Delete note with ↶ Undo;
  - "the game needs at least one" (mid-game); `onremove` asking mid-game;
  - `below` and `starts`;
  - the ± Start scores fold (`RememberedFold('jb.startScoresOpen')`), opening by itself for a non-zero score or own start.

#### A.5.2 The 👥 Players dialog in the game (`Play.svelte:7231-7330`)

- **Passes now:** `phone`, `phoneActs`, `team`, `rowMenu`, and the score chip in `below`.
- **The ⓘ / about text** (`:7234-7237`) becomes:
  - with tokens or stats: "Add, remove, rename, recolor and reorder ${them}; their score and tokens are under each row
    (✎ to set). 📱 Free seat and ⛔ Kick act on their phone (↩ Let back undoes a kick for 2 minutes; Ctrl+Z doesn't)."
  - without: the same, minus "and tokens".
- **Score chip (round 1 #3, new).** In `below`, first, for every game, not only `cardsOn`. Today PlayerCard draws only
  `if (cardsOn)`. So the `below` div becomes a wrapping flex row: score chip, then `PlayerCard`.
  - The chip: `formatPoints(score(...), sym)` and a ✎ button.
  - ✎ asks **inside the row** with `InlineAsk`, as a token's Set… does in PlayerCard (`PlayerCard.svelte:257, 446-497`).
    The panel's strip lies under this dialog in one window. The box is prefilled with the current score (scores are
    public).
  - It parses with the host panel's rule (`typedPoints`; "“x” isn’t a number: type one, like 1500";
    `HostPanel.svelte:1102-1112`). Move `commitScore`'s body into a shared helper used by both.
  - **The step:**
    - `setScore` (`session.ts:150-156`) pushes a "Manual edit" score event. But 👥 Players keeps a roster step open
      (`midgame.svelte.ts:144-162`), and `startStep` folds every new score event into the open step
      (`toolset.ts:1246-1249`). That would file the set under "Changed the players" (`rosterChange`, `session.ts:561`).
    - So the chip's ✎ Set runs `commitRoster({ reopen: false })`, which ends the roster step and opens none, then
      `setScore`, then `beginRoster()`. Add the `reopen` option to `commitRoster` (`midgame.svelte.ts:150`).
    - The set is then its own ↶ Undo, the same one as a set on the host-panel chip.
- **Remove** keeps its inline question and wording, with the team-members note (`:7303-7316`). So do "Removed this
  game:" with ↩ Restore, and the last-one guard.
- **I** opens it in every round (`openCards`, `Play.svelte:514-517`). `playerCards.flash = who` now works without
  `cardsOn`, so the row it opens at is lit in a plain game too.

#### A.5.3 `playermenu.ts`: the player menu (everywhere but a 👥 row)

- **New `✎ Rename…`**, under `✎ Set the score…` (`:148`), in every game. It runs `openPlayers()`, flashes their row and
  selects their name box (`PlayerList.rename(id)`, `:253-256`). Round 1 #8's "line into their row with ✎ Rename…".
- **The line into their row, in every game.** Today it is offered only with tokens or stats or in a world round
  (`:97-115`). It keeps the `THEIR_TOKENS` label "👥 Their tokens & stats" (I) when there are tokens or stats; the
  renames area makes that "👥 Their sheet" (§10). In a game without any, it reads "👥 Their row in Players" (I).
- **N14:** `✎ Set the score…` asks in the panel's strip in every round, like a token's ✎ Set.
  - Today it opens the chip's own box where there are chips, and the strip only where there are none
    (`HostPanel.svelte:1698-1709, 1754-1792`).
  - The chip's click-to-edit box stays: it is the direct route.
  - The strip question: "Ann’s score:" [400] ✎ Set, as today's `InlineAsk`. One question at a time with `statAsk` and
    `spendAsk`, as `kickAsk` does (`Play.svelte:4405-4439`).
- **Phone lines.** `📱 Free seat (new phone)`, `↩ Let back`, and `⛔ Kick from phone (2 min)…`, which **asks** in the
  strip (`kickQuestion`, `Play.svelte:4422-4439`). Each keeps its grey states and hints (`:116-131, 150-170`).
  - **Teams:** `seatPhone` returns null with Teams (`Play.svelte:4365`). Add one line for a team, `⛔ Kick all (2
    min)…`, asking in the strip with §2's words. People's lines stay on the sub-rows.
- **Kept, unchanged:** the heading; the moment's verbs first; Select (1–9); ★ / ☆ the picker and ⏭ Pass; `📺 Show their
  sheet` (Shift+I); token lines; Spend asks; the shop; RPG and board lines; `🗑 Remove player…` asking (`removeItem`,
  `:180-193`); the separators' order. Update the header comment (`:5-8`).

#### A.5.4 `rosterMenu` (`playermenu.ts:476-488`): the 👥 row's menu, before and during the game

- `RosterActs` gains:
  - `phone?: { free, letIn, kick, kickAll?, state: SeatPhone-like }`, drawn after the moves as the player menu does:
    📱 Free seat (new phone) · ↩ Let back · ⛔ Kick from phone (2 min)… (asks) or, for a team, ⛔ Kick all (2 min)…
    (asks);
  - **Where those two ask:** inline under the row, the same `InlineAsk` as the team row's ⛔ Kick all (§5.1), before
    the game and during it. They never ask in the panel's strip: before the game there is no strip, and in one window
    the 👥 dialog covers it. Words: "Kick Ann from their phone? That phone (and any on the same Wi-Fi) can’t take Ann’s
    seat for 2 minutes." [Keep them] [⛔ Kick], today's `kickQuestion` text (`Play.svelte:4430-4436`). Esc and the
    focus go on Keep them. The row's own ⛔ button stays instant;
  - `removeLabel: 'delete' | 'remove'`.
- **Pre-game** keeps `🗑 Delete player` (instant, with the note's Undo).
- **In the game** it is `🗑 Remove player…` / `🗑 Remove team…`, which asks via `midgame.removing`. Its hint is the player
  menu's (`removeItem`).
- `startScore` is passed only before the game (round 1 #8: "without ± Start score").
- The order stays the editors' one (`menuOf`): verbs, rename, moves, phone, delete. Update the test (§7).

#### A.5.5 `PhoneList.svelte`: split up, then gone

Today it is the roster drawn a second time, in both the card (`PhoneRoom.svelte:242`) and the pop-up
(`PhoneChip.svelte:167`). Each part goes to its home:

| Today (`PhoneList.svelte`) | Goes to |
|---|---|
| Join asks first, `data-join-asks`, `role=status`, `tabindex=-1` (`:105-112`) | The room (card and pop-up), unchanged. The Start bar's `Show ↓` (`pregame.svelte.ts:155-159`) still finds it. |
| A player's row: dot, name, phone word, Let back, Free seat, Kick (`:179-220`) | The 👥 row (§5.1) |
| A team's row: "N on it" / "nobody yet" / "🔒 locked out", 📵 lost, ⛔ Kick all (`:116-141`) | The 👥 Teams row (§5.1). Kick all now asks. |
| Member rows: Move to…, ⛔ (`:142-177`) | 👥 Teams sub-rows (§5.1) |
| Right-click / Shift+F10 / F2 on a 📱 row (`:62-73`) | Gone with the rows: the needs-attention names open the 👥 row, where all three work |
| "N more phones are on the join screen, not a player yet" (`:224-228`) | The room, unchanged |
| ⚠ Room full, both wordings (`:229-238`) | The room. Teams' "(✕ takes a person off)" becomes "(⛔ on a person's row in 👥 Teams takes them off)". |
| `remote.error` line (`:239-241`) | The room |
| 🔒 Lock seats box and `LockHint` (`:242-250`) | The room, with the who-joins wording (§5.7) |
| 1 s tick, `roomFull`, `down` greying | Where each part lands |

When step 10 lands, the file goes (or shrinks to `RoomAsks.svelte`: the asks, the picking note, room full, the error).

#### A.5.6 The room: the 📱 Phone buzzers card (`PhoneRoom.svelte`) and the 📱 chip (`PhoneChip.svelte`)

**Needs attention (new; one helper, one small component `RoomAttention.svelte`, in both views):**
- `roomAttention(players, phones, { online, now, kicked, awaySince, locked, notBack, teams })` in `phonewords.ts`
  returns, in seat order:
  - the seats with a problem, using **`phoneWord`'s own words** (one vocabulary with the rows): `📵 lost 0:40`,
    `⛔ kicked 1:10`, `🔒 locked out`, and "not back" for a room made again;
  - then the seats with no phone yet, in the row's own word, as one line "**📱 waiting: Dee, Eve**" (shortened with "+2
    more", `waitingFor`'s rule). The concept report wrote "Cy not in"; this uses `phoneWord`'s "📱 waiting" so the
    room and the rows never say one state two ways;
  - with Teams: teams with nobody on them ("nobody yet"), and members 📵 lost ("Zed (Red) 📵 lost 0:12").
- Nothing at all: "**Everyone’s in**" (the report's words), green, as the Start bar's line goes green (`allIn`).
- Room out of reach: "📱 out of reach", nothing listed. The list is stale (`PhoneList.svelte:92-95`).
- Each name is a button (`data-attention={id}`). In the game it closes the pop-up and opens 👥 Players at that row
  (`openCards(id)`, flashed). Before the game it scrolls to and flashes the 👥 row (`pregame.flashTo`), with the keys on
  its name. It keeps `data-player-id`, so a right-click gives the host's player menu.
- One window: names and phone states are public. This line shows less than the list it replaces.

**The 📱 card before the game** keeps, in order (`PhoneRoom.svelte:133-300`):
- the player-only and no-server texts and ⚙ Set up phone buzzers…;
- ☐ Phone buzzers on with its ask before closing;
- ☐ Teams with its ask when phones are seated (`:265-300`), and the server-can't-teams warning (`:238-240`);
- the `uses` line; the offline note; ▶ Start the room and its focus rules (`:87-102`);
- QR, code, link, 📋 Copy link; "N of M players joined" / "N people on M of K teams";
- the teams note; then the join asks; **then the needs-attention line (in place of the player rows)**;
- 🔔 Test the buzzers; ▸ Buzzer options with its problem auto-open;
- the foot: 🔒 Lock seats with the hint, and ⏹ Close the room….

**The 📱 chip's pop-up in the game** keeps:
- the chip's label states, from `📱 Phones off` to `· 2 not back` (`PhoneChip.svelte:84-96`), with `warn` / `ask`
  classes and tooltips;
- its anchoring inside `.panel` in one window (`:123`), Esc closing it with the keys back on the chip (`:61-66, 97`);
- 📋 Copy link; the reconnecting and error notes with Start a new room;
- the not-back block (`data-not-back`, "Every phone is back in the new room.");
- the compact "Open the buzzers" select (`BuzzerOptions compact`, `:169`) until round 1 #10 moves it to ⚖ Rules (§10).

What changes in the pop-up, top to bottom:
1. The top line: the code (or "••••") · 📋 Copy link · **📺 Show the join code** / 📺 Show the new code (§5.8) · ✕.
2. **"Join code on stream: ☐ in a corner"**. It writes `stream.hideJoinCode` through the one setter (§5.8).
3. Join asks with **✔ Add as a new player** and **Give them Ann’s seat (lost)** (below).
4. The needs-attention line (replaces `<PhoneList>`).
5. The picking note, room full, the error.
6. Who joins: "New players can ask to join from their phone (you ✔ Add them)" (N28's half, §10) and 🔒 Lock seats
   (tonight) with `LockHint`.
7. Open the buzzers.

**Add as a new player / Give them Ann’s seat (lost) (the concept report's words, on a join ask in the room):**
- `JoinAsk.svelte` in the room (not `line`) reads `✔ Add as a new player` (was `✔ Add`; its tooltip already said "Add
  them as a new player"), and gets one **`Give them Ann’s seat (lost)`** button for each seat whose phone is 📵 lost.
  - Only with `roomCanFree()`.
  - The Start bar's one-line ask (`line`) keeps `✔ Add` / `✕ No`, so it keeps its one height (`remotebuzz.mjs:328`).
  - With more than two lost seats, the third on go under one `▾` beside the second button. That is rare.
  - Seats with no phone yet are not offered (Q5).
  - e2e that click `getByRole('button', { name: '✔ Add' })` in the card still match as a prefix. Make them `exact` where
    the bar's and the card's both show.
- Pressing one runs `givePhoneSeat(conn, seatId)` in `phones.svelte.ts`:
  - when a phone holds the seat, `kickSeat(seatId, true)` first, then `acceptPhone(conn, seatId)`;
  - toast "Dee’s phone has Ann’s seat now";
  - the same "↻ Send again …" toast as Free seat when cards are out to Ann (`kickPhone`'s free branch, `:600-612`);
    extract it as `cardsOutTo(seatId)`.
- Why it works:
  - `room.accept` seats a phone only when no token holds the seat (`room.ts` accept: `if (this.s.tokens[seatId])
    deny('taken')`);
  - a free kick clears the token (`kick`, `block=false` → `freeSeat`);
  - `accept → seat()` checks no block or lock;
  - both messages go in order on one socket.
- A full game turns asks away (`allowNew` false, `buzz.ts:1178-1181`), so this only comes up below Most players.
- It is not an undo step, as with every phone verb.

**Kept in `phones.svelte.ts` as is:**
- `addPhonePlayer` (a logged step mid-game; "Ann 2" for a taken name);
- `kickPhone`'s five toasts (`:591-616`);
- `kickTeamMember` and `moveTeamMember` with their toasts (`:619-628`);
- `lockSeats` and its toast (`:759-763`) with "(tonight)" wording (§5.7);
- `closePhoneRoom`; the join-ask toast "📱 Dee wants to join: click the 📱 chip" (`:815-816`);
- `live.room` and its `closed` (`:819-832`, moved into `roomClosed`).

#### A.5.7 Who joins: the two switches (decision 10, words only)

| Switch | Today | New wording | Tooltip (new) |
|---|---|---|---|
| Saved, ▸ Buzzer options (`BuzzerOptions.svelte:81-89`) | "Let new players join from their phone (you add them)" | "New players can ask to join from their phone (you ✔ Add them)" | "Saved with the game. Someone with the link who isn’t on the list types a name and asks; you ✔ Add or ✕ No. 🔒 Lock seats stops the asks for tonight without changing this." |
| Tonight, card foot and pop-up (`PhoneRoom.svelte:249-252`, `PhoneList.svelte:243-246`) | "🔒 Lock seats: no new phones (players already in can come back)" | "🔒 Lock seats (tonight): no new phones, no switching seats; players already in can come back" (teams: "people already on a team") | "For tonight’s room only, not saved. While on, nobody new can ask to join, whatever ▸ Buzzer options says." |

- The fold's gist: `buzzerGist` (`phonewords.ts:108-115`) "new players: yes/no" becomes "**new players can ask: yes/no**".
- The `lockSeats` toast becomes "🔒 Seats locked for tonight: only players already in can come back".
- No behaviour changes. One merged three-way control was option (b), not chosen.

#### A.5.8 The join code during the game (round 2 #2), and the stage's headings (N57)

- **One setter.**
  - Pull `setStream` out of `pregame.svelte.ts:663-667` into a small module both pre-game and mid-game import. It
    applies to the game and to the editor's copy as one editor step (`step(label, …, { during: 'play' })`, as
    `setBuzzSetting` does mid-game, `phones.svelte.ts:148-153`).
  - The pop-up's "Join code on stream: ☐ in a corner" and the pre-game tick (`Play.svelte:6756-6770`) both call it, with
    the same 🕘 label "Join code in a corner of the stream on/off".
  - When the 📺 On stream area adds its mid-game home at the foot of ⚖ Rules, that home shows the tick too. Same
    setter, same step: there is no second state.
- **📺 Show the join code.** Offered in the pop-up's top line whenever `!roomClosed(...)`, the same test as the badge
  (seats not locked, and a seat free or new players may ask). It runs `showJoinCode(true)`:
  - ⬛ Cover goes up and `Live.coverCode = 'join'`. The cover card shows the QR, the code and the link under "📱 Join on
    your phone" (`AudienceView.svelte:1441-1451`), even with the code hidden from the stream: the host asked.
  - `aria-pressed` while up. A second press, `Esc` (`Play.svelte:6054`) or `K` takes it down. A cover the host put up
    first stays, and only the code comes off (`coverForCode`, `:2150-2165`).
  - **The effect at `Play.svelte:2169-2186`** deletes `coverCode` when `backState === 'none'`. It must do that, and the
    "every phone is back" lift, only for `'new'`. Otherwise a join-code cover comes straight down.
  - When the room closes or locks while it's up, the code comes off (the cover stays) with a toast "Joining closed:
    the code is off the cover".
  - While phones are not back after a new room, the same button reads `📺 Show the new code` and sets `'new'`, as today
    (`PhoneChip.svelte:150-166`). It is one button with two names, never both.
- **Headings, one per state** (N57; decided words, not shortened):
  - corner badge: `📱 Buzz in` → `📱 Join on your phone` (`AudienceView.svelte:1413`);
  - cover line: `📱 Buzz from your phone` → `📱 Join on your phone` (`:1454`);
  - Starting soon card: `📱 Buzz from your phone` → `📱 Join on your phone` when open, **`📱 Players’ buzzers`** when
    `live.room.closed` (`:823`; today it has no closed check);
  - `📱 New buzzer code` stays for a room made again.
  - **Measure the fit.** `joinspot.ts` BADGE_FULL is 440×140, sized for "📱 Buzz in" (`:19-20`), and the bar badge is
    measured in `remotebuzz.mjs:738-753`. "📱 Players’ buzzers" already fits on the bar. If "📱 Join on your phone"
    doesn't fit the corner box, widen BADGE_FULL (that only moves which corner is free; the stage keeps its size) and
    re-run `joinspot.test.ts` and `stream.mjs`. Never coin a third heading.
- **🫣 Peek on "••••"** (A14): round 2 #2, as approved, gives the masked code "a hold-to-peek". The bug fix in main
  shipped the mask without it (`docs/SPEC.md:822`: "no peek: it would be on stream"). A14 adds C3's `Peek` in `hold`
  mode after the "••••" in the 📱 pop-up's top line, one window only, lighting ⚠ Viewers see this while held, as every
  Peek does; `SPEC.md:822` is reworded in the same commit. It waits for C3 (phase 1) and lands in phase 10. This
  departs from the approved item by default: the done fix isn't reopened unless the owner says yes (Part 6 Q5).

#### A.5.9 Start scores "(tonight)" (decision 13)

- The column heading (`PlayerList.svelte:317`): `Start score` → `Start score (tonight)`.
- `± Start scores` tooltip (`:441-445`): "Points a player has before the first clue (0 unless you set one), **for tonight
  only: not kept with the game**".
- `± Starting values` tooltip: "**Start scores are for tonight only; each player's own starting tokens and stats are kept
  with the game**".
- The menu's `± Start score…` gets the hint "For tonight only". Its label stays, so `lists.mjs:480`, `remotebuzz.mjs:350`
  and `playermenu.test.ts:522` don't change.
- The pre-game hint (`Play.svelte:6472-6481`): "Who's playing (kept with the game for next time). **Start scores are
  for tonight.** Names and colors can still change during the game."
- No behaviour change: start scores are already tonight's (§3).

#### A.5.10 The Starting soon card (round 2 #8)

- **One name.** `📺 Show the join screen` → `📺 Show the Starting soon card`. Its tooltip already says "Starting soon
  card".
  - Its 🖥 Display line (`Play.svelte:6641-6653`) moves into the 📺 On stream fold (`:6674-6787`), as the fold's first
    line above its words and countdown.
  - The fold's gist names it ("Starting soon card · 📺 Show it").
  - The countdown hint (`:6706-6708`) becomes "(in one window: 📺 Show the Starting soon card, just above)".
  - The ✅ Before you start one-window line (`:7418`) ends "… 📺 On stream › 📺 Show the Starting soon card puts the
    Starting soon card up instead".
  - WHAT_MOVED line, and the old name in RENAMED.
- **The screen's host line** (`Play.svelte:6391-6399`) gets:
  - the Start bar's room line: the one-line `JoinAsk` with ✔ Add / ✕ No. With two or more asks, the first one's line
    with "(+1 more)", answered one by one. The "(◀ Back to setup to let them in)" text goes.
  - the countdown: `▶ Start 5 min` (`pregame.soonMinutes`) or "Starting in 4:12" `■ Stop`, the same `app.live.soonAt`
    as the fold (`:6688-6705`).
  - ◀ Back to setup (Esc) and Start game ▶ are kept. `data-join-screen` and the region "Join screen" are kept.
- Nothing on it is secret: viewers see the card, and the host line is under the stage box.

#### A.5.11 The empty-sheet fix (§3)

- `phonesheet.ts` gets `sheetsOn` and the new `sheetsFor` return.
- `buzzproto.ts` `cleanSheets` keeps empties. Its doc comment's "None when no seat has a row" becomes "None when no seat
  was given a sheet".
- The room comment at `room.ts:2275` stays true.
- The phone page needs no change (`main.ts:2183-2196` already shows the row whenever `v.sheet` is defined).

### A.6 Keys

No new keys. These hold, and their help lines change where noted:
- `I`: 👥 Players in every round (`hostkeys.ts`, unchanged). Its help line adds "each player's phone, score and tokens".
- `F2` renames in a 👥 row, now also mid-game through the row menu. `Shift+F10` / the menu key opens a 👥 row's menu, now
  mid-game too. Update `docs/keyboard-shortcuts.md`.
- `Esc`:
  - in the Kick all question, it means Keep them;
  - in the 📱 pop-up, it closes it (unchanged);
  - over 📺 Show the join code / new code, it takes the code down (unchanged `Play.svelte:6054`).
- `K` takes any cover down, the join code's with it.
- `Enter` in the score chip's box: ✎ Set. Esc: Cancel.

### A.7 Tests

**Unit (add or update):**
- `src/lib/buzz.test.ts`:
  - `:1747-1756` "a game of points alone sends no sheets at all": must still pass (`sheetsOn` false).
  - Add: in a game with a 🧪 Potion only Ann holds, `sheetsFor(game, s, ['a','b'])` gives `b: []`; with Ann's phone
    gone, `sheetsFor(..., ['b'])` gives `{ b: [] }`, not `null`; the same after Ann spends it.
  - `:1760-1808` cleanSheets: add `cleanSheets({ a: [] }, ['a'])` → `{ a: [] }`; an array of only bad rows → `[]`;
    trimming to nothing keeps `[]`; `cleanSheets(null, ['a'])` stays `undefined` (`:1808`).
  - The sentinel (`:1730-1745`) unchanged.
- `buzzer/src/room.test.ts`:
  - `:3710`: `cleanState({...sheets: { a: [{ kind: 'secret' … }] }}).sheets` becomes `{ a: [] }`, not `undefined`.
  - Add: an all-empty sheets object reaches every seated phone as `sheet: []`.
- `src/play/phonewords.test.ts`: `roomAttention` (lost, kicked, locked out, not back, "📱 waiting: …" with "+2 more",
  teams, "Everyone’s in", out of reach lists nothing); `roomClosed` (moved from `phones.svelte.ts`); `buzzerGist`'s
  new "new players can ask".
- `src/play/playermenu.test.ts`:
  - `:515-535` rosterMenu: the phone lines, `🗑 Remove player…` mid-game, no `± Start score…` mid-game, team `⛔ Kick
    all (2 min)…`;
  - playerMenu: `✎ Rename…` in a plain game, the "👥 Their row in Players" line, Free seat / Let back / Kick unchanged.
- `src/play/whatmoved.svelte.test.ts` / `src/lib/keylist.test.ts`: the WHAT_MOVED and RENAMED entries ("📺 Show the
  join screen" → "📺 Show the Starting soon card", "Let new players join…" → "New players can ask…").
- `src/lib/joinspot.test.ts`: if BADGE_FULL changes.
- `midgame` (if a runes test exists, else e2e): a score set in 👥 Players is its own step, not "Changed the players".

**e2e: existing files that assert the old behaviour (update):**
- `tests/e2e/remotebuzz.mjs`:
  - `:344-380` the card's player rows (`card.locator('li', …)`, 📱 row right-click and F2, out of reach): move to the
    👥 rows (`[data-phone-word]` stays);
  - `:606-640` the pop-up's Kick and `data-phone-offline`: move to 👥 Players (I);
  - `:647-655, 738-755` the badge's "📱 Buzz in" → "📱 Join on your phone";
  - `:830-858` the new code (unchanged words; 📺 Show the join code alongside);
  - `:940` the pop-up's height in one window (shorter now);
  - `:1000-1024` "••••" (unchanged).
- `tests/e2e/teambuzz.mjs`: `:225-229` "⛔ Kick all" now asks (Keep them, then ⛔ Kick all); member ⛔ in 👥 Teams;
  `data-lock-hint` in the room; Your tokens.
- `tests/e2e/cardrounds.mjs:426-445`: "one line per player, Free seat and Kick inside it" moves to the 👥 rows mid-game;
  the click on "Free seat: Bob’s (moved phone)".
- `tests/e2e/partnersend.mjs:564`: Free seat via the 👥 row or the player menu.
- `tests/e2e/partnerteams.mjs:274-277`: "Move <name> to another team" is in 👥 Teams.
- `tests/e2e/touch.mjs:495-523`: the 📱 card's rows at 390 and 412 wide. The checks move to the 👥 rows with §5.1's
  promise: icons only below 320 px of list, words at 412, buttons ≥ 32 px, **the phone group on one line (not the whole
  row)**, nothing sideways. "Each row on one line" is dropped (§10).
- `tests/e2e/buzzerlive.mjs`, `tests/e2e/onestage.mjs`: "📺 Show the join screen" → "📺 Show the Starting soon card" (in
  📺 On stream).
- `tests/e2e/stream.mjs:321`: the injected "📱 Buzz from your phone" text; `:959, :1676` the card region (unchanged).
- `tests/e2e/buzzerroom.mjs`: add the leak check: two phones, only A holds a token; B shows Your tokens ("Nothing yet");
  A's page closes; B still shows it.
- `tests/e2e/counters.mjs` (runs on this Windows machine: new checks go here): the 👥 Players score chip (✎ Set, one
  ↶ Undo, the 🕘 row says the score, not "Changed the players"); the about ⓘ text.
- `tests/e2e/lists.mjs:480-487`: unchanged labels, plus the mid-game row menu (Remove player…, no ± Start score…).
- `tests/e2e/hostlayout.mjs` (slowest; background): 👥 Players rows with the phone group and score chip at 1280×720 in one
  window; the dialog still in the panel's band.
- `tests/e2e/a11y.mjs`: the new buttons' names; the Kick all question (an `InlineAsk` like every ask in a row: a group
  named by its question, the focus on Keep them; `teambuzz.mjs` checks it, as a11y.mjs has no room).

Several phone files fail here at baseline (fonts), so CI confirms them (as TOKENS-SPEC §10 notes). Run
`node scripts/e2e-shard.mjs buzzer --quiet` in the background.

### A.8 Docs

- `docs/SPEC.md`:
  - §6.1 pre-game (`:767-817`): the 📱 card's order without rows; rows with phone verbs; the needs-attention line; Show
    the Starting soon card in 📺 On stream; the join screen's host line; "(tonight)".
  - §6.2 one window: the pop-up shows no roster; the join code tick; 📺 Show the join code.
  - `:1022-1023` sheets: an empty sheet is kept while the game has sheets (`sheetsOn`).
  - `:1225` the player menu: ✎ Rename…, the row line.
- `docs/hosting.md`:
  - `:11-30` Players: phone, score and the row menu mid-game;
  - `:88` join screen → Starting soon card;
  - `:421-540` Phone buzzers: Start a room, Seats (`:519-522`: on the 👥 row now, and "Kick all asks"), How long, the
    masked code;
  - the who-joins words; Tokens on phones (`:505-517`): Your tokens stays when a phone drops.
- `docs/keyboard-shortcuts.md`: Shift+F10 / F2 on 👥 rows mid-game; I's line.
- `docs/GAMES-MAKER-SPEC.md:610`: start scores tonight, starting values kept.
- `docs/TOKENS-SPEC.md` §8 (`:252-257`, `:263-264`, `:270-272`): "None when no seat has a row" becomes "none when the
  game has nothing a seat could see (`sheetsOn`)", and an empty sheet is kept for every seated phone.
  `docs/hosting.md:515-516` likewise.
- `docs/buzzer-server.md` (updating): the empty-sheet fix needs a redeploy.
- `src/play/whatmoved.svelte.ts`: lines for "each player's phone is on their row in 👥 Players; the 📱 chip is the room",
  "📺 Show the Starting soon card (in 📺 On stream)", "⛔ Kick all asks", "📺 Show the join code". `src/lib/keylist.ts`
  RENAMED.
- `CHANGELOG.md`: one line per step (§9).

### A.9 Build steps

Each step lands on its own in main, with its tests and docs lines, and its changelog line under `## Unreleased`. No step
leaves a release without 📱 Free seat, ⛔ Kick, ↩ Let back or a team member's Move: the rows get the verbs (6, 7) before
the lists lose them (10).

1. **A1** · *[Phase 0. Still needed after 7a60fd40: main sends no sheets once no seat holds a row (Part 4.1).]* **Phones: Your tokens stays on every phone when another drops** (`buzzproto.ts`, `phonesheet.ts`, tests §7).
   Fixed: "📱 **Your tokens** no longer disappears from everyone's phone when the only player holding a token drops
   out or spends it, which told the room who held it. Phones now show **Your tokens** ("Nothing yet") whenever the
   game has tokens or stats players can see, even before anyone holds one. A buzzer server you run yourself needs
   deploying again for this."
2. **A2** · **Players: ⛔ Kick all asks first** (`PhoneList.svelte:131-140` → inline question). Changed: "With teams, **⛔ Kick
   all** asks before taking everyone off a team. A single ⛔ Kick still acts at once."
3. **A3** · **Phones: clearer words for who can join** (§5.7). Changed: "The two phone switches say what each does: **New players
   can ask to join from their phone** is saved with the game, **🔒 Lock seats (tonight)** is for tonight's room only."
4. **A4** · **Players: start scores say they're for tonight** (§5.9). Changed: "The start score column reads **Start score
   (tonight)**: start scores aren't kept with the game (each player's starting tokens still are)."
5. **A5** · **Stage: one join heading per state** (§5.8 headings, `roomClosed` extracted, badge measured). Changed: "The join
   code on the stream reads **📱 Join on your phone** while new players can join and **📱 Players’ buzzers** when they
   can't, the Starting soon card too (it said 'Buzz from your phone' even when nobody could join)."
6. **A6** · **Players: each row has its phone, before and during the game** (§5.1 non-team part; `phone` and `phoneActs`
   mid-game; the 📱 card and pop-up keep their lists for now). Added: "In **👥 Players**, each player's row shows their
   phone (📱 in, 📵 lost 0:12…) with **📱 Free seat**, **↩ Let back** and **⛔ Kick**, during the game too."
   Until step 10, the pre-game page shows two buttons named "Free seat: Ann’s (moved phone)" and two "Kick Ann: …" (the
   👥 row's and the 📱 card's), and so does the game with the pop-up and 👥 Players both open. e2e from this step on
   scope every such click to its container (`page.locator('[data-place="play:players"]')` or the card region), never
   `page.getByRole(...)` alone.
7. **A7** · **Teams: people on a team are listed under it in 👥 Teams** (§5.1 team part, Kick all's question moved there).
   Added: "With teams, **👥 Teams** lists the people on each team with **Move to…** and ⛔, during the game too."
8. **A8** · **Players: the row menu works during the game, and every player menu can rename** (§5.3 Rename and row line, §5.4).
   Added: "During the game, right-click a row in **👥 Players** for 🎨 Color…, ✎ Rename, the phone and 🗑 Remove
   player…; a player's menu anywhere has **✎ Rename…** and a line into their row, in every game."
9. **A9** · **Players: each player's score is the first chip in their row** (§5.2 score chip, `commitRoster({reopen:false})`,
   N14's strip question). Added: "**👥 Players** shows each player's score first under their row, with ✎ to set it;
   **✎ Set the score…** in a player's menu always asks in the host panel's strip."
10. **A10** · **Phones: the 📱 chip and card are the room; players live in 👥 Players** (§5.5, §5.6 needs attention, `PhoneList`
    split, `RoomAttention`). Changed: "The **📱 chip** and the ▶ Play **📱 Phone buzzers** card no longer list every
    player again: they show the room (code, link, who's asking, 🔒 Lock seats…) and a short line of who needs you ('Bob
    📵 lost 0:40'), or **Everyone’s in**. Click a name for their row in 👥 Players."
11. **A11** · **Phones: give someone asking to join a lost player's seat** (§5.6). Added: "Someone asking to join can be given the
    seat of a player whose phone was lost (**Give them Ann’s seat (lost)**), not only added as a new player (**✔ Add as
    a new player**)."
12. **A12** · *[Uses J6's `setStream` and `OnStream` (Part 4.1).]* **Phones: the join code during the game, from the 📱 chip** (§5.8: shared `setStream`, the tick, 📺 Show the join
    code, `Live.coverCode` 'new' | 'join'). Added: "The **📱 chip** can put the join code on stream for a latecomer
    (**📺 Show the join code**, QR included) and turn the corner code on or off mid-show."
13. **A13** · *[Adds its button to J6's `OnStream.svelte` behind a `pregame` prop (Part 4.1).]* **Play: the Starting soon card in one place** (§5.10). Changed: "**📺 Show the Starting soon card** (was 'Show the
    join screen') is in 📺 On stream beside the card's words and countdown, and the card's own host line can ✔ Add
    someone asking to join and start or stop the countdown, so the setup page stays off stream."
14. **A14** · *[Round 2 #2's hold-to-peek, left out by the done fix; built only on the owner's yes: Part 6 Q5. After C3's Peek.]* **Phones: 🫣 Peek at a hidden join code** (§5.8).
    Added: "In one window, hold **🫣 Peek** beside the hidden join code in the 📱 chip to read it (viewers see it while
    you hold)." Tests: `remotebuzz.mjs:1000-1024` ("••••" until held; the ⚠ chip).

Commit titles follow `Area: what changed, in plain words`. Hashes go in afterwards; `node scripts/version.mjs stamp`
runs at push.

## Area B. Wheels and dice: "When it lands", D, W and the ▾ menus

Concept merge #2: a slice's or face's score card, countdown and buttons become one "When it lands" list, and
the Score action gains kinds and "Host confirms as a card". It also builds round 2 decision 7 (D rolls the side dice when
they're up), N37 and N38, and round 1's ▾ menus and W in board games. The roll-off names went to H5 and the wheel's 💾
Keep to J13c (Part 4.1).

### B.2 The concept and its words

A wheel slice, a die face and a dice total's outcome are each **the face** (label, details, picture/video/sound, and a
wheel slice's ↻ again) plus **one ordered list, "When it lands"**. The list holds the same actions as an object's
buttons, minus the board-game moves. In play the host sees the list in order: plain actions are buttons, and a Score
action with **"Host confirms as a card"** on is a score card (today's Confirm/Skip box).

| Today (exact) | Becomes (exact) | Where |
|---|---|---|
| ▸ More tooltip "Details, media, countdown, score effect" | "Details, media, and what happens when it lands" | `OutcomeEditor.svelte:78` |
| "⏱️ Countdown [ ] s" box in ▸ More | gone; a **⏱️ Start a countdown** action in the list | `OutcomeEditor.svelte:120-134` |
| "Affects score (the host confirms before it applies)" tick + effect select | gone; a **💯 Change the score** action with **Host confirms as a card** ticked | `OutcomeEditor.svelte:136-190` |
| "Buttons when it lands (the host presses them): move, tokens, pop-ups…" | heading **When it lands**, muted note "In this order: buttons you press, and score cards you confirm" | `OutcomeEditor.svelte:193` |
| — | **＋ points** at the head of the list (one click: a +500 Score card, first in the list) | new |
| Score kinds: "+/− points", "+ dice total × N", "Multiply score", "Set score (0 = bankrupt)", "Steal points from someone", "Swap scores with someone" | same words, now on the 💯 Change the score row of a slice/face list | `OutcomeEditor.svelte:42-49` → `ActionListEditor.svelte` |
| "A wheel has no dice roll: this never gives points. Pick another effect." | same warning, on the Score row | `OutcomeEditor.svelte:166` |
| Play: "⏱️ Start 20 s" (slice), "Countdown 30 s" (object/space/token button) | **⏱️ Start 20 s** everywhere (one wording) | `ToolsControls.svelte:555-557`, `actions.ts:236-237` |
| Card: "Score effect: +$500 (only if you confirm)", For:, Steal from:/Swap with:, Skip, Confirm | unchanged | `ActionCard.svelte:37-77` |
| Roll-off box/menu heading "🏁 Roll-off" (who picks first) | **🏁 Roll-off: who picks** on a board, **🏁 Roll-off: who goes first** elsewhere | `ToolsControls.svelte:409`, `Play.svelte:4948` |
| "🎲 Buzzer tie" heading; "🎲 Roll for it" (O, buzzers' row, check) | **🏁 Roll-off: who answers**; **🏁 Roll for it** | `ToolsControls.svelte:409`, `verbs.ts:124`, `goon.ts:921` |
| "🎲 Tiebreaker roll-off" (O, tie box, heading) | **🏁 Roll-off for the win** | `verbs.ts:172`, `EndControls.svelte` |
| End line "🎲 Ann won the tiebreaker roll-off." | "🏁 Ann won the tiebreaker roll-off." | `EndControls.svelte:145-147` |
| Log names "Roll-off (d20)", "Buzzer tie roll (d20)", "Tiebreaker roll-off (d20)" | "Roll-off: who picks (d20)" / "…: who goes first", "Roll-off: who answers (d20)", "Roll-off for the win (d20)" | `overlay.ts:591` |
| Tools row "🏁 Roll-off", status line "Who picks first? 🏁 Roll for it" | unchanged (the tooltip says what it decides: "…the highest picks" on a board, "…goes first" elsewhere) | `ToolLauncher.svelte:385-387`, `HostPanel.svelte:1505-1512`, `picker.ts:127` |
| "📋 Spin a ready-made wheel…" list box | **📋 Ready-made wheel ▾** menu button (opens a menu; nothing on stream until a click or Enter) | `ToolLauncher.svelte:358-370` |
| "💾 Save as new wheel…", "💾 Replace “Bad Wheel”…" | **💾 Keep as a new wheel…**, **💾 Keep, replacing “Bad Wheel”…** | `WheelEdit.svelte:164-167` |

Every rename gets a `WHAT_MOVED` line (`src/play/whatmoved.svelte.ts`) and its old name in `RENAMED`
(`src/lib/keylist.ts:11-55`).

### B.3 Model (`src/lib/model.ts`)

#### Outcome (`model.ts:743-755`)

```ts
export interface Outcome {
  label: string;
  details?: string;
  media?: Id;
  /** When it lands: run in this order in the host panel (buttons pressed, score cards confirmed). */
  actions?: Action[];
}
```

`timerSeconds` and `scoreAction` leave `Outcome` (they stay readable by the migration only, as `unknown`).
`WheelSegment` (`:757-767`, `respin`), `WheelPreset`, `Die`, `DicePreset` are unchanged.

#### The Score action (`model.ts:1719-1748`)

```ts
| {
    do: 'score';
    /** Points to add (negative: take). 0 when `effect` says what it does: an older app reads a harmless "+$0". */
    amount: number;
    who?: Who;
    /** Host confirms as a card (a wheel slice's or die face's only): given once, from its card's Confirm. */
    card?: true;
    /** Not plain points: always a card. Only on a slice or face. */
    effect?: Exclude<ScoreAction, { kind: 'addPoints' }>;
  }
```

- `ScoreAction` (`:735-741`) stays as the card's internal shape (`ScoreCard.action`, `actionDeltas`, `applyAction`,
  `lowersScore`). Its doc comment changes to "What a score card does".
- New helpers in `src/lib/actions.ts`:
  - `scoreEffect(a): ScoreAction` → `a.effect ?? { kind: 'addPoints', amount: a.amount }`.
  - `onCard(a: Action): boolean` → `a.do === 'score' && (!!a.card || !!a.effect)`.
  - `scoreWords(e: ScoreAction, sym): string`, moved from `tools.ts:330-345` (`describeAction`, deleted there).
    `actions.ts` `describeAction` (`:195`) is then the one describer: its `score` case returns `scoreWords(scoreEffect(a))`.
    `ActionCard.svelte:10, 37` and `goon.ts:39, 1438` import `scoreWords` from `actions.ts`. `needsSource` stays in
    `tools.ts`.
  - `outcomeButtons(list)` = `outcomeActions(list).filter((a) => !onCard(a))`; `outcomeCards(list)` =
    `outcomeActions(list).filter(onCard)`. (`outcomeActions`, `actions.ts:134-136`, keeps leaving out goto/steps/skip/again.)
- `timer` words (`actions.ts:236-237`): `⏱️ Start ${a.seconds} s` (was "Countdown N s"), everywhere.
- Outside a slice/face list a card or effect means nothing yet (concept: steal/swap/multiply on spaces, objects and
  token Spend is "a separate later step"). `refs.ts` `actionProblem` returns "Only a wheel slice or die face can do
  that" for an `effect` outside one; a plain `card: true` outside one runs as a plain button. The editor never makes
  either there (§6, paste).
  (That later step is MERGES-3-SPEC Area S: a Score button's kind and its card work in every Buttons list, the card
  waiting under what ran it; the checklist now flags only "+ dice total × N" off a die face, "Only a die face can do
  that", and a paste keeps kinds and cards.)

#### Live (`src/lib/live.ts`)

No new fields. `cardsDone` (`:99-103, :135-139`) and `scoreDrafts` (`:225-230`) keep their keys, with one rule for a
key (`overlay.ts:166-169` `cardsKey`):

- an outcome's **first** card keeps today's key: `base` (main), `${base}-die${i}` (another die), `${base}-${w.key}`
  (another wheel);
- its 2nd and later cards add the action id: `${thatKey}#${action.id}`.

So a show saved mid-wheel before the upgrade (its `cardsDone` under the old keys) still has its card dealt with after
the migration puts that score effect first. `ScoreCard` (`overlay.ts:181`) gains `id: Id` (the action's id).

#### Session

No change. (Card state is on the overlay, as today. Points still go through `applyAction` → `applyScore(…, exact = true,
batchId)`, `tools.ts:402-408`, `session.ts:114-125`.)

#### Migration (no `GAME_VERSION` bump; by shape, idempotent)

`migrateGame` (with the other in-place conversions, near `model.ts:2290`): for every outcome — `game.wheels[].segments[]`,
`game.dice[].dice[].customFaces[]`, `game.dice[].totalOutcomes[].outcome` — that has `scoreAction` or `timerSeconds`:

1. A valid `scoreAction` becomes the **first** action: `addPoints` → `{ do: 'score', amount, card: true }`; any other
   kind → `{ do: 'score', amount: 0, card: true, effect }`. No `who` (a card is for whoever the spin was for, else the
   picker, `overlay.ts:252-259`).
2. A `timerSeconds > 0` becomes the next: `{ do: 'timer', seconds }`.
3. Then the outcome's existing `actions`, in their order.
4. `scoreAction` and `timerSeconds` are deleted (a second run finds none: idempotent). Ids are `newId()`: nothing
   matches action ids between the game and an overlay's copies (the first card's key carries no id).

**Saved shows:** `tokenOverlay` (`model.ts:2369-2390`, called at `App.svelte:216`) becomes `migrateOverlay`, doing the
token pass and this pass over the same lists it already walks (`segments`, `base`, `pool`, `extra[].segments|pool|base`,
`preset.dice[].customFaces`, `preset.totalOutcomes[].outcome`, `roll.dice[].face`, `roll.totalOutcome`). `SavedPlay.game`
goes through `migrateGame` as now.

**Ready-made wheels:** `wheeltemplates.ts:7-13, 29, 82-164, 210-222` build `actions` instead of
`scoreAction`/`timerSeconds` (the Point wheel's "+🪙100" a card, "Bankrupt" a card with `setScore 0`, the timer wheel's
"30 seconds" a ⏱️ action).

**Editor undo history:** `App.svelte:283-290` drops the stored history when `migrateGame` changed the draft
(`migrationKeeps`). That alone isn't enough: a draft with no `scoreAction` or `timerSeconds` left can have steps that
put one back (Affects score unticked on the last slice that had it; Ctrl+Z after the update). So the history is also
dropped when its steps would (`stepsBringBackOutcomes` in `roundcopy.ts`, at both places a kept history is restored),
looking only under the game's wheels and dice (a clue's and a Final's `timerSeconds` are their own). The tokens
migration has the same gap (a step putting back `items`), left as it is.

**Older app versions** opening a game saved by this one (precedent: the tokens decision "accept old-build loss"): a
plain-points card reads as a plain "+$500" button, a steal/swap/set/multiply/dice-total as a "+$0" button that does
nothing, a countdown as a "Countdown 30 s" button. No crash, no wrong points. One Changed line in CHANGELOG says so.

### B.4 Who sees what

- **Host panel, one window (on stream).** The tool box shows button words and card words as today. Words already
  hushed stay hushed: a 🔒 token's change is "a token changed" (`ToolsControls.svelte:468-470`, `describeAction(…,
  !dual)`); a 🤫 card offer never says what's on the card (`CardOffers`). Score words are public. Nothing new is shown:
  the list only reorders what was there.
- **Host panel, two windows.** Same, unhushed.
- **Editor.** Not on stream; shows everything. The pre-game checklist line "Misses cost nothing, but some things can
  still lower a score: N wheel slices or dice faces, M buttons" (`validate.ts:646-663`) stays counts-only.
- **Stage / audience window.** No change: the slice's label, details and media on reveal; a countdown when started; score
  pops when a card or button gives points. The overlay's copies now carry the list (as they carry `actions` today); the
  stage never draws it.
- **Phones.** No change, no protocol change. Older phones unaffected.

### B.5 Every feature, and how it is kept

#### B.5.1 The slice/face editor (`OutcomeEditor.svelte`, used by `WheelEditor.svelte`, `DiceEditor.svelte`)

| Feature | Kept as |
|---|---|
| Label box, its SR name ("Slice 2 label"), `labelkey` (Enter adds the next slice) | unchanged |
| "↻ again" tag on a respin slice, click turns it off; "Spin again when it lands here" tick in ▸ More | unchanged |
| ▸ More / ▾ More, its SR name "details for slice 2", the "•" when it holds anything | unchanged; "•" now = details, media or any action (`:40`) |
| Details textarea, Media row (🖼️ 🎞️ 🔊 pickers, drop on them, ⌫ Clear, thumbnail) | unchanged |
| ⏱️ Countdown box (blank or 0: none; never below 0) | a ⏱️ Start a countdown action; its seconds box keeps "at least 1" |
| Affects score tick, default +500 | **＋ points** adds `{ do: 'score', amount: 500, card: true }` at the top of the list, focus on its number |
| Effect kinds and defaults (+500, ×100, ×2, 0, steal 300, swap) | the Score row's kind select, same defaults when switched |
| Steal's "all" tick and its greyed number | same, on the Score row |
| "+ dice total × N" offered only on a die face or total (`dice` prop), kept listed with the warning on a wheel slice already saved with it | same rule: `ActionListEditor` gets `outcome?: 'wheel' \| 'dice'` |
| Buttons: every kind but the board moves; ⋮⋮ reorder, Alt+↑/↓, ⋯ menu, copy the set, paste | unchanged (it is the same `ActionListEditor`) |
| A paste into a slice/face list | keeps cards and effects |
| A paste into any other list (object, space, token Spend, reward) | an `effect` action is left out (counted in "N can't work here"); a plain card loses `card` (a plain button) |

The Score row in a slice/face list: `[kind ▾] [number] [☐ Host confirms as a card] [Who ▾]`.
- Kind "+/− points": the tick is free. Ticked, Who is replaced by muted "For whoever the spin was for (change it on the
  card)". Unticked, the Who select as on any button.
- Any other kind: the tick is ticked and greyed, title "Steal, swap, multiply, set and dice total always use the card:
  it shows who and the change before it's given". No Who.
- A new 💯 Change the score from ＋ Add button in a slice/face list starts ticked (the safe default, as the old tick's
  confirm). In every other list it is the plain row it is today.

#### B.5.2 The tool box in play (`ToolsControls.svelte`)

Order inside the box stays: first row (name, 🎡 Spin!/↻ Spin again or 🎲 Roll!/↻ Roll again, ✎ Edit wheel, ＋ Spin
another wheel too…, Restore N used slices, Result), then per outcome its buttons row, then "Who was it for?", then its
cards.

| Feature | Kept as |
|---|---|
| Main outcome's buttons row "Slice name:" + buttons (`:465-471`) | `outcomeButtons(outcome.actions)` in list order; a ⏱️ action is "⏱️ Start N s" in its place |
| ⏱️ Start N s in the "Who was it for?" row (`:555-557`), also shown for a board game's own roll (`:538`) | moves into the buttons row (shown for the mover roll too, as the row already is) |
| Other dice: "Die 2 → Truth:" row with buttons and ⏱️ (`:474-488`) | same row, `outcomeButtons`, ⏱️ in place |
| Extra wheels: "Bad Wheel → Shadow Realm:" row (`:490-506`), shown when it has buttons, a card or a countdown | shown when its list has anything |
| One card per extra wheel or extra die | one card per card action of each (2 actions → 2 cards, never combined) |
| The main card under the chips (`:560-563`) | each card action of the main outcome, in list order, keys per §3 |
| A 🎯 Pick a player / member wheel never has a card (`overlay.ts:206`) | unchanged |
| "Tag who it was for first" for a button that needs players (`:158`) | unchanged (plain Score buttons included) |
| Buttons for "whoever the spin was for, else the selected" (`chosen`, `:154`) | unchanged |
| Plain Score buttons follow "no negative scores"; repeatable; never block | unchanged (`actions.ts:301-307`, `applyScore` not exact) |
| Points from a wheel/dice tile's own tool count toward that tile (`tileGave`, `:92-94, :176`; `applyScoreCard` `tile`) | unchanged, both paths |
| A 🤫 card offer appears under the box (`CardOffers at="tool"`) | unchanged |
| Focus goes to the blue button after a button replaces the wheel (`:179-182`), after landing and after a card goes (`:205-228`) | unchanged (`scoreCardsLeft` still counts cards) |
| "Who was it for? (optional, kept in 📜 Log)" chips; none for the mover roll or a 🎯 wheel | unchanged (minus the ⏱️ button) |
| ★ Make Ann the picker after a 🎯 wheel | unchanged here (see §10, who's up) |

#### B.5.3 The score card (`ActionCard.svelte`, `overlay.ts:166-307`)

| Feature | Kept as |
|---|---|
| Given once; Undo of its step brings it back (`cardDone` checks the batch, `overlay.ts:175-178`) | unchanged |
| Skip sets it aside for good (`cardsDone[key] = true`), through a reload | unchanged |
| Blocks going on: the check's item "The wheel's “+$500” for Ann isn't given yet" with "✔ Give Ann +$500 ▶ board" or "Choose in the box" (`goon.ts:1428-1470`) | unchanged; one item per card |
| Esc's first press "Score effect not given yet: Confirm or Skip it (Esc again closes without it)" (`Play.svelte:2601-2607`) | unchanged here (round 2 #5 moves it into the check: other area) |
| Exempt from "no negative scores" (`applyAction` → `exact`) | unchanged |
| For: whoever the spin was for, else the picker; host's pick kept on the game screen (`scoreDrafts`) so the check can give it with the panel hidden | unchanged |
| Steal from / Swap with row; swap with one player; the victim never one it's for | unchanged |
| Preview "Ann: −$850", Confirm greyed until ready | unchanged |
| "No dice were rolled: this gives no points (Skip it)." | unchanged |
| Its last row scrolled into sight as it comes (`ActionCard.svelte:36`), `.ac` and `data-score-card` | unchanged |
| Reason in 📜 Log "Wheel: Bad Wheel → Bankrupt", "Dice: 2d6 → 7" | unchanged |

#### B.5.4 Elsewhere that reads outcomes

- `tools.ts:230` `faceHasMore`: details, media or any action. `:240` `rollOutcome().others`: faces with any action.
- `validate.ts:646-663` `scoreLowerers`: an outcome counts once if any of its Score actions lowers
  (`lowersScore(scoreEffect(a))` or a plain negative amount); buttons elsewhere as now; outcome lists no longer counted
  twice through `allActions` (`refs.ts:92-109` walks them).
- `find.ts:243-253` finds words in a slice's actions already. `usage.ts:286-292` `allOutcomes` unchanged.
- `actions.ts:134-136` `outcomeActions` unchanged; its test (`actions.test.ts:270-281`) still holds.

### B.6 Keys

| Key | Today | After |
|---|---|---|
| `D`, dice up (not rolling) | rolls them (`Play.svelte:6200-6211`, via `lastDice`) | same |
| `D`, nothing up, or another tool up | rolls `lastDice` straight onto the stream, over a clue too | **puts `lastDice` up ready** (`openDice`), as W opens a wheel. D again rolls. Over a landed wheel or dice with a card left: the same first-press guard as Esc (the check, once round 2 #5 lands) |
| `D` while anything rolls/spins | waits, "Still spinning: wait for it to land" | same |
| `D`, board game, side dice up (not the mover's: a space's or 🎲 Dice's) | rolls the **move**, replacing them (`bgops.ts:328-363`) | **rolls the side dice**; "↻ Roll again · D" in the stage menu is then true |
| `D`, board game, no side tool up | the move (`rollMover`) | same |
| 🎲 Roll / 🎡 Spin in the turn box (`BoardHost.svelte:225-231`), the stage menu's (`Play.svelte:5134`), and D's move, while side dice or a side wheel are up | replace them | **wait**: `rollMover` returns "Put the 🎲 d6 away first (Esc or Next ▶): then the move" (a side wheel: "🎡 …") |
| `W`, board game whose mover is a wheel, no side wheel up | opens `game.wheels[0]` | **spins the movement wheel** (as D) |
| `W`, a side wheel up | spins it | same |
| `O` | roll-off (first / tie for first / buzzer tie) | same; new headings (§2) |
| `R`, `Esc`, `N`, `Enter` around cards | as today | same |

"Side" = not the mover: `moverUp(game, session, o)` moved from `ToolsControls.svelte:243-246` (`boardMover`) into
`bgops.ts`, used by `dKey`, `wKey`, `rollMover` and the tool box.

Help text: `hostkeys.ts:155` D → "🎲 Roll! (then ↻ Roll again): the dice on screen; with none up the first D puts the
last dice up ready (board games: the round's own dice, or the side dice while they're up)"; `:156` W adds "(a board game
whose move is a wheel: spins it)"; `:161` O → "🏁 Roll-off: who picks (on a tie for first at the end: 🏁 Roll-off for
the win; in a buzzer tie: 🏁 Roll for it, who answers)"; `:279` "🏁 Roll for it…"; `:340` board-game D adds "with side
dice up, D rolls those: the move waits until they're put away".

### B.7 Tests

#### Unit (update)
- `src/lib/overlay.test.ts:500-555` (`landed()` sets `s.scoreAction`): build the card as a Score action; add: two card
  actions → two cards (`base`, `base#id`); a plain Score action makes no card; a die face's card keeps `-die{i}`; an
  extra wheel's keeps `-{w.key}`.
- `src/play/host/goon.test.ts:1089-1145` (`wheelTile(…, { scoreAction })`): the actions form; one check item per card.
- `src/lib/tools.test.ts:268, 295` (fixtures with `scoreAction`, one with a bogus `kind: 'add'`): the actions form.
- `src/lib/validate.test.ts:1120-1125` (`withWheel`): the actions form; an outcome with two lowering cards counts once.
- `src/lib/wheeltemplates.test.ts:22-31`: `actions[0]` `{ do: 'score', amount: 100, card: true }`; Bankrupt's
  `effect: { kind: 'setScore', amount: 0 }`; timer slices `actions: [{ do: 'timer', seconds }]`.
- `src/lib/actions.test.ts`: `describeAction` score with each effect (the words now from `scoreWords`), timer
  "⏱️ Start 30 s"; `runAction` of an `effect` action outside a slice says "Only a wheel slice or die face can do that".
- Roll-off words: `src/play/host/verbs.test.ts:22, 39`; `goon.test.ts:421-430` ("🏁 Roll for it [O] ⏎");
  `src/lib/overlay.test.ts:319` (log name); `src/lib/keylist.test.ts:86, 104, 129, 145` (RENAMED and the O rows).

#### Unit (add)
- `src/lib/migrate.test.ts`: a game with every outcome kind (slice, die face, total) holding `scoreAction` (each kind),
  `timerSeconds`, and actions → score first, timer next, then actions; respin kept; run twice = same; a ready-made
  template wheel saved by an older version; an invalid `scoreAction` dropped.
- `migrateOverlay`: a saved wheel overlay (segments, pool, base, extra) and dice overlay (preset faces, roll copies)
  convert; its old `cardsDone[base]` still marks the migrated card dealt with.
- `bgops.test.ts`: `rollMover` waits for side dice and a side wheel; `moverUp`.
- A pure paste filter for slice lists in `src/lib/listedit.ts` (and its test): effects kept in slices, dropped elsewhere.

#### e2e (files that assert the old behaviour)
- `tests/e2e/smoke.mjs:900-920` (▸ More, `getByLabel(/Affects score/)`, `.more select` → `setScore`): use ＋ points /
  ＋ Add button › 💯 Change the score, the kind select "Set score (0 = bankrupt)", and check the card tick is ticked and
  greyed. `:1319-1335` and `:1583-1625` (`.ac`, Skip, Confirm, Undo/Redo, reload) stay and now prove the migrated card.
  (smoke is the release gate: keep its change minimal.)
- `tests/e2e/cardaction.mjs:150-170, 318-320` (fixture `timerSeconds: 20`; "⏱️ Start 20 s" count 1): keep the old-format
  fixture (it proves the migration); add that "⏱️ Start 20 s" is in the slice's buttons row after its card button.
- `tests/e2e/stream.mjs:1620-1632` (fixture `scoreAction` on wheel w2): keep as old-format coverage.
- `tests/e2e/lists.mjs:324-345` (▸ More names): still pass; check the new title if asserted.
- D with nothing up: `tests/e2e/playfeatures.mjs:269-273` and `tests/e2e/audio.mjs:923-926` press D once and expect a
  roll → press D, see the dice ready (no `#dice` sound yet), press D again.
- Roll-off words: `tests/e2e/hosting.mjs:963, 981, 1065` ("🎲 Tiebreaker roll-off" → "🏁 Roll-off for the win"),
  `smoke.mjs:1549`, `buzzerlive.mjs:609`, `remotebuzz.mjs:583`, `teambuzz.mjs:430`, `editorfeatures.mjs:776` (keys sheet
  row). Stage titles (`hosting.mjs:1062`, `smoke.mjs:1550-1551`, `remotebuzz.mjs:586, 598`, `teambuzz.mjs:448`) stay unless
  step 9 lands. `rounds.mjs:285-311` and `stream.mjs:996` keep "🏁 Roll for it" / "🏁 Roll-off".

#### e2e (add)
- `tests/e2e/cardaction.mjs` (it already has a wheel fixture with a ⏱️ and a 🤫 card): a slice with [card +100, plain
  +50, ⏱️ 10] → the box shows "+$50" and "⏱️ Start 10 s" in that order and one card; Confirm, then the plain button twice
  (repeatable); in one window a 🔒 token button stays "a token changed".
- `tests/e2e/boardgame.mjs` (near its D presses, `:559-816`): a space whose landing button is "🎲 Roll d6": D rolls those
  side dice, the turn box's 🎲 Roll hints "Put the 🎲 d6 away first…", Esc, then D moves. A wheel-mover round: W spins
  it (if `boardgame.mjs` has none, `editorfeatures.mjs`'s board game).

### B.8 Docs to update

- `docs/SPEC.md` §4 `Outcome`/`ScoreAction` (`:215-240`, drop `timerSeconds`/`scoreAction` from Outcome, show `actions`
  and the Score action's `card`/`effect`), §5.6 (`:645-651`, "Optional score action… 'Affects score' toggle" → the When
  it lands list, ＋ points, the card switch), and the check's lines (`:1143, :1160`) where they say "score effect".
- `docs/GAMES-MAKER-SPEC.md:223` and `:770-772` (score effects are actions; "not just `scoreAction`" goes).
- `docs/hosting.md:351` (🎲 Tiebreaker roll-off), `:364-367` (Dice, Wheel, Roll-off), `:466` (🎲 Roll for it), and a line
  on D.
- `docs/making-games.md:128` ("Outcomes can change scores or add buttons" → "Each slice and face has a When it lands
  list: buttons, countdowns and score cards you confirm").
- `docs/keyboard-shortcuts.md:50-52, 104`.
- `src/play/hostkeys.ts`, `src/lib/keylist.ts` RENAMED, `src/play/whatmoved.svelte.ts` (game and editor parts).
- `CHANGELOG.md` per step (§9).

### B.9 Build steps (each step lands alone in main, with its changelog line)

1. **B1** · **Play reads card Score actions and ⏱️ actions in list order (old fields still read).** `actions.ts` helpers
   (`scoreEffect`, `onCard`, `scoreWords`, `outcomeButtons/Cards`), the Score action's `card`/`effect` in the type,
   `actionProblem` for an effect outside a slice; `scoreCards` builds cards from legacy `scoreAction` (first) plus card
   actions, keys per §3; `ToolsControls` draws buttons with ⏱️ in place (legacy `timerSeconds` drawn first); timer words
   "⏱️ Start N s" everywhere; `tools.ts` `describeAction` deleted. Unit tests. *Commit:* `Wheels: countdown buttons say
   ⏱️ Start 30 s everywhere, as a slice's do`. *Changed:* "A countdown button on an object, a space or a token says
   ⏱️ Start 30 s, as a wheel slice's does."
2. **B2** · **The slice/face list can make score cards.** `ActionListEditor` `outcome` prop: kind select, "Host confirms as a
   card", Who rule, dice-total rule and warning; new Score actions there start as cards; the paste filter.
   (OutcomeEditor's old boxes still shown.) *Commit:* `Wheels: a slice's 💯 Change the score can be a card the host
   confirms, and can steal, swap, set or multiply`. *Added:* that line.
3. **B3** · **"When it lands": one list, old games moved into it.** Migration (`migrateGame`, `migrateOverlay`, templates),
   OutcomeEditor loses ⏱️ Countdown and Affects score, gains the heading, note and ＋ points; legacy readers removed
   from `scoreCards`/`ToolsControls`/`tools.ts`/`validate.ts`; docs (§8, SPEC and GAMES-MAKER-SPEC parts);
   WHAT_MOVED (editor) and RENAMED (`When it lands` ← `Buttons when it lands`, `Host confirms as a card` ← `Affects
   score`, `⏱️ Start a countdown` ← `⏱️ Countdown`). Migration tests and smoke's editor part. *Commit:* `Wheels: a
   slice's or face's countdown and score effect are in its When it lands list`. *Changed:* that, plus "older versions
   of the app open these as plain buttons".
4. **B4** · **D puts the dice up ready.** `dKey` (`Play.svelte:6200-6211`) opens `lastDice` with nothing (or another tool) up;
   help text, WHAT_MOVED, docs; `playfeatures.mjs`, `audio.mjs`. *Commit:* `Dice: D with no dice up puts them up
   ready; D again rolls`. *Changed:* that line.
5. **B5** · **Board games: D rolls side dice; the move waits; W spins a movement wheel.** `moverUp` into `bgops.ts`; `dKey`,
   `wKey`, `rollMover`; help, WHAT_MOVED, docs; `bgops.test.ts`, `boardgame.mjs`. *Commit:* `Board games: D rolls the
   side dice while they're up, and W spins a movement wheel`. *Changed* (D) and *Fixed* (W opened the wrong wheel).
6. **B6** · *[Moved: H5 builds it, with these sites (Part 4.1).]* **🏁 on every roll-off, saying what it decides.** `verbs.ts:124, 172`, `ToolsControls.svelte:186-191, 409-416`,
   `Play.svelte:4948`, `goon.ts:921-927`, `overlay.ts:591`, `EndControls.svelte:3, 145-147`, `ToolLauncher.svelte:385`
   tooltip, `hostkeys.ts`, RENAMED, WHAT_MOVED, docs, the e2e/unit lines in §7. *Commit:* `Roll-off: 🏁 on every
   roll-off, saying what it decides`. *Changed:* that line.
7. **B7** · *[Also 🛒 Shop… and ＋ Spin another wheel too…, as ▾ menus (Part 4.1).]* **📋 Ready-made wheel ▾ is a menu.** `ToolLauncher.svelte:358-370` as a ▾ menu (menustate's dropMenu, like
   Reopen). *Commit:* `Wheels: the ready-made wheels are a ▾ menu, so an arrow key can't put one on stream`. *Fixed.*
8. **B8** · *[Moved: J13c builds it (Part 4.1).]* **💾 Keep as a new wheel… / 💾 Keep, replacing “…”…** `WheelEdit.svelte:2, 40, 164-175` (InlineAsk ok "💾 Keep"),
   RENAMED, WHAT_MOVED. *Commit:* `Wheels: ✎ Edit wheel's 💾 Keep as a new wheel… and 💾 Keep, replacing…`. *Changed.*
9. **B9** · *[Only if the owner says yes: Part 6 Q12. Lands after H5.]* *(Optional, ask first.)* **The stage says what a board roll-off decides:** `RollOffView.svelte:37, 61` "Who picks
   first?" / "picks first!" on a board (today "Who goes first?" while the panel says "picks first"). *Fixed.*

Steps 1→2→3 are the merge and go in that order. 4–9 are independent of them and of each other (5 after 4 only because
both touch `dKey`).

## Area C. Hidden until you show it, 🫣 Peek, ⬛ Be right back and ⛶ Stage only

Concept merge #3: one record of what the host has shown, one 👁 Show to viewers / 🙈 Hide from viewers and one
hidden check for slide items, RPG objects and board spaces. It also builds 🫣 Peek (round 2 #15 and decision 3),
⬛ Be right back / ▶ Back on (round 1, with the tooltip from N30) and ⛶ Stage only (round 2 decision 4). Shaped like
`docs/TOKENS-SPEC.md`: every feature of every part is listed as kept, or changed on purpose.

### C.2 The concept and its words

**The concept.** A slide item, an RPG object or a board space can be **hidden from viewers until you show it**. Each
thing is one flag where it's placed (authored in the editor), plus one record of what the host has shown or hidden
during this show. Every show or hide is one logged, undoable step. The host's copy shows the thing faded. Viewers see
its look. One window never names it.

**Labels.** The reports don't agree, so each label below gives its source. Where a report gives a word with no emoji,
the emoji is today's for the same act. Labels marked "proposed" are mine; see Q1 in §14.

| Where | Label | Source |
|---|---|---|
| The verb in every menu and card, for any of the three kinds | **👁 Show to viewers** / **🙈 Hide from viewers** | concept: "one Show / Hide verb"; today's object menu already says "🙈 Hide from viewers" (`hostops.ts:786`) |
| The row in the host panel (slides and RPG screens) | **🙈 Hidden here** (today "🙈 Covered", `CoverRow.svelte:25`) | concept: "a 'Hidden here' row" |
| Show the next one (Q), in the row's order | **👁 Uncover next** (today "👁 Uncover the next (N left)", `Play.svelte:4562`) | concept: "Uncover next" |
| Show the rest | **✨ Show all** (today "✨ Uncover all") | concept: "Show all" |
| Hide them all again | **🙈 Hide them all again** (today "🙈 Cover them all again") | proposed, to match the verb |
| A card's status tag | **👁 Viewers see it** / **🙈 Hidden from viewers** (today two wordings: `ObjectCard.svelte:146` and `SpaceCard.svelte:84` "🙈 Secret: viewers see “?”" / "👁 Revealed") | proposed, one wording |
| Action kinds (＋ Add button) | **👁 Show to viewers** / **🙈 Hide from viewers** (today "👁 Reveal an object" / "🙈 Hide an object", `ActionListEditor.svelte:114-115`) | proposed |
| A step's words | "Show X" / "Hide X" (today "Reveal X"); one window: "Show a hidden object", "Show ? (secret)", "Show card 3" | proposed |
| Editor setting (slides, screens) | heading **🙈 Hidden in play**, looks **Not hidden · Under a numbered card · Blurred · Gone** (today "Covered in play": Not covered / Under a numbered card / Blurred / Hidden, `Inspector.svelte:654-659`) | concept: "Secret becomes the look 'gone'"; the heading is proposed |
| Editor setting (board spaces) | **Not hidden · Hidden as ? · Hidden, blurred** (today the tick "Secret (viewers see “?” until you reveal it)", `BoardGameEditor.svelte:1160`) | concept: "Hidden as ?" |
| The panel-only unmask | **🫣 Peek** (held, or a toggle where typing needs it; §7) | owner, round 2 decision 3 |
| The fixed bar's K button | **⬛ Be right back** / **▶ Back on** | owner, round 1 |
| The fixed bar's H button | **⛶ Stage only** | owner, round 2 decision 4 |

Words that leave the UI: "Reveal" for these three kinds (it stays for 👁 Reveal answer, R), "Uncover it", "Cover it
again", "🙈 Covered", "Secret (hidden until revealed)", "🤫 Secret" (`ScreenEditor.svelte:103`), "👁 Reveal space",
"👁 Reveal this space", "👁 Show secrets", "🙈 Hide secrets", "👁 Show its buttons", and "👁 Show" / "🙈 Hide" as
panel unmasks. "Cover" stays as the slide setting's family word only in the old-name lists (RENAMED), and in
"🙈 Cover it with a numbered card / a blur / nothing" on a stage picture's menu (`stageops.ts:223`), which becomes
"🙈 Hide it under a numbered card / blurred / gone" (proposed).

👁 then means only "viewers see this now". It is never a panel-only unmask, which closes the clash round 1 found.

### C.3 The model

#### C.3.1 Game (`src/lib/model.ts`): no file migration

The stored flags stay where they are, so a game file needs no conversion. Older app versions opening a new file stay
safe: whatever they don't understand, they hide.

- **Slide items**: `ElementBase.cover?: Cover` (`model.ts:78-95`) as today. `CoverLook` `'hidden'` is shown as "Gone".
  Its label, colour and 🏅 ranked option stay.
- **RPG objects** (any element on a screen): `ElementBase.secret` (`model.ts:72-73`) stays the stored "starts hidden"
  flag. New: such an element may also carry `cover: { look: 'card' | 'blur', label?, color? }` for its look. No
  `cover` means "Gone", which is today's behaviour. The editor writes `secret: true` for every hidden look, so an
  older build hides the object outright.
  - `ranked` is not offered on screens in this spec (Q2).
  - `repairCover` (`model.ts:2824`) already repairs it. Add to it: on an element whose `secret` isn't set, a `cover`
    on a screen goes away. Screens' repair is `repairGame`'s world walk.
  - **Screens must keep covers.** Today `SlideEditor.svelte:873` and `:1142` delete `cover` on every slide that isn't
    `coverable`, and the world's screen editor doesn't pass `coverable` (`SlideEditor.svelte:127, 185, 1661`). Add a
    third mode, `coverable="screen"`: covers are kept, and the Inspector's 🏅 tick isn't offered.
  - **One control, not two.** The 🙈 Hidden in play select lives in one place per element: the Inspector's section
    (`Inspector.svelte:653-686`) for slide items, and `ObjectPanel.svelte`'s Secret line (`:211-213`) for screen
    elements, which it replaces. On screens the Inspector's section isn't drawn (`coverable="screen"` hides it there),
    so an element never shows two hide switches.
- **Board spaces**: `BoardSpace.secret` (`model.ts:3343`) stays. New: `BoardSpace.hiddenLook?: 'blur'`, where absent
  means the "?" tile. `repairGame` drops any other value, and drops it when `secret` isn't set. An older build shows
  "?" (safe).
- A space's `showName` (`model.ts:3345-3349`) stays a separate switch.
- **Actions**: `{ do: 'reveal' | 'hide'; object?: Id; screen?: ScreenRef }` (`model.ts:1731`) gains `space?: Id`,
  `item?: Id` and `next?: true`. At most one target is set (repair keeps the first).
  - `next`: the next hidden thing on stage, in the 🙈 Hidden here row's order (Q's).
  - An older build reads a space, item or next action as "Nothing to reveal" (`actions.ts:424`): it does nothing, and
    it's safe.
  - `refs.ts:34-38` gains "That space no longer exists" and "That item no longer exists".
  - `reidRound` and `roundcopy.ts` remap `space` and `item` ids, as `rpg.ts:698` remaps `object`.

#### C.3.2 Session: one record

```ts
/**
 * What the host showed or hid this show, of things viewers can be kept from seeing (hidden.ts). true: shown,
 * false: hidden. An entry that equals how the thing was made is deleted.
 */
reveals?: Record<RevealKey, boolean>;
type RevealKey = `item:${Id}` | `object:${Id}/${Id}` | `space:${Id}/${Id}`;   // object: world/el, space: round/space
```

- The name isn't `shown`: `Session.shown` is the tokens' plate override (`model.ts`, TOKENS-SPEC §3).
- It replaces three stores:
  - `Session.uncovered` (`model.ts:1531-1532`). Uncovered is `true`; covering again deletes the entry.
  - `ObjectOverride.shown` (`model.ts:1920-1921`), inside `worlds[w].objects`.
  - `BoardGameState.revealed` (`model.ts:3403-3404`), inside `boardgames[r]`.
  The three old fields stay in the types, marked `/** legacy: migrateSession only */`. Nothing else reads them, and
  the guard (§4) enforces it.
- `false` means "hidden by the host although it was made visible". It's used for RPG Hide on an object that was never
  secret (today's `shown: false`) and for the space menu's new Hide.
  - **Slide items never take `false`.** An item with no cover has no hidden look. Hiding one mid-show is done the way
    it is today: the stage menu's "🙈 Hide it under a numbered card / blurred / gone" sets a cover on the item (a
    stage item's own field, or a placed picture's slide, as one step), and `hiddenLook` reads that cover.
- Keys are scoped:
  - Objects by world, because `WorldState` is per world and shared by the rounds that play it.
  - Spaces by round, because `BoardGameState` is per round.
  - Slide and stage items by their own id, as `uncovered` was.
- **Undo**: `PARTS` (`toolset.ts:934-948`) loses `'uncovered'`. `capture` (`toolset.ts:1002`) adds one key per slice:
  - `reveals:items`
  - `reveals:object:<worldId>`
  - `reveals:space:<roundId>`

  Each slice is that part of the record as JSON. `restore` (`toolset.ts:1058`) replaces exactly that slice; `null`
  clears it, as `partsOf` already writes for a missing key. A Show step then keeps only its own slice. A `worlds`
  restore (a move's Undo) no longer touches reveals.
- **Migration** (`migrateSession`, `session.ts:2288`). Add `revealsFromParts(session)` after `repairStageItems`. It
  takes no game, so it copies values as they are and never decides whether an entry equals how a thing was made.
  `hiddenNow` reads such an entry correctly anyway: `true` on a secret object or `false` on a plain one is the
  override, and the reverse is a no-op that equals the authored state. `setShown` normalises (deletes the entry) the
  next time that thing changes. It is idempotent and acts only on what it finds:
  1. `uncovered[id]` becomes `reveals['item:'+id] = true`.
  2. For each world `w` and object `o`, `objects[o].shown` becomes `reveals['object:'+w+'/'+o] = shown`, then the
     `shown` key is deleted. An override left with nothing in it goes.
  3. For each board round `r`, `revealed` becomes `reveals['space:'+r+'/'+id] = true`, then `revealed` is deleted.
  4. Every `actionLog` and `actionRedo` `before` and `after` goes through the same converter:
     - An `uncovered` key becomes `reveals:items`.
     - A `worlds` key keeps its worlds, minus `shown`, plus one `reveals:object:<w>` key per world in it.
     - A `boardgames` key keeps its rounds, minus `revealed`, plus one `reveals:space:<r>` key per round in it.

     Each old part held its whole slice, so the conversion is exact. The slices keep raw values by the same rule as
     steps 1–3. Precedents: `rekeySlideItems` (`session.ts:2072`) and `tokensFromItems`. A snapshot that won't parse is trimmed with every step before it, and the log notes
     `UNDO_STARTS` ("Undo starts here: the show was updated").
- **Other places to update**:
  - `stageitems.ts:199`: deleting a stage item deletes its `item:` entry.
  - `forgetGameParts` (`toolset.ts:954`): leave the `reveals:` keys alone, since they're the session's, not the
    game's.
  - `midgame.ts` and `persist.ts`: nothing; the session is saved whole.

#### C.3.3 💾 Keep writes a reveal into the game

`rpg.ts:785` writes `el.secret = !o.shown` when a screen is kept. It reads the record instead, through
`hiddenNow(...)`, so "Reveals are tonight's only unless 💾 Keep writes one" holds. `keepBoard` (`boardedit.ts`, via
`boardedit.svelte.ts:311-319`) keeps the board as authored, as today: a space's reveal is the show's only. A covered
stage item kept to a slide (`slide:` keys) keeps its `cover`, as today.

### C.4 One way in: `src/lib/hidden.ts`

A new module that every caller uses. No UI file reads `.secret`, `.cover`, `.uncovered`, `.revealed` or an override's
`.shown` to decide what viewers see.

```ts
type Hideable =
  | { kind: 'item'; el: SlideElement }
  | { kind: 'object'; world: Id; el: SlideElement; added?: boolean }
  | { kind: 'space'; round: Id; space: BoardSpace };
revealKey(h): RevealKey
startsHidden(h): boolean   // item: !!el.cover · object: !!el.secret && !neverShown(el) · space: !!space.secret
hiddenNow(session, h): boolean  // neverShown objects: always true; else reveals[key] === undefined ? startsHidden(h) : !reveals[key]
hiddenLook(h): 'card' | 'blur' | 'gone' | 'tile'  // item: cover.look ('hidden' → 'gone'); object: cover?.look ?? 'gone'; space: hiddenLook ?? 'tile'
nameSecret(session, h): boolean // one window must not name it: hidden now, not neverShown, not added during the show
setShown(session, h, shown, words: [text, quiet]): void   // one logged step; deletes the entry when it equals startsHidden
hiddenRow(game, session): Hideable[]   // the 🙈 Hidden here row's order: the slide's items, the followed screen(s)' objects, the stage's own items
showNext / showAll / hideAllAgain(game, session): number
hiddenLabel(h, all, oneWindow): string // what the row button says: a cover's label or number, an object's name, or "🙈 Hidden object N" in one window
```

- `stageitems.ts`'s `isCovered`, `setUncovered`, `coveredNow` and `coverablesNow` (`stageitems.ts:248-280`) become
  thin wrappers over these for items, or go.
- `rpg.ts`'s `audienceSees` (`rpg.ts:594-599`) and `screenElements` (`:606-615`) call `hiddenNow`.
- `boardgame.ts`'s `unrevealed` (`boardgame.ts:96`) becomes `hiddenNow` on a space, keeping its name as an alias for
  the many callers (`spaceShown`, `spaceSaid`, `spaceListShown`, `bgops.ts`, `BoardHost`, `BoardEditPanel`,
  `boardedit.svelte.ts`).
- `stageops.ts`'s `uncover` / `uncoverAll` / `uncoverNext` / `coverAll` (`stageops.ts:158-205`) call `setShown`, and
  keep `rankHook` (only a single show of a ranked cover opens 🏅 Rank; never Show all, nor an Undo or Redo).
- `hostops.ts`'s `setObjectShown` (`hostops.ts:514-521`) and `bgops.ts`'s `revealSpace` (`bgops.ts:131-134`) call
  `setShown`. `revealSpace` gains its Hide.
- `actions.ts` runs `reveal`/`hide` (`actions.ts:422-428`) through `setShown` for each target kind.
- A guard test, `hidden.guard.test.ts`, works like `visibility.guard.test.ts`. It lists `src/play/rpg/*`,
  `src/play/boardgame/*`, `src/lib/boardgame/BoardSpaces.svelte`, `src/play/host/CoverRow.svelte`, `stageops.ts`,
  `stageitems.ts`, `SlideView.svelte`, `AudienceView.svelte`, `buzz.ts`, `stagewords.ts` and `joinspot.ts`, and fails
  on a read of `.revealed`, `.uncovered` or an override's `.shown` outside `hidden.ts`.
  - Allowed reads: the editor's writers, and `el.secret` / `el.cover` inside `hidden.ts` and `SlideView` (drawing a
    look).
  - `visibility.guard.test.ts:46`'s `ALLOWED` note ("🤫 Secret (hidden until revealed)") is reworded to "a screen
    object's own 🙈 Hidden in play".

### C.5 Who sees what

| | Host panel, one window (on stream) | Host panel and host's copy, two windows | Stage (viewers, OBS) | Phones | Older phone pages |
|---|---|---|---|---|---|
| Slide item, hidden | the 🙈 Hidden here row lists its cover label or number only, as today | faded and dashed with a 🙈 badge of its label (`SlideView.svelte:158-175`, `.under.covered`) | its look: numbered card, blurred (still items only; a video or sound gets the card, `SlideView.svelte:163`) or gone | never its words: `questionText` (`buzz.ts:274-277`) and `stagewords` (`stagewords.ts:20-21`) ask `hiddenNow` | no change: the host sends text already filtered |
| RPG object, hidden | "🙈 Hidden object N" (`hostops.ts:437-444` hiddenNames) in Objects here, the row, its card (until 🫣 Peek), menus, steps' quiet words and toasts; added-during-show ones keep their names | faded (`RpgHost.svelte:667`, `SlideView .el.secret`) | gone (today), or **new**: a numbered card / blurred in its place. No NPC stats bubble (`RpgStage.svelte:538`) and no name. The click target over it (`RpgStage.svelte:546`) opens its card; it never shows it | never: `CardSend.svelte:285` keeps `screenElements(…, true)`, which still leaves every hidden object out (a card picture is made from what viewers may keep) | no change |
| Board space, hidden | "?" and "? (secret)" (`boardgame.ts:99-109`), its 📝 notes kept off its landing buttons (`bgops.ts:126-128`), its ⚙ Buttons… behind 🫣 Peek | dashed (`BoardSpaces.svelte:122,221`) | "?" tile (today) or **new** blurred: its face (picture, mark, colour) with a blur filter. Never its name label (`BoardSpaces.svelte:53`) | spaces never reach phones | no change |
| A 🫣 Peek held or on | what it uncovers shows, and the ⚠ Viewers see this chip says so (§7) | there's no Peek: nothing is masked in two windows | — | — | — |

- **The phone protocol doesn't change.** `HostState` and `PhoneView` are untouched, so older phone pages keep working
  with nothing to do.
- **Older app versions opening a new game file**:
  - A carded or blurred object shows as gone, because `secret` is still written.
  - A blurred space shows as "?".
  - Space, item and next actions do nothing.
  - Nothing is ever shown that should be hidden. Add one Changed line to the changelog (§12).
- **Older app versions opening a new session** (a mid-game resume across versions): the reveals made in that show are
  lost, so things come back hidden. That's the safe direction; say so in the same line.

### C.6 Every feature of every part, and how it's kept

#### C.6.1 Slide items (covers), today in `stageops.ts`, `CoverRow.svelte` and `SlideView.svelte`
- Covered in play on clue, Final, slides-round and tiebreaker slides and on stage items (`coverable`:
  `ClueEditor.svelte:1012`, `FinalEditor.svelte:320`, `SlidesEditor.svelte:72`, `TiebreakerEditor.svelte:135`). Kept.
  Cards still never get covers (`SlideEditor.svelte:873,1142`).
- Looks: card (label, colour), blur (still items only), gone. Kept; "Hidden" reads "Gone".
- The card label is numbered among what it's on, and the number doesn't change as items are shown (`coverLabel`,
  `stageitems.ts:253-257`). Kept.
- A click on a covered item on the host's stage shows it (`onuncover`, `SlideView.svelte:41-44`; stage items: click
  to pick, then again). Kept.
- A menu line per item (`coverEntries`, `stageops.ts:215-237`): "👁 Show to viewers" / "🙈 Hide from viewers", then its
  looks. Kept, renamed.
- The row: one button per item, by label, `👁 ` before an open one, faded (`CoverRow.svelte:23-44`), then "✨ Show
  all" or "🙈 Hide them all again". Kept, renamed "🙈 Hidden here", `data-cover-row` kept (tests use it).
- Q shows the next in order (`stageops.ts:192-198`, `Play.svelte:6123-6130`); with nothing hidden it hints "Nothing
  hidden on stage" (today "Nothing covered on stage").
- Stage menu: "👁 Uncover next (N left) · Q", "✨ Show all (N)", "🙈 Hide them all again" (`Play.svelte:4560-4565`).
- 🏅 Ranked:
  - A single show (a click, its row button, its menu, Q) opens 🏅 Rank (`rankHook`, `stageops.ts:158`). ✨ Show all,
    Undo and Redo never do.
  - Hiding it again closes its Rank row (`Play.svelte:1594-1597`, which now reads `hiddenNow`).
  - The check before going on: "Scenario 4 uncovered, no placements given" with "🏅 Rank Scenario 4"
    (`goon.ts:2094-2105`; `rankops.ts:66-72` `unrankedCovers`). The words become "Scenario 4 shown, no placements
    given".
- Every show is one step ("Uncover an item" becomes "Show an item"; `announce` "Uncovered …" becomes "Shown …").
- `stagewords` says the words when an item is shown (`stagewords.ts:69`, keyed by what's shown). Kept.
- 💾 Keep of a changed slide keeps its covers. Kept.
- **Join spots** (`joinspot.ts:27`): the join code's corner looks for a spot with nothing viewers see. Today it skips
  only `secret` items. It asks `hiddenLook`/`hiddenNow` instead: a hidden thing whose look is gone is no obstacle (the
  code may sit there), while a card, a blurred item or a "?" space is one (viewers see it). Kept for secret RPG
  objects (gone); newly right for covered slide items, which today count as obstacles whatever their look.

#### C.6.2 RPG objects, today in `rpg.ts`, `hostops.ts`, `ObjectCard`, `RpgHost`, `RpgStage` and `actions.ts`
- The editor's Secret tick (`ObjectPanel.svelte:211-213`) and its "🤫 Secret" menu line (`ScreenEditor.svelte:101-106`)
  become the 🙈 Hidden in play select with Not hidden / Under a numbered card / Blurred / Gone, and the card's words
  and colour.
  - It is offered on every screen element, as the tick is today, not only on objects with a class.
  - The menu line becomes "🙈 Hidden in play ▸" with the four looks (proposed). `historylabel.ts:697` ("Made X
    secret") becomes "Hid X in play" / "Showed X in play".
- Hotspots, spawn points and blockers are never shown and stay out (`neverShown`, `rpg.ts:589-591`):
  - no Show or Hide in their menu (`hostops.ts:783-786`);
  - not in the row;
  - not in the Show/Hide action's object list.
- Hide works on objects that were never secret ("the bridge collapses"): `reveals[...] = false`, and the look is gone
  (no `cover`).
- Objects added during the show start hidden (`addLive`, `hostops.ts:989-994`), and keep their names in one window
  (`hiddenNames` and `nameSecret` skip `added`).
- A reveal lasts across screens and visits: the record is per world, not per screen visit. Kept.
- Clicks stay as they are:
  - a click on an object opens its card (`RpgStage` `onobject`);
  - `onuncover` is never passed to the RPG `SlideView` (`RpgStage.svelte:537`), so a click never shows it;
  - show lives in the row, the card's status line and the menus.
- The card (`ObjectCard.svelte:140-152`):
  - the status tag reads "👁 Viewers see it" / "🙈 Hidden from viewers";
  - in one window a hidden, name-secret object's card shows its alias and "Its name and buttons wait here: viewers
    see this panel." with 🫣 Peek (toggle, §7);
  - a "👁 Show to viewers" / "🙈 Hide from viewers" button joins its buttons row (today only the menu has it).
- One-window masks are kept:
  - "🙈 Hidden object N" (`hostops.ts:437-444`);
  - "N hidden objects" in the selection line and stays words (`hostops.ts:448-477`);
  - "Removed a hidden object" (`hostops.ts:484-492`);
  - Reveal/Hide button words with the alias and screen, "Show 🙈 Hidden object 1 (Start)" (`hostops.ts:543-553,
    586-593`);
  - the checklist's "a hidden object" (`rpg.ts:900-902`);
  - hint cards hushed on hidden things (`validate.ts:99, 347`).
- **Changed on purpose**: "🙈 Hidden object N" is numbered among the screen's objects made hidden (authored order), not
  among those hidden now. Today `hiddenNames` numbers from `screenElements(…, false)`, whose `secret` follows the
  reveal, so showing object 1 renumbers object 2 as 1 on stream. TOKENS-SPEC §2 has the same rule ("a mid-show reveal
  must not renumber the others"). Shown ones drop out of the list; their numbers stay with the others.
- `screenElements(st, screen, true)` keeps leaving every hidden object out. It's used for card pictures
  (`CardSend.svelte:285`), what's near the anchor (`rpg.ts:396`) and the box's catch list (`hostops.ts:427`,
  `boxCatches`).
  - A new `screenStage(st, screen, reveals)` draws the viewers' stage: hidden objects with a card or blur look are
    included, `secret` stripped, flagged hidden, so `SlideView` draws their look. Gone ones are still left out.
  - `RpgStage.svelte:309,536` use it for viewers. Its `npc-stats` bubbles (`:538`) skip hidden ones.
  - Hit targets over a carded or blurred object exist in one window (they open the card, which is masked).
- 💾 Keep: see §3.3. ✎ Edit and the live editor (`screenedit.svelte.ts`) keep the screen's own `secret`/`cover` as
  authored. A look changed mid-show is the game's edit, as today.

#### C.6.3 Board spaces, today in `boardgame.ts`, `bgops.ts`, `BoardSpaces.svelte`, `SpaceCard`, `BoardHost` and `BoardEditPanel`
- Editor (`BoardGameEditor.svelte`):
  - one space: the tick at `:1160` becomes a select, Not hidden / Hidden as ? / Hidden, blurred;
  - several spaces: the tick at `:1008-1020` keeps the mixed state, with a look select beside it;
  - the menu line `:493` "❓ Make them secret" / "👁 Not secret" becomes "🙈 Hide them in play" / "👁 Not hidden".
- ✎ Edit board in play (`BoardEditPanel.svelte:228-246`): the same select. The step's words keep "? (secret)" in one
  window.
- Looks: a "?" tile (`BoardSpaces.svelte:134-135`) or blurred. Never gone, because pieces stand on it and paths run
  through it.
- **New**: Hide on a space ("🙈 Hide from viewers"):
  - in the stage's space menu, beside Show (`Play.svelte:5380-5384`, today "👁 Reveal this space", greyed unless
    secret);
  - on its card (`SpaceCard.svelte:128`);
  - a space that was never secret hides as a "?" tile.
- Show stays on the landing row (`BoardHost.svelte:635`, "👁 Reveal space" becomes "👁 Show to viewers"), on its card
  and in its menu.
- One-window masks are kept:
  - "?" and "? (secret)" everywhere they are today (`boardgame.ts:99-109,150-153`, `bgops.ts:50-113`, `BoardHost`,
    `BoardEditPanel`, `boardedit.svelte.ts:95-110`);
  - the step's quiet words "Show ? (secret)";
  - notes kept off landing buttons (`bgops.ts:122-128`) and its 📝 (`BoardHost.svelte:637`, `SpaceCard.svelte:89`);
  - the checklist's hush (`validate.ts:105, 360`);
  - `aria-label` "? (secret)" (`BoardSpaces.svelte:129`).
  - A space hidden mid-show takes these masks from then on (safe side).
- The space's name label under it (`showName`) stays separate, and is never drawn while it's hidden.
- A click on a space on the host's stage moves focus or picks the fork, as today. It never shows it.

#### C.6.4 Actions (Show / Hide), today in `actions.ts`, `ActionListEditor.svelte` and `refs.ts`
- Target choices (`ActionListEditor.svelte:523-527`):
  - an object on this screen (today; on object and token-Spend lists in an RPG world);
  - a space on this board (new; on space lists and token Spend with a board);
  - "the next hidden thing on stage" (new, `next: true`; everywhere a Show is offered, wheel slices and dice faces
    included);
  - a hidden slide item (new, `item`): a picker grouping every covered item in the game by where it is ("Round 2 ›
    Debate › Card 3"), editor only (Q3).
- `make()` (`ActionListEditor.svelte:153-155`) and `fits()` (`:257-266`) offer Show/Hide when any target exists, not
  only `objects.length` (`:304`). Paste keeps a target that exists here, else picks again (`:277`).
- `describeAction` (`actions.ts:229-233`) says "Show Treasure (Start)", "Show Trap Door", "Show card 3", "Show the next
  hidden thing". One window's quiet words as today (alias or "a hidden object", "? (secret)").
- They stay INSTANT (`goon.ts:1765`).
- `samples.ts:183-184` (the chest the boss shows) keeps working unchanged.

#### C.6.5 Not part of this merge
- A token's "👁 Show on the plates" (TOKENS-SPEC §6).
- Hotspots, spawn points and blockers.
- The RPG avatar's 🫥 hide (`PlayerCard.svelte:416-421`).
- ⬛ Be right back (it hides the whole stage).
- The answer's 🙈 Hide answer (R).

### C.7 🫣 Peek: one panel-only unmask

A shared component `src/play/host/Peek.svelte` and a store `src/play/host/peek.svelte.ts`.

- Props: `mode: 'hold' | 'toggle'`, `bind:on`, `title`, an optional `what` for its aria-label.
- Look: "🫣 Peek", always the same words. On, it's pressed (`aria-pressed`, the `.on` look of
  `FinalControls.svelte:1068`).
- Hold: on while the pointer is down or Space/Enter is held, off on up, leave, cancel or blur (copy
  `FinalControls.svelte:552-558`).
- Toggle: off when its box closes, when its selection moves, or when pressed again. The component resets on destroy.
- It only exists in one window (`!dual`), as today's unmasks.
- **Every peek lights the ⚠ Viewers see this chip.** The store counts open peeks. `HostPanel.svelte:954`'s
  `viewersSee` adds "🫣 Peeking: viewers see what it uncovers." while the count is above 0.
  - Don't use `offerExposed` (`slots.svelte.ts:158`) for this. It needs the panel's slots context and returns silently
    without it. The store works wherever the Peek sits.
  - In one window, 👥 Players and ⚙ Buttons… are drawn over the whole host panel. Their backdrop takes `panelBox`, the
    `.play > .panel` rect (`Play.svelte:1065-1072, 7239-7245`; `panelarea.ts`), so they cover the status line and its
    chip. So while it's on, a Peek also shows a small "⚠ Viewers see this" right beside itself (`data-peek-warn`). The
    status-line chip covers the sites in the panel's own rows: the Final, notes, an object's card, 🤫 Send a card and ✎
    Edit board's side.

| Site | Today | Becomes | Why |
|---|---|---|---|
| 👥 Players card, 🔒 tokens and stats (`PlayerCard.svelte:99-102, 423-431`) | "👁 Show secrets" / "🙈 Hide secrets", on until the window closes | **hold** | the owner's default; ± and ✎ Set… work masked ("± still work, unseen", `:357`) |
| An object's card (`ObjectCard.svelte:57-60, 146-152`) | "👁 Show", one way, no Hide | **toggle**, off when the card closes or another opens | its buttons are what's behind the mask, so the host must click them |
| 🤫 Send a card's words (`CardSend.svelte:306-311, 681-688`) | "👁 Show" / "🙈 Hide", off once sent | **toggle**, off when the box closes or the card is sent | typing |
| ✎ Edit board, a hidden space's name box (`BoardEditPanel.svelte:55-60, 205-211`) | "👁 Show" / "🙈 Hide", off when the selection moves | **toggle**, same lifetime | typing |
| ⚙ Buttons… of a hidden space (`BoardSpaceButtons.svelte:51, 83-86`) | "👁 Show its buttons", no way back | **toggle**, off when the box closes, and pressing it again hides | an editor |
| The Final's wagers (`FinalControls.svelte:149, 545-559`) | "👁", held | **hold**, visible "🫣 Peek"; aria-label "Hold to see the wagers you typed (🫣 Peek)" | already held. The aria-label keeps its first words, so `/Hold to see the wagers/` in `hosting.mjs:862`, `rounds.mjs:521` and `stream.mjs:2602` still matches |
| A "❓ Ask a question" action's Answer in ⚙ Buttons… / ✎ Edit board (`ActionListEditor.svelte:480`), masked "••••" by D0 (phase 0) | "••••", no unmask (D0) | **toggle**, off when the row loses focus or the box closes | typing; Part 4.1 and Part 5 phase 1 |
| **New**: waiting 📝 host notes (✍ clue before its answer, the Final before its answer; `HostPanel.svelte:1605-1609, 1620-1623`, `hostnotes.ts:11`) | nothing shows, and there's no way to read them | **hold**: "📝 🫣 Peek" where the notes would be | round 2 #4 asked for "a hold-to-peek (item 15)"; the bug fix (3fdeda53) landed without one |

- Wording that points at the old buttons changes:
  - `PlayerCard.svelte:303, 348, 358` "👁 Show secrets shows it" becomes "🫣 Peek shows it".
  - `PlayerCard.svelte:452` and `playermenu.ts:412`: "(👁 Show secrets in 👥 Players says what it does)" becomes
    "(🫣 Peek in 👥 Players says what it does)".
  - `CardSend.svelte:779` "(👁 Show shows it to them too)" becomes "(🫣 Peek shows it to them too)".
  - The `FinalControls.svelte:145` ⚠ text "hold 👁" becomes "hold 🫣 Peek".
  - `BoardSpaceButtons.svelte:4`, `BoardEditPanel.svelte:5` and the TOKENS-SPEC §2 quote.
- Not a C3 site: the 📱 pop-up's "••••" join code. Round 2 #2 approved a hold-to-peek there, which the bug fix in main
  left out (`SPEC.md:822`: "no peek: it would be on stream"); A14 adds it only on the owner's yes (Part 6 Q5).

### C.8 ⬛ Be right back / ▶ Back on (K, B)

- Fixed bar (`HostPanel.svelte:2457-2465`): "⬛ Be right back" `K` / "▶ Back on" `K`. Its class `cover-toggle`, `on`
  look and `aria-pressed` are kept.
  - Tooltip: "K: viewers see only your “<the card's words>” card" / "K: viewers see the game again". The card's words
    are `stream.coverText` or "Be right back", which also does round 2 N30's cheap half.
- Stage menu (`Play.svelte:3586, 4855`): "⬛ Be right back · K" / "▶ Back on · K".
- The status chip `HostPanel.svelte:1667` "⬛ Viewers see the cover" becomes "⬛ Viewers see “<words>”".
- Other text: `App.svelte:1433` "(⬛ Cover)", `PhoneChip.svelte:162` "(⬛ Cover)", `hostkeys.ts:74` ("Cover: …"
  becomes "Be right back: … (again: back on)"), `stagemenu.ts:9`, and the code comments at `buzz.ts:1145,1167`,
  `buzzproto.ts:325`, `phones.svelte.ts:632,777`, `CuePlayer.svelte:5,27`, `Play.svelte:1101,2152`,
  `HostPanel.svelte:381,3220,3353,3378,3433,3904`.
- The behaviour doesn't change: the countdown, media, buzzers and the phones' "Paused" hold under it, and resume comes
  back covered (`persist.ts:28`).
- **Width** (`HostPanel.svelte:3353-3440`). ⬛ is one of two buttons that keep their words at every width ("🚪 Exit
  and ⬛ Cover in words", `:3432-3434`). "Be right back" is about 60px wider than "Cover".
  - Put "Be right back" / "Back on" in a `.txt` span, so they go to sign-only where the others do: under 940px with a
    mouse, and on a phone on its side. Keep `aria-label` "Be right back (K)" / "Back on (K)".
  - Re-measure: `touchsize.mjs:136` ("all signs but ⬛ Cover and 🚪 Exit") and the 1040px `❔ Help` rule's comment
    ("with ▶ Uncover…", `:3353`). If one line no longer fits at 1008–1040px with a mouse, move that breakpoint up.
  - The stage never changes size; only the bar's line may.

### C.9 ⛶ Stage only (H)

- `HostPanel.svelte:2466`: `⛶ <span class="txt">Stage only</span>`, title "H: your controls go away; in one window
  viewers see only the stage".
- Behaviour unchanged (`Play.svelte:579, 999-1028`): the first-time note "Press H to bring the controls back" stays.
- `hostkeys.ts:100` "Hide / show the host controls" becomes "⛶ Stage only: your controls go away (again: they come
  back)".
- `SPEC.md:894,914,980,1073` and `hosting.md:121`.
- Width: "Stage only" is 2 letters longer than "Hide". It's one of the three a touch screen keeps in words
  (`HostPanel.svelte:3377-3380`); re-measure `touchsize.mjs:175-177`.

### C.10 Keys

| Key | Today | After |
|---|---|---|
| Q | uncover the next covered item (the slide's, then the stage's own) | 👁 Uncover next: the next in the 🙈 Hidden here row, which on an RPG screen is the followed screen's hidden objects (row order), then the stage's own items. Board spaces aren't in Q (no row on boards, per the concept). The hint is "Nothing hidden on stage". Alt+Q stays the RPG pad's ↖ (`Play.svelte:4114-4120, 5877-5878`) |
| Shift+Q | 🏅 Rank | unchanged |
| K, B | ⬛ Cover | ⬛ Be right back / ▶ Back on, same toggle |
| H | 🙈 Hide controls | ⛶ Stage only, same toggle |

- Update `hostkeys.ts:74,100,199`, `docs/keyboard-shortcuts.md:92` (and its K and H rows), and `keylist.ts` RENAMED:
  - `['⬛ Be right back', '⬛ Cover']`, `['▶ Back on', '▶ Uncover']`
  - `['⛶ Stage only', '🙈 Hide']`
  - `['🫣 Peek', '👁 Show secrets']`
  - `['🙈 Hidden here', '🙈 Covered']`, `['✨ Show all', '✨ Uncover all']`
  - `['👁 Show to viewers', '👁 Reveal to viewers']`, `['👁 Show to viewers', '👁 Reveal space']`

- One `WHAT_MOVED` line each (`whatmoved.svelte.ts`) for:
  - the bar's two renames (and update the existing bar line, which lists "⬛ Cover 🙈 Hide");
  - Peek;
  - the one Show/Hide with the Hidden here row and Q on RPG screens;
  - Hide on board spaces.

### C.11 Tests

#### Existing tests that assert the old behaviour (update them)
- **Unit**:
  - `stageops.test.ts` (uncoverAll/uncoverNext/coverAll counts);
  - `stageitems.test.ts`, `session.test.ts`, `ops.test.ts`, `partnersides.test.ts`, `hoverreveal.test.ts`,
    `goon.test.ts`, `rankops.test.ts`, which use `session.uncovered`;
  - `migrate.test.ts` (uncovered fixtures);
  - `hostops.test.ts` ("Reveal to viewers", "Hide from viewers", "Hidden object");
  - `bgops.test.ts` ("Reveal space");
  - `boardgame.test.ts`, `boardedit.test.ts`, `timeline.test.ts` ("? (secret)" stays: check only);
  - `playermenu.test.ts:264` ("👁 Show secrets");
  - `visibility.guard.test.ts:46` (ALLOWED note);
  - `stagemenu.test.ts` ("⬛ Cover the screen");
  - `buzz.test.ts:1570` (describe title; `questionText`'s new argument);
  - `actions.test.ts` (describeAction "Reveal"), `refs.test.ts`, `roundcopy.test.ts`, `rpg.test.ts` (keep-screen
    secret), `validate.test.ts`, `toolset.test.ts` (capture/restore);
  - `whatmoved.svelte.test.ts`, `keylist.test.ts`.
- **e2e**:
  - `stageitems.mjs:349-389` (Q, the row's labels `['1','2','3','✨ Uncover all']`);
  - `ranking.mjs:159,176` (row title "🙈 Covered", "Ranked when uncovered" wording);
  - `placeditems.mjs:240`;
  - `rpg.mjs:1241-1260` ("Reveal 🙈 Hidden object 1 (Start)"), `:1685,1694` ("Secret (hidden until revealed)"),
    `:1851,1861-1865,2031` ("👁 Reveal to viewers", "🙈 Hidden object 2", the masked card's "👁 Show");
  - `boardedit.mjs:4,86,451-484` ("👁 Show its buttons", "👁 Show", "👁 Reveal space");
  - `counters.mjs:224` ("👁 Show secrets");
  - `cardsend.mjs:303,729-734` ("👁 Show" / "🙈 Hide");
  - `hosting.mjs:166,177,862`, `partnerplay.mjs:367` ("⬛ Cover the screen · K");
  - `playhistory.mjs:451-455` ("▶ Uncover");
  - `hostlayout.mjs:245-298` ("🙈 Hide");
  - `touchsize.mjs:136,175-177` (`/^🙈/` becomes `/^⛶/`; the "⬛ Cover" comment);
  - `rounds.mjs:521`, `stream.mjs:2602` (the Final's peek);
  - comment-only mentions of ⬛ Cover in `audio.mjs`, `autosend.mjs`, `buzzerlive.mjs`, `buzzerroom.mjs`, `rpg.mjs:664`
    and `stream.mjs:1230,1418,1428`.

#### New tests
- `src/lib/hidden.test.ts`:
  - keys per kind;
  - `startsHidden` and `hiddenNow` for each kind, and for neverShown;
  - `setShown` deletes an entry equal to the authored state;
  - Hide on a never-secret object and space;
  - row order and `showNext` across the slide, a split RPG screen and stage items;
  - stable "🙈 Hidden object N" numbering across a show;
  - quiet words never name a secret thing.
- `migrate.test.ts`:
  - a mid-show golden with `uncovered`, an object `shown: true` on a secret one, `shown: false` on a plain one,
    `revealed` on a board, and Undo/Redo snapshots of each kind;
  - load, then Undo and Redo through every one;
  - idempotent on a second pass;
  - an unreadable snapshot is trimmed with `UNDO_STARTS`.
- `toolset.test.ts`: a Show step keeps only its slice. A move's Undo leaves reveals alone. A step under way
  (`openSteps`) picks up a slice changed meanwhile.
- `hidden.guard.test.ts` (§4).
- `actions.test.ts`: Show/Hide of a space, an item and next; describe and quiet words. `refs.test.ts`: a deleted space
  or item.
- `peek.svelte.test.ts`: the count goes up and down with hold and toggle, and resets on destroy.
- **e2e** (this machine runs `stageitems`, `boardedit`, `counters` and `cardsend`; `rpg.mjs` and the phone files fail
  here at baseline, so CI confirms them):
  - `stageitems.mjs`: the row "🙈 Hidden here", Q "👁 Uncover next", "✨ Show all", a reload mid-show keeps what's
    shown.
  - `rpg.mjs`: a carded object (viewers see the card, the audience window has no name or bubble, a click opens its
    card); the row and Q on an RPG screen; an action "Show the next hidden thing" on a dice face.
  - `boardedit.mjs`: a blurred space (viewers see the blur, no name); 🙈 Hide from viewers on a plain space, then Ctrl+Z;
    ⚙ Buttons… 🫣 Peek toggles both ways.
  - `counters.mjs`: 🫣 Peek held in 👥 Players shows a 🔒 token's count, and its own `[data-peek-warn]` "⚠ Viewers see
    this" is visible (`isVisible`, not just in the DOM) while held; release masks it again.
  - `stream.mjs` or `hosting.mjs`: the waiting ✍ notes' 🫣 Peek; "⬛ Be right back" tooltip quotes custom words.

### C.12 Docs

- `docs/SPEC.md`:
  - the model block at `:193-197` and `:254` (`reveals`, the new fields);
  - the editor at `:495-500`;
  - the stage menu at `:1253-1259`;
  - stage items and covers at `:1321, 1350-1379`;
  - board spaces at `:1386, 1403`;
  - RPG objects at `:1429, 1446, 1465`;
  - undo parts at `:1810`;
  - 🏅 at `:1845-1846`;
  - §6.2's one-window rules (`:1036`, Show secrets becomes 🫣 Peek; add "every peek lights ⚠");
  - H at `:894, 914, 980, 1073`;
  - K wording at `:817`.
- `docs/GAMES-MAKER-SPEC.md`: the RPG Secret flag, board secret spaces and the reveal/hide action.
- `docs/hosting.md`:
  - `:71, 597` (Show secrets);
  - `:121` (the bar);
  - `:230-256` (covered items, Q, ✨, 🏅);
  - `:415` (⬛ Cover);
  - the RPG and board-game sections on secrets.
- `docs/keyboard-shortcuts.md` Q, K and H rows. `docs/making-games.md`: the Hidden in play setting for slides, screens
  and spaces.
- `docs/TOKENS-SPEC.md` §2: the "(👁 Show secrets in 👥 Players says what it does)" quote.
- `src/play/hostkeys.ts`, `src/lib/keylist.ts` and `src/play/whatmoved.svelte.ts` (§10).
- `CHANGELOG.md`, one line per step (below), plus a Changed line: "Older versions of the app show a carded or blurred
  RPG object as gone and a blurred space as “?”, and forget what you showed during a show when they resume it."

### C.13 Build steps

Each step lands on `main` by itself, with its tests, `npm run format`, a changelog line under `## Unreleased`, and a
title `Area: what changed, in plain words`. The renames and Peek come first, since they need no model change.

1. **C1** · *[Owns the rename and its tooltip; J8 keeps the rest (Part 4.1).]* **Bar: ⬛ Cover is "⬛ Be right back" / "▶ Back on", its tooltip quotes the card's words** (§8). `HostPanel`,
   `Play.svelte` stage menu, chip, hostkeys, RENAMED, WHAT_MOVED, width rules. Tests: stagemenu, hosting, partnerplay,
   playhistory, touchsize, hostlayout. *Changed: The ⬛ Cover button is ⬛ Be right back (▶ Back on while it's up);
   K and B still work.*
2. **C2** · *[Owns ⛶ Stage only; J9 is dropped.]* **Bar: 🙈 Hide is "⛶ Stage only"** (§9). *Changed: H's button is ⛶ Stage only, so 🙈 means only "viewers stop
   seeing this".*
3. **C3** · **Peek: one 🫣 Peek for every panel-only unmask** (§7). Add `Peek.svelte` and `peek.svelte.ts`, then replace the
   six sites and D0's answer field (C.7's table). Add the ⚠ chip line. *Changed: In one window, 👁 Show secrets, 👁 Show its buttons, a card's 👁 Show and
   the Final's 👁 are one 🫣 Peek: held to see, or on until the box closes where you type, and the ⚠ Viewers see this
   chip lights while it's on.*
4. **C4** · **Notes: in one window, waiting host notes have a 🫣 Peek** (§7, last row). *Added: …hold 🫣 Peek to read a ✍
   clue's or the Final's notes before the answer is up.*
5. **C5** · **Hidden: one record of what the host has shown, old shows migrated** (§3.2 and §4). Add `hidden.ts`, point every
   reader at it, and add `hidden.guard.test.ts`. Add `reveals`, the slice capture, and `revealsFromParts` with the
   action-log conversion. Drop `uncovered` from PARTS; the three old fields stay in the types as legacy. Nothing
   changes on screen. Docs: SPEC.md's model and undo parts. *Changed: A show saved by an older version keeps what
   you'd shown, and Undo still works through it, when it's resumed.*
6. **C6** · **Hidden: one 👁 Show to viewers / 🙈 Hide from viewers in every menu and card** (§2, §6). Relabel objects and
   spaces, add the card's button, and fix stable hidden-object numbers. Docs: hosting.md, SPEC.md's RPG and board
   parts. *Changed: Revealing and hiding is 👁 Show to viewers / 🙈 Hide from viewers everywhere (objects, spaces,
   pictures), and a hidden object's number no longer changes when another is shown.*
7. **C7** · **Board game: 🙈 Hide from viewers on any space** (§6.3, new). *Added: A board space can be hidden again, or hidden
   mid-show, from its menu or its card.*
8. **C8** · **Hidden here: the row and Q work on RPG screens** (§6.1, §6.2, §10). Rename the row and the ✨ / Q labels; add RPG
   objects to `hiddenRow`. Docs: keyboard-shortcuts.md's Q row, hosting.md. *Changed: 🙈 Covered is 🙈 Hidden here,
   and on an RPG screen it lists the hidden objects; Q shows the next one there too.*
9. **C9** · **Editor: one 🙈 Hidden in play setting for slide items and screen objects, with card and blur for objects**
   (§3.1, §6.2). `coverable="screen"`, `ObjectPanel`, the `ScreenEditor` menu, `screenStage`, `RpgStage`. Docs:
   making-games.md, GAMES-MAKER-SPEC.md. *Added: RPG objects can be hidden under a numbered card or blurred, as slide
   pictures can.* Plus the Changed line about older versions (§12).
10. **C10** · **Board game: a space can be hidden as ? or blurred** (`hiddenLook`, §6.3). Docs: making-games.md. *Added: A
    secret board space can be blurred for viewers instead of a “?”.*
11. **C11** · **Actions: 👁 Show to viewers / 🙈 Hide from viewers can aim at a space or the next hidden thing on stage** (§6.4,
    targets space and next). Docs: GAMES-MAKER-SPEC.md's actions. *Added: A button can show or hide a board space, or
    the next hidden thing on stage, so a wheel slice or a dice face can show the next card.*
12. **C12** · *[Approved with concept merge 3 ("Reveal/Hide can target any slide item"); built unless the owner says no: Part 6 Q13.]* **Actions: …or at one hidden slide item** (§6.4, `item`; Q3). *Added: A button can show or hide one covered
    picture or text box on a slide.*
13. **C13** · **🏅: the "shown, no placements given" check on a board game's Next turn ▶, and a note in RPG rounds** (Q2). Docs:
    hosting.md's 🏅 part. *Changed: In a board game, Next turn ▶ asks first when a 🏅 ranked card was shown and nobody
    was placed on it.*

Each step updates its own docs (§12 lists them) in the same commit. Steps 1–4 can go in any order. Step 5 comes
before 6–13. Step 9 comes before 12's picker labels. Step 11 is independent of 9–10.

## Area D. One Question

Concept merge #4: a board clue, an "Ask a question" pop-up and the tiebreaker become one Question with shared
parts and one editor; the Final shares the editor parts. It also builds round 2 #12 (a pop-up judged like a clue), #13
(one auto-start rule for the countdown), decision 5 (the tiebreaker's U arms only the tied phones) and decision 11 (no ⏱️
box on slides). It's the largest merge and lands last (Part 5, phase 15), except D0, a leak fixed first.

### D.2 The concept and its words

A **Question** is: question slides (the first, then more), an answer slide, 📝 host notes, a ⏱️ countdown, ✍ Everyone
answers with its multiple choices, 🤫 cards, a 🎁 reward and "no answer". One **place** uses a Question and adds its own
parts:

| Place | What it adds | Where it lives |
|---|---|---|
| **Tile** (board clue) | the board: Type (Standard, ⭐ Daily Double, 🎡 Wheel, 🎲 Dice, 🤝 Partner clue), Value from the row, Tile shows / 🖼️ Tile image, ⬚ Empty tile, No answer, 🚫 No Pass, 🎁 inheriting from the category, then the row | `Clue` (`src/lib/model.ts:668-722`) |
| **Tiebreaker** | tie-only judging: exactly one winner among the tied, no points (Amount starts at 0), only the tied players' phones | `Game.tiebreaker` (`model.ts:659-666`, `:1033`) |
| **"Ask a question" pop-up** | shown as a pop-up over whatever is on air: Worth (the Amount box's number), "only this turn" judging, Who answers | `Action` `do: 'question'` (`model.ts:1725`) |
| **Final** (shares editor parts only) | wagers, reveals, its own type | `FinalRound` (`model.ts:937-967`) |

On-screen words. These exist today and keep their exact spelling:

- Editor: "❓ Ask a question" (the action's kind, `src/editor/rpg/ActionListEditor.svelte:107`), "Ask the question"
  (its button, `src/lib/actions.ts:216`), "Worth", "Edit slides…", "✍ Everyone answers (in secret, on their phones)",
  "⏱️ Countdown (s)", "🎁 Gives…", "Question", "Answer (hidden until revealed)", "Include a tiebreaker clue",
  "＋ Add tiebreaker (optional)", "Tiebreaker clue".
- Play: "🖼️ Question" (the pop-up's box head, `src/play/host/ToolsControls.svelte:420`), "worth 100", "👁 Reveal answer",
  "🙈 Hide answer", "✕ Close", "Next ▶", "❓ Tiebreaker clue", "Who won?", "🏆 Ann won", "🏆 Ann" (the row's buttons),
  "± Also give points…", "↩ Back to results", "🔔 Open the buzzers" (U), "↺ Reset buzzers" (0), "Tiebreaker!" (phones).

New words (this spec):

- **Proposed:** the pop-up's editor button "✎ Question…" replaces "Edit slides…". Its dialog is titled "❓ Question" with the
  question's first words after it.
- "Who answers": "Whoever set it off" or "Everyone". It is a select on the pop-up's row and in its dialog.
- **Proposed (no report names them; the owner may reword):** the pop-up's box head becomes "❓ {from}: question" (for
  example "❓ Riddle cat: question"), and its 📜 Log reason is "{from} · question". Today the box says "🖼️ Question" and the Log says "Adjustment" (`src/play/Play.svelte:1450`).
  A plain pop-up slide keeps "🖼️ Pop-up slide".
- Tiebreaker on phones: tied seats see "Tiebreaker!", with the small line "Buzz when it lights up" or "Type your answer".
  Everyone else sees "Tiebreaker!", with the small line "{Ann and Bob} are tied for first".
- Tiebreaker ✘: "✘ Wrong" (a 0 mark, as a Daily Double wagered at 0 is logged today: `src/lib/session.ts:746-760`
  logZero).

### D.3 Model changes (`src/lib/model.ts`)

#### D.3.1 One set of question parts

```ts
/** What every Question has, wherever it's asked (a tile, the tiebreaker, an "Ask a question" pop-up). */
export interface QuestionParts {
  extraSlides?: ExtraSlide[];
  hostNotes?: string;
  timerSeconds?: number | null;
  everyone?: boolean;          // ✍ Everyone answers
  choices?: Choice[];          // ✍ multiple choice (kept when ✍ is off, unused then)
  cards?: ClueCard[];          // 🤫 cards
  onRight?: Action[] | null;   // 🎁 (rewards only: isRewardAction, model.ts:2122)
}
```

- `Clue extends QuestionParts`. Its fields move into the shared interface **with the same names**, so no saved tile
  changes.
- `Tiebreaker extends Pick<QuestionParts, 'extraSlides' | 'hostNotes' | 'timerSeconds' | 'everyone' | 'choices'>`.
  No 🎁 and no 🤫 on the tiebreaker (open questions Q6 and Q5). It keeps `questionSlide` and `answerSlide`.
- The action keeps its own slide names and gains the parts beside them:
  `{ do: 'question'; question: Slide; answer: Slide; value?: number; answers?: 'trigger' } & QuestionParts`.
  - Renaming `question`/`answer` to `questionSlide`/`answerSlide` was rejected. An older build opening a newer file
    would crash in `actions.ts:384-392` (`JSON.parse(JSON.stringify(a.question))` of undefined) and in `find.ts:31-32`,
    `usage.ts:170` and `listedit.ts:40-43`. Fields added beside them are ignored by an older build, which plays the
    question as today's bare pop-up.
  - `answers: 'trigger'` is "Who answers: Whoever set it off". Left out means "Everyone", which is what an out-loud
    pop-up means today.
- `FinalRound` is unchanged. It already has `extraSlides`, `cards`, `choices`, `hostNotes`, `timerSeconds` and its own
  `phoneAnswersOff` (`model.ts:937-967`). It shares the editor parts (§6.4), not the type.
- A helper `questionOf(place)` returns `{ questionSlide, extraSlides, answerSlide, parts }` for any place: a tile, the
  tiebreaker, an action (mapping `question`→`questionSlide`), or `session.asked`. `slidesOnShow`
  (`src/lib/session.ts:664-669`), `questionSlides` (`model.ts:2031`) and `slidesOfClue` (`:2036`) read through it.

#### D.3.2 Repair (`repairGame`), detected by shape and idempotent; no `GAME_VERSION` bump

- A question action's slides are repaired as any slide is (`repairSlide`). They aren't repaired today: the action
  lists are walked only for sound cues (`model.ts:3154-3172`) and rewards (`:2606-2630`).
- On the action and the tiebreaker, the parts are repaired with the clue's own rules: `repairExtraSlides`
  (`model.ts:2656`, as the tiebreaker already is at `:3023-3028`), choices with the clue's choice repair (2 to
  CHOICES_MAX, at most one `right`), `timerSeconds` as `clueCountdown` reads it, `onRight` with the reward repair
  (`:2606`), and `answers` dropped unless it is `'trigger'`.
- `actionListsIn` (`model.ts:2416-2434`) and every walker of action lists (`refs.ts` allActions, `usage.ts:170`,
  `find.ts:26-32`, `historylabel.ts:160-162`, `listedit.ts:36-46` copyActions) learn the new parts:
  - copies get fresh ids for `extraSlides`, `choices` and `cards`;
  - Find searches the notes, the choices and the extra slides;
  - usage counts the media in the extra slides and the cards;
  - refs follow the 🎁 reward's tokens (so deleting a token warns, as it does for a tile's reward).

#### D.3.3 Session (`Session`, `model.ts:1380-1590`)

```ts
/** The "Ask a question" pop-up up now: saved, so a reload keeps it and Undo can take it back. */
asked?: AskedQuestion | null;
/** When the tiebreaker last opened (Date.now()): its answer round and its marks are this play's only. */
tbAt?: number;

export interface AskedQuestion {
  id: Id;                 // this firing: its answer round `ask:<id>` and its score-log tag
  at: number;             // when it came up (points since count for it, as overlay.at does today, live.ts:178-179)
  round: number;          // the round it was asked in (leaving the round puts it away)
  from: string;           // what asked it ("Riddle cat", "Space 5"), for the host
  quiet?: string;         // `from` in one window's words (a secret space not revealed yet: "? (secret)")
  q: { questionSlide: Slide; answerSlide: Slide } & QuestionParts; // a frozen copy, as actions.ts:384-392 copies the slides
  value?: number;
  who?: Id[];             // Who answers: whoever set it off (left out: everyone)
  turn?: string;          // the board-game turn it came up on (today popupTurn, src/play/host/midgame.svelte.ts:69)
  slide?: number;         // its question slide on screen
  revealed?: boolean;
  roundId?: string;       // the answer round's id on the wire (answerRoundId of `ask:<id>`); not Session.answerKey
}
/** 🎁 The reward lists of questions asked this show, by firing id: what a later Change to ✔, Redo or Give to… reads
 *  once the pop-up is put away (only for those with a reward; never pruned during the show, never sent to viewers). */
askRewards?: Record<Id, Action[]>;
```

- `asked` goes into the steps' `HOST` list (`src/lib/toolset.ts:977-988`), not `PARTS`: `restore` writes a `PARTS`
  key back as `v ?? {}` (`toolset.ts:1063-1070`), which would turn a closed pop-up into a truthy `{}`, while `HOST` keys
  come back as `v ?? undefined` (`:1071`). Pressing "Ask the question" is one step, so Ctrl+Z takes the pop-up away. Revealing it is not a step, the same as a tile's reveal (`toolset.ts:1541-1544`: only
  the Final's reveal is logged).
- `tbAt` is set by `startTiebreaker` (`session.ts:1863-1868`). Each play of the tiebreaker gets its own answer round
  (`tb@<tbAt>`) and score-log tag (`tb:<tbAt>`), as `partnerAnswerId` (`src/lib/buzz.ts:911`) and `finalTag`
  (`session.ts:1349-1351`) do.
- `forViewers` (`session.ts:1560-1588`) leaves `asked` as it is. The audience window already gets the pop-up's answer
  slide today, inside `live.overlay` (`live.ts:170-180`). Its typed answers live in `session.remote.answers`, which
  viewers never get, as now.
- **Where typed answers live.** A pop-up's and the tiebreaker's phone answers live in `session.remote.answers`, as a ✍
  clue's do (`model.ts:1567-1569`), under their own round id. `roomAnswer` (`src/play/host/phones.svelte.ts:406-438`)
  takes them through the new asks in `phoneAnswerAsk` (`:395-403`). Only one answer round is open at a time (Q9), so a
  pop-up never takes the slot of an open ✍ tile. Starting a new room mid-question carries them along, since
  `newRoomRemote` (`src/play/host/newroom.ts:15-17`) keeps `remote.answers` whatever its id (the ✍ fix `fdc1c97e`); its
  comment, which says "Only the open ✍ clue's answers", is reworded, and `newroom.test.ts` gains a pop-up and a
  tiebreaker case.
- `remote.buzz.clue` (`model.ts:1566`) takes `'tb'` for the tiebreaker, so a reload during the tiebreaker keeps who is
  answering and who missed.
- Migration, `migrateSession`: nothing old needs converting.
  - Question pop-ups were never saved: `keptOverlay` keeps only a wheel or dice (`src/App.svelte:559-563`).
  - An old session paused in the tiebreaker has no `tbAt`, so its tag is `tb` and its round is `answerRoundId(session,
    'tb')`.
  - Old score events from pop-ups keep their reason "Adjustment" and no `clueId`.

#### D.3.4 What `live.overlay` keeps

The `popup` overlay with `answer` (`live.ts:170-180`) is **retired**. A question lives in `session.asked`, and the stage
draws it as a layer of its own. A plain pop-up slide (`do: 'popup'`) stays a `live.overlay` of kind `popup` with no
`answer`, as the merge requires ("a plain pop-up with no answer stays a plain pop-up, not a Question").

- A tool opened over a question (a wheel, the dice, the scores `S`, a sheet) goes over it. Putting the tool away shows
  the question again. Today the tool replaces it, and the scores keep it under `under` (`live.ts:163-166`).
- One question at a time. A second "Ask the question" while one is up doesn't replace it. It says "A question is up:
  judge it, then Next ▶ or ✕ Close" (`runAction`, `actions.ts:382`). This is the guard the merge asks for: a reward
  list can't start a question anyway, since rewards hold only tokens (`isRewardAction`, `model.ts:2122`).

### D.4 Who sees what

#### D.4.1 The host panel in one window (on stream)

| Thing | Rule |
|---|---|
| Pop-up box head | "❓ {quiet ?? from}: question", plus "worth {value}". Never the answer. |
| Pop-up's answer | Shown only after 👁 Reveal answer, as today (`HostInfo.svelte:162-165` shows it in two windows only). |
| 📝 Notes (any Question) | They wait while players type (§5.6). Otherwise they show at once in the status line, as a clue's do (`HostPanel.svelte:1606`). |
| ✍ typed answers | `AnswersHost` rules (`src/play/host/AnswersHost.svelte:1-9`): who has answered only, then the words once the answer is up. The tiebreaker and the pop-up use them unchanged. |
| Choices | Letters and counts only after the answer is up, as on a ✍ clue. |
| Editor mid-show | ✎ Edit board's space buttons (`src/play/boardgame/BoardSpaceButtons.svelte:91-93`) mount `ActionListEditor` during play (the only place in `src/play` that does), and its question row shows the **Answer** text in an input (`ActionListEditor.svelte:479`). Read from the code, not run: in one window that puts the answer on stream for any space that isn't secret (a secret one waits for "👁 Show its buttons", `BoardSpaceButtons.svelte:86`). This is a **pre-existing leak**, fixed first (step 0). In one window the row's Answer, the dialog's answer tab, the ✔ on a choice and the notes show "••••", behind 🫣 Peek once round 2 #15 lands. |
| Secret space name | `from` is said as `quiet` (`AskedQuestion.quiet`), as `ActionEvent.quiet` does (`model.ts:1755-1760`). |

#### D.4.2 The stage

- The pop-up question is drawn with the clue's band. `AudienceView.svelte:459-478`'s `onSlide` gains `!!session.asked`,
  so the countdown (z 45) and the answering pill never cover its first line. Today the overlay sits at z 40 under the
  countdown (`src/play/tools/ToolOverlay.svelte:83-86`). This is round 2 item 12's first half.
- In a board game the band carries the turn player's pill (round 2 item 12).
- The pop-up's several slides show slide pips ("● ○"), as the tiebreaker's do (`AudienceView.svelte:1182-1200`).
- The stage keeps its size: the band moves the slide down inside the stage, as a clue's does.

#### D.4.3 Phones (`src/lib/buzz.ts`)

| Moment | What the room gets (existing fields only) |
|---|---|
| Tiebreaker, buzz-in | `phase: 'armed'` with `lockedOut` = every seat not tied (as a partner steal opens them: `stealArm`, `src/play/Play.svelte:1831`, over `buzzArm`, `buzz.ts:223-229`); `clue: { text, caption: 'Tiebreaker' }`; status with `seats` = the tied (§2 words). No `off`. |
| Tiebreaker, ✍ | `answers`: a `tiebreakerAnswerAsk` with seats = the tied only, open until the answer is up; `choices` as `everyoneAnswerAsk` sends them (`buzz.ts:836-858`). |
| Pop-up, ✍ | `answers`: an `askedAnswerAsk` with seats = `asked.who` or every player; `clue: { text, caption: '{quiet ?? from} · {worth}' }`. Only in `board`, `rpg`, `boardgame` and `slides` phases. A pop-up over an open clue, the Final or the tiebreaker plays out loud (Q9). |
| Pop-up, out loud | Nothing new: the status line as the phase has it. |
| Results | Typed answers' verdicts come back through `AnswerAsk.seats[].verdict/closed`, from `lastVerdicts` read by the new tag. The big "Your result" is merge 5's (§11). |

- The question text is always `questionText(slide, session.uncovered)`, never a covered item (merge 3's rule).
- **Older phone pages** get only fields they read today: `clue`, `answers`, `lockedOut`, `status`, `phase`. A non-tied
  seat in the tiebreaker is `lockedOut`, and an older page draws that as "Wait · You’ve had your go on this one"
  (`buzzer/phone/lines.ts:79-82`, `buzzer/phone/main.ts:1984-1986`). That wording is wrong but harmless for a release.
- A later step (step 12) adds an optional `HostState.notIn?: Id[]`. The room passes it on as `you.notIn`, and a new page
  says "You’re not in this one" (the words already at `main.ts:1811`). This needs the buzzer server deployed again, and
  its changelog line says so, as the 🔒 tokens fix did (commit `3af0c155`).
- **Older rooms** need nothing new. The answer rounds' ids are any string up to 100 characters (`buzz.ts:825-829`). The
  room refuses a locked-out seat's buzz (`buzzer/src/room.ts:1627`: `if (st.lockedOut.includes(seatId) …) return
  result('locked')`), as it does for a clue's misses today.

### D.5 Every feature of every part, and how it is kept

#### D.5.1 Tile (board clue)

Nothing a tile does changes. The list below is so each step can check that it isn't touched.

| Feature | Code | Kept how |
|---|---|---|
| Value from the row, blank inherits | `ClueEditor.svelte:740-752`, `session.ts` clueValue | Unchanged |
| 🎁 inherits clue → category → row | `model.ts:2129` clueOnRight; `session.ts:1938-1950` rewardDue | rewardDue gains a branch for `ask:` tags; a tile is unchanged |
| Type: ⭐ Daily Double, 🎡/🎲 tool tiles, 🤝 partner | `ClueEditor.svelte:633-643` | Tile-only fields, hidden on other places |
| ✍ Everyone answers + choices | `ClueEditor.svelte:712-722`, `:842-845`; `buzz.ts:836-858` | The shared `QuestionOptions` part draws them; same model |
| 🚫 No Pass, No answer, ⬚ Empty, Tile shows / 🖼️ | `ClueEditor.svelte:690-738`, `:793-829` | Tile-only |
| ⏱️ Countdown (s) | `ClueEditor.svelte:778-792` | Shared part |
| 🤫 cards with Goes to | `CardBar.svelte`, `ClueEditor.svelte:984-995` | Unchanged; shared with the Final as today |
| Notes wait on a ✍ clue | `hostnotes.ts:11-15` | Becomes the general "while players type" rule (§5.6) |
| Answer round per clue, kept on reopen | `buzz.ts:825-829` | Unchanged |

#### D.5.2 "Ask a question" pop-up

| Feature today | Code | Kept how |
|---|---|---|
| The editable Amount box takes its value when it opens | `midgame.svelte.ts:73-80` | Kept, keyed by `asked.id` instead of the overlay nonce |
| "Only this turn" judging: Enter judges it only on the turn it came up | `midgame.svelte.ts:211` (`popupTurn === bgAmountKey`) | Kept, through `asked.turn` |
| Closing goes back to whatever was on air | `asked` is a layer: putting it away shows what's under it | Kept, and also over a tool (§3.4) |
| The check before Next turn ▶: "The question on Space 5 is worth $100, and nobody got points" | `goon.ts:1961-1990` questionItems; `midgame.svelte.ts:71,78-79` bgQuestion | Kept; it reads `asked`, or the last firing on this turn (`bgQuestion` keeps `{ id, value, at, turn }`) |
| The check when picked with no points: "＋ Award Ann $100 and close it" | `goon.ts:1475-1515` popupItems | Kept; reads `asked` |
| A question with no value | `actions.ts:391` `value: a.value` | Kept: Worth blank means no number in the Amount box |
| A plain pop-up with no answer stays a pop-up | `actions.ts:380-381` | Kept: `do: 'popup'` is not a Question |
| Tile-only fields hidden | — | No answer, 🚫 No Pass, Type and tile face are never shown on a pop-up |
| 👁 Reveal answer as the blue button, then Next ▶ | `goon.ts:432-441` toolStep | Kept: becomes `askedStep`, the same words |
| ✕ Close (Esc) before its answer, "Close it without showing the answer" | `ToolsControls.svelte:271`, `:458-462`; `Play.svelte:4955-4958` | Kept |
| R toggles its answer; a click on the stage reveals it | `Play.svelte:2348-2354`, `:2491-2496` popreveal | Kept |
| The host's column shows Q and A in two windows | `HostInfo.svelte:162-165` | Kept; reads `asked`, adds its notes |
| ✔/✘ pops for awards while it's up | `flow.ts:26-29` awardVerdict | Kept; `overlay.kind === 'popup' && answer` becomes `!!session.asked` |
| Misses cost nothing counts it as judged | `flow.ts:31-38` | Kept the same way |
| Board preset "Question" space | `boardgame.ts:723-729` | Kept; gets `answers: 'trigger'` (the lander answers) |
| Riddle cat sample | `samples.ts:218` | Kept as is: out loud, everyone |
| Stage menu: 👁 Reveal answer · R, ✕ Close · Esc | `Play.svelte:4945-4960`, `ToolsControls.svelte:287-322` | Kept; head "❓ {from}: question" |
| The scores (S) over it, with "Next ▶ (or S) puts the pop-up back" | `ToolsControls.svelte:441-444` | Kept: S over a question, Next ▶ or S takes the scores off and the question is there |
| The check's teach line calls what's over the stage a "question" | `goon.ts:420-429` TOOL_WORD (`popup: 'question'`) | Changed: a plain pop-up slide is "pop-up"; "question" is said only for `asked` |

New for the pop-up:

- Several question slides, with N, Shift+N and pips.
- 📝 notes, with the notes rule.
- A ⏱️ countdown, started by the auto-start rule (§5.7) or by T.
- ✍ Everyone answers with multiple choice on phones (§4.3).
- 🎁 reward: the reward goes to whoever is judged right (`attachGains`, `session.ts:1913-1930`). `rewardDue` resolves an
  `ask:` tag to `session.askRewards[id]` (§3.3), which is written when a question with a 🎁 is asked. A later Change to
  ✔, Redo or Give to… after the pop-up is put away reads the same list. (`ScoreEvent.gain` holds only what was given,
  not the list.)
- Who answers: "Whoever set it off" seats the trigger (the lander, the object's clicker, the spin's tagged player) on
  phones. The menu's ✔/✘ still work on anyone.
- Score events carry `clueId: 'ask:<id>'` and reason "{from} · question". Chips then show ✔/✘ marks on it
  (`clueMarks`, `session.ts:806-820`), a second ✔ switches as on a clue (`switchVerdict`), and the player menu leads
  with "✔ Right" / "✘ Wrong" at its value (round 2 item 12, second half). With no tile ref, "↩ Put back on the board"
  is not offered on these rows.
- 🤫 cards: D13 (Part 6 Q16).

#### D.5.3 Tiebreaker

| Feature today | Code | Kept how |
|---|---|---|
| Played from the end screen's tie box: ❓ Tiebreaker clue | `EndControls.svelte`; `Play.svelte:3718-3724` tiebreaker() | Kept |
| Exactly one winner, who must be among the tied | `Play.svelte:1735-1755` tiebreakWin | Kept |
| No points; Amount starts at 0; "± Also give points…" | `Play.svelte:3722`; `HostPanel.svelte:1168-1173`, `:2118-2127` | Kept |
| "Who won?" row of 🏆 buttons, tied players only | `HostPanel.svelte:861`, `:2131-2150` | Kept; with buzzers on, the one answering is ringed |
| 1–9 then Enter crowns them | `Play.svelte:1460-1467` | Kept |
| A wrong pick replaced by another 🏆, as a step | `Play.svelte:1744-1749` | Kept |
| Settles only that tie (`tieAmong`) | `session.ts:1830-1836` tiebreakHolds | Kept |
| "Nobody has won the tiebreaker" check before ↩ Back to results | `goon.ts:599`; `stageclick.ts:113` | Kept |
| Several question slides, pips, Shift+N | `session.ts:671-699`; `AudienceView.svelte:1182-1200` | Kept |
| ⏱️ box in the status line | `HostPanel.svelte:611-618` clockFits | Kept |
| Notes show at once | `HostPanel.svelte:1651-1653` | Kept while out loud or buzz-in; they wait while the tied players type (§5.6) |
| End screen "won the tiebreaker clue" | `EndControls.svelte:146-147`; `endlines.ts:32` | Kept |
| Phones rank its winner 1st | `buzz.ts:1210-1220`; `buzzproto.ts:929-940` | Kept |
| Opening it clears the timer | `Play.svelte:3723` | Changed: with auto-start on and seconds set, its countdown starts (§5.7) |
| Phones grey the button and say "Answer out loud: the host picks the winner" | `buzz.ts:365-375` | **Replaced** (owner's U decision): §4.3 |
| U does nothing | `Play.svelte:6171-6180` (`if (!buzzing) return`) | **Replaced**: U arms the tied |
| The stage has no join badge during it (`fullshow.mjs:652`) | — | Kept: it stays off. The phones in it already have seats; the badge is for joining |
| Stage words and stage items in it | `src/play/stagewords.ts:61`; `src/lib/stageitems.ts:86` | Kept |
| 🤫 Send a card… offers what's on stage in it | `src/play/host/CardSend.svelte:277-278` | Kept; a pop-up's question slide is offered the same way while `asked` is up |

New for the tiebreaker:

- **Buzz-in on phones.** `buzzing` (`Play.svelte:1802`) becomes true in the tiebreaker with phone buzzers on, with
  `players` = the tied. `tiebreakWin` returns before `award()`'s buzzer handling (`Play.svelte:1517-1524`), so it must
  close the buzzers itself when it crowns a winner (`buzzDone`, `buzz.ts:259-261`). Otherwise phones stay armed.
  - The buzzers open by the game's "Buzzers open" setting, as on a clue (Q1).
  - U arms the tied only (`lockedOut` = the others).
  - A tied player's buzz selects them, and their phone says "You’re answering!".
  - Enter crowns them (tiebreakWin).
  - **✘ Wrong**: Shift+Enter, their chip's ✘, or the player menu. It logs a 0 wrong mark tagged `tb:<tbAt>`
    (`logZero`, `session.ts:751-770`), so their chip shows ✘. The buzzers lock them out (`buzzMissed`,
    `buzz.ts:251-256`) and the next in the buzz order answers. It is one step, and Ctrl+Z takes it back.
  - After everyone tied has missed, U opens again for all the tied (decision 6). 0 is "↺ Reset buzzers" for the tied.
  - A buzz tie: O is "🏁 Roll-off: who answers" among them (`rollTie`, `phones.svelte.ts:336-351`; the name is round 1's
    rename).
- **✍ typed answers** (an author tick on the tiebreaker, "✍ Everyone answers", worded on its page as "The tied players
  type their answer on their phones"). The answers are open until the answer is up. `AnswersHost` lists the tied only:
  ✔ crowns that player, the same as their 🏆, and ✘ logs their 0 wrong mark.
- **Multiple choice.** "✔ Judge all" must never crown several winners (Q2):
  - one tied player picked the right one: it crowns them and marks the rest ✘;
  - several did: it marks only the wrong ones ✘ and says "{n} picked {B}: pick the winner with 🏆";
  - nobody did: it marks everyone ✘.
  `judgeAllPlan` (`src/lib/choices.ts:103`) gains a `oneWinner` mode.
- Score events in the tiebreaker get `clueId: 'tb:<tbAt>'`. Today they have none, and the reason is "Tiebreaker"
  (`Play.svelte:1449`).

#### D.5.4 Final (editor parts only)

Nothing in play changes. The editor parts it shares: the quick fields Question / Answer / Card / Host notes
(`FinalEditor.svelte:233-273`, the same markup as `ClueEditor.svelte:851-900` and `TiebreakerEditor.svelte:95-125`);
`ChoicesEditor` (already shared, `FinalEditor.svelte:221-229`; its `owner` prop takes `{ choices?, answerSlide? }`,
`ChoicesEditor.svelte:22-35`); `CardBar` (already shared); `SlideTabs` and `SlideEditor` (already shared). Its
countdown stays its own "Think time", minimum 5 (`FinalEditor.svelte:183-200`), and its ✍ tick stays
`phoneAnswersOff`, inverted (`FinalEditor.svelte:206`). The merge says: "It is not presented as a peer of the others."

#### D.5.5 Slides rounds

They stay out: no Question, no ⏱️ box (decision 11; `HostPanel.svelte:605-618` already leaves them out on purpose). T
and the stage menu still start a countdown there. Their notes show at once (`HostPanel.svelte:1641-1643`).

#### D.5.6 The notes rule, one for every Question

`notesShowNow(session, typing)` (`hostnotes.ts:11-15`) becomes `notesShowNow(q: { typing: boolean; answerUp: boolean;
titleCard: boolean })`. The notes wait while players type and show once the answer is up. `typing` is true for:

- a ✍ tile with a room taking answers (today's `everyone`);
- the Final with phone answers (`finalTyped`);
- a ✍ tiebreaker (`tbTyped`);
- a ✍ pop-up (`askTyped`).

Buzz-in and out-loud questions show their notes at once. While the notes wait, nothing shows in their place, as with
the ✍ clue's and the Final's notes today. `slidesround.mjs:52-55` asserts no `.notes` while the Final's question is
up, and that check stays. Once round 2 #15 lands, 🫣 Peek (held) is that area's to add, for every place alike. In two windows the host column always
has them. Places that draw notes: `HostPanel.svelte:1606` (tile), `:1621` (Final), `:1651` (tiebreaker), and new for
the pop-up in the status line.

#### D.5.7 The countdown

- ⏱️ box (`clockFits`, `HostPanel.svelte:611-618`): it gains `!!session.asked`. Slides stay out. RPG rounds have no box
  except while a question is up.
- Auto-start: the Rules tick "Start the countdown automatically when a clue opens" (`src/play/GameRules.svelte:259`)
  covers the tiebreaker opening and a pop-up appearing, when the Question has seconds (its own, else the game's
  default). The tick's words change ("Start the countdown when a question shows") in round 2 #13's step, which is
  shared (§11).
- Under the tick, one muted line (round 2 #13, as approved): "**The Final always starts its own countdown; a partner
  clue starts it on 📤 Send and start.**" Words only; neither behaviour changes. `rules.test.ts` or the ⚖ Rules e2e that already
  reads the tick checks the line.
- Precedence of seconds for the tiebreaker and the pop-up: their own `timerSeconds`, else
  `settings.defaultTimerSeconds`. 0 means none, as on a tile.

### D.6 The one question editor

#### D.6.1 Parts, in `src/editor/question/`

- `QuestionQuick.svelte`: the quick text fields (Question with "(slide 2 of 3)", Answer, Card when a card is open, 📝
  Host notes), lifted from the three copies.
- `QuestionOptions.svelte`: "✍ Everyone answers", "⏱️ Countdown (s)", "🎁", "Worth"/"Value", "Who answers", each shown
  by place.
- Kept as they are: `ChoicesEditor`, `CardBar`, `SlideTabs`, `SlideEditor`.

#### D.6.2 Fields by place

| Field | Tile | Tiebreaker | Pop-up | Final |
|---|---|---|---|---|
| Question slides + answer slide | ✓ | ✓ | ✓ | ✓ |
| 📝 Host notes | ✓ | ✓ | ✓ new | ✓ |
| ⏱️ Countdown | ✓ | ✓ new | ✓ new | own "Think time" |
| ✍ Everyone answers + choices | ✓ (Standard only) | ✓ new ("The tied players type…") | ✓ new | own tick |
| 🎁 reward | ✓ | — | ✓ new | — |
| 🤫 cards | ✓ | ✓ D13 (the tied only) | ✓ D13 | ✓ |
| Value / Worth | Value | — | Worth | — |
| Who answers | — | (always the tied) | ✓ new | — |
| Type, No answer, 🚫 No Pass, ⬚, tile face | ✓ | — | — | — |

#### D.6.3 The pop-up's editor

`ActionListEditor`'s row (`ActionListEditor.svelte:478-490`) keeps Question, Answer and Worth inline, adds the "Who
answers" select, and "Edit slides…" becomes "✎ Question…". That opens a `QuestionDialog` (a modal, as `SlideModal` is,
`:620-640`) with the slide tabs and every pop-up field. It is no new window: the same modal home as today's "Edit
slides…". (Built first with a short strip of its own: only ＋ Slide, ＋ 🤫 Card and Delete. Since MERGES-4-SPEC §E it has
the slide tabs specified here, the ones the Final and the tiebreaker have, with their tools, keys and menus.) Its
steps are named "{object/space/slice}: question …" in the history (`historylabel.ts:160-162` grows the new paths).

#### D.6.4 The tiebreaker's page

`TiebreakerEditor.svelte` gains the options row (⏱️, ✍ and its choices) above its quick fields. Its `setTiebreaker`
off-check (`TiebreakerEditor.svelte:15-28`) counts the new fields as "something in it". The checklist line "Tiebreaker:
no question, no answer" (`checklist.ts`) is unchanged, plus "Tiebreaker: multiple choice with no right answer" as a
tile has.

### D.7 Keys

| Key | Tile | Tiebreaker | Pop-up |
|---|---|---|---|
| N | as now | as now (next slide, 👁 Reveal answer, ↩ Back to results) | next slide, then 👁 Reveal answer, then Next ▶ (puts it away) |
| Shift+N | slide before | slide before | slide before (new) |
| R | reveal / hide | reveal / hide | reveal / hide |
| Esc | — | — | ✕ Close before the answer (as now) |
| U | open buzzers | **arms the tied only** (new); after everyone tied missed, again | hint: "Nobody buzzes on a question pop-up: 1–9 then Enter" (Q4) |
| 0 | ↺ Reset buzzers | ↺ Reset buzzers for the tied (new) | everyone / no one (as now) |
| O | 🏁 roll-off for a buzz tie | the same, among the tied (new) | as now |
| 1–9, Enter | ✔ at the value (round 1 #4) | crowns the selected tied player | ✔ the selected at its worth, this turn only |
| Shift+Enter | ✘ | **✘ Wrong**, a 0 mark (new) | ✘ at its worth |
| T | countdown | countdown | countdown |

`hostkeys.ts:278` (U) and `:301-308` (Tiebreaker clue) are updated. A WHAT_MOVED line goes in `whatmoved.svelte.ts`:
"U on the tiebreaker: the tied players buzz on their phones".

### D.8 Tests

#### D.8.1 Unit (Vitest), to add

- `src/lib/model` / `migrate.test.ts`:
  - repair of a question action (slides, choices, timer, answers, onRight);
  - repair of tiebreaker parts;
  - idempotent;
  - an older-shape action loads unchanged;
  - a new action read by the old field names still has `question`/`answer`.
- `listedit.test.ts`: copyActions gives fresh ids to the new parts.
- `find.test.ts`, `refs.test.ts`, `usage`: the new parts are walked.
- `historylabel.test.ts`: the dialog's paths.
- `session.test.ts`:
  - `asked` lifecycle: ask, a second ask refused, reveal, close, the round left;
  - `tbAt` and tags;
  - `rewardDue` for `ask:` tags.
- `toolset` undo: Ctrl+Z of "Ask the question" takes `asked` away; a redo puts it back.
- `buzz.test.ts`:
  - `tiebreakerAnswerAsk` and `askedAnswerAsk` (seats, open and closed, verdicts, a firing's own id);
  - `hostState` gives `clue` for the tiebreaker and the pop-up;
  - the tiebreaker arms with the non-tied in `lockedOut`.
- `choices.test.ts`: `judgeAllPlan` in `oneWinner` mode (one, several, none right).
- `src/play/host/newroom.test.ts`: a pop-up's and a tiebreaker's answers come along into a new room.
- `hostnotes.test.ts`: the typing rule for the tiebreaker and the pop-up.
- `flow.test.ts`: `awardVerdict` with `asked`.
- `goon.test.ts`:
  - the pop-up's steps and checks read `asked`;
  - the tiebreaker's ✘;
  - U's hint on a pop-up.
- A guard test: `clockFits` stays false on a slides round (decision 11).

#### D.8.2 Existing tests that assert the old behaviour (they change)

- `src/lib/buzz.test.ts:542-558`: "the tiebreaker clue greys the buttons (the tied players answer out loud)". It
  becomes the armed or typed status.
- `src/play/host/hostnotes.test.ts:45-50`: "the tiebreaker and slides: at once". It stays for buzz-in, and a typed case
  is added.
- `src/play/flow.test.ts:129-135`: builds a `kind: 'popup'` overlay with `answer`. It moves to `session.asked`.
- `src/play/host/goon.test.ts`: the tiebreaker cases around `:251`, and the pop-up cases (popupItems, toolStep).
- `src/play/rpg/hostops.test.ts`: its question pop-up cases (grep `popup`).
- `tests/e2e/rpg.mjs:743-800`:
  - the box is `[data-tool-controls]` with "✕ Close" and no reveal copy;
  - "answer (hidden from viewers)" in the host column;
  - the ✘ pop on − Deduct.
  The box head becomes "❓ Riddle cat: question". The rest is kept and asserted.
- `tests/e2e/boardedit.mjs:405-440`: "Ask the question: its 100 is in the Amount box", then Enter judges and N, N puts
  it away. Kept, through `asked`.
- `tests/e2e/fullshow.mjs:645-669`:
  - the tiebreaker by keys and by clicks;
  - `:652` "no join code on the tiebreaker clue (answered out loud: nobody buzzes)": its wording changes, the
    assertion stays;
  - this file runs a real room (`startBuzzer`, `:222`; `buzzer: true`, `:148`), so from step 9 its tiebreaker has the
    tied phones armed;
  - its by-keys run picks the winner by number (a pick by hand overrules any buzz), and its click run uses the 🏆, so
    the counts at `:71` and `:87` should stay;
  - step 9 adds checks there that the tied phones read "BUZZ!" and the third phone can't buzz.
- `tests/e2e/hostlayout.mjs:782-815` and `tests/e2e/onestage.mjs:425-427`: the tiebreaker's flow row and stage size.
  They run without phones or ✍, so passing them proves nothing about the new rows. `onestage.mjs` gains two measures:
  - the tiebreaker with phones and ✍ on (`AnswersHost` for the tied, under the 🏆 row);
  - a ✍ pop-up in a board-game round. Its `AnswersHost` goes in the pop-up's box (`ToolsControls`, the panel's
    `toolBox`, `HostPanel.svelte:1955-1957`), which a board game draws under its turn box and an RPG round beside the
    pad.

  In both, the stage's size must equal the clue's.
- `tests/e2e/slidesround.mjs:294+`: the tiebreaker's notes show at once (buzz-in, no phones there). Unchanged.
- `tests/e2e/hosting.mjs:963-985`: the tie box. Unchanged.

#### D.8.3 e2e to add (new checks in existing files first)

- `tests/e2e/everyone.mjs` (shard 3, ✍ clues): add
  - a ✍ pop-up on a board-game space with two phones: only the lander's phone gets the box under "Whoever set it off";
  - the second landing on the same space gets an empty box (its own round);
  - notes wait in one window;
  - ✔ gives the 🎁.
- `tests/e2e/buzzerroom.mjs` (shard 5, phones): add the tiebreaker with three players, two tied:
  - U arms only the two;
  - the third phone can't buzz;
  - a miss locks out, and the other answers;
  - after both miss, U opens again;
  - the winner's phone says 1st.
  If either file passes ~3 minutes, a new `tests/e2e/questions.mjs` goes in `SHARDS`
  (`scripts/e2e-shard.mjs:39-45`). It is picked as a buzzer file by its `startBuzzer` (`:56-57`) and uses only
  `helpers.mjs`'s helpers (CLAUDE.md).
- `tests/e2e/rpg.mjs`: "✎ Question…" opens the dialog in the editor, and two slides step with N in play.
- `tests/e2e/boardedit.mjs`: in one window, ✎ Edit board's question row shows "••••" for the answer (step 0).
- `tests/e2e/onestage.mjs`: measure a pop-up with the countdown up (the band: its first line isn't covered).

### D.9 Docs to update

- `docs/SPEC.md`:
  - `:182` the Tiebreaker type;
  - `:897-900` the notes rule;
  - `:1062` where ⏱️ fits;
  - `:1090-1110` the flow row and the pop-up's blue button;
  - `:1143` the checks;
  - `:1234` ✕ Close;
  - `:1762-1766` the tie box;
  - `:2031` verdict pops;
  - `:2076` the countdown band;
  - §6.2 one-window rules (the pop-up's answer, the ✎ Edit board leak).
- `docs/GAMES-MAKER-SPEC.md:745` and `:767-770`: the question action (it already sketched `timer?`). Add the parts and
  "Who answers".
- `docs/hosting.md`:
  - `:112` ⏱️;
  - `:350` "❓ Tiebreaker clue: play a clue, then click the winner's 🏆": add the buzzers and ✘;
  - `:680` the answer key;
  - the phones section.
- `docs/making-games.md:44-47` (the tiebreaker), and the "❓ Ask a question" button wherever spaces and objects are
  described.
- `docs/keyboard-shortcuts.md`: U, 0, O, Shift+Enter in the tiebreaker; Shift+N on a pop-up.
- `src/play/hostkeys.ts:278`, `:301-308`.
- `src/lib/keylist.ts`: RENAMED gains "Edit slides…" → "✎ Question…" and "🖼️ Question" → "❓ … question", so the keys
  filter still finds them.
- `src/play/whatmoved.svelte.ts`: a line for each rename (round 1's rename rule).
- `CHANGELOG.md`: each step's line (§10).

### D.10 Build steps

Each step lands on `main` alone, passes the gate, and leaves every older save and older phone working. Lines marked
"(no line)" change nothing a user would notice, so CLAUDE.md gives them no changelog line.

0. **D0** · *[Phase 0. Masks with no unmask; C3 then adds 🫣 Peek at this site (Part 4.1).]* **Fix first (the owner's order is bugs before builds): a question's answer on stream in ✎ Edit board.** In one
   window, `ActionListEditor`'s question row (its Answer input, `src/editor/rpg/ActionListEditor.svelte:480`, reached
   mid-show through ⚙ Buttons…, `BoardSpaceButtons.svelte:91-93`) shows its Answer as "••••" with **no** way to unmask
   it yet (Part 4.1: never a panel-only 👁); C3 (phase 1) adds its 🫣 Peek, in `toggle` mode since the host types there.
   - The field stays typable while masked, as 🤫 Send a card's words are (`style:-webkit-text-security={masked ?
     'disc' : undefined}`, `CardSend.svelte:311`, `:681`, `:729`), so a host in one window can still set or fix an
     answer mid-show, on a new "❓ Ask a question" button too. `ActionListEditor` already gets the viewer
     (`viewer={panelViewer(!at.dual)}`, `BoardSpaceButtons.svelte:91-93`); "masked" is that viewer being the panel's
     in one window.
   - The same row's **Edit slides…** (`:489`) opens the question slide, then on its Done the **Answer slide** in a
     `SlideModal` (`:631-637`), drawn in full. In one window D0 stops after the question slide (its Done closes the
     dialog) and the answer slide opens only while the row's Peek is on (after C3); the masked Answer field edits its
     words meanwhile. Until C3 lands, the answer slide's pictures are edited in the editor or in two windows.
   - A test goes in `boardedit.mjs` (one window: "••••" in the field, typing changes the answer, Edit slides… closes
     after the question slide). *Fixed: "In
   one window, editing a space's buttons mid-show no longer shows a question's answer on stream."*
1. **D1** · **Model: one set of question parts.** Add `QuestionParts`; `Clue` and `Tiebreaker` extend it; the action gains the
   parts and `answers`; repair, walkers, copy, Find and usage (§3.1-3.2). No UI. Unit tests in §8.1 (model, listedit,
   find, refs, usage). *(no line)*
2. **D2** · **Editor: shared question parts.** Extract `QuestionQuick` and `QuestionOptions`. ClueEditor, TiebreakerEditor and
   FinalEditor use them with no visible change. The existing editor e2e (`board.mjs`, `editorfixes.mjs`, `smoke.mjs`)
   must pass unchanged. *(no line)*
3. **D3** · **The pop-up question moves into the saved session.** `session.asked` (in `HOST`) and `tbAt`;
   the stage draws it as a layer with the clue's band; tools go over it; every `kind === 'popup' && answer` site moves
   (`flow.ts:27`, `goon.ts:438`, `:1386`, `:1475`, `:1963`, `midgame.svelte.ts:73-80`, `:211`, `ToolsControls.svelte:271`,
   `:291`, `:321`, `:419-462`, `HostInfo.svelte:164`, `Play.svelte:2351`, `:2443`, `:2491`, `:4945-4958`,
   `ToolOverlay.svelte:60`, `actions.ts:382-392`); one question at a time. `rpg.mjs` and `boardedit.mjs` keep passing.
   *Fixed: "A question pop-up survives a reload, the countdown no longer covers its words, and Ctrl+Z takes back
   Ask the question."*
4. **D4** · **A pop-up is judged like a clue.** Score events tagged `ask:<id>` with the reason "{from} · question"; chips show
   ✔/✘ on it; a second ✔ switches; the player menu leads with ✔ Right / ✘ Wrong at its worth; the box head "❓ {from}:
   question". *Changed: "A question pop-up's points say where they came from in 📜 Log, and its players can be marked
   ✔ Right / ✘ Wrong as on a clue."*
5. **D5** · **The pop-up gets the Question's parts in the editor and in play.** "✎ Question…" dialog; several slides with N,
   Shift+N and pips; 📝 notes; ⏱️ countdown, auto-started by the tick; Who answers. Mid-show, the dialog keeps step
   0's "••••" for the answer tab and for the choices' ✔. *Added: "❓ Ask a question can have several slides, host
   notes, a countdown and who answers."*
6. **D6** · **🎁 on a pop-up.** `session.askRewards`; `rewardDue` for `ask:` tags; the ＋ Award and ✔ labels name the reward. *Added: "A question
   pop-up can give tokens for a right answer, like a tile."*
7. **D7** · **✍ on a pop-up.** `askedAnswerAsk`, the question text and caption to phones, `AnswersHost` under the pop-up's box,
   the typing notes rule (`notesShowNow` reworked), and out loud over an open clue or Final. `everyone.mjs` checks.
   *Added: "Players can answer a question pop-up (an RPG riddle, a question space) on their phones, typed or multiple
   choice."*
8. **D8** · **Tiebreaker ✘ and its tag.** `tb:<tbAt>` on its score events; ✘ Wrong as a 0 mark (Shift+Enter, chip, menu).
   *Added: "The tiebreaker can mark a wrong answer (✘), so a player who missed shows it."*
9. **D9** · *[Arms only the tied, when the Buzzers open setting says: Part 6 Q4. Lands after I3 (Part 4.6). Sends `notIn` when `roomHasResults()`.]* **Tiebreaker buzz-in on phones.** `buzzing` covers it with the tied; U arms the tied only, and again after everyone
   missed; 0 resets them; O rolls among them; phones' status words; `remote.buzz.clue = 'tb'` for reloads. `buzz.test.ts:542`
   and `buzzerroom.mjs` updated. *Changed: "With phone buzzers, the tied players buzz in on the tiebreaker (U opens
   their buzzers only); before, it was answered out loud."*
10. **D10** · **Tiebreaker ✍ and multiple choice.** The editor tick and choices, `tiebreakerAnswerAsk`, `AnswersHost` for the
    tied, ✔ Judge all in one-winner mode, notes wait while they type. *Added: "The tiebreaker can be typed on the tied
    players' phones, with multiple choice."*
11. **D11** · *[Owns the auto-start tick's words (Part 4.1).]* **Countdown and the ⏱️ box.** Opening the tiebreaker starts its countdown under the auto-start tick; a pop-up's too;
    `clockFits` gains the pop-up; a guard test that slides keep no box. (Shares round 2 #13's tick rename, §11, and
    adds the line under it: "The Final always starts its own countdown; a partner clue starts it on 📤 Send and start.")
    *Changed: "Start the countdown automatically now covers the tiebreaker and question pop-ups."*
12. **D12** · *[Absorbed: the room's part is in E8 and the page's words in E10 (Part 4.1).]* **Phones: "You’re not in this one" for the non-tied** (optional). `HostState.notIn`, the room passes it, the page
    words it. *Fixed: "Phones not in the tiebreaker say so (needs the buzzer server deployed again)."*
13. **D13** · *[Approved with concept merge 4 ("A Question holds … hint cards"; "card recipients depend on where the
    question sits"); built unless the owner says no: Part 6 Q16. After G3 (phase 11), D5 and D10.]* **🤫 cards on a
    pop-up question and on the tiebreaker.**
    - Editor: the Question's `cards` (`ClueCard[]`, `CardBar`) on the pop-up's "✎ Question…" dialog and the tiebreaker's
      page, as on a tile (D.6.2's 🤫 row becomes ✓ for both).
    - Who a card goes to, by where the question sits (the concept's must-have): on a pop-up, "Goes to" offers the
      Question's "Who answers" (whoever set it off: the lander, the clicker, the spin's tagged player) and Everyone; on
      the tiebreaker, the tied players only (each, or all of them). Never a player who isn't playing (out, sat out).
    - Lifetime: a new `until` per place, `'ask'` (cleared in the step that puts the pop-up away, and when it fires
      again) and `'tb'` (cleared with ↩ Back to results), in `sentcards.ts` beside `tileNow` (`:137-140`), on top of
      G3's `stillOut`. `repairSentCards` (`sentcards.ts:339-375`) gains `'ask'` and `'tb'` in its `until` list (with
      their key fields, as `'tile'` needs `tile`). An older app's `repairSentCards` drops a sent card whose `until` it
      doesn't know, so on a resume across versions that card comes off the phones; never on stream. One line in 4.17.
    - Play: the same 🤫 offers as a tile's (`TileCards`, `CardOffers`), in the pop-up's box and the tiebreaker's; Out now
      lists them under the question's name. One window: labels only, as for tile cards; card words never in the panel.
    - Tests: `sentcards.test.ts` (`'ask'` and `'tb'` lifetimes, recipients), `cardrounds.mjs` or `rpg.mjs` (a riddle's
      card reaches the lander's phone and leaves when the pop-up closes). *Added: "A question pop-up and the tiebreaker
      can hand out 🤫 cards, as a tile does."*

Docs for each step go in that step's commit (§9 lists the places).

## Area E. Your result on phones

Concept merge #5: one result per seat, drawn in one place with one nudge. It takes in round 1 #7 and round 2's
phone items: the soft cue for a new private card, the resend after a drop, the Daily Double box's words, "2nd in line" /
"2nd place" / "2nd of 6", "Tap your name" (with the host-away line) and "Your sheet". It owns phone protocol versioning:
Part 4.4 batches every phone change around its one flag.

### E.2 The concept and its words

**Your result** is the latest ruling on this phone's seat. It is built host-side by one function, carried to the phone
in one field, drawn in one spot (the buzzer's big line, or `#card-status` while cards take the buzzer's place), and
played with one soft nudge. The public news ("Ann got the Daily Double", "Ann got it", a partner clue's "✔ Got it! Bob
+$400 · Ann +$200") stays on the status line as it is now. Hosts see no change. The stage sees no change.

Exact phone words (`buzzer/phone/lines.ts`, a word joiner before each amount as now):

| Kind | Big line, coloured | Today |
|---|---|---|
| Buzz-in clue, ✍ clue, the Final, Daily Double, each-for-themselves partner racer | **"✔ Right! +$400 · 🎟 +1"** green / **"✘ Wrong −$200"** red (no amount for 0) | Same words for buzz-in, ✍ and Final, but ✍ and the Final never had `· 🎟 +1`. The DD player saw "You got it!" / "Not this time", small, under their own name |
| Partner clue, a fixed role (the giver or guesser of a pair, the sides, the picker of a race) | **"✔ Got it! +$200"** / **"✘ Missed −$200"** (own share; none for 0) | None of their own: only the public line |
| 🏅 placed | **"🥇 1st place · +$4"** gold, **"🥈 2nd place · +$3"** green, **"4th place"** grey | "🥈 2nd · +$3" |

Small line under it (what's around the result, as now):
- Buzz-in, got it: "Wait for the next clue". Wrong: who's answering, or "You've had your go on this one".
- ✍ and the Final: "Yours: “…”" / the Final's "Your wager: $1,000 · Yours: “…”" / "The host has it (not shown on this
  phone)" / "None sent".
- Daily Double: **"Your Daily Double"** ("Your team’s Daily Double").
- Partner: the public line ("✔ Got it! Bob +$400 · Ann +$200"), or "Your guess: “…”" when the guess was typed.
- Place: the status line (its own pick too, "Your pick! Tell the host which clue"), else "Wait for the next clue".

The other renames in this area (§7): "You’re 2nd in line", "🥈 2nd place", "2nd of 6", "Tap your name" (with the full
table of "seat" strings), "Your sheet", "Sending again…", and the Daily Double box's wording.

### E.3 Model and protocol

#### Saves and sessions: no change, nothing to migrate

Results are worked out from `session.scoreLog`, `session.dd`, `session.final` and `session.partner`, as today's
verdicts are (`src/lib/buzz.ts:1037-1110`). No `Game` or `Session` field is added, so old saves load as they are, and no host-side state is added either: the result's key comes from score events already stored.

#### Protocol (`src/lib/buzzproto.ts`, shared by the app and the room)

```ts
/**
 * Bump when the phone page needs a field an older page can't read. Pages from before send none: read as 1. Ships as 1
 * (step 7) and becomes 2 in the commit where the page reads `result` (step 10), never before.
 */
export const PHONE_PAGE = 1;

/**
 * What was ruled on. Load-bearing: the big line's words go by it (`partner`: "✔ Got it!" / "✘ Missed"; `place`: the
 * medal) and so does the DD branch (§6), so `cleanResult` must keep it. The small line goes by what's on (answer, wager,
 * status), not by the kind.
 */
export type ResultKind = 'buzz' | 'typed' | 'dd' | 'final' | 'partner' | 'place' | 'question' | 'tiebreak';
// ('question' and 'tiebreak' are in the type and in cleanResult's whitelist from E8 on, so D7 and D10 add no
// protocol (Part 4.4). Until those steps the host builds no result of either kind.)
/** A seat's latest result (AnswerVerdict widened): `key` names the ruling (a new key is new to the phone: one nudge). */
export interface SeatResult extends AnswerVerdict { kind: ResultKind; key: string }

HostState.results?: Record<SeatId, SeatResult> | null;   // Added later ('results')
PhoneView.result?: SeatResult;                            // this seat's only
PhoneAnswer.closed?: true;                                // this seat was judged on it (was folded into `open`)
WagerAsk.shows?: 'question';                              // a DD's wager goes on stage as its question opens (ddShowWager)
PhoneWager.shows?: 'question';
PhoneView.final: { place; tied?; of?: number };           // how many seats (for "2nd of 6"): set by the room
PhoneMsg 'join' | 'new': page?: number;                   // the page's PHONE_PAGE
```

- `ROOM_FEATURES` (`buzzproto.ts:35`) gains `'results'`, with a line in its comment. `remote.svelte.ts` gains
  `roomHasResults()` (next to `roomHasSheets`, `:293`).
- `cleanResult` (beside `cleanVerdict`, `:478`) keeps `kind` only from the whitelist, `key` up to 100 characters, and
  `extra` as `cleanVerdict` already does (`VERDICT_EXTRA_MAX`, `VERDICT_EXTRA_LEN`). It drops anything else.
- `phoneView` (`:824`) gains a `page` argument (default 1) and builds `result`. **Fallback for an older host:** with
  `s.results` absent, it derives `result` from the old fields: `s.verdicts[seat]` (kind `'place'` if it has a place,
  else `'buzz'`), else `s.answers.seats[seat].verdict` (kind `'typed'`). The key is `v.key ?? clue caption+text`, today's
  nudge key (`main.ts:1776-1779`), or the answer round's id. A Daily Double from an older host has no result (it sent
  only the status line), so the page draws that status line as today.
- **Legacy fields:** `phoneView` keeps putting `verdict` (`:877`) and `answer.verdict` (`:922`) into the view for a phone
  whose `page` is below 2. For page 2 or later it leaves them out (step 11), so a new page has one source. No page says
  2 until it reads `result` (step 10). The DD status's
  `seatsText` ("You got it!" / "Not this time", `buzz.ts:316`) stays in the status for everyone, since it's the old-room
  fallback (see the matrix).
- `answerView` (`:900`) adds `closed: true` for a judged seat. `wagerView` (`:951`) passes `shows`. `finalView`
  (`:931`) adds `of: s.seats.length`.

#### The room (`buzzer/src/room.ts`)

- `cleanState` (`:2191`) gains `results` (game seats only, `cleanResult`), next to `verdicts` (`:2266-2274`), and
  `wager.shows` (`:2308`, kept only as `'question'` on a `'dd'` wager).
- A phone's `page`: taken from `join` / `new` as `device` is (`:1323-1326`), only as a whole number from 1 to 99. It is
  kept in `PhoneSaved` (`:352`), so it survives hibernation, and passed to `phoneView` in `sync` (`:2067`).
- No `reload` message: an older page couldn't read it. A future page that must refuse old pages can put "Reload this page
  to keep playing" into their status line, which every page draws. This spec doesn't need that.

#### Who runs which version (the matrix)

The phone page is a static asset of the same Worker deploy as `room.ts` (`buzzer/wrangler.jsonc` `assets`,
`index.ts:272`). So a page that has just loaded always meets its own room. An **older page** is a tab loaded before a
redeploy that is still open: the Durable Object restarts and the socket reconnects, but the old JavaScript stays.
Self-hosted rooms (`docs/buzzer-server.md`) may never be redeployed.

| Host (app) | Room + its page | Stale page on that room | What crosses, and what the phone draws |
|---|---|---|---|
| new | new (`'results'`) | — | Host sends `results` **and**, until step 12, the old `verdicts`, `answers.seats[].verdict` and DD `seatsText`. Page 2 gets `result` only and draws it. |
| new | new | page 1 | Same host state. The room gives the old page `verdict`, `answer.verdict` and the status, as today. It ignores `result`. |
| new | old (no `'results'`) | (pages are old) | The host leaves out `results` (`roomHasResults()` false) and sends the old fields as today. The old room drops unknown fields anyway (`cleanState` whitelist). Phones work as today: the DD still says "You got it!". |
| old | new | — | No `results`. The room derives `result` from `verdicts` / `answers` (above). The DD has no result: the page falls back to the status line, which still says "You got it!". |
| old | old | — | As today. |

The host never sends `results` to a room that doesn't list `'results'`, since an old room would drop it. One release
later (build step 12) the host stops sending the old fields **when the room lists `'results'`**, and keeps sending them
to rooms that don't.

### E.4 One builder: `seatResults` (`src/lib/buzz.ts:1072`), widened

`seatResults(game, session, since, extra)` returns `Record<Id, SeatResult> | null`, still in `buzz.ts` beside the asks
it reads. For every kind it works out a candidate with the time of its deciding score event. **The latest wins per
seat**, by that time, as `seatResults` does now between a buzz-in mark and a place (`:1090-1094`). Then `extra(id, at)`
(`plateDiffs.near`, `phones.svelte.ts:380`) adds what changed on that seat's plate in the same step, for **every kind**.
That's new for ✍, the Final, the DD and partner: today only buzz-in and place get it.

| Kind | From | Released (the stream shows it then) | Lasts |
|---|---|---|---|
| `buzz` | `buzzVerdicts` (`:1050`) as now, including each-for-themselves partner racers (`rivalIds`) | at judging | while that clue is open |
| `typed` | a ✍ clue (`clue.everyone`): `lastVerdicts(session, clue.id)`, as `everyoneAnswerAsk` (`:836-856`) | at judging (its seat closes then) | while the clue is open |
| `dd` | `session.dd`, its player only: right **and** delta from one reader, their last mark on this play of the tile (`clueMarks(session, clue, session.openedAt)`, the reader `ddMark` (`:957`) uses, given the tile's opening so a tile put back and played again can't mix plays) | at judging: the score change is on stream then, and the award's pop shows the points whether the wager was shown or not (`Play.svelte:1534`; `groupPops`, `src/play/flow.ts:54`, has no DD masking) | while the clue is open |
| `final` | as `finalAnswerAsk`'s `verdict` (`:879-884`): `finalStep === 'reveal'`, `f.shown[id]`, the counted event's delta | only as the stream reveals each player, in order | through the reveals |
| `partner` | `session.partner`, judged (`partnerVerdict(s, marks).judged`, `partner.ts:936`): each fixed role, `right` = the pair's `got`, `delta` = their own mark's (`clueMarks`, `s.at`) | when the clue is judged (✔ Got it / ✘ Missed, or both marked) | while the clue is open |
| `place` | the round's latest 🏅 ranking, as now (`:1076-1083`) | at once | until another tile opens or another ranking |

Rules kept from today, each a unit test:
- **The last mark wins, not a sum.** After ↺ Reset buzzers a player wrong and then right reads "✔ Right! +$200"
  (`lastVerdicts`). A switched verdict (`switchVerdict`) is the new mark.
- **Undo takes the result away.** An undone event is no candidate. Redo brings it back with the same key.
- **No result for a seat that isn't playing:** a Final player sitting out (not in `f.players`), a seat taken out of the
  game, or a team member who had their go on another team (the room's `you.out`, checked on the phone).
- **Teams:** the result is the team's, on every member's phone.
- **Key:** the deciding event's `batchId ?? String(ts)`. A Final's is `finalTag:ts`, a place's is today's ranking key.
  The key never depends on `extra`, so a plate change arriving late lengthens the line without a second nudge
  (`main.ts:1774-1775`).
- `hostState` (`:1131`) passes `results` for the game's seats only. Release and lifetime are the builder's job, so
  `hostState` doesn't repeat today's `onClue || place` filter (`:1234`) for `results`. It keeps that filter for the old
  `verdicts`.
- **The old fields are built as today, before the cross-kind merge.** `verdicts` = the `buzz` and `place` candidates
  merged between themselves only (today's `seatResults`, `:1072-1110`, kept as `legacyVerdicts`), then `kind` dropped.
  A seat whose newest result is a ✍ verdict keeps its place in `verdicts`, as today. The `answers` seats keep their own
  `verdict` from `everyoneAnswerAsk` / `finalAnswerAsk`, unchanged. A unit test checks `legacyVerdicts` against today's
  cases (`buzz.test.ts:1002-1110`).
- **Stays out:** the stage's pops and the Final's spotlight card; manual ± points; "Everyone +$200" with no verdict on a
  clue (no `clueId`); a token reveal (TOKENS-SPEC §6: "no phone verdict line"). The tiebreaker winner also stays out
  until the Question area makes it a judged question (§10).

### E.5 Who sees what

- **Host panel (one window, on stream):** no change. The panel never shows phone results. Nothing here names a card, a
  typed answer, a wager or a 🔒 token. `WagerAsk.shows` is a game rule, not a secret.
- **Stage:** no change. The stage keeps its size. Pops, the Final's CORRECT / WRONG card and the DD badge stay as they
  are. A result reaches a phone no earlier than the stream shows it (§4 "Released").
- **Phones (page 2):** their own seat's `result` only (`phoneView` copies `s.results[seat.id]`, as it does `verdicts`
  now). `extra` comes from `plateDiffs`, built from what viewers see (`platediff.svelte.ts:1-5`), so it never names a
  host-only or holder-only token. Other phones get the public status line only ("Ann got the Daily Double",
  "Ann got it", the partner line).
- **Phones on an older page (page 1):** `verdict`, `answer.verdict` and the DD status line, as today, for one release.
- **Phones with an older room:** as today (matrix).

### E.6 Every feature of every part, and how it is kept

#### The phone's draw (`buzzer/phone/main.ts` `render`, `:1396`)

One `r = v.result` (page 2), used by every branch in place of `judged` (`:1816`), `ans.verdict` (`:1856-1858`) and the
DD status. The branch order stays as it is. Only what they read changes.

| Today | Kept as |
|---|---|
| ⬛ Cover: "Paused", greyed (`:1825-1828`) comes first | First still. A result under the cover waits (paused records no nudge, `softCues` `:1023-1032`). |
| Partner guess locked: own verdict over "Your guess: “…”", greyed (`:1829-1840`) | `r` (a `buzz` racer or `partner` role) over the guess. With no `r`, the public status as now. |
| ✍ / Final locked: verdict over "Yours: “…”", staked wager first, `autoSentLine`, "The host has it (not shown on this phone)", "None sent", "Answers locked" (`:1841-1860`) | Same words. The big line is `r` whatever its kind. A place newer than the ✍ verdict is now the one shown ("latest wins" by time, host-side, not by branch order), with the words still under it. "Answers locked" when there's no `r`. |
| DD answering: "You're answering!" · "Your wager: $X · say your answer" (`:1861-1868`) | Unchanged until judged. |
| DD judged: the name big, "You got it!" small (the lobby branch, `:1909-1914`) | New branch before the place branch: `r.kind === 'dd'` → result big, "Your Daily Double" small, green or red. |
| Each-for-themselves partner: verdict over status, greyed (`:1892-1896`) | `r` over the status. |
| 🏅 place: medal line over the status or "Wait for the next clue" (`:1901-1904`) | Same, with "2nd place" words. Its own pick still shows under it. |
| Wrong and locked out: verdict over who's answering or `hadGoLine` (`:1949`, `:1984-1986`) | `r` in place of `judged`. |
| Got it: "✔ Right! +$400" over "Wait for the next clue"; else "You got it!" / "Ann got it" / "Clue over" (`:1977-1981`) | Same. "You got it!" stays only for a closed buzzer with no result (an older host). "Ann got it" stays the public line. |
| Cards in the buzzer's place: `#card-status` copies the lines, coloured only for right or wrong (`:2001-2006`) | Also coloured gold (`won`) for a 1st place. |
| `you.out`: no result (`:1777`, `:1816`) | Kept: `r` is ignored when `you.out`. |
| The room's race messages (first, late, tie, too early, practice) | Separate, untouched. |
| `done` flag: late with no penalty, the Pass exemption, "Clue over" | Kept as flow state. Only its "You got it!" wording gives way to `r`. |
| Auto-send at the lock skipped once judged: `!now.verdict` (`:649`) | `!(now.closed || now.verdict)`: `closed` is new (`PhoneAnswer.closed`), and `verdict` covers a page-1 view or an older host. |
| The `result` keeps a phone that came back to its seat in the know | The same: the view carries it, with no event history. |

#### The nudge (`softCues`, `main.ts:1766-1786`, `:2017-2018`)

- The two keys `verdict` and `judged` become one, `result: r ? `${r.key} ${r.right ?? ''} ${r.delta} ${r.place ?? ''}` : ''`.
  It never includes `extra` or the arm, and it includes the ranking (`r.key`).
- `own` stays (for "Your pick!", "Your turn!", "Daily Double — you're up!"). A judged DD also sends its `seatsText` in
  the same view, so both keys turn fresh in one render. `softCues` returns one boolean, and one render plays at most one
  cue, so there is still one nudge (an e2e check, §8).
- With a box up, the early `softCue` (`:1786`) is unchanged. Without one, the soft cue still never plays alongside the
  loud cue (BUZZ! lighting, "You're answering!").

#### Host-side callers

- `phones.svelte.ts:380`: `results: phonesOn && roomHasResults() ? seatResults(…) : null`, and for the release
  `verdicts: phonesOn ? legacyVerdicts(game, session, markSince, near) : null` (buzz and place only, as today).
- `phoneStatus` (`buzz.ts:297`): unchanged, including the DD's public text and its `seatsText`.
- `everyoneAnswerAsk`, `finalAnswerAsk`, `partnerAnswerAsk`: `closed` as now. Their seat `verdict` stays for one release.

### E.7 The round 1 and round 2 phone items

#### E.7.1 A new private card gets the soft cue (round 2 #6)

- Today a fresh card calls `vibrate([70, 50, 70])` only (`main.ts:1702-1705`). iPhones have no vibration
  (`:973` comment), so the card arrives silently there.
- New: a fresh card plays `softCue()` (`:1035`: a short buzz and the quiet beep), never the loud cue, and never twice in
  one render with another nudge. It is keyed off `drawCards`' `fresh` (`cardpanel.ts:164-222`), **not** the newest
  card's id. ↻ Send again of an open card moves it under a new id without counting it fresh, so it must not cue
  (`phonecards.mjs:442`, `:532` assert no buzz).
- Under ⬛ Cover the card still cues, as its vibration does today. The host sent it on purpose, and `fresh` won't be seen
  again after the cover.
- The `news()` line ("A card only you can see") is unchanged.

#### E.7.2 A wager or answer is resent after a drop (round 2 #10)

- Today: `dropped()` (`main.ts:468-476`) gives up with "The connection dropped. If it doesn’t say ✔ Sent once it’s back,
  send it again."
- New: the last wager or answer sent and not yet answered ("wagered" / "answered", `:666`, `:683`) is kept as
  `pendingWager = { id, amount, seen }` / `pendingAnswer = { id, text | pick, seen }`. `seen` is what the view showed
  for this seat's round when it was sent (amount, or text with `by`). On the first `view` after the seat is taken back
  (beside `resendHeld`, `:643`), it is resent once, as `resendHeld` resends a buzz, **only if**:
  - the round is the same `id` and still open (`w.open`; `a.open`, not `closed`);
  - the view doesn't already show it (an amount equal to it, or text equal to it with `byYou`): then it got there, and
    the line says "✔ Sent";
  - the view shows nothing newer from someone else (a teammate's, or `host`/`fromHost`): then it isn't resent, and the
    line is what the view says.
- The state line reads **"Sending again…"** (grey, as "Sending…") until the room answers, then "✔ Sent" as now. If the
  round closed meanwhile, the error is "Not sent: the wagers closed while you were reconnecting" (answers: "…the
  answers…").
- Words sent by themselves (`auto`, `answerSends`, `:2634-2640`) are not resent: they only go within `AUTO_GRACE_MS`.
- Harmless twice (checked): the room takes the latest per seat (`room.ts:1806`, `:1842`). The host skips one already
  taken: `roomWager` returns for the same amount from the same phone (`phones.svelte.ts:508-509`), with no step and no
  toast. `roomAnswer` just sets the words again (`:423-431`). Its `forgetRedo` can drop a Redo of a ✔ undone in
  between, which is acceptable.

#### E.7.3 The Daily Double box's wording (round 2, section 2)

- `renderWager` (`main.ts:2515-2516`) today: DD "only the host sees it" / "only the host and your team see it".
- New, by `w.shows` (from `WagerAsk.shows`, set in `wagerAsk` `buzz.ts:972` when `game.settings.ddShowWager`):
  - **"Your wager (shown on stream with the question)"**, with the rule on;
  - **"Your wager (shown on stream if the host shows it)"**, otherwise, and with an older room, which drops `shows` (it
    is still true).
  - Teams: **"Your team’s wager (…)"**, the same tails.
  - The Final keeps "(shown on stream at the reveals)".
- `docs/hosting.md:475-476` speaks to the host ("it fills your wager box (marked 📱) and only you see it"): reword it
  for the host, e.g. "…marked 📱; viewers see it only when you show it (or as the question opens, with ⚖ Show the Daily
  Double wager…)". That's a separate sentence from the phone's label.

#### E.7.4 "2nd in line", "2nd place", "2nd of 6"

| Where | Today | New |
|---|---|---|
| Buzz queue, big line (`main.ts:1962`) | "You're 2nd" / "Your team is 2nd" | **"You’re 2nd in line"** / **"Your team is 2nd in line"** |
| 🏅 place (`lines.ts:36-43`) | "🥈 2nd · +$3", "4th" | **"🥈 2nd place · +$3"**, **"4th place"** |
| Standing over the wager box (`rankLine`, `lines.ts`) | "2nd of 6 · $400 behind" | unchanged |
| Game over (`placeLine`, `main.ts:2874-2878`; `endedNotice`) | "You came 2nd" / "with $700" | **"You came 2nd of 6"** (`final.of`; with no `of`, as today). Flagged, §10 |
| A roll for a tie, small line (`:1954`) | "Tie — you rolled 2nd" | unchanged: the big line already says "in line". Flagged, §10 |

The host's queue ("🎲 2nd", `remotebuzz.mjs:595`) is host-side and stays.

#### E.7.5 "Tap your name": every "seat" a player reads

"Seat" stays on the host's tools (🔒 Lock seats, Free seat). On the phone:

| File:line | Today | New |
|---|---|---|
| `main.ts:565` (outNote) | "…but the seats are locked: ask the host to unlock them." | "…but the names are locked: ask the host to unlock them." |
| `main.ts:590` | "Your seat moved to another tab or phone. Tap your name to take it back here." | "You’re playing on another tab or phone now. Tap your name to play here instead." |
| `main.ts:613`, `:801`, `:1636` | "The host has locked the seats." | "The host has locked the names." |
| `main.ts:712` (kicked, freed) | "The host freed your seat" | "The host freed your name" |
| `main.ts:717` (kicked) | "The host took your seat back" · "You can pick a seat again." | "The host signed this phone out" · "You can tap your name again." |
| `main.ts:718` button | "Pick a seat" | **"Pick your name"** |
| `main.ts:795` | "Your seat was given to someone else. Tap your name again." | "Someone else has your name now. Tap your name again." |
| `main.ts:796` | "Someone already has that seat. If it’s you on a new phone, ask the host to free it." | "Someone is already playing as that name. If it’s you on a new phone, ask the host to free it." |
| `main.ts:800` | "Your seat was given back. Tap your name again." | "This phone was signed out. Tap your name again." |
| `main.ts:804` | "The host took you off that seat. Pick another one, or ask the host." | "The host took you off that name. Pick another, or ask the host." |
| `main.ts:831` (drawLeave) | "The host has locked the seats: you can't get back in until they unlock them." | "The host has locked the names: you can’t get back in until they unlock them." |
| `main.ts:1523`, `:1631` | "Seats are locked" / "Every seat is taken" (+ ".") | "Names are locked" / "Every name is taken" |
| `main.ts:1628` | "🔒 The host has locked the seats." | "🔒 The host has locked the names." |
| `cards.ts:117` (lateLine) | "A card went to your seat before this phone joined." | "A card went to you before this phone joined." (teams: "your team", unchanged) |
| `lines.ts:25` (hostAwayLine) | "…Your seat is kept: this page picks up…" | "…You’re still in: this page picks up…" |

Already right: "Tap your name" (`:1523`) and "Pick your team". Teams wording ("team") stays.

#### E.7.6 "Your sheet" (rename of Your tokens)

- `index.html:156` button and `:182` heading: **"Your sheet"**. `main.ts:2206`: **"Your team’s sheet"**. Comments and
  `aria` follow.
- The line under the name (`sheetSummary`, `lines.ts:197-209`) is unchanged when it has tokens to sum up. When it has
  none, a new `sheetGist(rows)` names what's inside from **public rows only**: "Stats", "The game’s tokens", or
  "Stats · The game’s tokens".
  - Holder rows are never counted or named (TOKENS-SPEC §8). A seat whose only rows are 🔒 ones reads the same as a seat
    with none.
  - With nothing public, `#sheet-line` is hidden, so the link stands alone and never beside an empty line. The asserted
    empty line (`buzzerroom.mjs:1380`) becomes "hidden".
- "Nothing yet", "The game", "🔒 only you" / "🔒 only your team" are unchanged.

### E.8 Tests

#### Unit

- `src/lib/buzz.test.ts`:
  - `seatResults` (describe at `:1051`), widened: a DD right or wrong with its delta and `kind: 'dd'`; a ✍ verdict with
    `extra`; the Final only once shown in the reveals; a partner pair's own shares ("Got it" for both); a race's picker;
    a ✍ verdict against a later place (latest wins); a Reset then right (last mark); Undo removing; a sitting-out Final
    player; keys stable across Undo / Redo.
  - `hostState` passes `results` for game seats only.
  - `phoneView`: `result` for its own seat only; the fallback from `verdicts` / `answers` with no `results`; page 2
    without `verdict` / `answer.verdict`; page 1 with them; `closed`; `final.of`; `shows`.
  - `legacyVerdicts` equals today's `verdicts` (`:1002-1110` cases), a ✍ verdict newer than a place included.
  - `phoneStatus` DD lines (`:500`, `:504`) are unchanged.
- `buzzer/phone/lines.test.ts`: `verdictLine` place words (`:59` "🥈 2nd place · +$3"); the partner words; `sheetGist`;
  `hostAwayLine` (`:38`).
- `buzzer/phone/cards.test.ts:191`: lateLine.
- `buzzer/src/room.test.ts`: the feature lists (`:189`, `:197`) gain `'results'`; `cleanState` for `results` (kind
  whitelist, key cap, `extra` caps, unknown seats dropped) beside `:3768-3807`; `page` taken on join, kept across
  hibernation, page 2 gets `result` and no `verdict`, page 1 gets both (`:2144-2155`, `:3768-3807`); `wager.shows` kept
  only on a DD; `final.of`.

#### e2e (asserting the old behaviour: update)

- `phonewager.mjs`:
  - `:192-193`: the DD box label.
  - `:368-369`: DD judged: now big "✔ Right! +$…" in green, small "Your Daily Double"; the others still "Player 1 got the
    Daily Double".
  - `:735-738`, `:771-773`: Final unchanged.
- `buzzerroom.mjs`:
  - `:300`, `:343`, `:361`, `:375`: "You’re 2nd in line".
  - `:389`, `:407-413`, `:424-440`, `:824`, `:863-886`, `:1604`: seat wording.
  - `:981-984`: "You got it!" for a closed buzzer with no result. It stays (a raw host state with no `results`): add a
    case with `results`.
  - `:1081-1112` (`deadSend`): "The connection dropped." becomes "Sending again…" then "✔ Sent" after the reconnect; add
    a teammate-newer case where nothing is resent.
  - `:1166-1216` nudges: add a DD result (one nudge, not two with its `seatsText`) and a fresh card (one); a late plate
    change (no second).
  - `:1211-1215`: "🥈 2nd place".
  - `:1366-1445`: Your sheet, and the hidden empty line.
  - `:1488`: "You came 2nd of 6".
- `teambuzz.mjs:382`, `:444`: "Your team is 2nd in line". `:780-782`: Your sheet.
- `buzzerlive.mjs:488`: the regex. `:703`: "Every name is taken".
- `cardrounds.mjs:66`, `:446`; `partnersend.mjs:565-569`; `phonecards.mjs:874-880`; `spyfall.mjs:486`: the late line and
  "freed your name".
- `everyone.mjs:289-297`, `:383`, `:626-632`: the same words, plus a ✍ clue with a 🎁 reward showing "· 🎟 +1".
- `partnerrace.mjs:236-257`: racers unchanged; add the picker's own "✔ Got it! +$…".
- `phonecards.mjs:442`, `:532`: no cue on ↻ Send again (the `vibrate` spy counts 60 ms now).
- `autosend.mjs`: the lock after judging still sends nothing (`closed`).
- `remotebuzz.mjs:721-730`: host toasts, unchanged.

The phone files fail on this Windows machine at baseline (fonts), so CI confirms them. Run them with
`node scripts/e2e-shard.mjs buzzerroom phonewager everyone teambuzz --quiet`.

### E.9 Docs

- `docs/SPEC.md`:
  - `:1536-1543` becomes one paragraph on Your result: kinds, release, `results` with the fallback, older pages.
  - The DD paragraph (`:1544`).
  - `:1022`: Your sheet.
- `docs/hosting.md`:
  - `:456`: nudges, now with a card.
  - `:472-484`: one result line, DD and partner included, the DD box wording.
  - `:508-512`: Your sheet.
- `docs/TOKENS-SPEC.md` §8: "Your tokens" becomes "Your sheet", as a one-line note (the spec stays the historical record).
- `docs/buzzer-server.md`: "Phone pages and versions": `PHONE_PAGE`, what an older page gets, and redeploy after
  updating.
- `docs/development.md`: a line on protocol skew (the matrix) for anyone adding a phone field.
- `CHANGELOG.md`: one line per step below. Steps that touch `buzzer/` say "needs the buzzer server deployed again", as
  `3af0c155` did.

Phone wording isn't in 🆕 What moved lately (that's for hosts).

### E.9a Keys

- Host: none change. `hostkeys.ts`, `keylist.ts`, `docs/keyboard-shortcuts.md` and the Enter / C / X judging keys are
  untouched (the round 1 Award/Enter and Final Enter decisions belong to other areas and don't touch phones).
- Phone: none change. Space or Enter buzzes, Enter sends a wager or answer, and P passes. Your sheet keeps its keys
  (Esc or a tap off it closes; the keys go back to the button, `main.ts:2245-2264`). The resend (§7.2) needs no key: it
  goes by itself.

### E.11 Build steps (each step lands alone in main, with its changelog line)

1. **E1** · **Phones: "2nd in line" for the buzz queue and "2nd place" for 🏅** (`main.ts:1962`, `lines.ts`, tests in §8).
   *Changed: "A phone's place in the buzz queue now reads "2nd in line", and a 🏅 place "🥈 2nd place" (needs the buzzer
   server deployed again)."*
2. **E2** · **Phones: a new private card gets the soft cue** (§7.1). *Fixed: "On an iPhone a new private card now gives the soft
   beep, as a pick or a verdict does (needs the buzzer server deployed again)."*
3. **E3** · *[Also the host-away line, the same on both screens (Part 4.1).]* **Phones: "Tap your name" everywhere a player reads "seat"** (§7.5, the e2e sweep). *Changed: "Phones say "your name"
   where they said "seat" (Pick your name, Every name is taken) (needs the buzzer server deployed again)."*
4. **E4** · *[Owns the phone's Your sheet; J11 is dropped.]* **Phones: Your tokens becomes Your sheet, and its line names what's inside** (§7.6). *Changed: "On phones, Your tokens
   is now Your sheet; with no token to sum up, the line under the name says what's in it (needs the buzzer server
   deployed again)."*
5. **E5** · **Daily Double: the phone's wager box says when it goes on stream** (`WagerAsk.shows`, room, page, hosting.md).
   *Fixed: "A Daily Double's wager box on a phone no longer says only the host sees it: it says it's shown on stream with
   the question, or if you show it (needs the buzzer server deployed again)."*
6. **E6** · **Phones: a wager or answer sent as the connection dropped goes again by itself** (§7.2). *Fixed: "A wager or answer
   sent just as a phone lost its connection is sent again once it's back ("Sending again…"), instead of asking the
   player to (needs the buzzer server deployed again)."*
7. **E7** · **Phones: the page says its version to the room** (`PHONE_PAGE = 1`, `page` in join / new, `PhoneSaved.page`; no
   behaviour change yet: every page still says 1). *Changed: "The buzzer room now knows which phone page each phone runs, so older ones keep
   working through updates (needs the buzzer server deployed again)."*
8. **E8** · *[Also passes `notIn` (D12), and takes the `'question'` and `'tiebreak'` result kinds from the start (Part 4.4).]* **Rooms: carry each seat's result (`'results'`, `cleanResult`, `phoneView.result` with the fallback, `closed`,
   `final.of`)**. The room only; the old fields are still passed to every page. *Added: "The buzzer room can carry each
   player's result in one place, for older apps too (needs the buzzer server deployed again)."*
9. **E9** · **Host: one result for every ruling (`seatResults` widened, sent with the old fields)**. The app only. Phones on
   page 1 or with an older room see no change. *Added: "The app now sends each phone one result for every kind of ruling:
   buzz-in, ✍, Daily Double, partner, the Final and 🏅."*
10. **E10** · **Phones: one "Your result" line for every ruling** (`render` reads `result`, one nudge key, DD and partner branches,
    `#card-status` gold, "You came 2nd of 6"; and `PHONE_PAGE` becomes 2 in this same commit, never earlier). *Changed: "A player's phone shows every ruling the same way, in green or
    red with the points and tokens won: the Daily Double now shows "✔ Right! +$1,000", and a partner clue each player's
    own share (needs the buzzer server deployed again)."*
11. **E11** · **Rooms: a new page gets only the result** (`page >= 2` leaves out `verdict` / `answer.verdict`; only pages from step
    10 on say 2, and they read `result`). *Changed:
    "Phones on the new page no longer get the old verdict fields (needs the buzzer server deployed again)."*
12. **E12** · *[Phase 16, by the rule in Part 4.4.]* **Later (open question 6): the app stops sending the old verdict fields to rooms that take results.** Keep them for rooms
    without `'results'`, and keep the room's fallback for older apps. *Removed: "The app no longer sends the old verdict
    fields to an up-to-date buzzer room."*

Steps 1-6 are independent of each other and of 7-12. Steps 7 → 8 → 9 → 10 → 11 → 12 are in order; 10 needs 8 deployed.
Every step runs `npm run build`, `npm test`, `(cd buzzer && npm run check)` and the e2e files it names, then the gate in
the background before pushing.

## Area F. The plates: one bar

Concept merge #6: the score plates and the RPG/board stats strip become one plates model, drawn as thin plates or
roomy cards, with a per-round "The plates show". It also builds round 1 decisions 4 and 5 (the 🏦 chip lists every game
token; the strip counts as the plates), the Plates and Standings renames, round 2 decision 12 (the "$" tag) and N53. Its
§2 settles where approved texts disagreed and is kept as written.

### F.2 Conflicts between approved texts, and what this spec does

1. **One tick or a per-round setting.** Round 1 5(a) has one tick. The later concept merge says the tick alone would
   "flood quiz plates or empty RPG cards" and requires a per-round setting. This spec does both: one "On the plates"
   tick per token (the game's default for every round), and a per-round "The plates show" in ⚖ This round's rules
   that can say "Nothing but the score" or "Only these". Migration (§4.5) writes a per-round list only where a game
   would otherwise change.
2. **"Nothing but the score" on the strip, and "what each existing game shows today".** With per-round lists both
   hold. A game set to Nothing but the score that has RPG or board game rounds gets their strip set written into those
   rounds at migration, so they look as they do today. From then on the game-wide setting covers every round without
   its own choice, the strip included.
3. **The Pot and a boss's HP on the strip (N53) and "what each existing game shows today".** N53 and the merge both
   call their absence a bug, so migrated games gain them: a game or opponent token ticked On the plates gets a card
   of its own on the strip. This is the one deliberate visible change for old games, and it gets its own changelog
   line. Mid-show reveals reaching the strip (👁) are the other fix, and only change what a host does from now on.
4. **"On the bar" or "On the plates".** The decisions file quotes the concept as "On the bar". Round 1 accepted
   "Plates" as the one name (theme field too) and decision 5(a) names the tick "On the plates"; `👁 Show on the
   plates` and "Nothing but the score" are already on screen and asserted in `tests/e2e/counters.mjs` and
   `src/play/rpg/hostops.test.ts`. **This spec keeps "plates" as the on-screen word**: the strip's roomy cards are
   "the plates" of RPG and board game rounds. "The bar" is only the code's word. All the words live in one place
   (§3), so switching to "On the bar" later is one commit. Open question Q1.
5. **"Standings" or "Results".** Round 2 decision 1 names the end screen's button "🏆 Results ▶" (another area). Round
   1 gives "Standings" to S and the end screen. This spec gives each word one meaning. **Results** is the end
   screen, the place you go to (that area's "🏆 Results ▶"). **Standings** is the ranked list of players: S's overlay
   ("📊 Standings"), 📋 Copy standings, and the end screen's list. The end screen's heading stays "Ann wins!". Q5.

### F.3 The concept and its words

- **The plates** (code: the bar) are the row of players along the stage. There is one model, `barFields`, and it has
  two drawings:
  - **thin plates** (`ScoreBar.svelte`) on a board, the Final's wagers and reveals, and in the ▭ Scores window;
  - **roomy cards** (`rpg/StatsStrip.svelte`) in RPG and board game rounds.

  Both carry each player's name in colour, the big number (the score or the round's headline token), the tokens and
  stats on the plates in this round, and a plate or card of its own for each game or opponent token on the plates.
- A token or stat is **on the plates** when the round's setting says so. In a round with no setting of its own, that
  means its own **On the plates** tick, unless the game's plates show nothing but the score. The host's 👁 Show on the
  plates / Hide from the plates (Session.shown) beats both for the rest of the show.
- The thin plates can't draw text or tags. They skip them, as the merge's doubt says. Text and tags appear only on
  the cards.
- **"Shows"** (who may see it) loses its strip/sheet split. Where a thing appears is the tick's job.

Exact on-screen words. The "now" column quotes the code; "after" is what this spec builds.

| Where | Now | After |
|---|---|---|
| A token's or stat's Shows (`StatsItemsEditor.svelte:172-177`) | Everyone, on the stats strip · Everyone, on the player sheet · 🔒 Only its holder · 🔒 Host only | **Everyone · 🔒 Only its holder · 🔒 Host only** (a game's or opponent's: Everyone · 🔒 Host only, unchanged, `:179-182`) |
| Its tick (`:545-556`) | On the plates (tooltip "On the players’ score plates, under the score (in every round)") | **On the plates** (tooltip: "On the players’ plates in every round: under the score on a board, on their card in RPG and board game rounds. ⚖ This round’s rules can pick others") |
| The block (`:873-904`) | heading "Score plates"; "The score plates show" · The tokens and stats ticked On the plates · Nothing but the score | heading **"Plates"**; **"The plates show"** · The tokens and stats ticked On the plates · Nothing but the score (unchanged options) |
| ⚖ This round's rules (`RoundRulesFields.svelte`) | (none) | new field **"The plates show"**: **As 💠 Tokens & stats says (🎟 Tickets, ❤ Lives)** · **Nothing but the score** · **Only these:** followed by one tick per thing, by `tokenHeading` |
| Round gist (`rulesgist.ts:76-77`) | "Plates: Tickets" (the headline) | headline: **"Big number: Tickets"**; the new rule, only when the round has its own: **"On the plates: nothing but the score"** / **"On the plates: 🎟 Tickets, ❤ HP"** |
| 👁 menu items (`hostops.ts:1186-1205`) | 👁 Show on the plates · Hide from the plates | unchanged words; they work in every round (§6.4) |
| Theme (`ThemeEditor.svelte:503-509`) | "Score bar": Bottom · Top · Hidden (show them with S, the scoreboard) | **"Plates"**: Bottom · Top · **Hidden (show them with S, the standings)** |
| Theme colour (`ThemeEditor.svelte:121`, `themepick.ts:27`, `theme.ts:222`, `historylabel.ts:872`) | Score bar / score bar color | **Plates background** / plates background color |
| Theme hint (`ThemeEditor.svelte:765`) | …set in 💠 Tokens & stats › Score plates. | …set in 💠 Tokens & stats › **Plates**, and per round in ⚖ This round’s rules. |
| S overlay heading on stage (`tools/ToolOverlay.svelte:69`) | Scores | **Standings** |
| S's overlay in other words (`host/goon.ts:425` TOOL_WORD, `host/PartnerControls.svelte:848`, `hostkeys.ts` N row "the scores or a sheet") | the scores | **the standings** |
| Headline field (`RoundRulesFields.svelte:145, 152`) | tooltip "The big number on the score plates…"; step "Plates show Tickets" / "Plates show the score" | tooltip "The big number on the plates…"; step **"Big number: Tickets"** / **"Big number: the score"** (so it never reads like the new "The plates show") |
| Board decor warning (`editor/BoardDecorEditor.svelte:614`) | Move it off the score bar… | Move it off **the plates**… |
| S on the host side (`ToolsControls.svelte:440`, `Play.svelte:4949`) | 📊 Scoreboard on screen | **📊 Standings on screen** |
| S in the keys list (`hostkeys.ts:162`) | 📊 Scoreboard on screen, or off it again | **📊 Standings on screen, or off it again** |
| S announced (`Play.svelte:6104`) | Scores on screen / Scores off screen | **Standings on screen / Standings off screen** |
| Remove a player (`playermenu.ts:190`, `Play.svelte:7308`) | …points leave the scoreboard | …points leave **the standings** |
| Theme leader glow (`ThemeEditor.svelte:759`) | Glow on the leader (tooltip "…with the most points glows…") | unchanged label; tooltip adds "In a round whose big number is a token, a small $ on the glow says it’s for points" |
| Headline round, leader's plate | (glow only) | **"$" tag**: the game's points symbol (`settings.currencySymbol` trimmed; a word symbol as itself, "pts"; blank: "pts"), `data-lead-tag`, title "Leads on points: the score decides the winner" |
| PlayerCard's Shows words (`rpg/PlayerCard.svelte:115-122`) | on the plates and the stats strip · on the plates (the player sheet otherwise) · on the stats strip · on the player sheet · … | **on the plates · on the player sheet · only its holder (their phone) and the host · host only** |
| Editor sub-heading (`StatsItemsEditor.svelte:560`), Shows tooltip (`:538`) | "…RPG and board game rounds have a stats strip too" | "…the plates show them (on a board under the score, in RPG and board game rounds on each player’s card)" |
| ▭ window (`AudienceApp.svelte:320-321`, `keylist.ts:18`) | ▭ Scores window | **unchanged** (Q2) |

Words that leave the UI: "stats strip", "score bar", "Score plates", "scoreboard" (as a name), and "📊 Scoreboard"
everywhere. Code names (`StatsStrip`, `ScoreBar`, `scoreBar`, `scoreBarBg`, `kind: 'scoreboard'`, `.sb`) stay, so
theme files and saved games keep working.

### F.4 Model

#### F.4.1 `StatField` (`src/lib/model.ts:1595-1626`)

- `audience: 'hud' | 'sheet' | 'holder' | 'hidden'` becomes `'sheet' | 'holder' | 'hidden'`. `'sheet'` now reads
  "Everyone". `'hud'` stays only in a legacy type for `migrateGame`, the way `ItemDef` does (TOKENS-SPEC §3).
  `statVisibility` (`visibility.ts:42-44`) already treats both as everyone, so nobody's eyes change.
- `onPlates?: true` means "On the plates", and is now allowed on every type: text and tags for the cards only.
  `repairStatField` (`model.ts:3076-3077`) stops dropping it for text and tags. It still drops it for 🔒 ones.
- `toolset.ts setStatType` (`:166`) stops deleting `onPlates` when the kind changes (it still goes for 🔒).

#### F.4.2 `RoundRules.plates` (`model.ts:390-403`)

```ts
/**
 * What this round's plates carry besides the big number: nothing but the score ('none': no token, and no 👁 Show), or
 * these tokens and stats, in the game's order (ids of fields everyone sees, players' and the game's or opponents'; an
 * empty list is "none picked": a token the host shows with 👁 still comes). Left out: each one's On the plates tick,
 * and the game's "Nothing but the score" (GameSettings.plates).
 */
plates?: 'none' | Id[];
```

- `ROUND_RULES` (`model.ts:3179-3185`) gains `'plates'` for `board`, `rpg`, `boardgame` and `final`. The Final's round
  is `game.rounds[session.currentRound]`, as `currentFinal` finds it (`session.ts:1373-1376`). Slides don't get it:
  they have no plates on stage, and the ▭ window uses the game's setting during slides.
- `repairRoundRules` (`model.ts:3197-3213`) adds `'plates'` to its key list (line 3200) and repairs it. A value that
  isn't `'none'` or an array of distinct non-empty strings is deleted, and an array is cut to 64 ids. **An empty array
  stays empty**: it is not `'none'`, because reveals still reach it (§4.3, §6.4). Ids of fields that are gone stay, as
  a gone headline does (`:3208`); the checklist says so (§4.6).
- **`Game.platesVersion?: number`** is new, next to `tokensVersion` (`model.ts:1024-1028`). `1` means "saved with one
  plates model". `newGame` writes it, and so does `migrateGame` at its end (as `tokensVersion` is, `:2298-2299`), with
  `PLATES_VERSION = 1` beside `TOKENS_VERSION` (`:2305-2306`). `fileio.ts:225` adds `|| data.platesVersion >
  PLATES_VERSION` to its "made with a newer version" refusal, for later versions of this app.
- `GameSettings.plates?: 'none'` (`model.ts:370-374`) is unchanged: it's the game's default, now for every round
  including RPG and board game rounds.

#### F.4.3 One reader: `src/lib/toolset.ts`

Next to `plateThings` (`:402-430`), `headlineField` (`:436-441`) and `gamePlates` (`:448-451`):

- `barRound(game, session)` gives the round whose plates show now:
  - `game.rounds[session.currentRound]` in the phases `board`, `clue`, `rpg` and `boardgame`, and in `final` while it
    shows plates;
  - none in `slides`, `tiebreaker` and `end`, which follow the game's setting.

  It uses the same guard style as `headlineField`.
- `barFields(game, session)` returns every field on the plates now, in catalog order, through `liveGame`, as
  viewers see them (`statSeenBy(f, STAGE_VIEWER)`, never 🔒). The rule:
  - The round's `plates` is `'none'`, or it has none and `settings.plates === 'none'`: nothing.
  - The round's `plates` is a list, empty included: the fields in it, plus those with `session.shown[id] === true`,
    minus those with `session.shown[id] === false`.
  - Otherwise: the fields with `onPlates` in the live game. `liveGame` already applies `shown`
    (`visibility.ts:92-101`).
- `plateThings(game, session, playerId, skip)` reads the player fields of `barFields` and drops text and tags, which
  the thin plates can't draw. `gamePlates(game, session)` reads its game and opponent fields. The signature of
  `gamePlates` widens from `Pick<Session, 'shown' | 'madeUp'>` to `Session`. Its callers (`AudienceView.svelte:381,
  706`, `ScoresView.svelte:27`, `hostops.ts:1229` until step 1 removes it) all have a full session.
- `cardFields(game, session)` is `barFields` for `StatsStrip`: players' fields of every type, without the headline.
  `shownStats(…, 'hud')` (`visibility.ts:63-65`), whose only caller is `StatsStrip.svelte:32`, goes; `shownStats(…,
  'sheet')` stays.
- Until step 7, the default for RPG and board game rounds with no setting of their own is today's strip set, with
  game cards and reveals (steps 4 and 5). Step 7 makes the default the ticks everywhere, once migration has written
  lists where needed.

#### F.4.4 Session

There are no new session fields. `Session.shown` (TOKENS-SPEC §6) keeps its meaning: true means on the plates in every
round for the rest of the show, false means off them. Since Show and Hide now act in a round that has its own list,
`shownChoice` (`visibility.ts:148-151`) changes. It deletes the key when the wanted state is what the current round
shows **without** the show's choice. Otherwise it sets the key. `setShown` (`toolset.ts:461-…`) compares against
`barFields` membership, not `f.onPlates` (line 463). `migrateSession` turns a `madeUp` field's `audience: 'hud'` into
`'sheet'`. Nothing else in a session changes.

#### F.4.5 Migration of old saves (`migrateGame`, `model.ts:2234`, by shape, idempotent, no `GAME_VERSION` bump)

The trigger is **a game without `platesVersion`**, not the shape of its fields. A game with no `'hud'` field can
still change otherwise: an RPG round, and `'sheet'` tokens ticked On the plates (`samples.ts:80`, a former item
`model.ts:2494`, the 🧪 Potion and 🍄 Character presets) would gain cards at step 7. After step 7 an old file and a
new one can have the same shape, so only a marker tells them apart. This runs after `migrateTokens`. Every `'hud'`
becomes `'sheet'`, `platesVersion` is stamped, and a second load does nothing. `migrateSession` turns `'hud'` into
`'sheet'` in `madeUp` whatever the game's marker says.

Per field, what it shows today and after (P = quiz plates, S = strip):

| Old audience | Old tick | Kind | P today | S today | New audience | New tick |
|---|---|---|---|---|---|---|
| hud | on | number / Yes-no | yes | yes | sheet | on |
| hud | off | number / Yes-no | no | yes | sheet | off (the round list carries it) |
| hud | — | text / tags | no (can't) | yes | sheet | **on** (plates skip it, cards show it) |
| sheet | on | number / Yes-no | yes | no | sheet | on (the round list leaves it out) |
| sheet | off | any | no | no | sheet | off |
| holder / hidden | — | any | no | no | same | off (as now) |
| game/opponent: hud or sheet | on | number | own plate | **never** | sheet | on: own plate and **own card (the N53 fix)** |
| game/opponent | off | number | no | no | sheet | off |

Then, for each RPG and board game round with no `plates` of its own:

- Today's card set is S: player fields with `audience 'hud'`, plus game and opponent tokens with `onPlates`, unless
  `settings.plates === 'none'`. The game tokens are the fix. With "Nothing but the score" they weren't on the plates
  either, so they stay off.
- The default after migration is D: the fields ticked after the table above, or nothing under "Nothing but the
  score". Only fields viewers see count.
- If S ≠ D as sets, write `round.plates = S` in catalog order. **An empty S is written as `[]`, never `'none'`**:
  today such a round's cards show no stats, but decision 5(a) wants 👁 Show to work there. `'none'` would hide it
  (§6.4). A test covers this.

Quiz rounds never get a list, since the tick reproduces P exactly. The Final has no list because its plates read the
tick, as now.

- **Session saved mid-show**: only `madeUp` changes. A reveal in `shown` keeps meaning "on the plates", which now
  includes the cards. That is the fix, in a show that was already running.
- **Goldens**: `src/lib/goldengames.ts:80, 533, 936` hold `'hud'` fields, so the LOADED outputs of
  `OLD_GAME_FILE`/`V1_GAME_FILE` change in `migrate.test.ts`. The goldens' inputs stay as they are.
- **Older app versions** opening a file saved by this one:
  - They ignore `platesVersion` (their `fileio.ts` checks only `version` and `tokensVersion`).
  - They see every field as `'sheet'`, so their RPG and board game cards show only names and scores.
  - They ignore `round.plates`. Their `repairRoundRules` deletes only the keys it lists, so the lists survive a round
    trip, though nothing there reads them.
  - Their quiz plates are unchanged.

  This goes in a Changed changelog line, as the tokens' older-version note did. The alternative is bumping
  `TOKENS_VERSION` to 2 instead, which makes older builds refuse the file with "made with a newer version…"
  (`fileio.ts:225-226`). Q3.

#### F.4.6 Editor-side model rules

- Deleting a token or stat (`StatsItemsEditor.svelte` `removeField`, `:127-149`) also takes its id out of every
  round's `plates` list, in the same step. A list left empty stays `[]` (none picked, reveals still come).
- `validate.ts` gets `platesProblems`, next to `headlineProblems` (`:612-627`). A round whose list names fields that
  are gone or 🔒 says "Round 2: its plates name 2 tokens that are gone or 🔒, left out". It never names a 🔒 one,
  because the checklist is on stream in one window. Level `warn`.
- `roundcopy.ts`: a copied round takes along every field whose id appears in its JSON (`roundcopy.ts:14-26`
  `usedBy`), so a plates list brings its tokens along, as a headline does. Unchecked: that the paste's id remap
  (`addThings`, `reidRound` in `ops.ts`) rewrites ids inside `plates` as it does `headline`. Add a `roundcopy.test.ts`
  case.
- `freshToken` (`StatsItemsEditor.svelte:103-108`) always starts a new token ticked On the plates. Today's "only if
  the game has no RPG or board game round" was there because those rounds read the strip's `'hud'`, which is gone.
  `newStatField` (`toolset.ts:76-85`) defaults to `audience: 'sheet'`.
- Presets (`toolset.ts:99-143`) keep their ticks: 🎟 Tickets, ❤ Lives, 🧪 Potion, 🍄 Character, 🏦 Pot and 👹 Boss HP
  are on the plates. ❤ HP, 💪 Power, 🪙 Gold and 🏷 Status, which today are strip-only (`'hud'`), start ticked only
  when the game has an RPG or board game round. This keeps "RPG and board rounds keep their strip set" for new games,
  and keeps a quiz-only game's plates as they are. Q4.

### F.5 Who sees what

- **The stage** (and the host's copy of it): thin plates or cards, by round mode, carrying `barFields`. Never a 🔒
  thing: `barFields` reads through `STAGE_VIEWER`, and a 🔒 token is only drawn after 👁 Show, which makes it
  everyone's for the show (TOKENS-SPEC §6).
- **The host panel in one window** (on stream):
  - ⚖ Rules mid-game (`RoundRulesFields` with `apply`) offers in "Only these" only fields everyone sees. The list of
    counters is filtered the way `RoundRulesFields.svelte:48` already is. A 🔒 token never appears, even one shown
    mid-show, because the list reads the game, not `liveGame`. The "As 💠 Tokens & stats says (…)" gist names only
    those fields.
  - The 🏦 chip lists every game and opponent token the panel may name: in one window never a 🔒 one
    (`counterChips`, `hostops.ts:1152-1154`).
  - The validation line never names a 🔒 field.
- **The ▭ Scores window** (`ScoresView.svelte`) always draws thin plates, and from step 6 with the current round's
  `barFields`. In an RPG round it shows the numbers and Yes/no stats the cards show, and skips text and tags. Today it
  shows the quiz plates' set there, which is the disagreement the merge names. Its geometry is unchanged.
- **Phones**: no change. `phonesheet.ts` ignores the plates (TOKENS-SPEC §8; checked: no `hud` or `onPlates` read in
  `src/lib/phonesheet.ts` or `buzzer/`). There's no protocol change, so phones on an older page are untouched. One
  indirect effect crosses into the "Your result" area: the extras a phone's result names come from `plateDiffs`,
  which reads `plateThings`, and that becomes per-round (§6.7, Q6).
- **The editor**: not on stream, so it shows everything, as today.

### F.6 Every feature of every part, and how it's kept

#### F.6.1 Thin plates (`src/play/ScoreBar.svelte`), kept as they are

- Picker light (`.plate.picker`, `:399-404`) and the Final's spotlight (`lit`).
- The Final wager ticks (`ticks`, `.tick` `:466-…`).
- The phone mark (`phones`, `.phone` `:446-460`).
- Score pops (`popOf`, `fitPop`) and coin blips (`BlipWatch`).
- Fixed plate geometry (`plateRow`, `plateRowRoom`, `plateScores` in `flow.ts`), and `reserve` for the join code and
  the countdown.
- Game and opponent plates (`extras`), their right-click (`data-game-plate`, `Play.svelte:5310`) and counting
  (`ScoreTicker`).
- Dragging a token plate to plate (`itemDrag`), the leader glow (`leaders`, `:89-100`), the headline (`head`, `big`,
  `snap`), "+N", and `data-plate-chip` / `data-token` / `data-plate-row`.

What changes:

- `plateThings` and `gamePlates` read `barFields`, so the row follows the round's setting.
- The "$" tag is new: `{#if head && leaders.has(p.id)}`. It's a span absolutely placed at the plate's top-left (left
  6px, top −18px, 34px tall, pill, `rgba(0,0,0,.75)`, border in `--value`), mirroring `.phone` on the right, so the
  plate never resizes. It shows in the stage's and the ▭ window's plates. With no headline the glow means points as
  ever, and there's no tag.
- `hostPlates` (`:2-8`, `:76-83`) is removed in step 1, since the 🏦 chip no longer depends on it.

#### F.6.2 Roomy cards (`src/play/rpg/StatsStrip.svelte`), kept as they are

- Avatars (`Avatar`, `:58`).
- Big bars (`:68-72`), hearts and "♥ 7/10" (`:73-78`, `heartsUpTo`).
- Text (`:88-89`), tags (`:79-80`), Yes/no (`:81-82`), and one of a kind by name (`:83-85`).
- "Held like a thing" tokens only while held (`chipAtZero`, `:86`).
- Compact past 6 players, no avatar past 9 (`:36-38`), and always one row (`:187-190`).
- Drag onto a party (`draggable`, `RpgStage.svelte:667`), the right-click player menu and drop target
  (`data-player-id`, `dropHover`).
- Only the current party with more than 12 players (`RpgStage.svelte:109`).
- The headline big with the score small (`:62-65`).
- The theme's Top/Bottom/Hidden (`RpgStage.svelte:110,142,665`; `BoardGameStage.svelte:56,78`).

What changes:

- Fields come from `cardFields` (§4.3), not `shownStats(…, 'hud')`.
- New (step 4): after the players' cards, one card per game or opponent token on the plates (`gamePlates`). It has no
  avatar, a name pill in the token's colour (`statColor`) reading `counterName`, and the value drawn as the players'
  stats are (bar, hearts or count). On the host's copy it carries `data-game-plate={f.id}`, so the existing
  right-click in `Play.svelte:5310` gives `counterMenu`. It isn't draggable and isn't a drop target. `compact`, `many`
  and `noAvatar` count players plus game cards (`players.length + extras.length`), and `compact`'s per-field product
  counts them too. The row stays one line. These cards are drawn even in the >12-player "only the party" view.
- Reveals (step 5): a token the host shows with 👁 appears on the cards. One they hide leaves them.
- "Nothing but the score" (step 7, or a round's own choice from step 6) leaves only the name, avatar and big number.

Not added, now: pops, blips, wager ticks, the picker light or the leader glow on the cards (Q7). Round 1's "only if
yes" note made them possible, but neither the concept nor the decisions ask for them, and `AudienceView.svelte:358-360`
deliberately leaves world rounds' changes to the cards.

#### F.6.3 The editor

- **💠 Tokens & stats** (`StatsItemsEditor.svelte`):
  - Shows has three options (§3). `whereOf`, `showsOf` and `setWhere` (`:183-197`) drop the `'hud'` branch.
  - The tick and `setPlates` (`:198-202`) are kept and also offered on text and tags stats. Today only a Yes/no stat
    renders the tick (`:861-862`); text and tags gain it, with the tooltip "On the cards in RPG and board game rounds
    (the thin plates have no room for words)".
  - The Plates block (`:873-904`) keeps its select. Its "On the plates:" chips line (`:889-896`) adds per-round
    exceptions after the chips: "Own choice in ⚖ This round’s rules: Dungeon (❤ HP, 🪙 Gold) · Final (nothing but the
    score)", `data-plates-rounds`, built like `headlines` (`:270-280`).
- **`visibility.ts` setters**: `StatShows` (`:269`) becomes `'plates' | 'sheet' | 'holder' | 'hidden'`, with
  `'plates-sheet'` and `'hud'` folded into `'plates'` and `'sheet'`. `statShows`/`setStatShows` (`:272-293`) and
  `setStatWhere` (`:249-252`) follow. Every saved state still maps to one choice.
- **⚖ This round's rules** (`RoundRulesFields.svelte`, the editor and mid-game ⚖ Rules):
  - A new `{#if has.includes('plates')}` field after "Big number on the plates" (`:142-163`): a select
    `data-round-plates`, with '' (As 💠 Tokens & stats says (…), the gist listing up to three headings then "+N"),
    `none`, and `pick` (Only these).
  - Choosing `pick` seeds the list with what the round shows now, so nothing moves until a tick changes. Unticking
    every box leaves `[]` ("Only these:" with none ticked), which is not Nothing but the score: 👁 Show still works
    there.
  - Under it, one tick per field (`data-round-plates-pick`): the players' tokens and Yes/no stats everyone sees, text
    and tags only in RPG and board game rounds, then game and opponent tokens marked "· its own plate".
  - Each change is one step through `set(…)` (`:56-65`), named "On the plates in round “Dungeon”: ❤ HP, 🪙 Gold" or
    "…: nothing but the score". Mid-game it goes through `apply`, as the headline does.
  - `set`'s key union (`:56`) gains `'plates'`.
- **Theme** (`ThemeEditor.svelte`): labels only (§3). The keys `scoreBar` and `scoreBarBg` stay.

#### F.6.4 👁 Show on the plates / Hide from the plates (TOKENS-SPEC §6), kept

These keep:

- one undo step;
- every holder;
- never written to the game;
- the masked `quiet` words;
- dropped piles re-looked in the same step (`hostops.ts:1201-1204`);
- no "+1" pop on a reveal;
- the label switching by state (`shownLabel`).

What changes: the state read is `barFields` membership in the current round, not `onPlates`. `showItems`
(`hostops.ts:1186-1188`) hides 👁 Show when the current round shows nothing but the score (its own `'none'`, or the
game's with no own choice), except Hide for one shown already. It works in RPG and board game rounds: the chip menus in
👥 Players, and a game card's right-click on the strip.

#### F.6.5 The 🏦 chip on the tools row (round 1 decision 4)

- `chipCounters` (`hostops.ts:1223-1231`) becomes `counterChips` (`:1152-1154`): every game and opponent token the
  panel may name, always. The `onStage` parameter and the `hostPlates` store go.
- `ToolLauncher.svelte:79` uses `counterChips`. Its look stays: "🏦 Pot 500 · 1 more ▾", 🔢 for one with no symbol,
  and the menu of each token's − 1 · ＋ 1 · ✎ Set… · 👁 (`:526-537`, `:84-89`).
- A plate's right-click keeps the same menu, so both work.
- The tools row's width must still fit at 1280. The chip is there more often now, so `hostlayout.mjs` must still pass
  with a game that has a plated Pot.
- Later (docs/TOKEN-BANK-SPEC.md Part C, the owner's answers of 2026-12-11): the chip's menu is now the 🏦 Bank's box
  (The game's − value ＋ and ▾ at its top, then every token the players can hold), and the chip is every token's: it
  shows in any game with a token, its face still the game's first token ("🏦 Pot 500 · 1 more ▾"), else "🏦 Bank ▾".
  It can appear mid-show in one case only: a game with no token at all, once one is made up tonight (a card's
  ＋ Token… › Something new); undoing that step takes it away again.

#### F.6.6 The round's headline (`RoundRules.headline`), kept

`headlineField` is unchanged: never on the Final, the tiebreaker or the end screen, only a player's own token everyone
sees. It's taken out of the plates' row and the cards' fields, as now. Its gist moves to "Big number: …" (§3). Who wins
still goes by the score, and the "$" tag says so on stage.

#### F.6.7 What changed on the plates (`platediff.svelte.ts`), kept

`feed` keeps taking a player's first look down silently, revealed tokens seeded (`revealedOnPlates`), `near()` for
phone results, and `reset()`.

New: the ids that **enter** the set because the round's set changed (a new round, or a ⚖ change mid-game) are seeded
the same way. `feed` keeps the last set's ids (`#set`) and filters `plateMoves` for the new ones, as it does for
`revealed` (`:66-71`). Without this, going from a board to an RPG round whose list adds HP would blip "❤ +10" and
put it on a phone's result.

Flag for the "Your result" area: from step 6 a phone's extras name the tokens on the plates **this round**. Today it's
the quiz set in every round.

#### F.6.8 Where else plates are read, kept

- `ShopView.svelte:28-33` `onPlate` ("the buyer's plate already shows what they pay with") reads `plateThings`, so it
  follows the round. It's on the board only (AudienceView `shopBuyer`), so the board round's set.
- `AudienceView.svelte` `platesUp`/`changesHere` (`:334-360`): unchanged. World rounds still don't say changes at the
  foot.
- `flow.ts` `plateRow`/`rowBlips`: unchanged. They're fed `plateThings`.
- `HostPanel.svelte:467` `head`: unchanged.

#### F.6.9 Standings (S), kept

The S toggle (`overlay.ts:599-602`), its `under` behaviour, 📋 Copy standings (`ToolsControls.svelte:446-452`) and
`standingsText` keep. Only the words change (§3). The overlay class `.sb` and `kind: 'scoreboard'` stay. Add
`['📊 Standings', '📊 Scoreboard']` to `RENAMED` (`keylist.ts:11-…`). Keep the existing `['📊 Scoreboard', '📊
Scores']` line until it ages out, so both old names find S.

### F.7 Keys

No key is added or moves. S keeps its key and changes its name (§3, §6.9). I and Shift+I are unchanged. Right-click on
a card or plate is unchanged, and a game card's right-click joins it (§6.2).

### F.8 Tests

#### F.8.1 Unit (Vitest), with the existing asserts that change

- `src/lib/visibility.test.ts:107-…` ("shownStats: the strip’s and the sheet’s"): the `'hud'` case goes, and
  `shownStats(…,'sheet')` stays. `:202-…` ("a stat’s one “Shows” choice"): four choices now, and every saved state
  maps to one.
- `src/lib/toolset.test.ts:1422-1500` (plates' thin row, "Plates show: nothing but the score", 👁 shown, game plates)
  and `:1500-1540` (headline): rewritten over `barFields`. New cases:
  - a round's `'none'` beats the ticks;
  - a round's list beats the ticks and the game's `'none'`;
  - `shown` true or false beats a list;
  - text and tags are dropped from `plateThings` but kept in `cardFields`;
  - 🔒 is never there;
  - tiebreaker, end and slides follow the game.
- `src/lib/migrate.test.ts`:
  - `:1110-1124`: `onPlates` is now kept on text and tags (`:1118`, `:1120` flip). On 🔒 it's still dropped.
  - `:1212` (a `'hud'` Tickets): loads as `'sheet'`.
  - New: the §4.5 table, one game with a quiz round and an RPG round, asserting what each draws before and after (via
    `plateThings`/`cardFields`), including `plates: 'none'` and a Pot; idempotence (load twice); a mid-show session
    whose `madeUp` has `'hud'`.
  - New: a game with **no** `'hud'` field, an RPG round and a ticked `'sheet'` 🧪 Potion. It migrates (no
    `platesVersion`); the RPG round gets `plates: []`, so its cards stay empty, and a 👁 Show of the Potion still
    reaches them. A file with `platesVersion: 2` is refused (`fileio.test.ts`).
  - Goldens `OLD_GAME_FILE`/`V1_GAME_FILE`: the LOADED outputs change.
- `src/lib/rules.test.ts:97-140` (the round's fold and ⚖ notes): gist "Big number: …" and "On the plates: …".
  `repairRoundRules` for `plates`: bad values, the 64 cap, `[]` kept as `[]`, a slides round loses it. These cases go
  wherever `repairRoundRules` is tested now (`migrate.test.ts` or `rules.test.ts`: unchecked).
- `src/lib/validate.test.ts`: `platesProblems`, which never names a 🔒 field.
- `src/play/rpg/hostops.test.ts:902-925`: `chipCounters` expectations become a stable list (`['pot','boss','doom']`
  whatever is plated; `['pot','boss']` in one window). Also `showItems` in a round with its own list or `'none'`.
- `src/play/platediff.svelte.test.ts`: a round change that adds a token to the set says nothing, and `near()` stays
  empty.
- `src/lib/visibility.guard.test.ts:20-36`: `StatsStrip.svelte` is already covered (`:64`). Add
  `src/editor/RoundRulesFields.svelte` and `src/lib/rulesgist.ts` to `FILES`, since they read audiences through
  `statSeenBy`.
- `src/lib/keylist.test.ts` and `src/play/whatmoved.svelte.test.ts`: the new RENAMED and WHAT_MOVED lines.
- `src/lib/itemcsv.test.ts:100`: unchanged (a former item still imports ticked).

#### F.8.2 e2e (old asserts, then new checks)

- `tests/e2e/counters.mjs` runs on this Windows machine, so new checks go here:
  - `:593-660`: Shows options become `'Everyone | 🔒 Only its holder | 🔒 Host only'`. The `savedTix('hud', …)`
    waits become `'sheet'`. The block heading is "Plates" and "The plates show" (`[data-plates-show]` options are
    unchanged).
  - `:334-413`: "one window: no 🏦 chip on the tools row (Pot and Boss have plates…)" (`:349-351`) and the clue-open
    appear/back-on-board disappear (`:400-413`) become "the 🏦 chip lists Pot and Boss whether or not their plates are
    up".
  - `:564-592` (headline): add the "$" tag on the leader's plate with Glow on the leader on, and none in a round
    without a headline.
  - New section "⚖ This round’s rules › The plates show": nothing but the score in one round, Only these in another,
    both saved, undone and redone, kept after a reload. In one window mid-game, no 🔒 token is in the list.
- `tests/e2e/rpg.mjs` (fails locally on fonts, so CI confirms it). Its games use `audience: 'hud'` (`:81`,
  `:433-434`, `:1056`), so these checks now go through migration:
  - `:709` "🪙15", `:856` `goldOf`, `:2209` "HP 9" and `:1797` must still pass;
  - `:685` reads card widths, and game cards must not be counted among player cards.

  New: a Pot card on the strip, and a 👁 reveal reaching the cards.
- `tests/e2e/boardgame.mjs:1068-1110` (12 players, one row): add a plated Pot and assert one row of 13 cards.
  `:1132-1170`: unchanged.
- `tests/e2e/smoke.mjs:886-889`: the combobox name 'Score bar' becomes 'Plates', and the Hidden option becomes
  "Hidden (show them with S, the standings)". `:1743-1749`: still no Scoreboard button, and the S overlay is still
  `.ov .sb`.
- `tests/e2e/a11y.mjs:632-634`: `/Scores on screen/` becomes `/Standings on screen/`, `/Scores off screen/` becomes
  `/Standings off screen/`.
- `tests/e2e/teambuzz.mjs:543`: "Its points leave the scoreboard" becomes "…the standings".
- `tests/e2e/stream.mjs:2563`: the label 'the Scoreboard' is only the message; the selector `.sb .line` is unchanged.
  Optional: assert the heading reads "Standings".
- `tests/e2e/hostlayout.mjs:271` checks the old WHAT_MOVED line "📊 Scores → 📊 Scoreboard", and keeps passing if
  that line is left in place. Add the width check from §6.5.

### F.9 Docs

- `docs/SPEC.md`:
  - §7, Audience View, lines 2021-2068 (the plates' thin row, game plates, the 🏦 chip, headline): describe one model,
    two drawings, the per-round setting, the chip's stable list, the "$" tag, and game cards on the strip.
  - Also `:121`, `:265`, `:287`, `:360`, `:657`, `:679`, `:1027-1051`, `:1198`, `:1435-1445`, `:1510`, `:1852`,
    `:1897`, `:2248-2272` wherever they say "stats strip", "score bar" or "Scoreboard".
- `docs/TOKENS-SPEC.md` §5: the token row's Shows becomes "Everyone, 🔒 Only its holder, 🔒 Host only" (line 169), and
  §6's reveal "on the plates" includes the cards (lines 205-216). Add a line under §2: "the plates" include RPG and
  board game rounds' cards.
- `docs/GAMES-MAKER-SPEC.md:68, 215, 289, 574-681, 981`: the same words.
- `docs/hosting.md:368, 387, 396, 412, 603`, `docs/making-games.md:130`: plates in every round, the round's own choice,
  and the 🏦 chip.
- `docs/keyboard-shortcuts.md:53, 120`: S is "📊 Standings".
- `src/play/hostkeys.ts:162`; `src/lib/keylist.ts` RENAMED.
- `src/play/whatmoved.svelte.ts`, one line per user-visible step (`:42` and `:78` stay as history):
  - "📊 Scoreboard is 📊 Standings";
  - "🎨 Theme › Score bar is Plates";
  - "A token's Shows is Everyone, 🔒 Only its holder or 🔒 Host only: On the plates says where, in every round";
  - "⚖ This round's rules › The plates show".
- `CHANGELOG.md`: one line per step (§10).

### F.10 Build steps

Each step is one commit straight to `main`, with its changelog line under `## Unreleased`, and passes `npm run gate`
on its own. Steps 1-5 need no model change.

1. **F1** · **`Tools row: the 🏦 chip lists every game token, plated or not`**
   - Change: `chipCounters` becomes `counterChips`; remove `hostPlates`; ToolLauncher.
   - Tests: `hostops.test.ts:902-925`, `counters.mjs:334-413`, a hostlayout width check.
   - Changelog, Changed: "The 🏦 chip on the tools row always lists every game token (the Pot, a boss's HP), whether or
     not its plate is on the stage, so it no longer comes and goes."
2. **F2** · **`Plates: a small $ on the leader's glow in a round whose big number is a token`**
   - Change: ScoreBar tag, ThemeEditor tooltip.
   - Tests: `counters.mjs` headline section.
   - Changelog, Added: "In a round whose big number is a token, the leader's glow carries a small $ (the points symbol):
     the score still decides who wins."
3. **F3** · **`Standings: S's overlay and its names say Standings (was Scoreboard)`**
   - Change: ToolOverlay heading, ToolsControls, Play heading and announce, hostkeys (S and N rows), goon.ts
     TOOL_WORD, PartnerControls "the scores", playermenu and Play remove text, ThemeEditor Hidden option, RENAMED,
     WHAT_MOVED, keyboard-shortcuts.md.
   - Tests: `a11y.mjs:632-634`, `teambuzz.mjs:543`, `smoke.mjs:889` (option text only).
   - Changelog, Changed: "S puts 📊 Standings on screen (it was the Scoreboard, headed Scores); removing a player says
     their points leave the standings."
4. **F4** · **`RPG and board games: the Pot and a boss's HP get a card on the stats strip`**
   - Change: StatsStrip extras, `compact` counts, `data-game-plate`.
   - Tests: `rpg.mjs`, `boardgame.mjs:1068-1110`.
   - Changelog, Fixed: "In RPG and board game rounds, a game or opponent token on the plates (the 🏦 Pot, 👹 Boss HP)
     shows as a card of its own after the players' instead of vanishing; right-click it for − 1, ＋ 1, ✎ Set…."
5. **F5** · **`RPG and board games: 👁 Show on the plates reaches the stats strip`**
   - Change: StatsStrip adds `shown === true` tokens and drops `shown === false`.
   - Tests: a `toolset.test.ts` unit, a `rpg.mjs` check, and a `counters.mjs` reveal in a board game round if one runs
     here.
   - Changelog, Fixed: "A token shown on the plates mid-show (👁) now shows in RPG and board game rounds too, and Hide
     takes it off there as well."
6. **F6** · **`Rounds: ⚖ This round's rules can say what the plates show`**
   - Change: `RoundRules.plates`, `ROUND_RULES`, `repairRoundRules`, `barRound`/`barFields`/`cardFields`, plateThings,
     gamePlates and StatsStrip read through them, platediff seeding, `showItems`/`setShown`/`shownChoice`, the
     RoundRulesFields field, the gist ("Big number: …"), `platesProblems`, `removeField` pruning, roundcopy. The default
     per kind is still today's (quiz: ticks; world: strip set). The headline's step words become "Big number: …".
   - Tests: §8.1 rules, toolset, validate, platediff, hostops; the new `counters.mjs` section.
   - Changelog, Added: "⚖ This round's rules › The plates show: a round can show nothing but the score, or pick its
     own tokens and stats, on a board's plates or an RPG or board game round's cards. The ▭ Scores window follows it."
7. **F7** · **`Tokens: On the plates means the plates in every round (the stats strip's own Shows choice is gone)`**
   - Change: retire `'hud'`, migration §4.5, the default for world rounds becomes the ticks, "Nothing but the score"
     covers the cards, the editor's Shows has three options and the tick on text and tags, `freshToken`/presets/
     `newStatField`, PlayerCard words, `StatShows`, `Game.platesVersion` with `PLATES_VERSION` and the `fileio.ts`
     refusal.
   - Tests: §8.1 visibility, migrate (table, goldens, idempotence, session), toolset; `counters.mjs:593-660`;
     `rpg.mjs` via migration (CI).
   - Changelog, Changed:
     - "A token's or stat's Shows is Everyone, 🔒 Only its holder or 🔒 Host only, and its On the plates tick puts it
       on the plates in every round: under the score on a board, on each player's card in RPG and board game rounds.
       Saved games show what they showed: a round whose cards had other tokens keeps them as its own choice in ⚖ This
       round's rules."
     - "Nothing but the score now covers RPG and board game rounds' cards too, except rounds that keep their own
       choice."
     - "An older version of the app opening a game saved by this one shows names and scores only on RPG and board game
       rounds' cards."
8. **F8** · **`Plates: the theme's Score bar and the editor's Score plates are called Plates`**
   - Change: ThemeEditor, themepick, theme.ts warning, historylabel, StatsItemsEditor heading, sub-text and tooltips
     that say "stats strip", BoardDecorEditor's "off the score bar", WHAT_MOVED.
   - Tests: `smoke.mjs:886-888` combobox name.
   - Changelog, Changed: "🎨 Theme › Score bar and its colour are Plates and Plates background, and 💠 Tokens & stats ›
     Score plates is Plates: one name for the players' row in every round."
9. **F9** · **`Docs: one plates model`**
   - Change: SPEC.md, TOKENS-SPEC.md, GAMES-MAKER-SPEC.md, hosting.md, making-games.md (§9), if not already done in
     steps 1-8. No changelog line, since docs aren't user-noticeable.

## Area G. 🤫 Cards

Concept merge #7 (partner-clue cards in the one cards-out store) and round 1 #6 (one 🤫 Cards button for
sending and for the cards out). Every feature of every part is listed in G.6 with how it is kept.

### G.2 The concept and its words

- A **card out** is a private 🤫 card the host sent to some players that is still out. "Out" means its round, its tile
  or the host has not taken it back.
- There is **one store** of cards out, `Session.cards`. It holds:
  - the 🤫 Cards tool's sends;
  - a tile's or a Final's cards (TileCards);
  - an action's offers (CardOffers);
  - 🪟 Show to the card window;
  - 🎭 deal cards (marked `deal`);
  - **from now on, a 🤝 partner clue's sends** (marked `partner`).
- There is **one tools-row button for cards**: **🤫 Cards**. 🎭 Deal… stays its own button. The 🪟 card window's own
  button stays while that window is open (see Q3).

Exact on-screen labels. The reports gave three of them: `🤫 Cards`, `🤫 Cards · 2 out` and `Out now (2)`, plus the
"orange" rule. Every other label below is **proposed here** and marked (P). The owner may reword those without
changing the build.

| Where | Label |
|---|---|
| Tools row button, none out | `🤫 Cards` |
| Tools row button, cards out | `🤫 Cards · 2 out` (`· 1 out` for one) |
| The same button with words hidden (≤1240 px with a mouse, the narrow touch rules) | `🤫` or `🤫 2` |
| The same button, orange | When a card out isn't all on the phones (today's `outWarn`), partner rows included |
| Pop-up (dialog) name (P) | `Cards` |
| Pop-up, first line (P: the ▸/▾ and the empty wording) | `▸ Out now (2)` folded, `▾ Out now (2)` open. With nothing out: `Nothing out now` (muted, no fold) |
| Pop-up, a ⚠ on the fold (P) | `▸ Out now (2) ⚠` when a row would be orange (still folded) |
| Pop-up, second part (P: the heading) | heading `Send a card`, then today's CardSend form, the 🪟 picker, and the pinned Lasts / 📤 Send foot |
| A plain row (unchanged) | `Card 2 → Ann · ✓ seen · until you take it back` |
| A partner group's heading (P) | `🤝 Movies $200` (the open tile, as the board names it: `clueName`) |
| A partner row (P) | `Clue tip → Bob (describer) · ✓ seen · until the tile closes`. The name is `clueCardName` ("Card 1" when unnamed), as the 🤝 box's own row shows it. Recipients are as `recipientsText` words them ("Bob (describer)", "the rest of Red Team") |
| A partner row's state words (P) | `changed since it went: 📤 Send changes in the 🤝 box` ('changed') and `changed in the editor: off the phones until ↻ Send again` ('edited'), plus today's `sentLine` words (uploading, late phone, left off) |
| Row buttons, both kinds | `↻ Send again`, `↩ Take back`, `📋 Copy words`, `📋 Copy picture` (as `CardsOut.svelte` today) |
| CardSend's "already out" line (P: "Out now" replaces "the cards out"; `Out now ▴` is new) | `Card 2 is out to them already: ↻ Send it again in Out now, or ↩ Take it back first`, then a small `Out now ▴` button that unfolds Out now and scrolls to that row. Without phones: `Card 2 is out to them already: ↩ Take it back in Out now first to show it again` |

The word "cards out" stays in tooltips and the docs as the plain phrase. The host-facing names are "🤫 Cards" and
"Out now". The editor's tab is also "🤫 Cards" (cards made ahead). That is the same idea, the cards this button sends;
see Q4.

### G.3 Model changes (`src/lib/model.ts`, `sentcards.ts`, `partner.ts`, `session.ts`, `toolset.ts`)

#### G.3.1 `SentCard` (`model.ts:1239`)

Add one field:

```ts
/**
 * 🤝 A partner clue's send (its clue's id): made only by the 🤝 box's presses (📤 Send, 📤 Send and start, ↻ Send
 * again, 📤 Send changes). Its content is that clue's card ({ clue, card }), until 'tile' (tile: the clue). Its label is
 * '' (no "Card N"): Out now lists it under its clue by the card's own name. On the wire it stays
 * `pc:<clue>:<card>:<at>` (partner.ts cardId), one card per part (`~g/~q/~o/~p`) and the team's line (`~t`), so a
 * phone, the room, `cardsSeen` and the late rule see exactly what they saw before. Out only while
 * `session.partner?.clue` is this clue. A player taken out is dropped from it for good (as dropFromSends did).
 */
partner?: Id;
```

- `to[].part` already exists on `CardTo` (`model.ts:1202-1216`, "Sends only"). Partner entries keep filling it
  (`sendTo`, `partner.ts:1120`).
- `label: ''` for partner entries. Only those may have an empty label.
- Several entries may share `(partner, content.card)`. 📤 Send changes adds a new entry for whoever was added and
  shrinks the old ones, which keep their `at` and so their wire ids. That is one entry per send, as `CardSend[]` was.

#### G.3.2 `PartnerState.sent` (`model.ts:1373`)

- Removed from the type. It is read only by the migration (§3.5), through a local `LegacyPartner` type.
- `CardSend` (`model.ts:1227`) stays exported for that type and the migration, marked "old saves only".
- `PartnerState.ready` and `PartnerState.copied` stay where they are. They are the 🤝 box's ⇡ and 📋 notes, not
  cards out.

#### G.3.3 `OpenClue` (`model.ts:1781`), so Undo keeps today's behaviour

Today ▦ Done ▶ board is a step (`closeClue`, `toolset.ts:1352`). Its `closed` OpenClue keeps `partner` with its
`sent` (`clueState`, `toolset.ts:1297-1313`). So Ctrl+Z, or ↶ Reopen "as it was" (`reopenClue`, `toolset.ts:1394`),
puts the partner cards back on the phones under the same ids (`openAgain`, `toolset.ts:1323-1336`). Session.cards is not
in a step (`capture`, `toolset.ts:1002-1039`: "the sends change outside any step"). Moving the sends would lose them
on that Undo. So:

- `OpenClue.cards?: SentCard[]` holds that clue's partner entries as the clue closed (`clueState` copies
  `session.cards.filter(c => c.partner === clueId)`).
- `openAgain` puts them back into `session.cards` (dropping any entry with the same `partner` and `at` first, so a
  redo never doubles one).
- `shutAgain` goes through `backToBoard`, which drops them (§3.4).
- A tile's own cards (non-partner, until 'tile') are **not** added. Today they are not restored either, and this
  merge doesn't change that (see Q5).

#### G.3.4 `sentcards.ts`

- **New `wireId(c)`.** For a partner entry it is `cardId(c.partner, { card: c.content.card, at: c.at })` (`pc:`),
  else `sentCardId(c)` (`sc:`, `sentcards.ts:38`). Every place that keys by `sentCardId` goes through `wireId`:
  - `cardrow.ts:69` `seenSeats`, `:99` late;
  - `ToolLauncher.svelte:110, 131`;
  - `CardsOut.svelte:75`;
  - `TileCards.svelte:181`;
  - `DealDialog`;
  - `phones.svelte.ts:442` `roomCardSeen`;
  - `cardwindow.ts:123`.

  Partner rows compare `cardsLeftOff` and `cardsLate` by `sendOf(id)` (`buzz.ts:798`), as `roomCardSeen` already does.
- **`stillOut`** (`sentcards.ts:145`) gains, first: a partner entry is out only while
  `session.phase === 'clue' && session.partner?.clue === c.partner && tileNow(...) === c.partner`, and its card is
  still on the clue (`sentSlide`). Then every place that drops partner state drops its sends with no extra code:
  - `backToBoard` (`session.ts:1074`);
  - `goToRound` (`:1185`);
  - `backToLastRound` (`:1259`);
  - a rebase that ends the partner state (`:2208`, `:2215`);
  - `openClue` on another tile (`:587`);
  - `themedemo.ts:28`.

  `dropOverCards` (`:190`) already runs at the first three and on load. Add it after the rebase's partner lines
  (`session.ts:2215-2224`). That replaces the `takeBack` loop at `:2219` for deleted cards (`sentSlide` is undefined,
  so the entry is not out).
- **`OutSession`** (`:153`) gains `partner`.
- **`cardsOut`** (`:160`): partner entries pass through it like any other.
- **`listedCards`** (`:181`) keeps leaving out `deal` and lists partner entries.
- **New `outRows(game, session)`** returns what Out now shows, in send order:
  - `{ kind: 'card', card: SentCard }` for each plain listed card;
  - `{ kind: 'partner', clue, card: ClueCard, n, sends: SentCard[] }` once per partner card with any send, at the
    place of its first send.

  The button's count is `outRows(...).length`.
- **`nextLabel`** (`:98`) and **`tidy`** (`:104`) ignore partner entries. "Any card out" for the numbering means any
  non-partner entry, so the app's Card N numbering stays exactly as it is today.
- **`repairSentCards`** (`:339`):
  - accepts `label === ''` when `partner` is a string and `content` is `{clue, card}` with `clue === partner`,
    `until === 'tile'` and `tile === partner`;
  - accepts `to[].part` only from `'giver' | 'guesser' | 'other' | 'solo'`, and drops the field otherwise;
  - drops any entry that doesn't fit.

  It never widens: `member` and `except` keep their checks (`partnercards.test.ts` "a damaged save never widens").
- **`sendCardAgain`** and **`takeBackCard`** (`:250`, `:260`) refuse partner entries (`return false` / no-op). Those go
  through the partner verbs (§3.5), which act per card, across all its sends.

#### G.3.5 `partner.ts`: the 🤝 verbs work on `Session.cards`

Same names, same meanings. Their first argument becomes
`session: Pick<Session, 'players' | 'cards' | 'lastCard'>` (was `Seats`), and `s: PartnerState` stays for the parts.

- `cardSends(session, s, card)` (`:1100`) returns `session.cards` entries with `partner === s.clue` and
  `content.card === card`.
- `sentSeats`, `sentTo` (`:1103`, `:1109`) are unchanged over those.
- `sendCards` (`:1137`) appends a `SentCard { id: newId(), at: sendAt(...), label: '', to: sendTo(s, to), content: { clue: s.clue, card }, hash: cardHash(card), until: 'tile', tile: s.clue, partner: s.clue }`.
  It is a new array, not a push.
- `takeBack` (`:1151`) removes every entry of that card.
- `sendAgain` (`:1161`) removes them, then adds one at a new `at`. It still collapses to one send.
- `sendChanges` (`:1174`) shrinks the old entries' `to` (each keeps its `at`, so its id), removes those left empty,
  and adds one for whoever was added. It still never widens an old id.
- `sendState` (`:1191`) is unchanged over the new reads: 'unsent' / 'sent' / 'changed' / 'edited'.
- `dropFromSends` (`:1216`) drops the seat from that clue's partner entries and removes those left empty. It is still
  called from `removePlayer` (`session.ts:507`), so the drop is for good. Other cards keep their place, as now.
- `filesWanted` (`:1290`) reads `cardSends(session, s, …)`.
- **Migration, `partnerSendsToCards(session)`**:
  - Moves `session.partner.sent` (already checked by `repairPartnerState`, `session.ts:2745-2753`) into
    `session.cards` as above, keeping `at`, `hash`, `to` (with `part`), and deletes `sent`.
  - Does the same for every `ActionEvent.closed/opened.partner.sent` in `actionLog` and `actionRedo`, into that
    OpenClue's `cards`.
  - It is idempotent: once `sent` is gone there is nothing to move.
  - It is detected by shape: no `GAME_VERSION` bump, as in TOKENS-SPEC §9.
  - `migrateSession` (`session.ts:2288`) runs it after `repairPartnerState` and before `repairSentCards`, so the moved
    entries are checked like any other.

#### G.3.6 Readers re-pointed (each must read the one store)

- **`buzz.ts:581` `partnerCards`.** Builds from `cardSends` and the open clue, grouped per part exactly as now, with
  `~t` the same. It skips edited entries, as now.
- **`buzz.ts:645` `sessionCards`.** Skips partner entries, because `partnerCards` builds those.
- **`roomCards` (`:681`) / `hostCards` (`:689`).** Unchanged, so the bytes on the wire are unchanged (test in §8).
- **`roomCardCount` (`:711`).** Its `edited` count leaves out partner entries. Today an edited partner send takes no
  room slot while an edited plain card keeps one. Keep that.
- **`roomCardsAfter` (`:719`).** Clones `cards` deeply, because partner verbs rewrite entries.
- **`ofThem` / `partnerCount` (`:747-753`).** The text is unchanged: the room counts one card per part, Out now one
  row per card, and "3 of them this partner clue's" explains why the two numbers differ.
- **`cardwindow.ts:102`.** The partner loop goes. Partner entries come through the `cardsOut` loop (`:112`) with their
  lines from `cardLines` (already there for 🪟 Show) and `wireId`.
- **`cardfiles.svelte.ts:86, 113`.** `cardsWanting` reads `cardSends(session, s, …)`. `sentSlides` (`:96`) skips
  partner entries, which `cardsWanting` covers.
- **`phones.svelte.ts:441-446` `roomCardSeen`.** One `live` set: `cardsOut(...).map(wireId)`.
- **`phones.svelte.ts:603-607` (Free seat toast).** One pass over `outRows`, so a partner card is named once, not
  twice:
  - a partner row by `clueCardWords`;
  - a plain row by its label.
- **`HostPanel.svelte:633` `partnerUnsent` and `:1183` `sentNote`.** Read `cardSends(session, partner, …)`.
- **`HostInfo.svelte:120-125` `cardOut`.** Keys `cardsSeen` by `wireId`.
- **`PartnerControls.svelte`.** Every `sendCards / sendAgain / sendChanges / sendState / cardSends / sentTo /
  sentSeats` call gets `session` first. Its `inWindow` (`:488`) finds by `content.clue` and `content.card`, which a
  partner entry also has. It **must add `!c.partner`**. Otherwise it would match the partner sends, and its ↩ would go to
  `takeBackCard`, which refuses partner entries.
- **`partner.svelte.ts:149, 383-445, 757-778`.**
  - `partnerClock` and `partnerTakeBack` follow the new signatures.
  - The unsent count follows them too.
  - ↩ Put back (keep tile)'s "saw / got" ask keys `cardsSeen` by `wireId`.
- **`Play.svelte:3025, 5042`** (Enter's 📤 Send and start). Same.

#### G.3.7 Every reader of the store, and whether it takes partner entries

These read `Session.cards` today and will see partner entries from step 3, unless they filter them. Checked with
`grep -rn "cardsOut(\|cardsHeld(\|listedCards(\|session\.cards"` over `src/`.

| Reader | Today | Partner entries | Why |
|---|---|---|---|
| `buzz.ts:647` `sessionCards` | builds `sc:` cards | **skip** | `partnerCards` builds them, per part (§3.6) |
| `buzz.ts:712` `roomCardCount`'s `edited` | counts edited cards | **skip** | an edited partner send holds no slot today |
| `buzz.ts:723` `roomCardsAfter` | shallow copy | **include**, deep copy | partner verbs rewrite entries |
| `buzz.ts:773` `cardsFullText` `dealAll` | `deal` only | n/a | filters `deal` |
| `cardfiles.svelte.ts:94` `sentSlides` | files of cards out | **skip** | `cardsWanting` covers partner, by `ready` too |
| `cardwindow.ts:112` | 🪟 cards | **include** (it replaces the loop at `:102`) | lines from `cardLines`, id `wireId` |
| `deals.ts:447, 456, 461, 477, 506, 677`, `DealDialog.svelte:232, 328` | `deal` only | n/a | filters `deal` |
| `RoundNav.svelte:144` | `until === 'round'` held | n/a | partner entries are 'tile' |
| `App.svelte:1022`, `Play.svelte:777` | quick cards' slide media | n/a | partner content is `{clue, card}` |
| `Play.svelte:922` 🤫 Just you line on stream | tile cards → `tileCardFor` | n/a, guarded by `!session.partner` (`:918`) | keep the guard. With it removed, a partner send would put "has a private question" on stream |
| `Play.svelte:2805` go-on check `tileCardsLeft` | the open tile's unsent cards | n/a, `cardHolder` excludes partner clues (`:2794`) | keep |
| `partner.svelte.ts:782` ↩ Put back (keep tile)'s ask | `until === 'tile'` cards, by `label` | **skip** (`!c.partner`) | the partner sends have their own "saw / got" ask just above (`:757-778`). Without the skip it asks twice, with an empty label |
| `CardSend.svelte:177` `mine` (" · out" on a 🤫 Card) | `saved` content | n/a | partner content is never `saved` |
| `CardSend.svelte:438` `already` | same card, same players, as long | **skip** | a match would print an empty label. A partner send isn't "this card from the tools row" (Q2) |
| `CardsOut.svelte:26` / `ToolLauncher.svelte:97` | `listedCards` | **skip** in step 3, **include via `outRows`** in step 4 | |
| `HostInfo.svelte:134` `heldOut` | a non-partner tile's card | **skip** (`!x.partner`), defensive | it is only called for other tiles |
| `TileCards.svelte:103` `sentOf` | a non-partner tile's card | **skip**, defensive | TileCards never shows for a partner clue |
| `PartnerControls.svelte:488` `inWindow` | the 🪟 Show entry | **skip** | see §3.6 |
| `phones.svelte.ts:442` `roomCardSeen` | live ids | **include**, by `wireId` | |
| `phones.svelte.ts:608` Free seat toast | labels | step 3: **skip**; step 4: one pass over `outRows` | |
| `phones.svelte.ts:671` forget `cardsSeen` | `!partner.sent && !cards` | `!session.cards?.length` alone | |
| `persist.ts:403` kept game's `cards` | `HostCard[]` (wire) | unchanged | it is the wire list, byte-identical |

### G.4 Who sees what

- **Host panel in one window (on stream).**
  - The tools row shows only `🤫 Cards · N out`: a count, as today's `🤫 N cards out`.
  - The pop-up opens with Out now folded, showing only `▸ Out now (N)`.
  - Unfolded, the rows show what `CardsOut` shows today: labels, who, state, lasts. There are no 🤫 Card or tile card
    names on plain rows (`data-card-from` stays two-windows-only, `CardsOut.svelte:91-101`).
  - Partner rows add only what the 🤝 box shows on stream at the same moment: the open tile's name, the card's own name
    or number, and who has it with their part word.
  - `⚠ Viewers can see this window: it says who got each card, never what's on it.` stays at the foot of Out now
    (`CardsOut.svelte:136`).
  - Nothing of a card's content is ever in the panel. CardSend's typed words stay hidden unless shown; see C3 on 🫣 Peek (Area C, §7).
- **Host panel with the audience window.** The same, plus `data-card-from` on plain rows as today.
- **Stage, audience window, ▭ scores window.** Untouched.
  - `forViewers` already deletes `cards` (`session.ts:1574-1576`), so partner sends no longer reach viewers' copies.
    Today they did, inside `partner` (who got which card, never content), and no viewer code read them. That is a
    small privacy gain, with nothing lost.
- **Phones.** No change.
  - The `HostCard` list is byte-identical: the same ids, `to`, lines, `shared`, `open` and order.
- **Phones on an older page, and the buzzer server.**
  - No change.
  - No buzzer deploy.
  - Card ids are opaque to the room and phone; nothing parses `pc:` or `sc:` (checked in `buzzer/src`, `buzzer/phone`).
- **🪟 Card window.** Shows the same cards as now: partner sends to a whole seat, with their lines.
- **An older host build opening a save made after this.** Its `repairSentCards` drops the partner entries (no
  `Card N` label), so an open partner clue's sent cards come off the phones until the host presses ↻ Send again or
  📤 Send. Everything else loads. The tokens spec accepted the same kind of loss; see Q1.

### G.5 Keys

- None added or changed.
- 🤫 Cards has no key, as 🤫 Send a card… and the cards out had none.
- The 🤝 box's Enter (📤 Send and start), T and the partner keys are unchanged.
- Esc closes the 🤫 Cards pop-up as it closes today's two. Inside, Esc first closes a window opened from it (🗜 Make
  smaller), and the pop-up stays (`cardlimits.mjs:429`).
- A player's menu keeps "the boxes' own" verbs from inside the pop-up's Send part (📤 Send to Ann only, ＋ Add Ann;
  `slots.svelte.ts:71-87`).

### G.6 Every feature, and how it is kept

#### G.6.1 🤫 Send a card… (now the Send part of 🤫 Cards: `CardSend.svelte`, unchanged inside)

- Recipient choice is kept. Who gets it:
  - players or teams;
  - people on a team;
  - everyone;
  - ⇄ everyone else.
- What it sends is kept:
  - one of the editor's 🤫 Cards;
  - a tile's or a Final's card (one-window listing rules, `CardSend.svelte:184-209`);
  - a quick one (words, file, 🖼️ Media, link, slide on screen).
- How long it lasts is kept: the round, or until taken back (a 🤫 Card starts as its own).
- 📤 Send keeps its refusals:
  - nothing goes until it's pressed;
  - never more than `CARDS_MAX` (`data-cards-full`);
  - never a card made in the editor again to exactly the same players for as long (`already`, `:434`). Its line now
    points at Out now (§2).
- Without phones, 📋 copies and 🪟 Show are kept.
- `pinned` stays (`:75-95`):
  - the Lasts / 📤 Send foot is pinned;
  - `scrollMore` fades the edge;
  - the box given the keys scrolls clear of the foot;
  - "✓ Card 3 sent to Bob" (`data-card-said`) sits above the foot, with its 📋 row.
- With `preset` (an action's offer, `CardOffers`) it is untouched. That is not the tools row.
- The pop-up stays `wide` (380 px, `ToolLauncher.svelte:664`) and scrolls in the fixed-height panel, as the send box
  does today. Out now sits above `Send a card`, inside the same scroll.

#### G.6.2 The cards out (now Out now: `CardsOut.svelte`, kept as the folded part)

- Rows are the same: label, →, who, `data-card-from` (two windows), state (`sentLine`), lasts, the 🖼️ left line with
  🗜, and the 📶 slow line with 🗜.
- Buttons are the same:
  - ↻ Send again (only when phones get cards and the row isn't left off);
  - ↩ Take back;
  - 📋 Copy words;
  - 📋 Copy picture.
- 🎭 deal cards stay out of it, counted under 🎭 Deal… (`listedCards`).
- A player taken out is left off a plain row and keeps their place on it (`cardsOut`, `:160`).
- One sent with 🪟 Show to the card window (Q6 may group it for display; the 🤝 box's `showInWindow`, `PartnerControls.svelte:495-499`; a tile's;
  the Send part's) stays a plain `Card N` row, as now. It is not a partner entry.
- A 🤫 Cards send of the open partner clue's own card (possible today from the Send part's tile list) also stays a plain
  `Card N` row with its own Lasts. The 🤝 box doesn't count it, as now (Q2).
- Orange (`outWarn`, `ToolLauncher.svelte:107-111`) now also covers partner rows (a late phone, a file that didn't go
  up, left off). That is the same rule.

#### G.6.3 Partner rows in Out now (new home, same verbs)

- They are grouped under `🤝 <tile>` while the clue is open. The group goes when the tile closes, the answer's judged
  and closed, or the clue stops being a partner clue (§3.4). One row per card with any send: all its sends together,
  as the 🤝 box's row reads them.
- ↻ Send again calls the 🤝 box's `again` (`PartnerControls.svelte:501-509`, `sendAgain`), with `retryFiles` first.
- ↩ Take back calls `partnerTakeBack` (`partner.svelte.ts:422-434`). That sends the room state at once and forgets
  the files.
  - `ToolLauncher` gets `onpartnertakeback` beside `oncardtakeback` (`Play.svelte:7094-7095`), or one handler taking a
    row.
- 📋 Copy words and 📋 Copy picture use the 🤝 box's copy, so `markCopied` (`partner.ts:1205`) notes it and the box's
  📋 mark agrees.
- 📤 Send changes is **not** in Out now. The row says `changed since it went: 📤 Send changes in the 🤝 box`. The
  choice of who gets it lives in the box, by Swap and the chips.
- ↻ Send again is offered on a partner row only when the 🤝 box offers it ('sent' or 'edited', `cardsOn`). The
  judged-clue list's ↩ Take back (`PartnerControls.svelte:1203-1219`) stays too.
- Rows say nothing of the per-part split or the team's `~t` line. Those are wire details.

#### G.6.4 The 🤝 box keeps its own list (`PartnerControls.svelte`)

Every part is unchanged in look and behaviour:

- the per-card rows with chips, Everyone else, Nobody and `(changed)` ↺;
- 📤 Send, ↻ Send again, 📤 Send changes, ↩ Take back, 🪟 Show, 📋, ⇡ Get it ready;
- "nobody yet";
- `fullGo`'s line;
- 📤 Send and start (Enter) and ⏱️;
- ⇄ Swap: a sent card that follows a part asks first and is marked 'changed' until 📤 Send changes. Recipients are
  worked out again (`swap`, `:303-340`);
- a new partner chosen asks "📤 Send changes / Leave it with Ann" (`choosePartner`, `:222-242`);
- ✔ Got it / ✘ Missed, and the judged one-line list.

What the 🤝 box keeps, and the phones see the same:

- **Per-part lines** with {giver}/{guesser}, one card per part, each marked `shared`. Which card a phone has stays as it
  was sent (`to[].part`).
- **The team's line.** "🎯 Your team is guessing! Zoe describes" (`~t`), never the card.
- **Send changes keeps the old ids.** It narrows them and never widens them.
- **Edits.** A card edited in the editor since is off the phones until ↻ Send again. A card deleted is taken back
  (rebase).
- **A player taken out** is dropped from partner sends for good (`dropFromSends`). An Undo of the removal doesn't put
  them back on a partner card, as today. On other cards they keep their place.
- **Undo** of ▦ Done ▶ board and ↶ Reopen "as it was" bring the partner sends back under the same ids (§3.3).
- **A host reload** keeps them under the same ids (`partnercards.test.ts:445`).
- **The status row** says `🤫 card 1 sent to Bob` / `🤫 2 cards sent` (`HostPanel.svelte:1183`).
- **`partnerUnsent`** drives the ringed 📤 Send and start.
- **The checklist and HostInfo's** `· sent to Bob · ✓ seen`.
- **The room limit** is shared across all cards (`roomCardsFull`). The refusal texts are unchanged.
- **Uploads.** Only a press starts one (`filesWanted`). ⇡ Get it ready stays in `PartnerState.ready`.

#### G.6.5 🎭 Deal… (kept apart, `DealDialog.svelte`)

- The button is unchanged: its state on the button, orange, `data-deal-tool`.
- Its cards stay in `Session.cards` with `deal`, never listed in Out now, never counted on 🤫 Cards. They are counted
  under the deal.
- Its refusals (`dealFullText`) are unchanged.

#### G.6.6 🪟 Card window

- The picker stays inside the pop-up, in CardSend's `more` slot (`ToolLauncher.svelte:426-430`).
- `🪟 Cards: Ann` stays on the row while the window is open (`:477-492`), as does the ⚠ line
  `data-card-window-warn` (`:549-553`). Q3 asks about a rename.

#### G.6.7 The tools row's room

- The row loses one button for good: the cards out came and went beside 🤫 Send a card….
- 🤫 Cards is always there, at the place 🤫 Send a card… held (before 🎭 Deal…).
- The `.cardsout` width rules (`ToolLauncher.svelte:600-631`) go:
  - "≤1280: cards out as 🤫 2";
  - the 1520 / 1760 pairs with 🔇 and 🎭.
- 🤫 Cards follows the 🤫/🎭 rule instead:
  - its `.word` ("Cards", " · N out" minus the number) is hidden up to 1240 px with a mouse and in the narrow touch
    rules (`:571-599`);
  - the number stays, so it reads `🤫 2`;
  - the `:has()` pairs keep 🔇 and 🎭.
- The stage never shrinks (the panel's height is fixed). Check 1024, 1280, 1366 and 1920 at 720/1080 in
  `hostlayout.mjs`.

### G.7 Edge cases settled

- **Out now with a partner group and plain rows.** In send order, the group at its first send.
- **The count.** `· N out` counts Out now rows (one per partner card, not per part). The room-full texts count room
  cards, and "N of them this partner clue's" explains the difference (unchanged).
- **Numbering.** The app's `Card N` stays as today; partner entries never take or hold a number (§3.4).
- **A partner card with sends only to players taken out.** Not listed (`cardsOut` filters). It is gone anyway, since
  taken-out seats are dropped for good.
- **Two windows → one window mid-show.** Out now folds when the pop-up opens again (it is never remembered open).
- **Exit › Keep & leave, and the kept game's Resume.** The cards out stay out under their ids (`phones.svelte.ts:718`),
  partner entries included (they are in `cards`).

### G.8 Tests

#### Unit (Vitest)

- **`src/lib/partnercards.test.ts`** (55 uses of the old store).
  - Port every case to `session.cards`, the same assertions:
    - ids;
    - Send changes keeps old ids;
    - ↻ renews one;
    - ↩ removes all;
    - edited is off;
    - a removed player is dropped;
    - per part;
    - team `~t`;
    - a reload keeps ids (`:445`);
    - damaged sends dropped (`:456`);
    - Resume with edits (`:472`).
  - **New: the wire is byte-identical.** For each fixture, `hostCards()` on a session built the old way (a JSON
    fixture with `partner.sent`) after `migrateSession` equals a golden captured from main before the change.
- **`src/lib/sentcards.test.ts`.** Add:
  - `nextLabel` and `tidy` ignore partner entries;
  - `repairSentCards` accepts a well-formed partner entry and drops a widened one (a `member` turned into a whole
    seat), a wrong `until`, or a label on a partner entry;
  - `stillOut`: a partner entry goes when `session.partner` is null, on another clue, or the card is deleted;
  - `outRows` groups one partner card's sends into one row at its first send's place.
- **New `src/lib/partnermigrate.test.ts`.**
  - `partnerSendsToCards` moves `partner.sent` and an action log's `closed.partner.sent`.
  - It runs twice to the same result.
  - `migrateSession` order.
- **`src/lib/toolset` steps.** Extend `src/lib/toolset.test.ts` (closeClue, already imported at `:54`):
  ▦ Done then Ctrl+Z brings the partner sends back under the same ids; Ctrl+Y drops them; ↶ Reopen "as it was" does
  the same.
- **`src/lib/cardwindow.test.ts`** (`:133` "a partner clue's sends and the cards out together"). Same output from the
  one store.
- **`src/lib/deals.test.ts`** (`:378-471`). The refusal texts are unchanged, now with partner entries in `cards`.
- **`src/lib/buzz.test.ts`.** `roomCardCount` still leaves an edited partner send out and counts an edited plain card.
- **`src/play/host/cardrow.test.ts`.** `sentLine` keyed by `wireId`.
- **`src/lib/keylist.test.ts`.** The new RENAMED pairs (§9).

#### E2E (files that assert the old two buttons or the old list; a new helper keeps it short)

- **Add to `tests/e2e/helpers.mjs` `cardsTool(page)`**, a hook helper. It returns:
  - the button: `[data-cards-tool]`, which keeps `data-cards-out-count`;
  - the dialog: name `Cards`;
  - `openSend()`;
  - `openOutNow()`: opens and unfolds, and returns `[data-cards-out]`.

  Every file below uses it instead of the old names.
- **Old names to replace:**
  - `button '🤫 Send a card…'` and dialog `'Send a card'`:
    - `cardsend.mjs:292, 447, 513, 545, 648, 720`;
    - `cardrounds`;
    - `cardaction`;
    - `savedcards.mjs:523`;
    - `finalcards`;
    - `deal.mjs:491, 565`;
    - `spyfall.mjs:616`;
    - `partnerteams.mjs:529`;
    - `phonecopies.mjs:711`;
    - `a11y.mjs:814-826`;
    - `smoke.mjs:2029-2031`.
  - `[data-cards-out-count]` and the dialog `'Cards out'`:
    - `cardsend.mjs:361-421, 621, 672-713`;
    - `cardrounds.mjs:357, 457, 478, 921, 948`;
    - `cardlimits.mjs:404-429`;
    - `savedcards.mjs:637-786`;
    - `deal.mjs:549`;
    - `hostlayout.mjs:2470-2537`.
- **Assertions that change meaning:**
  - "`🤫 2 cards out`" becomes "`🤫 Cards · 2 out`" (`cardsend.mjs:362, 407`, `cardrounds.mjs:457, 921`).
  - "no cards out: the tools row says nothing of them" (`cardsend.mjs:621`, `cardrounds.mjs:478`) becomes "the
    button reads `🤫 Cards`, count 0".
  - "1024 px: 🤫 2" (`cardsend.mjs:410-413`) stays, on the one button.
  - `cardlimits.mjs:405` "🤫 Send a card… closes it" becomes "Out now stays unfolded while the Send part is used".
- **Width and label checks:**
  - `hostlayout.mjs:21, 1079, 1201-1205` and `:2417-2537`, the section "🔇 Stop sounds and cards out on the board".
    Rewrite it as "🔇 Stop sounds and 🤫 Cards". The row never grows by a button now.
  - `touchsize.mjs:12, 199`: words `🤫 Cards` on touch.
  - `audio.mjs:1026-1047`: the tooltip starts `🤫 Cards: `.
- **New checks:**
  - **`partnersend.mjs`.**
    - After 📤 Send and start, the button reads `🤫 Cards · 1 out`.
    - Out now shows `🤝 <tile>` with the card's row.
    - ↻ Send again from Out now gives a new `pc:` id, and the room's state shows the same ids otherwise.
    - ↩ Take back from Out now takes it off the phones, and the 🤝 box's row reads unsent.
    - A row 'changed' after a new partner says to use the 🤝 box.
    - In one window, Out now folded when opened (`offStream`).
  - **`partnerteams.mjs`.** The team's `~t` line is never a row.
  - **`onestage.mjs:384` ("partner cards out").** Re-measure. The stage keeps its size with the pop-up open.
  - **A reload mid-partner-clue with a session saved the old way** (a fixture with `partner.sent`). The same `pc:` ids
    after the reload, nothing sent again. Put it in `partnersend.mjs`, beside its reload part.

### G.9 Docs to update

- **`docs/PARTNER-CLUES-SPEC.md`.**
  - §12.2 and the P3 paragraph at `:1248`: one 🤫 Cards button with Out now, and partner sends listed there.
  - §14.4 and §18.2: partner sends in `Session.cards` (`partner`), with the wire id unchanged.
  - The model block near `:1993` and the table at `:1241-1246`.
  - Files map `:2359`.
- **`docs/SPEC.md`.**
  - `:938`, the pop-ups list: 🤫 Cards replaces "🤫 Send a card…, … the cards out".
  - `:999`, `:1079`, `:1205-1211`.
  - `:1898-1905`: "🤫 Cards: Out now (folded) lists the cards out by number, a partner clue's under its tile, …".
- **`docs/hosting.md`** `:116`, `:376`, `:554-565`: "🤫 Cards › Send a card", "Out now", 🪟 Card window "(in 🤫 Cards)".
- **`docs/making-games.md:129`**: "During the show, 🤫 Cards in the tools row sends one…".
- **In-app text:**
  - `src/editor/CardsEditor.svelte:2, 168, 259`;
  - `Editor.svelte:1626`;
  - `CardBar.svelte:56`;
  - `SavedCardEditor.svelte:79, 92` ("↩ Take back in 🤫 Cards › Out now");
  - `validate.ts:1050, 1059` ("in 🤫 Cards you can't tell them apart");
  - `CardOffers.svelte:3-5`;
  - `TileCards.svelte` header;
  - `DealDialog.svelte:7`;
  - `ToolLauncher.svelte:1-4`;
  - `CardsOut.svelte:1-7`;
  - `CardSend.svelte:1-17, 446-454`.
  - Keep `validate.test.ts:975, 988` in step with `validate.ts`.
  - `ActionListEditor.svelte:106` keeps "🤫 Send a card", which is an action's button, not the tool.
- **`src/play/whatmoved.svelte.ts`**, a line under game:
  "🤫 Send a card… and 🤫 N cards out are one button, 🤫 Cards (· 2 out, orange when a phone missed one). Its box starts
  with ▸ Out now (2), folded, then Send a card; the 🪟 card window's picker is in it. A 🤝 partner clue's sent cards are
  in Out now too, under their tile. 🎭 Deal… stays its own button."
- **`src/lib/keylist.ts` RENAMED:**
  - `['🤫 Cards', '🤫 Send a card…']`;
  - `['🤫 Cards › Out now', '🤫 N cards out']`.
- **`docs/development.md`**: nothing.
- **`CHANGELOG.md`**: one line per step (§10).

### G.10 Build steps (each lands alone on main, with its changelog line)

1. **G1** · **The one 🤫 Cards button (UI only, no store change).**
   - Merge the `card` and `out` menus in `ToolLauncher.svelte` into one pop-up: Out now (CardsOut, folded) above
     CardSend (pinned, with the 🪟 picker).
   - Button labels, `data-cards-tool` with `data-cards-out-count`, the width rules (§6.7), the `already` line with
     `Out now ▴`.
   - Add the `cardsTool` helper and move every e2e file in §8 to it.
   - WHAT_MOVED and RENAMED, and the in-app text in §9.
   - Partner sends are not listed yet.
   - Changelog, Changed: "🤫 Send a card… and the cards out are one button, 🤫 Cards (“🤫 Cards · 2 out”): its box
     starts with Out now, folded, then Send a card."
2. **G2** · **`wireId` and one reader per card (refactor).**
   - Add `wireId`, route every `sentCardId` keying through it, and route `cardsSeen` and late checks through `sendOf`.
   - Add the `hostCards` golden test (captured now, before step 3).
   - Nothing users notice: **no changelog line.** Its title says it's a refactor, e.g. "Cards: one id helper for
     every card on the wire (no change on screen)".
3. **G3** · **Partner sends live in `Session.cards`.**
   - §3.1-§3.6: the `partner` field, the verbs on `session.cards`, `stillOut`, `nextLabel`/`tidy`, `repairSentCards`,
     the migration (session and action log), `OpenClue.cards` for Undo, every reader.
   - Out now still leaves partner entries out (`listedCards` filters `partner` for this step only).
   - Unit tests in §8. `partnersend`, `partnerphones` and `partnerteams` pass unchanged, which proves the wire is the
     same.
   - Changelog, Changed (users notice only that it isn't broken; this is the line for the save format): "Saves: a
     partner clue's sent cards are kept with the other cards out (older saves move over when opened; an older app
     opening a newer save drops them from the phones until ↻ Send again)."
4. **G4** · **Partner sends listed in Out now.**
   - `outRows`, the `🤝 <tile>` group and partner rows (§6.3), `onpartnertakeback` into ToolLauncher, the count
     including them, orange including them.
   - The Free seat toast in one pass (`phones.svelte.ts:603-607`).
   - The partner e2e additions in §8.
   - Changelog, Changed: "🤫 Cards › Out now lists a partner clue's sent cards too, under its tile, with ↻ Send again
     and ↩ Take back, and counts them on the button."
5. **G5** · **Docs.**
   - PARTNER-CLUES-SPEC, SPEC, hosting.md, making-games.md (§9), if not already done with steps 1 and 4.
   - No changelog line (docs only), unless hosting.md's user guide changes. Then: "Help: the hosting guide says where
     the cards out are now."

Steps 1 and 2 are independent and can land in either order. Step 3 needs 2, and step 4 needs 3.

## Area H. Who's up

Concept merge #8: one "who's up" read and one set of verbs over the board's picker and the board-game turn. It
also builds round 1 #5 and decision 6 (P and Shift+P in a board game: the hint now, moving the turn in H4), the "Pass"
and "Roll-off" rename rows (H5 also takes the wheel's roll-off sites), and the turn banner's sign (H6).

### H.2 The concept and its words

**Who's up** is the one player whose go it is now:
- on a board (phases `board` and `clue`), and in every round that isn't a board game: **the picker**
  (`session.currentPickerId`), which can be nobody;
- in a board game (phase `boardgame`): **whose turn it is** (`bs.order[bs.turn]` of that round's
  `session.boardgames[round.id]`), always someone while there are players.

The two stores stay as they are. "Who's up" is a read and a set of verbs, never a third field.

On-screen words. Kept labels are listed so a builder doesn't "fix" them.

| Where | Board (picker) | Board game (turn) |
|---|---|---|
| Status / turn box | "★ Ann picks", "Who picks first?", "Who picks?" (kept) | "Ann’s turn: 🎲 Roll, then ▶ Move…" (kept) |
| Make it theirs | "★ Make the picker" (player menu), "★ Ann" (chip menu), P then N (kept) | "🎲 Make it their turn" (player menu, kept), a click on their name in the turn order (kept), P then N (**new**, step 4) |
| Pass | **"★ Next seat picks (Bob)"** (was "⏭ Pass to Bob") | "Next turn ▶" (kept; Shift+P runs it, step 4) |
| Pass, nobody up yet | **"★ First seat picks (Ann)"** (was "⏭ Start with Ann"; proposed, see §10) | n/a (a turn is always someone) |
| Pass, nobody to pass to | **"★ Next seat picks"**, greyed (was "⏭ Pass to the next seat") | n/a |
| Clear | "☆ Clear the picker", "★ Ann picks now · ☆ Clear" (kept, picker only) | none (kept: a turn is always someone) |
| Roll for it | **"🏁 Roll-off: who picks"** (was "🏁 Roll for it", status line and chip menu) | **"🏁 Roll-off: who goes first"** (new line in the stage's turn menu; proposed wording, see §10) |
| Pick-a-player wheel landed | "★ Make Ann the picker" / "★ Ann picks the next clue." (kept) | **"🎲 Make it their turn"** / **"🎲 It’s Ann’s turn."** (step 1) |
| P pending chip | "Picker: press 1–N" (kept) | **"Whose turn: press 1–N"** (step 4) |
| Stage | the plate's picker glow (kept) | the turn banner: **"🎲 Ann’s turn"**, **"🎡 Ann’s turn"** or **"Ann’s turn"** by the round's mover (step 6) |
| Phones | "Your pick!" / "Your team’s pick!" + "Tell the host which clue" (kept) | "Your turn!" / "Your team’s turn!" + the round's name (kept) |
| Action target (editor) | **"Whoever’s up (★ picker, 🎲 turn)"** (was "The picker (★)"; proposed wording, see §10) | same |

The other roll-off labels from the same round 1 row (step 5): "🎲 Roll for it" in a buzzer tie becomes **"🏁 Roll-off:
who answers"**, and "🎲 Tiebreaker roll-off" becomes **"🏁 Roll-off for the win"**. The tools row's general
**"🏁 Roll-off"** button keeps its name: its ticks decide who rolls.

Words that leave the UI: "⏭ Pass to Bob", "⏭ Start with Ann", "⏭ Pass to the next seat", "🏁 Roll for it",
"🎲 Roll for it", "🎲 Tiebreaker roll-off", "The picker (★)". "⏭" stays for ⏭ Skip next turn / a turn skipped, and for
the buzzer's ⏭ Skip until the buzzer area renames it "⏭ Ann passes" (§10).

### H.3 Model

**No stored shape changes, no `GAME_VERSION` bump, no session field, no migration.**

- `Session.currentPickerId` (`src/lib/model.ts:1458`, `docs/SPEC.md:247`) and `BoardGameState.order` /
  `turn` (`model.ts:3380-3385`) stay exactly as they are.
- `Who` (`model.ts:1708-1709`) keeps `'picker'` as its stored value. Only its meaning widens: "whoever's up". A new
  stored value (`'up'`) is rejected on purpose: `targets()` (`src/lib/actions.ts:88-107`) has no default case and
  nothing in `model.ts` repairs an unknown `who` (only rewards drop theirs, `:2620`, `:2625`), so an older build opening
  a newer file would return `undefined` and break on `.length`. With `'picker'` kept, an older build reads it as the
  picker, as it always did.
- `ScoreEvent.picker` (`model.ts:1143-1144`) stays; old entries still undo through `followPicker`
  (`src/lib/session.ts:291-297`).
- `PartnerState.pickerId`, `CardGoesTo 'picker'` (`model.ts:520`) and `Session.tilePicker` are about who picked a tile,
  not who's up. They stay out of this.
- `Live` overlays: no change.

**Old saves.** A session saved mid-show may have a `currentPickerId` that a board-game P, Shift+P, wheel follow-up or
award set while it was hidden. It loads as it is and behaves as today: the next board round starts with that picker
(`seatFirst` keeps an existing one). No repair: it's a legitimate pick, the host can ☆ Clear or ★ another, and from
this build on no board-game action writes it.

#### One way in: `src/lib/picker.ts`

Pure functions, unit-tested in `picker.test.ts`, no import of `boardgame.ts` (picker.ts stays light: it is imported by
`historylabel.ts`, `rulesgist.ts`, `session.ts`, `toolset.ts`):

```ts
/** What "up" means in the round being played: the board's pick, or a board game's turn. */
export type UpKind = 'pick' | 'turn';
export function upKind(game: Game, session: Pick<Session, 'phase' | 'currentRound'>): UpKind;
  // 'turn' when session.phase === 'boardgame' && isBoardGame(game.rounds[session.currentRound]); else 'pick'.
/** Who's up: the turn's player in a board game, else the picker; undefined when nobody (or they left). */
export function whosUp(game: Game, session: Pick<Session, 'phase' | 'currentRound' | 'players' | 'currentPickerId' | 'boardgames'>): Id | undefined;
  // 'turn': session.boardgames?.[round.id] → order[turn], if still a player. 'pick': currentPickerId, if still a player.
```

The verbs stay where their stores are, routed by `upKind`, in a small Play-side helper (`src/play/whosup.ts`, unit
testable with a fake host, like `playermenu.ts`):

- `makeUp(id)`: `'pick'` → `setPicker(session, id)` (`src/lib/toolset.ts:1561-1565`); `'turn'` → `setTurn(game,
  session, id)` (`src/play/boardgame/bgops.ts:137-150`).
- `passUp()`: `'pick'` → today's `nextPickerNow` (`src/play/Play.svelte:3760-3765`, with its seat-order-on-a-clue hint
  at `:3761`); `'turn'` → Next turn ▶ through the check (`goOn('n', mainNow)`), so the check before Next turn ▶
  (`src/play/host/goon.ts:1776` turnItems), skips and 🔁 Roll again all apply, **but only when the blue button is Next
  turn ▶** (`mainNow?.id === 'turn'`, built by `turnStep`, `goon.ts:546-560`). N's own path is wider: `nKey`
  (`Play.svelte:6244-6267`) gives N to a tool over the stage (`mainNow.id` `'tool'` / `'popreveal'`) and to the round's
  title card (`session.intro`), and `turnStep` returns nothing during ✎ Edit board (`BoardEditPanel.svelte:79`). In
  those three states Shift+P does nothing but hint: "A wheel, dice or pop-up is up: N goes on from it" / "The round
  hasn’t started: N starts it" / "✎ Edit board is open: Esc to play". While its dice roll (`busy`), the same "Still
  rolling…" as N.
- P then N in the same three states: on the title card the hint `START_FIRST` as ▶ Move gives
  (`BoardHost.svelte:227`); during ✎ Edit board and with a tool up, `setTurn` runs as the turn-order click does today
  (a turn change is safe under a tool; the edit panel doesn't depend on the turn).
- `rollUp(ids)`: today's `rolloff(…, 'first')` (`Play.svelte:2330-2345`). Its result already branches
  (`rollOffResult`, `:2324-2327`: board game → `setTurn`, else `setPicker(…, ' (roll-off)')`); it calls `makeUp` instead
  so the branch lives in one place.
- `upWords(game, session, id)`: "picks" / "’s turn" for announcements ("Ann picks next" / "Ann’s turn").

### H.4 Who sees what

Nothing in this area is a secret: the picker glows on the plates and the turn has a banner on stage and a line on
phones. Every word below may show in the host panel in one window.

- **Host panel (one window, on stream).** The board's ★ chip and status line, the turn box and the turn order line
  keep their places and widths. New text: the P-pending chip's "Whose turn: press 1–N", the wheel's "🎲 Make it their
  turn" in the place of "★ Make Ann the picker", toasts and hints. No box is added; nothing moves the stage. The stage's
  right-click turn menu gains one line (step 4). Masked names stay masked: none of these verbs names a space, and
  `setTurn` drops the last move's landing buttons without naming them (`bgops.ts:146`).
- **Stage.** Board: the plate glow (unchanged). Board game: the turn banner (sign by mover, step 6) and the piece's
  `current` ring (`BoardGameStage.svelte:269`, unchanged). The ▭ Scores window (`ScoresView.svelte:56-70`) passes `lit`
  undefined outside the Final, the end and the tiebreaker, so `ScoreBar` (`ScoreBar.svelte:69`) lights
  `currentPickerId`, which in a board-game round is a hidden, possibly stale picker. From step 2 `ScoreBar`'s default is
  `whosUp(game, session)`, so the ▭ window lights whose turn it is. RPG and slides rounds keep lighting the picker.
- **Phones.** No change. `phoneStatus` (`src/lib/buzz.ts:328-361`) already sends one shape, `{ text, seats: [id],
  seatsText, seatsSub }`, for "Your pick!" and "Your turn!". Step 2 reads its `id` through `whosUp` and keeps every
  word. No `buzzproto` change, no buzzer server deploy.
- **Older phones.** Unaffected: the wire is the same.
- **Audience window (two windows).** As the stage.

### H.5 Every feature of every part, and how it is kept

#### Board picker (phases `board`, `clue`)
- The ★ chip on the status line (`HostPanel.svelte:1478-1516`): "★ Ann picks" with `pickerSays`' rule words
  (`picker.ts:70-80`), "Who picks?" in a seat round with nobody, "Who picks first?" with its button on a fresh board.
  Kept; the button's label changes (step 5), and both titles gain "or click their plate" (step 5).
- The chip's menu (`picker.ts:99-131`): heading "Who picks", ★ each player with `P, N`, the picker's own line "★ Ann
  picks now · ☆ Clear" (greyed where the host can't clear), the pass line (renamed, step 5), the roll line only in phase
  `board` (`Play.svelte:3743`), the rule note "Rule: … (this round / ⚖ Game rules)". All kept.
- Policies `award`, `stay`, `seat`, `alternate` (`picker.ts:11-40`), `pickerAfterClose` (`:48-59`), `firstPicker`,
  `seatFirst`, the first seat picking as a seat round is entered (`session.ts:1231-1235`), the pick carrying into the
  next board round. Kept.
- Undo of the picker: `setPicker` is one logged step; an award's `picker: { was, now }` undoes through `followPicker`.
  Kept.
- A picker who leaves passes it on in seat/alternate rounds (`removePlayer`, `session.ts:466-476`). Kept.
- The player menu's "★ Make the picker" / "☆ Clear the picker" with `P, N`, and the pass line on the picker's own menu
  (`playermenu.ts:135-147`). Kept (the pass line renamed).
- The plate click toggles the picker (`Play.svelte:6938`, `ScoreBar.svelte:248-261`, hint "Click to make this player
  the current picker"). Kept.
- HostInfo's "Picking next" (`HostInfo.svelte:420-423`), board only. Kept.
- The Daily Double's player and a partner clue's picker start from the picker (`session.ts:583`, `partner.ts:384`,
  `DDControls.svelte:47`). Kept: these are board-only.
- Teams: "Your team’s pick!", "★ a team" in titles. Kept.

#### Board-game turn (phase `boardgame`)
- Turn order (`bs.order`), reorder by drag, ◀ ▶ and Alt+←/→, 🔀 Shuffle (whose turn it is stays theirs), a click on a
  name for their turn (`BoardHost.svelte:353-442`, `bgops.ts:153-160`, `boardgame.ts:391-402`). Kept.
- Next turn ▶ (N) with skips, 🔁 Roll again, the turn count, ◀ Previous turn (Shift+N) with its before/after memory
  (`boardgame.ts:247-321`, `bgops.ts:265-280`), and the check before Next turn ▶ (`goon.ts:1776`…). Kept; Shift+P
  goes through the same path (step 4).
- `setTurn` drops a fork, a pending 🔁 and the last move's landing buttons, and forgets before/after
  (`bgops.ts:137-150`). Kept as the one "make it theirs" for turns, now also behind P then N.
- Newcomers take their turn last; a player leaving hands the turn on (`syncPlayers`, `boardgame.ts:182-208`). Kept.
- "🎲 Make it their turn" on a player's or piece's menu (`playermenu.ts:449-458`), greyed on the turn player. Kept.
- The turn box's first line ("Ann’s turn: 🎲 Roll, then ▶ Move…", `BoardHost.svelte:168-190`), the banner, the piece's
  ring. Kept (banner sign, step 6).
- A turn is always someone: no ☆ Clear, no "nobody yet". Kept.
- A turn belongs to its round: each board-game round has its own `bs`. Kept.

#### Roll-off
- O rolls for everyone (`Play.svelte:6080-6103`): a buzzer tie first (the tied players, answering order), a tie for
  first at the end (the tied leaders, for the win), else who's up. Kept.
- The tools row's 🏁 Roll-off with ticks (`ToolLauncher.svelte:382-…`), the die size (`settings.rollOffDie`), re-rolls
  of tied leaders, the roll log line (`overlay.ts:562-596`), closing early applying the result once
  (`rollOffsApplied`, `Play.svelte:2297-2306`), the result only if the same game is still on. Kept.
- The result: board → the picker, logged "Ann picks next (roll-off)"; board game → `setTurn`, logged "Ann’s turn"
  (`Play.svelte:2324-2327`). Kept, through `makeUp`.
- The tool box line: "Ann picks first." on a board, "Ann goes first." elsewhere, "Ann wins the game.", "Answering
  order: …" (`ToolsControls.svelte:186-191`, `:409-418`). Kept.
- The stage: "Who goes first?" / "Ann goes first!", "Tiebreaker roll-off!", "Tie! Roll for it", "Re-roll!"
  (`RollOffView.svelte:37`, `:61`). Kept (see §10 for "Who picks first?" on a board, not built).

#### Pick-a-player wheel
- Landed on a player, not the partner wheel: "★ Make Ann the picker" in the tool box and its menu, or "★ Ann picks the
  next clue." when she already does (`ToolsControls.svelte:145-148`, `:313-316`, `:520-534`). Kept on boards and in
  other rounds; in a board game "🎲 Make it their turn" (title "Make it Ann’s turn") or "🎲 It’s Ann’s turn." (step 1),
  through `makeUp`. Same row, same place, so `hostlayout.mjs:1775-1814` (8 players at 1280×720, a board) still holds.

#### Action target "picker"
- `targets(ctx, 'picker')` (`actions.ts:102-103`) returns `whosUp(ctx.game, ctx.session)` (step 2), not
  `ctx.bs`-dependent: a wheel slice's button runs without `bs` (`ToolsControls.svelte:165-169`), so reading the session
  is what makes a slice copied into a board game aim at the turn player. Empty when nobody's up (as today with no
  picker), so `needsPlayers` still asks "Tag who it was for first".
- `'party'` keeps every current meaning (`actions.ts:92-100`): board game → who moved / was picked on the space's card,
  else the turn; RPG → the party here; board → the selected, else everyone. `CardWho 'party'` likewise.
- The editor's Who select (`ActionListEditor.svelte:332-339`): the `picker` option's label changes (step 2), its value
  doesn't. Old games load unchanged.

#### Fallbacks that read the picker today
- A wheel's score card aims at who the spin was for, else the picker (`scoreDraft`, `overlay.ts:257`) → else whoever's
  up (step 2).
- A shop's buyer: selected, else the round's own (RPG party's first, the turn), else the picker (`defaultBuyer`,
  `shopops.ts:23-26`) → its last-but-one fallback reads `whosUp` (same result on boards).

#### Awards
- A right answer moves the picker under `award`/`alternate` (`Play.svelte:1542-1547`, `:1710-1713`,
  `session.ts:914-917`, `:1040-1049`). Kept on boards and in RPG and slides rounds. **Changed in board-game rounds:**
  `awardMovesPicker` returns false there (step 3), so a question space's or pop-up's award no longer moves a hidden
  picker that would carry into the next board. A pop-up question's award reaches `award()` with `picker = true` today
  (`Play.svelte:1458`, `:6026`, `:7064-7065`), which is the path this stops.

### H.6 Keys

| Key | Board, and rounds that aren't a board game | Board game |
|---|---|---|
| P then 1–9 | ★ that player picks, "Ann picks next" (kept) | step 1: hint "No picker in a board game: N is Next turn ▶"; step 4: 🎲 their turn (`setTurn`), "Ann’s turn" |
| P then 0 or a missing number | ends the P (kept) | same |
| Shift+P | ★ Next seat picks (seat order on a clue: hint, kept) | step 1: the same hint; step 4: Next turn ▶ through its check (skips, 🔁), only while the blue button is Next turn ▶, else a hint (§3) |
| O | 🏁 Roll-off: who picks (a buzzer tie: who answers; a tie for first at the end: for the win) | 🏁 Roll-off: who goes first → their turn (kept) |
| N / Shift+N | unchanged | Next turn ▶ / ◀ Previous turn (kept) |

The P-pending chip (`HostPanel.svelte:1673`) says "Picker: press 1–N" on boards and "Whose turn: press 1–N" in a board
game. Its key tag on menus: "🎲 Make it their turn" gains `P, N` on the player menu in a board game (step 4), as
"★ Make the picker" has (`playermenu.ts:140`).

`src/play/hostkeys.ts` rows: `:61` P (both meanings), `:64` Shift+P (renamed pass, board game Next turn ▶), `:84`
player menu, `:161` O ("🏁 Roll-off: who's up — who picks on a board, who goes first in a board game; a tie for first at
the end: 🏁 Roll-off for the win; a buzzer tie: 🏁 Roll-off: who answers"), `:279` O in a buzzer tie, `:340-346` the
board game's keys (add P then N and Shift+P). `src/lib/keylist.ts` RENAMED (`:35-60`) gains `['★ Next seat picks', '⏭
Pass to']`, `['🏁 Roll-off: who picks', '🏁 Roll for it']`, `['🏁 Roll-off: who answers', '🎲 Roll for it']`, `['🏁
Roll-off for the win', '🎲 Tiebreaker roll-off']`. Each rename gets a WHAT_MOVED line (`src/play/whatmoved.svelte.ts`).

### H.7 Tests

Unit (Vitest):
- `src/lib/picker.test.ts`: `upKind` and `whosUp` for board, clue, board game (turn, a player who left), RPG, slides,
  final; `awardMovesPicker` false in a board-game round under every policy while `:51`'s "a round that isn't a board
  goes by the game's" still holds for RPG and slides; the menu's renamed lines (`:167-196` assert "⏭ Pass to Bob",
  "⏭ Start with Ann", "⏭ Pass to Ann" today).
- `src/play/playermenu.test.ts:56-66` (asserts "⏭ Pass to Ann"): renamed; a board-game menu's "🎲 Make it their turn"
  gains `P, N` (step 4).
- New `src/play/whosup.test.ts`: `makeUp`, `passUp`, `rollUp` route by `upKind` with a fake host; P in a board game
  never writes `currentPickerId`.
- `src/lib/actions.test.ts` (covers `'party'` at `:173-180`, `:235-236`; nothing asserts `'picker'` today): `'picker'` in a board game
  returns the turn player with and without `ctx.bs`; on a board the picker; nobody → `[]`; `'party'` unchanged.
- `src/lib/buzz.test.ts`: phoneStatus "Your pick!" / "Your turn!" expectations unchanged (a guard that step 2 changed
  no word).
- `src/lib/keylist.test.ts:105`, `:139`, `:144` (assert "⏭ Pass to the next seat"); `src/play/whatmoved.svelte.test.ts:39`
  ("⏭ Pass to the next seat (Shift+P"). Update with the renames.
- `src/lib/toolset.test.ts:1409-1417` seatFirst: unchanged (guard).
- `src/lib/migrate.test.ts:1258`, `:1370` keep `who: 'picker'` loading as is (guard: no migration).

e2e (`tests/e2e/`):
- `boardgame.mjs:535-556` asserts O's "goes first." and "🎲 Make it their turn" on a piece: keep, and add P then 2 →
  the banner names Player 2 and the ▭/plates don't light a picker; Shift+P on an unplayed turn asks the check as N does;
  the wheel's "🎲 Make it their turn"; Ctrl+Z gives the turn back; a following board round (if the file has one, else
  `rounds.mjs`) starts without a picker set by the board game.
- `pickers.mjs:106-137` asserts "⏭ Pass to Team 3" and the chip: rename to "★ Next seat picks (Team 3)".
- `rounds.mjs:285-288` asserts "Who picks first? 🏁 Roll for it · or ★ a player" and the "🏁 Roll for it" button:
  rename.
- `hosting.mjs:1062` (the tiebreaker stage title, unchanged) and every match of `Tiebreaker roll-off` or `Roll for it`
  by name in `hosting.mjs`, `smoke.mjs`, `editorfeatures.mjs`, `buzzerlive.mjs`, `teambuzz.mjs`, `remotebuzz.mjs` (grep
  both strings; phone files fail here at baseline on fonts, so CI confirms them). `smoke.mjs` is the release's file:
  run it locally (`npm run test:quick`).
- `a11y.mjs:628-635` ("P, 1 says who picks next") and `playhistory.mjs:136`, `:195` ("Player 1 picks next"): board,
  unchanged (guard). All other `press('p')` in e2e (`cardaction.mjs:588,657`, `cardrounds.mjs:482`, `deal.mjs:520,529`,
  `goon.mjs:456`, `partner*.mjs`, `autosend.mjs:372`, `finalcards.mjs:444`) are on boards: unchanged.
- `hostlayout.mjs:1775-1814` ("★ Make … the picker" at 8 players, a board): unchanged (guard).
- `stagefixes.mjs` or `boardgame.mjs`: the turn banner's sign for a dice, a wheel and a step mover (step 6).

### H.8 Docs

- `docs/SPEC.md`: §6.1 step 3 (`:843-862`, the ★ chip menu's words, Shift+P), §6.6 Roll-off (`:1823-1828`: "the winner
  becomes the current picker" → who's up), the current picker marker (`:1852`), §6.8 keys (`:1968-1971`), the player menu
  (`:1206`, `:1215`), the tie box (`:1109`, `:1248`), the shop buyer (`:1434`, wording only), and a short "Who's up"
  paragraph in §6.3 naming the read, the verbs and that the stores stay apart.
- `docs/hosting.md:25`, `:153` (⏭ Pass to), the board-game section near `:627-632` (P, Shift+P, the roll-off line).
- `docs/keyboard-shortcuts.md`: P, Shift+P, O.
- `docs/GAMES-MAKER-SPEC.md:935` (Shift+P row), `:811` (turns: roll-off or by hand, now P too).
- `docs/making-games.md`: the action Who list ("Whoever’s up").
- `src/play/hostkeys.ts`, `src/lib/keylist.ts`, `src/play/whatmoved.svelte.ts`, `CHANGELOG.md`.

### H.9 Build steps

Each step lands on its own in main, with `npm run format`, `npm run check`, `npm test`, the named e2e files, and a
CHANGELOG line under `## Unreleased`.

1. **H1** · **Board game: P and Shift+P hint, the wheel offers the turn** (decision 6a, as decided).
   `Play.svelte:6131-6135`: in phase `boardgame`, P itself (not P then N: `pickerPending` stays false, so the
   "Picker: press 1–N" chip never shows there) and Shift+P show the hint "No picker in a board game: N is Next turn ▶"
   and set nothing. `ToolsControls.svelte:313-316`, `:520-534`: in phase `boardgame`
   "🎲 Make it their turn" / "🎲 It’s Ann’s turn." calling `setTurn`. Tests: `boardgame.mjs` (P 2 leaves the banner and
   says the hint; the wheel line). Changelog, Fixed: "Board games: P and Shift+P no longer set a hidden picker; they say
   N is Next turn ▶, and the Pick-a-player wheel offers 🎲 Make it their turn".
2. **H2** · **The who's-up read** (no visible change on boards). `picker.ts` `upKind` / `whosUp` + tests; `targets(…, 'picker')`,
   `scoreDraft`, `defaultBuyer`, `ScoreBar`'s default `lit`, `phoneStatus` (words unchanged) read it; the editor's Who
   option reads "Whoever’s up (★ picker, 🎲 turn)" with the title "On a board, the ★ picker; in a board game, whose
   turn it is". Changelog, Changed: "A button for 'the picker' now means whoever's up: in a board game, whose turn it
   is. The ▭ Scores window lights whose turn it is in a board game".
3. **H3** · **Awards stop moving the picker in board-game rounds.** `awardMovesPicker` (`picker.ts:37-40`) false when the round
   is a board game; `picker.test.ts`. Changelog, Changed: "Points given in a board game no longer decide who picks in
   the next board round".
4. **H4** · **One set of verbs; P and Shift+P move the turn** (decision 6's "later"). `src/play/whosup.ts` `makeUp` / `passUp` /
   `rollUp`; `rollOffResult` calls `makeUp`; P then N → `makeUp` (announce "Ann’s turn"), Shift+P → `passUp` (N's
   path), replacing step 1's hint; the pending chip "Whose turn: press 1–N"; the board-game player menu's "🎲 Make it
   their turn" with `P, N`; the stage's turn menu (`BoardHost.svelte:193-216`) gains "🏁 Roll-off: who goes first · O"
   beside 🔀 Shuffle the turn order (only when no tool is busy); `hostkeys.ts`. Tests: `whosup.test.ts`,
   `playermenu.test.ts`, `boardgame.mjs`. Changelog, Changed: "Board games: P then a number makes it that player's turn,
   and Shift+P is Next turn ▶".
5. **H5** · *[Also takes the wheel's roll-off sites (B6) (Part 4.1).]* **Roll-off and pass names** (round 1 rename rows). "★ Next seat picks (Bob)" / "★ First seat picks (Ann)" / "★ Next
   seat picks" (`picker.ts:118-126`, `playermenu.ts:143-145`); "🏁 Roll-off: who picks" (`HostPanel.svelte:1507-1511`,
   the chip menu `picker.ts:127`); "🏁 Roll-off: who answers" (`verbs.ts:124` rollForIt, used at
   `HostPanel.svelte:2187-2188` and the stage menu `Play.svelte:4887`); "🏁 Roll-off for the win" (`verbs.ts:172`
   rollOff, its uses at `Play.svelte:4948`, `:5245-5246`, `ToolsControls.svelte:409`); the tool box and stage-menu
   headings (`ToolsControls.svelte:409`, `Play.svelte:4948`): `'🎲 Buzzer tie'` → "🏁 Roll-off: who answers",
   `'🏁 Roll-off'` → "🏁 Roll-off: who picks" on a board, else "🏁 Roll-off: who goes first"; the tools row button's
   title by who's up; the old words in tooltips: the ★ chip's title "⏭ pass to the next seat (Shift+P), 🏁 roll for
   it" (`HostPanel.svelte:1491`) → "★ next seat picks (Shift+P), 🏁 roll-off", and "Nobody picks: ⏭ the first seat
   picks (Shift+P)" (`:1499`) → "Nobody picks: ★ the first seat picks (Shift+P)"; "or click their plate" in the "Who
   picks first?" and ★ chip titles (`:1491`, `:1505`). Grep `⏭ Pass`, `Roll for it`, `Buzzer tie`, `Tiebreaker
   roll-off` in labels, titles and hints before committing (the roll log's own words, `overlay.ts:591`, stay); RENAMED, WHAT_MOVED, `hostkeys.ts`, docs. Tests:
   `picker.test.ts`, `playermenu.test.ts`, `keylist.test.ts`, `whatmoved.svelte.test.ts`, `pickers.mjs`, `rounds.mjs`,
   the roll-off e2e by name. Changelog, Changed: "⏭ Pass to is ★ Next seat picks; every roll-off is 🏁 and says what
   it decides".
6. **H6** · *[Owns the banner sign; dropped from J13.]* **The turn banner's sign** (round 2). `BoardGameStage.svelte:295`: 🎲 for dice, 🎡 for a wheel, none for a step
   mover (`round.mover.kind`). Stage words only; width is the pill's own. Test: `boardgame.mjs`. Changelog, Changed:
   "A board game's turn banner shows 🎡 for a wheel and no sign for one space a turn".
7. **H7** · **Docs** (§8), if not done with each step; `npm run gate` in the background before the push.

## Area I. Judging and the Log

Round 1 #1 (one token menu everywhere), #2 (📜 Log as one list with an "Only scores" tick, ✕ Don't count / ↩
Count again, the U⇄do overlap), #4 (＋ Award and Enter say their job) and decision 3 (the Final's Enter and Shift+Enter);
round 2 decision 6 (U after everyone missed) and #5 (Esc and R ask in the check); and the ↶ Reopen / ↩ Put back on the
board rename.

Every part of it is UI and flow only:

- **Game and Session:** no field changes, nothing to migrate. The one new type member is `GoSource`'s `'esc'` and
  `'r'` (`goon.ts:372`). The check is Play `$state`.
- **Phones:** no protocol change. The Final judged by Enter is the same `judge()` call as C.
- **Stage:** its size never changes, and no box goes over it. Every new question sits in the panel's strip or the
  check.

### I.2 The concepts and their words (exact on-screen labels)

#### I.2.1 Judging: one rule for the green and red buttons and Enter

- **Verdict job:** one player picked (or a Daily Double's player with nobody picked), on an open clue, at the clue's value (or the wager), not a partner clue unless it's a steal.
  - The buttons read **"✔ Right Ann +$400"** / **"✘ Wrong Ann −$400"** ("✘ Wrong Ann $0" under Misses cost nothing).
  - They work exactly like the chip's ✔ / ✘: the other one switches the verdict, and points never stack.
- **Add job:** every other case: another amount, several players, no clue open (board, RPG, board game), a partner clue's folded "± Other points…" row, or the tiebreaker's "± Also give points…" row.
  - The buttons read **"＋ Give Ann +$300"** / **"− Take Ann −$300"**, and with several players **"＋ Give (3) +$200"**.
  - With a question up under Misses cost nothing, the red one reads **"✘ Wrong Ann $0"**, as the check's minus already does (`goon.ts:633`).
- **Enter / Shift+Enter** always do what the green / red button shows. That holds anywhere outside a text box, in the Amount box, and in the check.
- The Final and the tiebreaker keep their own verdicts: the Final's ✔ Right / ✘ Wrong rows and the tiebreaker's 🏆 Who won? row.
- A 🎁 reward tail stays on the green label in both jobs ("✔ Right Ann +$1,000 · 🎟 1"), as `awardLabel` does today (`HostPanel.svelte:929-935`).

#### I.2.2 The Final: Enter judges the spotlit player

- In the reveals, **Enter** = ✔ Right and **Shift+Enter** = ✘ Wrong for the spotlit player. **C / X** stay.
- If their answer or wager went up, or the spotlight moved to them, less than 1 s ago (`KEY_GUARD_MS`), Enter only hints **"It just went up: press Enter again to judge Ann"** (Shift+Enter for wrong). These are the Daily Double hint's words (`Play.svelte:5988`) with "It" for "The question", since a wager, an answer or a spotlight can be what went up. The hint never shows the wager or the answer's words.

#### I.2.3 Buzzers: U also resets after everyone missed

- **U** resets the buzzers in two cases: while someone is answering (as today) and once everyone has missed. Both are one ↺ Reset buzzers step.
- **0** is unchanged.
- The buzzers' row hint becomes **"Everyone missed: reveal the answer, or U / ↺ Reset lets them all buzz again"**.

#### I.2.4 The check: Esc and R ask there

- Esc on a wheel or dice whose score effect wasn't given, and R on a wheel or dice tile whose question isn't up, open **the check**: the same card N and a stage click open, with its fixes.
- A second Esc (or R) inside a check that Esc (or R) opened is its "… anyway".
- N again in the check goes on "… anyway" everywhere, the Final included, with one exception (docs/HOST-UX-SPEC.md 3.2): a board game's turn never opens the check. Its blue button walks the turn (🎲 Roll ▶, ▶ Move Ann: 5, what the space does, Next turn ▶), N presses that step, and only the small Skip beside it skips.
- No more press-again toasts for these two.

#### I.2.5 📜 Log: one list

- The 📜 Log button and L keep their name.
- The drawer's header reads **"📜 Log"**, then a tick **"☐ Only scores"**, then ✕. The three tabs (🕘 History · Scores (n) · Rolls (n)) go.
- The list is History's list, newest first, with "● Now", the round headings, ↶ Undo to here and ↷ Redo to here. In addition:
  - a score row's **⋯** menu matches its right-click;
  - a step for several players opens with **"▸ 3 players"**, each with its own **✕ Don't count** / **↩ Count again**;
  - a roll row says **"For: Ann & Bob"**.
- A score row's menu, in this order:
  1. **↶ Undo to here** or **↷ Redo to here**
  2. **Give to Bob** (one line per other player)
  3. **Change to ✔** / **Change to ✘**
  4. **↩ Put back on the board**
  5. **✕ Don't count** / **↩ Count again** (on an undone row: **↷ Redo just this**, unchanged)
- A row that doesn't count reads struck through, as today. A proposal not in the reports (Q9): a muted **"not counted"** tag after it, for screen readers and for a host who doesn't notice the strike.

#### I.2.6 Reopen versus Put back

- **"↶ Reopen Memes $200"** (the status line's quick button) opens the last clue again as it was. It keeps its name.
- Every other "reopen" puts a tile back on the board to play fresh, and becomes:
  - **"↩ Put back on the board"**: the tile's right-click menu and the Log row's menu and button;
  - **"↩ Put back on the board… ▾"**: the status line's menu (the "… ▾" marks it as a menu), headed "Put back on the board".
- The clue's **"↩ Put back (keep tile)"** keeps its name. It uses the same verb, and it's a different moment.

#### I.2.7 One token menu

- Every token menu has the same lines in the same order:
  - heading: the token, "🎟 Tickets · Ann" (masked in one window: "🔒 Token 2");
  - **− 1 · ＋ 1 · ✎ Set…**;
  - **▶ Spend 1** (▶ Use for kept gear; masked: **▶ Spend or use**);
  - **Wear / Take off**;
  - **Give to Bob** (with more than one, or masked: **Give to Bob…**);
  - **⬇ Drop here** (map rounds);
  - **👁 Show on the plates / Hide from the plates**.
- It opens the same way from every home:
  - a chip's right-click or ▾ in 👥 Players;
  - a token chip on a score plate, right-clicked;
  - the token's name in a player's menu;
  - a game or opponent plate, or the tools row's 🏦 chip. Here the owner matrix leaves only − 1 · ＋ 1 · ✎ Set… · 👁.
- "Set…" becomes "✎ Set…" everywhere.

### I.3 Who sees what

| Part | Host panel (one window: on stream) | Stage | Phones (and older phones) |
|---|---|---|---|
| ✔ Right / ＋ Give labels | Names, amounts and the 🎁 tail as today. A 🔒 part is "a token" (`rewardText` with `panelViewer`). A phone wager still hidden (`ddHidden`) shows no amount: "✔ Right Ann". | Unchanged pops. A ＋ Give on an open clue still pops ✔ (`awardVerdict`, `flow.ts:26-29`), as ＋ Award does today. | Unchanged. |
| Final Enter | The hint names the player only, never the wager or answer. | Same as C / X: their wager and answer go up with the verdict (`judge`, `Play.svelte:3863-3872`). | Same results as C / X. |
| U resets | Toast "Buzzers open for everyone", as `openBuzzers(true)` says today. | Unchanged. | Phones back to BUZZ!, as with 0. Older phones the same. |
| Esc / R check | The check sits over the panel and follows its one-window rules (a 🔒 token is "a token" in score items). With the controls hidden in one window, it holds and the pill pulses (`goOnDecision`, `goon.ts:2151-2156`). Nothing on stream changes and nothing is lost. | Unchanged until a fix or "… anyway". | Unchanged. |
| 📜 Log | `hide={!dual}` stays on every row: quiet reasons and step words (`reasonText`, `stepText`, `describeStep(...hide)`), "? (secret)" spaces, "… spinning" until a roll lands, rewards without 🔒 parts. Sub-rows show names and amounts (scores are never secret). The tick and ⋯ show nothing new. | Untouched: the Log stays in the panel's box (`area={panelBox}`). | — |
| Token menu | Masked rules from TOKENS-SPEC §2 hold verbatim (`chipFacts`): nothing greyed or worded by a 🔒 count, Give to… always asks, ▶ Spend or use always asks, and the same lines for every kind. In one window a 🔒 token never gets a counter row in the player menu; only its "▶ Spend or use 🔒 Token N" line, as today. Plates never carry a 🔒 token unless 👁 shown. | Unchanged. | Unchanged. |
| Reopen rename | Words only. | — | — |

### I.4 Every feature, part by part, and how it's kept

#### I.4.1 📜 Log (`src/play/ScoreLog.svelte`)

What each tab does today, and where it goes:

| Today | Where (file:line) | Kept as |
|---|---|---|
| Three tabs, L opening on 🕘 History, the focused tab `aria-pressed` | `ScoreLog.svelte:276-283`, focus at `:256` | Header "📜 Log", the "Only scores" tick, then ✕. On open the keys go to the list's first row's first button (or ✕ with nothing in it), never the tick. |
| History: every score, step and roll, "● Now", round headings, ↶ Undo to here / ↷ Redo to here with the inline "Undo 4 steps" ask | `:109-128`, `:284-356` | Unchanged, as the one list. |
| History row's right-click: ↶ Undo just this score / ↷ Redo just this / ↷ Restore / ↶ Reopen tile / ⇄ Give to / ⇄ Switch | `:208-245`, fixes at `:156-195` | Same jobs, renamed: ✕ Don't count, ↷ Redo just this (unchanged), ↩ Count again, ↩ Put back on the board, Give to Bob, Change to ✔ / ✘. The ⋯ button opens the same menu (`dropMenu`), headed by the row's words. |
| Scores tab: one row per step with name, amount, reason, verdict, time, ↶ Undo / ↷ Restore, ⇄ | `:371-401` | The History row already has the words (`describeStep` + `judged`, `timeline.ts:107-117`). Its ⋯ and right-click have the rest. |
| Scores tab: a group step's ↶ Undo all / ↷ Restore all, and "▸ 3 players" with each player's own ↶ Undo / ↷ Restore (`toggleEvent`): the one thing only this tab does | `:403-437` | The History row of a group step (`events.length > 1`) gets "▸ 3 players" (`aria-expanded`). Each sub-row has a dot, the name ("(removed)" for a removed player, as `name()` at `:91`), the amount, the 🏅 place, and **✕ Don't count / ↩ Count again** (`toggleEvent`). The row's own line is `toggleStep`. `held()` tooltips (`:143-149`) stay on ↩ Count again. |
| Scores tab: points inside a step marked "in a step", sending you to History | `:385-386`, `:415-416`, `inStep` at `:67` | History folds them into the step's row (`inSteps`, `timeline.ts:96-101`). With "Only scores" ticked, action rows with points (`actionLog[].score?.length`) still show, their text followed by the points (`describeStep(session, a.score, sym, hide, game)`). Their menu has no ✕ Don't count, only ↶ Undo to here, with the hint "Points inside a step: ↶ Undo to here takes them back with its tokens and stock". |
| Scores tab: the Final's rows say ✔ / ✘ and have no ⇄ | `judged`, `:95-105`; `fixItems` filter `:160` | Unchanged (`timeline.ts` judged; `fixItems`). |
| Scores tab: 🏅 rankings, "Takes back the whole ranking" | `:430-434` | Sub-row place and tooltip kept. |
| Scores tab: ↶ Reopen tile under the step | `:440-442` | The row's ↩ Put back on the board, in `.acts` (`:324-326`) and in its menu, while `session.used[clueId]`. |
| Rolls tab: newest first, name, result or "… rolling / … spinning", "For: names" | `:357-370` | History's roll rows (`timeline.ts:122`), `rowText` masking kept (`:83-87`), plus " · For: Ann & Bob" from `RollEvent.playerIds` once landed. Rolls are dropped when "Only scores" is ticked. |
| Tab counts "Scores (12)", "Rolls (3)" | `:278-279` | Dropped. The list says it all. |
| Empty texts | `:341`, `:368`, `:445` | History's "Nothing yet. Scores, moves, tokens and rolls show up here…" stays (asserted in `buzzerlive.mjs:236`). Ticked with no score: "No score changes yet." |
| Right-click ↶ Undo / ↷ Redo on the bar opens "the whole history" | `HostPanel.svelte:2424-2436`, `onhistory` `:2081`, `:2101` | `onlog('history')` becomes `onlog({ all: true })`: opens and unticks "Only scores". `LogTab` goes (`ScoreLog.svelte:2`, `HostPanel.svelte:102,351`, `Play.svelte:270,554,7105-7108,7219`). Play keeps `logScoresOnly = $state(false)` for the show; it isn't saved. |
| The overlap "U⇄do" | `.ev button:not(.link) { grid-area: btn }` at `:561-563` puts both buttons in one cell | Fixed in step 1 by wrapping the row's buttons in one `.acts` flex cell. The merge (step 12) removes the `.ev` grid. |
| One window: in the panel's box, `inert` on the panel, focus back to 📜 Log | `:247-263` | Unchanged. |
| Hooks | — | Add `data-log` on the `<aside>` and `data-log-row` on each row, with `logIn` / `logRowsIn` in `helpers.mjs`. New e2e checks use them, never `.tab`, `.ev` or `.item`. |

Sub-rows by the row's state (History's rules win over the Scores tab's):

- **done** (some part counts) and **off** (none counts, turned off): each sub-row has ✕ Don't count or ↩ Count again (`toggleEvent`), as the Scores tab does today.
- **redo** (undone by Ctrl+Z, waiting for ↷ Redo): no sub-row buttons, only the row's ↷ Redo just this, guarded by `redoStepBlocker` (`timeline.ts:144`). The Scores tab let `toggleEvent` flip such an event, which dropped it from `redoStack` past that guard. That ability goes.

The tick: `<label class="check"><input type="checkbox" bind:checked={scoresOnly}> Only scores</label>`, in the header by ✕ (round 1: "the tick sits on the header line by ✕"). Filter: `row.kind === 'score' || (row.kind === 'action' && hasPoints(row))`. "● Now" and the round headings stay, so ↶ Undo to here still counts every step (`row.steps` is computed before filtering).

#### I.4.2 ✕ Don't count / ↩ Count again (session.ts)

- `toggleEvent` (`session.ts:344-350`) and `toggleStep` (`:449-456`) are unchanged. They are deliberately not undo steps: they flip `undone` directly and drop the ids from `redoStack`. Ctrl+Z doesn't touch them, so they're "Don't count", not "Undo".
- `timeline.ts:8` 'off' keeps its meaning. Its comment becomes "turned off with ✕ Don't count (only ↩ Count again brings it back)".
- Comments that say "📜 Log › Scores" (`session.ts:289, 320`; `timeline.ts:72, 128`; `toolset.ts:569, 601`; `model.ts:1510`) become "📜 Log's ✕ Don't count" or "↩ Count again".
- `takeBackQuestion` (`Play.svelte:3523-3545`) still uses `toggleEvent`. Its toast "(📜 Log › Scores gives them back)" (`:3539`) becomes "(📜 Log: ↩ Count again gives them back)".

#### I.4.3 ✔ Right / ＋ Give (Play.svelte, HostPanel.svelte, flow.ts)

Today:

- The global Enter decides the verdict at `Play.svelte:6018-6026`, and the Daily Double's player with nobody picked at `:6021-6022`.
- The button calls `onaward={(s) => award(s)}` with no verdict (`:7063`).
- The Amount box's Enter calls `onaward` too (`HostPanel.svelte:2251-2262`), so it stacks.
- The chips: `:7064-7065`.

New, in `src/play/flow.ts` (pure, unit-tested):

```ts
/** Who Enter / the green and red buttons act on: the picked players, or a Daily Double's player with nobody picked. */
export function pressIds(session: Session, selected: Id[]): Id[];
/** 'verdict': one player on an open clue at its value (or the wager), not a partner clue unless a steal; else 'add'. */
export function awardJob(session: Session, game: Game, ids: Id[], amount: number | null): 'verdict' | 'add';
```

- `awardJob` is today's `verdict` expression (`Play.svelte:6023-6025`) moved verbatim: `quick` = the wager on a Daily Double's question, else `info.value`. `partnerSteal` comes from `lib/partner*`.
- Play: one `press(sign)` = `award(sign, pressIds(...), amount, true, awardJob(...) === 'verdict')`. Enter (`:6018-6026`), `onaward` (`:7063`) and the Amount box's Enter (through `onaward`) all call it. The Amount box's "Now pick who…" hint (`HostPanel.svelte:2253-2259`) stays for nobody picked, and its words become "then ＋ Give" / "then − Take".
- HostPanel labels (`:905-947`):
  - `scoreLabel` takes the job. Verdict: head "✔ Right" / "✘ Wrong". Add: "＋ Give" / "− Take". The tail rules are as today: no amount when `ddHidden`, `$0` minus under `missFree`, and `rewardNow` on the green one.
  - Under `missFree` with a question up, the red one says "✘ Wrong" in either job, with its `$0` tail.
  - `canAward` (`:895`) uses `pressIds`, so on a Daily Double's question with nobody picked the buttons name its player and work, as Enter does.
  - `title` becomes "Enter" or "Shift+Enter" plus the job ("Enter: Ann is right on this clue; the other one switches it" / "Enter: adds on top").
- Width: the head is a one-cell inline grid holding both words ("✔ Right" over "＋ Give", "✘ Wrong" over "− Take"), the unused one `visibility: hidden`. The head keeps its width when the job flips, so nothing on the row moves. `.award .named` (`:3878-3885`) is otherwise unchanged: the name is still the part cut short, and the amount never is.
- `playermenu.ts:237` "(＋ Award gives more)" becomes "(＋ Give adds more)". `:248` "(− Deduct takes more)" becomes "(− Take takes more)".
- `goon.ts` (step 6, the check's fixes): a single unmarked player at the clue's value is a first verdict (`!c.marks[id]`, `goon.ts:677`). The fixes read "✔ Right Ann $200 ▶ board" / "✘ Wrong Ann −$200 ▶ board" and pass `verdict` (`GoActs.award` gains it: `goon.ts:169`, `Play.svelte:2884-2888`). With another amount typed: "＋ Give Ann $300 ▶ board". The same applies to the Daily Double (`:659`), "▶ reveal" (`:1171`), "▶ next turn" (`:1980`) and the several-players lines (`:719`, `:1523`, `:2006`: "＋ Give $200" per line). The pop-up's "＋ Award … and close it" (`:1494`) becomes "＋ Give … and close it" (see §9, Question merge).
- Unchanged:
  - the tiebreaker's 0 settles the tie (`award`, `Play.svelte:1459-1466`);
  - the partner chip path (`partnerQuick`);
  - `partnerEnter` before all of this;
  - ✍ Judge all on Enter with nobody picked (`:5997-6001`);
  - the board's "2 then Enter on a tile" opens the Amount box (`:5836-5843`);
  - the Daily Double "just went up" guard (`:5985-5990`);
  - picker moves (`awardMovesPicker`);
  - the buzzers' pass-on after a miss;
  - rewards given once per opening.

#### I.4.4 The Final's Enter (Play.svelte, goon.ts, FinalControls, playermenu)

- `let finalShownAt = 0`, stamped wherever the spotlit player's answer or wager goes up, or the spotlight moves:
  - `finalRevealNext` when `r` is 'answer' | 'shown' | 'next' (`Play.svelte:3838-3860`);
  - a number key's spotlight (`:5933-5942`);
  - `showAnswer` (`:3875-3878`);
  - the reveal menu's 🔦 Spotlight / Show answer / Show wager (`playermenu.ts:310-327` callbacks);
  - the stage click's spot step.
- Enter in the switch (`:5968`): a new first branch, when `session.phase === 'final' && session.finalStep === 'reveal'`, calls `finalEnter(e.shiftKey)`:
  1. No spotlit player: `goOnHint()` (`:5768-5773`), as today.
  2. Within `KEY_GUARD_MS` of `finalShownAt`: the hint "It just went up: press Enter again to judge Ann" (Shift+Enter for wrong), nothing judged.
  3. Already judged with this same verdict: the hint "Ann is judged: N goes on" (a mashed Enter makes no second log row). The other verdict re-judges, as C / X do (`finalJudge` replaces, `session.ts:1763-1789`).
  4. Otherwise `judge(id, !shift)`, which still toasts "Enter Ann’s wager first" with no wager.
- Before the reveals (`finalStep === 'answer'`), Enter hints like C does: "Enter / C judge in the reveals: <step> first (N)" (`finalJudgeKey`, `:3884`). The existing branch at `:5975-5979` stays for the other Final steps.
- Unchanged:
  - Enter in a wager box still shows the question (the field returns early, `:5806`);
  - Enter on a keyboard-reached blue button still presses it (`:5848-5853`);
  - C / X (`:6109-6111`).
- The check's verdict (`verdictItems`, `goon.ts:1631-1668`):
  - `Quick` gains `also?: string`, a second key that presses it, said in its tooltip only. `byKey` (`:2247-2250`) matches `q.key === cap || q.also === cap`.
  - ✔ is `{ enter: true, also: 'C' }` (cap ⏎); ✘ is `{ key: '⇧⏎', also: 'X' }`.
  - `enterSay`: "Enter: right · Shift+Enter: wrong (C / X too)".
- FinalControls' rows keep their C / X caps. Their titles become "Enter or C: Ann is right" (`VERBS.right` / `wrong`, `verbs.ts:162-163`), and the keys line (`FinalControls.svelte:696, 705`) becomes "Enter or C / Shift+Enter or X judge them".
- The player menu's reveal verbs `keys` become '⏎ / C' and '⇧⏎ / X' for the spotlit player (`playermenu.ts:323-324`). The moment menu's are 'Enter / C' and 'Shift+Enter / X' (`Play.svelte:5118-5119`).

#### I.4.5 U (Play.svelte, HostPanel.svelte, verbs.ts)

- `openBuzzers` (`Play.svelte:2042-2070`): the reset branch's test becomes `all || buzz.phase === 'answering' || everyoneMissed`, where `everyoneMissed = buzzArm(buzz, playerIds()).phase !== 'armed'`. The toast "Everyone missed this one: 0 lets everyone buzz again" (`:2068`) goes. A partner steal still opens for all but the two (`stealArm`).
- Unit-testable helper in `src/lib/buzz.ts`: `uResets(b, players): boolean`, true when answering or when everyone is locked out.
- The buzzers' row (`HostPanel.svelte:2203-2224`): the allMissed hint gets its new words. 🔔 Open the buzzers stays hidden when `allMissed` (`:2221`), since U is now the reset. `VERBS.resetBuzzers.title` (`verbs.ts:123`) becomes "0, or U once everyone has missed or while someone answers: nobody is locked out any more, and the buzzers open for everyone".
- Unchanged:
  - 0 (`Play.svelte:5946-5948`);
  - U on a partner clue that isn't a steal ("Nobody buzzes on a partner clue", `:6174-6177`);
  - U with no buzzers;
  - U with the answer showing ("The answer is showing: the buzzers stay closed");
  - U on a tool-only tile;
  - "Everyone passed" (`buzz.phase` stays 'armed': U does nothing there, Enter's hint at `:6011-6013` stays). See Q3.
- The ↺ Reset step's Undo / Redo (`resetSteps`, `:2053-2063`) is unchanged, since U goes through the same `logged` call.

#### I.4.6 Esc and R into the check (Play.svelte, goon.ts)

Today:

- Esc: `closeOverlay` (`Play.svelte:2594-2632`) asks with a press-again hint (`:2601-2608`, `cardsAsked`).
- R: the R case (`:6029-6050`) asks with `revealAsked`.
- In one window with the controls hidden, hints aren't drawn (`App.svelte:1549`), so the second press loses the score effect on stream unseen.

New:

- **Esc:**
  - `closeOverlay` keeps its own early returns:
    - scores over a tool;
    - still spinning (`toolBusy`: Esc waits silently, as now).
  - When `scoreCardsLeft(o, session)` (`overlay.ts:220-224`) is not empty and `asked !== true`, it calls `goOn('esc', mainNow)`, where `mainNow` is the tool step (`toolStep`, `goon.ts:436-456`).
  - `asked('esc', items)` keeps only the `score:` items (`scoreItem`, `goon.ts:1436-1468`, `hold: true`, `anyway` "Show question without it" / "▦ Done without it" / "Next ▶ without it"). So "not spun yet" never asks on Esc, as today.
  - Their "✔ Give Ann +$500 ▶ question" fix is the check's Enter.
  - The first Esc no longer arms `cardsAsked`, which goes.
- **R:**
  - On a wheel or dice tile with its question not up (the condition at `:6030`), R calls `goOn('r', revealStep(go))`.
  - `revealStep` is a new export in goon.ts: today's `n(FLOW.reveal, 'reveal', c.act.reveal, { reveals: true })`.
  - Its items come from a new `toolGateItems(c)`, one `first` item for R's three states (the words of today's hints, `Play.svelte:6036-6045`):
    - not spun or rolled: "Spin first (W)" / "Roll first (D)", with 🎡 Spin! / 🎲 Roll!;
    - still turning: "Still spinning: wait for it to land", no fix;
    - landed: "Close the wheel first (Esc): the question’s next", with Show question ▶ (`closeTool`).
  - `asked('r', items)` keeps only the tool-gate item, as `'esc'` keeps only `score:` items. The 'reveal' step's own items (buzzers never opened, ✍ answers still coming, a 🤫 card not sent) are never asked on R, which still shows the answer at once there (`SPEC.md:1692-1693`).
  - The items carry no `quiet`. Today R always asks, and a silenced "tool" kind must not let R put the answer up mid-spin with no question (Q8).
  - The "… anyway" is "👁 Reveal anyway" (`anywayLabel`).
  - `revealAsked` goes.
- **Inside a check that Esc opened** (`check.openedBy === 'esc'`) and **not held**: `inside()` maps Esc (not Shift) to `{ do: 'anyway' }`, through the guard like the other step keys (`goon.ts:2260-2263`). A bounced or repeated Esc is ignored (`k.repeat`) and `escBounce` stays. In every other check, Esc is still Not yet (`:2257-2258`). R inside a check R opened is already "… anyway" (`step.reveals`, `:2283-2285`).
- **A held check** (one window, controls hidden: `check.held`): today `checkKey` (`Play.svelte:3366-3400`) passes every key but H to `inside()`, so a second key could take the "… anyway". New rule in `inside()`, which gains the check's `held`: while held, a key whose result is `{ do: 'anyway' }` with any `hold` item still to do gives `{ do: 'flash' }` instead. `flashCheck` already pulses the pill when held (`:3340`). H (`:3370-3376`) or a click on the pill shows the controls with the check, and only its buttons can then go on without the score effect.
  - This also closes the same gap for N pressed twice in a held check with a score effect left: a pre-existing loss, fixed by the same line.
  - So one window with the controls hidden: Esc → held (`goOnDecision` gives 'hold' for `hold: true` items, `goon.ts:2154`), and Esc again → pulse. The wheel stays and its score effect is never lost unseen. That is the fix round 2 asked for.
- Two windows with the controls hidden: as N does today (the check shows the controls, `unhid`).
- `teachLine` (`goon.ts:2209-2218`) drops "(Not with a score effect left: Esc asks once about it too.)" and says "Esc again: … without it" for an esc-opened check.

#### I.4.7 Reopen versus Put back (verbs.ts, HostPanel, ScoreLog, Play)

- `VERBS.tileReopen` (`verbs.ts:168`) becomes `{ label: '↩ Put back on the board' }`. It's used by the tile menu (`Play.svelte:3612`) and the keys list (`hostkeys.ts:260`).
- `ScoreLog.svelte:225, 325, 441`: "↶ Reopen tile" becomes "↩ Put back on the board". Their title "Put this tile back on the board" stays as the hint.
- The status line (`HostPanel.svelte:1535-1547`): "↶ Reopen a tile… ▾" becomes "↩ Put back on the board… ▾" (round 1's words, with this menu's "… ▾"), and its heading becomes "Put back on the board".
- The quick "↶ Reopen {tile}" (`:1524-1532`, `:1362-1365`) keeps its words. Its tooltip already never says "put back" for the as-it-was case; it keeps its second clause, "one marked as played goes back on the board".
- `reopenTile`'s comment (`Play.svelte:3501-3505`) names both. Its function name stays.
- `escClue`'s toast "Ctrl+Z or ↶ Reopen opens it again" (`:3560`) stays: that is the as-it-was Reopen.

#### I.4.8 One token menu (hostops.ts, PlayerCard.svelte, ScoreBar, Play.svelte, playermenu.ts, ContextMenu)

Today there are three menus:

- 👥 Players' chip (`PlayerCard.svelte:225-258`): ▶ Spend, Wear / Take off, Give to…, ⬇ Drop here, "Set…", 👁. It has no − 1 / ＋ 1, since the chip carries its own − / ＋.
- The player menu (`playermenu.ts:342-348` counter rows, plus `useItems` `:368-390`, `USE_LINES = 3`).
- Game plates and the 🏦 chip (`counterMenu`, `hostops.ts:1217-1221`).
- Also, a plate's token chip has no menu: `data-player-id` wins in both routers, `hostMenu` (`Play.svelte:5298`) and `stageMenu` (`:5306`) (`ScoreBar.svelte:258, 291`).

New:

- **Builder.** `tokenMenu(game, session, f, who, ctx): MenuEntry[]` in `src/play/rpg/hostops.ts` replaces `counterVerbs` / `counterMenu` (`:1166-1221`) and PlayerCard's `tokenMenu`.
  - `ctx = { viewer, oneWindow, ask(kind, extra?), pos?: boolean }`. `ask` is the home's way of asking: 'set' | 'spend' | 'give' (to) | 'drop' | 'move' (from, text).
  - It applies `chipFacts` (`src/lib/tokens.ts:71`, as `PlayerCard.svelte:215` uses it), `spendLabel`, `uniqueOffer` (the ＋ 1 of a one-of-a-kind token someone else holds asks to move it, as the chip's ＋ does, `PlayerCard.svelte:162-167`), `showItems`, and the owner matrix (TOKENS-SPEC §3): a game or opponent token gets only − 1 · ＋ 1 · ✎ Set… · 👁.
- **Asks.** PlayerCard's inline asks (`:151-158`, `:440-505`) move into `src/play/host/TokenAsk.svelte`. Its homes are:
  - the card, as today;
  - Play's strip: a new `tokenAsk = $state<{ what, field, player, to?, from?, text? } | null>`, folding `statAsk` and `spendAsk` (`Play.svelte:4381-4415`) into one HostAsk with a number field where needed.
  - The strip lies over the tools row in one window: the stage keeps its size.
- **Homes:**
  - 👥 Players chip: `tokenMenu(..., ask: card's)`. It gains − 1 · ＋ 1, and "Set…" becomes "✎ Set…".
  - Plate token chip: both `hostMenu` (`Play.svelte:5298`) and `stageMenu` (`:5306`) check `[data-plate-chip="token"][data-token]` before `[data-player-id]`, since the ▭ plates sit on the host's stage and a right-click there reaches either and opens `tokenMenu(..., who: that plate's player, ask: strip)`. The plate chip's drag (`ScoreBar.svelte:280-287`, `itemDrag`) is untouched, since a right-click never starts one.
  - Player menu: each seen token keeps its row "🎟 Tickets  − 1  ＋ 1  ✎ Set…" (`counterRow`, `hostops.ts:1209-1211`).
    - The `row` entry gains `onrow?: () => void` (`menustate.svelte.ts:14`). ContextMenu draws its name as a menuitem button when set (`ContextMenu.svelte:119-128`); it opens `tokenMenu` at the same anchor.
    - The ≤3 seen "▶ Spend" lines (`useItems`) go, since the name's menu has ▶ Spend for every token.
    - The one-window masked "▶ Spend or use 🔒 Token N" lines stay exactly as today, with no 🔒 counter row (`counters.mjs:186-192`).
  - Game plate and 🏦 chip: `tokenMenu(..., who: GAME_OWNER)`, the same lines as today.
- **▶ Spend.** It asks first in every home, as the chip and the masked line do today. The player menu's direct spend (`spendNow`, `playermenu.ts:385`) asked nothing; it now asks in the strip. See Q6.
- **Steps.** Every change is one step through the existing `bumpStat` / `setToken` / `moveToken` / `useToken` / `wearToken` / `dropToken`, so their masked step words don't change.

### I.5 Keys

| Key | Before | After |
|---|---|---|
| Enter / Shift+Enter (a clue, one player at its value) | ✔ / ✘ (switches) | Same, and the buttons say so ("✔ Right Ann +$400"). |
| Enter / Shift+Enter (another amount, several, no clue) | Adds on top; the buttons say ＋ Award / − Deduct | Same job; the buttons say "＋ Give" / "− Take". |
| Enter in the Amount box | Always stacked (`onaward`) | What the buttons show (a verdict at the clue's value). |
| Enter / Shift+Enter, Final reveals | A hint only | Judge the spotlit player, with the 1 s "just went up" guard. C / X kept. |
| Enter in the check, Final verdict | Flash "C: right · X: wrong" | Presses ✔ (⏎); Shift+Enter presses ✘ (⇧⏎); C / X still press them. |
| U, everyone missed | Toast "0 lets everyone buzz again" | ↺ Reset buzzers (one step). |
| 0 | Unchanged | Unchanged. |
| Esc, wheel or dice with a score effect left | Press-again hint, then closes without it | Opens the check; Esc again in it = "… without it"; Enter = its ✔ Give fix. |
| R, a wheel or dice tile before its question | Press-again hint, then reveals | Opens the check; R again in it = 👁 Reveal anyway. |
| Esc in a check N or a click opened | Not yet | Unchanged. |

Rows to update:

- `src/play/hostkeys.ts`:
  - `:59-60` (Enter "What the green and red buttons say: on one player at the clue's value ✔ Right / ✘ Wrong, where the other one switches a verdict; otherwise ＋ Give / − Take on top");
  - `:70-72` (Esc);
  - `:90-93` (L);
  - `:125-140` (the check's Enter, Esc and C / X rows: "Esc in the check: Not yet; in a check Esc opened (a score effect left), … without it");
  - `:233`, `:260`, `:277-278` (U: "… once everyone has missed, U resets them too");
  - `:285-298` (Final: Enter / Shift+Enter rows).
- `docs/keyboard-shortcuts.md`: `:35`, `:42`, `:43` (C / X: "or Enter / Shift+Enter"), `:59-60`, `:130-134`.

### I.6 Tests

#### Existing tests that assert the old behaviour (update with the step that changes them)

- **Log tabs and words:**
  - `tests/e2e/playhistory.mjs:192` (`.tab.on` History), `:250-261` ("↶ Undo just this score", "↷ Restore"), `:315` ("↷ Restore"), `:149` (comment: Reopen a tile);
  - `tests/e2e/verdictswitch.mjs:3, 85-115` (Scores tab, `.ev.undone`, ↷ Restore);
  - `tests/e2e/missesfree.mjs:146-157` (Scores tab, "⇄ Give to… or switch", "⇄ Switch to ✔");
  - `tests/e2e/rpg.mjs:301-303` (Scores tab; the "spends or uses a token: +$100" row must show in Only scores, masked);
  - `tests/e2e/smoke.mjs:1733-1740` (Rolls tab; "For: Player 3" must survive);
  - `tests/e2e/partnerjudge.mjs:436-437`, `tests/e2e/partnerplay.mjs:284-305` (Rolls tab, `.roll`, "… spinning");
  - `tests/e2e/a11y.mjs:619, 846, 1259` (Log aside, `.item .acts`);
  - `tests/e2e/hosting.mjs:713`;
  - `tests/e2e/buzzerlive.mjs:232-240` (empty text: keep it);
  - unit: `src/lib/session.test.ts:1926, 2112` (titles), `src/lib/timeline.test.ts:100, 365` (titles), `src/lib/keylist.test.ts`.
- **Award labels:**
  - `tests/e2e/hostlayout.mjs:399-404, 449, 451, 509, 816, 1053-1072, 1241-1245, 1408, 1744`;
  - `tests/e2e/a11y.mjs:685-703`;
  - `tests/e2e/counters.mjs:949-995` (the reward tail);
  - `tests/e2e/everyone.mjs:256-270`;
  - `tests/e2e/missesfree.mjs:264-268`;
  - `tests/e2e/phonepanel.mjs:400`;
  - `tests/e2e/phonewager.mjs:351-359, 866` (the check's "(wager hidden)");
  - `tests/e2e/hostroom.mjs:540`;
  - `tests/e2e/fullshow.mjs:86`;
  - `tests/e2e/goon.mjs:4, 316-422` (the check's "＋ Award Ann $200 ▶ board");
  - unit: `src/play/host/goon.test.ts`, `src/play/flow.test.ts`, `src/play/playermenu.test.ts`, `src/play/host/guard.test.ts`, `src/lib/partnersteal.test.ts`, `src/lib/rewards.test.ts`.
- **Final:**
  - `tests/e2e/rounds.mjs:370` ("C / X judge in the reveals: …" text), `:542`;
  - `tests/e2e/phonewager.mjs:729, 1067`, `tests/e2e/fullshow.mjs:629`, `tests/e2e/goon.mjs:649`, `tests/e2e/hostlayout.mjs:2132`, `tests/e2e/missesfree.mjs:207, 222` (C / X: must still pass);
  - unit: `goon.test.ts` (verdictItems, `inside`).
- **U:** `tests/e2e/buzzerlive.mjs:548-556` (↺ Reset after everyone missed: still passes); `src/lib/buzz.test.ts:147`.
- **Esc and R:**
  - `tests/e2e/smoke.mjs:1324-1327` ("Score effect not given yet… (Esc again closes without it)");
  - `tests/e2e/stream.mjs:1752-1754, 1768-1770` ("press R again to show the answer anyway");
  - unit: `goon.test.ts` (`inside` Esc, `asked`, `teachLine`).
- **Reopen:**
  - `tests/e2e/smoke.mjs:1081, 1132-1147, 1958`;
  - `tests/e2e/hosting.mjs:737` (the menu item; `:238`, the quick Reopen, stays);
  - `tests/e2e/verdictswitch.mjs:62`;
  - `src/lib/keylist.test.ts:155`.
- **Token menu:**
  - `tests/e2e/counters.mjs:186-233` (the player menu; ▶ Spend lines), `:383, 392, 414-430` (Boss and 🏦: the same lines), `:1063-1084` (the chip menu: "Set…" becomes "✎ Set…", − 1 / ＋ 1 added), `:1114-1127` (masked menu);
  - `tests/e2e/rpg.mjs` (chip menus);
  - unit: `src/play/playermenu.test.ts:175-200`, `src/play/rpg/hostops.test.ts`.

#### New tests

- **Unit, `flow.test.ts`:** `awardJob` (one player at the value, at the wager, `amount ?? quick`, several, another amount, partner, steal, board, RPG, tiebreaker) and `pressIds` (a Daily Double with nobody picked).
- **Unit, `buzz.test.ts`:** `uResets`.
- **Unit, `goon.test.ts`:**
  - `asked('esc')` keeps only `score:` items;
  - `inside` Esc in an esc-opened check is anyway (after the guard), and Not yet otherwise;
  - `Quick.also` presses;
  - `toolGateItems`' three states;
  - `goOnDecision('esc' | 'r', …, hidden, !dual)` gives 'hold'.
- **Unit, `hostops.test.ts`:**
  - `tokenMenu`'s lines for a player token, a kept gear token, a masked token (the same lines for every kind, nothing greyed), a one-of-a-kind token held elsewhere (＋ 1 asks to move), a game token (owner matrix), and "Nothing but the score" (no 👁 unless shown);
  - a unit test that menu key tags match `hostKeys` for Enter, C and X (round 2 asked for one in general; scope it to these).
- **e2e, `tests/e2e/playhistory.mjs`** (Log, runs here):
  - one list, the tick filters to scores and point steps and keeps ● Now;
  - ⋯ = right-click;
  - "▸ 2 players", then ✕ Don't count on one sub-row takes back only that player's part, and ↩ Count again brings it back;
  - Ctrl+Z doesn't touch it;
  - a roll row's "For:";
  - right-click ↶ Undo opens with the tick off;
  - at 1280×720 no two buttons in a row overlap (bounding boxes).
- **e2e, `tests/e2e/verdictswitch.mjs`:** "✔ Right Ann +$200" on the button, then pressing "✘ Wrong" switches (no stack); another amount reads "＋ Give" and stacks; Enter in the Amount box at the clue's value switches, not stacks; the width is unchanged when the job flips (bounding box).
- **e2e, `tests/e2e/rounds.mjs`** (Final): Enter judges the spotlit player right, Shift+Enter wrong (re-judge); Enter right after N hints and judges nothing; Enter again judges; C still works; in one window the hint has no amount.
- **e2e, `tests/e2e/buzzerlive.mjs`:** everyone wrong, then U puts BUZZ! back on both phones, and Ctrl+Z puts them back as they were.
- **e2e, `tests/e2e/smoke.mjs` and `tests/e2e/stream.mjs`:**
  - Esc with a score effect left opens the check (`goOnCheck`, `checkItem(page, 'score:…')`);
  - Esc again goes on without it;
  - Enter gives it;
  - R on an unspun wheel tile opens the check, and R again reveals;
  - one window with the controls hidden: Esc, then Esc again, then N twice: the pill pulses each time, the wheel stays, its score effect is not given, and nothing is lost; H shows the check.
- **e2e, `tests/e2e/counters.mjs`** (runs on this machine):
  - a plate's 🎟 chip right-click opens the token menu (not the player menu), and its ✎ Set… asks in the strip;
  - the player menu's 🎟 Tickets name opens the same menu;
  - the 👥 Players chip's menu has − 1 · ＋ 1 · ✎ Set…;
  - one window: no 🔒 counter row, and a masked chip's menu is unchanged in shape.

All new e2e checks use `helpers.mjs` hooks (`hostPanelIn`, `awardRowIn`, `goOnCheck`, `quick`, `finalControlsIn`, `openMenu`, the new `logIn` / `logRowsIn`), not classes. Files marked `// @ts-check` stay clean (`npm run check:e2e`).

### I.7 Docs to update

- `docs/hosting.md`:
  - `:168-182` (Playing a clue: the buttons' two jobs; Reopen versus Put back);
  - `:120` (the bar's 📜 Log);
  - `:457-464` (buzzers: U after everyone missed);
  - `:647` (📜 Log: one list, Only scores, ✕ Don't count);
  - the Final's reveals (Enter / Shift+Enter);
  - a wheel's score effect (Esc asks in the check).
- `docs/keyboard-shortcuts.md`: the rows in §5.
- `docs/SPEC.md`:
  - `:749` (📜 Log › 🕘 History becomes 📜 Log);
  - `:1110`, `:1146`, `:1154`, `:1161` (the check's fixes' words);
  - `:1482-1505` (＋ Award becomes ✔ Right / ＋ Give in the reward lines);
  - `:1528-1530` (U);
  - `:1674-1704` (judging, "In 📜 Log › Scores…", Reopen);
  - `:1764` (the tiebreaker's ＋ Award with 0 becomes ＋ Give);
  - `:1785-1799` (Log), `:1843`;
  - `:1999`, `:2030-2033` (pops);
  - the Final's reveals keys.
  - §6.2's one-window wording is unchanged.
- `docs/TOKENS-SPEC.md`:
  - §5 Hosts ("A chip's menu:" becomes the one menu: "− 1, ＋ 1, ✎ Set…, ▶ Spend 1…", with a line that a plate's chip and a player menu's token name open it too);
  - §2's "＋ Award and the ✔ buttons" becomes "✔ Right / ＋ Give".
- `src/play/whatmoved.svelte.ts` (one line per step) and `src/lib/keylist.ts` RENAMED:
  - `['✕ Don’t count', '↶ Undo just this score']`, `['↩ Count again', '↷ Restore']`;
  - no pair for the tabs: "Scores (n)" and "Rolls (n)" were never one name. The L row's words ("…, the scores and rolls; Only scores…") let the filter find them;
  - `['↩ Put back on the board', '↶ Reopen this tile']`, `['↩ Put back on the board', '↶ Reopen tile']`, `['↩ Put back on the board… ▾', '↶ Reopen a tile… ▾']`;
  - delete the now-backwards `['↶ Reopen this tile', '↶ Put it back on the board']` (`keylist.ts:26`);
  - `['Give to Bob', '⇄ Give to']`, `['Change to ✔ / ✘', '⇄ Switch to ✔ / ✘']`;
  - `['✔ Right / ＋ Give', '＋ Award']`, `['✘ Wrong / − Take', '− Deduct']`. `keylist.test.ts:61-63` requires each old name once, and a "now" different from its "was";
  - `['✎ Set…', 'Set…']`.
  - WHAT_MOVED line 1 ("＋ Award is green") becomes "✔ Right / ＋ Give is green".
- `CHANGELOG.md`: a line per step (below).

### I.8 Build steps

Each step lands on main alone: a commit titled `Area: what changed`, its tests and docs updated in the same commit, and a line under `## Unreleased`. Before each commit: `npm run build`, the named e2e files with `node scripts/e2e-shard.mjs <names> --quiet`, `npm test`, `npm run check`, `npm run check:e2e`, `npm run format`.

1. **I1** · **Log: "✕ Don't count" / "↩ Count again", and the U⇄do overlap.**
   - Rename in `ScoreLog.svelte` (`:227, 238-242, 388, 418-419, 434`) and `hostkeys.ts:92`.
   - Put the Scores row's buttons in one flex cell (`:561-563`).
   - The take-back toast (`Play.svelte:3539`), RENAMED, WHAT_MOVED, SPEC `:1688-1691, :1790-1797`.
   - Tests: `playhistory.mjs`, `verdictswitch.mjs`, plus a 1280×720 overlap check.
   - Changelog: Fixed "📜 Log › Scores: ↶ Undo and ⇄ no longer sit on top of each other at 1280×720". Changed "📜 Log: a single score's ↶ Undo / ↷ Restore are ✕ Don't count / ↩ Count again (Ctrl+Z never touched them)".
2. **I2** · *[Owns ↩ Put back on the board; dropped from J13.]* **Board: "↩ Put back on the board" for every reopen but the quick "↶ Reopen <tile>".**
   - §4.7, RENAMED (drop the backwards pair).
   - Tests: `smoke.mjs`, `hosting.mjs:737`, `verdictswitch.mjs:62`, `keylist.test.ts`.
   - Changelog: Changed.
3. **I3** · **Buzzers: U also resets once everyone has missed.**
   - §4.5, `uResets` + unit, `buzzerlive.mjs` check, docs, WHAT_MOVED.
   - Changelog: Changed "U lets everyone buzz again once everyone has missed (0 still does)".
4. **I4** · **Final: Enter / Shift+Enter judge the spotlit player.**
   - §4.4 (`finalShownAt`, `finalEnter`, `Quick.also`, the check's ⏎ / ⇧⏎, titles, keys).
   - Tests: `rounds.mjs` (new checks and the `:370` text), `goon.test.ts`.
   - Changelog: Added "In the Final's reveals Enter judges the spotlit player right and Shift+Enter wrong (C / X still work); right after their answer goes up it asks for a second press".
5. **I5** · **Judging: the green and red buttons say their job, and Enter does what they say.**
   - §4.3: `awardJob`, `pressIds`, `press()`, labels with the fixed-width head, the Daily Double with nobody picked, the Amount box's Enter.
   - Tests: all the Award-label e2e files in §6 and `flow.test.ts`.
   - Changelog: Changed "＋ Award / − Deduct read ✔ Right Ann +$400 / ✘ Wrong Ann −$400 when they judge (one player at the clue's value: the other one switches the verdict), ＋ Give / − Take when they add on top". Fixed "Enter in the Amount box at the clue's value switches a verdict instead of giving the points twice".
6. **I6** · **Check: its fixes say their job too ("✔ Right Ann $200 ▶ board", "＋ Give Ann $300 ▶ board").**
   - `goon.ts` labels, `GoActs.award` verdict flag.
   - Tests: `goon.mjs`, `goon.test.ts`, `phonewager.mjs:866`, `hostlayout.mjs:1744`.
   - Changelog: Changed.
7. **I7** · **Check: Esc on a wheel or dice with its score effect left asks in the check.**
   - §4.6 Esc (`GoSource 'esc'`, `asked`, `inside`, `teachLine`, `closeOverlay`).
   - `inside()`'s held rule.
   - Tests: `smoke.mjs:1324-1327`; e2e one window with the controls hidden: Esc, then Esc again (and N twice), and the wheel stays, its score effect not given, the pill pulsing; H then shows the check.
   - Changelog: Fixed "With the controls hidden in one window, Esc no longer closes a wheel without its score effect unseen: it waits (the pill pulses)". Changed "Esc asks in the check like N".
8. **I8** · **Check: R on a wheel or dice tile before its question asks in the check.**
   - §4.6 R (`revealStep`, `toolGateItems`).
   - Tests: `stream.mjs:1752-1770`.
   - Changelog: Changed.
9. **I9** · **Tokens: one menu builder; 👥 Players' chip uses it (adds − 1 · ＋ 1, "✎ Set…").**
   - `tokenMenu`, `TokenAsk.svelte` extracted (the card's asks unchanged).
   - Tests: `hostops.test.ts`, `counters.mjs:1063-1127`.
   - Changelog: Changed.
10. **I10** · **Tokens: right-clicking a token on a score plate opens its menu, asking in the panel's strip.**
    - `tokenAsk` folding `statAsk` / `spendAsk`, the `stageMenu` routing.
    - Tests: `counters.mjs` new checks.
    - Changelog: Added.
11. **I11** · **Tokens: a player menu's token name opens the same menu; game plates and 🏦 use it.**
    - `onrow` in menustate and ContextMenu; the seen ▶ Spend lines go; masked lines kept.
    - Tests: `counters.mjs:186-233, 383-430`, `playermenu.test.ts`.
    - Changelog: Changed.
12. **I12** · *[Owns the Log's ⇄ words; J12 does the rest.]* **Log: one list with an "Only scores" tick (the Scores and Rolls tabs go).**
    - §4.1 (header, tick, ⋯, "▸ n players" sub-rows, point steps in Only scores, "For:" on rolls, `onlog({ all })`, the `data-log` hooks + helpers).
    - Tests: `playhistory.mjs`, `missesfree.mjs`, `rpg.mjs`, `smoke.mjs:1733`, `partnerjudge.mjs`, `partnerplay.mjs`, `a11y.mjs`, `verdictswitch.mjs`.
    - Docs: SPEC `:1785-1799`, hosting `:647`, WHAT_MOVED, RENAMED.
    - Changelog: Changed "📜 Log is one list, newest first, with an Only scores tick; each score's ⋯ has Give to…, Change to ✔ / ✘, ↩ Put back on the board and ✕ Don't count, and a score for several players opens to take back one player's part".

Steps 1–4 are independent. Step 6 needs step 5, steps 10–11 need step 9, and step 12 needs step 1. Steps 7–8 share the check's code: land them in order.

## Area J. Going on and settings

Leaving a round (round 2 #3: one guard, one name), 📺 On stream mid-game at the foot of ⚖ Rules (N30, decision
8), "when the buzzers open" in ⚖ Rules (round 1 #10), the window titles, "± Points…", ⇄ only for Swap, "sheet"
everywhere, and the rest of both renames tables. Part 4.1 moved several of its steps to the area that owns the part
(J8 reduced, J9, J11 and J14 dropped, J13 split into J13a–f).

### J.2 The concept and its words

#### J.2.1 Leaving a round: one act, one name, one guard

"Leave this round" is one act. It has two names only:

| When | Label (blue button, RoundNav's ▶, the stage menu, the strip's answer) | Tooltip |
|---|---|---|
| another round follows | **`Next: <round name> ▶`** (e.g. "Next: Double Jeopardy! ▶", "Next: Final Jeopardy! ▶") | "<round> starts" |
| no round follows | **`🏆 Results ▶`** | "The results go on screen" |

Gone: "Next round ▶" (`verbs.ts:46`), "<Final name> ▶" (`verbs.ts:47`, `goon.ts:395`), "End game ▶" (`verbs.ts:48`,
`:178`, `RoundNav.svelte:37`, `:179`), "Finish game ▶" (`verbs.ts:56`, `goon.ts:501`, `FinalControls.svelte:490`).
"Next: <round> ▶" already exists as `FLOW.nextNamed` (`verbs.ts:57`) and becomes the only one.
Kept apart, on purpose:
- **"Go to <round> ▶"** stays only as the strip's answer for a round picked in RoundNav's Go to round list that is
  *not* the next one (a jump, not "going on"). A pick of the next round itself answers "Next: <round> ▶".
- **"Finish now…"** (ending the Final early, `FinalControls.svelte:973`) keeps its name.
- **"↩ Back to results"** (the tiebreaker) and the results screen's **"◀ Back to <round>"** keep theirs.

The guard, one rule: **only a click leaves a round**. N (and Enter on the focused blue button) says what to click.
"A click" is a pointer click or tap on the blue button or RoundNav's ▶, Space on the focused blue button (the
keyboard's click), the stage menu's first line, or the stage's own click-again on a slides round's last slide.
The Final keeps its N twice (`Play.svelte:3852-3857`, `finishArmed`).

Hint words (one per round type, through `hint()`, names only, safe on stream):
- played-out board (today, `Play.svelte:6298`): `Round complete: click <label> to go on`
- slides round's last slide (new): `Last slide: click <label> to go on`
- RPG round (new; N does nothing there today): `N doesn’t leave <round>: <label> at the end of the tools row (it asks first)`
- the stage's first click on a last slide (today, `stageclick.ts:85`): `Last slide: click again (or <label>) to go on` (unchanged)

#### J.2.2 ⚖ Rules: one window, three parts

The host panel's ⚖ Rules button opens a window titled **"⚖ Rules"** (today "⚖ Game rules", `Play.svelte:7372`), in
this order:
1. **"This round: <round name>"** (today's heading, `Play.svelte:7380`): the round's own rules (RoundRulesFields).
2. **"Every round"** (new heading): GameRules' parts as today (Scoring, Turns, Final & specials, Countdown, Round intro,
   Host panel). In Countdown, with phone buzzers on, **"Open the buzzers"** (§2.3).
3. **"📺 On stream"** (new, at the foot): the stream settings that make sense mid-show (§2.4).

The pre-game card's heading becomes **"⚖ Rules"** too (`GameRules.svelte:290`); before the game there is no "This
round", so it has no part headings of its own (its gist stays on the closed fold). The pre-game 📺 On stream card stays
its own card (it also carries the Starting soon card).

#### J.2.3 "Open the buzzers" lives in ⚖ Rules

The select keeps its exact words (`BuzzerOptions.svelte:62-72`): **"Open the buzzers"** with **"When the clue opens"** /
**"When I press U (after reading it)"**, its history label "When the buzzers open" (`historylabel.ts:648`). It moves
into GameRules' Countdown grid, after "Start the countdown automatically when a clue opens" (`GameRules.svelte:245`),
shown only while phone buzzers are on (pre-game and mid-game; the value is kept when they're off).
- ▸ Buzzer options (pre-game 📱 card) loses the select and gains one muted line: **"When the buzzers open: ⚖ Rules ›
  Countdown"**. Its gist (`phonewords.ts:111`) drops "Buzzers open with the clue / on U".
- ⚖ Rules' gist (`rulesgist.ts` gameRulesGist) gains **"Buzzers open on U"** when phones are on and it's set (the default
  says nothing).
- The 📱 chip's pop-up (`PhoneChip.svelte:169`, `<BuzzerOptions compact>`) becomes one line: **"Buzzers open with the
  clue · ⚖ Rules ›"** (or "Buzzers open on U · ⚖ Rules ›"); the link opens the ⚖ Rules window with the select ringed.

#### J.2.4 📺 On stream mid-game

The pre-game fold's body (`Play.svelte:6674-6764`) becomes a component, **`src/play/OnStream.svelte`**, the way
GameRules is. Its parts, with their exact words today:
| Field | Pre-game | Mid-game (⚖ Rules' foot) |
|---|---|---|
| "“Starting soon” card" words | yes | no (the card is a pre-game screen) |
| "Countdown on the “Starting soon” card" (▶ Start countdown / ■ Stop) | yes | no |
| "Cover card (K)" words → renamed **"⬛ Be right back card (K)"** (§2.6) | yes | yes |
| "The theme's banner picture shows on both cards, when there is one." | yes | yes ("on the card") |
| "Show the category and value on clue screens (“MEMES · $400”)" | yes | yes |
| "Show the question above the answer (…)" | yes | yes |
| "Show the screen's name in RPG rounds" (a game with RPG rounds) | yes | yes |
| "Show the phone buzzers' join code in a corner during the game (and on the cover card), while the room is open" (phones on) | yes | yes |
| "Reduce motion on stream (no pop-ins, fly-ins or confetti)" (this computer) | yes | yes |

Every change is `setStream` (`pregame.svelte.ts:663-667`): the game being played at once, one undoable step in the
editor's copy, with its 🕘 History label. Changes count at once: the cover card's words change on stream while it's up
(AudienceView reads `game.settings.stream`, `AudienceView.svelte:212`, `:532`; the audience window gets it as a game
patch).

The ⬛ button (§2.6) gains: a tooltip that quotes the real words (`K: viewers see only your “Back at 9:15” card`), and a
right-click menu with one line, **"✎ The card's words…"**, which opens ⚖ Rules at 📺 On stream with the keys in the
words box.

#### J.2.5 Window names

| Button | Window title today | Window title |
|---|---|---|
| ❔ Help (`HostPanel.svelte:2502`), ? | "⌨ Keyboard shortcuts" (`KeysHelp.svelte:112`) | **"❔ Help"**; its first part's heading **"⌨ Keys"** over the Editor / During the game switch and the filter; the guide and 💡 Show all tips again stay at its foot |
| 🔊 Sound (`HostPanel.svelte:2472`), pre-game 🔊 Test the sound… (`Play.svelte:7564`) | "🔊 Test the sound" (`AudioHelp.svelte:146`) | **"🔊 Sound"**; "Test the sound" stays as its first line's words |
| ⚖ Rules (`HostPanel.svelte:2451`) | "⚖ Game rules" (`Play.svelte:7372`) | **"⚖ Rules"** (§2.2) |

ARIA: KeysHelp's dialog name becomes `Help: ${NAMES[part]}` ("Help: Keyboard shortcuts during the game"), so it still
contains "Keyboard shortcuts" (13 e2e files find the dialog by that substring). AudioHelp's becomes "Sound"; the rules
dialog's "Rules".

#### J.2.6 Renames

Every rename: the new words at every site, a 🆕 What moved lately line (`whatmoved.svelte.ts`), the old name in
`keylist.ts` RENAMED (an entry whose *new* name changes is chained: its `now` becomes the newest name, and the old one is
added as a `was`), `hostkeys.ts` and `docs/keyboard-shortcuts.md` rows that say the new name verbatim (the filter matches
`plain(now)` in the row's text, `keylist.ts:95`), and the e2e text matches.

**Claimed here (built by this spec):**

| Today | New | Sites |
|---|---|---|
| Next round ▶ · <Final> ▶ · End game ▶ · Finish game ▶ · Go to <next> ▶ | **Next: <round> ▶** · **🏆 Results ▶** | §2.1 |
| ± Adjust score · ± Other points… · ± Also give points… | **± Points…** (the folded Amount row everywhere; its tooltip gives the context: board "Give or take points by hand", partner "Points apart from the pair’s", tiebreaker "Points as well as the win (🏆 picks the winner)") | `HostPanel.svelte:1173`, `:2299`, `:2303`, `:2372` (RPG/board tools row), `Play.svelte:1735` (hint), `hostkeys.ts:307`, `whatmoved.svelte.ts:27` (old line: leave) |
| ⌨ Keyboard shortcuts (window) · 🔊 Test the sound (window) · ⚖ Game rules (window) | **❔ Help** · **🔊 Sound** · **⚖ Rules** | §2.5 |
| 👥 Their tokens & stats · “Ann’s tokens & stats” · “each one’s tokens and stats” | **👥 Their sheet** (I) · **“Ann’s sheet”** · **“each one’s sheet”**; 📺 Show their sheet (Shift+I) unchanged | `playermenu.ts:332` (THEIR_TOKENS), `HostPanel.svelte:2446`, `RpgHost.svelte:833-834`, `BoardHost.svelte:519-520`, `Play.svelte:7236` (👥 Players' note), `hostkeys.ts:165`. The editor's **💠 Tokens & stats** (the catalog) keeps its name. |
| Phone: “Your tokens” / “Your team’s tokens” | **“Your sheet”** / **“Your team’s sheet”** | `buzzer/phone/index.html:156`, `:182`, `main.ts:2206`; comments in `lines.ts`. (Phone page, served by the buzzer server: deploy it. A cached older page still says "Your tokens": harmless.) The "empty line" half of that review row is the phone area's. |
| ⇄ Give to Bob · ⇄ Switch to ✘ (📜 Log) | **Give to Bob** · **Change to ✘** | `ScoreLog.svelte:172`, `:187`, `:395-397` (the bare ⇄ button becomes **⋯**). If the Log merge (round 1 #2) lands first it already did this: skip. |
| ⇄ Convert | **Convert** (no sign; see §9 Q5) | `PlayersTools.svelte:149` |
| ⇄ Everyone else (🤫 Send a card) | **Everyone else** | `CardSend.svelte:599` |
| ⇄ Both ways (board-game links, editor and ✎ Edit board) | **↔ Both ways** | `BoardGameEditor.svelte:459`, `:1106`, `:1169`, `BoardEditLayer.svelte:214`, `BoardEditPanel.svelte:344` |
| ⇄ Make it the main look (RPG editor) | **★ Make it the main look** | `WorldEditor.svelte:692` |
| ⇄ Move <name> here (RPG editor grid) | **📍 Move <name> here** | `WorldEditor.svelte:596` |
| ⇄ Swap (partner), ⇄ Swap with <name>, ⇄ Swap (tile drag) | unchanged: the one meaning ⇄ keeps | |
| ⬛ Cover / ▶ Uncover (K, B) · ⬛ Cover the screen / ▶ Uncover the screen | **⬛ Be right back** / **▶ Back on** (button and stage menu alike) | `HostPanel.svelte:2457-2465`, `Play.svelte:3586`, `:4855`, `stagemenu.ts:9`, `hostkeys.ts:74`, `App.svelte:1433`, `PhoneChip.svelte:162` (tooltip), pre-game field "Cover card (K)" → **"⬛ Be right back card (K)"**, its history label `cardLabel('Cover', …)` (`pregame.svelte.ts:670`) → "Be right back card text …". "Cover / Uncover" then means only covered stage items. |
| 🙈 Hide (H, the fixed bar) | **⛶ Stage only**, tooltip **"H: your controls go away; in one window viewers see only the stage"** | `HostPanel.svelte:2467`, `hostkeys.ts:100` |
| Show answer ▶ · Show wager ▶ (the Final's reveals) · 📺 Show answers (✍ clue) | **Show their answer ▶** · **Show their wager ▶** · **📺 Show their answers** | `verbs.ts:53-54` (FLOW.showAnswer/showWager), the ✍ clue's button and `hostkeys.ts:256`, `answerwall.ts` comments; about 19 e2e lines |
| 🤝 Declare co-winners | **🏆 Declare co-winners** | `verbs.ts:173`, `EndControls.svelte:3` |
| 🎲 Roll for it (buzzer tie) · 🎲 Tiebreaker roll-off · 🏁 Roll for it (who picks) · 🏁 Roll-off (tools row) | **🏁 Roll-off: who answers** · **🏁 Roll-off for the win** · **🏁 Roll-off: who picks** · 🏁 Roll-off (unchanged) | `verbs.ts:124`, `:172`, `goon.ts:921`, `:927`, `picker.ts:127`, `EndControls.svelte:3`, `hostkeys.ts:161`; the overlay's own titles (`overlay.ts:591`) keep their words |
| ↶ Reopen a tile… · ↶ Reopen this tile (tile menu) | **↩ Put back on the board…** · **↩ Put back on the board**; the status line's quick **↶ Reopen Memes $200** (as it was) keeps its name, and its tooltip never says "put back" | `HostPanel.svelte:1520-1546`, `verbs.ts:168` (tileReopen), `keylist.ts:26` (chain). The 📜 Log's rows (`ScoreLog.svelte:221`, `:321`, `:437`) are the Log area's; fallback here. |
| 💾 Keep in game · 💾 Keep (object) · 💾 Save as new wheel… ; "They stay in this game unless you press 💾 Keep in game" | **💾 Keep for next time** (board, screen, object) · wheel: **💾 Keep as a new wheel…** and **💾 Keep, replacing “…”…**; the note: **"They last for tonight unless you press 💾 Keep for next time"** | `BoardEditPanel.svelte:76`, `:134`, `BoardSpaceButtons.svelte:78`, `RpgHost.svelte:773`, `LiveScreenEditor.svelte:72`, `ObjectCard.svelte:178`, `WheelEdit.svelte:164` (+ its Replace answer) |
| ◀ Back 3 (board-game turn) | **⤺ Move back 3**; the Steps tooltip adds "Wrong count? Ctrl+Z puts it back" | `verbs.ts:183` (move) |
| 🔔 Ann is answering (stage) | **🎤 Ann is answering** (🔔 stays for "buzz now") | `AnsweringPlate.svelte:2`, `:15-17` |
| 🎲 Ann's turn (board-game banner) | the mover's sign: **🎲** for dice, **🎡** for a wheel, none for plain steps | `BoardGameStage.svelte:295` |
| ⭐ Ann found it · Who found it? (Daily Double) | **★ Ann picked it** · **Who picked it?**; the stage's "found" splash stays | `DDControls.svelte` (menu lines near `:110`), `playermenu.ts` DD verbs, `whatmoved.svelte.ts:30` (old line: leave) |

**Fallback only (expected in another area; build here only if that area's spec doesn't):**

| Today → New | Expected home |
|---|---|
| 👁 Show secrets / Show its buttons / the Final's peek → **🫣 Peek**, held (replaces round 1's 🔓 Show here) | "secrets / Peek" (round 2 #15) |
| Scores tab ↶ Undo / ↷ Restore → **✕ Don't count / ↩ Count again** | 📜 Log merge (round 1 #2) |
| ⏭ Pass to Bob → **★ Next seat picks (Bob)**; ⏭ Skip Ann → **⏭ Ann passes** | "who's up" concept merge (see §9 Q3: a clash) |
| Send to / Move here / Put here / Jump → **📍 Send … to…** / **📍 Move … here**; RPG "👥 Join <party>" | RPG/board-game area |
| Score bar, strip, scoreboard, Scores, standings → **Plates** / **Standings**; ▭ Scores window keeps its name | plates/strip "On the bar" merge |
| ✔ wager tick → filled dot / 📨 / phone **📨 Sent** | plates + phone areas |
| Phone "2nd" → **2nd in line** / 🥈 / **2nd of 6**; "Tap your name"; host-away line; DD "Your wager (only the host sees it)" | phone area ("Your result") |
| Join code headings → **📱 Join on your phone** / **📱 Players' buzzers** | join-code area (round 2 #2) |
| PARTNER UP! labels from one helper (**🤝 Make Bob the partner**) | partner area |

### J.3 Model changes

None. No type, settings or session field is added or changed:
- `GameSettings.buzzArm` (`model.ts:332`) and `GameSettings.stream` (`model.ts:325`) keep their shapes; only where they
  are edited moves.
- `finishArmed` stays Play-local state (`Play.svelte:600`). The guard needs no session field (it is a key rule).
- `goon.ts` `Step`: the slides round's `nextround` step drops `key: 'N'` and `enterIsNext` and gains `clickOnly: true`
  (`goon.ts:484`), as the board's already has (`:489`). `FlowVerb`s: `FLOW.nextRound`, `FLOW.toRound`, `FLOW.endGame`,
  `FLOW.finishGame` go; `FLOW.results` = `{ label: '🏆 Results ▶', title: 'The results go on screen' }` comes;
  `FLOW.nextNamed` stays. `VERBS.endGame` becomes `VERBS.results`; `VERBS.goToRound` stays (jumps only); a
  `VERBS.nextNamed(round)` is added for the strip's answer.
- One helper replaces `nextRoundVerb` (`goon.ts:393-396`) and `finishVerb` (`:497-502`): `onVerb(game, at)`: the round
  after `at` by its name, else `FLOW.results`. FinalControls (`:490`) and RoundNav (`:31-37`) call it too.

**Migration:** none needed; old saves load unchanged. **History:** labels "Cover card text …" become "Be right back card
text …" for new steps only; old 🕘 History rows in a saved editor history keep their words (labels are stored strings).

### J.4 Who sees what

- **Host panel, one window (on stream):** every label here is public (round names, "Results", rule ticks, the cover's
  words, captions). The ⚖ Rules window sits over the panel as today (`Play.svelte:7354-7360`); its 📺 On stream part
  shows only ticks and the cover's words, never the join code itself (the join-code tick is a tick). Typed cover words
  count on change (blur or Enter), not per keystroke, as pre-game. The 📱 chip's new gist line names only the setting.
  N's hints are toasts: with the controls hidden (H) in one window they aren't drawn (`App.svelte:1549`), so nothing new
  reaches the stream; the host leaves the round from the stage menu (its first line) or the stage's click-again.
- **Host panel, two windows:** the same, off stream.
- **Stage / audience window:** no new element and no size change. It shows the results or the next round exactly as now,
  only reached by a click. The cover card's words follow a mid-game change at once. 🎤 replaces 🔔 on the answering
  plate; the board-game banner's sign follows the mover.
- **Phones:** nothing changes in the protocol. "Your sheet" is page text only (§2.6). Older phone pages keep working
  (they read nothing new). No buzzer server change except the page text in the sheet step.

### J.5 Every feature of every part, and how it is kept

#### J.5.1 Leaving a round

| Part | Today | After |
|---|---|---|
| Played-out board, blue button | "<Final> ▶" / "Next round ▶" / "End game ▶", clickOnly, N hints (`goon.ts:487-489`, `Play.svelte:6296-6298`) | "Next: <round> ▶" / "🏆 Results ▶", clickOnly, N hints as now with the new label |
| Slides round, blue button on the last slide | "Next round ▶", N and Enter go at once (`goon.ts:484`, `Play.svelte:5971`) | clickOnly like the board: no key cap, N and Enter hint "Last slide: click <label> to go on"; the tooltip says "Click it (N says so)" (`HostPanel.svelte:1291`) |
| Slides round, stage click on the last slide | first click says "Last slide: click again…", second goes (`stageclick.ts:144-148`) | kept (a click) |
| Slides round, 🏅 cover left unranked | the check asks (rankItems, `goon.ts:2071`) | kept: a click still goes through goOn, which asks |
| Slides round, Shift+N on the last slide | the slide before | kept |
| Slides round, Next slide ▶ before the last | N, Enter, click | kept (`enterIsNext` stays on 'slide') |
| RoundNav ▶ (tools row) | "Next round ▶"/<Final>/"End game ▶", asks in the strip unless played out (`RoundNav.svelte:58-62`, `:155-183`) | "Next: <round> ▶" / "🏆 Results ▶"; asks the same; the strip's texts and answers in §5.1.1 |
| RoundNav ▶ room while played out | kept unseen so ◀ and the list don't move (`:210-216`) | kept |
| RoundNav long names | `.nm` cut at 11.5em / 7.5em ≤1340px (`:255-277`) | "Next: " stays whole; the round name alone is cut, its max-width lowered by the prefix's width (about 2.6em: 8.9em / 4.9em) so the row's total width never grows; the full label in the tooltip |
| Blue button long names | n/a (Next round ▶) | the same cut: label rendered as "Next: " + a `.nm` span, max-width as RoundNav's ≤1340px value; full label in its title. The blue button's cell keeps its room (no `mainRoom` change: a board has no flow row) |
| Stage menu | blue step first (`Play.svelte:5170-5184`); RoundNav's "Asks first" line while not done (`RoundNav.svelte:54-57`) | same lines, new labels; the blue step has no "N" tag (clickOnly) |
| Go to round list | asks; held with arrows; Enter asks (`RoundNav.svelte:64-118`) | kept; the answer reads "Next: <round> ▶" when the round picked is the next one, else "Go to <round> ▶" |
| ◀ Previous round | at once (`RoundNav.svelte:69-72`) | kept |
| ▶ Test this round | "🧪 Testing this round", no ◀ | kept; labels as above |
| RPG round | only RoundNav ▶ (asks); N does nothing | kept; N now hints (§2.1) |
| Board-game round | only RoundNav ▶ (asks); blue = Next turn ▶ | kept; see §9 Q2 for a finish line |
| The Final, reveals | N twice (finishArmed) and the stage's click twice; "Everyone is judged: press N again (or the button) to go on / finish" (`FinalControls.svelte:969`, `Play.svelte:3857`) | kept; words "…to go on to <round>" / "…for the 🏆 Results"; the blue button "Next: <round> ▶" / "🏆 Results ▶" |
| The Final, nobody plays | one N goes from the wager screen ("Finish game ▶", `goon.ts:519`) | the Final's rule: N arms (finishArmed, same words), N again goes; a click goes at once |
| The Final, Finish now… | asks in the strip | kept, its name too |
| The Final, last spotlit player's verdict due | the check asks first (`goon.ts:1627`) | kept; its words name "🏆 Results ▶" ("… then 🏆 Results ▶.") |
| Tiebreaker ↩ Back to results | its own step | kept |
| The results screen ◀ Back to <round> | kept | kept |
| Two windows, controls hidden | the check comes back over the panel (`Play.svelte:3249-3255`) | kept |

##### J.5.1.1 The strip's question (RoundNav `ask`, `RoundNav.svelte:155-183`)

| Case | Text | OK | Cancel |
|---|---|---|---|
| board, clues left, next round | "12 clues are left in Jeopardy! Go on to Double Jeopardy!?" | Next: Double Jeopardy! ▶ | Keep playing |
| board, clues left, no round after | "Go to the results now? 12 clues are left in Jeopardy!" | 🏆 Results ▶ | Keep playing |
| board played out, a round picked with the arrows | "Go to Round 4?" | Go to Round 4 ▶ | Stay |
| RPG / board game / slides not done, next | "Leave Adventure for Board game?" | Next: Board game ▶ | Keep playing |
| same, no round after | "Leave Adventure for the results?" | 🏆 Results ▶ | Keep playing |
| a round picked in Go to round, not the next | as today ("… Go to Round 4?" / "Leave … for Round 4?") | Go to Round 4 ▶ | Keep playing |

The cards line (`goesWith`, `:140-153`) is appended as now; the 4 s lapse stays.

#### J.5.2 ⚖ Rules
- Mid-game window: title, the "For this game from now on, and kept with it in the editor." line, "This round: <name>"
  (RoundRulesFields, one step each via applyRoundRule, `Play.svelte:565-576`), then "Every round" (GameRules with
  `folded={false}`, `notes={roundOverrides(…)}`), then "📺 On stream" (OnStream with `during`), then Done. Esc, Enter
  (`modal`), the backdrop click, `scrollMore`, its place over the panel in one window (`panelWindow`, `Play.svelte:737`)
  and the sticky head (`data-head`) are kept. Heading levels: the window title h2, the three parts h3; GameRules takes a
  `level` prop (3 by default, 4 here) for its own part headings.
- Pre-game card: `<details class="rules">` (e2e `openRules` finds it by that class, `helpers.mjs:503-511`), summary "⚖
  Rules" + gist; remembered open state `jb.rulesOpen` kept.
- The ⚖ button's tooltip (`HostPanel.svelte:2451`): "⚖ Rules: this round’s, every round’s, and 📺 On stream (the
  card’s words, captions)…" + rulesTip.
- Editor sync: GameRules' bound fields still sync by the RULES effect (`pregame.svelte.ts:618-654`). buzzArm is not in
  RULES: it is written through `setBuzzSetting` (`phones.svelte.ts:148-152`), already one editor step and already in
  SETUP for undo (`pregame.svelte.ts:830-832`). Stream fields through `setStream` (SETUP has 'stream').

#### J.5.3 Open the buzzers
- GameRules gets `phones?: boolean` and `onset?: SetBuzzSetting`; the select calls `onset('buzzArm', v === 'host' ?
  'host' : undefined, 'When the buzzers open')` exactly as BuzzerOptions does (`BuzzerOptions.svelte:66`).
- Its tooltip: "From the next clue: a clue already open keeps how it opened" (buzzClueOpened reads it as a clue opens,
  `Play.svelte:1985`).
- Not shown with phones off (the value is kept); not shown in a copy with no buzzer server (`buzzerOn`).
- U, the 🔔 Open the buzzers button, the audience's "press U" hint (`AudienceView.svelte:601`), the check's "buzzers never
  opened" item: unchanged.
- BuzzerOptions' `compact` mode is no longer used (PhoneChip shows the gist line); remove it.
- The concept merge "phones into 👥 Players" keeps "buzzer options" in the room: those are the remaining ones (new
  players, colors, early wait, Teams), not this select.

#### J.5.4 📺 On stream
- Pre-game: the fold stays (`data-stream-fold`, remembered `jb.streamOpen`, opens by itself while the Starting soon
  countdown runs, `pregame.svelte.ts:681-685`); its line (`streamGist`) unchanged except "cover card" → "Be right back
  card" in its words (`streamgist.ts`, `streamgist.test.ts`). The "(in one window: 🖥 Display › 📺 Show the join
  screen)" hint stays until round 2 #8 moves that button into this card (other area).
- Mid-game: the rows in §2.4, from the same component, no fold (the window part is its home). The OS-motion note
  (`STREAM_MOVES_HINT`) shows in both.
- The cover's words: K and B, the cover card, phones held under it (`phones.svelte.ts:777`), the cover after a reload
  (`App.svelte:1377`), Exit's "viewers see your “…” card" (`HostPanel.svelte:1000`): unchanged behaviour, new words where
  they name the button.

#### J.5.5 Window names
- KeysHelp: everything kept (parts switch, filter, "What moved lately", silenced checks with Ask again, the guide,
  💡 Show all tips again, in-panel placement, Enter/Esc/? close). Only the h2, a new "⌨ Keys" heading (h3) over the
  switch, and the aria name change.
- AudioHelp: only the h2 and the aria name; its contents, the Discord fix switch and the folder stay.
- The pre-game "🔊 Test the sound…" button keeps its words (it says what you'll do there; see §9 Q6).

#### J.5.6 ± Points…
- One label, `amountFold` (`HostPanel.svelte:1173`) returns "± Points…" in every case; the three tooltips carry the
  context (§2.6). Behaviour (when the row opens by itself, the keys, ✕ Close folding it back, the tiebreaker's "a number
  then Enter picks the winner") is untouched. The folded row keeps the Amount row's height (`HostPanel.svelte:2716`): the
  shorter label can't move the stage.

#### J.5.7 ⬛ Be right back and ⛶ Stage only
- The ⬛ button keeps `class="cover-toggle"`, `aria-pressed`, its K cap and its place in the "what viewers see" group.
  Its words go in `<span class="txt">` so the narrow-width rules (`HostPanel.svelte:3352-3378`) still show only ⬛.
  hostlayout.mjs measures the fixed bar: the wider "Be right back" must fit at 1280×720 or fall to its sign there.
- ⛶ Stage only: `<span class="txt">Stage only</span>`, same place, same H, same behaviour.

### J.6 Keys

| Key | Before | After |
|---|---|---|
| N, played-out board | hint "Round complete: click … to go on" | same, new label |
| N, slides round's last slide | goes on | hint "Last slide: click Next: <round> ▶ to go on" |
| Enter (keys on the blue button), last slide | goes on (enterIsNext) | the same hint |
| Space (keys on the blue button), last slide or played-out board | a click | a click (goes, through the check) |
| N, RPG round | nothing | hint (§2.1) |
| N, Final reveals, everyone judged | arms, then goes | kept |
| N, Final with nobody playing | goes | arms, then goes |
| K / B | ⬛ Cover / ▶ Uncover | ⬛ Be right back / ▶ Back on (same act) |
| H | 🙈 Hide | ⛶ Stage only (same act) |
| ?, ❔ Help | "⌨ Keyboard shortcuts" | "❔ Help" (same window) |

Builder check: confirm the browser doesn't turn the hinted Enter into a native click on the focused button (the
keydown must `preventDefault`); an e2e asserts it (§7).

`hostkeys.ts` rows to rewrite: BLUE's N row (`:113`, add "Leaving a round takes a click: N says what to click; the
Final takes N twice"), Enter (`:126`, "in a slides round" → "in a slides round, but not on its last slide"), Click the
stage (`:121`), Slides round's N (`:266`: "The next slide; on the last one N says to click Next: <round> ▶ (a click on the
stage there takes a second click)"), the Final's N (`:291`, "🏆 Results ▶"), K (`:74`), H (`:100`), the ❔ Help row
(`:104`), Shift+I and I (`:165-167`, "sheet"), the tiebreaker (`:307`, "± Points…").

### J.7 Tests

#### Unit (Vitest), to update
- `src/play/host/verbs.test.ts:41`, `:98-106` (the label lists: End game ▶, Next round ▶, Finish game ▶).
- `src/play/host/goon.test.ts:183-191` (board: "Next: Final Jeopardy! ▶ ·  · clickOnly", "🏆 Results ▶ ·  · clickOnly"),
  `:193-209` (slides: last slide "Next: Jeopardy! ▶ ·  · clickOnly", rank items still asked), `:1264-1267` (nobody plays:
  "🏆 Results ▶"), `:1491-1497` (the verdict item's words).
- `src/lib/stageclick.test.ts:56-57`, `:143-149` (labels only; behaviour kept).
- `src/lib/keylist.test.ts:60-90` (RENAMED: chain '👥 Their tokens & stats' → '👥 Their sheet'; add the new pairs).
- `src/play/host/stagemenu.test.ts:36`, `:50`, `:93`, `:106` ('⬛ Cover the screen' → '⬛ Be right back').
- `src/play/playermenu.test.ts` (THEIR_TOKENS wording).
- `src/play/phonewords.test.ts` (buzzerGist without "Buzzers open…").
- `src/lib/rules.test.ts` / the rulesgist tests (gameRulesGist with "Buzzers open on U").
- `src/play/streamgist.test.ts` ("cover card" wording).
- `src/play/whatmoved.svelte.test.ts` (new lines; the dot comes back).

#### Unit, to add
- goon: a played-out board, a slides round's last slide and the Final with nobody playing each give a step whose verb is
  `onVerb`; slides' last step is clickOnly with no key and no enterIsNext; `onVerb` names the next round or 🏆 Results.
- RoundNav's strip texts (extract the text builder as a pure function, e.g. `leaveAsk()` in `goon.ts` or a small
  `leave.ts`, and test the six cases of §5.1.1).
- hostkeys: every row that names a renamed button names the new one (a check that no row still says "End game ▶",
  "Finish game ▶", "Next round ▶", "± Adjust score", "⬛ Cover", "🙈 Hide", "tokens & stats").

#### E2E: files asserting the old behaviour (update)
- Labels "Next round ▶" / "End game ▶" / "Finish game ▶" / "Go to <next> ▶": `helpers.mjs:802-805` (`leaveAnswer`
  regex: `/^(Next: .+|Go to .+|🏆 Results) ▶$/`), `slidesround.mjs:218-219`, `:283-286`, `:437`, `rounds.mjs:723-725`,
  `fullshow.mjs:95`, `:509`, `:516`, `:537`, `:624-641`, `finalcards.mjs`, `hosting.mjs`, `hostroom.mjs`,
  `phonewager.mjs`, `remotebuzz.mjs`, `smoke.mjs` (`:1435`'s "Go to Final Brainrot ▶" is the strip's answer for the next
  round: "Next: Final Brainrot ▶"), `stream.mjs`, `everyone.mjs`, `pregame.mjs`, `hostlayout.mjs`, `boardgame.mjs`,
  `cardaction.mjs`, `cardrounds.mjs`, `cardsend.mjs`, `dealcopy.mjs`, `editorfeatures.mjs`, `missesfree.mjs`,
  `playhistory.mjs`, `ranking.mjs`, `rpg.mjs`, `spyfall.mjs`, `touchsize.mjs`, `audio.mjs`, `partnerplay.mjs`.
- The guard: `slidesround.mjs:429-441` (22 N presses then N on the last slide goes to Game over): N there now hints;
  click the blue button. Add: N and Enter on the last slide hint and the slide stays; Space on the focused button goes.
  `fullshow.mjs:95` ("N on a slides round's last slide") becomes a click in its keys pass.
- ± Points…: `boardedit.mjs`, `hosting.mjs`, `hostroom.mjs`, `missesfree.mjs` (Adjust score), `partner.mjs`,
  `partnerjudge.mjs`, `partnerplay.mjs` (Other points), `slidesround.mjs` (Also give points).
- Window names: `a11y.mjs:155`, `:198`, `:201`, `:222`, `:658`, `:848`; `audio.mjs:99`, `:125`, `:174`; `pregame.mjs:347`;
  `rounds.mjs:409` (dialog 'Game rules' → 'Rules'); the 13 files that find 'Keyboard shortcuts' keep working through the
  aria name (§2.5).
- Open the buzzers: `remotebuzz.mjs:238-244` (asserts Rules has *no* "Open the buzzers": now it has it with phones on,
  and still none with phones off), `:259` (the fold's gist); `buzzerlive.mjs:64-66`, `goon.mjs:808`,
  `phonewager.mjs:92` (select it in `openRules(host)` instead of `openBuzzerOptions(card)`).
- Cover: `audio.mjs`, `autosend.mjs`, `buzzerlive.mjs`, `buzzerroom.mjs`, `hosting.mjs`, `partnerplay.mjs`,
  `playhistory.mjs`, `rpg.mjs`, `stream.mjs`, `touchsize.mjs` ("⬛ Cover"); Uncover in `playhistory.mjs` only where it means
  the screen (`placeditems.mjs`, `stageitems.mjs` mean covered items: unchanged).
- Sheet: `counters.mjs:187-192`, `:325-327`; `boardgame.mjs:750`; `rpg.mjs:153`, `:805`, `:857`, `:899`, `:2144`;
  phones `buzzerroom.mjs:1366-1445`, `teambuzz.mjs:780-795`.
- ⇄: `cardsend.mjs`, `channel.mjs`, `counters.mjs`, `lists.mjs`, `missesfree.mjs`, `partner*.mjs` (only ⇄ Swap: keep),
  `playhistory.mjs`, `rpg.mjs` (check each match: Swap stays).
- Keep in game: `boardedit.mjs`, `rpg.mjs`. Co-winners: `hosting.mjs`, `smoke.mjs`.

#### E2E, to add (in existing files; no new file unless the shard check wants one)
- `stream.mjs`: mid-game ⚖ Rules has 📺 On stream at its foot; changing the ⬛ Be right back card's words while it's up
  changes the stage's card at once; Ctrl+Z puts the old words back (editor step); the ⬛ button's tooltip quotes them;
  right-click ⬛ › ✎ The card's words… opens ⚖ Rules with the keys in the box. One window: the window shows no join code.
- `remotebuzz.mjs`: ⚖ Rules › Countdown has Open the buzzers with phones on; set mid-game it counts from the next clue; the
  📱 pop-up's line says it and its link opens ⚖ Rules.
- `hostlayout.mjs`: at 1280×720 the fixed bar with "⬛ Be right back" and "⛶ Stage only", and RoundNav with "Next: Final
  Jeopardy! ▶", stay on one line; the stage size is unchanged.

Run `npm run check:e2e` (the type-checked files) after each e2e edit.

### J.8 Docs to update
- `docs/SPEC.md`: §6.x lines 32, 774, 827-829 (On stream, 🔊 Test the sound…), 1065, 1100-1108 (blue button labels and
  the guard: "a played-out board's and a slides round's last slide go on only from a click"), 1131, 1180 (strip texts),
  1187-1191 (windows only for reading: 🔊 Sound, ⚖ Rules), 1240-1243, 1459-1461 and 1831 (± Points…), 1744-1755 (the
  Final's 🏆 Results ▶ and Show their answer/wager), 1944 (❔ Help), 2082 (Open the buzzers in ⚖ Rules).
- `docs/hosting.md`: 46, 118, 127, 188, 330, 667 (On stream mid-game in ⚖ Rules), and the cover/H words.
- `docs/keyboard-shortcuts.md`: N, Enter, Slides round, K, H, ?, Shift+I/I rows (mirror hostkeys.ts).
- `docs/making-games.md:150` ("❔ Help › ⌨ Keys"), `docs/streaming-sound.md:7-8`, `:24` (the window is "🔊 Sound").
- `docs/TOKENS-SPEC.md`: leave as the record it is; one line at its §2 that "Your tokens" and "👥 Their tokens & stats"
  are now "Your sheet" and "👥 Their sheet".

### J.10 Build steps

Each step lands on its own in main, with `npm run format`, the checks it touches, and its CHANGELOG line under
`## Unreleased`. Commit titles in the repo's form.

1. **J1** · **Rounds: one name for leaving a round.** `onVerb`, FLOW.results, FLOW.nextNamed everywhere (goon, RoundNav button and
   strip texts §5.1.1, FinalControls, Play's announce), the name cut on RoundNav and the blue button, RENAMED
   (['Next: <round> ▶', 'Next round ▶'], ['🏆 Results ▶', 'End game ▶'], ['🏆 Results ▶', 'Finish game ▶']), WHAT_MOVED
   ("Leaving a round has one name everywhere: Next: <round> ▶ when another round follows (it was Next round ▶, the
   Final’s name ▶ or Go to … ▶), 🏆 Results ▶ when none does (it was End game ▶ and Finish game ▶)."), hostkeys, unit
   and e2e label updates. Changelog, Changed: "Leaving a round says where it goes: Next: <round> ▶, or 🏆 Results ▶ after
   the last (it was Next round ▶, End game ▶ or Finish game ▶)".
2. **J2** · **Rounds: only a click leaves a round.** The slides round's last step clickOnly; N, Enter hint; RPG N hint; the
   nobody-plays Final arms; WHAT_MOVED ("Only a click leaves a round: on a slides round’s last slide N says to click Next:
   … ▶, as on a played-out board. The Final still takes N twice."); goon tests; slidesround/fullshow e2e. Changelog,
   Changed: "On a slides round's last slide, N no longer jumps to the next round: click Next: … ▶ (N says so)".
3. **J3** · **Host panel: ± Points… everywhere.** Changelog, Changed: "The folded points row is ± Points… everywhere (it was ±
   Adjust score, ± Other points… or ± Also give points…)".
4. **J4** · **Windows: ❔ Help, 🔊 Sound and ⚖ Rules are named as their buttons are.** Titles, "⌨ Keys" heading, "This round" /
   "Every round" headings, GameRules `level`, pre-game "⚖ Rules", aria names, e2e dialog names. Changelog, Changed.
5. **J5** · **Rules: when the buzzers open is set in ⚖ Rules.** GameRules `phones`/`onset`, BuzzerOptions' pointer line and gist,
   PhoneChip's gist line with ⚖ Rules ›, rulesgist, tests. Changelog, Changed: "When the buzzers open is in ⚖ Rules ›
   Countdown, before and during the game (the 📱 list says it and links there)".
6. **J6** · **On stream: the settings become one part (no change on screen).** OnStream.svelte from the pre-game fold; streamGist
   wording stays. Changelog: none (no user-visible change); note it in the commit body.
7. **J7** · **Rules: 📺 On stream can be changed during the show.** OnStream `during` at the foot of the ⚖ Rules window; e2e in
   stream.mjs. Changelog, Added: "📺 On stream (the cover's words, captions, the join-code corner, reduce motion) at the
   foot of ⚖ Rules during the game".
8. **J8** · *[Reduced: C1 builds the rename and its tooltip. This step keeps right-click › ✎ The card's words…, the pre-game field's name and its history label (Part 4.1).]* **Stream: ⬛ Be right back / ▶ Back on.** Rename (button, stage menu, field, history label, tooltips), the tooltip
   quoting the words, right-click › ✎ The card's words…, RENAMED, WHAT_MOVED, hostlayout check. Changelog, Changed.
9. **J9** · *[Dropped: C2 builds it.]* **Host panel: H's button is ⛶ Stage only.** Changelog, Changed.
10. **J10** · **Players: a player's tokens and stats are their sheet.** Host side (§2.6 sites), RENAMED chain, tests. Changelog,
    Changed.
11. **J11** · *[Dropped: E4 builds it.]* **Phones: Your tokens is Your sheet.** Phone page text; deploy the buzzer server (say so in the changelog line).
    Changelog, Changed: "Phones: Your tokens is Your sheet (needs the buzzer server deployed)".
12. **J12** · *[Non-Log sites only; the Log's are I12.]* **Words: ⇄ means only Swap.** Non-Log sites (Convert, Everyone else, ↔ Both ways, ★ main look, 📍 Move here); the
    Log's two if the Log merge hasn't landed. Changelog, Changed.
13. **J13** · *[Built as J13a Show their answer ▶ / Show their wager ▶ / 📺 Show their answers, J13b 🏆 Declare co-winners, J13c 💾 Keep for next time (with the wheel's, from B8), J13d ⤺ Move back 3, J13e 🎤 Ann is answering, J13f ★ Ann picked it. The roll-off names are H5, ↩ Put back is I2, the banner sign is H6.]* **Words: the rest of the renames**, one commit each, in this order (each small, each with RENAMED, WHAT_MOVED and its
    changelog line): Show their answer ▶ / Show their wager ▶ / 📺 Show their answers; 🏆 Declare co-winners; 🏁 roll-off
    names; ↩ Put back on the board (the tile menu and ↶ Reopen a tile…); 💾 Keep for next time; ⤺ Move back 3; 🎤 Ann is
    answering; the board-game banner's sign; ★ Ann picked it.
14. **J14** · *[Dropped: every fallback row has an owner (Part 4.1).]* **Fallback renames** (§2.6's second table), only those no other area's spec built, each its own commit.
15. **J15** · *[Phase 16. The board-game finish only if the owner says yes (Part 6 Q14).]* **Optional:** the editor's Help menu "⌨ Keys" (§9 Q7); the board-game finish (§9 Q2) once the owner says yes.

After each push: `node scripts/version.mjs stamp`, then the `Changelog: …` commit with the hashes.

## Area K. Smaller approved items no area spec took

These were approved with the round 1 and round 2 reports, but none of the ten area specs built them. Each is written from
its report. **The lines are the report's unless the item says "checked at c8b1f147"** (K2, K3, K9, K12, K14, K16, K17,
K24 and K25 were; K1, K4 and K6's also hold there); where the report gave none, the builder
finds them. Each is one commit with its own changelog line, a WHAT_MOVED line and the old name in `RENAMED` when a label
changes, and the tests named or, where none are named, the e2e file that already covers that part. None changes the
saved model except K25, and none moves the stage.

### K1. A slides round can give points (round 1 #9)

- Today a slides round has no player chips and no Amount row; 🏅 Rank works there, plain points don't
  (`session.ts` `awardOpen` has no `'slides'`, at `:741-744` in main per the Question spec; `rankops.ts:30`).
- New: a slides round gets the players row and the folded points row (named **± Points…** once J3 lands), like other
  rounds. It stays
  folded until a number is pressed, so intro and break slides stay clean. `awardOpen` gains `'slides'`.
- The go-on check and the status-line hint stay quiet on a slides round where nobody was given points: a rules slide
  never asks "no points given?".
- Decision 11 holds: no ⏱️ box on slides (D11's guard test). T and the stage menu still start a countdown.
- One window: scores are public. The row sits in the panel; the stage keeps its size.
- Tests: `goon.test.ts` (no ask on a slides step without points), `slidesround.mjs` (a number then Enter gives points
  on a slide; ✔/✘ pops as on the board), `hostlayout.mjs` (the panel's rows with a slides round at 1280×720).
- Changelog, Added: "A slides round can give points: pick a player and type an amount, as on a board (debates, drawing
  contests)."
- Shares `awardOpen` with D3/D4 (Part 4.7).

### K2. A tile's or space's right-click leads with its own lines (round 1, smaller fixes)

- Today right-clicking a tile or a space loses Undo and ⬛ (`tileMenu`, `Play.svelte:3583-3620`, which ends in its own
  "⬛ Cover the screen" line only; `hostMenu`, `:5295-5350`, whose `[data-space]` branch is at `:5307`;
  `momentMenuAt`'s `lead`, `:5276-5289`). (Lines checked at c8b1f147.)
- New: the thing's own lines first, then the moment's menu (with ↶ Undo · ↷ Redo, K20, and ⬛ Be right back), as placed
  pictures already do.
- Check the length on a laptop: `hostlayout.mjs` opens both menus at 1280×720 and asserts they fit without scrolling
  off the stage.
- Changelog, Changed.

### K3. Key tags say what the key does now; help text matches the keys (round 1 smaller fixes, N43, N44)

- Menu key tags: the number sits on two lines in PARTNER UP! and in the Final; Esc sits on ▦ Done when Esc would put the
  tile back (checked at c8b1f147: PARTNER UP!'s stage-menu picks `Play.svelte:5025-5034` and the player menu's
  `playermenu.ts:135`, `:302`; the Final's 🔦 Spotlight `playermenu.ts:321`; ▦ Done's `doneItem`, `Play.svelte:5077-5084`,
  against what Esc really does, `:3549-3557`). Each line shows its key only when that key does
  that line's job at that moment. A placed picture's Delete line gets its missing tag (N43).
- Help text (N44): the board game's Enter row, U's row, "Right-click the stage" (it misses ⏱️), and the docs' D row.
- A unit test checks every menu key tag against `hostKeys` (I's test for Enter, C and X is the first case; this widens
  it to every tagged menu line). Update `playermenu.test.ts`.
- Optional, from round 2 §3: a Shift+Q hint on Q's line.
- Changelog, Fixed: "Menu lines show a key only when that key does it right then, and the keys list matches."

### K4. "↶ Take them back" is an offer: drop the duplicate toast (round 2 #14, first half)

- Today putting a used tile back shows the toast "Memes $200 is back on the board: Jordan keeps +$200" and, at the same
  time, the strip's "↶ Take them back · Keep them" (`Play.svelte:3510-3519`, `takeBackAsk`).
- Now: drop the toast. The strip question stays until the Undo note (N10's later half, not built here) gives the offer a
  home in the status line.
- I's toast wording ("📜 Log: ↩ Count again gives them back") is unchanged.
- Changelog, Changed.

### K5. Before the game, ⚖ Rules says which rounds set their own rules (N35)

- Mid-game ⚖ Rules notes when the current round overrides a rule (`roundOverrides`). Before the game it says nothing.
- New: under each pre-game rule a round overrides, a muted line "Round 2 sets its own" (round names only; public).
  `roundOverrides` already exists.
- Tests: `rules.test.ts` (the note), `pregame.mjs` (the line shows).
- Changelog, Added.

### K6. Number-pad digits pick players while NumLock is on (N40)

- Today the pad is read by physical key, so numpad 2 moves the RPG party even with NumLock on (`Play.svelte:4113`,
  `:5874-5893`).
- New: the pad moves the party only when NumLock is off (`e.getModifierState('NumLock')` false); with it on, its digits
  pick players as everywhere else. How each browser reports these keys is unchecked: test in Chromium (e2e) and note
  others in the commit.
- Docs: `keyboard-shortcuts.md` (the pad row). Changelog, Fixed.

### K7. The countdown's ↶ Undo button says what it does (N10, the small half)

- "Countdown started · ↶ Undo" isn't an Undo step: Ctrl+Z doesn't take it back. Its button becomes **"⏹ Stop the
  countdown"**. Making the clock a real step, and moving "take it back" offers into a status-line note, are later.
- Changelog, Changed.

### K8. A question with no text box puts the keys on Cancel (N17)

- The strip does this; these don't: ObjectCard's locked door, the Log's "Undo 5 steps", the token chip's Spend and Move
  asks, and the sound warnings' ↻ Restart. Make it `InlineAsk`'s default when it has no text field (a prop can still put
  them on OK where a step is harmless).
- After I10 the token asks live in `TokenAsk`/the strip and get the same default.
- Tests: `a11y.mjs` (focus on Cancel for each). Changelog, Changed.

### K9. The chroma-key warning follows player colours during the game (N32)

- The ⚠ shows only before the game. A phone can pick a keyed-out green mid-show, and that player vanishes on stream.
- New: phones can't pick a keyed colour, and mid-game 👥 Players shows the same ⚠ on a row whose colour is keyed out.
  - The host decides a phone's colour pick: `roomColor` (`src/play/host/phones.svelte.ts:465-478`) takes it only when
    it's a well-formed colour no other player has, and otherwise **ignores it silently** (no reason reaches the phone
    today; the phone just keeps its colour). K9 adds one more silent refusal there: a colour
    `obsKeyed(color, key)` (`src/lib/colors.ts:190`) says the stage's chroma key would remove. So K9 is host-only: no
    room or page change and no deploy. (Telling the phone why, or greying keyed swatches, would need a new field and a
    deploy; not built.)
  - The ⚠ in 👥 Players reads the same check the pre-game warning uses.
- Lands in the 👥 dialog A6–A9 change. Changelog, Fixed.

### K10. ⬛ Be right back reaches phones in the card's words, between clues too (N46)

- Phones say "Paused" only mid-clue; between clues they carry on ("Your pick!") while the stream shows the break.
- New: while the cover is up, phones get the hold with the card's words (`stream.coverText`, else "Be right back") in
  every phase.
- If this needs a field phones don't read today, it rides E8's `'results'` flag and its deploy (Part 4.4); with an older
  room the phones keep today's "Paused". Mind `main.ts`'s `gameSeen` string test.
- Tests: `buzzerroom.mjs` (cover between clues). Changelog, Changed (needs the buzzer server deployed again).

### K11. Buzzer options mid-game in the 📱 pop-up: colours (N28)

- A10's room already takes the "new players can ask" tick (decision 10 puts the two who-joins switches together). This
  adds the rest of ▸ Buzzer options that is safe mid-show: phone colours.
- Turning phones on mid-show stays pre-game (mid-clue safety unchecked). Teams stays pre-game only. "Open the buzzers"
  stays in ⚖ Rules (J5) and never comes back to the 📱 pop-up.
- Changelog, Added.

### K12. The standing on the phone's name line (N48)

- "Ann · $400 · 2nd of 6" on the line under the name all game. The data is already there: `PhoneView.rank`
  (`src/lib/buzzproto.ts:889-896`, sent while the game is on with two seats or more), drawn today only over the wager
  box (`rankLine`, `buzzer/phone/main.ts:2534`). So it's a page-only change (phase 7), with no flag. It fits E1's "2nd
  of 6" wording.
- Tests: `lines.test.ts`, `buzzerroom.mjs`. Changelog, Added (needs the buzzer server deployed again).

### K13. The countdown past 60 s shows m:ss (N56)

- It shows "300" today. Stage and host panel show "5:00". A break countdown on the cover card is later.
- Tests: the countdown's unit test, `stream.mjs` (one long countdown). Changelog, Changed.

### K14. "🚪 Leave shop" is "✕ Close shop" (N60, first part)

- So 🚪 only means Exit. Sites at c8b1f147: `src/play/host/ShopControls.svelte:160` (the button), `:4` (its comment),
  `src/play/host/ToolsControls.svelte:319` and `src/play/Play.svelte:4954` (the moment's Esc line), plus the comments at
  `src/lib/stageclick.ts:45`, `src/play/host/goon.ts:400`, `Play.svelte:4918` and `goon.test.ts:1161`. Number keys
  picking the buyer and Next ▶ closing the shop come later; what happens with a shop open over a clue is unchecked.
- Changelog, Changed.

### K15. The locked-seats job on the 📱 chip (N19)

- Today a 6-second toast. New: the chip's label carries it while it lasts: "📱 … · Ann waiting, seats 🔒" (names are
  public). The toast stays.
- Lands in `PhoneChip.svelte`, after A10. Changelog, Changed.

### K16. Hints with the controls hidden pulse the held check's pill (N11, narrow)

- In one window with the controls hidden (H), toasts aren't drawn (`src/App.svelte:1556`, `{#if app.toast && !app.onAir}`), so N's "click to go on" (J2)
  and the "do this first" hints are invisible. Moving all 108 hints is too much: only this case changes. A hint raised
  while the controls are hidden in one window pulses the pill (`flashCheck`'s pulse) instead of a toast nobody sees.
- Tests: `stream.mjs` (H, then N on a played-out board: the pill pulses, nothing goes). Changelog, Fixed.

### K17. 🔔 Test the buzzers between clues (N33)

- From the 📱 pop-up, on the board with no clue open (practice), as before the game. Mid-game behaviour is unchecked:
  the room's practice must not touch a clue's buzz state.
- Where the gate is (checked at c8b1f147): practice is the host's own. `canPractice`
  (`src/play/host/phones.svelte.ts:247`) is `app.pregame && …`, `startPractice` (`:249-262`) takes the next `armId`
  from the clue buzzers' (`buzz.armId`), and the room only passes the host state's `practice` flag on
  (`buzzer/src/room.ts:2240`, `buzzproto.ts:885`). The host's other gates are `:272` (stops practice when
  `!app.pregame`) and `:387` (sends it only in pre-game). The page draws practice by `v.practice` alone
  (`buzzer/phone/main.ts:1915-1921`, `:1946`, `:1973`); no pre-game check was found there. So K17 widens those three
  host gates to "pre-game, or the board with no clue open and no tool up", and is expected to need no room or page
  change. If its e2e (`buzzerroom.mjs`, a practice between clues) shows the page misdrawing it mid-game, the page fix
  needs a buzzer deploy: say so in K17's line, and Part 5's deploying phases gain phase 10. What to check is host-side: a practice race must end (and its queue
  clear) before a tile opens, so the clue's first arm never meets a practice buzz; opening a tile while one runs ends it.
- Slot: after A10's needs-attention line (phase 10). Changelog, Added.

### K18. "Waiting on…" for answers on the phone (N47)

- Reuse the wager's "Waiting on Bob & Cat…" for the ✍ answer box (unchecked: the answer ask must already say who has
  answered; if not, it waits for E8's flag).
- Changelog, Added (needs the buzzer server deployed again).

### K19. ✎ Edit this space on a board space's menu (N39, the cheap part)

- One line in the stage's space menu, opening ✎ Edit board at that space. Keep the one-window guard: a hidden space's
  edit waits behind 🫣 Peek, as its ⚙ Buttons… do (C3).
- Changelog, Added.

### K20. Redo in the stage menu (N41)

- One row, "↶ Undo · ↷ Redo", with their keys. Changelog, Added.

### K21. The Final's "wager in" mark is not ✔ (round 2 renames)

- ✔ means right. "In" becomes:
  - **K21a (app):** on the stage's plates a filled dot in the player's colour (the answer dots' sign; `ScoreBar.svelte:305`)
    in place of the tick, which keeps its title "Wager in"; in the ✍ box beside a name, **📨**. The plate's geometry
    doesn't change (the dot sits in the tick's box).
  - **K21b (phones):** "✔ Sent" becomes **"📨 Sent"**, after E6 so "Sending again…" then "📨 Sent" read as one pair.
- Tests: `phonewager.mjs`, `autosend.mjs`, `buzzerroom.mjs` (phone words); `rounds.mjs` (the dot). Changelog, Changed
  (K21b needs the buzzer server deployed again).

### K22. Moving a player: one verb (round 1 renames)

- "Send to", "Move here", "Put here", "Jump", with 🗺️ or 📍, become **"📍 Send … to…"** from a player and **"📍 Move …
  here"** from a place, in both world rounds (J12 already turns the RPG editor's "⇄ Move <name> here" into "📍 Move <name>
  here").
- In the RPG player menu, **"👥 Join <party>"** sits above "👥 Their sheet" (J10).
- The party gets its own sign, so 🤝 means only partner clues: the RPG's 🤝 Regroup (G) takes the party's sign (round 2 rename row). Proposed
  sign: **🚩** (the owner may pick another; Part 4.18).
- Changelog, Changed.

### K23. PARTNER UP! labels from one helper (round 2 renames)

- "Ann plays it alone (Solo)" in the stage menu and "🤝 Make Ann the partner" in her own menu come from one helper:
  **"🤝 Make Bob the partner"** / **"🤝 Ann plays it alone (Solo)"**.
- Tests: `partner*.mjs` label matches. Changelog, Changed.

### K24. "⏭ Skip Ann" is "⏭ Ann passes" (round 1 Pass row)

- The buzzer's ⏭ Skip (`Play.svelte:7153`; `skipAnswering`, `src/play/host/phones.svelte.ts:315-316`; checked at
  c8b1f147). "Pass" is the player's word;
  the host's pick verb is H5's "★ Next seat picks".
- Changelog, Changed.

### K25. Player fixes made during the show are kept (round 2 #11)

- Today pre-game player edits are written to the saved game; mid-game edits in 👥 Players are a session step only, so a
  name fixed live comes back misspelled next week (`keepRoster`, `src/play/host/pregame.svelte.ts:584-591`; the
  pre-game roster effect, `:604-606`; `commitRoster`, `src/play/host/midgame.svelte.ts:150-160`, which files only a
  session step, `rosterChange`).
- The one-window rule holds: the end line names players only (names are public), and nothing it writes is a secret.
- Undo: the editor step it writes and the session's roster step are two histories. ↶ Undo in the show takes back the
  show's step only; the kept name stays in the game until the editor's own Undo, as a rule changed mid-show does
  (`setStream`'s `step(label, …, { during: 'play' })`, A §5.8, is the pattern).
- New: renames, colours and pictures of players the game already has are kept with the game, as one editor step, like
  rules. Players added or removed mid-show stay tonight's only. At the end, one line offers **"Keep tonight's players
  for next time? (＋ Dee, − Cy)"**.
- Start scores stay tonight-only (A4). Exit › Keep & Resume is unchecked: check it keeps the same behaviour.
- Builds on A8 (mid-game rows get their menu). Tests: `lists.mjs` (a mid-game rename is in the editor after Exit),
  `counters.mjs` if it touches the 👥 dialog. Changelog, Changed.

### K26. One wording for "Ignore the limit" and the max (round 1 §3, split kept)

- The Daily Double's and the Final's wagers stay two flows; only their "Ignore the limit" and maximum wording becomes
  one. Changelog, Changed.

### K27. "Join another game" is one label on phones (round 2, N49–N52)

- Only the label is unified; "not in this one" said twice, the Final's caption and the two lost-seat screens stay.
  Unchecked. Changelog, Changed (needs the buzzer server deployed again).

---

## Part 4. Where areas meet

The area specs were written side by side, so several of them built the same thing, edited the same function or named
the same act. This part settles each one. Where it disagrees with an area section, this part wins.

### 4.1 One owner for each step two areas both wrote

| What | Built by | What happens to the other spec's step |
|---|---|---|
| ⬛ Be right back / ▶ Back on, its tooltip quoting the card's words | **C1** | J8 keeps only what C1 doesn't do: right-click ⬛ › **✎ The card's words…** (after J7, which puts those words at the foot of ⚖ Rules), the pre-game field's name **"⬛ Be right back card (K)"** and its history label |
| ⛶ Stage only (H's button) | **C2** | J9 is dropped |
| 🏁 Roll-off names ("🏁 Roll-off: who answers", "… for the win", "… who picks") | **H5** | H5 takes the wheel's B6 sites too (`ToolsControls.svelte:186-191, 409-416`, `EndControls.svelte:3, 145-147`, `goon.ts:921-927`, the ToolLauncher tooltip `:385`). The overlay's own roll titles (`overlay.ts:591`) keep their words, as the Who's up and Going on specs say. B6 is dropped; J13's roll-off row too |
| The board-game banner's mover sign (🎲 / 🎡 / none) | **H6** | Dropped from J13 |
| ↩ Put back on the board (tile menu, ↶ Reopen a tile…, the Log's rows) | **I2** | Dropped from J13 |
| ⇄ in the 📜 Log ("Give to Bob", "Change to ✘", the bare ⇄ becomes ⋯) | **I12** | J12 does only the non-Log sites |
| Phone "Your tokens" → "Your sheet" | **E4** | J11 is dropped; J10 does the host side only |
| 💾 Keep for next time, and the wheel's 💾 Keep as a new wheel… / 💾 Keep, replacing "…"… | **J13c** | B8 is dropped |
| ⏭ Skip Ann → ⏭ Ann passes | **K24** | Who's up leaves it, as it said |
| The stage's join headings | **A5** | J14's fallback row is dropped |
| Plates / Standings words | **F3, F8** | J14's fallback row is dropped |
| Phone "2nd in line" / "2nd of 6", "Tap your name", the host-away line, the DD wager words | **E1, E3, E5, E10** | J14's fallback rows are dropped; the host-away line is part of E3 (it already touches `hostAwayLine`) |
| Scores tab ✕ Don't count / ↩ Count again | **I1** | J14's fallback row is dropped |
| 🫣 Peek for "👁 Show secrets", "Show its buttons", the Final's peek | **C3** | J14's fallback row is dropped |
| Moving a player (📍 Send … to… / 📍 Move … here, 👥 Join <party>) | **K22** | J14's fallback row is dropped |
| The wager-in mark | **K21** | J14's fallback row is dropped |
| PARTNER UP! labels | **K23** | J14's fallback row is dropped. With every row owned, **J14 is dropped** |
| The 📺 On stream fold as a component, the shared `setStream` | **J6** (extracts `OnStream.svelte` and the setter) | A12 uses the setter; A13 adds 📺 Show the Starting soon card to the component behind a `pregame` prop |
| "When the buzzers open" | **J5** (moves it to ⚖ Rules and removes BuzzerOptions' compact select) | A10's pop-up shows J5's one-line gist with "⚖ Rules ›"; it never gets the select back (K11 too) |
| 🛒 Shop… and ＋ Spin another wheel too… as ▾ menus | **B7** | One step, three menus (ready-made wheel, shop, spin another) |
| The countdown auto-start tick's words (round 2 #13) | **D11** | J5 adds "Open the buzzers" beside the line without rewording it; whoever lands second rebases |
| "You're not in this one" on non-tied phones (`notIn`) | **E8** (the room passes it) and **E10** (the page's words) | D12 is absorbed: D9 sends `notIn` whenever `roomHasResults()`, so there's no release with the wrong words on an up-to-date room |
| The answer in ✎ Edit board in one window | **D0** masks it as "••••" with no way to unmask | C3 then adds 🫣 Peek at that site, so there's never a panel-only 👁 |
| The 🏁 roll-off's stage words on a board | **B9**, only if the owner says yes (Part 6 Q12) | Whosup Q5 asked the same; one step |
| The players-area's step 1 (empty sheets) | **A1**, as specified | Not done by 7a60fd40. That commit gives every seated phone a sheet (`?? []`) while some seat has a row, but main still sends none once no seat has one: `cleanSheets` drops empty rows (`buzzproto.ts:583`) and `sheetsFor` says "None when no seat has a row" (`phonesheet.ts:70-80`). So when the only holder spends or drops, Your tokens vanishes from every phone, which tells the room. A1 (`cleanSheets` keeps empties, `sheetsOn`) closes that and needs the buzzer server deployed |

### 4.2 One action editor

One `ActionListEditor` and one `describeAction` (in `actions.ts`; `tools.ts`'s copy is deleted by B1) serve wheel slices
and dice faces, board spaces, RPG objects, a token's Spend and Question rewards. The paste filter lives in
`listedit.ts`.

- **Land order:** B1 → B2 → B3 (the merge), then C11 (and C12 if built), then D1 and D5. Each rebases on the one before;
  no two of them are open at once.
- **What a slice list offers:** `outcomeActions` leaves out board moves only. 👁 Show to viewers / 🙈 Hide from viewers
  stay offered in slices (C11 relies on a slice showing "the next hidden thing on stage").
- **Who a slice's actions aim at:** "Whoever set it off" in a slice means whoever the spin was for, else `whosUp` (H2).
  B's `scoreDraft` reads `whosUp`, not the picker. H2 relabels the stored `'picker'` target "Whoever's up (★ picker,
  🎲 turn)" without changing the stored value.
- **A slice's Score and a question's Worth** are two things in one list; the editor never folds one into the other.
- **Score `effect`** (steal, swap, set, multiply) stays slice-only for now: `actionProblem` flags it anywhere else.
- **Reward lists** (D6's 🎁, and tiles' `onRight`) take tokens only (`isRewardAction`), so a reward can't ask a
  question or start a chain.
- **Card keys:** the first card on a slice keeps today's key, later ones add `#` and the action id
  (`${thatKey}#${action.id}`, B.3), so Undo and the
  check's `scoreCardsLeft` keep working on old sessions.

### 4.3 One hidden record

- `Session.reveals` (C5) is the one record of what the host has shown, for slide items, RPG objects and board spaces.
  It is separate from the tokens' `Session.shown` (TOKENS-SPEC: a token's plate visibility). Readers go through
  `src/lib/hidden.ts` only (`revealKey`, `startsHidden`, `hiddenNow`, `setShown`, `hiddenRow`); C5's guard test fails on any other reader.
- D's `questionText` uses `hiddenNow`, not `session.uncovered` (which C5 removes). Phones never get covered text.
- A pop-up question's slide: its `item:` reveals are cleared each time it fires, in the same step as the firing.
  `slideOnStage` returns `asked`'s slide while a pop-up is up, so its covered items join 🙈 Hidden here and Q.
- `visibility.ts` is edited by F (F5, F7) and C (C5, C6). Phase 12 lands before phase 14; never both at once.
- 💾 Keep (J13c) writes a reveal into the game as C §3.3 says.

### 4.4 Phones: one page batch, then one flag

Phones on an older page must keep working for a release, and a self-hosted buzzer server may never be redeployed.

- **Phase 0:** A1 needs the buzzer server deployed. No flag: an older room drops empty sheets as it does today, so
  only the leak stays there until it's redeployed.
- **Phase 7, one deploy, no new flag:** E1–E6, K12, K18, K21b, K27 change the page's words and draw. E5 adds
  `wager.shows` (`WagerAsk.shows`, `PhoneWager.shows`): an older room drops it (`cleanState`'s whitelist) and the page
  keeps today's words, so it needs no flag. If K18 turns out to need a field phones don't get today, it moves to
  phase 8.
- **Phase 8, one flag `'results'`, deployed twice (after E8 and after E11):**
  - E7 (`PHONE_PAGE = 1`, `page` in join/new) rides the first deploy with E8.
  - The flag covers every field the host must not send to a room that would drop it, or must keep sending the old
    way when the room lacks it: `results` (with `ResultKind` including `'question'` and `'tiebreak'` from the start, so
    D7 and D10 add no protocol), `closed`, `final.of`, `notIn` (D12), and K10's cover hold if it needs a new field.
  - The host checks `roomHasResults()` before sending any of them, and keeps sending `verdicts`,
    `answers.seats[].verdict` and the DD's `seatsText` to every room until E12.
  - `PHONE_PAGE` becomes 2 only in E10, the commit where the page reads `result`. E11 (the room trims old fields for
    page 2) deploys with or after E10.
  - The version matrix in E §3 is the test plan: each row has an e2e or unit case.
- **E12, later:** the app stops sending the old verdict fields to rooms that list `'results'`, once a release with
  E11 has been out a week and the buzzer server has been deployed with it. Rooms without the flag keep getting them
  for good, and the room's fallback for older apps stays.
- Every step that changes the page says "(needs the buzzer server deployed again)" in its changelog line, and
  `docs/hosting.md` / `docs/buzzer-server.md` say so once per deploy.

### 4.5 `award()` and the judging buttons

`award()` (`Play.svelte:1458-1550`) is edited by four steps, in this order: **I5** (`awardJob`, the buttons say their
job, Enter matches), **K1** (`awardOpen` gains `'slides'`), **H3** (`awardMovesPicker` false in board games), **D4**
(a pop-up is judged like a clue).

- D4 extends `awardJob` with the pop-up: its button reads **"✔ Right Ann +$100"** at the pop-up's worth (`asked.value`
  as the quick value, `HostPanel.svelte:885`), and the check's "＋ Give … and close it" (`goon.ts:1494`) is renamed to
  match.
- The tiebreaker keeps its own 🏆 row and ✘ (D8), as round 1 #4 said.

### 4.5a The 📜 Log's rows for a pop-up and the tiebreaker

D4's `ask:<id>` and D8's `tb:<tbAt>` tags give those rows "Change to ✔ / ✘" (I12). "↩ Put back on the board" (I2)
stays off them: it is for board tiles only. The Log's unit tests get a case for each tag.

### 4.6 U (`case 'u'`)

`Play.svelte:6173-6181` and `openBuzzers`: **I3** first (`uResets`: U also resets after everyone missed), then **D9**,
whose tiebreaker branch goes before `uResets`. Only the tied players' phones are armed, when the game's "Buzzers
open" setting says (Part 6 Q4).

### 4.7 `awardOpen`

`session.ts:741-744`: K1 adds `'slides'`; D3 adds "a pop-up is up" (`asked`) in any phase. K1 lands first (phase 2).

### 4.8 The check (`goon.ts`)

Edited, in phase order, by I6–I8 (fix words; Esc and R ask there; the held rule), J2 (only a click leaves a round),
K16 (the pill pulses with the controls hidden), B4's guard (D over a tool with a card left uses the same guard as Esc),
H4 (Shift+P runs Next turn ▶ with its check), C13 (the 🏅 "shown, no placements given" check on a board game's Next
turn ▶), and D's steps. `goon.test.ts` grows with each. I7 and J2 both touch `inside()`: I7 lands first.

### 4.9 The strip's one ask chain

I10 creates `tokenAsk` and the one strip ask (`askcancel=…`, `Play.svelte:7070`). A9's "✎ Set the score…" ask joins
that chain after it. One question at a time; a new one cancels the old (`kickAsk`). K8's "keys on Cancel" is the
default for every ask in the chain.

### 4.10 The tools row's width

G1 (one 🤫 Cards), B7 (▾ menus), F1 (the 🏦 chip), J1 (Next: <round> ▶) and C1/C2 (⬛ Be right back, ⛶ Stage only)
change the same width budgets (`ToolLauncher.svelte:571-631`). They land one at a time, and each reruns `hostlayout`,
`touchsize` and `audio`. Sign-only at 1008–1040 px with a mouse is accepted for ⬛ (the bar's rule for its other
words). The stage never shrinks for any of them.

### 4.11 ⚖ Rules' height

J5 (Open the buzzers), J7 (📺 On stream at the foot), F6 (the round's "The plates show") and D11 (the auto-start
cases) all add to the mid-game ⚖ Rules window, and K5 adds notes before the game. After each, `hostlayout.mjs` checks
the window at 1280×720 without the stage moving.

### 4.12 `PlayerCard` and the 👥 dialog

Order: C3 (🫣 Peek in the card, `PlayerCard.svelte:99-135, 423-452`), then I9 (the token chip's menu), then A6 onward
(the row gets the phone). A6 keeps `Peek` as it moves rows. K9 and K15 land in the components A changes, after A10.

### 4.13 Tokens on the stats strip

F4 gives the strip's card stats `data-token`. I10's routing (`[data-token]` → `tokenMenu`) then covers them, so the
strip never gets a fourth menu.

### 4.14 Who's up

H2's `upKind` / `whosUp` is the one read; H4's `makeUp` / `passUp` / `rollUp` are the one set of verbs. Readers:

- B's Score action ("whoever the spin was for, else whoever's up") reads `whosUp`.
- D's "Who answers": "Whoever set it off" (`'trigger'`, stored as is) means the lander on a board space; the pop-up
  also offers "Whoever's up". A pop-up's award goes through `award()`, so it doesn't move the picker in a board game
  (H3).
- F's plates keep H2's `lit` read in `ScoreBar`.
- The host's pass verb is "★ Next seat picks (Bob)" (H5); "Pass" is the player's word (K24).
- P / Shift+P moving the turn (round 1 decision 6's "later") is H4.

### 4.15 Cards

- C3 turns 🤫 Send a card's 👁 into 🫣 Peek (`CardSend.svelte`, near `:687`); G1 then moves `CardSend` into the 🤫
  Cards pop-up and treats the pop-up closing as "the box closes".
- A10 moves 📱 Free seat and its toast that names cards to ↻ Send again (`phones.svelte.ts:590-612`) into the rows. G4
  makes the toast read `outRows`, so a partner card is named once.
- A pop-up question's and the tiebreaker's cards (D13, Part 6 Q16) need an `until` other than `'tile'` (`'ask'`, `'tb'`;
  `tileNow`, `sentcards.ts:137-140`); G3's `stillOut` change lands first.
- E2's card cue is keyed by the newest card's id; G2 keeps ids as they are.

### 4.16 Migrations, in one list

All by shape, idempotent, no `GAME_VERSION` bump, each with its unit test and a fixture saved by c8b1f147.

| Step | What | Where |
|---|---|---|
| B3 | A slice's or face's `timerSeconds` and `scoreAction` become ⏱️ and Score actions in its list | `migrateGame`, `migrateOverlay`, the templates |
| F7 | `audience: 'hud'` retired; per-round plate lists written only where a game would change; `Game.platesVersion` | `migrateGame` (`model.ts:2234`) |
| D1 | `QuestionParts`: nothing renamed; a repair fills defaults | `repairGame` |
| C5 | `Session.reveals` replaces three stores; Undo steps converted | `migrateSession` |
| G3 | `PartnerState.sent` moves into `Session.cards` (`SentCard.partner`); `OpenClue.cards` | `migrateSession` |
| F (with F7) | A session's made-up `'hud'` fields | `migrateSession` (`madeUp`) |
| K25 | None (it changes what the roster's 💾 writes, not the shape) | — |

### 4.17 What an older app loses on a file saved by the new one

One list, for Part 6 Q3 and for `docs/development.md`'s release notes:

- B3 (game file): a plain-points card reads as a plain "+$500" button; a steal, swap, set, multiply or dice-total card
  as a "+$0" button that does nothing; a countdown as a "Countdown 30 s" button. No crash, no wrong points.
- F7 (game file): an older app shows only names and scores on RPG and board-game cards, unless the owner chooses to
  keep writing `'hud'` on a world round's fields.
- C9, C10, C11 (game file): a carded or blurred object shows as gone (`secret` is still written), a blurred space as
  "?", and space, item and next actions do nothing. Nothing that should be hidden is ever shown.
- C5 (session, a mid-game resume across versions): the reveals made in that show are lost, so things come back hidden.
- G3 (session): an older app opening a session mid-partner-clue drops that clue's sent cards from the phones.
- D3 (session): an older app doesn't read `session.asked`, so a pop-up question that was up isn't (unchecked; the
  builder confirms the old repair drops it quietly).
- D13 (session): a card sent from a pop-up or the tiebreaker (`until: 'ask'` / `'tb'`) is dropped by an older app's
  `repairSentCards` (`sentcards.ts:339-375` keeps only `'round'`, `'tile'`, `'host'`), so it comes off that phone.

Each is one Changed line in the changelog of the step that causes it, as the tokens' older-version note was.

### 4.18 Words two areas share

- **The party's sign** (K22): proposed 🚩, so 🤝 means only partner clues. 🏆 Declare co-winners (J13b) frees 🤝 there.
- **"⇄" means only Swap** (J12, I12). Convert gets no sign.
- **Results and Standings** (F §2.5): J1 owns the end screen's button and its WHAT_MOVED line; F3 owns S's words.
- **± Points…** (J3) sits beside ＋ Give / − Take (I5); whoever lands second updates the other's hints ("then ＋ Award"
  is gone after I5).
- **Sheet:** 👥 Their sheet (J10, host) and Your sheet (E4, phone) land in different phases; the RENAMED chain is J10's.
- **📨 Sent** (K21b) lands after E6's "Sending again…".
- **The join-code corner tick** is one setting (`stream.hideJoinCode`) with one setter, shown in the 📱 pop-up (A12)
  and in ⚖ Rules › 📺 On stream (J7).
- **"↩ Back to results"** (the tiebreaker's way back, `verbs.ts:58`) is kept.

### 4.19 The Players area's own calls, kept as decisions

The Players spec departs from the reports in five places. They stand unless the owner overrules:

- **The row isn't kept on one line** at phone width: the phone group never splits, nothing scrolls sideways, buttons
  stay at least 32 px. `touch.mjs` is changed to match.
- **The who-joins sentences** (A3) are that spec's own words; no report gave any.
- **"📱 waiting: Dee, Eve"** in needs attention, instead of "Cy not in", so the room and the rows use one word
  (`phoneWord`).
- **The score set in 👥 Players is its own Undo step** (A9 closes the roster step first), not part of a roster step, so
  ↶ Undo never also undoes a rename.
- **⛔ Kick from phone… in a 👥 row's menu asks inline under the row**, not in the strip, which is covered there.

### 4.20 The areas' other questions, settled by their defaults

Every question an area spec asked that isn't in Part 6 is settled as below. The build uses these.

| Area | Question | Settled |
|---|---|---|
| A | Q2 📺 Show the join code's cover words | The cover keeps the host's own words above "📱 Join on your phone", as today |
| A | Q3 voice-only players in needs attention | Listed, on one quiet line after the problems |
| A | Q4 the 📱 pop-up stays open | Yes: it closes with ✕, Esc or a needs-attention name |
| B | Q1 ⏱️ wording outside slices | "⏱️ Start 30 s" everywhere (B1) |
| B | Q2 a new 💯 Change the score in a slice | Starts as a card |
| B | Q3 where ＋ points sits | At the head of the When it lands list, inside ▸ More |
| B | Q4 ＋ Spin another wheel too… | A ▾ menu, in B7 |
| B | Q6 a card Score for "Everyone" | Not now |
| C | Q1 the verb | 👁 Show to viewers / 🙈 Hide from viewers everywhere, ✨ Show all; Q's label is Part 6 Q6; "Reveal" stays only for 👁 Reveal answer (R) |
| C | Q2 🏅 on objects and the check outside slides | No 🏅 on screens or spaces; the check on a board game's Next turn ▶ and on leaving an RPG round; an RPG status-line note while pending (C13) |
| C | Q4 Hide on a space that was never secret | Allowed, shown as a "?" tile (C7) |
| C | Q5 👥 Players' Peek held or toggled | Held, as the owner chose |
| C | Q7 ⬛ at 1008–1040 px | Sign-only (⬛ with its K) is fine there |
| D | Q2 ✔ Judge all with several tied right | Marks only the wrong ones and asks for the winner's 🏆 |
| D | Q3 who answers by default | "Whoever set it off" for the board's Question space preset; "Everyone" everywhere else and for every existing save |
| D | Q4 buzz-in on a pop-up | Not now (U hints) |
| D | Q5 🤫 cards on a pop-up | Moved to Part 6 Q16 (approved with the concept; D13 built unless the owner says no) |
| D | Q6 a 🎁 reward on the tiebreaker | None |
| D | Q7 non-tied phones' words before `notIn` | Moot on an up-to-date room (Part 4.1); a room without `'results'` says "Wait · You've had your go on this one" |
| D | Q8 the answer key | Lists every pop-up question by object or space name (it's off stream). Built by `docs/MERGES-4-SPEC.md`, area K |
| D | Q9 a pop-up over an open clue, the Final or the tiebreaker | Plays out loud |
| E | 1 "You came 2nd" | "You came 2nd of 6" |
| E | 2 "Tie — you rolled 2nd" | Kept |
| E | 3 the "seat" replacements | As E §7.5 proposes, except the lock line (Part 6 Q10) |
| E | 4 the DD's small line | "Your Daily Double" |
| E | 5 a partner pair's "✔ Got it! +$200" | Replaces their status line, as specced |
| E | 6 when E12 may land | The rule in Part 4.4 |
| F | Q4 new HP / Power / Gold / Status presets | On the plates only when the game has an RPG or board-game round |
| F | Q5 a "Standings" heading on the end screen | No: Results and Standings stay as F §2.5 defines them |
| F | Q6 a phone's result extras | Follow the round's plates (`barFields`) |
| F | Q7 pops, blips and the glow on the cards | Later |
| G | Q2 a partner card sent from Send a card | Stays a plain `Card N` row |
| G | Q4 "🤫 Cards" is also the editor's tab | Kept |
| G | Q5 a plain tile's own cards on Undo of ▦ Done | Left as today |
| G | Q6 a partner card shown in the 🪟 window | Listed in the 🤝 group too, display only (G4) |
| H | 1 Shift+P in a board game | Runs Next turn ▶ with its check, only while the blue button is Next turn ▶ |
| H | 2 P then N mid-turn | Kept as today (Ctrl+Z gives it back) |
| H | 3 proposed words | As proposed: "★ First seat picks (Ann)", "🏁 Roll-off: who goes first", "Whoever's up (★ picker, 🎲 turn)", "Whose turn: press 1–N", "🎲 It's Ann's turn." |
| H | 4 RPG and slides rounds | Keep the game-wide picker as who's up |
| H | 6 a ★-style chip on the turn box | Not built |
| I | Q2 the Log's heading | "📜 Log" |
| I | Q3 U when everyone passed | Left: 0 / ↺ resets |
| I | Q4 the check's ＋ Award fixes | Renamed (I6) |
| I | Q5 counts on the Only scores tick | None |
| I | Q7 Only scores after reload | Not kept |
| I | Q8 R and "Don't ask about the wheel again" | No `quiet` on R's items |
| I | Q9 labels not in the reports | As I wrote them; the "not counted" tag is optional |
| I | Q10 the held check's rule for N | Fixed with Esc, one line in `inside()` |
| J | 1 the join-code corner in two homes | One setting, one setter, shown in both |
| J | 3 "Pass" | "★ Next seat picks" (H5) |
| J | 4 OnStream and the Starting soon card | J6 before A13 |
| J | 5 Convert's sign | None: plain "Convert" |
| J | 6 "🔊 Test the sound…" | Kept |
| J | 7 the editor's "⌨ Keyboard shortcuts" items | Optional, in J15 |
| J | 8, 9, 10 | Settled in 4.1 (D11), K16 and 4.1 (J5) |
| — | "The Final keeps N twice" with nobody playing it (J2's reading) | Yes: the owner's rule covers it |
| D, E | The tiebreaker winner's own phone line | "🏆 You won the tiebreaker!" (E's proposal), with the `'tiebreak'` result kind; listed in Part 6 Q15 |

---

## Part 5. One build order

Every step is one commit on `main` (or a few, as its area says) that leaves `main` releasable: it builds, passes
`npm run check`, `npm test`, `npm run check:e2e`, `npm run format:check`, the shard check and the e2e files it names,
and carries its changelog line under `## Unreleased`. Each push is a release: before pushing, run `npm run gate` in the
background, then `node scripts/version.mjs stamp` and the `Changelog: …` commit with the hashes.

The order: leaks first, then the cheap and independent steps, then the merges that change the saved model, and the
large Question merge last. Inside a phase, steps go in the order listed unless it says they're free.

**Phase 0. Leaks (the owner's "bugs first").**
- D0 (a question's answer on stream in ✎ Edit board: "••••").
- A1 (empty sheets kept, `sheetsOn`; Part 4.1). Deploy the buzzer server.

**Phase 1. Bar buttons and 🫣 Peek.**
- C1 ⬛ Be right back, C2 ⛶ Stage only (tools-row width check after each, Part 4.10).
- C3 one 🫣 Peek at its six sites (`CardSend` among them), plus D0's "••••" answer field; C4 notes Peek.
- Why here: C3 must come before A6 (rows), G1 (CardSend moves) and I9 (PlayerCard).

**Phase 2. Judging and the check.**
- I1 → I8 in order (I5 before K1; I7 before J2).
- Then, free of each other: K1 (slides give points), K4 (no duplicate take-back toast), K7 (⏹ Stop the countdown), K8
  (keys on Cancel), K20 (↶ Undo · ↷ Redo in the stage menu), K26 (one "Ignore the limit" wording).

**Phase 3. Going on and settings.**
- J1 → J7 (J5 removes the compact buzzers select; J6 extracts `OnStream.svelte` and `setStream`).
- J8 as reduced in 4.1. J9 is dropped.
- K16 (after J2, whose hint it makes visible), K5 (pre-game ⚖ Rules names rounds with their own rules).

**Phase 4. Words (one rename per commit, each with RENAMED, WHAT_MOVED, hostkeys and docs rows).**
- J10 (👥 Their sheet), J12 (⇄ outside the Log), J13a, J13b, J13c (with the wheel's 💾 Keep), J13d, J13e, J13f.
- A2 (⛔ Kick all asks), A3 (who-joins words), A4 (Start score (tonight)), A5 (join headings).
- K2 (right-click leads with its own lines), K3 (key tags and the help text, with its unit test; it lands after the
  phase 2 and 3 renames so the test sees the new labels), K13 (m:ss), K14 (✕ Close shop), K21a (the wager-in dot and
  📨), K23 (PARTNER UP! labels).
- J14 is dropped (4.1).

**Phase 5. Who's up and the dice keys.**
- H1 → H7 in order. H5 takes B6's sites; H6 is the banner sign.
- H1 is pushed (released) on its own before H4 lands, so the owner's "hint now, move the turn later" (round 1
  decision 6) ships in that order: one release has the hint, a later one moves the turn.
- B4 then B5 (both touch `dKey`); B7 (▾ menus, width check).
- B9 after H5, only if the owner says yes (Part 6 Q12).
- K6 (numpad), K19 (✎ Edit this space), K22 (📍 verbs, 👥 Join <party>, the party's sign), K24 (⏭ Ann passes).

**Phase 6. Plates, the quick part.**
- F1 (🏦 chip, width check), F2 ($ tag), F3 (Standings), F4 (the Pot and HP on the strip, with `data-token`), F5 (👁
  Show on the plates reaches the strip).

**Phase 7. Phone pages: one buzzer deploy, no new flag (Part 4.4).**
- E1, E2, E3 (with the host-away line), E4 (Your sheet), E5 (the DD box's words), E6 (resend), then K21b (📨 Sent),
  K12 (the standing on the name line), K18 ("Waiting on…"), K27 ("Join another game").
- Deploy the buzzer server once at the end of the phase; each line says "(needs the buzzer server deployed again)".

**Phase 8. Phone protocol: one flag (`'results'`).**
- E7 and E8, then deploy. E9 (the host's widened `seatResults`, `legacyVerdicts`). E10 (`PHONE_PAGE = 2`) and E11,
  then deploy.
- K10 (⬛ Be right back on phones in every phase), on the same flag if it needs a new field.
- D12's room and page parts are in E8 and E10.

**Phase 9. One token menu and one Log.**
- I9 → I12. I10 needs F4's `data-token` and K8's Cancel default; I12 does the Log's ⇄.

**Phase 10. Players and phones merge.**
- A6 → A13 in order (A9 after I10's strip chain; A12 and A13 use J6's `OnStream` and `setStream`).
- K9 and K15 after A10; K11 (colours in the 📱 pop-up) after A10; K17 (🔔 Test the buzzers) after A10; K25 (player
  fixes kept) after A8.
- A14 (🫣 Peek on the masked join code, round 2 #2's hold-to-peek) only on the owner's yes (Part 6 Q5).

**Phase 11. 🤫 Cards (session migration in G3).**
- G1 (width check) → G5. G4 also points A10's Free seat toast at `outRows`.

**Phase 12. Plates, the model (migration).**
- F6 (`RoundRules.plates`, `barFields`), F7 (retire `'hud'`, the migration, `platesVersion`), F8 (Plates words), F9
  (docs). F7's older-app loss follows Part 6 Q3.

**Phase 13. "When it lands" (migration).**
- B1 → B2 → B3. After it, the one action editor is in place (Part 4.2).

**Phase 14. Hidden until you show it (session migration).**
- C5 → C11, then C12 (approved with concept merge 3; built unless the owner says no, Part 6 Q13), then C13.

**Phase 15. One Question (the large merge, last).**
- D1 → D11 in order, then D13 (🤫 cards on a pop-up and the tiebreaker: approved with concept merge 4; built unless
  the owner says no, Part 6 Q16); D12 is already done (phase 8).
- D3 is a session change (older-app loss in 4.17); D4 follows 4.5; D9 follows 4.6 and Part 6 Q4; D7 and D10 use the
  `'question'` and `'tiebreak'` result kinds that E9 already carries.

**Phase 16. Later.**
- E12, by the rule in 4.4.
- J15, optional: the editor's Help menu "⌨ Keys"; the board-game finish only if the owner says yes (Part 6 Q14).

Phases 1–10 change no saved shape (K25 changes only what 💾 writes). Phase 11 migrates the session (G3: `PartnerState.sent`
moves into `Session.cards`, 4.16 and 4.17). None of phases 1–11 is free to swap: C3 (phase 1) comes
before phases 9, 10 and 11; F4 (phase 6) and K8 (phase 2) before I10 (phase 9); I10 before A9; J6 (phase 3) before A12
and A13; and phase 7 before phase 8. Phases 11–15 each migrate and go in this order. Only phases 0, 7 and 8 need the
buzzer server deployed (K9 is host-only; K17 is expected to be: Area K).

**Every step, by phase:**

| Phase | Steps |
|---|---|
| 0 | D0, A1 |
| 1 | C1, C2, C3, C4 |
| 2 | I1–I8, K1, K4, K7, K8, K20, K26 |
| 3 | J1–J7, J8 (reduced), K16, K5 |
| 4 | J10, J12, J13a–f, A2–A5, K2, K3, K13, K14, K21a, K23 |
| 5 | H1–H7, B4, B5, B7, B9 (if yes), K6, K19, K22, K24 |
| 6 | F1–F5 |
| 7 | E1–E6, K21b, K12, K18, K27 |
| 8 | E7–E11, K10 (D12's parts) |
| 9 | I9–I12 |
| 10 | A6–A13, A14 (if yes), K9, K11, K15, K17, K25 |
| 11 | G1–G5 |
| 12 | F6–F9 |
| 13 | B1–B3 |
| 14 | C5–C11, C12 (unless the owner says no), C13 |
| 15 | D1–D11, D13 (unless the owner says no) |
| 16 | E12, J15 (optional) |
| dropped or moved | B6 → H5, B8 → J13c, J9 → C2, J11 → E4, J14 (every row owned), D12 → E8/E10 |

---

## Part 6. Open questions for the owner

**Answered by the owner on 2026-12-03. These answers win over anything below or elsewhere in this spec:**
1. "On the plates" (recommended). 2. Keep "▭ Scores window". 3. Accept what older apps lose. 4. The tied players'
buzzers follow the game's "Buzzers open" setting. 5. No Peek on the masked join code (A14 is not built). 6. "👁 Show
next". 7. A second Esc means "… anyway" only in a check Esc opened. 8. **▶ Spend never asks, anywhere, even a masked
"▶ Spend or use 🔒 Token N" line in one window** (this reverses the token chip's question and the masked line's
question added during the tokens build; Ctrl+Z is the way back; the step's words stay masked as before). 9. "Give them
Cy's seat" also for a seat that never had a phone. 10. "The host has locked the player list". 11. "🪟 Card window:
Ann". 12. "Who picks first?" / "Ann picks first!" on a board (B9 is built). 13. C12 is built (an action can show or
hide one chosen slide item). 14. **A board-game race finish is built now**, with the who's-up work (phase 5): when the
board has one end space and a player stands on it, ▶ counts as done and the status line says "🏁 Ann reached
<space>". 15. Build the made-up labels as written. 16. D13 is built (cards on a pop-up question and the tiebreaker).
17. Accept Part 4.19 (rows may wrap at phone width, the phone group kept together).


Only real choices are left here; everything else an area asked is settled in Part 4.20. Each has a recommendation, and
the build uses it unless the owner says otherwise.

1. **"On the plates" or "On the bar"** as the on-screen word for what a round's plates show (F)? Your concept choice
   said "On the bar"; round 1 accepted "Plates". **Recommended: "On the plates"**, one word with the Plates rename.
2. **Rename "▭ Scores window" to "▭ Plates window"?** Left to you in round 1, never answered. **Recommended: keep "▭
   Scores window"**: it's what OBS users look for.
3. **Accept that an older app loses things on a file saved by the new one** (the list in 4.17: plain buttons for
   slice cards, names-and-scores-only cards, hidden things that stay hidden, a partner clue's sent cards, an open
   pop-up)? **Recommended: accept**, as the tokens spec did. The alternative costs a second store or an extra repair
   rule for each.
4. **The tiebreaker's buzzers:** your words were "U arms ONLY the tied players' phones". Both readings below keep the
   part that matters: only the tied are ever armed, never anyone else, and the out-loud design is gone. What's open is
   only *when* they're armed: by the game's "Buzzers open" setting, as on any question ("when I press U" waits for U;
   "when the clue opens" arms the tied at once), or by U always, whatever the setting? **Recommended: by the setting**,
   so one rule opens every question's buzzers; D (D.5.3, D9, D11 and its tests) is written that way. If you meant U
   always, D9 ignores the setting for the tiebreaker (one `if` in its `openBuzzers` branch, Part 4.6) and D11's
   auto-start leaves the tiebreaker's buzzers shut; D9's changelog line ("U opens their buzzers only") reads true
   either way.
5. **🫣 Peek on the masked join code ("••••")** in the 📱 pop-up, one window. Round 2 #2, as you approved it, gives the
   masked code "a hold-to-peek"; the bug fix in main shipped the mask without one and wrote "no peek: it would be on
   stream" into `docs/SPEC.md:822`. A held Peek is on stream only while held, as every other 🫣 Peek is (you chose
   held Peeks in round 2 decision 3). Not building it departs from the approved item. **Recommended: leave it out
   unless you say yes**: the done fix and `SPEC.md:822` chose no peek, and 📋 Copy link already gets the code. On a
   yes, A14 builds it (a held Peek that lights ⚠ Viewers see this).
6. **Q's label: "👁 Show next" or "👁 Uncover next"?** **Recommended: "👁 Show next"**, so one verb (Show) is used
   throughout.
7. **Esc inside the check:** a second Esc becomes "… anyway". **Recommended: only in a check Esc itself opened**;
   anywhere else Esc stays Not yet, as `hostkeys` and WHAT_MOVED promise.
8. **▶ Spend from a player's menu** now asks first, as the chip does (one more click). **Recommended: ask first
   everywhere**, which is one-window safe.
9. **"Give them Cy's seat" for a seat with no phone yet**, as well as a 📵 lost one? **Recommended: yes**: the same
   mechanism, and it saves a duplicate "Cy 2".
10. **The phone's lock line.** E proposes "names are locked", which reads oddly beside 🔒 Lock seats. **Recommended:
    "The host has locked the player list".**
11. **The 🪟 button beside 🤫 Cards.** **Recommended: "🪟 Card window: Ann"**, so it doesn't read as a second cards
    button.
12. **The roll-off's stage title on a board** says "Who goes first?" while the panel says "picks first". **Recommended:
    "Who picks first?" / "Ann picks first!"** (B9): stream words, so only on your yes.
13. **An action that shows or hides one chosen slide item** (C12, a game-wide picker in the editor). Concept merge 3,
    as you chose it, says "Reveal/Hide can target any slide item, RPG object or board space"; C11 alone covers spaces,
    objects and "the next hidden thing on stage", not one chosen slide item. **Recommended: build it (C12)**, as
    approved; say no if "the next hidden thing on stage" is enough.
14. **A board-game race finish:** when the board has one end space and a player stands on it, ▶ counts as done and
    the status line says "🏁 Ann reached <space>". **Recommended: later**, after the merges.
15. **Words this spec made up, which no report gave you.** The party's sign **🚩** (K22); the two who-joins sentences
    (A3: "New players can ask to join from their phone", "🔒 Lock seats (tonight)"); the Who's up words ("★ First seat
    picks (Ann)", "🏁 Roll-off: who goes first", "Whoever's up (★ picker, 🎲 turn)", "Whose turn: press 1–N", "🎲 It's
    Ann's turn."); the tiebreaker winner's phone line "🏆 You won the tiebreaker!"; and "📱 waiting: Dee, Eve" in the
    room's needs-attention line. **Recommended: build them as written** and change any you dislike on sight; each is
    one label with its RENAMED entry.
16. **🤫 cards on a pop-up question and on the tiebreaker** (D13). Concept merge 4, as you chose it, puts hint cards in
    every Question and asks that "card recipients depend on where the question sits"; the Question area had left them
    "later, if at all". **Recommended: build them (D13)**: a pop-up's cards go to whoever set it off or to everyone, the
    tiebreaker's to the tied only, and they leave the phones when the question is put away.
17. **Where the Players area departs from the concept report's "keeps"** (Part 4.19). The one that changes an approved
    keep: the report says "On a narrow host screen, each row stays on one line, as the phone list does now"; a 👥 row
    holds far more than a 📱 row did, so A §5.1 promises instead that the phone group never splits, nothing scrolls
    sideways and every button stays 32 px or more, at 390 and 412 px. The others are wording or placement (Part 4.19).
    **Recommended: accept 4.19 as written.**
