// The keys window's lists (the editor's in editor/editorkeys.ts, the game screen's in play/hostkeys.ts): groups of
// [keys, what they do], and the filter both parts share.

/** One group of keys: where they work, then each [keys, what they do]. */
export type KeyGroup = { title: string; keys: [string, string][] };

/**
 * Buttons renamed lately, as [the name now, the name before]: for a release or two the filter finds a row by the old
 * name too, so a host who knows a button by its old name still finds it. Each rename adds its line here.
 */
export const RENAMED: [string, string][] = [
  ['↩ Put back (keep tile)', '↩ Cancel (keep tile)'],
  ['🎡 Spin!', 'Spin!'],
  ['🎲 Roll!', 'Roll!'],
  ['↻ Spin again', 'Spin again'],
  ['↻ Roll again', 'Roll again'],
  ['📊 Scoreboard', '📊 Scores'],
  ['📊 Standings', '📊 Scoreboard'],
  ['▭ Scores window', '▭'],
  ['📤 Hand out the cards', '📤 Distribute'],
  ['Someone else picked it ▾', 'change ▾'],
  ['Another partner ▾', 'change partner ▾'],
  ['◀ Previous round', '◀ Prev round'],
  ['↺ Reset slices', '↺ Undo edits'],
  ['✎ Edit deal', '✎ Change it'],
  ['Who was it for?', 'This was for'],
  ['👁 Reveal answer', 'Reveal answer ▶'],
  ['💾 Keep, replacing “…”…', 'Overwrite “…”'],
  ['💾 Keep, replacing “…”…', '💾 Replace “…”…'],
  ['🎭 Show who was who', '🎭 Who was who'],
  ['↩ Take the cards back', '✖ Take back (🎭 Deal…)'],
  ['↩ Take back', '✖ Take back'],
  ['✕ Close the card window', '✖ Close the card window'],
  ['🗑 End this deal', '✖ Put it away'],
  ['✕ Close (± Points…)', 'Done (± Adjust score)'],
  ['✕ Close (± Points…)', '✕ Close (± Adjust score)'],
  ['Finish now…', 'Finish game ▶ (finish early)'],
  ['⛔ Kick all', '✕ All'],
  ['❔ Help', '⌨'],
  ['🔊 Test the sound…', '🔊 Sound for Discord / OBS…'],
  ['⏹ Close the room…', '✕ Close the room'],
  ['🚫 No Pass (everyone must play)', 'Everyone must play (no Pass)'],
  ['⏱️ Start the countdown', '⏱️ Start the clock'],
  ['⏸️ Pause the countdown', '⏸ Pause the clock'],
  ['👥 Their sheet', '🗂 Open their card'],
  ['👥 Their sheet', '👥 Their stats & items'],
  ['👥 Their sheet', '👥 Their tokens & stats'],
  ['🏁 Roll-off', '🏁 Who goes first'],
  ['Who picks next', 'Player who gets points picks next'],
  ['Who picks next', 'Scorer picks next'],
  // (Tokens: counters and items became one thing; a shop charges any token, with no "Spent in shops" tick.)
  ['Charges', 'Spent in shops'],
  ['Charges', 'Currency'],
  ['💠 Give or take tokens', '🔢 Change a counter'],
  ['💠 Give or take tokens', '🎒 Give / take an item'],
  ['💠 Give or take tokens', '📊 Change a stat'],
  ['💠 Tokens & stats', '📊 Stats & items'],
  ['🔒 Host only', 'Secret'],
  // (The bar: what viewers see.)
  ['⬛ Be right back', '⬛ Cover'],
  ['▶ Back on', '▶ Uncover'],
  ['⬛ Be right back card (K)', 'Cover card (K)'],
  ['⛶ Stage only', '🙈 Hide'],
  // (One window: every panel-only unmask.)
  ['🫣 Peek', '👁 Show secrets'],
  // (Hidden until you show it: one verb for slide items, RPG objects and board spaces.)
  ['👁 Show to viewers', '👁 Reveal to viewers'],
  ['👁 Show to viewers', '👁 Reveal space'],
  ['👁 Show to viewers', '👁 Reveal this space'],
  ['👁 Show to viewers', '👁 Uncover it'],
  ['🙈 Hide from viewers', '🙈 Cover it again'],
  ['🙈 Hide it under a numbered card', '🙈 Cover it with a numbered card'],
  ['🙈 Hidden here', '🙈 Covered'],
  ['✨ Show all', '✨ Uncover all'],
  ['👁 Show next', '👁 Uncover the next'],
  ['🙈 Hide them all again', '🙈 Cover them all again'],
  // (📜 Log: a score's on / off is not an Undo step.)
  ['✕ Don’t count', '↶ Undo just this score'],
  ['↩ Count again', '↷ Restore'],
  // (Every reopen but the quick ↶ Reopen <tile> puts the tile back on the board to play fresh.)
  ['↩ Put back on the board', '↶ Reopen this tile'],
  ['↩ Put back on the board', '↶ Reopen tile'],
  ['↩ Put back on the board… ▾', '↶ Reopen a tile… ▾'],
  // (The green and red buttons say their job.)
  ['✔ Right / ＋ Give', '＋ Award'],
  ['✘ Wrong / − Take', '− Deduct'],
  // (Leaving a round has one name, where it goes.)
  ['Next: <round> ▶', 'Next round ▶'],
  ['🏆 Results ▶', 'End game ▶'],
  ['🏆 Results ▶', 'Finish game ▶'],
  // (The folded Amount row has one name; its tooltip says what for.)
  ['± Points…', '± Adjust score'],
  ['± Points…', '± Other points…'],
  ['± Points…', '± Also give points…'],
  // (The windows are named as their buttons.)
  ['❔ Help', '⌨ Keyboard shortcuts'],
  ['🔊 Sound', '🔊 Test the sound'],
  ['⚖ Rules', '⚖ Game rules'],
  // (A tile's tick that became one of its Types.)
  ['📽️ Just slides', 'No answer (just its slides)'],
  // (⇄ means only Swap.)
  ['Convert', '⇄ Convert'],
  ['Everyone else', '⇄ Everyone else'],
  ['↔ Both ways', '⇄ Both ways'],
  ['★ Make it the main look', '⇄ Make it the main look'],
  ['📍 Move <name> here', '⇄ Move <name> here'],
  // (The 📜 Log's: a score's ⋯ says what it does.)
  ['Give to Bob', '⇄ Give to'],
  ['Change to ✔ / ✘', '⇄ Switch to ✔ / ✘'],
  // (The Final’s reveals and a ✍ clue’s answers say whose.)
  ['Show their answer ▶', 'Show answer ▶'],
  ['Show their wager ▶', 'Show wager ▶'],
  ['📺 Show their answers', '📺 Show answers'],
  // (🤝 is only for partner clues.)
  ['🏆 Declare co-winners', '🤝 Declare co-winners'],
  // (What lasts past tonight: 💾 Keep.)
  ['💾 Keep for next time', '💾 Keep in game'],
  ['💾 Keep for next time', '💾 Keep (an object’s card)'],
  ['💾 Keep as a new wheel…', '💾 Save as new wheel…'],
  // (A board game’s move back says it moves.)
  ['⤺ Move back', '◀ Back'],
  // (🔔 is for buzzing in.)
  ['🎤 Ann is answering', '🔔 Ann is answering'],
  // (A Daily Double’s player is who picked it, as on PARTNER UP!.)
  // (Its new name as the keys list's rows say it, so the old one finds them: “found it” finds “★ … picked it”.)
  ['★ … picked it', '⭐ Ann found it'],
  ['Who picked it', 'Who found it?'],
  // (Who can join: what each switch does, and for how long.)
  ['New players can ask to join from their phone (you ✔ Add them)', 'Let new players join from their phone (you add them)'],
  ['🔒 Lock seats (tonight)', '🔒 Lock seats: no new phones'],
  // (A shop on the stage: 🚪 only means Exit.)
  ['✕ Close shop', '🚪 Leave shop'],
  // (PARTNER UP!: one wording in every menu and the check (the old names are examples; the new ones as the rows say them).)
  ['🤝 Make … the partner', 'Make Bob the partner'],
  ['🤝 … plays it alone (Solo)', 'Ann plays it alone (Solo)'],
  // (Every roll-off is 🏁 and says what it decides; the host's pass verb is ★ Next seat picks.)
  ['★ Next seat picks', '⏭ Pass to'],
  ['★ First seat picks', '⏭ Start with'],
  ['🏁 Roll-off: who picks', '🏁 Roll for it'],
  ['🏁 Roll-off: who answers', '🎲 Roll for it'],
  ['🏁 Roll-off for the win', '🎲 Tiebreaker roll-off'],
  // (Who's up: a button's "the picker" is a board game's turn too.)
  ['Whoever’s up (★ picker, 🎲 turn)', 'The picker (★)'],
  ['📋 Ready-made wheel ▾', '📋 Spin a ready-made wheel…'],
  // (Moving a player: 📍 Send … to… from a player or party, 📍 Move … here from a place; the party's sign is 🚩.)
  ['📍 Send <name> to…', '🗺️ Send to…'],
  ['📍 Send <party> to…', '🗺️ Move this party…'],
  ['📍 Move <name> here', '📍 Put <name> here'],
  ['📍 Move <party> here', '▶ Move <party> here'],
  ['🚩 Regroup', '🤝 Regroup'],
  ['⏭ <name> passes', '⏭ Skip <name>'],
  // (One token menu: a chip's Set… is ✎ Set…, as everywhere else.)
  ['✎ Set…', 'Set…'],
  // (A join ask in the room: a new player, or a seat already in the game. The ▶ Play bar's short line keeps ✔ Add.)
  ['✔ Add as a new player', '✔ Add'],
  // (One name for the card viewers see before the game; it's in 📺 On stream now.)
  ['📺 Show the Starting soon card', '📺 Show the join screen'],
  // (One tools-row button for the cards: Out now, then Send a card.)
  ['🤫 Cards', '🤫 Send a card…'],
  ['🤫 Cards › Out now', '🤫 N cards out'],
  ['🪟 Card window: Ann', '🪟 Cards: Ann'],
  // (A countdown button says what it does, as a wheel slice's.)
  ['⏱️ Start 30 s', 'Countdown 30 s'],
  // (A wheel slice's or die face's countdown and score effect are in its one list.)
  ['When it lands', 'Buttons when it lands'],
  ['Host confirms as a card', 'Affects score'],
  ['⏱️ Start a countdown', '⏱️ Countdown'],
  // (A question pop-up's box head: "❓ Riddle cat: question".)
  ['❓ … question', '🖼️ Question'],
  // (An "❓ Ask a question" button's dialog: every part of its Question.)
  ['✎ Question…', 'Edit slides…'],
  // (Its slide tools are a tile's.)
  ['＋ Add slide', '＋ Slide'],
  // (⚖ Rules' auto-start tick covers every question: a clue, the tiebreaker, a question pop-up.)
  ['Start the countdown when a question shows', 'Start the countdown automatically when a clue opens'],
];

