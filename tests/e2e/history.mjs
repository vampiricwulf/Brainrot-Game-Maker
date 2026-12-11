// The editor's one undo history: Ctrl+Z / Ctrl+Y go where each change is (and say so), a text box's own undo comes
// first, the 🕘 History tab jumps anywhere (asking first when it's far), deleting needs no confirm, a change that
// drops undone steps says so (its ↶ Undo brings them back, kept over a reload), removed and
// replaced files come back, the history survives a reload, a game opened starts afresh, and changes made while
// hosting are steps too.
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import {
  appFile,
  failureShots,
  addClassicRounds,
  answerAsk,
  answerReplace,
  dragBy,
  openGameFile,
  assert,
  launchChromium,
  playWithPlayers,
  roundTabsIn,
  startNewGame,
  toastsIn,
  resultsPath,
  keepAndLeave,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// (A step's 📋 Copy step name, read back.)
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
/** Browser dialogs (none should show: deleting offers Undo instead of asking). */
const dialogs = [];
page.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));

/** A small solid-color PNG. */
function png(r, g, b, w = 40, h = 24) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const x of buf) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([r, g, b], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const notice = page.locator('.history-notice');
const historyTab = page.locator('nav').getByRole('button', { name: /🕘 History/ });
const header = page.locator('.editor > header');
const catName = (i) => page.locator('.cat textarea').nth(i);
/** Somewhere that isn't a field, so Ctrl+Z goes to the history. */
const clickAway = () => page.locator('main').click({ position: { x: 4, y: 4 } });
const key = async (k) => {
  await page.keyboard.press(k);
  await page.waitForTimeout(250);
};
const reload = async () => {
  // The autosave (draft and history) is written a moment after the last change.
  await page.waitForTimeout(900);
  await page.reload();
  await page.getByRole('button', { name: 'Open…' }).waitFor();
  await page.waitForTimeout(600);
};
const imageWidth = () =>
  page.locator('.card img').evaluate((i) => new Promise((r) => (i.complete && i.naturalWidth ? r(i.naturalWidth) : (i.onload = () => r(i.naturalWidth)))));

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await page.waitForTimeout(400);

  // ---------- Undo and redo go where each change is ----------
  await catName(0).fill('Memes');
  await clickAway();
  // Memes, $400 (tiles run across the board, a row at a time).
  const memes400 = page.locator('.tile').nth(6);
  await memes400.click();
  const clue = page.getByRole('dialog', { name: 'Edit clue' });
  await page.getByPlaceholder('Type the question…').fill('Who is Pepe?');
  await clue.getByRole('button', { name: '🅣 Text' }).click();
  await clue.getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Round name').fill('Round of memes');
  await page.getByRole('button', { name: '🔊 Sounds' }).click();
  await page.waitForTimeout(300);
  assert(
    (await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title')) === 'Undo: Renamed round “Round of memes” (Ctrl+Z)',
    '↶ names the step it undoes',
  );

  await key('Control+z');
  assert((await page.locator('nav button.round-tab.active').innerText()).includes('Jeopardy!'), 'undoing the round name goes back to the round');
  assert((await notice.innerText()).startsWith('↶ Undid Renamed round “Round of memes”'), `and says what it undid (${await notice.innerText()})`);
  await key('Control+z');
  assert(await clue.isVisible(), 'undoing the text box opens its clue');
  assert(
    (await clue.locator('header').innerText()).includes('Memes') &&
      (await clue.locator('.value').innerText()) === '$400' &&
      (await clue.getByRole('tab', { name: 'Question slide' }).getAttribute('aria-selected')) === 'true',
    'the right clue, on its question side',
  );
  assert((await clue.locator('.layers .row').count()) === 1, 'with the text box gone (only the question is left)');
  assert((await toastsIn(page).innerText()).includes('↶ Undid Added text box'), 'and a toast over the window names it (the note would be under it)');
  await key('Control+z');
  assert((await page.getByPlaceholder('Type the question…').inputValue()) === '', 'the next Ctrl+Z takes the question back');
  await page.keyboard.press('Control+z');
  await page.locator('.cat.flash').waitFor({ timeout: 2000 });
  assert(!(await clue.isVisible()) && (await catName(0).inputValue()) === 'Category 1', 'undoing the category name closes the clue and flashes the category');
  for (let i = 0; i < 4; i++) await key('Control+y');
  assert(
    (await catName(0).inputValue()) === 'Memes' && (await page.getByLabel('Round name').inputValue()) === 'Round of memes',
    'Ctrl+Y four times redoes it all',
  );
  await memes400.click();
  assert(
    (await clue.locator('.layers-box .row').count()) === 2 && (await page.getByPlaceholder('Type the question…').inputValue()) === 'Who is Pepe?',
    'question and text box are back',
  );
  await clue.getByRole('button', { name: 'Done' }).click();

  // ---------- A text box's own undo first, then the history ----------
  await catName(1).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' abc def', { delay: 20 });
  await page.keyboard.press('Control+z');
  const partly = await catName(1).inputValue();
  assert(partly !== 'Category 2 abc def' && partly.startsWith('Category 2'), `Ctrl+Z in a box with typing of its own is the box's own (${partly})`);
  for (let i = 0; i < 8 && (await catName(1).inputValue()) !== 'Category 2'; i++) await page.keyboard.press('Control+z');
  assert((await catName(1).inputValue()) === 'Category 2', 'until the box is back as it was');
  await key('Control+z');
  assert((await page.getByLabel('Round name').inputValue()) === 'Jeopardy!', 'then Ctrl+Z goes on through the history');
  await key('Control+y');

  // ---------- Deleting needs no confirm ----------
  await page.locator('.cat').nth(3).getByRole('button', { name: 'More for category 4' }).click();
  await page.getByRole('menuitem', { name: '🗑 Delete category' }).click();
  await page.waitForTimeout(200);
  assert(
    (await page.locator('.cat').count()) === 5 && (await notice.innerText()).startsWith('Deleted category “Category 4”'),
    'deleting a category is done at once, with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await page.waitForTimeout(250);
  assert(
    (await page.locator('.cat').count()) === 6 && (await page.locator('.cat textarea').nth(3).inputValue()) === 'Category 4',
    'and its ↶ Undo puts it back in place',
  );

  // ---------- The History tab ----------
  // A right-click on the header's ↶ Undo opens it, as on the game screen.
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click({ button: 'right' });
  await page.locator('.hist').waitFor({ timeout: 3000 });
  assert(true, 'a right-click on ↶ Undo opens 🕘 History');
  const rows = page.locator('.hist .hr');
  assert((await page.locator('.hist .head').count()) >= 1, 'steps are grouped under the minute they were made');
  assert(
    (await rows.first().innerText()).includes('Deleted category “Category 4”') && (await page.locator('.hist .hr.undone').count()) === 1,
    'the step just undone is on top, dimmed',
  );
  assert((await page.locator('.hist .hr.current').innerText()).includes('Renamed round “Round of memes”'), 'below ● Now, the latest step');
  const nowMarks = async () => (await page.locator('.hist .now').count()) + (await page.locator('.hist .pill', { hasText: 'Now' }).count());
  assert((await nowMarks()) === 1, `one Now mark after an undo: the ● Now line, no Now pill under it too (${await nowMarks()})`);
  await page.locator('.hist .hr.origin .pick').click();
  await page.waitForTimeout(250);
  assert((await roundTabsIn(page).count()) === 0, 'the first row undoes everything, back to the new game');
  assert((await page.locator('.hist .hr.undone').count()) === (await rows.count()) - 1, 'every step shows as undone, above ● Now');
  assert((await nowMarks()) === 1, `and one at the start of the history (${await nowMarks()})`);
  await rows.nth(1).locator('.pick').click();
  await page.waitForTimeout(250);
  assert((await roundTabsIn(page).count()) === 2 && (await page.locator('.hist .hr.undone').count()) === 1, 'a row redoes everything up to it');
  // A screen reader hears it, and an undo or redo made here (only ● Now moves on screen).
  const saidHas = (re) => page.waitForFunction((src) => new RegExp(src).test(document.getElementById('live-region')?.dataset.said ?? ''), re.source);
  await saidHas(/Back to the start of the history\. Now just after “Renamed round “Round of memes””\.$/);
  assert(true, 'jumps from the list are said (“Back to the start of the history”, “Now just after …”)');
  await rows.nth(1).locator('.pick').focus();
  await key('Control+z');
  await saidHas(/^Undid Renamed round “Round of memes”\.$/);
  assert(true, 'and so is Ctrl+Z on the History tab');
  await key('Control+y');
  await saidHas(/^Redid Renamed round “Round of memes”\.$/);
  // A step's right-click menu: what a click on it and its Go there › do, and copying its name.
  await rows.nth(0).click({ button: 'right' });
  const stepItems = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    ['↷ Redo to here', 'Go there ›', '📋 Copy step name'].every((x) => stepItems.includes(x)),
    `an undone step's menu redoes up to it, goes there and copies its name (${stepItems.join(' | ')})`,
  );
  await page.getByRole('menuitem', { name: '📋 Copy step name' }).click();
  await toastsIn(page, { hasText: 'Copied the step’s name' }).waitFor();
  assert((await page.evaluate(() => navigator.clipboard.readText())) === 'Deleted category “Category 4”', '📋 Copy step name copies its name');
  await rows.nth(1).click({ button: 'right' });
  assert(await page.getByRole('menuitem', { name: '↶ Undo to here' }).isDisabled(), 'the step the game is at: Undo to here is greyed');
  await page.keyboard.press('Escape');
  await rows.nth(2).click({ button: 'right' });
  await page.getByRole('menuitem', { name: '↶ Undo to here' }).click();
  await page.waitForTimeout(250);
  assert((await page.locator('.hist .hr.undone').count()) === 2, 'a done step’s menu goes back to just after it');
  await key('Control+y');
  await page.waitForFunction(() => document.querySelectorAll('.hist .hr.undone').length === 1, null, { timeout: 3000 });
  // The filter shows only the steps whose names (or places) have its words.
  const allSteps = await page.locator('.hist .hr:not(.origin)').count();
  const filter = page.getByLabel('Filter the steps');
  await filter.fill('category');
  const shownSteps = await page.locator('.hist .hr:not(.origin) .lb').allInnerTexts();
  assert(
    shownSteps.length > 0 && shownSteps.length < allSteps && shownSteps.every((t) => /category/i.test(t)),
    `the filter shows only the matching steps (${shownSteps.length} of ${allSteps})`,
  );
  assert((await page.locator('.hist .filter [role="status"]').innerText()) === `${shownSteps.length} of ${allSteps} steps`, 'and says how many');
  await filter.press('ArrowDown');
  assert(
    await page
      .locator('.hist .hr:not(.origin) .pick')
      .first()
      .evaluate((el) => el === document.activeElement),
    '↓ from the filter goes to the first step shown',
  );
  await filter.fill('no such step anywhere');
  assert((await page.locator('.hist .filter [role="status"]').innerText()) === 'No steps match', 'a filter that matches nothing says so');
  await filter.press('Escape');
  assert((await filter.inputValue()) === '' && (await page.locator('.hist .hr:not(.origin)').count()) === allSteps, 'Esc clears it: every step is back');
  // The list is one Tab stop (the step the game is at), however many steps it has: ↑/↓ move between them.
  assert(
    (await page.locator('.hist .pick[tabindex="0"]').count()) === 1 && (await rows.nth(1).locator('.pick').getAttribute('tabindex')) === '0',
    'the list is one Tab stop, on the step the game is at',
  );
  await rows.nth(1).locator('.pick').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  assert(
    await rows
      .nth(1)
      .locator('.pick')
      .evaluate((el) => el === document.activeElement),
    '↑/↓ move between the steps',
  );
  await page.keyboard.press('ArrowUp');
  const ring = await rows
    .nth(0)
    .locator('.pick')
    .evaluate((el) => el === document.activeElement && getComputedStyle(el).outlineStyle);
  assert(ring === 'solid', `a step ↑/↓ moves to shows the focus ring (${ring})`);
  await page.keyboard.press('ArrowDown');
  // G (Go there) shows the place, and the focus goes there too, not to the page.
  await page.keyboard.press('g');
  await page.waitForTimeout(400);
  assert(!(await page.locator('.hist').count()) && (await page.locator('nav button.round-tab.active').count()) === 1, 'Go there shows the round it changed');
  await page
    .waitForFunction(() => !!document.activeElement && document.activeElement !== document.body && !!document.activeElement.closest('main, nav'), null, {
      timeout: 3000,
    })
    .catch(() => {});
  assert(
    await page.evaluate(() => !!document.activeElement && document.activeElement !== document.body && !!document.activeElement.closest('main, nav')),
    'and the focus is there, not on the page',
  );

  // ---------- One step on its own: ↷ Redo just this, ↶ Undo just this ----------
  const was = await Promise.all([1, 2, 3].map((i) => catName(i).inputValue()));
  for (const [i, t] of ['Alpha', 'Beta', 'Gamma'].entries()) {
    await catName(i + 1).fill(t);
    await clickAway();
  }
  await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) await key('Control+z');
  await historyTab.click();
  const undoneText = () => page.locator('.hist .hr.undone .lb').allInnerTexts();
  const label = (t) => `Renamed category “${t}”`;
  assert(
    JSON.stringify(await undoneText()) === JSON.stringify(['Gamma', 'Beta', 'Alpha'].map(label)),
    `three renames undone (${(await undoneText()).join(' | ')})`,
  );
  const justItem = (name) => page.getByRole('menu').getByRole('menuitem', { name });
  /** A menu item's line under it (what a screen reader reads with it). */
  const detailOf = (item) => item.evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  await rows.nth(0).click({ button: 'right' });
  assert(!(await justItem('↷ Redo just this').isDisabled()), 'an undone step that depends on none undone before it: ↷ Redo just this');
  await justItem('↷ Redo just this').click();
  await page.waitForTimeout(250);
  assert(
    JSON.stringify(await undoneText()) === JSON.stringify(['Beta', 'Alpha'].map(label)) &&
      (await page.locator('.hist .hr.current').innerText()).includes(label('Gamma')),
    `↷ Redo just this brings back only that step, now under ● Now; the two undone before it stay undone (${(await undoneText()).join(' | ')})`,
  );
  await saidHas(/Redid “Renamed category “Gamma”” on its own\.$/);
  // Ctrl+Y goes on with the oldest still undone; the next one's own item says Redo brings it back.
  await clickAway();
  await key('Control+y');
  assert(
    (await page.locator('.hist .hr.current').innerText()).includes(label('Alpha')) && JSON.stringify(await undoneText()) === JSON.stringify([label('Beta')]),
    'Ctrl+Y then redoes the oldest undone step',
  );
  await rows.nth(0).click({ button: 'right' });
  const nextOne = justItem('↷ Redo just this');
  assert(
    (await nextOne.isDisabled()) && (await detailOf(nextOne)) === 'It’s next: ↷ Redo brings it back',
    `the next undone step's ↷ Redo just this is greyed, saying why (${await detailOf(nextOne)})`,
  );
  await page.keyboard.press('Escape');
  // ↶ Undo just this on an older step: it goes, the newer ones stay. U on a step does it too, R brings one back.
  const rowOf = (t) => page.locator('.hist .hr', { hasText: label(t) });
  await rowOf('Gamma').click({ button: 'right' });
  await justItem('↶ Undo just this').click();
  await page.waitForTimeout(250);
  assert(
    JSON.stringify(await undoneText()) === JSON.stringify(['Beta', 'Gamma'].map(label)) &&
      (await page.locator('.hist .hr.current').innerText()).includes(label('Alpha')),
    `↶ Undo just this takes back only that step: it's the next undone one, the step after it stays (${(await undoneText()).join(' | ')})`,
  );
  /** The focus is on that step's own row (it moved to the other side of ● Now, the keys go on from there). */
  const focusOn = (t) =>
    rowOf(t)
      .locator('.pick')
      .evaluate((b) => b === document.activeElement);
  await rowOf('Beta').locator('.pick').focus();
  await page.keyboard.press('r');
  await page.waitForTimeout(250);
  assert(await focusOn('Beta'), 'after R the focus stays on the step brought back');
  await rowOf('Alpha').locator('.pick').focus();
  await page.keyboard.press('u');
  await page.waitForTimeout(250);
  assert(await focusOn('Alpha'), 'after U the focus stays on the step taken back');
  assert(
    JSON.stringify(await undoneText()) === JSON.stringify(['Gamma', 'Alpha'].map(label)) &&
      (await page.locator('.hist .hr.current').innerText()).includes(label('Beta')),
    `R on an undone step redoes just it, U on a done one undoes just it (${(await undoneText()).join(' | ')})`,
  );
  // Kept over a reload, and the game is what the list says.
  const order = await page.locator('.hist .hr .lb').allInnerTexts();
  await reload();
  await historyTab.click();
  assert(JSON.stringify(await page.locator('.hist .hr .lb').allInnerTexts()) === JSON.stringify(order), 'after a reload the steps keep their new order');
  await page.locator('.hist .hr.current .gobtn').click();
  await page.waitForTimeout(300);
  const nowNames = await Promise.all([1, 2, 3].map((i) => catName(i).inputValue()));
  assert(JSON.stringify(nowNames) === JSON.stringify([was[0], 'Beta', was[2]]), `only Beta's rename is in the game (${nowNames.join(', ')})`);
  for (let i = 0; i < 2; i++) await key('Control+y');
  // A name with no spaces in the line under the item (it names the other step) wraps inside the menu: no sideways scroll.
  const long = 'W'.repeat(40);
  const nameWas = await catName(1).inputValue();
  await catName(1).fill(long);
  await clickAway();
  // (Apart, so the second isn't joined to the first as typing on.)
  await page.waitForTimeout(1600);
  await catName(1).fill('Short');
  await clickAway();
  await page.waitForTimeout(300);
  await key('Control+z');
  await key('Control+z');
  await historyTab.click();
  await rowOf('Short').click({ button: 'right' });
  const longWhy = justItem('↷ Redo just this');
  const fits = await page.getByRole('menu').evaluate((m) => m.scrollWidth <= m.clientWidth && m.getBoundingClientRect().right <= innerWidth);
  assert(
    (await longWhy.isDisabled()) && (await detailOf(longWhy)).includes(long.slice(0, 39)) && fits,
    `a long name in the item's second line wraps in the menu (${await detailOf(longWhy)})`,
  );
  await page.keyboard.press('Escape');
  await key('Control+y');
  await key('Control+y');
  await page.locator('.hist .hr.current .gobtn').click();
  await page.waitForTimeout(300);
  assert((await catName(1).inputValue()) === 'Short', 'both renames redone');
  await catName(1).fill(nameWas);
  await clickAway();

  // ＋ Add round is a step of its own: a name and a field typed right after it are steps too, so one Ctrl+Z never
  // takes the whole new round.
  const roundCount = await roundTabsIn(page).count();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
  await page.locator('[data-round-name]:focus').waitFor();
  await page.keyboard.type('The Big Finish');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Cats');
  await clickAway();
  await key('Control+z');
  assert(
    (await roundTabsIn(page).count()) === roundCount + 1 &&
      (await page.getByLabel('Round name').inputValue()) === 'The Big Finish' &&
      !(await page.locator('[data-field="final-category"]').inputValue()),
    `one Ctrl+Z right after adding a Final and typing its name and category takes back only the category (${await notice.innerText()})`,
  );
  // A step that depends on one undone before it (the new round's name, on the round added): its ↷ Redo just this is
  // greyed, naming that step; the added round's ↶ Undo just this, the same the other way.
  await key('Control+z');
  await key('Control+z');
  await historyTab.click();
  await page.locator('.hist .hr', { hasText: 'Renamed round “The Big Finish”' }).click({ button: 'right' });
  const dependent = page.getByRole('menu').getByRole('menuitem', { name: '↷ Redo just this' });
  const why = await dependent.evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  assert(
    (await dependent.isDisabled()) && /^It depends on “Added round “.*”, undone before it: use ↷ Redo to here$/.test(why),
    `a step that depends on one undone before it can't be redone on its own, and says on which (${why})`,
  );
  await page.keyboard.press('Escape');
  await key('Control+y');
  await key('Control+y');
  await page.locator('.hist .hr', { hasText: 'Added round “Final round 2”' }).click({ button: 'right' });
  const held = page.getByRole('menu').getByRole('menuitem', { name: '↶ Undo just this' });
  const heldWhy = await held.evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  assert(
    (await held.isDisabled()) && heldWhy === '“Renamed round “The Big Finish””, made after it, depends on it: use ↶ Undo to here',
    `and a step a later one depends on can't be undone on its own (${heldWhy})`,
  );
  await page.keyboard.press('Escape');
  await roundTabsIn(page).last().click();

  // ---------- RPG screens ----------
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /RPG/ }).click();
  await page.getByRole('button', { name: 'Add a screen at column 2, row 1' }).click();
  await page.getByRole('button', { name: 'Add a screen at column 3, row 1' }).click();
  await page.getByRole('button', { name: 'Move down', exact: true }).click();
  // (A click's changes are a step after a pause.)
  await page.waitForTimeout(900);
  const moved = await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(moved.startsWith('Undo: Moved screen “Screen C1” to C2'), `moving a screen names where it went (${moved})`);
  await page.getByRole('button', { name: '🗑 Delete screen', exact: true }).click();
  await page.waitForTimeout(200);
  assert(
    (await notice.innerText()).startsWith('Deleted screen “Screen C1”') && !(await page.locator('.cell.screen.sel').count()),
    'deleting a screen is done at once, with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await page.waitForTimeout(250);
  assert((await page.locator('.cell.screen.sel').getAttribute('aria-label')) === 'Screen Screen C1', 'its ↶ Undo brings it back, selected');
  // Screens drag on the grid: to an empty cell, or onto another screen to swap them (the 🏁 goes with its screen).
  const screenAt = (c, r) => page.locator(`.grid-map [data-cell="${c},${r}"]`).getAttribute('aria-label');
  const undoTitle = () => header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  await dragBy(page, page.getByRole('button', { name: 'Screen Screen C1' }), page.getByRole('button', { name: 'Add a screen at column 4, row 1' }));
  assert(
    (await screenAt(3, 0)) === 'Screen Screen C1' && (await undoTitle()).startsWith('Undo: Moved screen “Screen C1” to D1'),
    'a screen dragged to an empty cell moves there, one step',
  );
  await dragBy(page, page.getByRole('button', { name: 'Screen Start' }), page.getByRole('button', { name: 'Screen Screen B1' }));
  const swapped = (await screenAt(1, 0)) === 'Screen Start' && (await screenAt(0, 0)) === 'Screen Screen B1';
  assert(swapped && (await page.locator('[data-cell="1,0"] .start').count()) === 1, 'a screen dropped on another swaps them, and the start goes with it');
  assert((await undoTitle()).startsWith('Undo: Swapped screens “Start” and “Screen B1”'), `a swap is one step (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(250);
  assert((await screenAt(0, 0)) === 'Screen Start' && (await notice.innerText()).startsWith('↶ Undid Swapped screens'), 'Ctrl+Z swaps them back');
  // Delete deletes the selected screen (no question asked), and Ctrl+Z brings it back selected.
  await page.getByRole('button', { name: 'Screen Screen C1' }).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  assert(
    !(await page.getByRole('button', { name: 'Screen Screen C1' }).count()) &&
      (await notice.innerText()).startsWith('Deleted screen “Screen C1”') &&
      !dialogs.length,
    'the Delete key deletes the selected screen, with a note',
  );
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(250);
  assert((await page.locator('.cell.screen.sel').getAttribute('aria-label')) === 'Screen Screen C1', 'Ctrl+Z brings it back, selected');

  // A map's tab has the round tabs' keys, and they never reach the selected screen.
  const mapTabs = page.getByRole('tablist', { name: 'Maps' }).getByRole('tab');
  const mapNames = async () => (await mapTabs.allInnerTexts()).map((t) => t.replace(/^\S+\s/, '').trim()).join('|');
  const screens = await page.locator('.cell.screen').count();
  await page.getByRole('button', { name: '＋ Add map' }).click();
  await mapTabs.first().click();
  await page.getByRole('button', { name: 'Screen Screen C1' }).click();
  await mapTabs.first().focus();
  await key('Control+d');
  assert((await mapNames()) === 'Overworld|Overworld (copy)|Area 1', `Ctrl+D on a map's tab duplicates the map (${await mapNames()})`);
  await mapTabs.nth(1).focus();
  await key('Alt+ArrowRight');
  assert((await mapNames()) === 'Overworld|Area 1|Overworld (copy)', 'Alt+→ moves it later');
  await mapTabs.nth(2).focus();
  await key('Delete');
  assert(
    (await mapNames()) === 'Overworld|Area 1' && (await notice.innerText()).startsWith('Deleted map “Overworld (copy)”'),
    'Delete deletes the map, with a note',
  );
  await mapTabs.first().click();
  assert((await page.locator('.cell.screen').count()) === screens, 'and none of those keys touched the screens');

  // ---------- Removed and replaced files ----------
  await page.getByRole('button', { name: /🖼️ Media/ }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '＋ Add files…' }).click()]);
  await chooser.setFiles([{ name: 'tiny.png', mimeType: 'image/png', buffer: png(255, 0, 0) }]);
  await page.locator('.card img').waitFor();
  await roundTabsIn(page).first().click();
  await page
    .locator('.cat')
    .first()
    .getByTitle(/Use an image/)
    .click();
  await page
    .getByRole('button', { name: /tiny\.png/ })
    .first()
    .click();
  await page.getByRole('button', { name: /🖼️ Media/ }).click();
  await page
    .locator('.card')
    .getByRole('button', { name: /^Delete / })
    .click();
  await page.waitForTimeout(200);
  assert(
    (await page.locator('.card').count()) === 0 && (await notice.innerText()).startsWith('Deleted file “tiny.png” (used 1×)'),
    'removing a used file is done at once, with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await page.waitForTimeout(300);
  assert((await imageWidth()) === 40, 'its ↶ Undo brings the file back, showing');
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.card').getByRole('button', { name: 'Replace everywhere…' }).click()]);
  await picker.setFiles([{ name: 'wide.png', mimeType: 'image/png', buffer: png(0, 0, 255, 80, 40) }]);
  await page.waitForTimeout(400);
  assert((await imageWidth()) === 80, 'Replace everywhere… puts the new picture in');
  await clickAway();
  await key('Control+z');
  assert((await imageWidth()) === 40 && (await page.locator('.card .nm').innerText()) === 'tiny.png', 'Ctrl+Z puts the old picture back');
  await key('Control+y');
  assert((await imageWidth()) === 80, 'Ctrl+Y the new one again');

  // ---------- The history survives a reload (and so do the files it can bring back) ----------
  // (With a theme preset put on over a clue font: the theme's keys come back in another order.)
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page.getByRole('combobox', { name: 'Clue text font' }).selectOption({ label: 'Oswald (board)' });
  await page.locator('.preset', { hasText: 'Dark' }).click();
  await page.locator('.preset.on', { hasText: 'Dark' }).waitFor();
  await page.getByRole('button', { name: /🖼️ Media/ }).click();
  await page
    .locator('.card')
    .getByRole('button', { name: /^Delete / })
    .click();
  const steps = await historyTab.innerText();
  await reload();
  assert((await historyTab.innerText()) === steps, `the steps are still there after a reload (${steps})`);
  await historyTab.click();
  assert((await rows.first().innerText()).includes('Deleted file “wide.png”'), 'the History tab lists them');
  await reload();
  await key('Control+z');
  await page.getByRole('button', { name: /🖼️ Media/ }).click();
  await page.waitForTimeout(300);
  assert((await imageWidth()) === 80, 'Ctrl+Z after two reloads brings the removed file back, showing');
  // And New, then ↶ Reopen previous game (the game kept in Recent games), right after another preset over the font.
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page.locator('.preset', { hasText: 'Brainrot Neon' }).click();
  await header.locator('button[title^="Undo: Theme preset: Brainrot Neon"]').waitFor();
  const kept = await historyTab.innerText();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await page.getByRole('button', { name: '↶ Reopen previous game' }).click();
  await toastsIn(page, { hasText: 'Reopened “' }).waitFor();
  assert((await historyTab.innerText()) === kept, `New, then ↶ Reopen previous game keeps them too (${kept})`);

  // ---------- Changes made while hosting are steps too ----------
  // (The board wants a Daily Double again: addClassicRounds asked for none.)
  await roundTabsIn(page).first().click();
  await page.getByLabel('How many Daily Doubles').fill('1');
  await page.getByLabel('How many Daily Doubles').press('Tab');
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('[data-checks]').getByRole('button', { name: '🎲 Place now' }).first().click();
  await page.getByRole('button', { name: '◀ Back to editor' }).click();
  await historyTab.click();
  const played = rows.first();
  assert(
    (await played.innerText()).includes('Placed 1 Daily Double in Round of memes') && (await played.locator('.play').count()) === 1,
    'Daily Doubles placed before a game are a step, with a ▶',
  );
  const playedMarks = page.locator('.hist .mark', { hasText: 'Played' });
  assert((await playedMarks.count()) === 0, '◀ Back to editor from the pre-game screen leaves no ▶ Played mark (no game was started)');
  await key('Control+z');
  await roundTabsIn(page).first().click();
  assert(!(await page.locator('.tile .dd').count()), 'Ctrl+Z takes the Daily Double back off the board');
  // Start game ▶ is what's marked: after the Daily Double it placed (the game played has it).
  await playWithPlayers(page, 1);
  await startNewGame(page);
  // (Kept, to resume.)
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  await keepAndLeave(page);
  await page.locator('.editor').waitFor();
  await historyTab.click();
  assert(
    (await playedMarks.count()) === 1 &&
      (await page.locator('.hist .mark').first().innerText()).includes('Played') &&
      (await page
        .locator('.hist .mark')
        .first()
        .evaluate((m) => !!m.nextElementSibling?.textContent?.includes('Placed 1 Daily Double'))),
    'Start game ▶ is marked ▶ Played, above the Daily Double it placed',
  );
  // ▶ Resume it is a game played too.
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('.resume-card').getByRole('button', { name: '▶ Resume it' }).click();
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  await answerAsk(page.getByRole('button', { name: 'Discard & leave', exact: true }));
  await page.locator('.editor').waitFor();
  await historyTab.click();
  assert((await playedMarks.count()) === 2, `▶ Resume it is marked ▶ Played too (${await playedMarks.count()})`);

  // ---------- A game opened starts afresh ----------
  const [json] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: /^More:/ })
      .click()
      .then(() => page.getByRole('menuitem', { name: /Export JSON/ }).click()),
  ]);
  const saved = resultsPath('history-save.json');
  await json.saveAs(saved);
  await openGameFile(page, saved);
  await answerReplace(page, 'Discard');
  await page.getByText(/^Opened “/).waitFor();
  await historyTab.click();
  assert(
    (await rows.count()) === 1 && (await rows.first().innerText()).includes('📂 Opened “Untitled Game”'),
    'a game opened has only where it was opened in its history',
  );
  await key('Control+z');
  assert((await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).isDisabled()) && (await rows.count()) === 1, 'and nothing to undo');

  // ---------- A long jump asks first, right under the step clicked ----------
  await roundTabsIn(page).first().click();
  for (let i = 0; i < 11; i++) {
    await page.getByTitle('Double every row value').click();
    await page.getByTitle('Halve every row value').click();
  }
  await historyTab.click();
  await page.locator('.hist .hr.origin .pick').click();
  const ask = page.locator('.hist .hr.origin + .ask');
  assert((await ask.innerText()).startsWith('Undo 22 steps, back to'), 'going back more than 20 steps asks first, under the step clicked');
  await page.waitForTimeout(450);
  await ask.getByRole('button', { name: 'Undo 22 steps' }).click();
  await page.waitForTimeout(250);
  assert((await page.locator('.hist .hr.undone').count()) === 22 && !(await ask.count()), 'and goes back once asked');

  // ---------- Files dropped and where they go: one step ----------
  await roundTabsIn(page).first().click();
  const dt = await page.evaluateHandle(
    (files) => {
      const d = new DataTransfer();
      for (const [name, bytes] of files) d.items.add(new File([new Uint8Array(bytes)], name, { type: 'image/png' }));
      return d;
    },
    [
      ['red.png', [...png(255, 0, 0)]],
      ['blue.png', [...png(0, 0, 255)]],
    ],
  );
  await page.locator('.cat').first().dispatchEvent('dragover', { dataTransfer: dt });
  await page.locator('.cat').first().dispatchEvent('drop', { dataTransfer: dt });
  await page.locator('.cat .cat-img img').nth(1).waitFor();
  const dropped = await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(dropped === 'Undo: Set 2 category images (Ctrl+Z)', `two images dropped on the categories are one step (${dropped})`);
  await clickAway();
  await key('Control+z');
  // (The first category shows the picture it had before: wide.png.)
  const images = await page.locator('.cat .cat-img img').count();
  await page.getByRole('button', { name: /🖼️ Media/ }).click();
  const names = await page.locator('.card .nm').allInnerTexts();
  assert(images === 1 && !names.some((n) => /red|blue/.test(n)), `and one Ctrl+Z takes the images and their files back (${names})`);

  // ---------- A new change that drops undone steps says so, and its ↶ Undo brings them back ----------
  await roundTabsIn(page).first().click();
  const [was2, was5] = [await catName(2).inputValue(), await catName(5).inputValue()];
  await clickAway();
  await catName(2).fill('Alpha');
  await clickAway();
  await catName(4).fill('Beta');
  await clickAway();
  await key('Control+z');
  await key('Control+z');
  await catName(5).fill('Oops');
  await clickAway();
  await notice.filter({ hasText: 'Dropped 2 undone steps' }).waitFor({ timeout: 3000 });
  assert(true, 'a change made after two undos says it dropped the 2 undone steps');
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await toastsIn(page, { hasText: '↶ Brought back 2 undone steps: ↷ Redo redoes them' }).waitFor();
  assert(
    (await catName(5).inputValue()) === was5 &&
      (await catName(2).inputValue()) === was2 &&
      (await header.getByRole('button', { name: 'Redo (Ctrl+Y)' }).getAttribute('title')) === 'Redo: Renamed category “Alpha” (Ctrl+Y)',
    'its ↶ Undo takes the new change back and brings the 2 steps back, still undone',
  );
  // They're kept with the game: after a reload Ctrl+Y redoes both.
  await reload();
  await clickAway();
  await key('Control+y');
  await key('Control+y');
  assert((await catName(2).inputValue()) === 'Alpha' && (await catName(4).inputValue()) === 'Beta', 'and after a reload Ctrl+Y redoes them both');
  // In the clue editor the note shows over the window, where its ↶ Undo can be pressed.
  await page.locator('.tile').nth(6).click();
  const asked = await page.getByPlaceholder('Type the question…').inputValue();
  await page.getByPlaceholder('Type the question…').fill('Who is Wojak?');
  await clue.getByRole('button', { name: 'Done' }).click();
  await clickAway();
  await key('Control+z');
  await clue.waitFor();
  // (A fake clock from here, which still runs as time goes, so the note's 8 s timer, set by the change below, can be
  // run past at once further down instead of waited out.)
  await page.clock.install();
  await page.getByPlaceholder('Type the question…').fill('Who is Doge?');
  await notice.filter({ hasText: 'Dropped 1 undone step' }).waitFor({ timeout: 3000 });
  // A toast meanwhile goes under the note, not over its ↶ Undo (a toast's place, as the app's own CSS puts it).
  const overlap = await page.evaluate(() => {
    const t = Object.assign(document.createElement('div'), { className: 'toast note-pill', textContent: 'A toast while the note shows' });
    t.setAttribute('data-toast', '');
    document.body.append(t);
    const [a, b] = [t.getBoundingClientRect(), document.querySelector('.history-notice').getBoundingClientRect()];
    t.remove();
    return a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;
  });
  assert(!overlap, 'with the note over the window, a toast goes under it, not over its ↶ Undo');
  // The keyboard reaches its ↶ Undo too: the window's Tab cycle takes in the note's buttons after its own, so from the
  // question box Shift+Tab gets there past the window's first few buttons.
  const onBringBack = () => page.evaluate(() => document.activeElement?.hasAttribute('data-bring-back') ?? false);
  let tabs = 0;
  while (!(await onBringBack()) && tabs < 20) {
    await page.keyboard.press('Shift+Tab');
    tabs++;
  }
  assert(await onBringBack(), `with the clue editor open, Shift+Tab from the question reaches the note's ↶ Undo (${tabs} presses)`);
  // (It stays while the keys are on it, past its own 8 seconds.)
  await page.clock.runFor(9000);
  assert(await onBringBack(), 'the note stays while the focus is on it');
  await page.keyboard.press('Shift+Tab');
  assert(await clue.evaluate((c) => c.contains(document.activeElement)), 'Shift+Tab past the note goes back into the window');
  await page.keyboard.press('Tab');
  assert(await onBringBack(), 'and Tab from there comes back to it');
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: '↶ Brought back 1 undone step' }).waitFor();
  assert(
    (await clue.isVisible()) && (await page.getByPlaceholder('Type the question…').inputValue()) === asked,
    'in the clue editor too: the note is over the window, and its ↶ Undo works there',
  );
  assert(await clue.evaluate((c) => c.contains(document.activeElement)), 'and the focus is back in the window once the note goes');
  await clue.getByRole('button', { name: 'Done' }).click();
  await clickAway();
  await key('Control+y');
  await clue.getByRole('button', { name: 'Done' }).click();
  // A step whose own note says what it did (Deleted category …) says the drop in that note, and its ↶ Undo brings
  // the dropped step back too.
  const cats = await page.locator('.cat').count();
  await catName(2).fill('Gamma');
  await clickAway();
  await key('Control+z');
  await page.locator('.cat').nth(3).getByRole('button', { name: 'More for category 4' }).click();
  await page.getByRole('menuitem', { name: '🗑 Delete category' }).click();
  await notice.filter({ hasText: 'dropped 1 undone step' }).waitFor({ timeout: 3000 });
  assert(
    /^Deleted category “.+” · dropped 1 undone step/.test(await notice.innerText()),
    `a deletion that drops an undone step says both in its note (${await notice.innerText()})`,
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await toastsIn(page, { hasText: /^↶ Undid Deleted category “.+”, and brought back 1 undone step/ }).waitFor();
  assert(
    (await page.locator('.cat').count()) === cats &&
      (await header.getByRole('button', { name: 'Redo (Ctrl+Y)' }).getAttribute('title')) === 'Redo: Renamed category “Gamma” (Ctrl+Y)',
    'and its ↶ Undo puts the category back and brings the undone step back',
  );

  // ---------- 🗑 Clear history… asks in its own place ----------
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click({ button: 'right' });
  await page.locator('.hist').waitFor({ timeout: 3000 });
  const clearBtn = page.getByRole('button', { name: '🗑 Clear history…' });
  const clearWas = await clearBtn.boundingBox();
  const focusedText = () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  const histHeader = page.locator('.hist .page-header');
  const headerSize = () => histHeader.evaluate((h) => [h.getBoundingClientRect().height, h.querySelector('.titles')?.getBoundingClientRect().width ?? 0]);
  const [headerWas, titleWas] = await headerSize();
  await clearBtn.click();
  const clearAsk = page.locator('.hist .page-header [data-ask]');
  await clearAsk.waitFor();
  const askBox = await clearAsk.boundingBox();
  assert(
    !!clearWas && !!askBox && askBox.y < clearWas.y + clearWas.height && Math.abs(askBox.x + askBox.width - (clearWas.x + clearWas.width)) < 4,
    `the question stands where 🗑 Clear history… was, at the header's right end (${JSON.stringify(clearWas)} → ${JSON.stringify(askBox)})`,
  );
  const [headerNow, titleNow] = await headerSize();
  assert(
    headerNow - headerWas <= 24 && titleNow >= titleWas * 0.7,
    `and wraps in about the button's room, not squeezing the title's line (header ${headerWas} → ${headerNow}px tall, title ${titleWas} → ${titleNow}px wide)`,
  );
  assert((await focusedText()) === 'Cancel', `the keys are on its Cancel (${await focusedText()})`);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the header still fits the window across');
  await page.keyboard.press('Escape');
  await clearBtn.waitFor();
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('Clear history'));
  assert(true, 'Esc cancels, the keys back on 🗑 Clear history…');
  await page.setViewportSize({ width: 390, height: 760 });
  await clearBtn.click();
  await clearAsk.waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'on a phone too, the question fits the window across');
  await page.setViewportSize({ width: 1280, height: 720 });
  await answerAsk(clearAsk.getByRole('button', { name: 'Clear history' }));
  await page.waitForFunction(() => document.activeElement?.matches('nav [aria-current="page"]'));
  assert(
    (await page.locator('.hist .hr:not(.origin)').count()) === 0 && (await clearBtn.isDisabled()),
    'Clear history clears every step; the keys go to 🕘 History’s tab (the button is off now)',
  );

  // ---------- "Use as the Final's question" keeps the board up; undoing it goes to the Final's tab ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(pathToFileURL(file).href);
    await addClassicRounds(p);
    const tabOn = () => p.locator('nav button.round-tab.active').innerText();
    const note = p.locator('.history-notice');
    await roundTabsIn(p, { hasText: 'Final Jeopardy!' }).click();
    await p.locator('main [data-field="q"]').fill('Old last question');
    await roundTabsIn(p).first().click();
    const board = await tabOn();
    await p.locator('.tile').first().click();
    await p.getByPlaceholder('Type the question…').fill('Who is Pepe?');
    await p.getByRole('dialog', { name: 'Edit clue' }).getByRole('button', { name: 'Done' }).click();
    await p.locator('.tile').first().click({ button: 'right' });
    await p.getByRole('menuitem', { name: /^Use as the Final’s question/ }).click();
    await note.filter({ hasText: /^Pasted the question of .+ onto Final Jeopardy!/ }).waitFor();
    assert((await tabOn()) === board, '“Use as the Final’s question” leaves the board up, with a note');
    await note.getByRole('button', { name: '↶ Undo' }).click();
    await p.waitForFunction(() => document.querySelector('nav button.round-tab.active')?.textContent?.includes('Final Jeopardy!'));
    assert((await p.locator('main [data-field="q"]').inputValue()) === 'Old last question', 'its ↶ Undo goes to the Final’s tab, the old question back');
    await p.getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
    await p.waitForFunction(() => document.querySelector('main [data-field="q"]')?.value === 'Who is Pepe?');
    assert((await tabOn()).includes('Final Jeopardy!'), 'and redoing it stays there, the tile’s question on it');
    await ctx.close();
  }

  assert(dialogs.length === 0, `no browser dialogs (Open… asks in the page) (${dialogs.join(' | ')})`);
  assert(!errors.length, 'no page errors' + (errors.length ? `: ${errors.join('; ')}` : ''));
  console.log('History E2E passed.');
} catch (e) {
  await failureShots('history', page);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
