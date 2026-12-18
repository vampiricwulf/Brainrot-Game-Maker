import { describe, expect, it } from 'vitest';
import { filterKeys, macKeys, RENAMED, rowCount, type KeyGroup } from './keylist';
import { BLUE, hostKeys, silencedRows } from '../play/hostkeys';

const groups: KeyGroup[] = [
  {
    title: 'Everywhere',
    keys: [
      ['Ctrl+Z', 'Undo'],
      ['Ctrl+F', 'Find anything in the game'],
    ],
  },
  {
    title: 'Jeopardy board',
    keys: [
      ['R', 'Reveal the answer'],
      ['Enter on a partner clue', 'Show the question, then 📤 Distribute the cards'],
    ],
  },
];

describe('the keys list on a partner clue whose guessers buzz in', () => {
  it('says as docs/keyboard-shortcuts.md does: U opens their buzzers, Enter / Shift+Enter judge the one answering', () => {
    const rows = hostKeys(false).flatMap((g) => g.keys);
    const u = rows.find(([k]) => k === 'U')![1];
    expect(u).toContain('on a partner clue only when its guessers buzz in, and for its steal');
    expect(u).not.toContain('nor on a partner clue');
    expect(rows.find(([k]) => k === 'Enter / Shift+Enter on a partner clue whose guessers buzz in')?.[1]).toBe(
      'With one answering: they got it / they guessed wrong',
    );
  });
});

