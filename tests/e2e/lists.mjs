// The editor's lists: tokens, stats, shops and what they sell, buttons, wheel slices, the wheels & dice list, dice
// faces, players, and a board game's spaces and zones. Reorder (drag, Alt+↑/↓), duplicate, delete with Undo. And a 🎲 Roll
// dice button's saved dice, linked by id: renamed and deleted. And buttons pasted into another game, which use its own
// Gold when it has the same one, and bring theirs in as “Gold (copy)” when it has another.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import {
  appFile,
  failureShots,
  addClassicRounds,
  answerAsk,
  answerReplace,
  dragBy,
  macClicks,
  assert,
  launchChromium,
  openGameFile,
  openGameFileAnyway,
  resultsPath,
  roundTabsIn,
  stageBoxIn,
  startNewGame,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const dialogs = [];
page.on('dialog', (d) => {
  dialogs.push(d.message());
  return d.accept();
});
const notice = page.locator('.history-notice');
const values = (loc) => loc.evaluateAll((els) => els.map((e) => e.value));
const texts = async (loc) => (await loc.allInnerTexts()).map((t) => t.trim());

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  // (💠 Tokens & stats is in the sidebar once an RPG or board game round uses it.)
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /RPG/ }).click();

  // ---------- Tokens ----------
  await page.getByRole('button', { name: '💠 Tokens & stats' }).click();
  for (const p of [/^＋ ❤ HP \(bar/, '＋ 🪙 Gold', '＋ 💪 Power']) await page.getByRole('button', { name: p, exact: typeof p === 'string' }).click();
  const tokenRows = page.locator('[data-token]');
  const tokenNames = page.getByLabel('Token name');
  /** ＋ New token…, its name typed in the New token box, and Enter: a row at the end of the list. @param {string} name */
  const newToken = async (name) => {
    await page.getByRole('button', { name: '＋ New token…' }).click();
    await page.getByRole('dialog', { name: 'New token', exact: true }).getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'New token', exact: true }).waitFor({ state: 'detached' });
  };
  /** A token's row, by its name. @param {string} name */
  const tokenRow = (name) => tokenRows.filter({ has: page.getByRole('button', { name: `Delete ${name}`, exact: true }) });
  await tokenNames.first().focus();
  await page.keyboard.press('Alt+ArrowDown');
  assert((await values(tokenNames)).join() === 'Gold,HP,Power', 'Alt+↓ in a token moves it down');
  assert(await tokenNames.nth(1).evaluate((e) => e === document.activeElement), 'and the field keeps the focus');
  await page.keyboard.press('Alt+ArrowDown');
  assert((await values(tokenNames)).join() === 'Gold,Power,HP', 'again: one place per press');
  await page.keyboard.press('Control+z');
  assert((await values(tokenNames)).join() === 'Gold,HP,Power', 'each move is its own undo step');
  // (Onto the first row's top half: before it.)
  const firstRow = await tokenRows.first().boundingBox();
  await dragBy(page, tokenRows.nth(2).locator('.drag-grip'), { x: firstRow.x + firstRow.width / 2, y: firstRow.y + 4 });
  assert((await values(tokenNames)).join() === 'Power,Gold,HP', `dragging a token’s ⋮⋮ reorders it (${await values(tokenNames)})`);
  // A row: ⋮⋮, its fields with their names in sight (Whose, Start, Shows, On the plates, ▸ More), then ⋯ (its menu)
  // and, apart, 🗑.
  const goldRow = tokenRow('Gold');
  const rowText = await goldRow.innerText();
  assert(
    ['Whose', 'Start', 'Shows', 'On the plates', 'More'].every((w) => rowText.includes(w)),
    `a token's fields say what they are (${rowText.replace(/\s+/g, ' ')})`,
  );
  const [moreAt, binAt] = [
    await goldRow.getByRole('button', { name: 'More for Gold', exact: true }).boundingBox(),
    await goldRow.getByRole('button', { name: 'Delete Gold' }).boundingBox(),
  ];
  assert(binAt.x - (moreAt.x + moreAt.width) >= 8, `🗑 sits apart from ⋯, at the row's end (${Math.round(binAt.x - moreAt.x - moreAt.width)} px)`);
  await goldRow.getByRole('button', { name: 'More for Gold', exact: true }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /⧉ Duplicate/ })
    .click();
  assert((await values(tokenNames)).join() === 'Power,Gold,Gold (copy),HP', '⋯ → ⧉ Duplicate puts a copy right after it');
  await tokenNames.first().focus();
  await page.keyboard.press('Control+d');
  assert((await values(tokenNames))[1] === 'Power (copy)', 'Ctrl+D in a row duplicates it');
  await tokenRows.first().locator('select').first().click({ button: 'right' });
  await tokenRows.first().click({ button: 'right', position: { x: 4, y: 4 } });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Delete token' }).click();
  assert(
    (await values(tokenNames)).join() === 'Power (copy),Gold,Gold (copy),HP' && (await notice.innerText()).startsWith('Deleted token “Power”'),
    'right-click → Delete, with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  assert((await values(tokenNames))[0] === 'Power', 'Undo brings it back in its place');
  // (The copies go again: a shop lists every token players hold.)
  for (const n of ['Power (copy)', 'Gold (copy)'])
    await tokenRow(n)
      .getByRole('button', { name: `Delete ${n}`, exact: true })
      .click();
  assert((await values(tokenNames)).join() === 'Power,Gold,HP', 'each copy’s 🗑 deletes it');

  // ---------- Stats: words, in a list of their own ----------
  await page.getByRole('button', { name: '＋ 📝 Class (text)' }).click();
  await page.getByRole('button', { name: '＋ Add a stat' }).click();
  const statNames = page.getByLabel('Stat name');
  assert(
    (await values(statNames)).join() === 'Class,Stat 2' && (await values(tokenNames)).join() === 'Power,Gold,HP',
    `a stat preset and ＋ Add a stat go in the Stats list, not the Tokens one (${await values(statNames)})`,
  );
  await statNames.first().focus();
  await page.keyboard.press('Alt+ArrowDown');
  assert((await values(statNames)).join() === 'Stat 2,Class', 'Alt+↓ moves a stat down past the stat after it');
  await page.keyboard.press('Control+z');

  // ---------- Tokens spent for something, and shops ----------
  await newToken('Potion');
  // Its buttons (Spending one does…), under its ▸ More: a note and a score change.
  await tokenRow('Potion').locator('[data-more]').click();
  const use = tokenRow('Potion').locator('.actions');
  await use.getByRole('button', { name: '＋ Add button' }).click();
  /** The board-game buttons ＋ Add button's menu open now offers. */
  const boardKinds = async () =>
    (await texts(page.getByRole('menu').getByRole('menuitem'))).filter((t) => /^(↔ Move ±N spaces|⏭ Skip next turn|🔁 Roll again|📍 Send to)/.test(t));
  assert(!(await boardKinds()).length, `a token's Spend offers no board move while the game has no board-game round (${await boardKinds()})`);
  await page.getByRole('menuitem', { name: '📝 Host note' }).click();
  await use.getByRole('button', { name: '＋ Add button' }).click();
  await page.getByRole('menuitem', { name: /Change the score/ }).click();
  const heads = () => texts(use.locator('.act .head b'));
  assert((await heads()).join() === '📝 Host note,💯 Change the score', 'two buttons');
  await use.locator('.act').nth(1).locator('input').first().focus();
  await page.keyboard.press('Alt+ArrowUp');
  assert((await heads()).join() === '💯 Change the score,📝 Host note', 'Alt+↑ moves a button up');
  await use
    .getByRole('button', { name: /^More for / })
    .first()
    .click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /⧉ Duplicate/ })
    .click();
  assert((await heads()).join() === '💯 Change the score,💯 Change the score,📝 Host note', 'its ⋯ → ⧉ Duplicate duplicates a button');
  // Screen readers tell the rows apart: each 🗑 names its button, the two alike by their number.
  const actDeletes = await use.locator('.act .del').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  assert(
    actDeletes.join() === 'Delete button 1: 💯 Change the score,Delete button 2: 💯 Change the score,Delete button 3: 📝 Host note',
    `each button's 🗑 names it (${actDeletes.join(' / ')})`,
  );
  await dragBy(page, use.locator('.act .drag-grip').nth(2), use.locator('.act').first().locator('.head b'));
  assert((await heads())[0] === '📝 Host note', 'dragging a button’s ⋮⋮ reorders it');
  await use.getByRole('button', { name: '📋 Copy buttons' }).click();
  await page.getByRole('button', { name: 'More for Potion', exact: true }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /⧉ Duplicate/ })
    .click();
  assert((await values(tokenNames)).join() === 'Power,Gold,HP,Potion,Potion (copy)', 'a token duplicates (its ⋯), right after it');
  assert((await texts(tokenRow('Potion (copy)').locator('.actions .act .head b'))).length === 3, 'with its buttons (its ▸ More, open, goes with the copy)');
  await newToken('Hat');
  await tokenRow('Hat').locator('[data-more]').click();
  const hatUse = tokenRow('Hat').locator('.actions');
  await hatUse.getByRole('button', { name: '📋 Paste 3 buttons' }).click();
  assert((await texts(hatUse.locator('.act .head b'))).length === 3, 'copied buttons paste onto another token');
  await page.keyboard.press('Control+z');
  assert((await hatUse.locator('.act').count()) === 0, 'the paste is one undo step');
  await page.keyboard.press('Control+y');
  await tokenRow('Hat').locator('[data-more]').click();

  await page.getByRole('button', { name: '＋ Add shop' }).click();
  const shop = page.locator('.shop').first();
  // A new shop charges the first token players hold; it sells the others.
  const charges = shop.getByLabel('Shop 1: what it charges');
  const chargeList = await charges.locator('option').allInnerTexts();
  assert(
    (await charges.evaluate((s) => s.selectedOptions[0].text)) === 'Power' &&
      chargeList.join('|') === 'Points (the score)|Power|🪙 Gold|HP|Potion|Potion (copy)|Hat',
    `a new shop charges the first token players hold; Charges lists points and every one of them (${chargeList.join(' | ')})`,
  );
  await charges.selectOption({ label: '🪙 Gold' });
  await shop.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
  const sellable = (await texts(page.getByRole('menu').getByRole('menuitem'))).map((t) => t.split('\n')[0]);
  assert(
    sellable.join('|') === 'Power|HP|Potion|Potion (copy)|Hat|＋ Add everything|＋ New token…',
    `Something to sell lists every token players hold but the one it charges (🪙 Gold), Everything, and a new token (${sellable.join(' | ')})`,
  );
  await page.keyboard.press('Escape');
  await charges.selectOption({ label: 'Points (the score)' });
  await shop.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
  for (const n of ['Potion', 'Potion (copy)', 'Hat']) {
    if (n !== 'Potion') await shop.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
    await page.getByRole('menu').getByRole('menuitem', { name: n, exact: true }).click();
  }
  const sold = async () => (await shop.getByLabel('Token for sale').evaluateAll((els) => els.map((e) => e.selectedOptions[0].text))).join();
  assert((await sold()) === 'Potion,Potion (copy),Hat', 'picked one by one, they are stocked in that order');
  await shop.getByLabel('Token for sale').nth(2).focus();
  await page.keyboard.press('Alt+ArrowUp');
  assert((await sold()) === 'Potion,Hat,Potion (copy)', 'Alt+↑ moves what a shop sells');
  // Ctrl+D there (a shop sells each token once): nothing, not the whole shop duplicated.
  await page.keyboard.press('Control+d');
  assert(
    (await page.locator('.shop').count()) === 1 && (await sold()) === 'Potion,Hat,Potion (copy)',
    'Ctrl+D in a row a shop sells duplicates nothing (not the shop it is in)',
  );
  // (Onto its first row's top half, before it; the pointer moves a little there so the last dragover lands where the
  // drop does.)
  await shop.locator('tbody').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const [grip, firstWare] = [
    await shop.locator('tbody tr .drag-grip').nth(2).boundingBox(),
    await shop.locator('tbody tr').first().locator('input').first().boundingBox(),
  ];
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(firstWare.x + firstWare.width / 2, firstWare.y + 3, { steps: 10 });
  await page.mouse.move(firstWare.x + firstWare.width / 2 + 2, firstWare.y + 4, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  assert((await sold()) === 'Potion (copy),Potion,Hat', `and so does a drag (${await sold()})`);
  // What a shop sells has a right-click menu: move it, or take it out of the shop.
  await shop.locator('tbody tr .drag-grip').nth(1).click({ button: 'right' });
  const wareMenu = (await texts(page.getByRole('menu').getByRole('menuitem'))).map((t) => t.split('\n')[0]);
  assert(
    wareMenu.join('|').startsWith('▲ Move up') && wareMenu.some((t) => t.startsWith('🗑 Remove from shop')),
    `right-click a row a shop sells: move it, remove it (${wareMenu.join(', ')})`,
  );
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /▼ Move down/ })
    .click();
  assert((await sold()) === 'Potion (copy),Hat,Potion', 'its ▼ Move down moves it');
  await shop.locator('tbody tr .drag-grip').nth(2).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Remove from shop' }).click();
  assert(
    (await sold()) === 'Potion (copy),Hat' && (await notice.innerText()).startsWith('Stopped selling “Potion”'),
    'its 🗑 Remove from shop stops selling it, with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  await page.keyboard.press('Control+z');
  assert((await sold()) === 'Potion (copy),Potion,Hat', 'both undo');
  await shop.getByRole('button', { name: 'Remove Hat from shop' }).click();
  assert((await sold()) === 'Potion (copy),Potion' && (await notice.innerText()).startsWith('Stopped selling “Hat”'), 'its 🗑 stops selling it, with a note');
  // A token's picture dropped on a shop sells it there.
  // (Both on screen at once.)
  await page.setViewportSize({ width: 1500, height: 2400 });
  await dragBy(page, page.getByRole('button', { name: 'Picture for Hat' }), shop.getByLabel('Shop name'));
  await page.setViewportSize({ width: 1500, height: 1000 });
  assert((await sold()) === 'Potion (copy),Potion,Hat', 'dragging a token’s picture onto a shop sells it there');
  await page
    .locator('.shop')
    .first()
    .getByRole('button', { name: /^More for / })
    .first()
    .click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /⧉ Duplicate/ })
    .click();
  assert(
    (await page.locator('.shop').count()) === 2 && (await page.locator('.shop').nth(1).getByLabel('Token for sale').count()) === 3,
    'a shop duplicates with its stock',
  );
  await page.getByLabel('Shop name').nth(1).focus();
  await page.keyboard.press('Alt+ArrowUp');
  assert((await values(page.getByLabel('Shop name')))[0].endsWith('(copy)'), 'shops reorder with Alt+↑');

  // ---------- Wheels ----------
  /** Until the typing is in the box labelled `label`, holding `value`, all of it selected (false after 3 s). */
  const typingIn = (label, value) =>
    page
      .waitForFunction(
        ([l, v]) => {
          const e = document.activeElement;
          const named = e?.getAttribute('aria-label') ?? e?.closest('label')?.childNodes[0]?.textContent?.trim();
          return e instanceof HTMLInputElement && named === l && e.value === v && e.selectionStart === 0 && e.selectionEnd === v.length;
        },
        [label, value],
        { timeout: 3000 },
      )
      .then(
        () => true,
        () => false,
      );
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await page.getByRole('button', { name: '＋ Add wheel' }).click();
  assert(await typingIn('Wheel name', 'Wheel 1'), '＋ Add wheel types in its name (all of it selected)');
  const labels = page.locator('.seg input.label');
  await labels.nth(3).focus();
  await page.keyboard.press('Enter');
  assert(
    (await labels.count()) === 5 && (await labels.nth(4).evaluate((e) => e === document.activeElement)),
    'Enter in the last label adds a slice and types in it',
  );
  await page.keyboard.type('Dance');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  assert((await labels.count()) === 5 && (await labels.nth(4).evaluate((e) => e === document.activeElement)), 'Backspace in an empty label deletes that slice');
  await labels.nth(4).press('Alt+ArrowUp');
  assert((await values(labels)).join() === 'Option 1,Option 2,Option 3,Dance,Option 4', 'Alt+↑ moves a slice');
  // The words get the room: ▲ ▼ ⧉ ↻ are in the slice's ⋯ (and its keys), so a laptop's row shows a whole label.
  const seg4 = page.locator('.seg').nth(3);
  assert(
    (await seg4.getByRole('button', { name: /^(Move (up|down)|Duplicate slice|Spin again)$/ }).count()) === 0,
    'a slice row has no ▲ ▼ ⧉ ↻ of its own: they are in its ⋯',
  );
  const labelW = (await labels.nth(3).boundingBox()).width;
  assert(labelW >= 150, `a slice's label has the room for its words (${Math.round(labelW)} px)`);
  // Its ⋯: the menu a right-click gives, with ▼ Move down; the move is said, and the keys go back to that ⋯.
  await seg4.getByRole('button', { name: /^More for slice / }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /▼ Move down/ })
    .click();
  assert((await values(labels)).join() === 'Option 1,Option 2,Option 3,Option 4,Dance', `⋯ → ▼ Move down moves a slice (${await values(labels)})`);
  await page.waitForFunction(() => /Slice “Dance” moved to 5 of 5/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(true, 'and the move is said');
  // Alt+↑ in its label moves it back, the typing staying in that label.
  await labels.nth(4).press('Alt+ArrowUp');
  assert(
    (await values(labels)).join() === 'Option 1,Option 2,Option 3,Dance,Option 4' && (await labels.nth(3).evaluate((e) => e === document.activeElement)),
    'Alt+↑ in its label moves it back, the keys staying in the label',
  );
  // Shift+F10 in the label: the slice's menu, ↻ Spin again ticked once it's on, and a "↻ again" tag after its label.
  await labels.nth(3).press('Shift+F10');
  await page.getByRole('menu').getByRole('menuitem', { name: '↻ Spin again' }).click();
  assert((await seg4.getByRole('button', { name: '↻ again' }).count()) === 1, 'Shift+F10 → ↻ Spin again: the slice shows “↻ again” after its label');
  await labels.nth(3).press('Shift+F10');
  assert((await page.getByRole('menu').getByRole('menuitem', { name: '✓ ↻ Spin again' }).count()) === 1, 'and its menu ticks ↻ Spin again');
  await page.keyboard.press('Escape');
  await seg4.getByRole('button', { name: '↻ again' }).click();
  assert((await seg4.getByRole('button', { name: '↻ again' }).count()) === 0, 'a click on the tag turns it off');
  await dragBy(page, page.locator('.seg .drag-grip').nth(3), labels.first());
  assert((await values(labels)).join() === 'Dance,Option 1,Option 2,Option 3,Option 4', 'dragging ⋮⋮ moves a slice');
  await labels.first().focus();
  await page.keyboard.press('Control+d');
  assert((await values(labels)).slice(0, 2).join() === 'Dance,Dance', 'Ctrl+D duplicates a slice');
  await page.getByRole('button', { name: 'Delete slice' }).first().click();
  assert((await labels.count()) === 5 && (await notice.innerText()).startsWith('Deleted slice “Dance”'), '🗑 deletes a slice, with a note');
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  assert((await labels.count()) === 6, 'and Undo brings it back');
  // A double-click on 🗑 deletes one slice: the next one, moved up under the pointer, stays.
  await page.getByRole('button', { name: 'Delete slice' }).first().dblclick();
  assert((await values(labels)).join() === 'Dance,Option 1,Option 2,Option 3,Option 4', `a double-click on 🗑 deletes one slice (${await values(labels)})`);
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  assert((await labels.count()) === 6, 'and Undo brings it back');
  // Screen readers tell the slices apart (two are both “Dance”): each slice's label box, ▸ More and 🗑 say which it is.
  const sliceNames = await page
    .locator('.seg')
    .evaluateAll((rows) =>
      rows.map((r) => [
        r.querySelector('input.label')?.getAttribute('aria-label'),
        r.querySelector('.oe .row > button.small:last-child')?.textContent?.replace(/\s+/g, ' ').trim(),
        r.querySelector('.del')?.getAttribute('aria-label'),
      ]),
    );
  assert(
    sliceNames.length === 6 &&
      sliceNames.every(
        ([label, more, del], k) =>
          label === `Slice ${k + 1} label` &&
          more === `▸ More details for slice ${k + 1}` &&
          del === `Delete slice ${k + 1}: ${['Dance', 'Dance', 'Option 1', 'Option 2', 'Option 3', 'Option 4'][k]}`,
      ),
    `each slice's label box, ▸ More and 🗑 name it (${JSON.stringify(sliceNames)})`,
  );
  const more1 = page.locator('.seg').first().getByRole('button', { name: '▸ More details for slice 1', exact: true });
  assert((await more1.getAttribute('aria-expanded')) === 'false', '▸ More says whether it is open');
  // With no board-game round in the game, a slice's ＋ Add button offers no board move (MERGES-3-SPEC §B).
  await more1.click();
  await page.locator('.seg').first().getByRole('button', { name: '＋ Add button' }).click();
  assert(!(await boardKinds()).length, `a slice offers no board move while the game has no board-game round (${await boardKinds()})`);
  await page.keyboard.press('Escape');
  // (Open, it reads “▾ More”.)
  await page
    .locator('.seg')
    .first()
    .getByRole('button', { name: /More details for slice 1$/ })
    .click();
  await page.locator('.seg .pct').nth(2).click({ button: 'right' });
  await page.getByRole('menuitem', { name: '▲ Move up' }).click();
  assert((await values(labels)).slice(0, 3).join() === 'Dance,Option 1,Dance', `a slice's right-click menu moves it (${await values(labels)})`);
  await page.locator('.seg .pct').nth(1).click({ button: 'right' });
  await page.getByRole('menuitem', { name: '🗑 Delete slice' }).click();
  assert((await values(labels)).slice(0, 2).join() === 'Dance,Dance', 'and deletes it');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.locator('.preview path[data-slice="3"]').click({ force: true });
  assert(await labels.nth(3).evaluate((e) => e === document.activeElement), 'clicking a slice on the preview goes to its row');

  // The list: right-click, rename in place, move, duplicate, delete.
  await page.getByRole('button', { name: '＋ Add wheel' }).click();
  const wheelList = page.getByRole('list', { name: 'Wheels' }).getByRole('button');
  assert((await texts(wheelList)).join() === 'Wheel 1,Wheel 2', 'two wheels');
  await wheelList.nth(1).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '▲ Move up' }).click();
  assert((await texts(wheelList)).join() === 'Wheel 2,Wheel 1', 'right-click → Move up');
  await wheelList.first().click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '✎ Rename' }).click();
  await page.getByLabel('Wheel name', { exact: true }).first().fill('Dares');
  await page.keyboard.press('Enter');
  assert((await texts(wheelList)).join() === 'Dares,Wheel 1', 'renamed in place');
  // Renamed, then a slice's label clicked: the typing goes there (Backspace there is the label's, not the wheel's Delete).
  await wheelList.first().dblclick();
  await page.getByRole('list', { name: 'Wheels' }).getByLabel('Wheel name', { exact: true }).fill('Dares');
  await labels.first().click();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.waitForFunction(() => document.activeElement?.matches('.seg input.label') && document.activeElement.value.endsWith('!'));
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => !document.activeElement?.value?.endsWith('!'));
  assert((await texts(wheelList)).join() === 'Dares,Wheel 1', 'renamed, then a slice clicked: the typing and Backspace go there, and no wheel is deleted');
  // Renamed, then the other wheel clicked where a button clicked doesn't take the focus (Safari, a Mac): that one has the keys.
  const chromiumClicks = await macClicks(page);
  await wheelList.first().dblclick();
  await page.getByRole('list', { name: 'Wheels' }).getByLabel('Wheel name', { exact: true }).fill('Dares');
  await page.getByRole('list', { name: 'Wheels' }).getByRole('button', { name: 'Wheel 1', exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Wheel 1' && document.activeElement.getAttribute('aria-current') === 'true');
  assert(true, 'renamed, then the other wheel clicked, with a Mac’s clicks: that wheel shows, and its row has the keys (not the one renamed)');
  await chromiumClicks();
  await wheelList.first().focus();
  await page.keyboard.press('Control+d');
  assert((await texts(wheelList)).join() === 'Dares,Dares (copy),Wheel 1', 'Ctrl+D duplicates, right after it');
  await dragBy(page, wheelList.nth(2), wheelList.first());
  assert((await texts(wheelList)).join() === 'Wheel 1,Dares,Dares (copy)', 'a drag reorders the list');
  await wheelList.nth(2).focus();
  await page.keyboard.press('Delete');
  assert(
    (await texts(wheelList)).join() === 'Wheel 1,Dares' && (await notice.innerText()).startsWith('Deleted wheel “Dares (copy)”'),
    'Delete removes it, with a note',
  );
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Dares' && document.activeElement.getAttribute('aria-current') === 'true');
  assert(true, 'the wheel before it (it was the last) opens and its row takes the keys');
  // The built-in 🎯 Pick a player is listed, and a ready-made wheel comes in filled in.
  await page.getByRole('button', { name: /🎯 Pick a player/ }).click();
  assert(
    (await page.getByRole('heading', { name: '🎯 Pick a player' }).count()) === 1,
    'the built-in 🎯 Pick a player wheel is in the list, and says what it is',
  );
  await page.getByRole('button', { name: '📋 Ready-made wheel…' }).click();
  await page.getByRole('menuitem', { name: /Point wheel/ }).click();
  assert((await texts(wheelList)).join() === 'Wheel 1,Dares,Point wheel', `📋 Ready-made wheel… adds one (${await texts(wheelList)})`);
  assert((await values(labels)).join() === '+$100,+$200,+$300,+$500,+$1,000,Double!,Bankrupt,Lose a turn', `with its slices (${await values(labels)})`);
  assert(await typingIn('Wheel name', 'Point wheel'), 'and the typing in its name (all of it selected)');
  // Enter on a wheel in the list goes into it: its name, selected (not 12 Tabs).
  await wheelList.first().focus();
  await page.keyboard.press('Enter');
  assert(
    (await typingIn('Wheel name', 'Wheel 1')) && (await wheelList.first().getAttribute('aria-current')) === 'true',
    'Enter on a wheel in the list opens it, the typing in its name',
  );

  // Dice faces from a list.
  await page.getByRole('button', { name: '＋ Add dice' }).click();
  assert(await typingIn('Dice name', 'Dice 1'), '＋ Add dice types in its name too');
  await page
    .getByLabel(/Custom faces/)
    .first()
    .check();
  await page.locator('details.fill summary').click();
  await page.getByLabel('Face labels, one per line').fill('Sip\nDare\n\nSing\nDance');
  await page.getByRole('button', { name: 'Fill and make it a d4' }).click();
  const faces = page.locator('.face input.label');
  assert((await values(faces)).join() === 'Sip,Dare,Sing,Dance', 'the pasted lines fill the faces, and the die gets as many sides');
  // Each face's ▸ More says which face it's for (one die: no "of die 1").
  const faceMores = await page
    .locator('.face .oe .row > button.small:last-child')
    .evaluateAll((els) => els.map((e) => e.textContent?.replace(/\s+/g, ' ').trim()));
  assert(faceMores.join() === [1, 2, 3, 4].map((k) => `▸ More details for face ${k}`).join(), `each face's ▸ More names it (${faceMores.join(' / ')})`);
  // A range of totals has one name: “range” on its 🗑 as in its menu (🗑 Delete range).
  await page.getByRole('button', { name: '＋ Add range' }).click();
  const range = page.getByRole('group', { name: 'Total 1' });
  const rangeDel = range.getByRole('button', { name: 'Delete range 1' });
  // Its label box and ▸ More say which range they're for (every range has them).
  assert(
    (await range.getByRole('textbox', { name: 'What happens on total 1', exact: true }).count()) === 1 &&
      (await range.getByRole('button', { name: /^▸ More details for total 1/ }).count()) === 1,
    "a range's label box and ▸ More name it",
  );
  await range.getByRole('button', { name: 'More for Total 1' }).click();
  const rangeMenu = (await texts(page.getByRole('menu').getByRole('menuitem'))).map((t) => t.split('\n')[0]);
  await page.keyboard.press('Escape');
  assert(
    (await rangeDel.count()) === 1 && (await rangeDel.getAttribute('title')).startsWith('Delete range 1') && rangeMenu.includes('🗑 Delete range'),
    `a range's 🗑 is “Delete range”, as its menu's (${rangeMenu.join(', ')})`,
  );
  await rangeDel.click();
  assert((await page.getByRole('group', { name: 'Total 1' }).count()) === 0, 'and deletes it');
  assert(!dialogs.length, 'nothing asked with a browser dialog');

  // ---------- Players (on the pre-game screen) ----------
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: '＋ Add player' }).click();
  const typing = () =>
    page.evaluate(() => {
      const e = document.activeElement;
      return e instanceof HTMLInputElement && e.selectionStart === 0 && e.selectionEnd === e.value.length ? e.getAttribute('aria-label') : null;
    });
  assert((await typing()) === 'Player 1 name', '＋ Add player types in the new player’s name (all of it selected)');
  await page.getByLabel('Player 1 name').press('Enter');
  assert(await page.getByLabel('Player 2 name').evaluate((e) => e === document.activeElement), 'Enter in a name adds the next player and types in it');
  await page.keyboard.type('Zed');
  await page.keyboard.press('Alt+ArrowUp');
  assert((await page.getByLabel('Player 1 name').inputValue()) === 'Zed', 'Alt+↑ moves a player up');
  const undoNote = page.locator('.undo-note');
  await page.getByRole('button', { name: 'Delete Zed' }).click();
  assert((await undoNote.innerText()).startsWith('Deleted Zed'), '🗑 deletes a player, with a note');
  await undoNote.getByRole('button', { name: '↶ Undo' }).click();
  assert((await page.getByLabel('Player 1 name').inputValue()) === 'Zed', 'and Undo brings them back');
  // A player's right-click menu (before the game).
  const playerNames = () => values(page.getByLabel(/^Player \d name$/));
  await page.locator('[data-place^="player:"] .num').first().click({ button: 'right' });
  const playerMenu = (await texts(page.getByRole('menu').getByRole('menuitem'))).map((t) => t.split('\n')[0]);
  const order = ['🎨 Color…', '🖼️ Picture…', '± Start score…', '✎ Rename', '▲ Move up', '▼ Move down', '🗑 Delete player'];
  assert(
    playerMenu.length === order.length && order.every((x, i) => playerMenu[i].startsWith(x)),
    `right-click a player: color, picture, start score, rename, move, delete: the editors’ one order (${playerMenu.join(', ')})`,
  );
  await page.getByRole('menu').getByRole('menuitem', { name: '± Start score…' }).click();
  await page.waitForFunction(() => document.activeElement?.matches('input.score') && document.activeElement.getAttribute('aria-label') === "Zed's start score");
  assert(true, 'its ± Start score… puts the keys in their start score');
  await page.locator('[data-place^="player:"] .num').first().click({ button: 'right' });
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /▼ Move down/ })
    .click();
  assert((await playerNames()).join() === 'Player 1,Zed', 'its ▼ Move down moves them');
  await page.locator('[data-place^="player:"] .num').nth(1).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '✎ Rename' }).click();
  assert((await typing()) === 'Player 2 name', '✎ Rename types in their name');
  await page.locator('[data-place^="player:"] .num').nth(1).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Delete player' }).click();
  assert(
    (await playerNames()).join() === 'Player 1' && (await undoNote.innerText()).startsWith('Deleted Zed'),
    'and 🗑 Delete player deletes them, with a note',
  );
  await undoNote.getByRole('button', { name: '↶ Undo' }).click();
  await page.getByLabel('Player 2 name').click({ button: 'right' });
  assert(!(await page.getByRole('menu').count()), 'a name box keeps the browser’s own menu');
  // They're kept with the game: back in the editor and on to ▶ Play again, they're there.
  await page.getByRole('button', { name: '◀ Back to editor' }).click();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByLabel('Player 2 name').waitFor();
  assert((await playerNames()).join() === 'Player 1,Zed', 'the players set before the game are kept with it');
  // A name fixed during the show is kept with the game too, as it's made (next week's show has it right), even when the
  // game itself is thrown away: ▶ Start, 👥 Players (I), Zed → Zedd, 🚪 Exit › Discard & leave, then ▶ Play.
  await startNewGame(page);
  const skipIntro = page.getByRole('button', { name: 'Skip intro' });
  if (await skipIntro.count()) await skipIntro.click();
  await page.keyboard.press('i');
  const playersDlg = page.getByRole('dialog', { name: 'Players' });
  await playersDlg.waitFor();
  // (This game has tokens: the name boxes wait behind ✎ Edit players, HOST-UX-SPEC 4.4.)
  await playersDlg.locator('[data-edit-players]').click();
  await playersDlg.getByLabel('Player 2 name').fill('Zedd');
  await playersDlg.getByLabel('Player 2 name').press('Tab');
  await playersDlg.getByRole('button', { name: 'Close' }).click();
  await playersDlg.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: /Exit/ }).click();
  await answerAsk(page.getByRole('button', { name: 'Discard & leave', exact: true }));
  await page.locator('.editor').waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByLabel('Player 2 name').waitFor();
  assert((await playerNames()).join() === 'Player 1,Zedd', `a name fixed during the show is kept with the game (${(await playerNames()).join()})`);
  await page.getByRole('button', { name: '◀ Back to editor' }).click();

  // ---------- Board game ----------
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Board game/ }).click();
  const space = (n) => page.locator('.canvas').getByRole('button', { name: n, exact: true });
  const spaceCount = () => page.locator('.canvas [data-space]').count();
  const at = (n) => space(n).evaluate((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
  const selected = () => page.locator('.canvas .space.sel').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await space('Space 3').click();
  const [x0, y0] = await at('Space 3');
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  assert((await at('Space 3')).join() === [x0 + 20, y0 + 50].join(), 'Alt+arrows move the selected space (10, Shift+Alt 50), as on the RPG map');
  await page.waitForTimeout(1700);
  await page.keyboard.press('Control+z');
  assert((await at('Space 3')).join() === [x0, y0].join(), 'the moves undo as one step');
  await page.keyboard.press('ArrowRight');
  assert(
    (await selected()).join() === 'Space 4' && (await focused()) === 'Space 4',
    'the arrows go to the nearest space that way (it has the focus, and is selected)',
  );
  await page.keyboard.press('ArrowDown');
  assert((await selected()).join() === 'Space 8', 'down too');
  await page.keyboard.press('Shift+ArrowLeft');
  assert((await selected()).join() === 'Space 8,Space 9', 'Shift+arrows add the next one to the selection');
  await page.keyboard.press('ArrowUp');
  assert((await selected()).join() === 'Space 3', 'and a plain arrow picks just one again');
  await page.keyboard.press('Control+d');
  assert(
    (await selected()).join() === 'Space 13' && (await page.locator('.side').innerText()).includes('→ Space 4'),
    'Ctrl+D copies the space, after it on the path',
  );
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  await space('Space 5').click();
  await space('Space 6').click({ modifiers: ['Shift'] });
  assert(
    (await selected()).join() === 'Space 5,Space 6' && (await page.locator('.side h4').innerText()) === '2 spaces selected',
    'Shift+click adds a space to the selection',
  );
  const [a5, a6] = [await at('Space 5'), await at('Space 6')];
  await dragBy(page, space('Space 5'), { x: (await space('Space 5').boundingBox()).x + 60, y: (await space('Space 5').boundingBox()).y + 90 });
  const [b5, b6] = [await at('Space 5'), await at('Space 6')];
  assert(b5[0] - a5[0] === b6[0] - a6[0] && b5[1] - a5[1] === b6[1] - a6[1] && b5[0] !== a5[0], 'dragging one moves the whole selection');
  await page.keyboard.press('Delete');
  assert((await spaceCount()) === 10, 'Delete removes all of them');
  await page.keyboard.press('Control+z');
  assert((await spaceCount()) === 12, 'in one undo step');
  // A box on the empty board selects the spaces in it.
  const cb = await page.locator('.canvas-box').boundingBox();
  await page.mouse.move(cb.x + 4, cb.y + 4);
  await page.mouse.down();
  await page.mouse.move(cb.x + cb.width * 0.6, cb.y + cb.height * 0.3, { steps: 6 });
  await page.mouse.up();
  const boxed = await selected();
  assert(boxed.length >= 2 && boxed.includes('Start'), `a box selects the spaces in it (${boxed.join(', ')})`);
  await page.keyboard.press('Escape');
  // Alt+drag links a space to another; again unlinks.
  await space('Space 2').click();
  await page.keyboard.down('Alt');
  await dragBy(page, space('Space 2'), space('Space 8'));
  await page.keyboard.up('Alt');
  await space('Space 2').click();
  assert((await page.locator('.side').innerText()).includes('→ Space 8'), 'Alt+drag from a space links it to where it is let go');
  await dragBy(page, page.getByRole('button', { name: 'Connect Space 2 to…' }), space('Space 8'));
  assert(!(await page.locator('.side').innerText()).includes('→ Space 8'), 'dragging its ⊕ onto a linked space unlinks it');
  // Right-click a link: reverse it, both ways, remove.
  const l = await page
    .locator('.canvas line.hit')
    .first()
    .evaluate((e) => [e.getAttribute('data-link'), +e.getAttribute('x1'), +e.getAttribute('y1'), +e.getAttribute('x2'), +e.getAttribute('y2')]);
  const scale = cb.width / 1920;
  const mid = { x: cb.x + ((l[1] + l[3]) / 2) * scale, y: cb.y + ((l[2] + l[4]) / 2) * scale };
  await page.mouse.click(mid.x, mid.y, { button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '↔ Both ways' }).click();
  assert((await page.locator('.canvas line[marker-start]').count()) === 1, 'right-click a link → Both ways');
  await page.mouse.click(mid.x, mid.y, { button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '✂ Disconnect' }).click();
  assert((await notice.innerText()).startsWith('Disconnected'), 'and ✂ Disconnect, with a note');
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  // A space's 📍 Send to and ↔ Move, copied for a token's Spend below (it takes the Move, not the Send to).
  await space('Space 2').click();
  const landedOn = page.locator('.side .row', { has: page.getByRole('button', { name: '＋ Add button (when landed on)' }) });
  await landedOn.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /^📍 Send to/ })
    .click();
  await landedOn.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /^↔ Move ±N spaces/ })
    .click();
  await landedOn.getByRole('button', { name: '📋 Copy buttons' }).click();
  // Zones: listed beside the board while nothing is selected, each set up in a space's panel (MERGES-3-SPEC §Z.2). They
  // reorder (the header's ↶ ↷ undo it).
  await page.locator('.bge .canvas').focus();
  await page.keyboard.press('Escape');
  const zoneList = page.locator('[data-zone-list]');
  assert(!(await page.getByRole('button', { name: /Off-board zones/ }).count()), 'the board game has two views: no 🌀 Off-board zones button');
  await zoneList.getByRole('button', { name: '＋ Add zone' }).click();
  // (＋ Add zone selects the new one: its panel shows, the space's without what only a space has.)
  const zonePanel = page.locator('[data-zone-panel]');
  await zonePanel.waitFor();
  const panelHas = async (sel) => (await zonePanel.locator(sel).count()) > 0;
  assert(
    (await zonePanel.getByLabel('Zone name').inputValue()) === 'Shadow Realm' &&
      (await zonePanel.getByRole('button', { name: '＋ Add button' }).count()) === 1 &&
      (await panelHas('[data-field="zone-notes"]')) &&
      (await zonePanel.getByRole('button', { name: '✎ Edit its screen…' }).count()) === 1,
    'a zone’s panel: Name, ✎ Edit its screen…, a Buttons list and Host notes',
  );
  assert(
    !(await panelHas('[aria-label="Space color"]')) &&
      !(await panelHas('[data-space-kind]')) &&
      !(await panelHas('[data-leads]')) &&
      !(await panelHas('[data-space-hidden]')) &&
      !(await panelHas('[data-show-name]')) &&
      !(await zonePanel.getByRole('button', { name: /Icon/ }).count()),
    'and none of a space’s own: no colour, picture, Make it a…, ways on, hidden in play or name on the board',
  );
  // Its Buttons list is written to: the space's two copied buttons paste in (📍 Send to fits a zone's list, as a
  // space's), ＋ Add button adds a third, the Who box names whoever's in the zone, and the zone's row counts them.
  await zonePanel.getByRole('button', { name: '📋 Paste 2 buttons' }).click();
  await zonePanel.getByRole('button', { name: '＋ Add button' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /^💯 Change the score/ })
    .click();
  assert((await zonePanel.locator('.actions [data-action]').count()) === 3, 'a zone’s Buttons list takes pasted buttons and ＋ Add button’s');
  const zoneWho = await zonePanel.getByLabel('Who', { exact: true }).first().locator('option[value="ask"]').innerText();
  assert(zoneWho === 'Whoever’s in it', `a zone button’s Who box says “Whoever’s in it” (${zoneWho})`);
  await zonePanel.getByLabel('Zone name').press('Escape');
  assert((await zonePanel.count()) === 0 && (await zoneList.count()) === 1, 'Esc in a zone’s panel goes back to the zone list');
  const zoneRow = await zoneList.locator('[data-zone-open]').first().innerText();
  assert(zoneRow.endsWith('· 3 buttons'), `the zone’s row counts its buttons (${zoneRow})`);
  await zoneList.getByRole('button', { name: '＋ Add zone' }).click();
  await zonePanel.getByLabel('Zone name').press('Escape');
  const zones = zoneList.locator('[data-zone-open]');
  /** The zones' names, in the list's order (each row's name button: "🌀 Name", "· N buttons" after it when it has some). */
  const zoneNames = async () => (await texts(zones)).map((t) => t.replace(/^🌀\s*/, '').replace(/ · \d+ buttons?$/, ''));
  await zones.nth(1).focus();
  await page.keyboard.press('Alt+ArrowUp');
  assert((await zoneNames()).join() === 'Zone 2,Shadow Realm', 'Alt+↑ on a zone’s row reorders zones');
  await dragBy(page, page.locator('.zone .drag-grip').nth(1), zones.first());
  assert((await zoneNames()).join() === 'Shadow Realm,Zone 2', 'and so does a drag');
  assert(!(await page.locator('.zones').getByRole('button', { name: 'Undo (Ctrl+Z)' }).count()), 'the zone list has no ↶ of its own (the header has it)');
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert((await zoneNames()).join() === 'Zone 2,Shadow Realm', "the header's ↶ undoes");
  await page.getByRole('button', { name: 'Delete zone Zone 2' }).click();
  assert(
    (await zones.count()) === 1 && (await notice.innerText()).startsWith('Deleted zone “Zone 2”') && !dialogs.length,
    'deleting a zone asks nothing and offers Undo',
  );
  // A zone's right-click menu: duplicate, move, delete (and Ctrl+D in it).
  await page.locator('.zone .drag-grip').first().click({ button: 'right' });
  const zoneMenu = (await texts(page.getByRole('menu').getByRole('menuitem'))).map((t) => t.split('\n')[0]);
  assert(
    ['✎ Edit its screen…', '⧉ Duplicate', '▲ Move up', '▼ Move down', '🗑 Delete zone'].every((x) => zoneMenu.some((t) => t.startsWith(x))),
    `right-click a zone: its menu (${zoneMenu.join(', ')})`,
  );
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /⧉ Duplicate/ })
    .click();
  assert((await zoneNames()).join() === 'Shadow Realm,Shadow Realm (copy)', 'its ⧉ Duplicate puts a copy right after it');
  await zones.first().focus();
  await page.keyboard.press('Control+d');
  assert((await zoneNames()).join() === 'Shadow Realm,Shadow Realm (copy 2),Shadow Realm (copy)', 'Ctrl+D on a zone’s row duplicates it');
  await page.keyboard.press('Shift+F10');
  assert(
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: '🗑 Delete zone' })
      .waitFor({ timeout: 3000 })
      .then(
        () => true,
        () => false,
      ),
    'Shift+F10 on a zone’s row opens its menu',
  );
  await page.keyboard.press('Escape');
  await page.locator('.zone .drag-grip').nth(2).click({ button: 'right' });
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /▲ Move up/ })
    .click();
  assert((await zoneNames()).join() === 'Shadow Realm,Shadow Realm (copy),Shadow Realm (copy 2)', 'its ▲ Move up moves it');
  await page.locator('.zone .drag-grip').nth(2).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Delete zone' }).click();
  assert(
    (await zones.count()) === 2 && (await notice.innerText()).startsWith('Deleted zone “Shadow Realm (copy 2)”'),
    'and 🗑 Delete zone deletes it, with a note',
  );
  // A click on a zone's name opens its panel; selecting a space lets go of it (the space's panel shows).
  await zones.first().click();
  assert((await zonePanel.getByLabel('Zone name').inputValue()) === 'Shadow Realm', 'a click on a zone’s name opens its panel');
  // Esc on the board lets go of the zone, as of a space: the list shows again.
  await page.locator('.bge .canvas').focus();
  await page.keyboard.press('Escape');
  assert((await zonePanel.count()) === 0 && (await zoneList.count()) === 1, 'Esc on the board lets go of a selected zone (the zone list shows)');
  await zones.first().click();
  await zonePanel.locator('[data-field="zone-notes"]').fill('Feed the quokka to get out');
  await space('Space 3').click();
  assert((await zonePanel.count()) === 0 && (await page.locator('.side h4').innerText()) === 'Space', 'and selecting a space shows the space’s panel instead');
  // Find's Go there to a zone, from a space selected: the space is let go, the zone's panel shows, its notes in focus.
  await page.keyboard.press('Control+f');
  const findBox = page.getByRole('combobox', { name: 'Find' });
  await findBox.fill('quokka');
  await findBox.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('data-field') === 'zone-notes', null, { timeout: 3000 });
  assert(
    (await zonePanel.getByLabel('Zone name').inputValue()) === 'Shadow Realm' && !(await page.locator('.side h4', { hasText: /^Space$/ }).count()),
    'Find’s Go there to a zone’s notes selects the zone (its panel, not the space’s) and puts the focus in its notes',
  );
  await page.locator('.bge .canvas').focus();
  await page.keyboard.press('Escape');

  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/lists-zones.png` });
  // ---------- Board moves on a token's Spend (MERGES-3-SPEC §B) ----------
  // With a board-game round in the game, ＋ Add button offers the three moves, never 📍 Send to.
  await page.getByRole('button', { name: '💠 Tokens & stats' }).click();
  if (!(await tokenRow('Potion').locator('.actions').count())) await tokenRow('Potion').locator('[data-more]').click();
  // The space's two buttons pasted here: the Move fits, 📍 Send to (a space's only) is left out, and a note says so.
  const had = (await heads()).length;
  await use.getByRole('button', { name: '📋 Paste 2 buttons' }).click();
  const leftOut = toastsIn(page, { hasText: 'can’t work here' });
  await leftOut.waitFor({ timeout: 5000 });
  const leftWords = (await leftOut.innerText()).trim();
  const pasted = await heads();
  assert(
    pasted.length === had + 1 && pasted.at(-1) === '↔ Move ±N spaces' && leftWords === '1 of them can’t work here, so it was left out',
    `a space's Move and Send to pasted on a token's Spend: the Move only, and a note (${pasted.join()} / ${leftWords})`,
  );
  await use.locator('.act .del').last().click();
  await use.getByRole('button', { name: '＋ Add button' }).click();
  assert(
    (await boardKinds()).join() === '↔ Move ±N spaces,⏭ Skip next turn,🔁 Roll again',
    `a token's Spend offers ↔ Move, ⏭ Skip and 🔁 Roll again once the game has a board-game round, not Send to (${await boardKinds()})`,
  );
  await page.getByRole('menuitem', { name: '↔ Move ±N spaces' }).click();
  assert(
    (await heads()).at(-1) === '↔ Move ±N spaces' && (await use.locator('.act').last().getByLabel('Who', { exact: true }).inputValue()) === 'ask',
    'it adds a Move for whoever spent it',
  );
  await use.locator('.act .del').last().click();
  // And a wheel's slice: the same three, never Send to.
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await page.getByRole('list', { name: 'Wheels' }).getByRole('button').first().click();
  const slice1 = page.locator('.seg').first();
  if (!(await slice1.getByRole('button', { name: '＋ Add button' }).count())) await slice1.getByRole('button', { name: /More details for slice 1$/ }).click();
  await slice1.getByRole('button', { name: '＋ Add button' }).click();
  assert(
    (await boardKinds()).join() === '↔ Move ±N spaces,⏭ Skip next turn,🔁 Roll again',
    `a wheel slice offers them too once the game has a board-game round, not Send to (${await boardKinds()})`,
  );
  await page.keyboard.press('Escape');
  // ---------- 💯 Change the score: one row in every list, and its card (MERGES-3-SPEC §S) ----------
  // A board of two spaces, an RPG screen with an Old chest, a 🔒 Lockpick token and a wheel whose Bankrupt slice sets the
  // score to 0 as a card.
  const ssp = (id, name, x, next) => ({ id, name, x, y: 500, color: '#4363d8', next });
  writeFileSync(
    resultsPath('lists-score.json'),
    JSON.stringify({
      id: 'g_lists_score',
      version: 2,
      title: 'Score buttons',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: true,
        defaultTimerSeconds: null,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: true,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
        maxPlayers: 8,
      },
      players: [
        { id: 'p1', name: 'Ann', color: '#e6194b' },
        { id: 'p2', name: 'Bob', color: '#3cb44b' },
      ],
      statFields: [{ id: 'f_pick', name: 'Lockpick', type: 'number', start: 1, audience: 'hidden', display: 'counter', min: 0, spendCost: 1 }],
      rounds: [
        {
          id: 'r_score',
          name: 'Score board',
          mode: 'boardgame',
          slide: { background: { color: '#1d5e3a' }, elements: [] },
          spaces: [ssp('s0', 'Start', 400, ['s1']), ssp('s1', 'Vault', 1200, [])],
          mover: { kind: 'step' },
          zones: [],
        },
        { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' },
      ],
      // (An RPG round's world: one screen with an Old chest, its Buttons list empty.)
      worlds: [
        {
          id: 'w1',
          name: 'World',
          maps: [
            {
              id: 'm1',
              name: 'Overworld',
              cols: 1,
              rows: 1,
              screens: [
                {
                  id: 's_start',
                  name: 'Start',
                  col: 0,
                  row: 0,
                  slide: {
                    background: { color: '#2f6b3a' },
                    elements: [
                      {
                        id: 'el_chest',
                        name: 'Old chest',
                        kind: 'shape',
                        shape: 'rect',
                        x: 300,
                        y: 300,
                        w: 160,
                        h: 160,
                        rotation: 0,
                        opacity: 1,
                        zIndex: 1,
                        fill: '#887755',
                        stroke: '#000',
                        strokeWidth: 0,
                        radius: 0,
                        role: { class: 'interactable', actions: [] },
                      },
                    ],
                  },
                },
              ],
              visibility: 'discovered',
              showExits: true,
              revealNeighbors: false,
              diagonals: false,
              wrap: false,
              transition: 'cut',
            },
          ],
        },
      ],
      media: [],
      audio: {},
      theme: {},
      wheels: [
        {
          id: 'w_prizes',
          name: 'Prizes',
          spinDurationMs: 800,
          removeAfterLanding: false,
          segments: [
            {
              id: 'bk',
              label: 'Bankrupt',
              color: '#000000',
              weight: 1,
              actions: [{ id: 'bkscore', do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 0 } }],
            },
            { id: 'cash', label: '+$500', color: '#3cb44b', weight: 1, actions: [{ id: 'cashscore', do: 'score', amount: 500, card: true }] },
          ],
        },
      ],
    }),
  );
  await openGameFile(page, resultsPath('lists-score.json'));
  await answerReplace(page, 'Discard');
  await page.getByText(/^Opened “Score buttons”/).waitFor();
  // The slice's row: its kind (set to), the card ticked and fixed, and when the card shows.
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await page.getByRole('list', { name: 'Wheels' }).getByRole('button').filter({ hasText: 'Prizes' }).first().click();
  const bankrupt = page.locator('.seg').first();
  if (!(await bankrupt.getByRole('button', { name: '＋ Add button' }).count()))
    await bankrupt.getByRole('button', { name: /More details for slice 1( •)?$/ }).click();
  const scoreKind = (scope) => scope.getByLabel('What it does to the score', { exact: true });
  const cardTick = (scope) => scope.getByLabel('Host confirms as a card', { exact: true });
  assert((await scoreKind(bankrupt).inputValue()) === 'setScore', 'a Bankrupt slice’s 💯 Change the score row says what it does: Set the score to');
  assert((await cardTick(bankrupt).isChecked()) && (await cardTick(bankrupt).isDisabled()), 'its Host confirms as a card is ticked, and can’t be unticked');
  assert((await bankrupt.locator('[data-score-hint]').innerText()) === 'The card shows when it lands.', 'on a slice the card shows when it lands');
  // Copied to a space's “when landed on”: it keeps its kind and its card (only “+ dice total × N” stays a die face's).
  await bankrupt.getByRole('button', { name: '📋 Copy buttons' }).click();
  await roundTabsIn(page, { hasText: 'Score board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Vault', exact: true }).click();
  const vaultLanded = page.locator('.side .row', { has: page.getByRole('button', { name: '＋ Add button (when landed on)' }) });
  await vaultLanded.getByRole('button', { name: '📋 Paste 1 button' }).click();
  const side = page.locator('.side');
  assert(
    await until(async () => (await scoreKind(side).count()) === 1 && (await scoreKind(side).inputValue()) === 'setScore'),
    'a slice’s 💯 Change the score pasted on a space keeps its kind (Set the score to)',
  );
  assert((await cardTick(side).isChecked()) && (await cardTick(side).isDisabled()), 'and its card');
  assert(
    (await side.locator('[data-score-hint]').innerText()) === 'Press the button, then confirm on the card.',
    'on a space the row says the button puts up the card, to confirm there',
  );
  assert(!(await side.getByLabel('Who', { exact: true }).count()), 'a card is for whoever set it off: no Who');
  // (A space's broken button is listed by where it is, not why: the line it would print.)
  assert(!(await page.locator('nav .problem', { hasText: 'a button on “Vault” points nowhere' }).count()), 'the checklist doesn’t flag it');
  // Pasted on an RPG object's Buttons list too: the same row, its kind and its card.
  await roundTabsIn(page, { hasText: 'Adventure' }).click();
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  await page.locator('.layers .row', { hasText: 'Old chest' }).locator('.txt').click();
  await page.getByLabel('Object class').waitFor();
  const obj = page.locator('section.obj');
  await obj.getByRole('button', { name: '📋 Paste 1 button' }).click();
  assert(
    await until(async () => (await scoreKind(obj).count()) === 1 && (await scoreKind(obj).inputValue()) === 'setScore'),
    'pasted on an RPG object, a slice’s 💯 Change the score keeps its kind (Set the score to)',
  );
  assert((await cardTick(obj).isChecked()) && (await cardTick(obj).isDisabled()), 'and its card, on the object too');
  assert(
    (await obj.locator('[data-score-hint]').innerText()) === 'Press the button, then confirm on the card.' &&
      !(await obj.getByLabel('Who', { exact: true }).count()),
    'on an object the row says the button puts up the card, with no Who',
  );
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  // A 🔒 token's Spend: the same row, plain points first (with a Who), then a steal, always a card.
  await page.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
  await tokenRow('Lockpick').locator('[data-more]').click();
  const spend = tokenRow('Lockpick').locator('.actions');
  await spend.getByRole('button', { name: '＋ Add button' }).click();
  await page.getByRole('menuitem', { name: /Change the score/ }).click();
  assert((await scoreKind(spend).inputValue()) === 'addPoints', 'a token’s Spend gets the same 💯 Change the score row: plain points first');
  assert(await until(() => spend.getByLabel('Points', { exact: true }).evaluate((e) => e === document.activeElement)), 'with its points box focused');
  assert(
    !(await cardTick(spend).isChecked()) && !(await cardTick(spend).isDisabled()) && (await spend.getByLabel('Who', { exact: true }).count()) === 1,
    'unticked, with a Who',
  );
  await scoreKind(spend).selectOption('steal');
  assert(await until(async () => (await cardTick(spend).isChecked()) && (await cardTick(spend).isDisabled())), 'set to Steal, its card is ticked and fixed');
  assert(
    !(await spend.getByLabel('Who', { exact: true }).count()) &&
      (await spend.locator('[data-score-hint]').innerText()) === 'Press the button, then confirm on the card.' &&
      (await spend.getByLabel('Points to steal', { exact: true }).count()) === 1,
    'with no Who, the card’s hint and its points to steal',
  );

  // ---------- Buttons pasted into another game use its own Gold when it has the same one (MERGES-3-SPEC §X) ----------
  // Three games, each a board of two spaces and a Gold token: “Bank” in the first gives 3 Gold. The second's Gold is
  // the same but for its id; the third's is another thing to hold (it has a price: a token matches only when it's the
  // same to hold, its price, slot, Spend buttons, one of a kind).
  /** @param {string} id @param {string} title @param {object} more @param {object[]} onLand */
  const goldGame = (id, title, more, onLand) => ({
    id,
    version: 2,
    title,
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: [
      { id: 'p1', name: 'Ann', color: '#e6194b' },
      { id: 'p2', name: 'Bob', color: '#3cb44b' },
    ],
    statFields: [{ id: `${id}_gold`, name: 'Gold', type: 'number', start: 10, min: 0, audience: 'sheet', display: 'counter', ...more }],
    rounds: [
      {
        id: `${id}_r`,
        name: 'Gold board',
        mode: 'boardgame',
        slide: { background: { color: '#1d5e3a' }, elements: [] },
        spaces: [
          { id: 's1', name: 'Bank', x: 500, y: 500, color: '#4363d8', next: ['s2'], onLand },
          { id: 's2', name: 'Vault', x: 1200, y: 500, color: '#4363d8', next: [] },
        ],
        mover: { kind: 'step' },
        zones: [],
      },
    ],
    media: [],
    audio: {},
    dice: [],
    theme: {},
    wheels: [],
  });
  writeFileSync(
    resultsPath('lists-gold-a.json'),
    JSON.stringify(goldGame('g_gold_a', 'Gold A', {}, [{ id: 'give3', do: 'stat', field: 'g_gold_a_gold', op: 'add', amount: 3 }])),
  );
  writeFileSync(resultsPath('lists-gold-b.json'), JSON.stringify(goldGame('g_gold_b', 'Gold B', {}, [])));
  writeFileSync(resultsPath('lists-gold-c.json'), JSON.stringify(goldGame('g_gold_c', 'Gold C', { price: 4 }, [])));
  const goldSide = page.locator('.side');
  const vaultButtons = page.locator('.side .row', { has: page.getByRole('button', { name: '＋ Add button (when landed on)' }) });
  /** The space's side panel. @param {string} name */
  const openSpace = async (name) => {
    await roundTabsIn(page, { hasText: 'Gold board' }).click();
    await page.locator('.canvas').getByRole('button', { name, exact: true }).click();
  };
  const goldTokens = async () => {
    await page.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
    return (await values(tokenNames)).join();
  };
  await openGameFileAnyway(page, resultsPath('lists-gold-a.json'), 'Gold A');
  await openSpace('Bank');
  await goldSide.getByRole('button', { name: '📋 Copy buttons' }).click();
  // Into a game with the same Gold: its own Gold, and a toast says so.
  await openGameFileAnyway(page, resultsPath('lists-gold-b.json'), 'Gold B');
  await openSpace('Vault');
  await vaultButtons.getByRole('button', { name: '📋 Paste 1 button' }).click();
  const usedGold = toastsIn(page, { hasText: 'Used this game’s “Gold”' });
  await usedGold.waitFor({ timeout: 5000 });
  assert((await goldSide.locator('.act').count()) === 1, 'the “Give 3 Gold” button pasted into a game with the same Gold');
  assert((await goldTokens()) === 'Gold', 'it uses that game’s own Gold: one Gold, and a toast says “Used this game’s “Gold””');
  /** The pasted button's token, as its Token picker reads. */
  const pastedToken = async () => {
    await openSpace('Vault');
    return await goldSide
      .locator('.act')
      .getByLabel('Token', { exact: true })
      .evaluate((e) => /** @type {HTMLSelectElement} */ (e).selectedOptions[0]?.text ?? '');
  };
  const inB = await pastedToken();
  assert(inB.includes('Gold') && !inB.includes('⚠') && !inB.includes('(copy)'), `the pasted button gives that game’s own Gold (${inB})`);
  // Into a game whose Gold is another: it comes in as “Gold (copy)”, said; one Ctrl+Z takes the button and the copy away.
  await openGameFileAnyway(page, resultsPath('lists-gold-c.json'), 'Gold C');
  await openSpace('Vault');
  await vaultButtons.getByRole('button', { name: '📋 Paste 1 button' }).click();
  const copiedGold = toastsIn(page, { hasText: 'Brought the pasted “Gold” token as a copy' });
  await copiedGold.waitFor({ timeout: 5000 });
  assert((await goldTokens()) === 'Gold,Gold (copy)', 'pasted into a game whose Gold differs, its Gold comes in as “Gold (copy)”, and a toast says so');
  const inC = await pastedToken();
  assert(inC.includes('Gold (copy)') && !inC.includes('⚠'), `the pasted button gives the copy, not this game’s other Gold (${inC})`);
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert(await until(async () => (await goldTokens()) === 'Gold'), 'one Undo takes the copy away…');
  await openSpace('Vault');
  assert(await until(async () => (await goldSide.locator('.act').count()) === 0), '…and the pasted button with it');
  // (Redo brings both back: the game is changed, so the next Open… asks.)
  await page.locator('.editor > header').getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
  assert(await until(async () => (await goldTokens()) === 'Gold,Gold (copy)'), 'Redo brings the button and the copy back together');

  // ---------- A 🎲 Roll dice button remembers its saved dice by id (MERGES-3-SPEC §L) ----------
  // A board of three spaces, from a file: “Fate” gets a Roll dice button for saved “Fate dice”, made here. (“Finish”
  // has one from an older app, which named its saved dice “Old dice”: linked by id as the file opens.)
  const sp = (id, name, x, next) => ({ id, name, x, y: 500, color: '#4363d8', next });
  writeFileSync(
    resultsPath('lists-dice.json'),
    JSON.stringify({
      id: 'g_lists_dice',
      version: 2,
      title: 'Dice by id',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: true,
        defaultTimerSeconds: null,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: true,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
        maxPlayers: 8,
      },
      players: [
        { id: 'p1', name: 'Ann', color: '#e6194b' },
        { id: 'p2', name: 'Bob', color: '#3cb44b' },
      ],
      rounds: [
        {
          id: 'r_dice',
          name: 'Dice board',
          mode: 'boardgame',
          slide: { background: { color: '#1d5e3a' }, elements: [] },
          spaces: [
            sp('b0', 'Start', 400, ['b1']),
            sp('b1', 'Fate', 900, ['b2']),
            { ...sp('b2', 'Finish', 1400, []), onLand: [{ id: 'oldroll', do: 'dice', dice: 'Old dice' }] },
          ],
          mover: { kind: 'step' },
          zones: [],
        },
      ],
      media: [],
      audio: {},
      dice: [{ id: 'old', name: 'Old dice', showTotal: true, dice: [{ id: 'od', sides: 6, count: 2 }] }],
      theme: {},
      wheels: [],
    }),
  );
  await openGameFile(page, resultsPath('lists-dice.json'));
  await answerReplace(page, 'Discard');
  await page.getByText(/^Opened “Dice by id”/).waitFor();
  const diceList = page.getByRole('list', { name: 'Dice' }).getByRole('button');
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await page.getByRole('button', { name: '＋ Add dice' }).click();
  await page.getByLabel('Dice name', { exact: true }).fill('Fate dice');
  assert(await until(async () => (await texts(diceList)).join() === 'Old dice,Fate dice'), 'the new dice are named “Fate dice”');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Fate', exact: true }).click();
  await page.locator('.side').getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /🎲 Roll dice/ })
    .click();
  const diceBox = page.locator('.side').getByLabel('Dice', { exact: true });
  // (Typed as its name in another case: it links them, and the box says their name.)
  await diceBox.fill('fate dice');
  assert(
    await until(async () => (await diceBox.inputValue()) === 'Fate dice'),
    'a Roll dice button’s box links saved dice typed in any case, and shows their name',
  );
  // Renamed: the row follows.
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Fate dice' }).click();
  await page.getByLabel('Dice name', { exact: true }).fill('Chaos dice');
  assert(await until(async () => (await texts(diceList)).join() === 'Old dice,Chaos dice'), 'the dice renamed “Chaos dice”');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Fate', exact: true }).click();
  assert(await until(async () => (await diceBox.inputValue()) === 'Chaos dice'), 'the dice renamed: the button’s row says their new name');
  // Deleted: the row and the checklist say so; Undo brings them back.
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Chaos dice' }).click();
  await page.getByRole('button', { name: '🗑 Delete dice' }).click();
  const goneLine = page.locator('nav .problem', { hasText: 'a button on “Fate” points nowhere' });
  await goneLine.waitFor();
  assert((await goneLine.count()) === 1, 'the dice deleted: the checklist names the space whose Roll dice button rolled them');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Fate', exact: true }).click();
  await page.locator('.side .warn', { hasText: 'These dice were deleted' }).waitFor();
  // (The button was linked as “Fate dice” and the dice renamed since: deleting them puts the name they had last in its box.)
  assert((await diceBox.inputValue()) === 'Chaos dice', `and its row says the dice were deleted, by the name they had (${await diceBox.inputValue()})`);
  // Copied and pasted on another space, the button keeps its link: flagged there too, not a box saying “Chaos dice”.
  await page.locator('.side').getByRole('button', { name: '📋 Copy buttons' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Finish', exact: true }).click();
  const whenLanded = page.locator('.side .row', { has: page.getByRole('button', { name: '＋ Add button (when landed on)' }) });
  await whenLanded.getByRole('button', { name: '📋 Paste 1 button' }).click();
  await page.locator('.side .warn', { hasText: 'These dice were deleted' }).waitFor();
  const bothLine = page.locator('nav .problem', { hasText: '2 buttons on spaces point nowhere' });
  await bothLine.waitFor();
  assert((await bothLine.count()) === 1, 'a pasted copy of a button whose dice were deleted stays flagged, in its row and the checklist');
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await goneLine.waitFor();
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await goneLine.waitFor({ state: 'detached' });
  // (Undo may go to where the step was taken: back to the space.)
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Fate', exact: true }).click();
  assert(await until(async () => (await diceBox.inputValue()) === 'Chaos dice'), 'Undo brings the dice back, the button linked to them again');
  // A button typed with a name before any dice had it, then dice given that name: leaving the name box links it, as a
  // step (so the next load has nothing to link, which would start the undo history again), and the next rename keeps it.
  await page.locator('.canvas').getByRole('button', { name: 'Start', exact: true }).click();
  await page.locator('.side').getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /🎲 Roll dice/ })
    .click();
  await diceBox.fill('Luck');
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Chaos dice' }).click();
  const diceName = page.getByLabel('Dice name', { exact: true });
  await diceName.fill('Luck');
  assert(await until(async () => (await texts(diceList)).join() === 'Old dice,Luck'), 'the dice renamed “Luck”, the name typed in Start’s button');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  const undoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(
    await until(async () => ((await undoTitle()) ?? '').includes('Linked 1 🎲 Roll dice button to “Luck”')),
    `leaving the name box links Start’s button to the dice, as a step (${await undoTitle()})`,
  );
  // Undone, the link alone: Start's button rolls “Luck” by name again, for the rename key by key below to link it first.
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  const redoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Redo (Ctrl+Y)' }).getAttribute('title');
  assert(
    await until(async () => ((await redoTitle()) ?? '').includes('Linked 1 🎲 Roll dice button to “Luck”')),
    `Undo takes back the link only (${await redoTitle()})`,
  );
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Luck' }).click();
  await diceName.click();
  await diceName.press('End');
  await page.keyboard.type('y dice');
  assert(await until(async () => (await texts(diceList)).join() === 'Old dice,Lucky dice'), 'renamed again, key by key: “Lucky dice”');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Start', exact: true }).click();
  assert(
    await until(async () => (await diceBox.inputValue()) === 'Lucky dice'),
    'a button that rolled the dice by name is linked as they are renamed: its row says their new name',
  );
  // Finish's button, from the older file, linked as it opened: renamed from the list (F2), the dice keep it.
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Old dice' }).click();
  await page.keyboard.press('F2');
  const renameBox = page.getByRole('list', { name: 'Dice' }).getByLabel('Dice name', { exact: true });
  await renameBox.fill('Ancient dice');
  await renameBox.press('Enter');
  assert(await until(async () => (await texts(diceList)).join() === 'Ancient dice,Lucky dice'), 'F2 on dice in the list renames them “Ancient dice”');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.locator('.canvas').getByRole('button', { name: 'Finish', exact: true }).click();
  assert(
    await until(async () => (await diceBox.inputValue()) === 'Ancient dice'),
    'a button from an older file that named its dice is linked as it opens: renamed from the list, its row says their new name',
  );
  // A button that says a name no dice have, then dice renamed to it from the list (F2): the rename links it, so a reload
  // has nothing to link and the undo history goes on.
  await page.locator('.side').getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /🎲 Roll dice/ })
    .click();
  await diceBox.last().fill('Gold dice');
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  await diceList.filter({ hasText: 'Ancient dice' }).click();
  await page.keyboard.press('F2');
  await renameBox.fill('Gold dice');
  await renameBox.press('Enter');
  assert(await until(async () => (await texts(diceList)).join() === 'Gold dice,Lucky dice'), 'F2 renames the dice “Gold dice”, the name a button says');
  // (The autosave is written a moment after the last change.)
  await page.waitForTimeout(900);
  await page.reload();
  await page.getByRole('button', { name: 'Open…' }).waitFor();
  assert(
    await until(async () => ((await undoTitle()) ?? '').includes('Renamed dice “Ancient dice” to “Gold dice”')),
    `a reload keeps the undo history: the rename linked the button that said the new name (${await undoTitle()})`,
  );
  // Its Undo and Redo come back to the dice, not to the space whose button it linked.
  const diceNamed = async (name) => (await diceName.count()) === 1 && (await diceName.inputValue()) === name;
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert(await until(() => diceNamed('Ancient dice')), 'Undo of the rename shows the dice, named “Ancient dice” again');
  await page.locator('.editor > header').getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
  assert(await until(() => diceNamed('Gold dice')), 'and Redo shows them, named “Gold dice”');
  // Dice named “d6”, what a board game moves by at first: picking 🎲 Dice in Move by and adding a board-game round link
  // it to them (✎ Edit dice beside the box), so a reload has nothing to link and the undo history goes on.
  await diceName.fill('d6');
  assert(await until(async () => (await texts(diceList)).join() === 'd6,Lucky dice'), 'the dice renamed “d6”');
  await roundTabsIn(page, { hasText: 'Dice board' }).click();
  await page.getByLabel('Move by').selectOption('dice');
  const editDice = page.getByRole('button', { name: '✎ Edit dice' });
  assert(await until(async () => (await editDice.count()) === 1), 'Move by › 🎲 Dice moves by the saved dice named “d6”');
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Board game/ }).click();
  assert(
    await until(async () => (await page.locator('[data-round-name]').inputValue()) !== 'Dice board' && (await editDice.count()) === 1),
    'and so does a board-game round added now',
  );
  // (The autosave is written a moment after the last change.)
  await page.waitForTimeout(900);
  const added = await undoTitle();
  await page.reload();
  await page.getByRole('button', { name: 'Open…' }).waitFor();
  assert(
    !!added?.includes('Added') && (await until(async () => (await undoTitle()) === added)),
    `a reload keeps the undo history: the new round’s Move by was linked already (${added} / ${await undoTitle()})`,
  );
  // (Back to the one round, one space a turn.)
  for (let i = 0; i < 2; i++) await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert(
    await until(async () => (await roundTabsIn(page).count()) === 1 && (await page.getByLabel('Move by').inputValue()) === 'step'),
    'Undo takes the round away again, then puts Move by back',
  );
  // In play: the space's card has 🎲 Roll Lucky dice, and it rolls them.
  await page.getByRole('button', { name: '▶ Play' }).click();
  await startNewGame(page);
  await page.locator('.bh').waitFor();
  if (await stageBoxIn(page).locator('.title-card').count()) await stageBoxIn(page).locator('.title-card').click();
  // (Fate is a way on from Start, so a click on it would move Ann there: the 📍 Spaces… list opens its card.)
  await page.getByLabel("Open a space's card").selectOption('b1');
  const fateCard = page.getByRole('dialog', { name: 'Space: Fate' });
  await fateCard.getByRole('button', { name: 'Roll Lucky dice' }).click();
  assert(await until(async () => (await stageBoxIn(page).locator('.ov').count()) === 1), 'the space’s card says “Roll Lucky dice”, and it rolls them on stage');

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
  console.log('lists: all passed');
} catch (e) {
  console.error(e);
  await failureShots('lists', page);
  process.exitCode = 1;
} finally {
  await browser.close();
}
