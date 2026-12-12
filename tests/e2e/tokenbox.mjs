// @ts-check
// The 💠 New token box in the editor (docs/HOST-UX-SPEC.md 2.2–2.4): one box, on anything.
// 1. An RPG screen: a file dropped on it is selected; right-click it › 💠 Make this a token…, a name, Enter: a token one
//    of a kind and on the plates, with that picture, and the picture a pile of it, in two clicks and a name. The box's
//    name starts empty for a file called secret-boss.png. Class › 💠 Tokens opens the box (Cancel leaves the class as it
//    was), and 💠 Tokens ▾ › ＋ New token… with nothing selected makes a token from a bare name and a pile of its words
//    (with that pile selected, a second one goes down beside it: a pile is never taken over).
//    Every list of tokens ends with ＋ New token…: a pile's token, a button's 💠 Give or take tokens; and in 💠 Tokens &
//    stats the list's ＋ New token… and a shop's ＋ Add token to sell ▾.
// 2. A board space: ＋ Token on this space… makes the token, named after it, and a landing button that gives one.
// 3. A tile's slide: right-click a picture › 💠 Make this a token… opens its 💠 Prize section's box, scrolled into
//    sight with the keys in it; a text box's words start its name.
// 4. A Slides round's slide: a picture made a token is a prize there, and in a show the 💠 Give group hands it to the
//    player picked (nobody picked: it asks); a board game zone's screen has 💠 Tokens ▾ and the line too, and while it's
//    on screen in a show its 💠 Give group, on the board game's tools row, names whose turn it is (2.4).
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  assertEq,
  editorReady,
  failureShots,
  inspectorIn,
  launchChromium,
  hostPanelIn,
  openMenu,
  playWithPlayers,
  roundTabsIn,
  section,
  startNewGame,
  stored,
  toastsIn,
  untilWith,
} from './helpers.mjs';

const file = appFile();
const until = untilWith({ timeout: 10_000, every: 50 });
const browser = await launchChromium();
/** @type {string[]} */
const errors = [];
/** @typedef {import('playwright-core').Page} Page */
/** @typedef {import('playwright-core').Locator} Locator */

/** A new editor page. @param {string} name */
async function editor(name) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  // (The update check: never the real GitHub.)
  await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await page.goto(pathToFileURL(file).href);
  await editorReady(page);
  return page;
}
/** Its words, on one line. @param {Locator} l */
const line = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
/** The New token box's ticks: One of a kind, On the plates, 🔒 Host only. @param {Locator} box */
const ticks = (box) => Promise.all(['One of a kind', 'On the plates', '🔒 Host only'].map((t) => box.getByRole('checkbox', { name: t }).isChecked()));
/** The newest step, as ↶'s tooltip says it. @param {Page | Locator} where */
const undoSays = async (where) =>
  ((await where.getByRole('button', { name: 'Undo (Ctrl+Z)' }).first().getAttribute('title')) ?? '').replace(/^Undo: | \(Ctrl\+Z\)$/g, '');
/** Right-click an item on a slide, where it's drawn (the canvas's hit layer takes the click). @param {Page} page @param {Locator} el */
async function rightClick(page, el) {
  const r = await el.boundingBox();
  if (!r) throw new Error('not drawn');
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2, { button: 'right' });
}
/** A picture made in the page, as a DataTransfer of one PNG file called `name`. @param {Page} page @param {string} name */
const picture = (page, name) =>
  page.evaluateHandle(async (name) => {
    const c = new OffscreenCanvas(60, 60);
    const g = c.getContext('2d');
    if (g) g.fillStyle = '#c33';
    g?.fillRect(0, 0, 60, 60);
    const d = new DataTransfer();
    d.items.add(new File([await c.convertToBlob({ type: 'image/png' })], name, { type: 'image/png' }));
    return d;
  }, name);

