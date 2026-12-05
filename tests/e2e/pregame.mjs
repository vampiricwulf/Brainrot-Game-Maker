// The ▶ Play screen before the game (players, ⚖ Game rules and the rounds that set their own, 📺 On stream's options at the rules' size, and its line
// under Reduce motion on stream while the computer asks for less motion, the sticky Start bar, Ctrl+Z / Ctrl+Y there,
// History's Go there), the rules mid-game, a rematch keeping the players' pictures, and phone buzzers in a copy without
// a buzzer server (an old game with Buzzer mode on, an exported player-only file).
import { pathToFileURL } from 'node:url';
import {
  appFile,
  failureShots,
  answerAsk,
  exportHtml,
  noDailyDoubles,
  noSelection,
  openOnStream,
  openRules,
  openStartScores,
  selectedWords,
  leaveAnswer,
  showChecklist,
  assert,
  launchChromium,
  boardIn,
  boardTilesIn,
  confirmStrip,
  hostPanelIn,
  playerRowsIn,
  roundNavIn,
  roundTabsIn,
  stageBoxIn,
  statusBarIn,
  toastsIn,
  until,
  resultsPath,
  keepAndLeave,
  setRoundRule,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
// 4×4 white PNG.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR42mP8z8AARLgBAAC0BAP/HpJ+EwAAAABJRU5ErkJggg==';
/** Drop a picture on an element, the way a file from the desktop arrives. */
async function dropPicture(locator, name) {
  const dt = await page.evaluateHandle(
    ([n, b64]) => {
      const d = new DataTransfer();
      d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n, { type: 'image/png' }));
      return d;
    },
    [name, PNG],
  );
  for (const type of ['dragenter', 'dragover', 'drop']) await locator.dispatchEvent(type, { dataTransfer: dt });
}
const names = () => page.locator('.pregame .player input.name').evaluateAll((els) => els.map((e) => e.value));
const historyLabels = () => page.locator('.hist .hr:not(.origin) .lb').allInnerTexts();
const play = page.getByRole('button', { name: '▶ Play', exact: true });
const back = page.getByRole('button', { name: '◀ Back to editor' });
const start = page.getByRole('button', { name: 'Start game ▶' });

// The screen's wake lock, counted: how many are held now (a fake one, so it's the same however the browser runs).
await page.addInitScript(() => {
  const w = { held: 0 };
  /** @type {any} */ (window).__wake = w;
  Object.defineProperty(navigator, 'wakeLock', {
    value: {
      request: async () => {
        w.held++;
        const s = { released: false, release: async () => void (s.released || ((s.released = true), w.held--)) };
        return s;
      },
    },
  });
});
const wakeHeld = () => page.evaluate(() => /** @type {any} */ (window).__wake.held);

