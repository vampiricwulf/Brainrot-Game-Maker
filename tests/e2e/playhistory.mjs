// @ts-check
// Undo everywhere in play: the 📜 Log (scores, steps and rolls in one list, back to any point and forward again; Only
// scores, a score's ⋯, a score for several players opened), host choices that are steps too (a tile marked played, the picker, 👥 Players, a Final's players), and the
// keys that go with it (0, Esc, K, Shift+N, 1–9 in the reveals, Enter on a board game, keys from the audience window).
// And a 💰 Everyone wagers tile: its steps in the 📜 Log by a tile's words, its close undone, redone and opened again with
// ↶ Reopen (a step of its own), a verdict changed there switching the points, never stacking them.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  awardRowIn,
  boardIn,
  boardTilesIn,
  confirmStrip,
  editorReady,
  failureShots,
  finalControlsIn,
  flowButton,
  flowIs,
  gameJson,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  mainButton,
  menuLines,
  openGameFile,
  openMenu,
  playerRowsIn,
  playWithPlayers,
  revealAnyway,
  roundNavIn,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  toastsIn,
  until,
  wagerTileGame,
  takeButtonIn,
  logIn,
  logRowsIn,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
const dialogs = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
const toast = () => toastsIn(page).innerText();
const tile = (i) => boardTilesIn(boardIn(stageBoxIn(page))).nth(i);
const isUsed = (i) => tile(i).evaluate((e) => e.classList.contains('used'));
const scores = async () => (await playerRowsIn(page).locator('.score').allInnerTexts()).join(' ');
const names = async () => (await playerRowsIn(page).locator('.sel').allInnerTexts()).map((t) => t.replace(/^\d+\s*/, '')).join(', ');
const selected = () => playerRowsIn(page).locator('.sel[aria-pressed="true"]').count();
// (Single window: the log opens in the host panel, once it has measured it.)
const history = async () => (await logRowsIn(logIn(page)).first().waitFor(), logRowsIn(logIn(page)).locator('.words').allInnerTexts());
const nextRound = async () => {
  await page.waitForTimeout(450);
  await roundNavIn(page).locator('button').last().click();
  await page.waitForTimeout(450);
  const yes = leaveAnswer(page);
  if (await yes.isVisible()) await yes.click();
  // The round's title card (these are RPG and board-game rounds): N goes on.
  await stageBoxIn(page).locator('.title-card').waitFor();
  await page.keyboard.press('n');
};

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  for (const mode of [/RPG/, /Board game/]) {
    await page.getByRole('button', { name: '＋ Add round' }).click();
    await page.getByRole('menuitem', { name: mode }).click();
    // A second screen, east of the first.
    if (String(mode).includes('RPG')) await page.getByRole('button', { name: 'Add a screen at column 2, row 1' }).click();
    // (A new board game's spaces act by themselves, HOST-UX-SPEC 3.3, boardturn.mjs: this file plays D then Enter, the
    // confirming path a board game made before the rule has, so the tick goes off.)
    else await page.locator('[data-self-run]').uncheck();
  }
  await playWithPlayers(page, 3);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();

  // Right-click a tile: skip it without opening it. It's a step: Ctrl+Z puts it back, Ctrl+Shift+Z marks it again.
  await tile(1).click({ button: 'right' });
  const menu = await page.getByRole('menu').innerText();
  assert(menu.includes('▶ Open') && menu.includes('Mark as played'), 'right-clicking a tile offers Open and Mark as played');
  await page.getByRole('menuitem', { name: /Mark as played/ }).click();
  assert(await isUsed(1), 'Mark as played uses the tile up without opening it');
  assert(
    (await statusLineIn(page).getByRole('button', { name: '↶ Reopen Category 2 $200' }).count()) === 1,
    'the status line’s quick ↶ Reopen names the tile marked as played (the tile changed last)',
  );
  await page.keyboard.press('Control+z');
  assert(!(await isUsed(1)) && (await toast()).includes('Undid Category 2 $200 marked as played'), 'Ctrl+Z puts the tile back');
  await page.keyboard.press('Control+Shift+z');
  assert(await isUsed(1), 'Ctrl+Shift+Z marks it again');
  // On an open clue with nothing in it to undo, a Ctrl+Z for a step from before it asks first; Ctrl+Z again does it.
  await tile(0).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('Control+z');
  assert(
    (await toast()) === 'Undo Category 2 $200 marked as played (from before this clue)? Ctrl+Z again',
    `a Ctrl+Z on a clue for a step from before it asks first (${await toast()})`,
  );
  await page.keyboard.press('Control+z');
  assert((await toast()).includes('Undid Category 2 $200 marked as played'), 'Ctrl+Z again undoes it');
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('Shift+Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(await isUsed(1), 'Ctrl+Shift+Z marks it again, on the clue too');

  // 0 selects everyone (a group award is 0, then Enter), Esc clears the selection.
  await page.keyboard.press('0');
  assert((await selected()) === 3, '0 selects everyone');
  const [border, own] = await hostPanelIn(page)
    .locator('.p.on')
    .first()
    .evaluate((e) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = getComputedStyle(e).getPropertyValue('--c');
      const color = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(e).borderTopColor, color];
    });
  assert(border === own, `a selected player's chip keeps their color (${border}, not the ⬛ Be right back's highlight)`);
  await page.keyboard.press('0');
  assert((await selected()) === 0, '0 again selects no one');
  await page.keyboard.press('0');
  await page.keyboard.press('Escape');
  assert((await selected()) === 0, 'Esc clears the selection');
  await page.keyboard.press('0');
  await awardRowIn(page).locator('input').fill('300');
  await awardRowIn(page).locator('input').press('Enter');
  assert((await scores()) === '$300 $300 $300', 'the group award goes to everyone');
  // A button clicked with the mouse keeps Enter = Award, even after other keys.
  await playerRowsIn(page).locator('.sel').nth(1).click();
  await page.keyboard.press('3');
  await awardRowIn(page).locator('input').fill('100');
  await awardRowIn(page).locator('input').blur();
  await page.keyboard.press('Enter');
  assert((await scores()) === '$300 $400 $400', 'Enter awards after clicking a player (not a press of the clicked button)');
  // The picker (P then a number) is a step, and ↶ Undo says what it would undo.
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  const undoTitle = await page.getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  assert(undoTitle.startsWith('Undo: Player 1 picks next'), `↶ Undo names the step (${undoTitle})`);
  // The stage's menu has ↶ Undo too (Ctrl+Z): in one window, where viewers see it, it doesn't name the step. (A board
  // with tiles left has no blue button: no N step first.)
  await stageBoxIn(page).click({ button: 'right', position: { x: 12, y: 12 } });
  const boardMenu = await menuLines(page);
  const undoItem = openMenu(page).getByRole('menuitem', { name: '↶ Undo' });
  assert(
    boardMenu.some((l) => l.startsWith('↶ Undo · Ctrl+Z / ↷ Redo · Ctrl+Y')) &&
      (await undoItem.getAttribute('title')) === null &&
      !boardMenu.join().includes('picks next'),
    `the stage’s menu has ↶ Undo, not naming the step in one window (${boardMenu.join(' | ')})`,
  );
  assert(!boardMenu.some((l) => l.endsWith(' · N')), `a board with tiles left: no blue button's step in its menu (${boardMenu.join(' | ')})`);
  await undoItem.click();
  await page.waitForFunction((was) => document.querySelector('.panel .fixed button[title^="Undo"]')?.getAttribute('title') !== was, undoTitle);
  // At the line's start (the round's name): its middle can be ↩ Put back on the board… ▾, whose menu would take the keys.
  await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  await page.keyboard.press('Control+Shift+z');
  await page.waitForFunction((was) => document.querySelector('.panel .fixed button[title^="Undo"]')?.getAttribute('title') === was, undoTitle);
  assert(true, 'its ↶ Undo takes the step back (Ctrl+Shift+Z brings it back)');
  // ↷ Redo shares ↶ Undo's line in the stage's menu (Ctrl+Y): taken back again, its Redo brings the step back.
  await page.keyboard.press('Control+z');
  await page.waitForFunction((was) => document.querySelector('.panel .fixed button[title^="Undo"]')?.getAttribute('title') !== was, undoTitle);
  await stageBoxIn(page).click({ button: 'right', position: { x: 12, y: 12 } });
  const redoMenu = await menuLines(page);
  assert(redoMenu.includes('↶ Undo · Ctrl+Z / ↷ Redo · Ctrl+Y'), `the stage’s menu has ↶ Undo · ↷ Redo on one line, with their keys (${redoMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '↷ Redo' }).click();
  await page.waitForFunction((was) => document.querySelector('.panel .fixed button[title^="Undo"]')?.getAttribute('title') === was, undoTitle);
  assert(true, 'its ↷ Redo brings the step back');

  // 👥 Players: each change is a step; Esc leaves the name box, then closes.
  await page.getByRole('button', { name: '👥 Players' }).click();
  await page.getByLabel('Player 1 name').fill('Alice');
  // A name cleared to retype it, and left blank, goes back to what it was (never a nameless player on stream). A click
  // in the box while it's retyped leaves it be.
  const box2 = page.getByLabel('Player 2 name');
  await box2.fill('');
  await box2.click();
  const leftBlank = (await box2.inputValue()) === '';
  await page.keyboard.press('Escape');
  assert(await page.getByRole('dialog', { name: 'Players' }).isVisible(), 'the first Esc only leaves the name box');
  assert(leftBlank && (await box2.inputValue()) === 'Player 2', 'a name left blank goes back to what it was once its box is left (not while it’s clicked in)');
  await page.keyboard.press('Escape');
  assert((await page.getByRole('dialog', { name: 'Players' }).count()) === 0, 'the next Esc closes the Players dialog');
  assert((await names()) === 'Alice, Player 2, Player 3', 'the new name is in the host panel');
  await page.keyboard.press('Control+z');
  assert((await names()) === 'Player 1, Player 2, Player 3' && (await toast()).includes('Undid Renamed Player 1 to Alice'), 'Ctrl+Z undoes the rename');
  await page.keyboard.press('Control+Shift+z');
  // In the game, Enter in a name keeps it and goes to Done (no “Player 4” on stream at once); Enter again closes.
  await page.getByRole('button', { name: '👥 Players' }).click();
  // (Once it's over the host panel, as it is in one window a frame after it opens: its Done by ✕, not at its foot.)
  await page.getByRole('dialog', { name: 'Players' }).locator('[data-head] [data-done]').waitFor();
  await page.getByLabel('Player 3 name').focus();
  await page.keyboard.press('Enter');
  const onDone = await page
    .getByRole('dialog', { name: 'Players' })
    .getByRole('button', { name: 'Done' })
    .evaluate((b) => b === document.activeElement);
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Players' }).waitFor({ state: 'detached' });
  assert(
    onDone && (await names()) === 'Alice, Player 2, Player 3',
    `in the game’s 👥 Players, Enter in a name goes to Done, adding nobody; Enter again closes (${await names()})`,
  );

  // 📜 Log: one list (no tabs), everything newest first, and "● Now". L opens it with the keys on its first row's first
  // button, never on the Only scores tick.
  await page.keyboard.press('l');
  const logBox = logIn(page);
  const onlyScores = logBox.getByRole('checkbox', { name: 'Only scores' });
  await onlyScores.waitFor();
  assert(
    !(await onlyScores.isChecked()) &&
      (await logBox.getByRole('button', { name: /^(🕘 History|Scores|Rolls)/ }).count()) === 0 &&
      (await logRowsIn(logBox)
        .first()
        .getByRole('button')
        .first()
        .evaluate((b) => b === document.activeElement)),
    'L opens the 📜 Log: one list with no tabs, Only scores unticked, the keys on its first row’s first button',
  );
  const rows = await history();
  assert(
    rows[0] === 'Renamed Player 1 to Alice' && rows[1] === 'Player 1 picks next' && rows.at(-1) === 'Category 2 $200 marked as played',
    `the history lists steps and score changes newest first (${rows.join(' | ')})`,
  );
  assert((await page.locator('aside .now').count()) === 1, 'with nothing undone, ● Now is at the top');
  // A list of items only, for a screen reader: the rows, the round names and ● Now are each one.
  const logKids = await page
    .locator('aside[aria-label="Log"] [role="list"] > *')
    .evaluateAll((els) => els.map((e) => `${e.className.split(' ')[0]}:${e.getAttribute('role')}`));
  assert(
    logKids.length > 0 &&
      logKids.some((k) => k.startsWith('round:')) &&
      logKids.some((k) => k.startsWith('now:')) &&
      logKids.every((k) => k.endsWith(':listitem')),
    `everything in the 📜 Log's list is a list item, its round names and ● Now too (${logKids.join(', ')})`,
  );
  // Each row's time on one line, as the editor's 🕘 History writes it ("5:34 PM", not "05:34" over "PM").
  const times = await page.locator('aside .item .time').evaluateAll((els) =>
    els.map((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return { text: e.textContent.trim(), lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size };
    }),
  );
  assert(
    times.length > 0 && times.every((t) => t.lines === 1 && /^[1-9]\d?:\d\d/.test(t.text)),
    `each row's time is on one line, without a leading 0 (${times.map((t) => `${t.text}: ${t.lines}`).join(', ')})`,
  );
  // Undo to here on the oldest: asks inline (never a browser dialog), then everything after it is undone.
  const oldest = page.locator('aside .item').last();
  await oldest.hover();
  await oldest.getByRole('button', { name: '↶ Undo to here' }).click();
  assert(
    (await page.locator('aside .ia').innerText()).startsWith('Undo 4 steps') &&
      (await page.locator('aside .ia').evaluate((a) => a.contains(document.activeElement) && document.activeElement?.textContent?.trim() === 'Cancel')),
    'going back more than one step asks inline first, the keys on its Cancel (no text box: Enter never undoes 4 steps)',
  );
  await page.waitForTimeout(450);
  await page.locator('aside .ia').getByRole('button', { name: 'Undo 4 steps' }).click();
  assert(
    (await scores()) === '$0 $0 $0' && (await names()).startsWith('Player 1') && (await isUsed(1)),
    'Undo to here undoes everything after the step, not the step',
  );
  const undone = await page.locator('aside .item.redo').count();
  assert(undone === 4, 'the undone steps stay listed above ● Now');
  const newest = page.locator('aside .item').first();
  await newest.hover();
  await newest.getByRole('button', { name: '↷ Redo to here' }).click();
  await page.waitForTimeout(450);
  await page.locator('aside .ia').getByRole('button', { name: 'Redo 4 steps' }).click();
  assert((await scores()) === '$300 $400 $400' && (await names()).startsWith('Alice'), 'Redo to here brings them all back');
  // Only scores: the score changes alone (no rename, pick or tile marked), unticked everything again.
  const everything = await history();
  await onlyScores.check();
  const onlyThem = await history();
  assert(
    onlyThem.length > 0 && onlyThem.length < everything.length && onlyThem.every((t) => /^[+−]?\$/.test(t)),
    `Only scores lists the score changes alone (${onlyThem.join(' | ')})`,
  );
  assert((await page.locator('aside .now').count()) === 1, 'ticked, the 📜 Log keeps ● Now');
  // Closed with the tick on, a right-click on the bar's ↶ Undo opens it again with the tick off: the whole history.
  await page.keyboard.press('Escape');
  await onlyScores.waitFor({ state: 'detached' });
  await hostPanelIn(page).getByRole('button', { name: '↶ Undo', exact: true }).click({ button: 'right' });
  await onlyScores.waitFor();
  assert(!(await onlyScores.isChecked()), 'a right-click on ↶ Undo opens the 📜 Log with Only scores off');
  assert((await history()).length === everything.length, 'unticked, the 📜 Log lists everything again');
  // A score for several players opens (▸ 2 players): each one's part turns off and on alone.
  const total = async () => (await scores()).split(' ').reduce((n, t) => n + Number(t.replace('−', '-').replace(/[$,]/g, '')), 0);
  const pair = logRowsIn(logBox, { hasText: '+$100 × 2' }).first();
  await pair.getByRole('button', { name: '▸ 2 players' }).click();
  const parts = pair.getByRole('group', { name: 'Each player’s part' });
  await parts.waitFor();
  assert(
    (await pair.getByRole('button', { name: '▾ 2 players' }).getAttribute('aria-expanded')) === 'true' &&
      (await parts.getByRole('button', { name: '✕ Don’t count' }).count()) === 2,
    'a score for two players opens on each one’s part, each with ✕ Don’t count',
  );
  await parts.getByRole('button', { name: '✕ Don’t count' }).first().click();
  assert(
    (await total()) === 1000 && (await parts.getByRole('button', { name: '↩ Count again' }).count()) === 1,
    `✕ Don’t count on one part takes back only theirs (${await scores()})`,
  );
  // (Not an Undo step: Ctrl+Z undoes the step before it, the rename, and the part stays off. Ctrl+Shift+Z redoes it.)
  await page.keyboard.press('Control+z');
  assert(
    (await names()).startsWith('Player 1') && (await total()) === 1000 && (await parts.getByRole('button', { name: '↩ Count again' }).count()) === 1,
    `Ctrl+Z doesn’t touch a part not counted: it undoes the rename, the part stays off (${await names()}; ${await scores()})`,
  );
  await page.keyboard.press('Control+Shift+z');
  assert((await names()).startsWith('Alice') && (await total()) === 1000, `Ctrl+Shift+Z redoes the rename (${await names()}; ${await scores()})`);
  await parts.getByRole('button', { name: '↩ Count again' }).click();
  assert((await scores()) === '$300 $400 $400', `and its ↩ Count again brings it back (${await scores()})`);
  await pair.getByRole('button', { name: '▾ 2 players' }).click();
  await parts.waitFor({ state: 'detached' });
  // A row's right-click menu: headed by its own words (all the log shows), Undo to here, and for a score just that one.
  const award = page.locator('aside .item', { hasText: '+$100 × 2' }).first();
  await award.click({ button: 'right' });
  const logMenu = page.getByRole('menu');
  assert(
    (await logMenu.locator('.heading').innerText()) === (await award.locator('.words').innerText()),
    'a row’s menu is headed by its own words, nothing more',
  );
  const logItems = (await logMenu.getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    ['↶ Undo to here', '✕ Don’t count'].every((x) => logItems.includes(x)),
    `a score row's menu: ↶ Undo to here, ✕ Don’t count (${logItems.join(' | ')})`,
  );
  await logMenu.getByRole('menuitem', { name: '✕ Don’t count' }).click();
  assert(
    (await scores()) === '$300 $300 $300' && (await names()).startsWith('Alice') && (await award.innerText()).includes('not counted'),
    '✕ Don’t count takes back that award only, the steps after it stay, its row saying “not counted”',
  );
  await award.click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '↩ Count again' }).click();
  assert((await scores()) === '$300 $400 $400', 'and ↩ Count again brings it back');
  await page.keyboard.press('Escape');

  // ↷ Redo just this on an undone score: only it counts again, the ones undone before it stay undone. The undone rows
  // are in the order ↷ Redo brings them back (the next at the bottom), with their counts, so Ctrl+Z then Ctrl+Y bring
  // back the same score. (Four adjustments that add up to nothing: A +$10 Alice, B +$20 Player 2, C −$10 Alice, D −$20
  // Player 2.)
  // (Esc closed the log.)
  for (const [who, amount, deduct] of /** @type {const} */ ([
    ['1', '10', false],
    ['2', '20', false],
    ['1', '10', true],
    ['2', '20', true],
  ])) {
    await page.keyboard.press(who);
    await awardRowIn(page).locator('input').fill(amount);
    if (deduct) await takeButtonIn(page).click();
    else await awardRowIn(page).locator('input').press('Enter');
    // (On the line's round name, at its start: its middle can be a button, as the line's words change.)
    await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  }
  assert((await scores()) === '$300 $400 $400', `four adjustments that add up to nothing (${await scores()})`);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
  assert((await scores()) === '$310 $400 $400', `three of them undone (${await scores()})`);
  await page.keyboard.press('l');
  const logRow = (text) => page.locator('aside .item', { hasText: text });
  const undoneRows = async () =>
    Promise.all(
      (await page.locator('aside .item.redo').all()).map(
        async (r) =>
          `${(await r.locator('.words').innerText()).split(' (')[0]} ${await r.getByRole('button', { name: '↷ Redo to here' }).getAttribute('title')}`,
      ),
    );
  await logRow('−$10 (Alice)').click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '↷ Redo just this' }).click();
  assert(
    (await scores()) === '$300 $400 $400' && (await toast()).startsWith('Redid −$10 (Alice)'),
    `↷ Redo just this brings back only that score (${await scores()}, ${await toast()})`,
  );
  await page.keyboard.press('Control+z');
  assert(
    JSON.stringify(await undoneRows()) ===
      JSON.stringify(['−$20 Redo 3 steps, up to this one', '+$20 Redo 2 steps, up to this one', '−$10 Redo 1 step, up to this one']),
    `undone again, it's the next Redo: at the bottom, 1 step away (${(await undoneRows()).join(' | ')})`,
  );
  await page.keyboard.press('Control+Shift+z');
  assert((await scores()) === '$300 $400 $400' && (await toast()).startsWith('Redid −$10 (Alice)'), 'and Ctrl+Y brings back that same score');
  // The next one's own item is greyed: ↷ Redo brings it back anyway.
  await logRow('+$20 (Player 2)').click({ button: 'right' });
  const nextItem = page.getByRole('menu').getByRole('menuitem', { name: '↷ Redo just this' });
  const nextWhy = await nextItem.evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  assert(
    (await nextItem.isDisabled()) && nextWhy === 'It’s next: ↷ Redo brings it back' && !(await page.getByRole('menu').innerText()).includes('↩ Count again'),
    `the next undone score's ↷ Redo just this is greyed, saying why, and it has no ↩ Count again (${nextWhy})`,
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('Control+Shift+z');
  assert((await scores()) === '$300 $400 $400' && (await page.locator('aside .item.redo').count()) === 0, 'Ctrl+Y brings back the rest');
  await page.keyboard.press('Escape');

  // Esc on a clue with nothing scored and its answer not shown puts it back (a reflex Esc never uses a tile up).
  await tile(0).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(!(await isUsed(0)), 'Esc on a clue with nothing given and the answer hidden puts it back, still to play');
  // With the answer shown, Esc uses it up, and the toast says how to get it back.
  await page.waitForTimeout(1100);
  await tile(0).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('r');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(
    (await isUsed(0)) && (await toast()).startsWith('Category 1 $200 used up · Ctrl+Z or ↶ Reopen opens it again'),
    `with the answer shown, Esc uses the tile up, saying how to get it back (${await toast()})`,
  );
  // The toast goes as soon as another tile opens (put back with Esc, nothing given: no step).
  await page.waitForTimeout(1100);
  await tile(2).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  // (Well before the toast's own time is up, about 4 s.)
  await until(async () => (await toastsIn(page).filter({ hasText: 'used up' }).count()) === 0, { timeout: 1000, every: 100 });
  assert((await toastsIn(page).filter({ hasText: 'used up' }).count()) === 0, 'the “used up” toast goes once another tile opens');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(!(await isUsed(2)), 'that tile, put back with nothing given, is still to play');
  await page.waitForTimeout(1100);
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  await page.keyboard.press('Shift+Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(!(await isUsed(0)), 'Ctrl+Z opens it again; Shift+Esc puts it back');
  await page.waitForTimeout(1100);

  // ▦ Done ▶ board is a step: Ctrl+Z opens the clue again as it was (Alice's ✘ still hers), so a ✔ then switches it,
  // never stacks on it. ↶ Reopen does the same, as a step Ctrl+Z takes back.
  await tile(0).click();
  await page.waitForTimeout(1100);
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+Enter');
  assert((await scores()) === '$100 $400 $400', 'Alice ✘ on Category 1 $200');
  await flowButton(page, 'done', '▦ Done ▶ board').click();
  assert(await isUsed(0), '▦ Done ▶ board uses the tile up');
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Category 1'));
  assert(
    (await scores()) === '$100 $400 $400' && (await toast()).includes('Undid Category 1 $200 closed'),
    `Ctrl+Z after ▦ Done opens the clue again, Alice's ✘ still standing (${await scores()}, ${await toast()})`,
  );
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  assert((await scores()) === '$500 $400 $400', `✔ on the clue opened again switches Alice's ✘ (+$200, not $300) (${await scores()})`);
  await flowButton(page, 'done', '▦ Done ▶ board').click();
  await statusLineIn(page).getByRole('button', { name: '↶ Reopen Category 1 $200' }).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Category 1'));
  assert(
    (await toast()) === 'Category 1 $200 is open again, as it was: Alice keeps +$200',
    `↶ Reopen opens it again as it was, saying who keeps points (${await toast()})`,
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Category 1 for $200, played');
  assert(await isUsed(0), 'Ctrl+Z closes it again');
  // With another clue open, an Undo reaching that close only puts its tile back: the open clue's countdown and the
  // player picked on it stay.
  await page.waitForTimeout(1100);
  await tile(2).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('t');
  await page.locator('.tc .left').waitFor();
  await page.keyboard.press('2');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  assert(
    (await toast()).startsWith('Undid Category 1 $200 closed') && (await page.locator('.tc .left').count()) === 1 && (await selected()) === 1,
    `an Undo of another clue's close leaves the open clue's countdown and pick (${await toast()})`,
  );
  await page.keyboard.press('Control+Shift+z');
  await page.locator('.tc button[title="Hide the countdown"]').click();
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  assert(await isUsed(0), 'and its Redo marks that tile played again');

  // Another tile opened since (and put back): ↶ Reopen only puts it back on the board, and the panel's strip says who
  // keeps points and offers to take them back (no toast saying the same).
  await page.waitForTimeout(1100);
  await tile(2).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('Shift+Escape');
  await page.waitForFunction(() => /pick a tile|Who picks first/i.test(document.querySelector('.panel .status')?.textContent ?? ''));
  // (Clicked with the keys on a tile still to play: the status line names it until the click, so the button stays put.)
  await statusLineIn(page).getByRole('button', { name: '↶ Reopen Category 1 $200' }).click();
  await confirmStrip(page).getByText('Category 1 $200 is back on the board: Alice keeps +$200.').waitFor();
  assert(
    !(await isUsed(0)) && !(await toastsIn(page).allInnerTexts()).some((t) => t.includes('is back on the board')),
    `with another tile opened since, ↶ Reopen puts the tile back on the board, the strip saying who keeps points, no toast besides (${await toastsIn(page).allInnerTexts()})`,
  );
  await page.waitForTimeout(450);
  await confirmStrip(page).getByRole('button', { name: '↶ Take them back' }).click();
  assert((await scores()) === '$300 $400 $400', `↶ Take them back takes Alice's +$200 back (${await scores()})`);

  // Points given to the wrong player: Give to… in the 📜 Log row's ⋯ moves them, as one step Ctrl+Z takes back. Its ⋯
  // has the row's right-click menu, in its order: ↶ Undo to here, Give to (each other player), ✕ Don’t count.
  await page.keyboard.press('2');
  await awardRowIn(page).locator('input').fill('50');
  await awardRowIn(page).locator('input').press('Enter');
  await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  assert((await scores()) === '$300 $450 $400', `Player 2 +$50 (${await scores()})`);
  await page.keyboard.press('l');
  const wrongOne = logRowsIn(logIn(page), { hasText: '+$50 (Player 2)' }).first();
  await wrongOne.hover();
  await wrongOne.getByRole('button', { name: '⋯ More' }).click();
  const fixLines = (await menuLines(page)).slice(1).join(' | ');
  assert(
    /^↶ Undo to here( \(off\))? \| — \| Give to [^|]+ \| Give to Player 3 \| — \| ✕ Don’t count$/.test(fixLines),
    `a score's ⋯: ↶ Undo to here, Give to each other player, ✕ Don’t count, in that order (${fixLines})`,
  );
  await openMenu(page).getByRole('menuitem', { name: 'Give to Player 3' }).click();
  assert((await scores()) === '$300 $400 $450', `Give to Player 3 moves the points (${await scores()})`);
  assert((await history())[0].startsWith('+$50 (Player 2 → Player 3)'), `the history says so (${(await history())[0]})`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  assert((await scores()) === '$300 $450 $400' && (await toast()).startsWith('Undid +$50 (Player 2 → Player 3)'), 'Ctrl+Z gives them back');
  await page.keyboard.press('Control+Shift+z');
  assert((await scores()) === '$300 $400 $450', 'Ctrl+Y moves them again');
  // (Player 3 back at $400: a new change, so nothing is left to redo.)
  await page.keyboard.press('3');
  await awardRowIn(page).locator('input').fill('50');
  await takeButtonIn(page).click();
  await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  assert((await scores()) === '$300 $400 $400', `Player 3 back at $400 (${await scores()})`);

  // K covers the screen in any round, and the fixed bar's ⬛ Be right back shows it (filled, saying ▶ Back on).
  const brb = page.locator('.fixed .cover-toggle');
  assert(
    (await brb.getAttribute('aria-label')) === 'Be right back (K)' && (await brb.getAttribute('title')) === 'K: viewers see only your “Be right back” card',
    `the bar's ⬛ Be right back says what viewers will see (${await brb.getAttribute('title')})`,
  );
  await page.keyboard.press('k');
  assert(
    await page
      .getByRole('button', { name: 'Back on (K)', exact: true })
      .evaluate((e) => e.classList.contains('on') && (e.textContent ?? '').includes('Back on')),
    'K covers the screen on the board (the button says ▶ Back on)',
  );
  await page.keyboard.press('k');

  // Timer: +10 without restarting.
  await page.keyboard.press('t');
  await page.keyboard.press('Shift+T');
  assert(Number((await page.locator('.tc .left').innerText()).replace('s', '')) > 30, 'Shift+T adds 10 seconds to the countdown');
  await page.locator('.tc button[title="Hide the countdown"]').click();

  // Next: <round> ▶ with tiles left asks, with the focus on its Cancel: Enter presses Cancel, even with a player selected.
  await page.keyboard.press('2');
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await leaveAnswer(page).waitFor();
  await page.keyboard.press('Enter');
  assert(
    (await confirmStrip(page).count()) === 0 && (await scores()) === '$300 $400 $400',
    'while Next: <round> ▶ asks, Enter presses the focused Cancel (not Award)',
  );
  await page.keyboard.press('Escape');

  // The RPG's "Last:" line opens the history.
  await nextRound();
  await page.locator('.rh').waitFor();
  await page.keyboard.press('Numpad6');
  // (Taller for this: Last: is the first thing the box folds away when it's short, the 📜 Log having it.)
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.locator('.rh .last').click();
  assert((await history())[0] === 'Party east', "the RPG's Last: line opens the history, where the move is");
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 720 });
  // A player's sheet on the stage is for this round.
  await page.keyboard.press('Shift+I');
  await stageBoxIn(page).locator('.sheet').waitFor();

  // Board game: D, then Enter moves; Shift+N goes back a turn.
  await nextRound();
  await page.locator('.bh').waitFor();
  // (It fades out.)
  await stageBoxIn(page)
    .locator('.sheet')
    .waitFor({ state: 'detached', timeout: 3000 })
    .catch(() => {});
  assert((await stageBoxIn(page).locator('.sheet').count()) === 0, "a player's sheet doesn't follow into the next round");
  await page.keyboard.press('d');
  await page.waitForTimeout(250);
  // (The count isn't in the Steps box until the dice have landed on stream.)
  assert(!(await page.locator('.bh input[aria-label="Steps"]').inputValue()), 'the Steps box stays empty while the dice roll');
  await page.keyboard.press('Enter');
  assert(
    (await toast()).startsWith('Still rolling') && (await stageBoxIn(page).locator('.ov').count()) === 1,
    'Enter while the dice still roll waits for them',
  );
  await page.waitForFunction(() => Number(/** @type {HTMLInputElement | null} */ (document.querySelector('.bh input[aria-label="Steps"]'))?.value) > 0, null, {
    timeout: 8000,
  });
  const movedAt = Date.now();
  await page.keyboard.press('Enter');
  assert((await toast()).startsWith('Alice: Landed on'), 'Enter with nobody selected moves the rolled steps');
  // (While the piece is on its way the blue button says Moving… and N only says "Still moving"; and N within a second
  // of the Enter that moved only says what the button is now: HOST-UX-SPEC 3.2. So N waits for both.)
  await mainButton(page, /^Next turn ▶/).waitFor();
  await page.waitForTimeout(Math.max(0, movedAt + 1000 - Date.now()));
  await page.keyboard.press('n');
  assert(
    await until(async () => (await page.locator('.stage .turn-banner').innerText()).includes('Player 2')),
    "N, a second after the move, is the next turn: Player 2's",
  );
  // The turn box's 🎲 Roll reached with Tab, then Enter: it greys while the dice roll and the keys go back to the blue
  // button (Next turn ▶), but Enter still moves once they land (it doesn't press that button).
  const roll = page.locator('.bh [data-step]', { hasText: '🎲 Roll' });
  await roll.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.waitForFunction(() => document.activeElement?.matches('.bh [data-step]') && document.activeElement.textContent?.includes('🎲 Roll'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => Number(/** @type {HTMLInputElement | null} */ (document.querySelector('.bh input[aria-label="Steps"]'))?.value) > 0, null, {
    timeout: 8000,
  });
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: 'Player 2: Landed on' }).waitFor();
  assert(
    true,
    `🎲 Roll pressed with Enter (Tab there): Enter moves once the dice land (the keys were on ${await page.evaluate(() => document.activeElement?.textContent?.trim())})`,
  );
  await page.keyboard.press('Shift+N');
  assert((await page.locator('.stage .turn-banner').innerText()).includes('Alice'), 'Shift+N goes back a turn');

  // The Final: a player sitting out is a step; 1–9 and Shift+N move the spotlight; a score plate's menu judges.
  await page.waitForTimeout(450);
  await roundNavIn(page).locator('button').last().click();
  await page.waitForTimeout(450);
  await leaveAnswer(page)
    .click()
    .catch(() => {});
  await page.getByRole('button', { name: 'Start the round ▶' }).click();
  await page.locator('.title-card .round-name').waitFor({ state: 'detached' });
  await finalControlsIn(page).waitFor();
  await finalControlsIn(page).locator('.wagers input[data-plays]').nth(2).uncheck();
  assert((await finalControlsIn(page).locator('.wagers input[data-wager]').count()) === 2, 'a player ticked out on the wager screen loses their wager box');
  await page.keyboard.press('Control+z');
  assert((await finalControlsIn(page).locator('.wagers input[data-plays]:checked').count()) === 3, 'Ctrl+Z brings a player back into the Final');
  // A player added on the wager screen (👥 Players) plays it at once, as the round lets players at $0 play; Ctrl+Z takes
  // them out of both.
  await page.getByRole('button', { name: '👥 Players' }).click();
  await page.getByRole('dialog', { name: 'Players' }).getByRole('button', { name: '＋ Add player' }).click();
  await page.getByRole('dialog', { name: 'Players' }).getByRole('button', { name: 'Done' }).click();
  await finalControlsIn(page).locator('.wagers input[data-plays]:checked').nth(3).waitFor();
  assert(
    (await finalControlsIn(page).locator('.wagers .wrow.out').count()) === 0,
    'a player added on the wager screen (👥 Players) plays the Final at once (the round lets players at $0 play)',
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelectorAll('.fj .wagers .wrow').length === 3);
  assert((await finalControlsIn(page).locator('.wagers input[data-plays]:checked').count()) === 3, 'Ctrl+Z takes them out of the game and the Final');
  // ✎ Set the score… from a plate's menu (the Final has no score chips): what isn't a number is asked again, saying so;
  // "−$200" reads; and the wager row shows that score (not the $0 they can wager). (Forced: the plate is a button that's
  // off while nothing is done by clicking it, and its right-click menu still comes up.)
  const plate3 = stageBoxIn(page).locator('.plate', { hasText: 'Player 3' });
  // (The plates take their new places after the undo, a transform easing in: a forced click goes where the plate is
  // then, so wait for it to stand still first.)
  await page.waitForFunction(() => document.querySelectorAll('.stage-box .plate').length === 3);
  for (let was = '', i = 0; i < 40; i++) {
    const box = JSON.stringify(await plate3.boundingBox());
    if (box === was) break;
    was = box;
    await page.waitForTimeout(50);
  }
  await plate3.click({ button: 'right', force: true });
  await page.getByRole('menuitem', { name: '✎ Set the score…' }).click();
  const scoreAsk = page.getByRole('group', { name: 'Player 3’s score:' });
  await scoreAsk.getByRole('textbox').fill('abc');
  await scoreAsk.getByRole('textbox').press('Enter');
  await toastsIn(page, { hasText: '“abc” isn’t a number' }).waitFor();
  assert(
    (await scoreAsk.count()) === 1 && (await plate3.locator('.score').innerText()) === '$400',
    'Set the score with no number in it says so, and stays open (the score as it was)',
  );
  await scoreAsk.getByRole('textbox').fill('−$200');
  await scoreAsk.getByRole('textbox').press('Enter');
  await scoreAsk.waitFor({ state: 'detached' });
  await until(async () => (await plate3.locator('.score').innerText()) === '−$200', 'the plate counts to −$200');
  assert((await plate3.locator('.score').innerText()) === '−$200', 'a score typed as “−$200” reads (a symbol and a minus sign around the number)');
  const row3 = finalControlsIn(page).locator('.wagers .wrow', { hasText: 'Player 3' });
  const tip = () => row3.locator('input[data-wager]').getAttribute('title');
  const tip3 = await tip();
  assert(tip3 === 'Max $2,000 (their score, or $2,000 if they have less)', `the wager box of a player below 0 says they can wager up to $2,000 (${tip3})`);
  await page.getByLabel('Ignore the limit').check();
  const tip3off = await tip();
  assert(tip3off === 'No max now (their score: −$200)', `with the limits ignored, it says their real score in its tooltip (${tip3off})`);
  await page.getByLabel('Ignore the limit').uncheck();
  // (Back to $400 the same way, before the wagers.)
  await plate3.click({ button: 'right', force: true });
  await page.getByRole('menuitem', { name: '✎ Set the score…' }).click();
  await scoreAsk.getByRole('textbox').fill('400');
  await scoreAsk.getByRole('textbox').press('Enter');
  await scoreAsk.waitFor({ state: 'detached' });
  await until(async () => (await plate3.locator('.score').innerText()) === '$400', 'the plate counts to $400');
  assert((await plate3.locator('.score').innerText()) === '$400', 'and a plain number still sets it ($400)');
  // A wager past the most points is kept at the most, and its box says so (not a digit typed on past it).
  const wager1 = finalControlsIn(page).locator('.wagers input[data-wager]').first();
  await wager1.fill('1000000000000');
  await wager1.press('9');
  await toastsIn(page, { hasText: 'At most $1,000,000,000,000' }).waitFor();
  assert((await wager1.inputValue()) === '1000000000000', `a wager typed on past the most points shows the most in its box (${await wager1.inputValue()})`);
  for (let i = 0; i < 3; i++)
    await finalControlsIn(page)
      .locator('.wagers input[data-wager]')
      .nth(i)
      .fill(String((i + 1) * 100));
  // A wager already in is changed in its box: one step. In one window, where viewers see the 📜 Log, it names no amount
  // (the audience window, below, shows its full name: the old and the new amount).
  await finalControlsIn(page).locator('.wagers input[data-wager]').first().fill('150');
  await statusLineIn(page).click();
  await page.keyboard.press('l');
  const wagerSteps = await history();
  assert(
    /’s wager changed$/.test(wagerSteps[0]) && /’s wager set$/.test(wagerSteps[1]) && !wagerSteps.slice(0, 3).join().includes('$'),
    `a wager typed is a step, named with no amount in one window (${wagerSteps.slice(0, 2).join(' | ')})`,
  );
  await page.keyboard.press('Escape');
  // (The limits ignored for this Final: below, the reveals take a wager up to the most points. They stay so through it.)
  await page.getByLabel('Ignore the limit').check();
  await mainButton(page, 'Show question ▶').click();
  await mainButton(page, '👁 Reveal answer').click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(page);
  await mainButton(page, 'Start player reveals ▶').click();
  await page.locator('.spot').waitFor();
  const spot = () => page.locator('.spot-name').innerText();
  const order = await finalControlsIn(page).locator('.pl .name').allInnerTexts();
  // In the reveals a wager not shown yet can still be fixed in its row (a step); once shown, it's no longer a field.
  const firstRow = finalControlsIn(page).locator('.pl').first();
  const rowBox = firstRow.locator('input[data-reveal-wager]');
  // (One window: viewers see the panel, so the amount the host typed stays hidden until it's shown, as a phone's does.)
  assert(
    (await rowBox.inputValue()) === '' && (await rowBox.getAttribute('placeholder')) === 'hidden',
    'in the reveals a wager not shown yet is still a field, its amount hidden in one window (the host typed it)',
  );
  await rowBox.fill('120');
  await rowBox.press('Enter');
  assert((await rowBox.inputValue()) === '', 'one window: the wager just typed in the reveals goes out of sight too');
  await statusLineIn(page).click();
  await page.keyboard.press('l');
  const revealStep = (await history())[0];
  assert(
    /’s wager changed$/.test(revealStep) && !revealStep.includes('$'),
    `changing it in the reveals is a step too, with no amount in one window (${revealStep})`,
  );
  await page.keyboard.press('Escape');
  // Nor do ↶ Undo's and ↷ Redo's toasts say the amounts, there before Show wager.
  await page.keyboard.press('Control+z');
  const undid = await toastsIn(page, { hasText: 'Undid' }).innerText();
  assert(/’s wager changed/.test(undid) && !undid.includes('$'), `Ctrl+Z’s toast names no wager amount in one window (${undid})`);
  await page.keyboard.press('Control+Shift+z');
  const redid = await toastsIn(page, { hasText: 'Redid' }).innerText();
  assert(/’s wager changed/.test(redid) && !redid.includes('$'), `nor does Ctrl+Shift+Z’s (${redid})`);
  assert((await rowBox.inputValue()) === '', 'and the box stays hidden through them');
  // Already at the most points, a bigger one typed there puts the most back in the box (not the digits typed).
  await rowBox.fill('1000000000000');
  await rowBox.press('Enter');
  // (The wager screen's own "At most" gone first, so the one waited for is this box's.)
  await toastsIn(page, { hasText: 'At most' }).waitFor({ state: 'detached' });
  await rowBox.fill('10000000000009');
  await rowBox.press('Enter');
  await toastsIn(page, { hasText: 'At most $1,000,000,000,000' }).waitFor();
  assert(
    (await rowBox.inputValue()) === '',
    `in the reveals too, a wager past the most is the most, and the box goes back to hidden (${await rowBox.inputValue()})`,
  );
  await rowBox.fill('120');
  await rowBox.press('Enter');
  // (They're spotlit: their Show wager is the blue button's, the row's own slot left empty meanwhile.)
  assert(
    await firstRow.locator('button[aria-label^="Show wager"]').evaluate((b) => getComputedStyle(b).visibility === 'hidden'),
    'the spotlit row’s Show wager is empty while the blue button does it',
  );
  await mainButton(page, 'Show their wager ▶').click();
  await page.waitForFunction(() => document.querySelector('.spot-wager')?.textContent?.includes('120'));
  assert((await rowBox.count()) === 0, 'Show wager puts the changed wager on screen, and the field goes');
  await page.keyboard.press('3');
  assert((await spot()) === order[2], '3 spotlights the third player in the reveal order');
  // Screen readers hear the spotlight and the wager shown (on the stage and in the rows, not the status line).
  const said = () => page.evaluate(() => document.getElementById('live-region')?.dataset.said ?? '');
  await page.waitForFunction((n) => (document.getElementById('live-region')?.dataset.said ?? '').includes(`Spotlight: ${n}`), order[2]);
  await page.keyboard.press('n');
  await page.waitForFunction((n) => (document.getElementById('live-region')?.dataset.said ?? '').includes(`${n} wagered $`), order[2]);
  assert(true, `the spotlight and N's wager are said (“${await said()}”)`);
  await page.keyboard.press('Shift+N');
  assert((await spot()) === order[1], 'Shift+N spotlights the player before');
  await page.waitForFunction((n) => (document.getElementById('live-region')?.dataset.said ?? '').includes(`Spotlight: ${n}`), order[1]);
  assert(true, 'and says so');
  await stageBoxIn(page).locator('.plate', { hasText: order[0] }).click();
  assert((await spot()) === order[0], 'clicking a score plate spotlights that player');
  await stageBoxIn(page).locator('.plate', { hasText: order[0] }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: /✔ Right/ }).click();
  await page.locator('.spot-result').waitFor();
  assert((await page.locator('.spot-result').innerText()).includes('CORRECT'), "a plate's right-click menu judges the player");
  await page.waitForFunction((n) => (document.getElementById('live-region')?.dataset.said ?? '').includes(`${n} right, now $`), order[0]);
  assert(true, `and the judgment is said, with the new score (“${await said()}”)`);
  assert(await page.getByRole('button', { name: '↶ Undo' }).isEnabled(), '↶ Undo is there in the reveals too');
  await page.getByRole('button', { name: '↶ Undo' }).click();
  await page.locator('.spot-result').waitFor({ state: 'detached' });
  assert(true, 'and takes the judgment back');

  // Dual window: keys pressed in the audience window work on the host.
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  await aud.locator('.spot').waitFor();
  await aud.locator('.aud').click();
  await aud.keyboard.press('k');
  await page.waitForFunction(() => [...document.querySelectorAll('.panel .fixed button.on')].some((b) => b.textContent?.includes('Back on')));
  assert(true, 'K pressed in the audience window covers the screen');
  await aud.keyboard.press('k');
  await aud.keyboard.press('2');
  await page.waitForFunction((name) => document.querySelector('.spot-name')?.textContent === name, order[1]);
  assert(true, 'number keys from the audience window move the spotlight');
  // With the audience window the 📜 Log opens beside the host's view, not over the panel's buttons (the keys reach them).
  // Its room comes from the host's stage preview and info, not the panel: the panel keeps its width, and 📜 Log shows
  // pressed while it's open.
  const panelBox = () => page.locator('.play > .panel').boundingBox();
  const logBtn = hostPanelIn(page).locator('.fixed button', { hasText: '📜' });
  const panelWas = await panelBox();
  const stageWas = await page.locator('.play > .stage-area > .stage-box').boundingBox();
  await page.keyboard.press('l');
  await page.locator('aside[aria-label="Log"]').waitFor();
  await page.waitForTimeout(300);
  const [panelNow, stageNow, logAt] = [
    await panelBox(),
    await page.locator('.play > .stage-area > .stage-box').boundingBox(),
    await page.locator('aside[aria-label="Log"]').boundingBox(),
  ];
  assert(
    Math.abs(panelNow.width - panelWas.width) < 1 &&
      stageNow.width < stageWas.width - 100 &&
      logAt.y + logAt.height <= panelNow.y + 1 &&
      logAt.x >= stageNow.x + stageNow.width - 1,
    `two windows: the 📜 Log takes its room from the stage preview, beside it and above the panel, which keeps its width (panel ${panelWas.width} → ${panelNow.width}, preview ${stageWas.width} → ${stageNow.width})`,
  );
  assert((await logBtn.getAttribute('aria-pressed')) === 'true', '📜 Log shows pressed while the Log is open');
  const dualSteps = await history();
  assert(
    dualSteps.some((t) => /’s wager: \$100 → \$150$/.test(t)) &&
      dualSteps.some((t) => /’s wager: \$300$/.test(t)) &&
      dualSteps.some((t) => /’s wager: \$\d+ → \$120$/.test(t)),
    'with the audience window, the 📜 Log names the wager steps with their amounts (from what to what)',
  );
  const exitFree = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.panel .fixed button')].find((x) => x.textContent?.includes('🚪 Exit'));
    b?.scrollIntoView({ block: 'center' });
    const r = b?.getBoundingClientRect();
    const at = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!at && !!b?.contains(at);
  });
  assert(exitFree, 'with the audience window, the 📜 Log leaves 🚪 Exit in sight (it’s beside the panel, not over it)');
  await page.keyboard.press('l');
  await page.locator('aside[aria-label="Log"]').waitFor({ state: 'detached' });
  assert((await logBtn.getAttribute('aria-pressed')) === 'false', 'and not once it’s closed');
  await aud.close();

  // A player taken out in the round before the Final, back with ↶ Undo on its wager screen and out again with ↷ Redo:
  // they never join the Final on the way, so it isn't left waiting on a wager nobody can type.
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  p2.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
  await p2.goto(pathToFileURL(file).href);
  await addClassicRounds(p2);
  await playWithPlayers(p2, 3);
  await p2.getByRole('button', { name: 'Start game ▶' }).click();
  await p2.getByRole('button', { name: 'Skip intro' }).click();
  // Player 3 has $500 (enough to play the Final), then leaves.
  await p2.keyboard.press('3');
  await awardRowIn(p2).locator('input').fill('500');
  await awardRowIn(p2).locator('input').press('Enter');
  await p2.getByRole('button', { name: '👥 Players' }).click();
  await p2.getByRole('button', { name: 'Remove Player 3' }).click();
  await p2.locator('.modal .ask').getByRole('button', { name: 'Remove', exact: true }).click();
  await p2.getByRole('button', { name: 'Done', exact: true }).click();
  await p2.getByRole('dialog', { name: 'Players' }).waitFor({ state: 'detached' });
  await p2.waitForTimeout(450);
  await roundNavIn(p2).locator('button').last().click();
  // (Its answer takes no click in its first 400 ms.)
  await leaveAnswer(p2).waitFor();
  await p2.waitForTimeout(450);
  await leaveAnswer(p2).click();
  await p2.getByRole('button', { name: 'Start the round ▶' }).click();
  await finalControlsIn(p2).locator('.wagers').waitFor();
  const wrows = finalControlsIn(p2).locator('.wagers .wrow');
  const wagerBoxes = finalControlsIn(p2).locator('.wagers input[data-wager]');
  assert((await wrows.count()) === 2 && (await wagerBoxes.count()) === 2, 'the Final has the two players left');
  await p2.getByRole('button', { name: '↶ Undo' }).click();
  await p2.waitForFunction(() => document.querySelectorAll('.fj .wagers .wrow').length === 3);
  assert(
    (await wagerBoxes.count()) === 2 && (await wrows.filter({ hasText: 'Player 3' }).locator('input[data-wager]').count()) === 0,
    '↶ Undo on the wager screen brings Player 3 back into the game, not into the Final',
  );
  await p2.getByRole('button', { name: '↷ Redo' }).click();
  await p2.waitForFunction(() => document.querySelectorAll('.fj .wagers .wrow').length === 2);
  // (Players 1 and 2 at $0 can wager up to $2,000: their wagers are still to come. The blue Show question ▶ is never
  // greyed: what waits is the wager screen's own “Waiting on …” line, and it names only them.)
  const waitLine = finalControlsIn(p2).locator('.row .muted', { hasText: /^Waiting on/ });
  assert(
    (await mainButton(p2, 'Show question ▶').isEnabled()) &&
      (await wagerBoxes.count()) === 2 &&
      (await waitLine.innerText()) === 'Waiting on Player 1 & Player 2',
    `↷ Redo takes them out again, and Show question ▶ is there to press (nothing waits on Player 3: ${await waitLine.innerText()})`,
  );
  await ctx2.close();

  // ---------- A 💰 Everyone wagers tile: its steps, and its close undone, redone and opened again ----------
  const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', (e) => errors.push(e.message));
  p3.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
  await p3.goto(pathToFileURL(file).href);
  await openGameFile(p3, gameJson(wagerTileGame()));
  await p3.getByText(/^Opened “/).waitFor();
  await editorReady(p3);
  await p3.getByRole('button', { name: '▶ Play' }).click();
  await startNewGame(p3);
  const board3 = boardIn(stageBoxIn(p3));
  const wagerTile = board3.locator('.tile[data-cat="0"][data-row="0"]');
  const fc3 = finalControlsIn(p3);
  const rows3 = fc3.locator('.pl');
  const played3 = () => wagerTile.evaluate((e) => e.classList.contains('used'));
  // (The stage's plates: the host panel has no player rows during the reveals.)
  const scores3 = async () => (await stageBoxIn(p3).locator('.plate .score').allInnerTexts()).map((t) => t.trim()).join(' ');
  const scoresAre = async (/** @type {string} */ want, /** @type {string} */ what) =>
    assert(await until(async () => (await scores3()) === want, { timeout: 10_000 }), `${what} (${await scores3()})`);
  const said3 = (/** @type {string} */ words) => toastsIn(p3, { hasText: words }).first().waitFor();
  const keysBack3 = () => statusLineIn(p3).click({ position: { x: 4, y: 4 } });
  await wagerTile.click();
  for (const [id, n] of Object.entries({ p1: 100, p2: 200, p3: 300 })) await fc3.locator(`input[data-wager="${id}"]`).fill(String(n));
  await fc3.locator('[data-wagers-in]').waitFor();
  for (const label of ['Show question ▶', '👁 Reveal answer', 'Start player reveals ▶']) await mainButton(p3, label).click();
  for (const name of ['✔ Right: Ann', '✘ Wrong: Bob', '✔ Right: Cat']) await rows3.getByRole('button', { name }).click();
  const closeIt = async () => {
    await until(() => flowIs(p3, '▦ Done ▶ board'), { timeout: 10_000, what: 'everyone judged: ▦ Done ▶ board' });
    await mainButton(p3).click();
    await board3.waitFor();
  };
  await closeIt();
  assert(await played3(), 'a wager tile played through to ▦ Done ▶ board is used up');
  await scoresAre('$100 −$200 $300', 'each player’s wager won or lost');
  await keysBack3();
  await p3.keyboard.press('l');
  await logRowsIn(logIn(p3)).first().waitFor();
  const steps3 = await logRowsIn(logIn(p3)).locator('.words').allInnerTexts();
  assert(
    steps3[0] === 'Memes $200 closed' &&
      ['Wagers locked, question shown', 'Answer shown', 'Reveals started'].every((t) => steps3.includes(t)) &&
      steps3.filter((t) => t.includes('Memes $200')).length === 4 &&
      !steps3.some((t) => /final/i.test(t)),
    `the 📜 Log has its steps and three verdicts by the tile's name, never “Final” (${steps3.join(' | ')})`,
  );
  await p3.keyboard.press('Escape');
  await logIn(p3).waitFor({ state: 'detached' });
  await keysBack3();
  await p3.keyboard.press('Control+z');
  await rows3.first().waitFor();
  await said3('Undid Memes $200 closed');
  await scoresAre('$100 −$200 $300', 'Ctrl+Z on its close: its reveals again, the verdicts standing');
  await p3.keyboard.press('Control+Shift+z');
  await board3.waitFor();
  assert(await played3(), 'Ctrl+Shift+Z closes it again');
  await statusLineIn(p3).getByRole('button', { name: '↶ Reopen Memes $200' }).click();
  await rows3.first().waitFor();
  await said3('Memes $200 is open again, as it was: Ann keeps +$100, Bob keeps −$200, Cat keeps +$300');
  assert(true, '↶ Reopen opens it at its reveals, saying who keeps points');
  await rows3.getByRole('button', { name: '✔ Right: Bob' }).click();
  await scoresAre('$100 $200 $300', 'Bob’s ✘ switched to ✔ there: +$200, not a second verdict on top');
  await keysBack3();
  await p3.keyboard.press('Control+z');
  await scoresAre('$100 −$200 $300', 'Ctrl+Z takes the switch back');
  await p3.keyboard.press('Control+z');
  await board3.waitFor();
  assert(await played3(), 'and once more takes ↶ Reopen back: the board, the tile played');
  await ctx3.close();

  assert(!dialogs.length, 'no browser dialogs' + (dialogs.length ? ': ' + dialogs.join(' | ') : ''));
  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Play history E2E passed.');
} catch (e) {
  await failureShots('playhistory', page);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