describe('the keys filter', () => {
  it('keeps every row with nothing typed', () => {
    expect(rowCount(filterKeys(groups, ''))).toBe(4);
    expect(rowCount(filterKeys(groups, '   '))).toBe(4);
  });

  it('keeps the rows with every word typed, in their keys or words, any case', () => {
    const shown = filterKeys(groups, 'ctrl+f');
    expect(shown.map((g) => g.title)).toEqual(['Everywhere']);
    expect(shown[0].rows.map((r) => r.keys)).toEqual(['Ctrl+F']);
    expect(rowCount(filterKeys(groups, 'the answer'))).toBe(1);
    expect(rowCount(filterKeys(groups, 'answer undo'))).toBe(0);
  });

  it('shows a whole group whose name is typed', () => {
    const shown = filterKeys(groups, 'jeopardy');
    expect(shown).toHaveLength(1);
    expect(shown[0].rows).toHaveLength(2);
  });

  it('writes Ctrl as ⌘ on a Mac, and finds a row by either', () => {
    expect(macKeys('Ctrl+Shift+Z / Ctrl+Y', true)).toBe('⌘Shift+Z / ⌘Y');
    expect(macKeys('Ctrl+Z', false)).toBe('Ctrl+Z');
    expect(filterKeys(groups, '⌘z', true)[0].rows[0].keys).toBe('⌘Z');
    expect(rowCount(filterKeys(groups, 'ctrl+z', true))).toBe(1);
  });

  it('finds a renamed button by its old name, and says so', () => {
    const renamed: [string, string][] = [['📤 Distribute', 'Hand out']];
    const shown = filterKeys(groups, 'hand out', false, renamed);
    expect(shown.map((g) => g.title)).toEqual(['Jeopardy board']);
    expect(shown[0].rows).toEqual([{ keys: 'Enter on a partner clue', words: 'Show the question, then 📤 Distribute the cards', was: 'Hand out' }]);
    // (Found by the name it has now: nothing to say.)
    expect(filterKeys(groups, 'distribute', false, renamed)[0].rows[0].was).toBeUndefined();
    // (An old name alone doesn't find rows that never had it.)
    expect(rowCount(filterKeys(groups, 'hand out', false, []))).toBe(0);
  });

  it('knows the game screen’s renamed buttons by their old names, each once, the new name different', () => {
    const olds = RENAMED.map(([, was]) => was);
    expect(olds.filter((w, i) => olds.indexOf(w) !== i)).toEqual([]);
    expect(RENAMED.filter(([now, was]) => !now.trim() || !was.trim() || now === was)).toEqual([]);
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '↩ Cancel (keep tile)': '↩ Put back (keep tile)',
      '📊 Scores': '📊 Scoreboard',
      '📊 Scoreboard': '📊 Standings',
      '📤 Distribute': '📤 Hand out the cards',
      '◀ Prev round': '◀ Previous round',
    });
    // The game's keys: S is found by "scores" and by "scoreboard", its names before 📊 Standings (one rename after
    // another), and says which.
    const sBy = (filter: string) =>
      filterKeys(hostKeys(false), filter)
        .flatMap((g) => g.rows)
        .find((r) => r.keys === 'S');
    expect(sBy('scores')).toMatchObject({ words: '📊 Standings on screen, or off it again', was: '📊 Scores' });
    expect(sBy('scoreboard')).toMatchObject({ words: '📊 Standings on screen, or off it again', was: '📊 Scoreboard' });
    expect(sBy('standings')?.was).toBeUndefined();
    // The countdown was "the clock" in places: "clock" finds T, saying it was ⏸ Pause the clock.
    const t = filterKeys(hostKeys(false), 'clock')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'T');
    expect(t?.was).toContain('⏸ Pause the clock');
  });

  it('names renamed buttons by their new names in every row (the game screen’s, with and without a mouse)', () => {
    const rows = [false, true].flatMap((p) => hostKeys(p).flatMap((g) => g.keys.flat()));
    const old = [
      'End game ▶',
      'Finish game ▶',
      'Next round ▶',
      '⬛ Cover',
      '🙈 Hide',
      '± Adjust score',
      '± Other points',
      '± Also give points',
      'tokens & stats',
      'Show answer ▶',
      'Show wager ▶',
      '📺 Show answers',
      'Leave shop',
    ];
    // (🙈 Hide alone was the one for the controls: V's 🙈 Hide value is another button.)
    expect(rows.map((r) => r.replace('🙈 Hide value', '')).filter((r) => old.some((o) => r.includes(o)))).toEqual([]);
  });

  it('knows leaving a round’s old names', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      'Next round ▶': 'Next: <round> ▶',
      'End game ▶': '🏆 Results ▶',
      'Finish game ▶': '🏆 Results ▶',
    });
    // "end game" finds the blue button's row, saying it was End game ▶.
    const n = filterKeys(hostKeys(false), 'end game')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'N' && r.words.includes('🏆 Results ▶'));
    expect(n?.was).toContain('End game ▶');
  });

  it('knows the old words for showing and hiding things from viewers', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '👁 Reveal to viewers': '👁 Show to viewers',
      '👁 Reveal space': '👁 Show to viewers',
      '👁 Uncover it': '👁 Show to viewers',
      '🙈 Cover it again': '🙈 Hide from viewers',
      '🙈 Covered': '🙈 Hidden here',
      '✨ Uncover all': '✨ Show all',
    });
  });

  it('knows the tokens & stats’, the rules’ and the Roll-off’s old names', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '🗂 Open their card': '👥 Their sheet',
      '👥 Their stats & items': '👥 Their sheet',
      '👥 Their tokens & stats': '👥 Their sheet',
      '🏁 Who goes first': '🏁 Roll-off',
      'Player who gets points picks next': 'Who picks next',
      'Scorer picks next': 'Who picks next',
      Currency: 'Charges',
      'Spent in shops': 'Charges',
      '📊 Change a stat': '💠 Give or take tokens',
      '🔢 Change a counter': '💠 Give or take tokens',
      '🎒 Give / take an item': '💠 Give or take tokens',
      '📊 Stats & items': '💠 Tokens & stats',
      Secret: '🔒 Host only',
    });
    const game = hostKeys(false);
    const by = (words: string, k: string) =>
      filterKeys(game, words)
        .flatMap((g) => g.rows)
        .find((r) => r.keys === k);
    // "open their card" finds I, saying it was 🗂 Open their card; "who goes first" finds O, already in its words.
    expect(by('open their card', 'I')?.was).toBe('🗂 Open their card');
    expect(by('who goes first', 'O')?.words).toContain('🏁 Roll-off');
    // The picker's old rule finds ★ Next seat picks (Shift+P), which names the round's Who picks next.
    expect(by('scorer picks next', 'Shift+P')?.was).toBe('Scorer picks next');
  });

  it('knows the pass’s and the roll-offs’ old names, and the rows say the new ones', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '⏭ Pass to': '★ Next seat picks',
      '⏭ Start with': '★ First seat picks',
      '🏁 Roll for it': '🏁 Roll-off: who picks',
      '🎲 Roll for it': '🏁 Roll-off: who answers',
      '🎲 Tiebreaker roll-off': '🏁 Roll-off for the win',
      'The picker (★)': 'Whoever’s up (★ picker, 🎲 turn)',
    });
    const rows = [false, true].flatMap((p) => hostKeys(p).flatMap((g) => g.keys.flat()));
    expect(rows.filter((r) => ['⏭ Pass to', '⏭ Start with', 'Roll for it', '🎲 Tiebreaker roll-off', 'Buzzer tie'].some((o) => r.includes(o)))).toEqual([]);
    // "pass to" finds Shift+P, saying it was ⏭ Pass to.
    const shiftP = filterKeys(hostKeys(false), 'pass to')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'Shift+P');
    expect(shiftP?.was).toContain('⏭ Pass to');
  });

  it('finds the rows by a Daily Double’s and PARTNER UP!’s old words', () => {
    const rows = (words: string) => filterKeys(hostKeys(false), words).flatMap((g) => g.rows);
    // “found it” (⭐ Ann found it, Who found it?) finds the player menu’s and the wager’s rows, saying the old names.
    const found = rows('found it');
    expect(found.find((r) => r.keys === 'Right-click a player')?.was).toContain('⭐ Ann found it');
    expect(found.find((r) => r.keys === 'Enter in the Daily Double wager')?.was).toContain('Who found it?');
    // The partner's old words, a name in them, find PARTNER UP!’s 1 – 9.
    expect(rows('make bob the partner').find((r) => r.keys === '1 – 9 on PARTNER UP!')?.was).toContain('Make Bob the partner');
    expect(rows('ann plays it alone').find((r) => r.keys === '1 – 9 on PARTNER UP!')?.was).toContain('Ann plays it alone (Solo)');
  });

  it('knows the bar’s ⬛ Cover and 🙈 Hide, and 👁 Show secrets, by their old names', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '⬛ Cover': '⬛ Be right back',
      '▶ Uncover': '▶ Back on',
      'Cover card (K)': '⬛ Be right back card (K)',
    });
    // (＋ Award / − Deduct say their job now: “award” finds Enter, saying it was ＋ Award.)
    const enter = filterKeys(hostKeys(false), 'award')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'Enter / Shift+Enter');
    expect(enter).toMatchObject({ was: '＋ Award' });
    const k = filterKeys(hostKeys(false), 'cover')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'K or B');
    expect(k?.words).toContain('⬛ Be right back');
    // The pre-game field's old name finds it too.
    const field = filterKeys(hostKeys(false), 'cover card (k)')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'K or B');
    expect(field?.was).toContain('Cover card (K)');
    // "hide" finds H, saying it was 🙈 Hide.
    const h = filterKeys(hostKeys(false), 'hide')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'H');
    expect(h).toMatchObject({ words: '⛶ Stage only: your controls go away (again: they come back)', was: '🙈 Hide' });
    // "show secrets" finds I, whose words name 🫣 Peek.
    const i = filterKeys(hostKeys(false), 'show secrets')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'I');
    expect(i?.was).toBe('👁 Show secrets');
  });
});