try {
  await page.goto(pathToFileURL(file).href);
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Jeopardy board/ }).click();
  await noDailyDoubles(page);
  // (The board sets its own 🏅 Placement points: ⚖ Rules before the game names it under that rule.)
  await setRoundRule(page, '[data-round-placement]', '3, 2, 1');

  // ---------- 👥 Players & rules ▶, first in the editor's Game list, opens ▶ Play at the players ----------
  await page.getByRole('button', { name: '🔊 Sounds' }).click();
  const playersNav = page.locator('nav [data-nav="players"]');
  assert(
    (await playersNav.evaluate((b) => b.previousElementSibling?.textContent?.trim())) === 'Game' &&
      (await playersNav.innerText()).startsWith('👥 Players & rules ▶'),
    '👥 Players & rules ▶ comes first in the editor’s Game list',
  );
  assert((await playersNav.getAttribute('title')).includes('doesn’t start until you press Start game ▶'), 'its tooltip says nothing starts until Start game ▶');
  await playersNav.click();
  await start.waitFor();
  assert(await page.getByRole('heading', { name: '👥 Players' }).isVisible(), 'it opens the ▶ Play screen at 👥 Players');
  assert((await page.title()) === '▶ Playing · Brainrot Games Maker', `the ▶ Play screen's tab says ▶ Playing (${await page.title()})`);
  await until(async () => (await wakeHeld()) === 1, 'the play screen holds a wake lock');
  assert(true, 'the ▶ Play screen keeps the screen awake (one wake lock held)');
  await back.click();
  await page.getByRole('button', { name: '＋ Add round' }).waitFor();
  await until(async () => (await wakeHeld()) === 0, 'the editor lets the wake lock go');
  assert(true, 'back in the editor, the wake lock is let go');
  assert((await page.title()) === 'Brainrot Games Maker', `back in the editor, the tab says the editor's title again (${await page.title()})`);
  // 🔊 Sounds points there in one line (the sidebar's 👥 Players & rules ▶ is the way in, not a second button).
  const elsewhere = page.locator('.elsewhere');
  await elsewhere.waitFor();
  const note = await elsewhere.innerText();
  assert(
    note.includes('⚖ Game rules') &&
      note.includes('👥 Players & rules ▶') &&
      (await elsewhere.getByRole('button').count()) === 0 &&
      (await elsewhere.boundingBox()).height < 40,
    `🔊 Sounds says in one line where the players and rules are (${note})`,
  );
  assert((await page.getByRole('button', { name: /^Back to the built-in .* sound$/ }).count()) === 0, '(no ↺ until a sound has a file of its own)');

  // ---------- Enter adds the next player: each one named is one step, called by their name ----------
  // (A double-click on ▶ Play is one: its second click does nothing on this screen, nor turns a word blue.)
  await play.dblclick();
  await start.waitFor();
  assert(await noSelection(page), `a double-click on ▶ Play selects nothing on the screen it opens (${await selectedWords(page)})`);
  await page.getByRole('button', { name: '＋ Add player' }).click();
  await page.keyboard.type('Bo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Cy');
  await page.waitForTimeout(900);
  assert((await names()).join() === 'Bo,Cy', 'Enter in a name adds the next player, typing in their name');
  assert(
    (await page.getByRole('button', { name: 'Move Bo down' }).count()) === 1 && (await page.getByRole('button', { name: 'Move Cy up' }).count()) === 1,
    '▲/▼ say whose they are',
  );
  // ▲▼ with the keyboard: the keys stay on the moved row's arrow (the other one at an end), so Enter moves it again.
  await page.getByRole('button', { name: 'Move Bo down' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Move Bo up');
  assert((await names()).join() === 'Cy,Bo', '▼ moves Bo down, and the keys go to Bo’s ▲ (▼ is off at the end)');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Move Bo down');
  assert((await names()).join() === 'Bo,Cy', 'and Enter there moves Bo back up');
  // F2 in a row renames it: the keys go to its name, all of it selected to type over.
  await page.keyboard.press('F2');
  await page.waitForFunction(() => {
    const a = document.activeElement;
    return a?.getAttribute('aria-label') === 'Player 1 name' && a.selectionStart === 0 && a.selectionEnd === a.value.length;
  });
  assert(true, 'F2 in a player’s row (on its ▼) renames them: the keys go to their name, ready to type over');
  // Wide windows put the rules beside the players: a player's row still fits on one line there.
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1400, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    const nameBox = await page.getByLabel('Player 1 name').boundingBox();
    const del = await page.getByRole('button', { name: 'Delete Bo' }).boundingBox();
    assert(del.y < nameBox.y + nameBox.height, `at ${width}px a player's ▲ ▼ 🗑 stay on their row's line`);
    // A laptop's window too: the display choice beside the players, in view without scrolling.
    const players = await page.locator('[data-place="play:players"]').boundingBox();
    const display = await page.locator('section[aria-labelledby="pregame-display"]').boundingBox();
    assert(display.x > players.x + players.width && display.y + display.height <= height - 60, `at ${width}×${height} 🖥 Display is beside 👥 Players, in view`);
  }
  // A narrow window (a laptop at 225%, beside OBS): ▲ ▼ 🗑 may wrap under the row, but together, never split up.
  await page.setViewportSize({ width: 600, height: 720 });
  const mid = async (name) => {
    const b = await page.getByRole('button', { name }).boundingBox();
    return Math.round(b.y + b.height / 2);
  };
  const moves = [await mid('Move Bo up'), await mid('Move Bo down'), await mid('Delete Bo')];
  assert(
    moves.every((y) => y === moves[0]),
    `at 600px a player's ▲ ▼ 🗑 stay together on one line (${moves.join(' / ')})`,
  );
  await page.setViewportSize({ width: 1280, height: 720 });

  // ---------- The sticky Start bar, with ⚖ Game rules open, at 1280×720 ----------
  const rules = await openRules(page);
  assert((await rules.locator('summary h2').innerText()).includes('⚖ Rules'), 'the rules’ fold is a heading of its own: ⚖ Rules');
  // Under a rule a round sets its own way, which round, by name only.
  const ownLine = rules.locator('[data-round-own]');
  assert(
    (await ownLine.count()) === 1 &&
      (await ownLine.getAttribute('data-round-own')) === 'placement' &&
      / sets its own$/.test(await ownLine.innerText()) &&
      (await ownLine.boundingBox()).y > (await rules.getByText('🏅 Placement points').boundingBox()).y,
    `before the game, ⚖ Rules says under 🏅 Placement points which round sets its own (${await ownLine.innerText()})`,
  );
  // The countdown's auto-start tick covers every question, and says, under it, which two start their own.
  const autoClock = rules.locator('[data-auto-clock]');
  const autoNote = autoClock.locator('[data-auto-clock-note]');
  assert(
    (await autoClock.innerText()).startsWith('Start the countdown when a question shows') &&
      (await autoNote.innerText()) === 'The Final always starts its own countdown; a partner clue starts it on 📤 Send and start.' &&
      (await autoNote.boundingBox()).y > (await autoClock.locator('input').boundingBox()).y,
    `⚖ Rules: "Start the countdown when a question shows", the Final's and a partner clue's line under it (${await autoClock.innerText()})`,
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  const startBox = await start.boundingBox();
  const onTop = await start.evaluate((b) => {
    const r = b.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b;
  });
  assert(startBox.y + startBox.height <= 720 && onTop, 'Start game ▶ is in view at the foot of the window with the rules open');
  // The notes beside it (the checks' ℹ pointer, a room's line) wrap in their own room: Start stays at the right, on Back's line.
  const backBox = await back.boundingBox();
  assert(
    Math.abs(backBox.y + backBox.height / 2 - (startBox.y + startBox.height / 2)) < 4 && startBox.x + startBox.width > 1280 - 40,
    'Start game ▶ stays at the right end of the bar, level with ◀ Back',
  );
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
  // 📺 On stream folds (rare setup), its line saying what's set; open, its options read at the size of the rules'
  // beside them, not as fine print.
  const streamFold = page.locator('[data-stream-fold]');
  assert(
    (await streamFold.evaluate((d) => !d.open)) &&
      (await streamFold.locator('summary').innerText()).includes('📺 On stream · “Starting soon” card · 📺 Show it · Be right back card'),
    `📺 On stream starts folded, saying what's set (one window: its 📺 Show the Starting soon card too) (${await streamFold.locator('summary').innerText()})`,
  );
  await openOnStream(page);
  const textSize = (box) => box.evaluate((el) => getComputedStyle(el.closest('label')).fontSize);
  const sizes = await Promise.all(
    [rules.getByLabel('Allow negative scores'), page.getByLabel(/Show the category and value on clue screens/), page.getByLabel(/Reduce motion on stream/)].map(
      textSize,
    ),
  );
  assert(
    sizes.every((x) => x === sizes[0]),
    `📺 On stream's options are the size of the rules' (${sizes.join(' / ')})`,
  );
  // The computer asks for less motion: Reduce motion on stream stays off (the stream's motion is the host's choice),
  // but a line under it, and the fold's own line, say the stage still moves. Ticked, or the computer's setting gone,
  // they don't.
  const osHint = page.locator('[data-stream-fold] [data-os-motion]');
  const reduceBox = page.getByLabel(/Reduce motion on stream/);
  const foldLine = () => streamFold.locator('summary').innerText();
  assert((await osHint.count()) === 0 && !(await foldLine()).includes('full motion'), 'no motion hint while the computer asks for nothing');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await osHint.waitFor();
  assert(
    !(await reduceBox.isChecked()) &&
      !(await page.evaluate(() => document.documentElement.classList.contains('reduce-stream'))) &&
      (await osHint.innerText()) === 'Your computer asks for less motion, but the stage (what viewers see) still moves until you tick this.' &&
      (await foldLine()).endsWith('· full motion, though your computer asks for less'),
    `the computer asks for less motion: the box stays off, the stream unchanged, and a line under it and the fold's say the stage still moves (${await foldLine()})`,
  );
  await reduceBox.check();
  await osHint.waitFor({ state: 'detached' });
  assert((await foldLine()).endsWith('· reduce motion'), `ticked, the line goes and the fold says reduce motion (${await foldLine()})`);
  await reduceBox.uncheck();
  await osHint.waitFor();
  await page.emulateMedia({ reducedMotion: null });
  await osHint.waitFor({ state: 'detached' });
  assert(!(await foldLine()).includes('full motion'), 'and with the computer no longer asking, it goes too');

  // ---------- Rules: whole-second countdown ----------
  const countdown = rules.getByLabel(/Default clue countdown/);
  await countdown.fill('-5');
  await countdown.press('Tab');
  assert((await countdown.inputValue()) === '1', 'a countdown below 1 second becomes 1 (blank or 0: none)');
  await countdown.fill('');
  await countdown.press('Tab');

  // ---------- Ctrl+Z / Ctrl+Y before the game ----------
  const negative = rules.getByLabel('Allow negative scores');
  const wasOn = await negative.isChecked();
  await negative.click();
  await page.locator('.pregame h1').click();
  await page.keyboard.press('Control+z');
  assert((await negative.isChecked()) === wasOn, 'Ctrl+Z takes back a rule changed here');
  await page.keyboard.press('Control+y');
  assert((await negative.isChecked()) !== wasOn, 'Ctrl+Y brings it back');
  await page.keyboard.press('Control+Shift+z');
  assert((await negative.isChecked()) !== wasOn, '(nothing more to redo)');
  await page.getByRole('button', { name: 'Delete Cy' }).click();
  assert((await names()).join() === 'Bo', '🗑 deletes Cy');
  await page.locator('.pregame h1').click();
  await page.keyboard.press('Control+z');
  assert((await names()).join() === 'Bo,Cy', 'Ctrl+Z brings a deleted player back in the list at once');
  // In a name with typing of its own, Ctrl+Z is the box's own (as in the editor).
  const bo = page.getByLabel('Player 1 name');
  await bo.click();
  await bo.press('End');
  await page.keyboard.type('b');
  await page.keyboard.press('Control+z');
  assert((await bo.inputValue()) === 'Bo' && (await names()).join() === 'Bo,Cy', 'in a name just typed in, Ctrl+Z undoes the typing there');
  await page.locator('.pregame h1').click();

  // ---------- History: the steps, and Go there back to ▶ Play ----------
  await back.click();
  await page.getByRole('button', { name: /🕘 History/ }).click();
  const labels = await historyLabels();
  assert(
    labels.some((l) => l.startsWith('Added player “Bo”')) && labels.some((l) => l.startsWith('Added player “Cy”')),
    `each player added and named is one step, by their name (${labels.join(' | ')})`,
  );
  assert(!labels.some((l) => l.includes('“Player 2”')), 'no step is called by a default name typed over');
  const cyRow = page.locator('.hist .hr').filter({ hasText: 'Added player “Cy”' }).first();
  await cyRow.hover();
  await cyRow.getByRole('button', { name: 'Go there ›' }).click();
  await start.waitFor();
  assert((await names()).join() === 'Bo,Cy', 'Go there on a player’s step opens ▶ Play, with the players');

  // ---------- A picture, kept through a rematch ----------
  await dropPicture(page.getByRole('button', { name: 'Picture for Bo' }), 'bo.png');
  await page.getByRole('button', { name: 'Picture for Bo' }).locator('img').waitFor();
  // ---------- Names: a blank one says what it plays as; two the same are pointed out ----------
  const cy = page.getByLabel('Player 2 name');
  await cy.fill('');
  assert((await cy.getAttribute('placeholder')) === 'Player 2', 'a name left blank shows what it plays as (Player 2)');
  await cy.fill('bo ');
  const same = page.locator('.pregame .same');
  await same.waitFor();
  assert((await same.innerText()).includes('“Bo”'), 'two players called Bo (whatever the case) are pointed out');
  await cy.fill('Cy');
  assert((await same.count()) === 0, 'and the note goes once they differ');
  // ---------- A start score: whole points, within what reads on screen (made so once typed) ----------
  // (Folded away behind ± Start scores while every one is 0: a new host takes the column for the live score.)
  assert((await page.locator('.pregame .player input.score').count()) === 0, 'start scores at 0 are folded away behind ± Start scores');
  await openStartScores(page);
  const boStart = page.getByLabel("Bo's start score");
  await boStart.fill('250.5');
  await boStart.press('Tab');
  assert((await boStart.inputValue()) === '251', 'a start score with a fraction becomes whole points once typed (250.5 → 251)');
  const cyStart = page.getByLabel("Cy's start score");
  await cyStart.fill('99999999999999999999');
  await cyStart.press('Tab');
  assert((await cyStart.inputValue()) === '1000000000000', 'and one past the most points reads as the most (1,000,000,000,000)');
  await cyStart.fill('0');
  assert((await start.getAttribute('title')).includes('Ctrl+Enter'), 'Start game ▶ says its key, Ctrl+Enter');
  // ---------- ? lists the keys, this screen's first (typed in a name, it's a question mark) ----------
  await cy.press('End');
  await cy.press('?');
  assert(
    (await cy.inputValue()) === 'Cy?' && (await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).count()) === 0,
    "'?' typed in a name is just a question mark",
  );
  await cy.press('Backspace');
  // (From a box just ticked, and ticked back: it keeps no text, so ? lists the keys there too, as in the game.)
  const caption = page.getByLabel(/Show the category and value on clue screens/);
  await caption.check();
  await caption.uncheck();
  await page.keyboard.press('?');
  const keyList = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await keyList.waitFor();
  const firstKeys = await keyList.locator('section').first().textContent();
  assert(
    firstKeys.startsWith('Before the game') && firstKeys.includes('Ctrl+Enter'),
    `? on the pre-game screen (the focus on a box just ticked) lists the keys, its own first (${firstKeys.slice(0, 40)})`,
  );
  await page.keyboard.press('?');
  await keyList.waitFor({ state: 'detached' });
  // ---------- Ctrl+Enter starts the game, from a name being typed in (which keeps the typing) ----------
  await cy.press('End');
  await page.keyboard.type('z');
  await page.keyboard.press('Control+Enter');
  await page.getByRole('button', { name: 'Skip intro' }).waitFor();
  assert((await page.locator('.pregame').count()) === 0, 'Ctrl+Enter starts the game');
  await page.getByRole('button', { name: 'Skip intro' }).click();
  assert((await page.locator('main.play').innerText()).includes('Cyz'), 'with the name just typed in (Cyz)');
  assert((await stageBoxIn(page).locator('.plate', { hasText: 'Bo' }).locator('.score').innerText()) === '$251', 'Bo starts on the whole start score ($251)');

  // ---------- ⚖ Rules mid-game, and raising Most players from 👥 Players ----------
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  const rulesDialog = page.getByRole('dialog', { name: 'Rules', exact: true });
  const most = rulesDialog.getByLabel('Most players');
  // Named as its button: ⚖ Rules, This round's then Every round's, each part of the game's a level under it.
  const heads = await rulesDialog.locator('h2, h3, h4').evaluateAll((hs) => hs.map((h) => `${h.tagName} ${h.textContent?.trim()}`));
  assert(
    heads[0] === 'H2 ⚖ Rules' &&
      heads.some((h) => h.startsWith('H3 This round: ')) &&
      heads.indexOf('H3 Every round') > heads.findIndex((h) => h.startsWith('H3 This round: ')) &&
      heads.indexOf('H4 Scoring') > heads.indexOf('H3 Every round') &&
      heads.includes('H4 Countdown'),
    `mid-game the window is ⚖ Rules: This round, then Every round with its parts under it (${heads.join(' | ')})`,
  );
  await most.fill('1');
  await most.press('Tab');
  assert((await most.inputValue()) === '2', 'mid-game, Most players never goes below the players in the game');
  await rulesDialog.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: '👥 Players' }).click();
  const playersDialog = page.getByRole('dialog', { name: 'Players' });
  assert(await playersDialog.getByRole('button', { name: '＋ Add player' }).isDisabled(), 'at the most players, ＋ Add player is off…');
  await playersDialog.getByRole('button', { name: 'Raise Most players to 3' }).click();
  assert(await playersDialog.getByRole('button', { name: '＋ Add player' }).isEnabled(), '…and Raise Most players lets one more in');
  // (Dee, added tonight: she stays tonight's only, and the end asks whether to keep her.)
  await playersDialog.getByRole('button', { name: '＋ Add player' }).click();
  await playersDialog.getByLabel('Player 3 name').fill('Dee');
  await playersDialog.getByLabel('Player 3 name').press('Tab');
  await playersDialog.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  assert((await most.inputValue()) === '3', 'the rules show the new Most players');
  await page.keyboard.press('Enter');
  await rulesDialog.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  await rulesDialog.waitFor();
  await page.keyboard.press('Escape');
  assert((await rulesDialog.count()) === 0, 'Enter on the rules window closes it, as Esc does');
  // A rule changed mid-game is a step of the show: Ctrl+Z on the game screen takes it back (never a score from before
  // it), its toast naming it in plain words, and Ctrl+Shift+Z brings it back.
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  const negativeMid = rulesDialog.getByLabel('Allow negative scores');
  const wasNegative = await negativeMid.isChecked();
  await negativeMid.click();
  await rulesDialog.getByRole('button', { name: 'Done' }).click();
  await rulesDialog.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await toastsIn(page, { hasText: `Undid ⚖ Allow negative scores: ${wasNegative ? 'off' : 'on'}` }).waitFor();
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  assert((await negativeMid.isChecked()) === wasNegative, 'mid-game, Ctrl+Z takes back a rule changed in ⚖ Rules: “Undid ⚖ Allow negative scores: …”');
  await page.keyboard.press('Escape');
  await rulesDialog.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+Shift+z');
  await toastsIn(page, { hasText: `Redid ⚖ Allow negative scores: ${wasNegative ? 'off' : 'on'}` }).waitFor();
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  assert((await negativeMid.isChecked()) !== wasNegative, 'and Ctrl+Shift+Z brings it back');
  await page.keyboard.press('Escape');
  await rulesDialog.waitFor({ state: 'detached' });
  // Mid-game, Points symbol is saved once it's in (one step, not one a letter): Esc straight after typing still saves
  // it, as a step Ctrl+Z takes back.
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  const symbol = rulesDialog.getByLabel('Points symbol');
  const wasSymbol = await symbol.inputValue();
  await symbol.fill('ptz');
  await page.keyboard.press('Escape');
  await rulesDialog.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await toastsIn(page, { hasText: 'Undid ⚖ Points symbol: “ptz”' }).waitFor();
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  assert(
    (await symbol.inputValue()) === wasSymbol,
    'mid-game, a Points symbol typed and closed with Esc is saved, as one step Ctrl+Z takes back: “Undid ⚖ Points symbol: “ptz””',
  );
  await page.keyboard.press('Escape');
  await rulesDialog.waitFor({ state: 'detached' });

  // ---------- Rematch keeps Bo's picture, and a roster edit then doesn't take it off the game ----------
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  // ---------- The end: keep tonight's players for next time ----------
  // A player added during the show is tonight's only: the end screen offers one line to keep tonight's list ("＋ Dee").
  const keepLine = hostPanelIn(page).locator('[data-keep-players]');
  await keepLine.waitFor();
  assert(
    (await keepLine.innerText()).replace(/\s+/g, ' ').trim() === 'Keep tonight’s players for next time? (＋ Dee) 💾 Keep them',
    `the end screen asks “Keep tonight’s players for next time? (＋ Dee)” (${(await keepLine.innerText()).replace(/\s+/g, ' ')})`,
  );
  await keepLine.getByRole('button', { name: '💾 Keep them' }).click();
  await toastsIn(page, { hasText: 'Tonight’s players are kept with the game for next time' }).waitFor();
  await keepLine.waitFor({ state: 'detached' });
  assert(true, '💾 Keep them keeps her with the game (a toast says so), and the line goes: nothing left to keep');
  // ---------- ▶ Next game… (a stream of several games): the editor's Open…, the results kept ----------
  {
    const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
    await page.getByRole('button', { name: '▶ Next game…' }).click();
    const openList = page.getByRole('dialog', { name: 'Open a game' });
    const how = await Promise.race([chooser.then((c) => (c ? 'picker' : 'none')), openList.waitFor().then(() => 'list')]);
    assert(how !== 'none', `game over › ▶ Next game… goes to the editor's Open… (${how === 'list' ? 'Recent games' : 'the file picker'})`);
    if (how === 'list') await page.keyboard.press('Escape');
    await statusBarIn(page).locator('.kept').getByText('Finished game').waitFor();
    await page.getByRole('button', { name: 'View results' }).click();
    await page.locator('.end h1').waitFor();
    assert(true, 'and the results stay viewable from the editor (View results)');
    // 🚪 Exit on the results keeps them too (as ▶ Next game… does): its question says so, not in red.
    await page.getByRole('button', { name: '🚪 Exit' }).click();
    const leave = confirmStrip(page).getByRole('button', { name: 'Leave', exact: true });
    await leave.waitFor();
    const asked = await confirmStrip(page).innerText();
    assert(
      asked.includes('Leave the results? They stay in the editor (🏁 Finished game › View results)') &&
        (await confirmStrip(page).locator('.danger').count()) === 0,
      `🚪 Exit on the results asks “Leave the results? They stay in the editor…”, nothing in red (${asked})`,
    );
    await answerAsk(leave);
    await statusBarIn(page).locator('.kept').getByText('Finished game').waitFor();
    // (Kept in storage too: after a reload as well.)
    await page.reload();
    await statusBarIn(page).locator('.kept').getByText('Finished game').waitFor();
    await page.getByRole('button', { name: 'View results' }).click();
    await page.locator('.end h1').waitFor();
    assert(true, '…and Leave goes to the editor with the results kept, a reload too (🏁 Finished game › View results brings them back)');
  }
  // Rematch asks first (the results go).
  await page.getByRole('button', { name: '🔁 Rematch' }).click();
  await page.getByText('Start a rematch? Scores go back to 0.').waitFor();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '🔁 Rematch' }).click();
  await start.waitFor();
  // Viewers' card says it's a rematch.
  {
    const [audR] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    audR.on('pageerror', (e) => errors.push('[audience] ' + e.message));
    await audR.locator('.soon-text').waitFor();
    assert((await audR.locator('.soon-text').innerText()) === 'Rematch! Starting soon…', 'a rematch’s card on stream says “Rematch! Starting soon…”');
    await page.locator('.mode', { hasText: 'Single window' }).click();
    if (!audR.isClosed()) await audR.waitForEvent('close', { timeout: 3000 });
  }
  assert((await page.getByRole('button', { name: 'Picture for Bo' }).locator('img').count()) === 1, 'a rematch keeps the players’ pictures');
  // (Dee, kept at the end, is in the rematch too: taken off again, with Cy renamed.)
  assert((await names()).join() === 'Bo,Cyz,Dee', `the rematch has the players kept at the end (${(await names()).join()})`);
  await page.getByRole('button', { name: 'Delete Dee' }).click();
  await page.getByLabel('Player 2 name').fill('Cyd');
  await page.waitForTimeout(900);
  await back.click();
  await page.getByRole('button', { name: /🕘 History/ }).click();
  assert(
    (await historyLabels()).some((l) => l.startsWith('Rule: Most players')),
    'a rule changed mid-game is kept with the game in the editor (a step in 🕘 History)',
  );
  await play.click();
  await start.waitFor();
  assert(
    (await names()).join() === 'Bo,Cyd' && (await page.getByRole('button', { name: 'Picture for Bo' }).locator('img').count()) === 1,
    'and the game keeps Bo’s picture after the rematch’s roster changes',
  );
  await back.click();

  // ---------- The game's name: a note in the editor's checklist, renamed right on the pre-game screen ----------
  const untitledLine = page.locator('nav .problem', { hasText: 'still called “Untitled Game”' });
  await showChecklist(page);
  await untitledLine.waitFor();
  assert(true, "the editor's checklist notes a game still called “Untitled Game”");
  await untitledLine.click();
  assert(await page.locator('input[data-place="title"]').evaluate((e) => e === document.activeElement), 'its line goes to the title box');
  await play.click();
  await start.waitFor();
  assert((await page.locator('[data-warn="untitled"]').count()) === 1, 'the pre-game screen asks for a name too (the title shows on stream)');
  await page.getByRole('button', { name: '✎ Rename' }).click();
  await page.getByLabel('Game title').fill('Meme Night');
  await page.keyboard.press('Enter');
  assert(
    (await page.locator('.pregame h1').innerText()) === 'Meme Night' && (await page.locator('[data-warn="untitled"]').count()) === 0,
    '✎ Rename names the game right there',
  );
  // Renamed, then a player's name box clicked: the typing goes there (the title doesn't take the keys back).
  await page.getByRole('button', { name: '✎ Rename' }).click();
  await page.getByLabel('Game title').fill('Meme Night 2');
  await bo.click();
  await page.keyboard.press('End');
  await page.keyboard.type('b');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Player 1 name' && document.activeElement.value === 'Bob');
  await page.keyboard.press('Backspace');
  assert(
    (await page.locator('.pregame h1').innerText()) === 'Meme Night 2' && (await bo.inputValue()) === 'Bo',
    'renamed, then a player’s name box clicked: the typing goes there',
  );
  // A double-click on the title renames it too, and so does F2 with the keys on it (where ▶ Play puts them).
  const titleBox = page.getByLabel('Game title');
  await page.locator('.pregame h1').dblclick();
  await titleBox.waitFor();
  await titleBox.press('Escape');
  await page.locator('.pregame h1').focus();
  await page.keyboard.press('F2');
  assert(
    await titleBox.waitFor({ timeout: 3000 }).then(
      () => true,
      () => false,
    ),
    'a double-click on the game’s title, or F2 with the keys on it, renames it',
  );
  await titleBox.press('Escape');
  await page.screenshot({ path: resultsPath('pregame-golive.png') });

  // ---------- ✅ Before you start: its going-live tips (✕ folds them, and only them), then the game's checks ----------
  const beforeCard = page.locator('section.before-start');
  const live = beforeCard.locator('.live-check');
  assert(
    (await live.locator('li').first().innerText()).startsWith('🖥 Viewers see this page now') &&
      (await page.getByRole('button', { name: '🔊 Test the sound…' }).count()) === 1,
    'in one window, ✅ Before you start leads with “Viewers see this page now”, and has the one 🔊 Test the sound… on the screen',
  );
  const playersBox = await page.locator('[data-place="play:players"]').boundingBox();
  const streamBox = await page.locator('[data-place="play:stream"]').boundingBox();
  const beforeBox = await beforeCard.boundingBox();
  assert(
    beforeBox.x > playersBox.x + playersBox.width && beforeBox.y > streamBox.y + streamBox.height && (await beforeCard.locator('[data-checks]').count()) === 1,
    'two columns (1280 wide): the card is at the foot of the right column, under 📺 On stream, with its The game group',
  );
  // Each name on the screen has one place: the tips are “Going live”, so “On stream” is only the 📺 card above.
  const headings = (await page.locator('.pregame').getByRole('heading').allInnerTexts()).map((t) => t.trim());
  assert(
    (await live.locator('h3').innerText()).trim() === 'Going live' && headings.filter((t) => /On stream/.test(t)).length === 1,
    `the card's tips are headed “Going live”, and one heading on the screen says On stream (${JSON.stringify(headings)})`,
  );
  // What viewers see in one window is said once, in the card: 🖥 Display has only its choice of mode.
  const display = page.locator('section[aria-labelledby="pregame-display"]');
  assert(
    (await display.locator('.exposed').count()) === 0 &&
      !(await display.innerText()).includes('viewers see everything') &&
      (await live.locator('li.exposed').innerText()).includes('a wager you type shows as dots') &&
      (await live.locator('li.exposed').innerText()).includes('typed answers once the answer is up') &&
      !(await live.locator('li.exposed').innerText()).includes('hidden objects'),
    'one window: 🖥 Display no longer repeats the warning; the card’s first line says what viewers see in the game (typed answers once the answer is up, no hidden objects: they’re never named there)',
  );
  // One column (a narrow window): the card is back under the players' cards, before ⚖ Game rules.
  await page.setViewportSize({ width: 1000, height: 720 });
  // (The page moves the card once it sees the new width: wait for that before measuring.)
  await page.waitForFunction(() => document.querySelector('[data-place="play:buzzers"]')?.parentElement?.querySelector(':scope > section.before-start'));
  const narrowBefore = await beforeCard.boundingBox();
  const narrowPhones = await page.locator('[data-place="play:buzzers"]').boundingBox();
  const narrowRules = await page.locator('details.rules').first().boundingBox();
  assert(narrowBefore.y > narrowPhones.y && narrowBefore.y < narrowRules.y, 'one column: the card is under 📱 Phone buzzers and above ⚖ Game rules, as before');
  // A tall window: the Start bar rests at its foot, not under the last card.
  await page.setViewportSize({ width: 1920, height: 1080 });
  const tallBar = await page.locator('.pregame .actions').boundingBox();
  assert(
    Math.abs(tallBar.y + tallBar.height - 1080) <= 1,
    `1920×1080: the Start bar rests at the window’s foot (its bottom at ${Math.round(tallBar.y + tallBar.height)}px)`,
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await live.getByRole('button', { name: 'Hide the going-live tips' }).click();
  assert(
    (await live.count()) === 0 &&
      (await beforeCard.locator('[data-checks]').count()) === 1 &&
      (await page.getByRole('button', { name: '🔊 Test the sound…' }).count()) === 1,
    '✕ folds the going-live tips only (the game’s checks and 🔊 Test the sound… stay)',
  );
  assert((await beforeCard.locator('.live-off').innerText()).startsWith('Going-live tips hidden'), 'folded, the line says “Going-live tips hidden”');
  await beforeCard.getByRole('button', { name: 'Show them' }).click();
  assert((await live.count()) === 1, 'and Show them brings them back');

  // ---------- The display picked is remembered: the audience window opens with Start ----------
  const [aud1] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  assert(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('jb.prefs')).display)) === 'audience',
    'picking the audience window is remembered on this computer',
  );
  // (Its page loaded first: a look into it before its app starts counts as a click there, as audio.mjs explains.)
  await aud1.waitForLoadState('domcontentloaded');
  await aud1.getByText('🔊 Click to enable sound').waitFor();
  const lineup = await aud1.locator('.lineup .lineup-name').allInnerTexts();
  assert(
    lineup.length > 0 && JSON.stringify(lineup) === JSON.stringify(await names()),
    `the Starting soon card on stream lists who's playing (${lineup.join(', ')})`,
  );
  assert(
    (await page.locator('.live-check li[data-check="sound-click"]').getAttribute('class')).split(' ').every((c) => c !== 'done'),
    'the checklist asks for a click in the audience window',
  );
  await aud1.mouse.click(300, 300);
  await page.locator('.live-check li.done[data-check="sound-click"]').waitFor();
  assert((await aud1.locator('.activate').count()) === 0, 'a click there takes its “Click to enable sound” away, and the host gets a ✓');
  await back.click();
  // ◀ Back to editor keeps the audience window (OBS's capture source) up, on the Starting soon card; its ✕ closes it.
  const audOpen = statusBarIn(page).locator('[data-audience-open]');
  await audOpen.waitFor();
  await page.waitForTimeout(400);
  assert(!aud1.isClosed() && (await aud1.locator('.soon-text').count()) === 1, '◀ Back to editor keeps the audience window up, on the Starting soon card');
  await audOpen.getByRole('button', { name: 'Close the audience window' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Close it' }).click();
  if (!aud1.isClosed()) await aud1.waitForEvent('close', { timeout: 3000 });
  // (Back on the tab ▶ Play was pressed on, 🕘 History.)
  await play.waitFor();
  await page.waitForTimeout(400);
  await play.click();
  const openAndStart = page.getByRole('button', { name: '📺 Open audience window & start' });
  await openAndStart.waitFor();
  assert((await page.locator('.mode.on', { hasText: 'Separate audience window' }).count()) === 1, 'the next ▶ Play has the audience window picked again');
  const [aud2] = await Promise.all([page.waitForEvent('popup'), openAndStart.click()]);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(aud2).waitFor();
  assert(true, '📺 Open audience window & start opens it and starts the game');

  // ---------- Exit asks once: keep the game to resume, or discard it ----------
  await page.getByRole('button', { name: /Exit/ }).first().click();
  assert((await confirmStrip(page).innerText()).includes('keep it to resume later?'), 'Exit asks whether to keep the game to resume later');
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  const kept = statusBarIn(page).locator('.kept');
  await kept.waitFor();
  const keptBox = await kept.boundingBox();
  assert(keptBox.height <= 44, `the game kept to resume is one line over the editor (${Math.round(keptBox.height)}px)`);
  await kept.getByRole('button', { name: 'Hide this line' }).click();
  assert((await kept.count()) === 0, '✕ puts that line away');
  await play.click();
  const resumeCard = page.locator('.resume-card');
  await resumeCard.waitFor();
  assert(
    (await page.getByRole('alertdialog').count()) === 0 && (await resumeCard.innerText()).includes('Meme Night'),
    '▶ Play asks nothing: the pre-game screen offers the kept game',
  );
  // "Resume with my edits" follows the editor's game, a moment after a change (App works it out, not each key here): a
  // player renamed here changes it, and named back, doesn't.
  const withEdits = resumeCard.getByRole('button', { name: 'Resume with my edits' });
  // (Past App's wait after Keep & leave kept the game, so this is its answer, not the false it starts with.)
  await page.waitForTimeout(400);
  assert((await withEdits.count()) === 0, 'nothing edited since: no “Resume with my edits”');
  const firstName = page.getByLabel('Player 1 name');
  const was = await firstName.inputValue();
  await firstName.fill(`${was}x`);
  await withEdits.waitFor();
  await firstName.fill(was);
  await withEdits.waitFor({ state: 'detached' });
  assert(true, 'a player renamed on the pre-game screen offers “Resume with my edits”, and named back, no longer');
  // Back to single window for the rest.
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await resumeCard.getByRole('button', { name: '▶ Resume it' }).click();
  await boardIn(page).waitFor();
  assert((await boardIn(page).locator('.tile.used').count()) === 0 && (await hostPanelIn(page).count()) === 1, '▶ Resume it plays on with the kept game');
  await page.getByRole('button', { name: /Exit/ }).first().click();
  // Exit asks Stay · Discard & leave · Keep & leave: the one that throws the game away in red, set apart from Keep.
  const discardLeave = page.getByRole('button', { name: 'Discard & leave', exact: true });
  const [discardColor, discardGap] = await discardLeave.evaluate((b) => [
    getComputedStyle(b).color,
    b.nextElementSibling.getBoundingClientRect().left - b.getBoundingClientRect().right,
  ]);
  assert(
    discardColor === 'rgb(255, 107, 107)' && discardGap >= 14,
    `Exit's Discard & leave is red and set apart from Keep & leave (${discardColor}, ${discardGap}px)`,
  );
  await answerAsk(discardLeave);
  await page.getByRole('button', { name: /▶ Test this round/ }).waitFor();
  assert((await kept.count()) === 0, 'Discard & leave keeps nothing to resume');

  // ---------- ▶ Test this round: just that round, nothing kept, back on it ----------
  await play.click();
  await start.click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await boardTilesIn(boardIn(page)).first().click();
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Exit/ }).first().click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await kept.waitFor();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Jeopardy board/ }).click();
  await noDailyDoubles(page);
  const second = roundTabsIn(page).nth(1);
  await second.click({ button: 'right' });
  assert((await page.getByRole('menuitem', { name: '▶ Test this round' }).count()) === 1, "a round tab's right-click menu has ▶ Test this round");
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '▶ Test this round' }).click();
  await roundNavIn(page).locator('.test').waitFor();
  assert((await roundNavIn(page).locator('.test').innerText()).includes('Testing this round'), 'the round plays at once, marked 🧪 Testing this round');
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(page).waitFor();
  assert((await playerRowsIn(page).count()) === 2, "with the game's players");
  // Its end screen has no ▶ Next game… (that would keep the throwaway test as the game to resume).
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  await page.getByRole('button', { name: '📋 Copy standings' }).waitFor();
  assert(
    (await page.getByRole('button', { name: '▶ Next game…' }).count()) === 0 && (await page.getByRole('button', { name: '🔁 Rematch' }).count()) === 0,
    'a tested round’s end screen has no ▶ Next game… or 🔁 Rematch (either would keep the test as the game to resume)',
  );
  await page.getByRole('button', { name: /Exit/ }).first().click();
  assert((await confirmStrip(page).innerText()).includes('Nothing from this test is kept'), 'leaving a test says nothing is kept');
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '◀ Back to editor', exact: true }).click();
  await kept.waitFor();
  assert((await roundTabsIn(page).nth(1).getAttribute('aria-current')) === 'page', 'Exit comes back to the editor on the round tested');
  // The keys are back on ▶ Test this round (not ▶ Play), so Enter tests the round again.
  const focusedIs = (what) => page.evaluate((w) => !!document.activeElement?.matches(w), what);
  assert(
    await until(() => focusedIs('main [data-test-round]'), 3000),
    `back from a test, the keys are on the round's ▶ Test this round (${await page.evaluate(() => document.activeElement?.textContent?.trim())})`,
  );
  const leaveTest = async () => {
    await page.getByRole('button', { name: /Exit/ }).first().click();
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: '◀ Back to editor', exact: true }).click();
    await kept.waitFor();
  };
  await page.keyboard.press('Enter');
  await roundNavIn(page).locator('.test').waitFor();
  assert(true, 'Enter there tests the round again');
  await leaveTest();
  // Started from the round tab's menu: the keys go back to that tab.
  const secondId = (await roundTabsIn(page).nth(1).getAttribute('data-place')) ?? '';
  await roundTabsIn(page).nth(1).click({ button: 'right' });
  await page.getByRole('menuitem', { name: '▶ Test this round' }).click();
  await roundNavIn(page).locator('.test').waitFor();
  await leaveTest();
  assert(
    secondId.startsWith('round:') && (await until(() => focusedIs(`nav [data-place="${secondId}"]`), 3000)),
    `a test started from the round tab's menu gives the keys back to that tab (${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))})`,
  );
  await kept.getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await boardIn(page).waitFor();
  assert((await boardIn(page).locator('.tile.used').count()) === 1, 'the game kept to resume is as it was (the test never replaced it)');
  await page.getByRole('button', { name: /Exit/ }).first().click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Discard & leave', exact: true }).click();
  await page.getByRole('button', { name: /▶ Test this round/ }).waitFor();

  // ---------- A game saved with Buzzer mode on, in a copy without a buzzer server ----------
  const prefs = (server) =>
    page.evaluate((s) => {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: s }));
    }, server);
  await prefs('https://buzz.test');
  await page.reload();
  await play.click();
  await page.getByLabel(/Buzzer mode/).check();
  // Phone buzzers on with no room: Start asks in its bar (start the room, the one to press, or play without phones).
  await start.click();
  const noRoom = page.locator('.actions .ia');
  await noRoom.getByText("Phone buzzers are on, but the buzzer room isn't started").waitFor();
  const noRoomButtons = await noRoom
    .getByRole('button')
    .evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}${b.classList.contains('primary') ? ' (filled)' : ''}`));
  assert(
    noRoomButtons.join(' | ') === 'Not yet | 📱 Start the room (filled) | Start without phones',
    `Start with phone buzzers on and no room asks: Not yet, 📱 Start the room (the one to press), or Start without phones, plain (${noRoomButtons.join(' | ')})`,
  );
  await noRoom.getByRole('button', { name: 'Not yet' }).click();
  assert((await noRoom.count()) === 0 && (await start.count()) === 1, 'Back leaves things as they were');
  await start.click();
  await page.waitForTimeout(450);
  await noRoom.getByRole('button', { name: 'Start without phones' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  const phonesChip = hostPanelIn(page).locator('.chip', { hasText: '📱 Phones off' });
  await phonesChip.waitFor();
  assert(
    (await phonesChip.getAttribute('title')) === 'No buzzer room: click to start one',
    'Start without phones plays on; the 📱 Phones off chip says “No buzzer room: click to start one”',
  );
  await page.getByRole('button', { name: /Exit/ }).first().click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Discard & leave', exact: true }).click();
  await play.waitFor();
  // (Saved with the game a moment after.)
  await page.waitForTimeout(1500);
  await prefs('');
  await page.reload();
  await play.click();
  const phoneCard = page.locator('section[aria-label="Phone buzzers"]');
  assert(
    (await phoneCard.innerText()).includes('once phone buzzers are set up. Until then you pick who answers'),
    'the 📱 card says, in plain words, phones need setting up (you pick who answers)',
  );
  // ⚙ Set up phone buzzers… opens ⚙ Settings right here, at its phone buzzers.
  await phoneCard.getByRole('button', { name: '⚙ Set up phone buzzers…' }).click();
  const settingsDlg = page.getByRole('dialog', { name: 'Settings' });
  await settingsDlg.waitFor();
  assert(
    await settingsDlg.getByLabel('Buzzer server').evaluate((e) => e === document.activeElement),
    '⚙ Set up phone buzzers… opens Settings with the buzzer server box ready',
  );
  // Scrolled only as far as its phone buzzers need: the box in sight, and the window's title and ✕ not cut off at its top.
  const inSight = await settingsDlg.evaluate((d) => {
    const box = d.getBoundingClientRect();
    const r = (sel) => d.querySelector(sel).getBoundingClientRect();
    return {
      x: r('.modal-x').top - box.top,
      field: r('input[aria-label="Buzzer server"]').bottom <= box.bottom,
      top: d.scrollTop,
      room: d.scrollHeight - d.clientHeight,
    };
  });
  assert(inSight.field && inSight.x >= 0, `Settings at its phone buzzers: the box in sight, scrolled no further than it needs (${JSON.stringify(inSight)})`);
  const guide = settingsDlg.getByRole('link', { name: /How to set up your own/ });
  assert(
    (await guide.getAttribute('href')).endsWith('Brainrot-Game-Maker/blob/main/docs/buzzer-server.md'),
    'and links to the guide to setting up your own buzzer server',
  );
  await settingsDlg.getByRole('button', { name: 'Done' }).click();
  await start.click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await boardTilesIn(boardIn(page)).first().click();
  await page
    .getByRole('button', { name: /Reveal|Show answer/ })
    .first()
    .waitFor();
  assert(
    (await page.getByRole('button', { name: '↺ Reset buzzers' }).count()) === 0 &&
      (await page.getByRole('button', { name: '🔔 Open the buzzers' }).count()) === 0,
    'and the clue has no buzzer buttons: the host picks who answers',
  );
  await page.getByRole('button', { name: /Exit/ }).first().click();
  // (A question's buttons ignore clicks right after it appears.)
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await page.getByRole('button', { name: /^More:/ }).waitFor();

  // ---------- An exported player-only file: no pointer to the editor's settings ----------
  const html = await exportHtml(page);
  const exported = resultsPath('pregame-player.html');
  await html.saveAs(exported);
  const player = await context.newPage();
  player.on('pageerror', (e) => errors.push('[exported] ' + e.message));
  player.on('dialog', (d) => d.accept());
  await player.goto(pathToFileURL(exported).href);
  await player.getByRole('button', { name: '▶ Play' }).waitFor();
  assert((await player.getByRole('main').locator('h1').count()) === 1, 'its start screen is the page’s main part, for a screen reader to jump to');
  await player.getByRole('button', { name: '▶ Play' }).click();
  const card = await player.locator('section[aria-label="Phone buzzers"]').innerText();
  assert(
    card.includes('This file has no phone buzzers') && !card.includes('⚙') && !card.includes('Settings') && !card.includes('editor'),
    `the player-only file says it has no phone buzzers, and doesn't send anyone to the editor (${card.replace(/\s+/g, ' ')})`,
  );
  // Players and rules set up there stay through ◀ Back and ▶ Play again (the file's own copy of the game keeps them).
  const playerNames = () => player.locator('.pregame .player input.name').evaluateAll((els) => els.map((e) => e.value));
  const mostBox = (await openRules(player)).getByLabel('Most players');
  const mostSet = String(Number(await mostBox.inputValue()) + 1);
  await mostBox.fill(mostSet);
  await mostBox.press('Tab');
  await player.getByRole('button', { name: '＋ Add player' }).click();
  await player.keyboard.type('Zed');
  await player.keyboard.press('Tab');
  const setUp = await playerNames();
  // Ctrl+S says what keeps the setup: nothing yet, until the game starts (a refresh starts it again).
  await player.keyboard.press('Control+s');
  await toastsIn(player, { hasText: 'The game is kept in this browser once it starts: until then, a refresh starts the setup again' }).waitFor();
  assert(true, 'Ctrl+S on its pre-game screen says the game is kept once it starts, and a refresh before that starts the setup again');
  // Its ? list promises no Ctrl+Z here (a player-only file has no undo history).
  await player.evaluate(() => document.activeElement?.blur());
  await player.keyboard.press('?');
  const fileKeys = player.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const before = await fileKeys
    .locator('section')
    .filter({ has: player.getByRole('heading', { name: 'Before the game', exact: true }) })
    .innerText();
  assert(before.includes('Ctrl+Enter') && !before.includes('Ctrl+Z'), `its ? list leaves out Ctrl+Z / Ctrl+Y before the game (${before.replace(/\s+/g, ' ')})`);
  await player.keyboard.press('Escape');
  await fileKeys.waitFor({ state: 'detached' });
  await player.getByRole('button', { name: '✎ Rename' }).click();
  await player.getByLabel('Game title').fill('Friday Quiz');
  await player.keyboard.press('Enter');
  await player.getByRole('button', { name: '◀ Back', exact: true }).click();
  assert((await player.locator('.home h1').innerText()) === 'Friday Quiz', 'its start screen has the name given on the pre-game screen');
  await player.getByRole('button', { name: '▶ Play' }).click();
  await player.getByRole('button', { name: 'Start game ▶' }).waitFor();
  assert(
    setUp.at(-1) === 'Zed' && (await playerNames()).join() === setUp.join(),
    `a player-only file keeps the players set up through ◀ Back and ▶ Play (${setUp.join(', ')})`,
  );
  assert((await (await openRules(player)).getByLabel('Most players').inputValue()) === mostSet, `…and the rules (Most players ${mostSet})`);
  assert((await player.locator('.pregame h1').innerText()) === 'Friday Quiz', '…and the name');
  await player.close();

  // ---------- Back to the editor where the host was, and notes that Start takes care of aren't ⚠ ----------
  // (A browser of its own: an empty game, then the sample game.)
  const own = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p2 = await own.newPage();
  p2.on('pageerror', (e) => errors.push('[sample] ' + e.message));
  await p2.goto(pathToFileURL(file).href);
  const onSample = () => p2.evaluate(() => !!document.activeElement?.matches('.first-round .sample'));
  // (A new game's sidebar has no checklist: the first screen says what to do, ✨ Try a sample game first.)
  await p2.locator('.first-round .sample').waitFor();
  assert((await p2.locator('nav .problems').count()) === 0, 'an empty game’s sidebar has no checklist (no “No rounds yet”): the first screen says what to do');
  await p2.locator('.first-round .sample').focus();
  assert(await onSample(), 'and ✨ Try a sample game takes the keys');
  await p2.keyboard.press('Enter');
  await p2.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
  await p2.getByLabel('How many Daily Doubles').fill('2');
  await p2.getByLabel('How many Daily Doubles').press('Tab');
  const tabShown = () => p2.locator('nav button[aria-current="page"]').innerText();
  await p2.getByRole('button', { name: '🎨 Theme' }).click();
  await p2.getByRole('button', { name: '▶ Play', exact: true }).click();
  const pointer = p2.locator('.actions [data-checks-pointer]');
  // (The sample's 🤝 partner clue, in a game without phone buzzers: a note of its own, below.)
  await pointer.getByText('ℹ 2 notes').waitFor();
  assert(
    (await p2.getByRole('button', { name: /to check/ }).count()) === 0,
    'a Daily Double Start places is a note (the bar’s pointer: ℹ 2 notes, with the partner clue’s), not “⚠ 1 to check”',
  );
  assert(
    (await p2.locator('[data-checks] li').first().innerText()).startsWith('ℹ Jeopardy!: 1 Daily Double not placed yet'),
    'its line in ✅ Before you start says ℹ, as the editor does',
  );
  // ---------- Cards copied by hand: a note (never “✓ Nothing to check”), with 📱 Use phone buzzers and 🤝 Make them normal clues ----------
  const handLine = p2.locator('[data-checks] li', { hasText: 'without phone buzzers' });
  assert(
    (await handLine.innerText()).startsWith('ℹ 🤝 1 partner clue: without phone buzzers you copy its card to the players yourself') &&
      (await handLine.getByRole('button', { name: '📱 Use phone buzzers' }).count()) === 1 &&
      (await handLine.getByRole('button', { name: '🤝 Make them normal clues' }).count()) === 1 &&
      (await p2.locator('[data-checks]').innerText()).includes('Start places what isn’t placed yet; the rest are notes.'),
    `a game without phone buzzers that has a partner clue says so in ✅ Before you start, as a note with its two fixes (${await handLine.innerText()})`,
  );
  // (This copy has no buzzer server: 📱 Use phone buzzers opens ⚙ Settings, where phone buzzers are set up.)
  await handLine.getByRole('button', { name: '📱 Use phone buzzers' }).click();
  const settings = p2.getByRole('dialog', { name: 'Settings' });
  await settings.waitFor();
  assert(true, 'with no buzzer server, 📱 Use phone buzzers opens ⚙ Settings to set them up');
  await settings.getByRole('button', { name: 'Close' }).click();
  await settings.waitFor({ state: 'detached' });
  const plainLine = p2.locator('[data-checks] li', { hasText: 'Tonight the partner clues play as normal clues' });
  await handLine.getByRole('button', { name: '🤝 Make them normal clues' }).click();
  await plainLine.waitFor();
  assert(
    (await handLine.count()) === 0 && (await plainLine.getByRole('button', { name: '🤝 Play them as partner clues' }).count()) === 1,
    '🤝 Make them normal clues: tonight the partner clues play as normal clues, said in its place, with the way back',
  );
  // Ctrl+Z here takes it back (one step of the game's), Ctrl+Y does it again.
  await p2.locator('#pregame-before').click();
  await p2.keyboard.press('Control+z');
  await handLine.waitFor();
  assert((await plainLine.count()) === 0, 'Ctrl+Z takes 🤝 Make them normal clues back: the partner clue’s note is back');
  await p2.keyboard.press('Control+y');
  await plainLine.waitFor();
  assert((await handLine.count()) === 0, 'Ctrl+Y does it again');
  await p2.getByRole('button', { name: '◀ Back to editor' }).click();
  await p2.getByRole('button', { name: '▶ Play', exact: true }).waitFor();
  assert((await tabShown()).includes('Theme'), '◀ Back to editor opens the tab ▶ Play was pressed on (🎨 Theme)');
  // It was for tonight only: the saved game keeps its partner clue (the editor's checklist still says so), and the next
  // ▶ Play starts with it off.
  await showChecklist(p2);
  await p2.locator('nav .problem', { hasText: 'Partner clues: without phone buzzers' }).waitFor({ state: 'attached' });
  assert(true, '🤝 Make them normal clues left the saved game as it was: its partner clue is still one');
  await p2.getByRole('button', { name: '▶ Play', exact: true }).click();
  await handLine.waitFor();
  assert((await plainLine.count()) === 0, 'the next ▶ Play plays them as partner clues again');
  await p2.getByRole('button', { name: '◀ Back to editor' }).click();
  await p2.getByRole('button', { name: '▶ Play', exact: true }).waitFor();
  await p2.getByRole('button', { name: 'Final Jeopardy!', exact: true }).first().click();
  await p2.getByRole('tab', { name: /^Answer slide/ }).click();
  await p2.locator('main [data-field="a"]').fill('');
  await p2.getByRole('button', { name: '🎨 Theme' }).click();
  await p2.getByRole('button', { name: '▶ Play', exact: true }).click();
  // The bar's one pointer brings the card's checks into sight, the keys on them: at once with the computer set to reduce
  // motion (a behavior given to scrollIntoView beats app.css's scroll-behavior), smoothly otherwise.
  await p2.evaluate(() => {
    const was = Element.prototype.scrollIntoView;
    window.__scrolls = [];
    Element.prototype.scrollIntoView = function (o) {
      window.__scrolls.push(typeof o === 'object' ? (o.behavior ?? 'auto') : 'auto');
      return was.call(this, o);
    };
  });
  await p2.emulateMedia({ reducedMotion: 'reduce' });
  await p2.getByRole('button', { name: '⚠ 1 to check' }).click();
  await p2.waitForFunction(() => document.activeElement?.matches('[data-checks]'));
  const reducedScroll = await p2.evaluate(() => window.__scrolls.join());
  await p2.emulateMedia({ reducedMotion: null });
  await p2.getByRole('button', { name: '⚠ 1 to check' }).click();
  const scrolls = await p2.evaluate(() => window.__scrolls.join());
  assert(
    reducedScroll === 'auto' && scrolls === 'auto,smooth',
    `⚠ 1 to check jumps at once with the computer set to reduce motion, smoothly otherwise (${scrolls})`,
  );
  // Each line has its own Fix › (not the 🎲 Place now notes), and ◀ Fix in editor stays.
  const finalLine = p2.locator('[data-checks] li', { hasText: 'Final Jeopardy!' });
  assert(
    (await finalLine.getByRole('button', { name: 'Fix ›' }).count()) === 1 &&
      (await p2.locator('[data-checks] li', { hasText: 'Daily Double not placed yet' }).getByRole('button', { name: 'Fix ›' }).count()) === 0,
    'a warning’s line has its own Fix ›; a note Start takes care of has 🎲 Place now instead',
  );
  await p2.getByRole('button', { name: '◀ Fix in editor' }).click();
  await p2.waitForFunction(() => document.activeElement?.matches('main [data-field="a"]'), null, { timeout: 3000 }).catch(() => {});
  assert(
    (await tabShown()).includes('Final Jeopardy!') && (await p2.evaluate(() => !!document.activeElement?.matches('main [data-field="a"]'))),
    `◀ Fix in editor goes where the checklist line goes: the Final, the keys in its Answer box (${await tabShown()})`,
  );
  // In one window this page is on stream: a line about a tile's 🤫 card doesn't say which tile (it may be a partner
  // clue or a Daily Double, which the board keeps from viewers), and its Fix › still goes to it.
  await p2.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
  const partners = p2.getByLabel('How many partner clues');
  await partners.fill('1');
  await partners.press('Tab');
  await p2.getByLabel('The card a new partner clue gets').selectOption('empty');
  await p2.getByRole('button', { name: 'Randomize partner clues' }).click();
  // ✅ Before you start counts as the editor's checklist does: a board's problems are one line, as there.
  await p2.locator('nav .problem', { hasText: 'Jeopardy!: 1 clue to finish' }).waitFor({ state: 'attached' });
  const editorWarns = (await p2.locator('nav .problems > .fold').innerText()).match(/⚠ (\d+)/)?.[1];
  await p2.getByRole('button', { name: '▶ Play', exact: true }).click();
  await pointer.getByText(/to check/).waitFor();
  assert(
    (await pointer.innerText()) === `⚠ ${editorWarns} to check`,
    `the bar by Start game counts what the editor's checklist does (⚠ ${editorWarns}: ${await pointer.innerText()})`,
  );
  const tileLine = p2.locator('[data-checks] li', { hasText: 'Jeopardy!: 1 clue to finish' });
  await tileLine.waitFor();
  const said = await tileLine.innerText();
  const tip = (await tileLine.locator('span').first().getAttribute('title')) ?? '';
  assert(
    said.startsWith('Jeopardy!: 1 clue to finish') &&
      !/\$\d/.test(said + tip) &&
      tip.includes("A tile in Jeopardy!: card 1 is empty: there's nothing on it to send"),
    `the partner clue's empty card is the board's one line, as in the editor; in one window neither it nor its tooltip names the tile (${said} / ${tip})`,
  );
  // (Its Fix › goes where the editor's line goes: the board's first tile to finish, the partner clue.)
  await tileLine.getByRole('button', { name: 'Fix ›' }).click();
  await p2.waitForFunction(() => document.activeElement?.matches('[data-tile]'), null, { timeout: 5000 });
  const tileTip = await p2.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);
  assert((await tabShown()).includes('Jeopardy!') && tileTip.includes('partner clue'), `its Fix › goes to that tile on the board in the editor (${tileTip})`);
  await own.close();

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
  console.log('pregame: all passed');
} catch (e) {
  console.error(e);
  await failureShots('pregame', page);
  process.exitCode = 1;
} finally {
  await browser.close();
}