try {
  // ===================================================================================================================
  section('An RPG screen: a dropped picture made a token in two clicks and a name');
  const page = await editor('screen');
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /RPG/ }).click();
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  const canvas = page.locator('.canvas');
  await canvas.waitFor();
  const insp = inspectorIn(page);
  const items = canvas.locator('.slide .el');
  const before = await items.count();
  const stage = await canvas.locator('.stage').boundingBox();
  if (!stage) throw new Error('no stage');
  await canvas.dispatchEvent('drop', {
    dataTransfer: await picture(page, 'secret-boss.png'),
    clientX: stage.x + stage.width / 3,
    clientY: stage.y + stage.height / 2,
  });
  await until(async () => (await items.count()) === before + 1, { what: 'the dropped picture on the screen' });
  const boss = items.last();
  const makeBtn = insp.getByRole('button', { name: '💠 Make this a token…' });
  await makeBtn.waitFor();
  assertEq(await insp.getByLabel('Object class').inputValue(), '', 'a file dropped on a screen is selected: its panel is open, Scenery');
  const box = page.getByRole('dialog', { name: 'New token', exact: true });
  const name = box.getByRole('textbox', { name: 'Name', exact: true });
  await rightClick(page, boss);
  await page.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  await name.waitFor();
  assertEq(
    [await name.inputValue(), await line(box.locator('[data-token-look]')), await box.locator('[data-token-look] img').count(), await ticks(box)],
    ['', 'Look: this picture', 1, [true, true, false]],
    'right-click › 💠 Make this a token…: the box, its name empty (the file is secret-boss.png), this picture, one of a kind and on the plates',
  );
  await until(() => name.evaluate((e) => e === document.activeElement), { what: 'the keys in the name box' });
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await insp.getByLabel('Object class').inputValue(), await items.count()],
    ['', before + 1],
    'Esc puts the box away: nothing made, the screen still open',
  );
  await rightClick(page, boss);
  await page.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  await name.fill('Boss Key');
  await page.keyboard.press('Enter');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await insp.getByLabel('Object class').inputValue(), await insp.getByLabel('Token', { exact: true }).locator('option:checked').innerText()],
    ['item', 'Boss Key'],
    'named and Enter: the picture is a pile of the new token',
  );
  assertEq(await undoSays(page), 'New token “Boss Key” from this picture: a pile here', 'in one step that says so');

  section('Class › 💠 Tokens opens the box; Cancel leaves the class as it was');
  await page.getByRole('button', { name: /◼ Shape/ }).click();
  await page.getByRole('button', { name: '▭ Rectangle' }).click();
  const cls = insp.getByLabel('Object class');
  await until(async () => (await insp.getByRole('button', { name: '💠 Make this a token…' }).count()) === 0, { what: 'the rectangle selected' });
  await cls.selectOption('item');
  await name.waitFor();
  assertEq(
    [await cls.inputValue(), await name.inputValue(), await box.getByRole('textbox', { name: 'Emoji' }).count(), await ticks(box)],
    ['', '', 1, [false, true, false]],
    'a shape set to 💠 Tokens: the box, with an emoji box (nothing to look like), the class not changed yet',
  );
  await box.getByRole('button', { name: 'Cancel' }).click();
  await box.waitFor({ state: 'detached' });
  assertEq(await cls.inputValue(), '', 'Cancel: still Scenery');
  await cls.selectOption('item');
  await name.fill('Gem');
  await box.getByRole('textbox', { name: 'Emoji' }).fill('💎');
  await box.getByRole('textbox', { name: 'Emoji' }).press('Enter');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await cls.inputValue(), await insp.getByLabel('Token', { exact: true }).locator('option:checked').innerText()],
    ['item', '💎 Gem'],
    'a name and Enter: a pile of the new token',
  );

  section('💠 Tokens ▾ › ＋ New token… with nothing selected: a bare name, and a pile of its words');
  await page.keyboard.press('Escape');
  await canvas.click({ position: { x: 4, y: 4 } });
  await until(async () => (await insp.getByLabel('Object class').count()) === 0, { what: 'nothing selected' });
  const count = await items.count();
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await openMenu(page).getByRole('menuitem', { name: '＋ New token…' }).click();
  await name.fill('Gold');
  await box.getByRole('textbox', { name: 'Emoji' }).fill('🪙');
  await box.getByRole('button', { name: '＋ Make token' }).click();
  await until(async () => (await items.count()) === count + 1, { what: 'a pile of Gold on the screen' });
  assertEq(
    [
      ((await items.last().textContent()) ?? '').replace(/\s+/g, ' ').trim(),
      await insp.getByLabel('Token', { exact: true }).locator('option:checked').innerText(),
      await undoSays(page),
    ],
    ['🪙 Gold', '🪙 Gold', 'New token “Gold” and a pile of it here'],
    'its emoji and name as words, a pile of it, one step',
  );
  // The Gold pile, still selected, stays a pile of Gold: the box is a bare name's, and a new pile goes down.
  const goldId = await page.locator('[data-layer].sel').getAttribute('data-layer');
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await openMenu(page).getByRole('menuitem', { name: '＋ New token…' }).click();
  await name.waitFor();
  assertEq(
    [await name.inputValue(), await box.locator('[data-token-look]').count(), await box.getByRole('textbox', { name: 'Emoji' }).count()],
    ['', 0, 1],
    'a second ＋ New token… with the new pile selected: a bare name’s box (an emoji box, not “Look: its words”)',
  );
  await name.fill('Coin');
  await name.press('Enter');
  await until(async () => (await items.count()) === count + 2, { what: 'a pile of Coin beside the Gold one' });
  assertEq(
    [await insp.getByLabel('Token', { exact: true }).locator('option:checked').innerText(), await undoSays(page)],
    ['Coin', 'New token “Coin” and a pile of it here'],
    'a pile of the new token placed, one step',
  );
  // (Picked in Layers: the Coin pile may be drawn over it.)
  await page.locator(`[data-layer="${goldId}"]`).click();
  await until(async () => (await insp.getByLabel('Token', { exact: true }).locator('option:checked').innerText()) === '🪙 Gold', {
    what: 'the Gold pile selected, still a pile of Gold',
  });
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await openMenu(page).getByRole('menuitem', { name: '＋ New token…' }).click();
  await name.fill('boss key');
  assertEq(
    [await line(box.locator('[data-token-said]')), await box.getByRole('button', { name: 'Use Boss Key' }).count()],
    ['“Boss Key” is a token already: this uses it', 1],
    'a name the game has: the box says it uses that token',
  );
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'detached' });

  section('Every list of tokens ends with ＋ New token…: a pile’s, a button’s');
  // (Picked in Layers: the rectangle is over it now.)
  await page.locator('[data-layer]', { hasText: 'secret-boss.png' }).click();
  const pileToken = insp.getByLabel('Token', { exact: true }).first();
  await until(async () => (await pileToken.locator('option:checked').innerText()) === 'Boss Key', { what: 'the Boss Key pile picked' });
  const pileOptions = (await pileToken.locator('option').allInnerTexts()).map((t) => t.trim());
  assertEq(
    [pileOptions.at(-1), pileOptions.some((t) => t.startsWith('One named after it'))],
    ['＋ New token…', false],
    'a pile’s token list ends with ＋ New token…, and offers no “One named after it”',
  );
  await pileToken.selectOption({ label: '＋ New token…' });
  await name.waitFor();
  assertEq(
    [await pileToken.locator('option:checked').innerText(), await ticks(box)],
    ['Boss Key', [false, true, false]],
    'the box (a bare name’s), the pile’s token as it was',
  );
  await name.fill('Silver Key');
  await name.press('Enter');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await pileToken.locator('option:checked').innerText(), await undoSays(page)],
    ['Silver Key', 'New token “Silver Key”'],
    'made and picked at once, one step',
  );
  await insp.getByRole('button', { name: '＋ Add button' }).click();
  await page.getByRole('menuitem', { name: '💠 Give or take tokens' }).click();
  const buttonToken = insp.locator('[data-action]').last().getByLabel('Token', { exact: true });
  await buttonToken.selectOption({ label: '＋ New token…' });
  await name.fill('Potion');
  await name.press('Enter');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await buttonToken.locator('option:checked').innerText(), (await buttonToken.locator('option').allInnerTexts()).at(-1)?.trim()],
    ['Potion', '＋ New token…'],
    'a button’s 💠 Give or take tokens: ＋ New token… last, the new one picked',
  );

  section('✎ This token…: a pile’s token’s row, here; a rename its piles follow, not one named its own');
  assertEq(await insp.locator('[data-action]').last().locator('[data-this-token]').count(), 1, 'a button’s 💠 Give or take tokens has ✎ This token…');
  await page.locator(`[data-layer="${goldId}"]`).click();
  await until(async () => (await pileToken.locator('option:checked').innerText()) === '🪙 Gold', { what: 'the Gold pile picked' });
  const thisToken = insp.getByRole('button', { name: '✎ This token…' }).first();
  assertEq(await thisToken.getAttribute('title'), 'Gold’s name, look and ticks, here', 'beside the pile’s token: ✎ This token…, its title');
  await thisToken.click();
  // (Its name follows the token's as it's typed: found by its hook after this.)
  await page.getByRole('dialog', { name: '💠 Gold' }).waitFor();
  const rowBox = page.locator('[data-token-row-pop]');
  assertEq(
    [
      await line(rowBox.locator('h4')),
      await rowBox.getByLabel('Token name').inputValue(),
      await rowBox.locator('[data-unique], [data-on-plates], [data-shows]').count(),
      await rowBox.getByRole('button', { name: '💠 Open in Tokens & stats' }).count(),
    ],
    ['💠 Gold', 'Gold', 3, 1],
    'its box: 💠 Gold, its row (name, One of a kind, On the plates, Shows), 💠 Open in Tokens & stats',
  );
  await rowBox.getByLabel('Token name').fill('Treasure');
  await rowBox.getByLabel('Token name').press('Tab');
  // (The typing's step is made once it settles.)
  await until(async () => (await undoSays(page)) !== 'your latest changes', { what: 'the rename’s step made' });
  assertEq(
    [((await items.filter({ hasText: 'Treasure' }).first().textContent()) ?? '').replace(/\s+/g, ' ').trim(), await undoSays(page)],
    ['🪙 Treasure', 'Rename token “Gold” to “Treasure” (1 pile follows)'],
    'renamed in the box: the pile’s words follow, in one step that says so',
  );
  await rowBox.getByRole('button', { name: 'Done' }).click();
  await rowBox.waitFor({ state: 'detached' });
  assertEq(await insp.locator('[data-field="object-name"]').inputValue(), 'Treasure', 'the pile’s Name follows too');
  // A Name of its own: a rename leaves it (and its words); emptied, the pile follows again.
  await insp.locator('[data-field="object-name"]').fill('Dragon hoard');
  await thisToken.click();
  await page.getByRole('dialog', { name: '💠 Treasure' }).waitFor();
  const rowBox2 = rowBox;
  await rowBox2.getByLabel('Token name').fill('Riches');
  await rowBox2.getByLabel('Token name').press('Tab');
  assertEq(
    [
      await insp.locator('[data-field="object-name"]').inputValue(),
      await items.filter({ hasText: '🪙 Treasure' }).count(),
      await pileToken.locator('option:checked').innerText(),
    ],
    ['Dragon hoard', 1, '🪙 Riches'],
    'a pile named its own keeps its name and words when its token is renamed',
  );
  await page.keyboard.press('Escape');
  await rowBox.waitFor({ state: 'detached' });
  await thisToken.click();
  await page.getByRole('dialog', { name: '💠 Riches' }).getByRole('button', { name: '💠 Open in Tokens & stats' }).click();
  await page.getByRole('list', { name: 'Tokens' }).waitFor();
  assert(
    (
      await page
        .getByRole('list', { name: 'Tokens' })
        .getByLabel('Token name')
        .evaluateAll((es) => es.map((e) => /** @type {HTMLInputElement} */ (e).value))
    ).includes('Riches'),
    '💠 Open in Tokens & stats: the page, with its row',
  );

  section('💠 Tokens & stats: One of a kind is on the token’s row, not in ▸ More');
  const goldRow = page
    .getByRole('list', { name: 'Tokens' })
    .locator('[data-token]')
    .filter({ has: page.getByRole('checkbox', { name: 'One of a kind' }) });
  assert((await goldRow.count()) >= 1, 'each player’s token row has One of a kind, ▸ More closed');
  await goldRow.first().locator('[data-more]').click();
  assertEq(await goldRow.first().locator('[data-token-more] [data-unique]').count(), 0, '▸ More has no One of a kind of its own');
  await goldRow.first().locator('[data-more]').click();

  section('💠 Tokens & stats: ＋ New token…, and a shop’s');
  await page.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
  const rows = page.getByRole('list', { name: 'Tokens' }).locator('[data-token]');
  const had = await rows.count();
  await page.getByRole('button', { name: '＋ New token…', exact: true }).click();
  assertEq(await ticks(box), [false, true, false], '＋ New token… opens the box: a bare name, a count on the plates');
  await name.fill('Lantern');
  await name.press('Enter');
  await until(async () => (await rows.count()) === had + 1, { what: 'the Lantern row' });
  await until(
    () =>
      rows
        .last()
        .getByLabel('Token name')
        .evaluate((e) => e === document.activeElement),
    { what: 'the keys in its name' },
  );
  assertEq(await rows.last().getByLabel('Token name').inputValue(), 'Lantern', 'its row, last, with the keys in its name');
  await page.getByRole('button', { name: '＋ Add shop' }).click();
  const shop = page.locator('.shop').last();
  await shop.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: '＋ New token…' }).click();
  await name.fill('Crown');
  await box.getByRole('checkbox', { name: 'One of a kind' }).check();
  await name.press('Enter');
  await box.waitFor({ state: 'detached' });
  assertEq(
    [await shop.getByLabel('Token for sale').last().locator('option:checked').innerText(), await undoSays(page)],
    ['Crown', 'New token “Crown”'],
    'a shop’s ＋ Add token to sell ▾ › ＋ New token…: made and sold there',
  );
  // A name the shop sells already, or the one it charges: said, nothing added.
  const sold = shop.getByLabel('Token for sale');
  const forSale = await sold.count();
  /** ＋ New token… from the shop's button, `typed`, Enter: what the toast says. @param {string} typed */
  const sellNew = async (typed) => {
    await shop.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
    await page.getByRole('menu').getByRole('menuitem', { name: '＋ New token…' }).click();
    await name.fill(typed);
    await name.press('Enter');
    await box.waitFor({ state: 'detached' });
    await until(async () => (await toastsIn(page).innerText()).includes('Shop'), { what: 'a toast' });
    return (await toastsIn(page).innerText()).replace(/\s+/g, ' ');
  };
  const shopName = await shop.getByLabel('Shop name').inputValue();
  assert((await sellNew('crown')).includes(`Shop “${shopName}” sells Crown already`), 'a token it sells already: said so');
  await shop.getByLabel(`${shopName}: what it charges`).selectOption({ label: 'Lantern' });
  assert((await sellNew('lantern')).includes(`Shop “${shopName}” charges Lantern: it can’t sell it too`), 'the token it charges: said so');
  assertEq(await sold.count(), forSale, 'neither is added to what it sells');

  // ===================================================================================================================
  section('A board space: ＋ Token on this space…');
  const bg = await editor('board');
  await bg.getByRole('button', { name: '＋ Add round' }).click();
  await bg.getByRole('menuitem', { name: /Race to the finish/ }).click();
  await bg.locator('.canvas [data-space]').nth(3).click();
  const spaceName = await bg.getByLabel('Space name').inputValue();
  await bg.getByRole('button', { name: '＋ Token on this space…' }).click();
  const bbox = bg.getByRole('dialog', { name: 'New token', exact: true });
  const bname = bbox.getByRole('textbox', { name: 'Name', exact: true });
  await bname.waitFor();
  assertEq([await bname.inputValue(), await ticks(bbox)], [spaceName, [true, true, false]], 'the box, named after the space, one of a kind and on the plates');
  await bname.fill('Flamingo');
  await bname.press('Enter');
  await bbox.waitFor({ state: 'detached' });
  const landed = bg.locator('.side [data-action]').last();
  assertEq(
    [
      await landed.getByLabel('Token', { exact: true }).locator('option:checked').innerText(),
      await landed.getByLabel('Who').locator('option:checked').innerText(),
      await undoSays(bg),
    ],
    ['Flamingo', 'Whoever landed there', `New token “Flamingo”: landing on ${spaceName} gives it`],
    'a landing button that gives one to whoever lands there, in one step',
  );

  // ===================================================================================================================
  section('A tile’s slide: right-click a picture or words › 💠 Make this a token…');
  const ed = await editor('tile');
  await addClassicRounds(ed);
  await roundTabsIn(ed).first().click();
  await ed.locator('.grid [data-tile="1,2"]').click();
  const dlg = ed.getByRole('dialog', { name: 'Edit clue' });
  await dlg.waitFor();
  await dlg.locator('textarea').first().fill('Golden Mushroom\nworth a lot');
  const tile = dlg.locator('.canvas');
  const tstage = await tile.locator('.stage').boundingBox();
  if (!tstage) throw new Error('no stage');
  const tItems = tile.locator('.slide .el');
  const n = await tItems.count();
  await tile.dispatchEvent('drop', {
    dataTransfer: await picture(ed, 'mario-final-v2.png'),
    clientX: tstage.x + tstage.width / 5,
    clientY: tstage.y + tstage.height / 5,
  });
  await until(async () => (await tItems.count()) === n + 1, { what: 'the dropped picture on the tile' });
  const prize = dlg.locator('[data-prize-settings]');
  await prize.waitFor();
  await rightClick(ed, tItems.last());
  const lines = await ed.getByRole('menu').getByRole('menuitem').allInnerTexts();
  assert(
    lines.some((l) => l.trim() === '💠 Make this a token…'),
    'the picture’s menu has 💠 Make this a token…',
  );
  await ed.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  const tName = prize.getByRole('textbox', { name: 'Name', exact: true });
  await tName.waitFor();
  // (Before any fill(), which would scroll it into sight itself: the box opens where the host can see it.)
  const inSight = async () => {
    const [b, s] = await Promise.all([tName.boundingBox(), dlg.locator('aside.side').boundingBox()]);
    return !!b && !!s && b.y >= s.y - 0.5 && b.y + b.height <= s.y + s.height + 0.5;
  };
  await until(inSight, { what: 'the name box scrolled into the side pane’s sight' });
  assert(await tName.evaluate((e) => e === document.activeElement), 'the keys in its name box');
  assertEq([await tName.inputValue(), await ticks(prize)], ['', [true, true, false]], 'its 💠 Prize section has the box, the name empty');
  await tName.fill('Mario');
  await tName.press('Enter');
  await dlg.locator('.gives-badge', { hasText: '💠 Mario' }).waitFor();
  assertEq(await undoSays(dlg), 'New token “Mario” from this picture: a prize here', 'named: a prize of the new token, one step');
  assertEq(
    await prize.getByRole('button', { name: '✎ This token…' }).getAttribute('title'),
    'Mario’s name, look and ticks, here',
    'beside the prize’s token: ✎ This token…',
  );
  // The main text box: its words start the name.
  await rightClick(ed, tItems.first());
  await ed.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  await tName.waitFor();
  assertEq(
    [await tName.inputValue(), await line(prize.locator('[data-token-look]'))],
    ['Golden Mushroom', 'Look: its words'],
    'a text box: its first line is the name, its words the look',
  );
  await tName.press('Enter');
  await dlg.locator('.gives-badge', { hasText: '💠 Golden Mushroom' }).waitFor();
  assertEq(await undoSays(dlg), 'New token “Golden Mushroom” from these words: a prize here', 'Enter: a prize of the new token');

  // ===================================================================================================================
  section('A Slides round’s picture: a prize there, given in a show');
  const sl = await editor('slides');
  await sl.getByRole('button', { name: '＋ Add round' }).click();
  await sl.getByRole('menuitem', { name: '📽️ Slides', exact: true }).click();
  const sCanvas = sl.locator('main .canvas');
  const sStage = await sCanvas.locator('.stage').boundingBox();
  if (!sStage) throw new Error('no stage');
  const sItems = sCanvas.locator('.slide .el');
  const sn = await sItems.count();
  await sCanvas.dispatchEvent('drop', {
    dataTransfer: await picture(sl, 'bowser-final.png'),
    clientX: sStage.x + sStage.width / 4,
    clientY: sStage.y + sStage.height / 3,
  });
  await until(async () => (await sItems.count()) === sn + 1, { what: 'the dropped picture on the slide' });
  await rightClick(sl, sItems.last());
  await sl.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  const sPrize = sl.locator('[data-prize-settings]');
  const sName = sPrize.getByRole('textbox', { name: 'Name', exact: true });
  await sName.waitFor();
  assertEq([await sName.inputValue(), await ticks(sPrize)], ['', [true, true, false]], 'its 💠 Prize section has the box, the name empty, as on a tile');
  await sName.fill('Bowser');
  await sName.press('Enter');
  await sCanvas.locator('.gives-badge', { hasText: '💠 Bowser' }).waitFor();
  assertEq(await undoSays(sl), 'New token “Bowser” from this picture: a prize here', 'a prize of the new token, one step');
  assert(await sl.getByRole('button', { name: '💠 Tokens ▾' }).isVisible(), 'and 💠 Tokens ▾ is over the slide');

  await playWithPlayers(sl, 2);
  await startNewGame(sl);
  const sGroup = hostPanelIn(sl).locator('[data-give-row]');
  await sGroup.waitFor();
  assertEq(
    [await line(sGroup.locator('.nm')), await line(sGroup.locator('.hint')), await sGroup.locator('[data-give]').isDisabled()],
    ['Give:', 'pick who gets it (1–2)', true],
    'on its slide in a show: the 💠 Give group, asking who gets it (no tile, so nobody is named)',
  );
  await sl.keyboard.press('2');
  await until(async () => (await line(sGroup.locator('.nm'))).startsWith('Give ') && (await line(sGroup.locator('.nm'))) !== 'Give:', {
    what: 'player 2 named',
  });
  const sWho = (await line(sGroup.locator('.nm'))).replace(/^Give\s+|\s*:$/g, '');
  await sGroup.locator('[data-give]').click();
  const sGiven = sGroup.locator('[data-given]');
  await sGiven.waitFor();
  assertEq(await line(sGiven), `✓ Bowser to ${sWho}`, 'pressed: given to the player picked, its ✓ in place of its button');
  /** @type {any} */
  const kept = await until(async () => Object.values((await stored(sl))?.session?.prizes ?? {}).flat()[0], { what: 'the give saved' });
  assert(String(kept.clue).startsWith('s:') && kept.n === 1, `noted under the slide's moment, not a tile (${kept.clue})`);
  await sl.keyboard.press('Control+z');
  await sGroup.locator('[data-give]').waitFor();
  assert(true, 'Ctrl+Z puts it back on offer');

  // ===================================================================================================================
  section('A board game zone’s screen: 💠 Tokens ▾, the line, and its 💠 Give in a show');
  // (A space clicked, then Esc: nothing selected, the zone list shows beside the board.)
  await bg.locator('.canvas [data-space]').nth(3).click();
  await bg.keyboard.press('Escape');
  await bg.locator('[data-zone-list]').getByRole('button', { name: '＋ Add zone' }).click();
  await bg.locator('[data-zone-panel]').getByRole('button', { name: '✎ Edit its screen…' }).click();
  const zDlg = bg.locator('.slide-modal');
  await zDlg.waitFor();
  assert(await zDlg.getByRole('button', { name: '💠 Tokens ▾' }).isVisible(), 'its screen has 💠 Tokens ▾');
  await rightClick(bg, zDlg.locator('.canvas .slide .el').first());
  assert(
    (await bg.getByRole('menu').getByRole('menuitem').allInnerTexts()).some((l) => l.trim() === '💠 Make this a token…'),
    'and its words have 💠 Make this a token…',
  );
  await bg.getByRole('menu').getByRole('menuitem', { name: '💠 Make this a token…' }).click();
  const zName = zDlg.locator('[data-prize-settings]').getByRole('textbox', { name: 'Name', exact: true });
  await zName.waitFor();
  await zName.fill('Jailbird');
  await zName.press('Enter');
  await zDlg.locator('.gives-badge', { hasText: '💠 Jailbird' }).waitFor();
  await zDlg.getByRole('button', { name: 'Done', exact: true }).click();
  await zDlg.waitFor({ state: 'detached' });
  // In a show, with the zone's screen on: its 💠 Give group is on the board game's tools row, for whose turn it is.
  await playWithPlayers(bg, 2);
  await startNewGame(bg);
  // (Its title card first: nothing of a zone shows under it.)
  await bg.getByRole('button', { name: 'Skip intro' }).click();
  await bg.getByRole('button', { name: 'Skip intro' }).waitFor({ state: 'detached' });
  await bg.getByLabel('On screen', { exact: true }).selectOption({ label: '📺 Shadow Realm' });
  const zGroup = hostPanelIn(bg).locator('.bgame [data-give-row]');
  await zGroup.waitFor();
  assertEq(await hostPanelIn(bg).locator('[data-give-row]').count(), 1, 'one 💠 Give group, on the board game’s tools row');
  assertEq((await line(zGroup)).replace(/\s+:/g, ':'), 'Give Player 1: Jailbird', 'it names whose turn it is');
  await zGroup.locator('[data-give]').click();
  await zGroup.locator('[data-given]', { hasText: '✓ Jailbird to Player 1' }).waitFor();
  assert(true, 'pressed: given to them');
  await bg.getByLabel('On screen', { exact: true }).selectOption({ label: '📺 The board' });
  await zGroup.waitFor({ state: 'detached' });
  assert(true, 'the board back on screen: no group');

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll New token box checks passed.');
} catch (e) {
  await failureShots('tokenbox', browser);
  throw e;
} finally {
  await browser.close();
}