describe('the game’s keys: the blue button and the check', () => {
  const game = hostKeys(false);
  /** The rows the filter finds for `words`, as "keys: words". */
  const found = (words: string) => filterKeys(game, words).flatMap((g) => g.rows.map((r) => `${r.keys}: ${r.words}`));
  /** The row the filter finds for the keys `k` typed in it. */
  const row = (k: string) => found(k).find((r) => r.startsWith(`${k}:`));

  it('come right after Everywhere, N first: Next or Reveal, asking first, N again anyway except into an answer', () => {
    expect(game.map((g) => g.title).indexOf(BLUE)).toBe(game.map((g) => g.title).indexOf('Everywhere') + 1);
    const blue = game.find((g) => g.title === BLUE)!.keys;
    expect(blue[0][0]).toBe('N');
    expect(blue[0][1]).toMatch(/Next or Reveal.*asks first.*N again goes on anyway, except into an answer \(R does that\)/);
    // (It never does a box's job.)
    expect(blue[0][1]).toContain('never spins, rolls, sends cards, opens the buzzers, gives points or judges');
  });

  it('say Shift+click, Enter where it means Next, O in a buzzer tie, and the check’s keys', () => {
    expect(row('Shift+click on the blue button')).toMatch(/Its step at once, without asking/);
    expect(found('enter wager box').some((r) => r.startsWith('Enter: Next only on a round’s title card'))).toBe(true);
    expect(row('O in a buzzer tie')).toMatch(/🏁 Roll-off: who answers/);
    for (const k of ['Enter in the check', 'Shift+Enter in the check', 'N in the check', 'R in the check', 'Esc in the check', 'A double press'])
      expect(row(k), k).toBeTruthy();
    // (Esc's bounce, and Enter never "anyway".)
    expect(row('Esc in the check')).toContain('a second Esc right after does nothing');
    expect(row('Enter in the check')).toContain('never “… anyway”');
  });

  it('say a player’s whole menu, the ★ chip’s ⏭, and the plates’, shop’s and answers’ rows, with no secret in them', () => {
    const menu = row('Right-click a player')!;
    for (const w of ['📺 Show their sheet (Shift+I)', '− 1, ＋ 1 and ✎ Set…', '▶ Use', '🛒 Shop for them', '👥 Their sheet (I)', '★ Next seat picks'])
      expect(menu, w).toContain(w);
    // (A token's name opens its token menu, where its ▶ Spend is.)
    expect(menu).toContain('opens its token menu');
    // (Its verbs first, the red ones last, as the menu has them.)
    expect(menu.indexOf('This moment’s verbs')).toBeLessThan(menu.indexOf('Select'));
    expect(menu.indexOf('👥 Their sheet')).toBeLessThan(menu.indexOf('⛔ Kick from phone'));
    expect(row('Shift+P')).toMatch(/^Shift\+P: ★ Next seat picks.*★ chip/);
    expect(row('O')).toMatch(/^O: 🏁 Roll-off/);
    expect(row('Drag a token from a score plate')).toContain('Ctrl+Z gives it back');
    expect(row('Right-click a game token’s plate or card')).toContain('− 1, ＋ 1, ✎ Set…');
    // (A player's token there: its own token menu, before the player's.)
    expect(row('Right-click a token on a player’s plate or card')).toContain('its token menu (not the player’s)');
    expect(row('Right-click a game token’s plate or card')).toContain('Hide from the plates');
    // (In an RPG or board game round its card on the stats strip has the same menu.)
    expect(row('Right-click a game token’s plate or card')).toContain('its card of its own in an RPG or board game round');
    // (The 🏦 chip lists every game token, its plate on the stage or not.)
    expect(row('🏦 on the tools row')).toContain('plated or not');
    expect(row('🏦 on the tools row')).not.toContain('without a plate');
    expect(row('🛒 Shop… on the tools row')).toContain('🛒 Shop for them');
    expect(row('📺 Show their answers on a ✍ clue')).toContain('📺 With names');
    expect(row('1–9, then Enter, on a partner clue each for themselves')).toBeTruthy();
  });

  it('name the tile menu’s items as the menu does (▶ Open, not "Open it")', () => {
    expect(row('Right-click a tile')).toBe(
      'Right-click a tile: ▶ Open, ✓ Mark as played (skip it) without opening it, or ↩ Put back on the board once it’s used; then the stage’s menu (↶ Undo, ⬛ Be right back)',
    );
  });

  it('name the windows Enter closes by the buttons that open them', () => {
    // (The window is titled 🔊 Sound, as its button; nothing on screen says "Sound help".)
    expect(row('?')).toContain('Enter closes 🔊 Sound and ⚖ Rules too');
    expect(row('?')).not.toContain('Sound help');
  });

  it('what the check doesn’t ask about this game: each kind once, in its tick’s words, with Ask again', () => {
    expect(silencedRows(undefined)).toEqual([]);
    expect(silencedRows(['tool', 'buzzers', 'tool'])).toEqual([
      { kind: 'tool', words: 'a tile’s wheel or dice', again: 'Ask again: a tile’s wheel or dice' },
      { kind: 'buzzers', words: 'opening the buzzers', again: 'Ask again: opening the buzzers' },
    ]);
    // (A show kept with a board game's landings or rolling ticked: they mean nothing since its blue button walks the turn,
    // HOST-UX-SPEC 3.2, and aren't listed.)
    expect(silencedRows(['roll', 'landing', 'answers'])).toEqual([
      { kind: 'answers', words: 'typed answers still coming', again: 'Ask again: typed answers still coming' },
    ]);
    // (The keys window says the tick lists them there.)
    expect(row('Don’t ask about … again this game')).toMatch(
      /The check’s tick, for opening the buzzers, a tile’s wheel or dice, typed answers still coming.*with Ask again$/,
    );
  });
  it('knows a join ask’s ✔ Add as a new player and 📺 Show the Starting soon card by their old names', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))['✔ Add']).toBe('✔ Add as a new player');
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))['📺 Show the join screen']).toBe('📺 Show the Starting soon card');
  });
  it('finds the row about 📽️ Just slides tiles by the tick they had', () => {
    const u = filterKeys(hostKeys(false), '(just its slides)')
      .flatMap((g) => g.rows)
      .find((r) => r.keys === 'U');
    expect(u).toMatchObject({ was: 'No answer (just its slides)' });
    expect(u?.words).toContain('📽️ Just slides');
  });
  it('knows 🤫 Cards, its Out now and 🪟 Card window: Ann by their old names', () => {
    expect(Object.fromEntries(RENAMED.map(([now, was]) => [was, now]))).toMatchObject({
      '🤫 Send a card…': '🤫 Cards',
      '🤫 N cards out': '🤫 Cards › Out now',
      '🪟 Cards: Ann': '🪟 Card window: Ann',
    });
  });
});
