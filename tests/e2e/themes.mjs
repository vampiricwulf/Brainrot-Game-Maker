// Themes: more looks (alternating tiles and category colors…) on the board, in the audience window and in an exported
// HTML file; my themes saved on this computer (kept after a reload, used in another game, renamed, deleted); a theme
// exported as a .brainrot-theme file and imported again; a theme code copied and pasted; and bad files and codes refused.
// Which card is chosen (the saved theme put on, not the preset it was made from), Save changes to a saved theme (never
// to a preset), and the right-click menus (and Shift+F10) on the cards and the settings. A color box opens the app's own
// color picker (by a click, Enter or its label; never Chromium's): Hex first and RGB beside it (kept after a reload),
// the box changing live, a hex typed then Enter as one undo step, a bad one turned down, and Esc leaving no step.
// The clue text is a whole look: Use this style elsewhere › Everything in the whole game makes a text's look the game's
// (one Undo puts back both), the Theme page's line says it, new tiles and a main text brought back come in it, a theme
// file takes it to another game, and ✕ Reset look puts each clue's own back. A new ❓ Ask a question button's question
// comes in it too, on the stage; one made before it was set keeps its look, but a slide added to it later is in it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  failureShots,
  addClassicRounds,
  answerReplace,
  exportHtml,
  openGameFile,
  openThemeShare,
  playWithPlayers,
  png,
  assert,
  launchChromium,
  boardIn,
  boardTilesIn,
  roundTabsIn,
  toastsIn,
  resultsPath,
  inspectorIn,
  hostPanelIn,
  stageBoxIn,
  stepButton,
  until,
} from './helpers.mjs';

const file = appFile();
// (CI sets SCREENSHOTS: a failure leaves its picture in the run's e2e-debug files.)
const shots = process.env.SHOTS || process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const shot = (name, p = page) => shots && p.screenshot({ path: `${shots}/${name}.png` });
const RED = 'rgb(255, 0, 0)';
const CLASSIC_TILE = 'rgb(6, 12, 233)';
/** A board's tile background (row, column) in `where` (the Theme page's preview, the stage…). */
const bg = (where, row, cat) =>
  boardIn(where)
    .locator(`.tile[data-row="${row}"][data-cat="${cat}"]`)
    .first()
    .evaluate((e) => getComputedStyle(e).backgroundColor);
const headerBg = (where, cat) =>
  boardIn(where)
    .locator('.header')
    .nth(cat)
    .evaluate((e) => getComputedStyle(e).backgroundColor);