/** "Ctrl+" reads "⌘" on a Mac. */
export const macKeys = (k: string, mac: boolean): string => (mac ? k.replaceAll('Ctrl+', '⌘') : k);

/** A row the filter kept: its keys (as this computer writes them), its words, and the old name it was found by. */
export type KeyRow = { keys: string; words: string; was?: string };

/** A name's words, without the sign in front ("📤 Distribute" → "distribute"). */
const plain = (name: string): string =>
  name
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .trim()
    .toLowerCase();

/**
 * The groups with the rows that hold every word typed in `filter` (in their keys or words; a group whose name holds them
 * all shows whole), the groups with none left out. A row whose words name a renamed button is found by its old name
 * too, and says so (`was`).
 */
export function filterKeys(
  groups: readonly KeyGroup[],
  filter: string,
  mac = false,
  renamed: readonly [string, string][] = RENAMED,
): { title: string; rows: KeyRow[] }[] {
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (t: string) => words.every((w) => t.includes(w));
  const out: { title: string; rows: KeyRow[] }[] = [];
  for (const g of groups) {
    const all = !words.length || has(g.title.toLowerCase());
    const rows: KeyRow[] = [];
    for (const [k, d] of g.keys) {
      const row: KeyRow = { keys: macKeys(k, mac), words: d };
      const text = `${row.keys} ${k} ${d}`.toLowerCase();
      if (all || has(text)) {
        rows.push(row);
        continue;
      }
      // Found by an old name: the renames whose new name this row says, and the names those had before them (📊 Scores
      // was 📊 Scoreboard, which is 📊 Standings now).
      const olds = oldNames(renamed, text);
      if (!olds.length || !has(`${text} ${olds.join(' ').toLowerCase()}`)) continue;
      // (Said by the old names a typed word was found in.)
      const by = olds.filter((was) => words.some((w) => !text.includes(w) && was.toLowerCase().includes(w)));
      rows.push({ ...row, was: by.join(', ') });
    }
    if (rows.length) out.push({ title: g.title, rows });
  }
  return out;
}

/**
 * The old names of what a row's `text` says now: each rename whose new name it says, then, along a chain of renames,
 * each name that one had before (["📊 Standings", "📊 Scoreboard"] then ["📊 Scoreboard", "📊 Scores"]).
 */
function oldNames(renamed: readonly [string, string][], text: string): string[] {
  const out: string[] = [];
  let found = renamed.filter(([now]) => plain(now) && text.includes(plain(now))).map(([, was]) => was);
  while (found.length) {
    const fresh = found.filter((w) => !out.includes(w));
    out.push(...fresh);
    found = renamed.filter(([now]) => fresh.includes(now)).map(([, was]) => was);
  }
  return out;
}

/** How many rows a filtered list has. */
export const rowCount = (groups: readonly { rows: readonly unknown[] }[]): number => groups.reduce((n, g) => n + g.rows.length, 0);