const preview = page.locator('.preview');
const themePage = () => page.getByRole('button', { name: '🎨 Theme' }).click();
const card = (name) => page.locator('.mine .card', { hasText: name });
const lastToast = () => toastsIn(page).last().innerText();
const savebar = page.locator('.savebar');
const menu = page.getByRole('menu');
/** The Values color box (its value as #rrggbb). */
const valuesBox = () => page.getByLabel('Values', { exact: true });
/** Past the round's intro, to the board. */
async function skipIntro(p) {
  await p.getByRole('button', { name: 'Skip intro' }).click();
  await boardTilesIn(boardIn(p)).first().waitFor();
}
async function openSection(name) {
  const d = page.locator('details.sec', { has: page.locator('summary', { hasText: name }) });
  if (!(await d.evaluate((e) => e.open))) await d.locator('summary').click();
}

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  // A Daily Double placed: the preview shows the board as viewers see it, without the host's ⭐ in its corner.
  await page
    .locator('.grid .tile')
    .nth(2 * (await page.locator('.cat').count()))
    .click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '⭐ Daily Double', exact: true }).click();
  await themePage();
  await boardTilesIn(boardIn(preview)).first().waitFor();
  assert((await boardIn(preview).locator('.tile.host-mark').count()) === 0, 'the Theme page’s preview has no host-only tile badges (a Daily Double is placed)');
  // Sharing folds into one line, and My themes with none is one line: the settings start higher up.
  assert(
    (await page.locator('[data-share-fold]').getAttribute('aria-expanded')) === 'false' &&
      (await page.getByRole('button', { name: '⬇ Export theme' }).count()) === 0 &&
      (await page.locator('[data-share-fold]').innerText()).includes('Share or bring in a theme · file, code, another game'),
    'Share is one folded line: “▸ Share or bring in a theme · file, code, another game”',
  );
  assert(
    (await page.locator('.mine .empty').innerText()) === 'None yet: 💾 Save as new theme… keeps this look for any game.',
    'My themes with none saved is one line',
  );
  // A click on the preview finds the setting of what's under it: it opens and flashes.
  const clickOn = async (sel) => {
    const r = await preview.locator(sel).first().boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  };
  await clickOn('.board .tile .v');
  await page.waitForFunction(() => document.querySelector('[data-place="theme:value"]')?.classList.contains('flash'));
  await clickOn('.board .header');
  await page.waitForFunction(() => document.querySelector('[data-place="theme:boardText"]')?.classList.contains('flash'));
  assert(!(await page.locator('details.sec[data-sec="plates"]').evaluate((d) => d.open)), 'Plates starts folded');
  await clickOn('.score-area .plate');
  await page.waitForFunction(() => document.querySelector('details.sec[data-sec="plates"]')?.open);
  assert(true, 'a click on a value, a category or a score plate on the preview opens and flashes its setting (Values, Category names, Plates)');
  // On a clue its text finds Clue text and the rest of the slide the tile color it's drawn in (not Board › Background image).
  {
    const pick = page.getByRole('combobox', { name: 'Preview' });
    const was = await pick.inputValue();
    await pick.selectOption({ label: '❓ A clue' });
    await preview.locator('.full .slide .text').first().waitFor();
    // (A new board's clue has nothing written: sample words, to judge the clue text on. The game's clue stays empty.)
    assert(
      (await preview.locator('.full .slide .text').first().innerText()).toLowerCase() === 'this is how a clue looks on stream',
      'on ❓ A clue a clue with nothing written shows sample words in its text box',
    );
    const flashed = () => page.evaluate(() => [...document.querySelectorAll('[data-place].flash')].map((e) => e.dataset.place));
    await page.waitForFunction(() => !document.querySelector('[data-place].flash'));
    await clickOn('.full .slide .text');
    await page.waitForFunction(() => document.querySelector('[data-place="theme:clueColor"]')?.classList.contains('flash'));
    const onText = await flashed();
    await page.waitForFunction(() => !document.querySelector('[data-place].flash'));
    const r = await preview.locator('.full').first().boundingBox();
    await page.mouse.click(r.x + 4, r.y + r.height / 2);
    await page.waitForFunction(() => document.querySelector('[data-place="theme:tile"]')?.classList.contains('flash'));
    const onSlide = await flashed();
    assert(
      onText.join() === 'theme:clueColor' && onSlide.join() === 'theme:tile',
      `on ❓ A clue the clue's text finds Clue text and the slide's edge Tiles & slide background (${onText} | ${onSlide})`,
    );
    // The Final, nothing written yet: the same sample words under a sample category.
    await pick.selectOption(await pick.locator('option', { hasText: 'Final' }).first().getAttribute('value'));
    await preview.locator('.full .slide .text', { hasText: /this is how a clue looks on stream/i }).waitFor();
    assert(true, 'the Final with nothing written shows the sample words too');
    await pick.selectOption(was);
    await boardTilesIn(boardIn(preview)).first().waitFor();
  }

  // ---------- The app's own color picker (never Chromium's): Hex or RGB, live, one undo step, Esc ----------
  const values = valuesBox();
  const picker = page.getByRole('dialog', { name: 'Color picker: Values' });
  const formats = picker.getByRole('group', { name: 'Type it as' }).getByRole('button');
  const hexBox = picker.getByLabel('Hex color');
  const undoTitle = () => page.locator('.editor > header button[aria-label="Undo (Ctrl+Z)"]').getAttribute('title');
  const chromiums = () => values.evaluate((e) => e.matches(':open'));
  const onValues = () => values.evaluate((e) => document.activeElement === e);
  const valueBefore = await values.inputValue();
  const stepBefore = await undoTitle();
  await values.click();
  await picker.waitFor();
  assert(!(await chromiums()), "a click on a color box opens the app's picker, not Chromium's");
  assert(
    (await picker.locator('h3').innerText()) === 'Values' &&
      (await formats.allInnerTexts()).join('|') === 'Hex|RGB' &&
      (await formats.first().getAttribute('aria-pressed')) === 'true',
    'it is headed with the box’s name, and shows Hex and RGB side by side, Hex chosen',
  );
  const square = await picker.getByRole('slider', { name: 'Saturation and brightness' }).boundingBox();
  await page.mouse.move(square.x + square.width * 0.5, square.y + square.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1, { steps: 4 });
  const dragged = await values.inputValue();
  assert(dragged !== valueBefore && (await hexBox.inputValue()) === dragged, `dragging the square changes the box as it goes (${dragged})`);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'detached' });
  assert(
    (await values.inputValue()) === valueBefore && (await undoTitle()) === stepBefore && (await onValues()),
    'Esc puts back the color it had, with no undo step, and the keys are on the box again',
  );
  await page.keyboard.press('Enter');
  await picker.waitFor();
  assert(
    !(await chromiums()) && (await hexBox.evaluate((e) => document.activeElement === e)),
    'Enter on the box opens it too (not Chromium’s), with the keys in its Hex box',
  );
  await page.keyboard.type('12AB3G');
  await page.keyboard.press('Enter');
  assert(
    (await hexBox.getAttribute('aria-invalid')) === 'true' && (await picker.isVisible()) && (await values.inputValue()) === valueBefore,
    'a hex that isn’t one is shown as such, and isn’t used (Enter keeps the picker open)',
  );
  await hexBox.fill('12AB34');
  await page.keyboard.press('Enter');
  await picker.waitFor({ state: 'detached' });
  await page.waitForFunction((before) => {
    const title = document.querySelector('.editor > header button[aria-label="Undo (Ctrl+Z)"]').title;
    return title !== before && !title.includes('your latest changes');
  }, stepBefore);
  assert((await values.inputValue()) === '#12ab34', `a hex typed without # in capitals, then Enter: the box takes it (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  await page.waitForFunction((v) => document.querySelector('[data-k="value"] input[type=color]').value === v, valueBefore);
  assert((await undoTitle()) === stepBefore, '…as one undo step, which Ctrl+Z takes back');
  // Opened by a click (the keys on its square): a click in the Hex box selects the color there, and one pasted takes its
  // place wherever the cursor is.
  await values.click();
  await picker.waitFor();
  await hexBox.click();
  assert((await hexBox.evaluate((e) => e.selectionEnd - e.selectionStart)) === 7, 'opened by a click, a click in its Hex box selects the color there');
  await hexBox.click({ position: { x: 30, y: 10 } });
  await page.evaluate(() => navigator.clipboard.writeText('#00FF00'));
  await page.keyboard.press('Control+v');
  assert(
    (await values.inputValue()) === '#00ff00' && (await hexBox.inputValue()) === '#00ff00',
    'a color pasted there takes the old one’s place, wherever the cursor was',
  );
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'detached' });
  // A right-click on its box closes it (keeping the color): the box's menu shows over the page, not under the picker.
  await values.click();
  await picker.waitFor();
  await values.click({ button: 'right' });
  await menu.waitFor();
  const firstItem = await menu
    .getByRole('menuitem')
    .first()
    .evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
  assert((await picker.count()) === 0 && firstItem, 'a right-click on its box closes it, and the box’s menu can be used');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  // Ctrl+S with it open is the app's save (not the browser's Save page as…).
  await values.click();
  await picker.waitFor();
  await page.keyboard.press('Control+s');
  const nameGame = page.getByRole('dialog', { name: /Name your game/ });
  await nameGame.waitFor();
  assert((await picker.count()) === 0 && (await values.inputValue()) === valueBefore, 'Ctrl+S with it open closes it and saves the game (it asks for a name)');
  await page.keyboard.press('Escape');
  await nameGame.waitFor({ state: 'detached' });
  // Its box scrolled out of sight closes it (keeping the color), rather than leaving it over the page. (A short window,
  // with room to scroll it away.)
  await page.setViewportSize({ width: 1500, height: 600 });
  await values.click();
  await picker.waitFor();
  await values.evaluate((e) => {
    let p = e.parentElement;
    while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
    p.scrollTop += 3000;
  });
  await picker.waitFor({ state: 'detached' });
  assert((await values.inputValue()) === valueBefore, 'scrolling its box out of sight closes it');
  await page.setViewportSize({ width: 1500, height: 1000 });
  // (A click on the words of its label opens it too.)
  await page.locator('label[data-k="value"]').click({ position: { x: 60, y: 12 } });
  await picker.waitFor();
  await formats.last().click();
  const rgbBoxes = picker.getByRole('spinbutton');
  assert(
    (await formats.last().getAttribute('aria-pressed')) === 'true' &&
      (await rgbBoxes.evaluateAll((bs) => bs.map((b) => `${b.ariaLabel} ${b.value}`).join(', '))) === 'Red 255, Green 204, Blue 0',
    'a click on its label opens it; RGB shows the color’s three numbers',
  );
  await rgbBoxes.nth(2).fill('255');
  assert((await values.inputValue()) === '#ffccff', 'a number typed there changes the box');
  await picker.getByRole('button', { name: 'Put back the color it was, #ffcc00' }).click();
  await picker.getByRole('button', { name: '✓ Done' }).click();
  await picker.waitFor({ state: 'detached' });
  assert(
    (await values.inputValue()) === valueBefore &&
      (await undoTitle()) === stepBefore &&
      JSON.parse(await page.evaluate(() => localStorage.getItem('jb.prefs'))).colorFormat === 'rgb',
    '↺ puts back the color it was (✓ Done then makes no step), and RGB is remembered',
  );

  // ---------- A plain game looks as it always did ----------
  // (Row 1: the preview plays every other category's first tile.)
  assert((await bg(preview, 1, 0)) === CLASSIC_TILE && (await bg(preview, 1, 1)) === CLASSIC_TILE, 'a game without the new looks: every tile the tile color');
  const plainShadow = await boardTilesIn(boardIn(preview))
    .first()
    .evaluate((e) => getComputedStyle(e).boxShadow);
  assert(plainShadow.includes('rgba(0, 0, 0, 0.35)') && plainShadow.includes('3px'), `and the same dark 3px edge inside each tile (${plainShadow})`);

  // ---------- Clue text: Undo stays on the Theme page; a kept color too close to new tiles is pointed out ----------
  const clueFont = page.getByRole('combobox', { name: 'Clue text font' });
  // (What an undo or redo did: the note under the page, or a toast over a window opened on top of it.)
  const said = (text) =>
    page
      .locator('.history-notice', { hasText: text })
      .or(toastsIn(page, { hasText: text }))
      .first()
      .waitFor();
  const onThemePage = async () =>
    (await page.getByRole('button', { name: '🎨 Theme' }).getAttribute('aria-current')) === 'page' &&
    (await page.getByRole('dialog', { name: 'Edit clue' }).count()) === 0;
  await clueFont.selectOption({ label: 'Anton' });
  await page.keyboard.press('Control+z');
  await said('Undid Clue text font');
  assert(
    (await onThemePage()) && (await clueFont.inputValue()) === '',
    'Ctrl+Z of a Clue text font (it restyles every clue) stays on the Theme page, no clue editor opens',
  );
  const undidNote = await page
    .locator('.history-notice', { hasText: 'Undid Clue text font' })
    .or(toastsIn(page, { hasText: 'Undid Clue text font' }))
    .first()
    .innerText();
  assert(/· Theme\b/.test(undidNote) && !undidNote.includes('Question'), `and its note says it was on the Theme page, not at a clue (${undidNote})`);
  await page.keyboard.press('Control+y');
  await said('Redid Clue text font');
  assert((await onThemePage()) && (await clueFont.inputValue()).includes('Anton'), 'and so does Ctrl+Y');
  await page.keyboard.press('Control+z');
  await said('Undid Clue text font');
  const clueWarn = page.getByRole('status').filter({ hasText: 'clue text color is hard to read' });
  await page.getByLabel('Clue text color').fill('#ffcc00');
  assert((await clueWarn.count()) === 0, 'yellow clue text on the blue tiles: no note');
  await page.locator('.preset', { hasText: 'Pastel' }).click();
  await clueWarn.waitFor();
  assert(true, 'Pastel keeps the yellow clue text, on its pink tiles: a note says it’s hard to read');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await clueWarn.waitFor({ state: 'detached' });
  assert(
    (await bg(preview, 1, 0)) === CLASSIC_TILE && (await page.getByLabel('Clue text color').inputValue()) === '#ffffff',
    'Ctrl+Z twice: Classic and the clues’ own color again',
  );

  // ---------- Fonts: your own font file ----------
  const namesFont = page.getByRole('combobox', { name: 'Category names' });
  const oswald = await namesFont.inputValue();
  await page.getByRole('button', { name: '＋ Category names…' }).click();
  const fontPicker = page.getByRole('dialog', { name: 'Choose font' });
  const [fontChooser] = await Promise.all([page.waitForEvent('filechooser'), fontPicker.getByRole('button', { name: '⬆ Upload font file…' }).click()]);
  await fontChooser.setFiles({
    name: 'Channel Font.woff2',
    mimeType: 'font/woff2',
    buffer: readFileSync(new URL('../../node_modules/@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2', import.meta.url)),
  });
  await fontPicker.waitFor({ state: 'detached' });
  await page.waitForFunction(() => /^'jb-\w+', sans-serif$/.test(document.querySelector('label[data-k="boardFont"] select').value));
  const ownFont = await namesFont.inputValue();
  assert(
    (await namesFont.locator('option:checked').innerText()) === 'Channel Font (uploaded)',
    `＋ Category names… (Your own font file) uploads a font file and puts it on the category names (${ownFont})`,
  );
  const previewFont = await boardIn(preview)
    .locator('.header')
    .first()
    .evaluate((e) => getComputedStyle(e).fontFamily);
  assert(previewFont.includes(ownFont.split(',')[0].replace(/'/g, '')), `the preview's category names are in it (${previewFont})`);
  const listed = (name) => page.getByRole('combobox', { name }).locator('option', { hasText: 'Channel Font (uploaded)' }).count();
  assert((await listed('Values & scores')) === 1 && (await listed('Clue text font')) === 1, 'and it is listed for the values and the clue text too');
  await page.keyboard.press('Control+z');
  await page.waitForFunction((was) => document.querySelector('label[data-k="boardFont"] select').value === was, oswald);
  assert((await listed('Values & scores')) === 0, 'Ctrl+Z takes the file and its use back in one step');

  // ---------- Alternating tiles and categories ----------
  await openSection('Tiles');
  await page.getByRole('combobox', { name: 'Alternating tiles' }).selectOption('checker');
  await page.getByLabel('Second tile color').fill('#ff0000');
  assert((await bg(preview, 1, 0)) === RED && (await bg(preview, 1, 1)) === CLASSIC_TILE, 'checkerboard: two tiles side by side take the two colors');
  assert((await bg(preview, 2, 0)) === CLASSIC_TILE && (await bg(preview, 2, 1)) === RED, 'and the next row the other way round');
  await page.getByRole('combobox', { name: 'Alternating tiles' }).selectOption('columns');
  assert((await bg(preview, 1, 1)) === RED && (await bg(preview, 2, 1)) === RED && (await bg(preview, 2, 0)) === CLASSIC_TILE, 'by column: every other column');
  await page.getByRole('combobox', { name: 'Alternating tiles' }).selectOption('checker');
  await page.getByRole('combobox', { name: 'Played tiles' }).selectOption('hidden');
  const played = await boardIn(preview)
    .locator('.tile.used')
    .first()
    .evaluate((e) => getComputedStyle(e).backgroundColor);
  assert(played === 'rgba(0, 0, 0, 0)', `played tiles can be hidden (${played})`);
  const usedColor = page.locator('label[data-k="tileUsed"]');
  await usedColor.getByText('(not shown: Played tiles is Hidden)').waitFor();
  assert(await usedColor.locator('input[type=color]').isEnabled(), 'then Colors › Used tiles says it isn’t shown (its color can still be set)');
  await usedColor.click({ button: 'right', position: { x: 5, y: 5 } });
  await menu.waitFor();
  assert((await menu.innerText()).startsWith('Used tiles\n'), 'and its right-click menu is still called Used tiles');
  await page.keyboard.press('Escape');
  await page.getByLabel('Rounded corners (0)').fill('20');
  assert(
    (await boardTilesIn(boardIn(preview))
      .first()
      .evaluate((e) => getComputedStyle(e).borderRadius)) === '20px',
    'rounded tile corners',
  );
  await openSection('Categories');
  await page.getByLabel('Alternate colors').check();
  await page.getByLabel('Second category color').fill('#00ff00');
  assert((await headerBg(preview, 0)) === CLASSIC_TILE && (await headerBg(preview, 1)) === 'rgb(0, 255, 0)', 'alternating category colors');
  // White names on bright green: a note says they're hard to read (under Categories, and under Colors).
  assert(
    (await page.getByRole('status').filter({ hasText: 'category names are hard to read' }).count()) === 2,
    'category names too close to an alternate color: a note says so',
  );
  // A look switched off for a moment and on again keeps the color picked for it.
  await page.getByLabel('Line under the categories color').fill('#ff0000');
  await page.getByLabel('Line under them').uncheck();
  await page.getByLabel('Line under them').check();
  assert((await page.getByLabel('Line under the categories color').inputValue()) === '#ff0000', 'Line under them unticked and ticked again keeps its red');
  // Back to its default black line (↺ Reset to Classic), then off and on again: black, not the red from before.
  await page.locator('label[data-k="headerLine"]').click({ button: 'right', position: { x: 5, y: 5 } });
  await menu.getByRole('menuitem', { name: '↺ Reset to Classic' }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Line under the categories color"]')?.value === '#000000');
  await page.getByLabel('Line under them').uncheck();
  await page.getByLabel('Line under them').check();
  assert(
    (await page.getByLabel('Line under the categories color').inputValue()) === '#000000',
    'one back to its default black, unticked and ticked again, is black',
  );
  await page.getByLabel('Tile glow', { exact: true }).check();
  // (Its size is beside it, in Colors: not in Tiles.)
  const glowRow = await page.evaluate(() => {
    const top = (el) => Math.round(el.getBoundingClientRect().top);
    const glow = document.querySelector('details.sec[data-sec="colors"] [data-k="glow"]');
    const size = document.querySelector('details.sec[data-sec="colors"] [data-k="glowSize"]');
    return {
      beside: !!size && glow.nextElementSibling === size && Math.abs(top(size) - top(glow)) < 40,
      inTiles: !!document.querySelector('details.sec[data-sec="tiles"] [data-k="glowSize"]'),
    };
  });
  assert(glowRow.beside && !glowRow.inTiles, `Glow size sits beside the Tile glow tick, in Colors (${JSON.stringify(glowRow)})`);
  await page.getByLabel('Tile glow color').fill('#ffd700');
  await page.getByLabel('Tile glow', { exact: true }).uncheck();
  await page.getByLabel('Tile glow', { exact: true }).check();
  assert((await page.getByLabel('Tile glow color').inputValue()) === '#ffd700', 'so does Tile glow, its gold');
  await page.getByLabel('Tile glow', { exact: true }).uncheck();
  await openSection('Plates');
  await page.getByRole('combobox', { name: 'Plate corners' }).selectOption('pill');
  // A pill's round ends don't cut the names.
  // (The name strip's padding and the name's own, which leaves a slanted font's last letter room.)
  const namePad = await preview
    .locator('.plate .name')
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).paddingLeft) + parseFloat(getComputedStyle(e.querySelector('.nm')).paddingLeft));
  assert(namePad >= 28, `pill plates keep the names clear of their round ends (${namePad}px)`);
  await page.getByRole('button', { name: '↺ Plain plates' }).click();
  assert((await page.getByRole('combobox', { name: 'Plate corners' }).inputValue()) === '', '↺ Plain plates takes them back');
  await page.getByLabel('Glow on the leader').check();
  assert((await page.locator('summary', { hasText: 'Tiles' }).innerText()).includes('changed'), 'a section with looks of its own says it’s changed');
  const classic = page.locator('.preset', { hasText: 'Classic' });
  assert(
    (await classic.innerText()).includes('· edited') && (await classic.getAttribute('aria-pressed')) === 'false',
    'the preset it started from says “edited”, and isn’t shown as chosen',
  );
  assert((await savebar.innerText()).includes('Classic') && (await savebar.innerText()).includes('edited'), 'the bar says which theme it started from, edited');
  assert(
    (await savebar.getByRole('button', { name: /Save changes/ }).count()) === 0,
    'from a built-in theme only Save as new theme… is offered (a preset is never overwritten)',
  );
  await shot('1-theme-page');

  // ---------- 💾 Save as new theme… ----------
  await page.getByRole('button', { name: '💾 Save as new theme…' }).click();
  const naming = page.getByRole('dialog', { name: '💾 Save as new theme' });
  assert(
    (await naming.innerText()).includes('Kept in this browser, for any game'),
    'the name window says where it’s kept: in this browser (it said “on this computer”)',
  );
  // Its name is filled in and selected, so what's typed takes its place (it went on the end: "Untitled Game themeMy show").
  const nameBox = naming.getByLabel('Theme name');
  await page.waitForFunction(() => {
    const e = document.activeElement;
    return e instanceof HTMLInputElement && e.value.length > 0 && e.selectionStart === 0 && e.selectionEnd === e.value.length;
  });
  await page.keyboard.type('My show');
  assert((await nameBox.inputValue()) === 'My show', `typing in the name window replaces the name filled in (${await nameBox.inputValue()})`);
  // (A name as long as names go: the bar's button cuts it short with …, inside the bar.)
  await nameBox.fill('Checker party with a really long name that keeps going on and on');
  await naming.getByRole('button', { name: 'Save', exact: true }).click();
  await card('Checker party').waitFor();
  const barFit = await savebar.evaluate((bar) => {
    const right = bar.getBoundingClientRect().right;
    return [...bar.querySelectorAll('button')].map((b) => Math.round(right - b.getBoundingClientRect().right));
  });
  assert(
    barFit.length === 2 && barFit.every((gap) => gap >= 0),
    `a long theme name's Save changes button stays inside the bar (room left: ${barFit.join(', ')} px)`,
  );
  assert(
    await card('Checker party')
      .locator('.use')
      .evaluate((b) => b.getAttribute('aria-pressed') === 'true'),
    'a saved theme shows in My themes, marked as the one this game looks like',
  );
  // (Chosen: the one selected look, its name still readable on the tint: 4.5:1.)
  const chosenInk = await card('Checker party')
    .locator('.use .nm')
    .evaluate((e) => {
      const lum = (c) => {
        const [r, g, b] = c
          .match(/\d+(\.\d+)?/g)
          .slice(0, 3)
          .map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [a, b] = [lum(getComputedStyle(e).color), lum(getComputedStyle(e.closest('.use')).backgroundColor)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    });
  assert(chosenInk >= 4.5, `the chosen theme's name reads at ${chosenInk.toFixed(2)}:1 on its tint`);
  assert((await card('Checker party').locator('.tag').innerText()) === '★', 'marked as yours');
  assert(
    (await classic.getAttribute('aria-pressed')) === 'false' && !(await classic.innerText()).includes('edited'),
    'and the game’s theme is that one now, not an edited Classic',
  );

  // ---------- Kept after a reload, used in another game ----------
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard').catch(() => {});
  // (The new game, with no rounds, has arrived: until then the old one's round tabs are still there, and
  // addClassicRounds would take them for this game's and add none.)
  await roundTabsIn(page).first().waitFor({ state: 'detached' });
  await addClassicRounds(page);
  await themePage();
  await card('Checker party').waitFor();
  assert(true, 'the saved theme is still there after a reload, in a new game');
  assert((await bg(preview, 1, 0)) === CLASSIC_TILE, 'the new game starts plain');
  await values.click();
  await picker.waitFor();
  assert(
    (await formats.last().getAttribute('aria-pressed')) === 'true' && (await rgbBoxes.count()) === 3,
    'the color picker opens with RGB after a reload, as it was last left',
  );
  await formats.first().click();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'detached' });
  await card('Checker party').locator('.use').click();
  assert(
    (await bg(preview, 1, 0)) === RED && (await headerBg(preview, 1)) === 'rgb(0, 255, 0)',
    'using it puts its alternating tiles and categories on this game',
  );
  await page.keyboard.press('Control+z');
  assert((await bg(preview, 1, 0)) === CLASSIC_TILE, 'Ctrl+Z takes it back in one step');
  await page.keyboard.press('Control+y');
  assert((await bg(preview, 1, 0)) === RED, 'Ctrl+Y puts it back');

  // ---------- Rename ----------
  await card('Checker party')
    .getByRole('button', { name: /More for/ })
    .click();
  await page.getByRole('menuitem', { name: '✎ Rename' }).click();
  const renaming = page.getByRole('dialog', { name: '✎ Rename theme' });
  await page.waitForFunction(
    () =>
      document.activeElement instanceof HTMLInputElement &&
      document.activeElement.selectionEnd === document.activeElement.value.length &&
      document.activeElement.selectionStart === 0,
  );
  await page.keyboard.type('Checkers');
  assert((await renaming.getByLabel('Theme name').inputValue()) === 'Checkers', 'and so does ✎ Rename (its old name selected)');
  await renaming.getByRole('button', { name: 'Rename' }).click();
  await card('Checkers').waitFor();
  assert((await page.locator('.mine .card').count()) === 1, 'rename keeps one theme, with its new name');

  // ---------- The saved theme put on is the one chosen; Save changes ----------
  const checkers = card('Checkers').locator('.use');
  assert((await checkers.getAttribute('aria-pressed')) === 'true', 'a saved theme put on a game is the card chosen');
  assert(
    (await page.locator('.preset[aria-pressed="true"]').count()) === 0 && (await page.locator('.card.based').count()) === 0,
    'not the preset it was made from',
  );
  const saveChanges = savebar.getByRole('button', { name: '💾 Save changes to “Checkers”' });
  assert(await saveChanges.isDisabled(), 'Save changes waits for a change');
  await valuesBox().fill('#00ffff');
  assert(
    (await savebar.innerText()).includes('edited') && (await card('Checkers').innerText()).includes('· edited'),
    'changed: the bar and the card say “edited”',
  );
  assert((await checkers.getAttribute('aria-pressed')) === 'true', 'and it is still the theme chosen');
  await saveChanges.click();
  const overwrite = page.getByRole('alertdialog').filter({ hasText: 'Overwrite “Checkers” with this look?' });
  await overwrite.waitFor();
  await overwrite.getByRole('button', { name: 'Cancel' }).click();
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('brainrot.myThemes')).map((m) => ({ name: m.name, value: m.theme.value })));
  assert((await stored())[0].value === '#ffcc00', 'Save changes asks first (Cancel keeps the saved theme as it was)');
  await saveChanges.click();
  await overwrite.getByRole('button', { name: 'Overwrite' }).click();
  await page.waitForFunction(() => !document.querySelector('.savebar')?.textContent?.includes('edited'));
  const after = await stored();
  assert(after.length === 1 && after[0].name === 'Checkers' && after[0].value === '#00ffff', 'Overwrite saves the changes into the same saved theme');
  assert(await saveChanges.isDisabled(), 'and there is nothing left to save');
  // A preset is never overwritten: put Classic on, change it, and only Save as new theme… is there.
  await page.getByRole('button', { name: 'Classic', exact: true }).click();
  assert((await valuesBox().inputValue()) === '#ffcc00', 'Classic is still Classic');
  assert((await savebar.getByRole('button').allInnerTexts()).join('|') === '💾 Save as new theme…', 'from a preset, only Save as new theme…');
  await valuesBox().fill('#123456');
  assert(
    (await page.locator('.card.based').count()) === 1 && (await savebar.getByRole('button', { name: /Save changes/ }).count()) === 0,
    'changed: Classic is marked as where it started (dashed), still only Save as new theme…',
  );
  await page.keyboard.press('Control+z');
  await checkers.click();

  // ---------- Right-click menus ----------
  await page.locator('.preset', { hasText: 'Dark' }).click({ button: 'right' });
  await menu.waitFor();
  const presetMenu = (await menu.innerText()).split('\n').map((l) => l.trim());
  assert(
    presetMenu.includes('🎨 Use in this game') && presetMenu.includes('💾 Save a copy as my theme…') && presetMenu.includes('📋 Copy theme code'),
    `right-click on a built-in theme: use, save a copy, share (${presetMenu.join(' / ')})`,
  );
  assert(!presetMenu.some((l) => /Overwrite|Save changes|Delete|Rename/.test(l)), 'and no way to overwrite, rename or delete it');
  await page.keyboard.press('Escape');
  await checkers.click({ button: 'right' });
  await menu.waitFor();
  const mineMenu = (await menu.innerText()).split('\n').map((l) => l.trim());
  assert(
    ['🎨 Use in this game', '💾 Save changes to it…', '✎ Rename', '⧉ Duplicate', '⬇ Export theme file', '🗑 Delete theme…'].every((l) => mineMenu.includes(l)),
    `right-click on one of My themes: its ⋯ menu (${mineMenu.join(' / ')})`,
  );
  assert(await menu.getByRole('menuitem', { name: '💾 Save changes to it…' }).isDisabled(), 'Save changes to it… waits for a change there too');
  await page.keyboard.press('Escape');
  // Shift+F10 on a focused card opens the same menu, and Esc gives the card the focus back.
  await page.locator('.preset', { hasText: 'Pastel' }).focus();
  await page.keyboard.press('Shift+F10');
  await menu.waitFor();
  assert(
    (await menu.innerText()).includes('Pastel (built-in)') && (await page.evaluate(() => document.activeElement?.getAttribute('role'))) === 'menuitem',
    'Shift+F10 on a focused card opens its menu, focus on the first item',
  );
  await page.keyboard.press('Escape');
  assert(await page.locator('.preset', { hasText: 'Pastel' }).evaluate((e) => e === document.activeElement), 'Esc closes it, the focus back on the card');
  await checkers.focus();
  await page.keyboard.press('Shift+F10');
  assert((await menu.innerText()).includes('★ Checkers'), 'and on one of My themes');
  await page.keyboard.press('Escape');
  // A color: reset to the theme it came from, copy and paste.
  await valuesBox().fill('#00ff00');
  await page.locator('label[data-k="value"]').click({ button: 'right' });
  await menu.waitFor();
  assert((await menu.innerText()).startsWith('Values'), 'right-click on a color: its menu, named');
  await menu.getByRole('menuitem', { name: '↺ Reset to Checkers' }).click();
  assert((await valuesBox().inputValue()) === '#00ffff', 'Reset to Checkers puts that color back as in the saved theme');
  await page.locator('label[data-k="value"]').click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '📋 Copy color' }).click();
  await page.locator('label[data-k="boardText"]').click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '📋 Paste color #00ffff' }).click();
  assert((await page.getByLabel('Category names', { exact: true }).inputValue()) === '#00ffff', 'Copy color and Paste color');
  // A section: reset it all.
  await page.locator('details.sec[data-sec="colors"] > summary').click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '↺ Reset Colors to Checkers' }).click();
  assert(
    (await page.getByLabel('Category names', { exact: true }).inputValue()) === '#ffffff' && !(await savebar.innerText()).includes('edited'),
    'right-click a section: Reset Colors to Checkers',
  );
  // Shift+F10 on a setting.
  await openSection('Plates');
  await page.getByRole('combobox', { name: 'Plate corners' }).focus();
  await page.keyboard.press('Shift+F10');
  await menu.waitFor();
  assert(
    (await menu.innerText()).includes('Plate corners') && (await menu.innerText()).includes('Reset Plates to Checkers'),
    'Shift+F10 on a setting opens its menu',
  );
  await page.keyboard.press('Escape');
  await shot('1b-menus');

  // ---------- ⬇ Export theme / 📥 Import theme… ----------
  await openThemeShare(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇ Export theme' }).click()]);
  assert(
    download.suggestedFilename() === 'Checkers.brainrot-theme',
    `Export theme writes a .brainrot-theme file named after the theme (${download.suggestedFilename()})`,
  );
  const themePath = resultsPath('themes-checkers.brainrot-theme');
  await download.saveAs(themePath);
  const data = JSON.parse(readFileSync(themePath, 'utf8'));
  assert(
    data.format === 'brainrot-theme' && data.version === 1 && data.theme.tilePattern === 'checker' && data.theme.tile2 === '#ff0000',
    'the file is JSON with its format, version and the looks',
  );
  await page.getByRole('button', { name: /^Classic/ }).click();
  assert((await bg(preview, 1, 0)) === CLASSIC_TILE, 'a preset takes the extra looks off');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '📥 Import theme…' }).click()]);
  await chooser.setFiles(themePath);
  const imported = page.getByRole('dialog', { name: /Theme “Checkers”/ });
  await imported.waitFor();
  assert((await bg(imported, 1, 0)) === RED, 'importing a theme file previews it on this game’s board first');
  assert(
    await imported.locator('.preview').evaluate((e) => e.getAttribute('aria-hidden') === 'true' && e.inert),
    'its preview is a picture only: screen readers skip its made-up tiles and players',
  );
  await shot('2-import-preview');
  // Its buttons as every window's: Cancel and the main one together at the right, 💾 Save to my themes at the left.
  const themeFoot = await imported.locator('.modal-foot').evaluate((f) => {
    const r = (b) => b.getBoundingClientRect();
    const [save, cancel, use] = f.querySelectorAll('button');
    return {
      names: [save, cancel, use].map((b) => b.textContent.trim()).join(' | '),
      together: r(use).left - r(cancel).right <= 12 && r(use).right >= r(f).right - 1,
      apart: r(save).right < r(cancel).left - 24,
    };
  });
  assert(
    themeFoot.names === '💾 Save to my themes | Cancel | 🎨 Use in this game' && themeFoot.together && themeFoot.apart,
    `a theme file's window: 💾 Save to my themes at the left, Cancel and 🎨 Use in this game together at the right (${JSON.stringify(themeFoot)})`,
  );
  await imported.getByRole('button', { name: '🎨 Use in this game' }).click();
  assert((await bg(preview, 1, 0)) === RED, 'Use in this game puts it on the game');
  // A bad file is refused with a message, and the game is untouched.
  const [bad] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '📥 Import theme…' }).click()]);
  await bad.setFiles({
    name: 'broken.brainrot-theme',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"brainrot-theme","theme":{"tile":"url(evil)"}}'),
  });
  const refused = page.getByRole('alertdialog').filter({ hasText: 'can’t be used as a theme' });
  await refused.waitFor();
  assert((await refused.innerText()).includes('no colors'), 'a bad theme file is refused, saying why');
  await refused.getByRole('button', { name: 'OK' }).click();
  assert((await bg(preview, 1, 0)) === RED, 'and the game keeps its look');
  // A game (a .brainrot pack, a zip) picked by mistake is called a game, not a damaged theme.
  const [pack] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '📥 Import theme…' }).click()]);
  await pack.setFiles({ name: 'Sample-game.brainrot', mimeType: 'application/zip', buffer: Buffer.from('PK\u0003\u0004\u0014\u0000\u0000\u0000game.json') });
  const notTheme = page.getByRole('alertdialog').filter({ hasText: 'can’t be used as a theme' });
  await notTheme.waitFor();
  const notThemeText = await notTheme.innerText();
  assert(
    notThemeText.includes('This is a game, not a theme') && !notThemeText.includes('damaged'),
    `a game pack picked in Import theme… is called a game (${notThemeText.replace(/\s+/g, ' ')})`,
  );
  await notTheme.getByRole('button', { name: 'OK' }).click();
  // A theme file dropped on the editor, or picked with Open…, shows on the Theme page first, like Import theme….
  await roundTabsIn(page).first().click();
  const themeText = readFileSync(themePath, 'utf8');
  const dt = await page.evaluateHandle((text) => {
    const d = new DataTransfer();
    d.items.add(new File([text], 'Checkers.brainrot-theme', { type: '' }));
    return d;
  }, themeText);
  await page.locator('nav').dispatchEvent('drop', { dataTransfer: dt });
  await imported.waitFor();
  assert(
    (await page.getByRole('button', { name: '🎨 Theme' }).getAttribute('aria-current')) === 'page',
    'a theme file dropped on the editor opens the Theme page',
  );
  assert((await bg(imported, 1, 0)) === RED, 'and previews the theme first');
  await imported.getByRole('button', { name: 'Cancel' }).click();
  await roundTabsIn(page).first().click();
  await openGameFile(page, themePath);
  await imported.waitFor();
  assert(
    (await page.getByRole('button', { name: '🎨 Theme' }).getAttribute('aria-current')) === 'page',
    'Open… with a theme file does the same (no “not a game” error)',
  );
  await imported.getByRole('button', { name: 'Cancel' }).click();
  // ...and one whose name ends in .json (renamed, or saved so by a browser): it's still a theme, not a broken game.
  await roundTabsIn(page).first().click();
  const asJson = await page.evaluateHandle((text) => {
    const d = new DataTransfer();
    d.items.add(new File([text], 'Checkers.brainrot-theme.json', { type: 'application/json' }));
    return d;
  }, themeText);
  await page.locator('nav').dispatchEvent('drop', { dataTransfer: asJson });
  await imported.waitFor();
  assert(
    (await page.getByRole('button', { name: '🎨 Theme' }).getAttribute('aria-current')) === 'page',
    'a theme file named .json opens on the Theme page too',
  );
  await imported.getByRole('button', { name: 'Cancel' }).click();

  // ---------- 📋 Copy theme code / ⌨ Paste theme code… ----------
  await page.getByRole('button', { name: '📋 Copy theme code' }).click();
  await page.waitForTimeout(200);
  const code = await page.evaluate(() => navigator.clipboard.readText());
  assert(/^BRT1:[A-Za-z0-9_-]+$/.test(code) && code.length < 800, `Copy theme code puts a short code on the clipboard (${code.length} characters)`);
  assert((await lastToast()).includes('Theme code copied'), 'and says so');
  await page.getByRole('button', { name: '⌨ Paste theme code…' }).click();
  const paste = page.getByRole('dialog', { name: '⌨ Paste a theme code' });
  await paste.getByLabel(/Theme code/).fill('BRT1:not-a-real-code');
  await paste.getByRole('button', { name: 'Preview' }).click();
  await paste.getByRole('alert').waitFor();
  assert((await paste.getByRole('alert').innerText()).includes('damaged'), 'a bad code says it can’t be read');
  await paste.getByLabel(/Theme code/).fill(`Try my theme! ${code}`);
  await paste.getByRole('button', { name: 'Preview' }).click();
  const pasted = page.getByRole('dialog', { name: /Theme “Checkers”/ });
  await pasted.waitFor();
  assert((await bg(pasted, 1, 0)) === RED, 'a pasted code (with words around it) previews the theme');
  await pasted.getByRole('button', { name: '💾 Save to my themes' }).click();
  await card('Checkers 2').waitFor();
  assert((await page.locator('.mine .card').count()) === 2, 'Save to my themes adds it under a name of its own');

  // ---------- Delete ----------
  await card('Checkers 2')
    .getByRole('button', { name: /More for/ })
    .click();
  await page.getByRole('menuitem', { name: '🗑 Delete theme…' }).click();
  const ask = page.getByRole('alertdialog').filter({ hasText: 'Delete “Checkers 2”' });
  await ask.getByRole('button', { name: 'Delete' }).click();
  await card('Checkers 2').waitFor({ state: 'detached' });
  assert((await page.locator('.mine .card').count()) === 1, '🗑 Delete theme… asks, then takes it off the list');
  // A file with a picture, saved to My themes: the note says how to bring the picture in (using the saved theme doesn't).
  const withBanner = { ...JSON.parse(themeText), name: 'Banner show' };
  withBanner.media = [{ id: 'm_banner1', name: 'banner.png', mime: 'image/png', kind: 'image', data: png(255, 140, 0, 160, 16).toString('base64') }];
  withBanner.theme = { ...withBanner.theme, banner: 'm_banner1' };
  const bannerPath = resultsPath('themes-banner.brainrot-theme');
  writeFileSync(bannerPath, JSON.stringify(withBanner));
  const [bannerChooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '📥 Import theme…' }).click()]);
  await bannerChooser.setFiles(bannerPath);
  await page
    .getByRole('dialog', { name: /Theme “Banner show”/ })
    .getByRole('button', { name: '💾 Save to my themes' })
    .click();
  await card('Banner show').waitFor();
  const bannerSaved = await toastsIn(page, { hasText: 'Saved “Banner show”' }).innerText();
  assert(
    bannerSaved.includes('📥 Import the file again and 🎨 Use in this game'),
    `saving a theme file with a picture says how to bring it in (${bannerSaved})`,
  );

  // ---------- An exported HTML file ----------
  // (Its values in a font file of its own: the file's first screen shows its logo in it from the start.)
  await openSection('Fonts');
  await page.getByRole('button', { name: '＋ Values & scores…' }).click();
  const valuePicker = page.getByRole('dialog', { name: 'Choose font' });
  const [valueChooser] = await Promise.all([page.waitForEvent('filechooser'), valuePicker.getByRole('button', { name: '⬆ Upload font file…' }).click()]);
  await valueChooser.setFiles({
    name: 'Score Font.woff2',
    mimeType: 'font/woff2',
    buffer: readFileSync(new URL('../../node_modules/@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2', import.meta.url)),
  });
  await valuePicker.waitFor({ state: 'detached' });
  await page.waitForFunction(() => /^'jb-\w+', sans-serif$/.test(document.querySelector('label[data-k="valueFont"] select').value));
  const html = await exportHtml(page, 'Theme test');
  const saved = resultsPath('themes-export.html');
  await html.saveAs(saved);
  const player = await context.newPage();
  player.on('pageerror', (e) => errors.push(`[player] ${e.message}`));
  await player.goto(pathToFileURL(saved).href);
  await player.getByRole('button', { name: '▶ Play' }).waitFor({ timeout: 20000 });
  const logoFont = await player
    .waitForFunction(
      () => {
        const fam = getComputedStyle(document.querySelector('.home .logo')).fontFamily.split(',')[0].replace(/['"]/g, '').trim();
        return [...document.fonts].some((f) => f.family.replace(/['"]/g, '') === fam && f.status === 'loaded') && fam;
      },
      null,
      { timeout: 5000 },
    )
    .then(
      (h) => h.jsonValue(),
      () => '',
    );
  assert(
    logoFont.startsWith('jb-'),
    `the exported file's first screen shows its logo in the game's own values font from the start (${logoFont || 'not loaded'})`,
  );
  await player.getByRole('button', { name: '▶ Play' }).click();
  await player.getByRole('button', { name: '＋ Add player' }).click();
  await player.getByRole('button', { name: 'Start game ▶' }).click();
  await skipIntro(player);
  assert((await bg(player, 0, 0)) === CLASSIC_TILE && (await bg(player, 0, 1)) === RED, 'an exported HTML game shows the same alternating tiles');
  await player.close();

  // ---------- The audience window ----------
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await skipIntro(page);
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  await boardTilesIn(boardIn(aud)).first().waitFor();
  await aud.waitForTimeout(300);
  assert((await bg(aud, 0, 0)) === CLASSIC_TILE && (await bg(aud, 0, 1)) === RED, 'the audience window shows the alternating tiles');
  assert((await headerBg(aud, 1)) === 'rgb(0, 255, 0)', 'and the alternating categories');
  assert(
    (await boardTilesIn(boardIn(aud))
      .first()
      .evaluate((e) => getComputedStyle(e).borderRadius)) === '20px',
    'and the rounded corners',
  );
  await shot('3-audience', aud);
  await aud.close();

  // ---------- An audience window left on the Starting soon card follows the editor ----------
  // (In a copy of its own: this one's display and game stay as they are.)
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctx2.newPage();
  host.on('pageerror', (e) => errors.push(`[soon] ${e.message}`));
  host.on('dialog', (d) => d.accept());
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);
  await host.getByRole('button', { name: '▶ Play' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const [soon] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  soon.on('pageerror', (e) => errors.push(`[soon audience] ${e.message}`));
  const soonTitle = soon.locator('.soon .round-name');
  await soonTitle.waitFor();
  await host.getByRole('button', { name: '◀ Back to editor' }).click();
  await host.getByRole('button', { name: '🎨 Theme' }).click();
  await openThemeShare(host);
  // Share's buttons that wrap (a 1280-wide window) go on under the first one, not under the row's label.
  const share = await host.locator('.share .row', { hasText: 'Bring one in' }).evaluate((row) => {
    const b = [...row.querySelectorAll('button')].map((x) => x.getBoundingClientRect());
    return { wraps: b.some((r) => r.top > b[0].top + 4), under: b.every((r) => r.left >= b[0].left - 1) };
  });
  assert(share.wraps && share.under, `Theme › Share: a button that wraps lines up under the first one, not under “Bring one in” (${JSON.stringify(share)})`);
  await host.locator('.preset', { hasText: 'Pastel' }).click();
  // (Pastel's purple values.)
  const PASTEL_VALUE = 'rgb(122, 76, 255)';
  await soon
    .waitForFunction((c) => getComputedStyle(document.querySelector('.soon .round-name')).color === c, PASTEL_VALUE, { timeout: 10000 })
    .catch(() => {});
  const soonColor = await soonTitle.evaluate((e) => getComputedStyle(e).color);
  assert(soonColor === PASTEL_VALUE, `a theme put on in the editor shows on the audience window’s Starting soon card (${soonColor})`);
  // Pastel's dark words on the card get its light shadow (a hard black one doubled them), and a score below zero (Jordan's,
  // in the Theme page's preview) a black one on its dark red band (it had a pale copy of itself).
  const soonShadow = await soon.locator('.soon-text').evaluate((e) => getComputedStyle(e).textShadow);
  const negShadow = await host
    .locator('.preview .score.neg')
    .first()
    .evaluate((e) => getComputedStyle(e).textShadow);
  assert(
    soonShadow.startsWith('rgba(255, 255, 255, 0.75)') && negShadow.startsWith('rgb(0, 0, 0)'),
    `on Pastel: the Starting soon words' shadow is light (${soonShadow}), a score below zero's black (${negShadow})`,
  );
  // A wide banner: on the card too, and its thumbnail leaves Change… and ⌫ Clear in the settings column (not under the preview).
  const bannerRow = host.locator('.row.pop', { hasText: 'Banner above the board' });
  const wide = await host.evaluateHandle(
    (b64) => {
      const d = new DataTransfer();
      d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'logo.png', { type: 'image/png' }));
      return d;
    },
    png(255, 140, 0, 160, 16).toString('base64'),
  );
  for (const type of ['dragenter', 'dragover', 'drop'])
    await bannerRow.getByRole('button', { name: 'Choose a banner above the board' }).dispatchEvent(type, { dataTransfer: wide });
  const cardImg = soon.locator('.soon .card-img');
  await cardImg.waitFor();
  assert(true, 'a banner put on in the editor shows on the Starting soon card');
  const column = await host.locator('.controls').evaluate((e) => e.getBoundingClientRect().right);
  const thumb = await bannerRow.locator('img').boundingBox();
  const change = await bannerRow.getByRole('button', { name: 'Change the banner above the board' }).boundingBox();
  const remove = await bannerRow.getByRole('button', { name: '⌫ Clear banner', exact: true }).boundingBox();
  assert(
    thumb.x + thumb.width <= change.x && remove.x + remove.width <= column + 0.5,
    `a wide banner's thumbnail shrinks: Change… and ⌫ Clear stay in the settings column (⌫ Clear ends at ${Math.round(remove.x + remove.width)}, the column at ${Math.round(column)})`,
  );
  // Its file replaced in 🖼️ Media (the same id, new bytes): the card shows the new picture.
  const firstSrc = await cardImg.getAttribute('src');
  await host.getByRole('button', { name: /^🖼️ Media/ }).click();
  const [replacing] = await Promise.all([
    host.waitForEvent('filechooser'),
    host.locator('.card').first().getByRole('button', { name: 'Replace everywhere…' }).click(),
  ]);
  await replacing.setFiles({ name: 'logo2.png', mimeType: 'image/png', buffer: png(0, 0, 255, 160, 16) });
  await soon.waitForFunction((was) => document.querySelector('.soon .card-img')?.getAttribute('src') !== was, firstSrc, { timeout: 10000 }).catch(() => {});
  const pixel = await cardImg.evaluate(async (img) => {
    await img.decode().catch(() => {});
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 4, 4);
    return [...g.getImageData(1, 1, 1, 1).data].slice(0, 3).join(',');
  });
  assert(pixel === '0,0,255', `a file replaced in 🖼️ Media reaches the open audience window (its banner is ${pixel})`);
  await ctx2.close();

  // ---------- The clue text is a whole look: set from a clue's text, kept in the theme ----------
  // (In a window of its own, on a new game: the one above stays as it was left.)
  {
    const ctx3 = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
    const p = await ctx3.newPage();
    p.on('pageerror', (e) => errors.push(`[clue look] ${e.message}`));
    p.on('dialog', (d) => d.accept());
    await p.goto(pathToFileURL(file).href);
    await addClassicRounds(p);
    const toTheme = () => p.getByRole('button', { name: '🎨 Theme' }).click();
    const lookLine = p.locator('[data-k="clueLook"]');
    const resetLook = p.getByRole('button', { name: '✕ Reset look' });
    const pInsp = inspectorIn(p);
    const outline = pInsp.getByRole('checkbox', { name: 'Outline', exact: true });
    const bold = pInsp.getByRole('button', { name: 'Bold', exact: true });
    const scope = p.getByRole('combobox', { name: 'Which slides get this style' });
    const notice = p.locator('.notice');
    /** The open slide's main text, selected: whether it has an outline and is bold. */
    const mainLook = async () => {
      await p.locator('.canvas .hit').first().click();
      await outline.waitFor();
      return { outline: await outline.isChecked(), bold: (await bold.getAttribute('aria-pressed')) === 'true' };
    };
    /** A board round's first tile (by its tab's words), its clue window open, its question typed. */
    const openTile = async (round) => {
      await roundTabsIn(p, { hasText: round }).first().click();
      await p.locator('.grid .tile').first().click();
      const clue = p.getByRole('dialog', { name: 'Edit clue' });
      await clue.waitFor();
      await clue.locator('[data-field="q"]').fill('Who is it?');
      return clue;
    };
    /** The Final's question text, made the game's clue text with Use this style elsewhere › Everything in the whole game. */
    const pushFromFinal = async () => {
      await roundTabsIn(p, { hasText: 'Final' }).click();
      await p.locator('.canvas .hit').first().click();
      await scope.selectOption('game-qa');
      await pInsp.getByText("Makes this the game's clue text in 🎨 Theme").waitFor();
      await pInsp.getByRole('button', { name: 'Apply', exact: true }).click();
      await notice.filter({ hasText: "the game's clue text now" }).waitFor();
      return notice.innerText();
    };

    await toTheme();
    await lookLine.waitFor();
    assert(
      (await lookLine.innerText()).startsWith('Look: each clue’s own') && (await resetLook.count()) === 0,
      'Theme › Clue text: one line for the rest of the look, “Look: each clue’s own” in a new game, and no ✕ Reset look',
    );
    // The Final's question gets an outline and loses its bold, then is pushed to the whole game.
    await roundTabsIn(p, { hasText: 'Final' }).click();
    await p.locator('.canvas .hit').first().click();
    await outline.check();
    await bold.click();
    const said = await pushFromFinal();
    assert(
      /^Style applied to \d+ slides\. It is the game's clue text now \(🎨 Theme\)/.test(said) && !said.includes('counts as edited'),
      `Everything in the whole game says the style is the game's clue text now, from a built-in theme not edited (${said})`,
    );
    // One Undo puts back both: the texts and the theme.
    await notice.getByRole('button', { name: 'Undo' }).click();
    await toTheme();
    await lookLine.waitFor();
    assert((await lookLine.innerText()).startsWith('Look: each clue’s own'), 'one Undo of the push puts the theme’s clue text back');
    let clue = await openTile('Jeopardy!');
    let look = await mainLook();
    assert(!look.outline && look.bold, `and the clues it restyled (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    // Pushed again: the Theme page's line says the look.
    await pushFromFinal();
    await toTheme();
    await resetLook.waitFor();
    const line = await lookLine.innerText();
    assert(line.includes('outline') && line.includes('not bold'), `the Theme page's line says the pushed look (${line})`);
    // The board's clues took it; a main text deleted and brought back comes back in it.
    clue = await openTile('Jeopardy!');
    look = await mainLook();
    assert(look.outline && !look.bold, `the push reached the board's clues (${JSON.stringify(look)})`);
    await p.locator('.itembar').getByRole('button', { name: '🗑 Delete' }).click();
    await clue.getByRole('button', { name: '🅣 Text' }).click();
    await outline.waitFor();
    assert(
      (await outline.isChecked()) && (await bold.getAttribute('aria-pressed')) === 'false',
      'a main text deleted and brought back with 🅣 Text comes back in the whole look',
    );
    // Made bold by hand (a new box's weight, in a look that isn't bold): it stays bold when its round gains a row.
    await bold.click();
    await clue.getByRole('button', { name: 'Done' }).click();
    const rowsBox = p.getByLabel('Rows (questions per category)');
    await rowsBox.fill(String(Number(await rowsBox.inputValue()) + 1));
    await rowsBox.press('Tab');
    clue = await openTile('Jeopardy!');
    look = await mainLook();
    assert(look.outline && look.bold, `a clue made bold by hand stays bold when its round gains a row (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    // A new round's tiles come in it.
    await p.getByRole('button', { name: '＋ Add round' }).click();
    await p.getByRole('menuitem', { name: /Jeopardy board/ }).click();
    clue = await openTile('Double Jeopardy!');
    look = await mainLook();
    assert(look.outline && !look.bold, `a new round's tiles come in the clue text's whole look (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    // Saved as a theme file, and put on another game: its clues take the look.
    await toTheme();
    await openThemeShare(p);
    const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: '⬇ Export theme' }).click()]);
    const lookPath = resultsPath('themes-cluelook.brainrot-theme');
    await download.saveAs(lookPath);
    const lookData = JSON.parse(readFileSync(lookPath, 'utf8'));
    assert(
      !!lookData.theme.clueLook?.stroke && lookData.theme.clueLook.weight === 400,
      `the theme file carries the clue text's look (${JSON.stringify(lookData.theme.clueLook)})`,
    );
    await p.getByRole('button', { name: 'New', exact: true }).click();
    await answerReplace(p, 'Discard').catch(() => {});
    await roundTabsIn(p).first().waitFor({ state: 'detached' });
    await addClassicRounds(p);
    await toTheme();
    await lookLine.waitFor();
    assert((await lookLine.innerText()).startsWith('Look: each clue’s own'), 'another game starts with each clue’s own look');
    await openThemeShare(p);
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: '📥 Import theme…' }).click()]);
    await chooser.setFiles(lookPath);
    const imported = p.getByRole('dialog', { name: /Theme “/ });
    await imported.waitFor();
    await imported.getByRole('button', { name: '🎨 Use in this game' }).click();
    await imported.waitFor({ state: 'detached' });
    await resetLook.waitFor();
    assert((await lookLine.innerText()).includes('outline'), 'the theme file put on another game brings the look');
    clue = await openTile('Jeopardy!');
    look = await mainLook();
    assert(look.outline && !look.bold, `and that game's clues take it (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    // ✕ Reset look: each clue's own again, on the clues too.
    await toTheme();
    await resetLook.click();
    await resetLook.waitFor({ state: 'detached' });
    assert((await lookLine.innerText()).startsWith('Look: each clue’s own'), '✕ Reset look: the line reads “Look: each clue’s own”');
    clue = await openTile('Jeopardy!');
    look = await mainLook();
    assert(!look.outline && look.bold, `and the clues have a new text box's look again (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    // From a theme of My themes: the push says the theme counts as edited, and ↺ Reset to it puts the look back, on the
    // clues too.
    await roundTabsIn(p, { hasText: 'Final' }).click();
    await p.locator('.canvas .hit').first().click();
    await outline.check();
    await pushFromFinal();
    await toTheme();
    await p.getByRole('button', { name: '💾 Save as new theme…' }).click();
    const naming = p.getByRole('dialog', { name: '💾 Save as new theme' });
    await naming.getByLabel('Theme name').fill('Looky');
    await naming.getByRole('button', { name: 'Save', exact: true }).click();
    await naming.waitFor({ state: 'detached' });
    await roundTabsIn(p, { hasText: 'Final' }).click();
    await p.locator('.canvas .hit').first().click();
    await outline.uncheck();
    const said2 = await pushFromFinal();
    assert(
      said2.includes("It is the game's clue text now (🎨 Theme), and the theme counts as edited"),
      `from a saved theme, the push says the theme counts as edited (${said2})`,
    );
    await toTheme();
    await lookLine.waitFor();
    assert(
      !(await lookLine.innerText()).includes('outline') && (await p.locator('.savebar').innerText()).includes('edited'),
      'the look line has no outline, and the bar says the theme is edited',
    );
    await lookLine.click({ button: 'right', position: { x: 5, y: 5 } });
    await p.getByRole('menu').getByRole('menuitem', { name: '↺ Reset to Looky' }).click();
    await until(async () => (await lookLine.innerText()).includes('outline'), 'the look line has the outline again');
    assert(!(await p.locator('.savebar').innerText()).includes('edited'), '↺ Reset to Looky on the look: the theme is Looky again, not edited');
    clue = await openTile('Jeopardy!');
    look = await mainLook();
    assert(look.outline, `and the clues took the look back (${JSON.stringify(look)})`);
    await clue.getByRole('button', { name: 'Done' }).click();
    await ctx3.close();
  }

  // ---------- A new ❓ Ask a question button's question starts in the clue text; one made before keeps its look ----------
  {
    const sp = (id, name, x, next) => ({ id, name, x, y: 500, color: '#4363d8', next });
    const quizPath = resultsPath('themes-quiz.json');
    writeFileSync(
      quizPath,
      JSON.stringify({
        id: 'g_themes_quiz',
        version: 2,
        platesVersion: 1,
        title: 'Quiz night',
        settings: { roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' } },
        players: [{ id: 'p1', name: 'Ann', color: '#e6194b' }],
        rounds: [
          {
            id: 'r_quiz',
            name: 'Quiz board',
            mode: 'boardgame',
            slide: { background: { color: '#1d5e3a' }, elements: [] },
            spaces: [sp('b0', 'Start', 300, ['b1']), sp('b1', 'Quiz', 900, ['b2']), sp('b2', 'Dare', 1500, [])],
            mover: { kind: 'dice', dice: 'd6' },
            zones: [],
          },
        ],
        media: [],
        audio: {},
        theme: {},
        wheels: [],
        dice: [],
        statFields: [],
        items: [],
      }),
    );
    const ctx4 = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
    const p = await ctx4.newPage();
    p.on('pageerror', (e) => errors.push(`[question button] ${e.message}`));
    p.on('dialog', (d) => d.accept());
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, quizPath);
    await p.getByText(/^Opened “/).waitFor();
    /** A space of the board picked in the editor, its settings beside it. */
    const pickSpace = async (name) => {
      await roundTabsIn(p, { hasText: 'Quiz board' }).click();
      await p.locator('.canvas').getByRole('button', { name, exact: true }).click();
      await p.locator('.side [data-space-kind]').waitFor();
    };
    /** ＋ Add button › ❓ Ask a question on Quiz (when landed on), its question typed. */
    const askOnQuiz = async (words) => {
      await pickSpace('Quiz');
      await p.locator('.side').getByRole('button', { name: '＋ Add button (when landed on)' }).click();
      await p.getByRole('menu').getByRole('menuitem', { name: '❓ Ask a question' }).click();
      await p.locator('.side [data-action]').last().getByRole('textbox', { name: 'Question', exact: true }).fill(words);
    };
    const fontOf = (text) => text.evaluate((e) => getComputedStyle(e).fontFamily);
    const dialog = p.locator('[data-question-dialog]');
    await askOnQuiz('Made before?');
    await p.getByRole('button', { name: '🎨 Theme' }).click();
    await p.getByRole('combobox', { name: 'Clue text font' }).selectOption({ label: 'Anton' });
    await askOnQuiz('Made after?');
    // A slide added in the older button's window is new, so it takes the clue text, though the slide before it is plain.
    await p.locator('.side [data-action]').first().getByRole('button', { name: '✎ Question…' }).click();
    await dialog.waitFor();
    const plainFont = await fontOf(dialog.locator('.canvas').getByText('Made before?'));
    await dialog.getByRole('button', { name: '＋ Add slide' }).click();
    await dialog.getByRole('tab', { name: 'Question 2', exact: true, selected: true }).waitFor();
    await dialog.locator('textarea[data-field="q"]').fill('Added later?');
    const addedFont = await fontOf(dialog.locator('.canvas').getByText('Added later?'));
    assert(
      !plainFont.includes('Anton') && addedFont.includes('Anton'),
      `✎ Question…: a slide added to a button made before the clue text was set starts in it (${plainFont} | ${addedFont})`,
    );
    // (Deleted again: the play below asks one slide.)
    await dialog.getByRole('button', { name: '🗑 Delete slide' }).click();
    await dialog.getByRole('tab', { name: 'Question 2', exact: true }).waitFor({ state: 'detached' });
    await dialog.getByRole('button', { name: 'Done' }).click();
    await dialog.waitFor({ state: 'detached' });
    // A space made a ❓ Question: its button is new too.
    await pickSpace('Dare');
    await p.locator('.side [data-space-kind]').selectOption('question');
    await p.locator('.side').getByRole('button', { name: '✎ Question…' }).click();
    const kindFont = await fontOf(dialog.locator('.canvas').getByText('Write the question here'));
    assert(kindFont.includes('Anton'), `a space made a ❓ Question: its question starts in the clue text (${kindFont})`);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await dialog.waitFor({ state: 'detached' });
    // In play: Ann lands on Quiz, and each of its two questions is asked.
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.getByLabel('Steps').fill('1');
    await p.getByLabel('Steps').blur();
    await stepButton(p, '▶ Move Ann: 1').click();
    const landing = p.locator('[data-landing]', { hasText: 'Landed on Quiz' });
    await landing.waitFor();
    const asked = stageBoxIn(p).locator('[data-asked]');
    const askedFont = async (n, words) => {
      await landing
        .getByRole('button', { name: /Ask the question/ })
        .nth(n)
        .click();
      const text = asked.getByText(words);
      await text.waitFor();
      const font = await fontOf(text);
      await hostPanelIn(p)
        .locator('[data-asked]')
        .getByRole('button', { name: /^✕ Close/ })
        .click();
      await asked.waitFor({ state: 'detached' });
      return font;
    };
    const was = await askedFont(0, 'Made before?');
    const now = await askedFont(1, 'Made after?');
    assert(
      !was.includes('Anton') && now.includes('Anton'),
      `on the stage a ❓ button made after the clue text was set asks in it, one made before keeps its look (${was} | ${now})`,
    );
    await ctx4.close();
  }

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('themes: all passed');
} catch (e) {
  await failureShots('themes', page);
  // What the page shows at the failure (CI keeps no browser): the editor paused for another window, its "can't be shown"
  // card, a window left open, or the page's text in short.
  const state = await page
    .evaluate(() => ({
      url: location.href.slice(-40),
      nav: document.querySelectorAll('nav .round-tab').length,
      header: !!document.querySelector('header'),
      dialogs: [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].map((d) => d.textContent?.trim().slice(0, 160)),
      text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 600),
    }))
    .catch((err) => `(couldn't read the page: ${err.message})`);
  console.log('Page at the failure:', JSON.stringify(state, null, 2));
  console.log('Page errors so far:', errors.join(' | ') || 'none');
  throw e;
} finally {
  await browser.close();
}
