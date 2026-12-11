// Editor media and keys: files dropped on media slots and into an open picker (and pasted into it), the Media page
// (rename, drop to replace, select several to remove; a card's foot in fixed places and 🗑 in the same spot on every
// card, "used 1× ▾" listing where and going there, a card's menu by a right-click and by Shift+F10), the slide's
// right-click menus, renaming layers, board images on the slides' clipboard, and the ⌨ Shortcuts sheet.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  answerReplace,
  macClicks,
  openGameFile,
  packGame,
  failureShots,
  assert,
  launchChromium,
  inspectorIn,
  roundTabsIn,
  sleep,
  toastsIn,
  resultsPath,
  until,
} from './helpers.mjs';

const file = appFile();
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();
const errors = [];
const dialogs = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
// 4×4 white PNG.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR42mP8z8AARLgBAAC0BAP/HpJ+EwAAAABJRU5ErkJggg==';

/** A DataTransfer holding files ([name, type]; pictures are the PNG, anything else a few bytes). */
const files = (list) =>
  page.evaluateHandle(
    ([fs, b64]) => {
      const d = new DataTransfer();
      // (Each file's own bytes: the same bytes added twice are one file in the game. A PNG ignores what follows its end.)
      for (const [name, type] of fs)
        d.items.add(new File([type === 'image/png' ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) : 'x', name], name, { type }));
      return d;
    },
    [list, PNG],
  );
/** Drag files over an element and drop them there, the way files from the desktop arrive. */
async function drop(locator, list) {
  const dt = await files(list);
  await locator.dispatchEvent('dragenter', { dataTransfer: dt });
  await locator.dispatchEvent('dragover', { dataTransfer: dt });
  await locator.dispatchEvent('drop', { dataTransfer: dt });
  await page.waitForTimeout(250);
}
const mediaCount = async () => Number((await page.getByRole('button', { name: /^🖼️ Media \(\d+\)$/ }).innerText()).match(/\d+/)[0]);
const toast = toastsIn(page);
const notice = page.locator('.history-notice');

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // ---------- Drop a picture on a Choose… button: stored and used there, as one undo step ----------
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  const bgRow = page.locator('.row.pop', { hasText: 'Background image' });
  await drop(bgRow.getByRole('button', { name: 'Choose a board background image' }), [['wall.png', 'image/png']]);
  assert((await bgRow.locator('img').count()) === 1 && (await mediaCount()) === 1, 'a picture dropped on Background image → Choose… is the background');
  await page.keyboard.press('Control+z');
  assert((await bgRow.locator('img').count()) === 0 && (await mediaCount()) === 0, 'one Ctrl+Z takes back the file and its use together');
  await page.keyboard.press('Control+y');
  assert((await bgRow.locator('img').count()) === 1, 'Ctrl+Y puts both back');
  // The wrong kind is refused, with a toast, and isn't added.
  await page.getByRole('button', { name: '🔊 Sounds' }).click();
  const soundBtn = page.getByRole('button', { name: /^Choose file for/ }).first();
  await drop(soundBtn, [['cat.png', 'image/png']]);
  assert(
    (await toast.innerText()) === '“cat.png” isn’t a sound file.' && (await mediaCount()) === 1,
    `a picture dropped on a sound slot is refused with a toast, said as ＋ Add files… says it (${await toast.innerText()})`,
  );

  // ---------- SHELL-2: a picture dropped where nothing takes it (beside the slide, on a page's header) goes into 🖼️ Media ----------
  await drop(page.locator('.editor > header'), [['stray.png', 'image/png']]);
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent?.includes('Added “stray.png” to 🖼️ Media'));
  assert(
    (await mediaCount()) === 2 && (await toast.innerText()) === 'Added “stray.png” to 🖼️ Media',
    `a picture dropped where nothing takes it is added to 🖼️ Media, with a short toast (${await toast.innerText()})`,
  );
  await page.locator('main').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('Control+z');
  assert((await mediaCount()) === 1, 'one Ctrl+Z takes it back out');
  // Any other file: one line that names it.
  await drop(page.locator('.editor > header'), [['notes.txt', 'text/plain']]);
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent?.includes('notes.txt'));
  assert(
    (await toast.innerText()) === '“notes.txt” isn’t a picture, video, sound, clue sheet or game file' && (await mediaCount()) === 1,
    `any other file gets one line that names it, and isn't added (${await toast.innerText()})`,
  );
  // ＋ Add files… with several: one toast says what each that wasn't simply added did (none hides another's), in the
  // editor's words.
  await page.getByRole('button', { name: /^🖼️ Media \(\d+\)$/ }).click();
  const pngNamed = (name) => Buffer.concat([Buffer.from(PNG, 'base64'), Buffer.from(name)]);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '＋ Add files…' }).click()]);
  await chooser.setFiles([
    { name: 'wall-copy.png', mimeType: 'image/png', buffer: pngNamed('wall.png') },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') },
  ]);
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent?.includes('wall-copy.png'));
  assert(
    (await toast.innerText()) ===
      '“wall-copy.png” is already in 🖼️ Media as “wall.png”: using that one. “notes.txt” isn’t a picture, video, sound or font file.' &&
      (await mediaCount()) === 1,
    `＋ Add files… with a file already in the game and one it can’t use: one toast says both (${await toast.innerText()})`,
  );
  // A picture the browser can't show (a PNG's first bytes, then nothing: a broken download) is refused, saying why.
  const damaged = Buffer.concat([Buffer.from(PNG, 'base64').subarray(0, 16), Buffer.alloc(42)]);
  const [badChooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '＋ Add files…' }).click()]);
  await badChooser.setFiles([{ name: 'pic.png', mimeType: 'image/png', buffer: damaged }]);
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent?.includes('pic.png'));
  assert(
    (await toast.innerText()).includes('“pic.png” can’t be shown: it may be damaged, or not really a picture') && (await mediaCount()) === 1,
    `a damaged picture isn't added: a toast says it can't be shown (${await toast.innerText()})`,
  );

  // ---------- An open picker takes a dropped file, and a pasted one ----------
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  const banner = page.locator('.row.pop', { hasText: 'Banner above the board' });
  await banner.getByRole('button', { name: 'Choose a banner above the board' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose image' });
  await picker.waitFor();
  await shot('em-1-picker');
  await drop(picker, [['logo.png', 'image/png']]);
  // (The file is read first: a busy machine takes a moment.)
  await picker.waitFor({ state: 'detached' });
  await banner.locator('img').waitFor();
  assert((await banner.locator('img').count()) === 1, 'a file dropped on an open picker is picked at once');
  await banner.getByRole('button', { name: 'Change the banner above the board' }).click();
  await picker.waitFor();
  await page.evaluate(
    ([b64]) => {
      const d = new DataTransfer();
      d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), 'pasted.png'], 'pasted.png', { type: 'image/png' }));
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true }));
    },
    [PNG],
  );
  await page.waitForTimeout(250);
  assert((await picker.count()) === 0 && (await mediaCount()) === 3, 'Ctrl+V of a copied picture file in an open picker picks it');

  // ---------- Media page: rename, drop to replace, select several to remove ----------
  await page.getByRole('button', { name: /^🖼️ Media/ }).click();
  const cards = page.locator('.card');
  const names = () => cards.locator('.nm').allInnerTexts();
  await cards.nth(1).locator('button.nm').dblclick();
  const nameBox = page.getByRole('textbox', { name: 'File name' });
  await nameBox.fill('Show logo.png');
  await nameBox.press('Enter');
  assert((await names())[1] === 'Show logo.png', 'double-click a name to rename the file');
  await cards.nth(2).locator('button.nm').focus();
  await page.keyboard.press('F2');
  await nameBox.fill('show LOGO.png');
  await nameBox.press('Enter');
  const clash = (await names())[2];
  assert(/^show LOGO-[a-z0-9]{6}\.png$/.test(clash), `F2 renames too, and a name that's taken gets made unique (${clash})`);
  await page.keyboard.press('Control+z');
  assert((await names())[2] === 'pasted.png', 'Ctrl+Z undoes the rename');
  // Esc leaves the name as it was.
  await cards.nth(2).locator('button.nm').dblclick();
  await nameBox.fill('nope');
  await nameBox.press('Escape');
  assert((await names())[2] === 'pasted.png', 'Esc cancels a rename');
  // Renamed, then the filter box clicked: the typing goes there, not back to the file's name.
  await cards.nth(2).locator('button.nm').dblclick();
  await nameBox.fill('pasted.png');
  const filterBox = page.getByLabel('Filter files');
  await filterBox.click();
  await page.keyboard.type('logo');
  await page.waitForFunction(() => document.activeElement?.matches('input.filter') && document.activeElement.value === 'logo');
  assert(true, 'renamed, then the filter box clicked: the typing goes there');
  await filterBox.fill('');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 3);
  // The filter knows the words the editor uses for a kind: “picture” finds the pictures, “sound” none of them.
  await filterBox.fill('picture');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 3);
  await filterBox.fill('sound');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 0);
  assert(true, 'the filter finds the pictures by “picture” (and no sound by “sound”)');
  await filterBox.fill('');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 3);
  // A card's foot has its buttons in fixed places (a picture with nothing to fix: Replace everywhere… alone), and 🗑 is at
  // the right end of its name row, the same spot on every card.
  const foot0 = (await cards.nth(0).locator('.foot button').allInnerTexts()).map((t) => t.trim());
  assert(foot0.join(' | ') === 'Replace everywhere…', `a picture's card foot: Replace everywhere… (${foot0.join(' | ')})`);
  // (Under an empty place as high as ✎ Edit…, so it's at the height a video's or a sound's is.)
  const slot = await cards
    .nth(0)
    .locator('.foot')
    .evaluate((f) => {
      const [first, replace] = [f.children[0], [...f.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Replace everywhere…')];
      return {
        hidden: getComputedStyle(first).visibility === 'hidden',
        h: Math.round(first.getBoundingClientRect().height),
        rh: Math.round(replace.getBoundingClientRect().height),
        below: replace.getBoundingClientRect().top > first.getBoundingClientRect().bottom,
      };
    });
  assert(slot.hidden && slot.h === slot.rh && slot.below, `a picture's Replace everywhere… sits under ✎ Edit…'s empty place (${JSON.stringify(slot)})`);
  const delAt = await cards.evaluateAll((cs) =>
    cs.map((c) => Math.round(c.getBoundingClientRect().right - c.querySelector('.name-row .del').getBoundingClientRect().right)),
  );
  assert(new Set(delAt).size === 1, `🗑 is in the same spot on every card (${delAt.join(', ')} px from the right)`);
  // "used 1× ▾" lists where it's used; a click on one goes there and flashes it.
  await cards.nth(0).getByRole('button', { name: 'used 1× ▾' }).click();
  const usedAt = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(usedAt.join(' | ') === 'Theme › background picture', `its "used 1× ▾" lists where (${usedAt.join(' | ')})`);
  await page.getByRole('menuitem', { name: 'Theme › background picture' }).click();
  await page.locator('[data-place="theme:boardImage"].flash').waitFor();
  assert(true, 'a place in the list opens 🎨 Theme and flashes the background picture there');
  await page.getByRole('button', { name: /^🖼️ Media/ }).click();
  // A card's menu (a right-click on it, or Shift+F10 on its name): its foot's buttons, ✎ Rename, where it's used, and 🗑
  // Delete file last. It selects the card.
  await cards.nth(0).locator('.thumb').click({ button: 'right' });
  const items0 = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    items0.join(' | ') === 'Replace everywhere… | ✎ Rename | 🔍 Show where it’s used ▸ | 🗑 Delete file' && (await page.locator('.card.picked').count()) === 1,
    `a card's menu: ${items0.join(' | ')} (and the card is selected)`,
  );
  await page.keyboard.press('Escape');
  await cards.nth(2).locator('button.nm').focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menu').getByRole('menuitem', { name: '✎ Rename' }).click();
  await nameBox.press('Escape');
  assert((await names())[2] === 'pasted.png', 'Shift+F10 on a name opens its menu, and its ✎ Rename renames it');
  await page.getByRole('button', { name: 'Clear selection' }).click();

  await drop(cards.nth(0), [['song.mp3', 'audio/mpeg']]);
  assert((await toast.innerText()).includes('song.mp3') && (await names())[0] === 'wall.png', 'a sound dropped on a picture card is refused with a toast');
  await drop(cards.nth(0), [['wall2.png', 'image/png']]);
  assert((await names())[0] === 'wall2.png' && (await cards.count()) === 3, 'a picture dropped on a picture card replaces it (no new file)');
  await page.keyboard.press('Control+z');
  assert((await names())[0] === 'wall.png', 'Ctrl+Z puts the old file back');

  await cards.nth(0).locator('.thumb').click();
  await cards
    .nth(2)
    .locator('.thumb')
    .click({ modifiers: ['Shift'] });
  assert((await page.locator('.card.picked').count()) === 3, 'click, then Shift+click selects the run');
  // A filter's hidden cards are never taken into a Shift+click run.
  await cards.nth(0).locator('.thumb').click();
  await page.getByRole('searchbox', { name: 'Filter files' }).fill('pasted');
  await cards
    .nth(0)
    .locator('.thumb')
    .click({ modifiers: ['Shift'] });
  await page.getByRole('searchbox', { name: 'Filter files' }).fill('');
  assert((await page.locator('.card.picked').count()) === 1, 'a Shift+click with a filter on picks no hidden card');
  // A filter that hides a selected card takes it out of the selection: Delete selected never takes a file not on show.
  await cards.nth(0).locator('.thumb').click();
  await page.getByRole('searchbox', { name: 'Filter files' }).fill('pasted');
  await cards.nth(0).getByRole('checkbox').check();
  await page.getByRole('button', { name: '🗑 Delete 1 file' }).waitFor();
  await page.getByRole('searchbox', { name: 'Filter files' }).fill('');
  assert(
    (await page.locator('.card.picked').count()) === 1 && (await page.locator('.card.picked .nm').innerText()) === 'pasted.png',
    'a card hidden by the filter leaves the selection (only the one ticked with the filter on stays selected)',
  );
  await cards.nth(0).locator('.thumb').click();
  await cards
    .nth(2)
    .locator('.thumb')
    .click({ modifiers: ['Shift'] });
  await cards
    .nth(1)
    .locator('.thumb')
    .click({ modifiers: ['Control'] });
  assert((await page.locator('.card.picked').count()) === 2, 'Ctrl+click takes one away');
  await shot('em-2-media');
  await page.getByRole('button', { name: '🗑 Delete 2 files' }).click();
  assert(
    (await cards.count()) === 1 && (await notice.innerText()).startsWith('Deleted 2 files (2 in use)') && !dialogs.length,
    'Remove selected removes them at once (no confirm), with a note',
  );
  await notice.getByRole('button', { name: '↶ Undo' }).click();
  assert((await cards.count()) === 3 && (await page.locator('.card img').count()) === 3, 'Undo brings them back, pictures and all');
  await cards.nth(2).locator('.thumb').click();
  await page.keyboard.press('Delete');
  assert((await cards.count()) === 2, 'Delete removes the selected file');
  await page.keyboard.press('Control+z');
  // With the focus on a card's Select checkbox, Delete still removes (and Esc unselects).
  const tick = cards.nth(2).getByRole('checkbox');
  await tick.check();
  await tick.focus();
  await page.keyboard.press('Escape');
  assert((await page.locator('.card.picked').count()) === 0, 'Esc on a Select checkbox unselects');
  await tick.check();
  await page.keyboard.press('Delete');
  assert((await cards.count()) === 2, 'Delete on a Select checkbox removes the selected file');
  await page.keyboard.press('Control+z');
  // A file added here scrolls into view and flashes (on a full page it landed below the fold, with no sign).
  await page.evaluate(() => {
    window.__flashed = [];
    new MutationObserver((rs) => rs.forEach((r) => r.target.classList.contains('flash') && window.__flashed.push(r.target.dataset.place))).observe(
      document.body,
      {
        attributes: true,
        attributeFilter: ['class'],
        subtree: true,
      },
    );
  });
  await drop(page.locator('.library'), [['added.png', 'image/png']]);
  const addedPlace = await cards.filter({ hasText: 'added.png' }).getAttribute('data-place');
  const flashed = await page
    .waitForFunction((p) => window.__flashed.includes(p), addedPlace, { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(flashed, 'a file added on the Media page flashes its new card');
  await page.keyboard.press('Control+z');
  await cards.filter({ hasText: 'added.png' }).waitFor({ state: 'detached' });
  // A game or theme file dropped on the page (or on a card) isn't media: the editor opens it.
  const okAsk = async (text) => {
    const ask = page.getByRole('alertdialog').filter({ hasText: text });
    await ask.waitFor();
    await ask.getByRole('button', { name: 'OK' }).click();
  };
  await drop(page.locator('.library'), [['Neon.brainrot-theme', 'application/octet-stream']]);
  await okAsk('can’t be used as a theme');
  await drop(cards.nth(1), [['Trivia Night.html', 'text/html']]);
  await okAsk('no game inside');
  assert(
    (await cards.count()) === 3 && (await names())[1] === 'Show logo.png' && !(await toast.allInnerTexts()).some((t) => t.includes("isn't a supported")),
    'a theme file or an exported .html game dropped on the Media page goes to the editor, which opens it (not refused as media)',
  );

  // ---------- Slide right-click menus ----------
  await roundTabsIn(page).first().click();
  await page.locator('.grid .tile').first().click();
  const canvas = page.locator('.canvas');
  const stageBox = () => canvas.locator('.stage').boundingBox();
  const at = async (x, y) => {
    const r = await stageBox();
    return { x: r.x + (x * r.width) / 1920, y: r.y + (y * r.height) / 1080 };
  };
  const rightClick = async (x, y) => {
    const p = await at(x, y);
    await page.mouse.click(p.x, p.y, { button: 'right' });
  };
  const menu = page.locator('[aria-label="Slide item menu"]');
  const layers = page.locator('.layers-box .row');
  const pos = inspectorIn(page).locator('section:has(h4:text("Position"))');
  // Shrink the main text so the slide has empty spots.
  await page.locator('.canvas .hit').first().click();
  await inspectorIn(page).locator('textarea').fill('Main text');
  for (const [k, v] of [
    ['X', 600],
    ['Y', 400],
    ['W', 600],
    ['H', 200],
  ])
    await pos.getByLabel(k, { exact: true }).fill(String(v));
  await page.keyboard.press('Escape');
  await rightClick(200, 900);
  await menu.waitFor();
  assert(
    (await menu.getByRole('menuitem', { name: /Paste here/ }).isDisabled()) && !(await menu.getByText('Nothing here').count()),
    'an empty spot has a menu (Paste here is off: nothing copied)',
  );
  await shot('em-3-empty-menu');
  await menu.getByRole('menuitem', { name: '＋ Text here' }).click();
  assert((await layers.count()) === 2 && (await inspectorIn(page).locator('textarea').count()) === 1, '＋ Text here adds a text box');
  await inspectorIn(page).locator('textarea').fill('Second');
  await layers.filter({ hasText: 'Second' }).waitFor();
  const x2 = Number(await pos.getByLabel('X', { exact: true }).inputValue());
  const w2 = Number(await pos.getByLabel('W', { exact: true }).inputValue());
  // (Centred on that spot as far as the slide allows: a box that would stick out past the edge is moved onto it.)
  assert(x2 === 0 && x2 + w2 >= 200, 'there, where the menu was opened, kept on the slide');
  await page.keyboard.press('Escape');

  // Items: Copy, then Paste on an empty spot puts it there.
  await rightClick(1300 / 2 + 250, 500);
  await menu.waitFor();
  assert(
    (await menu.getByRole('menuitem', { name: /Copy/ }).count()) === 1 && (await menu.getByRole('menuitem', { name: /Cut/ }).count()) === 1,
    'an item has Cut and Copy',
  );
  await shot('em-4-item-menu');
  await menu.getByRole('menuitem', { name: /Copy/ }).click();
  await rightClick(1700, 150);
  await menu.getByRole('menuitem', { name: /Paste here/ }).click();
  assert((await layers.count()) === 3, 'Paste here pastes the copy');
  const px = Number(await pos.getByLabel('X', { exact: true }).inputValue());
  const pw = Number(await pos.getByLabel('W', { exact: true }).inputValue());
  // (Centred there as far as the slide allows: it hung off the right edge, as a drop no longer does.)
  assert(pw === 600 && px === 1920 - pw, `where the menu was opened, kept wholly on the slide (${px}+${pw})`);
  // Align ▸ Left.
  await rightClick(1700, 150);
  await menu.getByRole('menuitem', { name: /^Align/ }).click();
  await menu.getByRole('menuitem', { name: 'Left', exact: true }).click();
  assert((await pos.getByLabel('X', { exact: true }).inputValue()) === '0', 'Align ▸ Left moves it to the left edge');
  await page.keyboard.press('Control+z');
  assert(Number(await pos.getByLabel('X', { exact: true }).inputValue()) === px, 'one Ctrl+Z undoes it');
  // Cut from the menu: one step, with the notice.
  await rightClick(1700, 150);
  await menu.getByRole('menuitem', { name: /Cut/ }).click();
  assert((await layers.count()) === 2 && (await page.locator('.notice').innerText()).includes('Cut text box'), 'Cut from the menu takes it off, with a note');
  // Select all from an empty spot.
  await rightClick(1800, 1000);
  await menu.getByRole('menuitem', { name: /Select all/ }).click();
  assert((await page.locator('.itembar').innerText()).includes('2 items selected'), 'Select all selects everything');
  await page.keyboard.press('Escape');

  // ---------- Layers: double-click or F2 renames ----------
  const second = layers.filter({ hasText: 'Second' });
  // (Should this ever not be there, say what the layers are.)
  await second.waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error(`no "Second" layer: ${JSON.stringify(await layers.allInnerTexts())}`);
  });
  await second.locator('.name').dblclick();
  const layerName = page.getByRole('textbox', { name: 'Layer name' });
  await layerName.fill('Subtitle');
  await layerName.press('Enter');
  assert((await layers.filter({ hasText: 'Subtitle' }).count()) === 1, 'double-click a layer to rename it');
  await page.keyboard.press('Control+z');
  assert((await second.count()) === 1, 'Ctrl+Z undoes the rename');
  await page.keyboard.press('Control+y');
  await layers.filter({ hasText: 'Subtitle' }).locator('.name').focus();
  await page.keyboard.press('F2');
  await layerName.fill('');
  await layerName.press('Enter');
  assert((await second.count()) === 1, 'F2, then an empty name goes back to the automatic label');
  await second.locator('.name').dblclick();
  await layerName.fill('Not this');
  await layerName.press('Escape');
  assert((await second.count()) === 1 && (await page.getByRole('dialog', { name: 'Edit clue' }).count()) === 1, 'Esc cancels (and leaves the clue open)');
  const lastStep = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  const stepBefore = await lastStep();
  await second.locator('.name').dblclick();
  await layerName.press('Enter');
  assert(
    (await second.count()) === 1 && (await lastStep()) === stepBefore,
    'opening the rename and pressing Enter changes nothing: no step, and it keeps its automatic label',
  );
  // Renamed, then its text box clicked: Backspace types there, and deletes no item.
  await second.locator('.name').dblclick();
  await layerName.fill('Subtitle');
  await inspectorIn(page).locator('textarea').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => document.activeElement?.matches('.insp textarea') && document.activeElement.value === 'Secon');
  await page.keyboard.type('d');
  assert(
    (await layers.count()) === 2 && (await layers.filter({ hasText: 'Subtitle' }).count()) === 1,
    'renamed, then its text box clicked: Backspace types there, and deletes no item',
  );
  // Renamed, then the other item clicked where a button clicked doesn't take the focus (Safari, a Mac): that one has the keys.
  const chromiumClicks = await macClicks(page);
  const other = (await layers.allInnerTexts()).findIndex((t) => !t.includes('Subtitle'));
  await layers.filter({ hasText: 'Subtitle' }).locator('.name').dblclick();
  await layerName.fill('Subtitle');
  await layers.nth(other).locator('.name').click();
  await page.waitForFunction(
    (i) => document.activeElement === document.querySelectorAll('.layers-box .row')[i]?.querySelector('button.name[aria-pressed="true"]'),
    other,
  );
  assert(true, 'renamed, then the other item clicked, with a Mac’s clicks: that one is picked, and its row has the keys (not the one renamed)');
  await chromiumClicks();

  // ---------- A picture copied on a slide pastes onto the board images ----------
  await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  await drop(page.getByRole('dialog', { name: 'Choose image' }), [['sticker.png', 'image/png']]);
  await page
    .locator('.canvas')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await layers.filter({ hasText: 'sticker.png' }).locator('.name').click();
  await page.keyboard.press('Control+c');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: /Board images/ }).click();
  const decor = page.locator('[aria-label="Board images"]');
  await decor.waitFor();
  await page.keyboard.press('Control+v');
  assert(
    (await decor.locator('.layers-box .row, .row[data-layer]').count()) >= 1 && (await decor.getByText('sticker.png').count()) >= 1,
    'Ctrl+V pastes the slide picture onto the board',
  );
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+x');
  assert((await decor.getByText('sticker.png').count()) === 0, 'Ctrl+X cuts it off the board');
  await page.keyboard.press('Control+v');
  assert((await decor.getByText('sticker.png').count()) >= 1, 'and Ctrl+V puts it back');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // ---------- A board image whose file is deleted in 🖼️ Media is marked ⚠ too, with no ✎ Edit image… ----------
  {
    const left = await mediaCount();
    await page.getByRole('button', { name: /^🖼️ Media \(\d+\)$/ }).click();
    await page
      .locator('.card', { hasText: 'sticker.png' })
      .getByRole('button', { name: /^Delete / })
      .click();
    await page.locator('.card', { hasText: 'sticker.png' }).waitFor({ state: 'detached' });
    await roundTabsIn(page).first().click();
    await page.getByRole('button', { name: /Board images/ }).click();
    await decor.waitFor();
    const row = decor.locator('.layers .row');
    const gone = decor.locator('.canvas .gone[data-gone]');
    assert(
      (await row.locator('.gone').count()) === 1 &&
        (await gone.count()) === 1 &&
        (await gone.innerText()).includes('⚠ Deleted file: not saved with the game. Undo in 🕘 History, or 🔁 Use another picture…'),
      'a board image whose file was deleted in 🖼️ Media: a ⚠ on its layer row and a ⚠ frame on the board',
    );
    await row.locator('button.name').click();
    assert(
      (await inspectorIn(decor).getByText('⚠ Its file was deleted: not saved with the game').count()) === 1 &&
        (await decor.getByRole('button', { name: '✎ Edit image…' }).count()) === 0,
      'selected, its panel says its file was deleted, with no ✎ Edit image…',
    );
    await decor.locator('.canvas').focus();
    await page.keyboard.press('Enter');
    await gone.locator('.frame').dblclick({ force: true });
    await sleep(300);
    assert((await page.getByRole('dialog', { name: 'Edit image' }).count()) === 0, 'and neither Enter nor a double-click opens the image editor');
    // ↶ Undo of the delete: the marks go.
    await decor.getByRole('button', { name: 'Done' }).click();
    await decor.waitFor({ state: 'detached' });
    await page.keyboard.press('Control+z');
    await until(async () => (await mediaCount()) > left - 1, 'the delete undone');
    // (The undo goes to 🖼️ Media, where its step was.)
    await roundTabsIn(page).first().click();
    await page.getByRole('button', { name: /Board images/ }).click();
    await decor.waitFor();
    assert((await row.locator('.gone').count()) === 0 && (await gone.count()) === 0, 'Undo of the delete takes the board’s ⚠ marks away');
    await decor.getByRole('button', { name: 'Done' }).click();
    await decor.waitFor({ state: 'detached' });
  }

  // ---------- A picture whose file is deleted in 🖼️ Media is marked ⚠ on its slide (it isn't saved with the game) ----------
  {
    const openClue = async () => {
      await roundTabsIn(page).first().click();
      await page.locator('.grid .tile').first().click();
      await page.getByRole('dialog', { name: 'Edit clue' }).waitFor();
    };
    await openClue();
    await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
    await drop(page.getByRole('dialog', { name: 'Choose image' }), [['gone.png', 'image/png']]);
    await layers.filter({ hasText: 'gone.png' }).waitFor();
    // (And as the slide's background picture.)
    await page.getByRole('button', { name: 'Background ▾' }).click();
    await page.getByRole('button', { name: '🖼️ Add a picture…' }).click();
    await page.locator('button.item[title="gone.png"]').click();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: /^🖼️ Media \(\d+\)$/ }).click();
    await page
      .locator('.card', { hasText: 'gone.png' })
      .getByRole('button', { name: /^Delete / })
      .click();
    await page.locator('.card', { hasText: 'gone.png' }).waitFor({ state: 'detached' });
    await openClue();
    const goneRow = layers.filter({ has: page.locator('.gone') });
    const frame = canvas.locator('.gone[data-gone]');
    const strip = canvas.locator('[data-gone="background"]');
    const note = inspectorIn(page).getByText('⚠ Its file was deleted: not saved with the game (Undo in 🕘 History, or 🔁 Use another picture…)');
    assert(
      (await goneRow.count()) === 1 && (await goneRow.locator('.gone').getAttribute('title')) === 'Its file was deleted (Undo in 🕘 History)',
      'a picture whose file was deleted in 🖼️ Media has a ⚠ on its layer row',
    );
    assert(
      (await frame.count()) === 1 &&
        (await frame.innerText()).includes('⚠ Deleted file: not saved with the game. Undo in 🕘 History, or 🔁 Use another picture…'),
      `and a dashed ⚠ frame over it on the slide, saying what to do (${await frame.allInnerTexts()})`,
    );
    // (A 4×4 picture's box is tiny: the label keeps its own size, readable, inside the slide.)
    const said = await frame.locator('.say').boundingBox();
    const slideBox = await canvas.locator('.stage').boundingBox();
    assert(
      !!said &&
        !!slideBox &&
        said.width > 150 &&
        said.height > 20 &&
        said.x >= slideBox.x &&
        said.x + said.width <= slideBox.x + slideBox.width + 1 &&
        said.y + said.height <= slideBox.y + slideBox.height + 1,
      `its label is readable whatever the picture's size, inside the slide (${JSON.stringify(said)} in ${JSON.stringify(slideBox)})`,
    );
    assert(
      (await strip.innerText()).includes('background picture was deleted: not saved with the game') &&
        (await page
          .getByRole('button', { name: 'Background ▾' })
          .click()
          .then(() => page.locator('.bg-gone').innerText())) === '⚠ Its file was deleted',
      'a background picture’s file deleted: a strip along the slide’s foot says so, and Background ▾ beside its thumbnail',
    );
    await page.keyboard.press('Escape');
    await goneRow.locator('.name').click();
    assert(
      (await note.count()) === 1 && (await page.getByRole('button', { name: '✎ Edit image…' }).count()) === 0,
      'selected, its panel says its file was deleted, with no ✎ Edit image… (there is nothing to edit)',
    );
    // (Shift+F10: the item's menu, with no ✎ Edit image… either.)
    await goneRow.locator('.name').focus();
    await page.keyboard.press('Shift+F10');
    assert((await menu.getByRole('menuitem', { name: /Edit image/ }).count()) === 0, 'nor in its menu');
    await page.keyboard.press('Escape');
    // A picture this small is all handles on the screen: a double-click that lands on one is on the picture all the same
    // (picked in Layers, with nothing pressed on the slide yet).
    // (Its handles overlap one another there, so the click goes through whichever is on top: each is the picture's.)
    await canvas.locator('.handle').first().dblclick({ force: true });
    await page.waitForFunction(() => document.activeElement?.matches('.insp [data-replace]'));
    assert((await page.getByRole('dialog', { name: 'Edit image' }).count()) === 0, 'a double-click on a handle of it goes to 🔁 Use another picture…');
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    // A double-click on it (as Enter) goes to 🔁 Use another picture… instead of ✎ Edit image….
    await frame.locator('.frame').dblclick({ force: true });
    await page.waitForFunction(() => document.activeElement?.matches('.insp [data-replace]'));
    assert((await page.getByRole('dialog', { name: 'Edit image' }).count()) === 0, 'a double-click on it goes to 🔁 Use another picture… (no image editor)');
    await shot('em-deleted-file');
    // The label stays upright and wholly on the slide wherever the picture is: turned, in the bottom-right corner (as a
    // logo is), or partly off the slide's top-left (as a picture bleeding off the edge is).
    const pos = inspectorIn(page).locator('section:has(h4:text("Position"))');
    const set = async (/** @type {Record<string, string>} */ fields) => {
      for (const [name, v] of Object.entries(fields)) {
        await pos.getByLabel(name, { exact: true }).fill(v);
        await pos.getByLabel(name, { exact: true }).press('Tab');
      }
    };
    const onSlide = async () => {
      const b = await frame.locator('.say').boundingBox();
      const ok =
        !!b &&
        !!slideBox &&
        b.height < 80 &&
        b.x >= slideBox.x - 1 &&
        b.x + b.width <= slideBox.x + slideBox.width + 1 &&
        b.y >= slideBox.y - 1 &&
        b.y + b.height <= slideBox.y + slideBox.height + 1;
      return ok ? true : JSON.stringify(b);
    };
    for (const [fields, where] of /** @type {const} */ ([
      [{ 'Rotation°': '30' }, 'turned 30°'],
      [{ X: '1910', Y: '1070' }, 'in the bottom-right corner'],
      [{ X: '-300', Y: '-100' }, 'partly off the top-left'],
    ])) {
      await set(fields);
      await until(async () => (await onSlide()) === true, 3000);
      assert((await onSlide()) === true, `${where}, its label is upright and inside the slide (${await onSlide()} in ${JSON.stringify(slideBox)})`);
    }
    assert((await pos.getByLabel('X', { exact: true }).inputValue()) === '-300', '(moved)');
    // ↶ Undo of those steps (each opens the clue again, where its step was), then of the delete (made in 🖼️ Media): the
    // file is back and the marks go.
    await page.getByRole('button', { name: 'Done' }).click();
    const editClue = page.getByRole('dialog', { name: 'Edit clue' });
    const left = await mediaCount();
    for (let i = 0; (await mediaCount()) === left; i++) {
      assert(i < 8, 'the moves and the delete are undone in a few steps');
      if (await editClue.count()) await editClue.getByRole('button', { name: 'Done' }).click();
      await editClue.waitFor({ state: 'detached' });
      await page.keyboard.press('Control+z');
      await until(async () => (await editClue.count()) > 0 || (await mediaCount()) > left, 'an undo opens the clue or brings the file back');
    }
    if (await editClue.count()) await editClue.getByRole('button', { name: 'Done' }).click();
    await openClue();
    await layers.filter({ hasText: 'gone.png' }).waitFor();
    await layers.filter({ hasText: 'gone.png' }).locator('.name').click();
    assert(
      (await goneRow.count()) === 0 &&
        (await frame.count()) === 0 &&
        (await strip.count()) === 0 &&
        (await note.count()) === 0 &&
        (await page.getByRole('button', { name: '✎ Edit image…' }).count()) === 1,
      'Undo of the delete takes every ⚠ away (and ✎ Edit image… is back)',
    );
    // (The background's and the picture's own steps undone too: the slide is as it was. An undo goes to where its step
    // was: the clue opens again.)
    const clue = page.getByRole('dialog', { name: 'Edit clue' });
    for (let i = 0; i < 2; i++) {
      await clue.getByRole('button', { name: 'Done' }).click();
      await page.keyboard.press('Control+z');
      await clue.waitFor();
    }
    assert((await layers.filter({ hasText: 'gone.png' }).count()) === 0, '(both undone)');
    await clue.getByRole('button', { name: 'Done' }).click();
  }

  // ---------- Board game: a picture dropped on a space is its icon, on the empty board its background ----------
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Board game/ }).click();
  const space3 = page.locator('.canvas').getByRole('button', { name: 'Space 3', exact: true });
  await drop(space3, [['coin.png', 'image/png']]);
  assert(
    (await space3.locator('img').count()) === 1 && (await page.locator('.side img.ic').count()) === 1,
    'a picture dropped on a space is its icon (and selects it)',
  );
  const board = page.locator('.canvas-box .canvas');
  await drop(board.locator('.backdrop'), [['grass.png', 'image/png']]);
  assert((await board.locator('.backdrop img, .backdrop [style*="background-image"]').count()) >= 1, 'on the empty board, it is the background');
  await page.keyboard.press('Control+z');
  assert((await board.locator('.backdrop img, .backdrop [style*="background-image"]').count()) === 0, 'one Ctrl+Z takes it back');

  // ---------- ⌨ Shortcuts ----------
  await page.getByRole('button', { name: /^More:/ }).click();
  await page.getByRole('menuitem', { name: /⌨ Keys/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Editor keyboard shortcuts' });
  await sheet.waitFor();
  for (const area of ['Clue', 'Slide', 'Map (RPG)', 'Board game', 'Lists'])
    assert((await sheet.getByRole('heading', { name: area, exact: true }).count()) === 1, `the sheet has ${area}`);
  await shot('em-5-shortcuts');
  await page.keyboard.press('Escape');
  assert((await sheet.count()) === 0, 'Esc closes it');
  await page
    .locator('body')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await page.keyboard.press('Shift+Slash');
  assert((await sheet.count()) === 1, '? opens it');
  await page.keyboard.press('Shift+Slash');
  assert((await sheet.count()) === 0, 'and ? closes it again');

  // ---------- Files only the undo history holds survive New, ↶ Reopen previous game and 🗑 Delete in Open… ----------
  const media = page.getByRole('button', { name: /^🖼️ Media/ });
  const undoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  const card = (name) => page.locator('.library .card', { hasText: name });
  /** Add a picture on the Media page, then Remove it: only the step can bring it back. */
  async function addAndRemove(name) {
    await media.click();
    await drop(page.locator('.library'), [[name, 'image/png']]);
    await card(name).locator('img').waitFor();
    await card(name)
      .getByRole('button', { name: /^Delete / })
      .click();
    await page.waitForFunction(
      (n) => document.querySelector('.editor > header button[title^="Undo:"]')?.getAttribute('title')?.includes(`Deleted file “${n}”`),
      name,
    );
  }
  const blurAll = () => page.evaluate(() => document.activeElement?.blur?.());
  await addAndRemove('keep.png');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await page.getByRole('button', { name: '↶ Reopen previous game' }).click();
  await page.waitForFunction(() =>
    document.querySelector('.editor > header button[title^="Undo:"]')?.getAttribute('title')?.includes('Deleted file “keep.png”'),
  );
  // (Any cleanup of files runs a little after a game is replaced.)
  await page.waitForTimeout(800);
  await blurAll();
  await page.keyboard.press('Control+z');
  await media.click();
  await card('keep.png').locator('img').waitFor();
  assert((await page.locator('.missing-box').count()) === 0, 'a reopened game’s undo history still has its files (Undo of a removed file shows it)');
  // Delete another kept game from Recent games: this game's own history keeps its files.
  await card('keep.png')
    .getByRole('button', { name: /^Delete / })
    .click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await addAndRemove('other.png');
  await page.getByRole('button', { name: 'Open…' }).click();
  const openDlg = page.getByRole('dialog', { name: 'Open a game' });
  await openDlg.waitFor();
  await openDlg
    .getByRole('button', { name: /^Delete “/ })
    .first()
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForTimeout(800);
  if (await openDlg.count()) await page.keyboard.press('Escape');
  await blurAll();
  await page.keyboard.press('Control+z');
  await media.click();
  await card('other.png').locator('img').waitFor();
  assert(
    (await page.locator('.missing-box').count()) === 0 && !!(await undoTitle()),
    '🗑 Delete in Open… keeps the files this game’s undo history can bring back',
  );

  // ---------- 🔊 Sounds: a sound whose file is missing (a .json export has none) is picked again on its own row ----------
  {
    const first = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const a = await first.newPage();
    a.on('pageerror', (e) => errors.push(`[export] ${e.message}`));
    await a.goto(pathToFileURL(file).href);
    await addClassicRounds(a);
    await a.getByRole('button', { name: '🔊 Sounds' }).click();
    await a.getByRole('button', { name: 'Choose file for Round intro' }).click();
    const [fc] = await Promise.all([a.waitForEvent('filechooser'), a.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
    await fc.setFiles({ name: 'intro-music.wav', mimeType: 'audio/wav', buffer: Buffer.from('intro') });
    await a.getByText('🔊 intro-music.wav').waitFor();
    const [json] = await Promise.all([
      a.waitForEvent('download'),
      a
        .getByRole('button', { name: /^More:/ })
        .click()
        .then(() => a.getByRole('menuitem', { name: /Export JSON/ }).click()),
    ]);
    const fresh = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const b = await fresh.newPage();
    b.on('pageerror', (e) => errors.push(`[fresh] ${e.message}`));
    await b.goto(pathToFileURL(file).href);
    // (Kept apart from the window that downloaded it: closing that window deletes its downloads, maybe before this one
    // has read the file.)
    const jsonPath = resultsPath('editormedia-sounds.json');
    await json.saveAs(jsonPath);
    await first.close();
    await openGameFile(b, jsonPath);
    await b.locator('.problems').getByText('1 sound file missing: see 🔊 Sounds').click();
    const row = b.locator('.sound', { hasText: 'Round intro' });
    await row.getByText('⚠ intro-music.wav is missing: plays the built-in sound').waitFor();
    const [pick] = await Promise.all([b.waitForEvent('filechooser'), row.getByRole('button', { name: '🔗 Find file…' }).click()]);
    await pick.setFiles({ name: 'intro-music.wav', mimeType: 'audio/wav', buffer: Buffer.from('intro') });
    await row.locator('.file', { hasText: '🔊 intro-music.wav' }).waitFor();
    // (The checklist is worked out again a moment later.)
    const nothingMissing = await b
      .waitForFunction(() => ![...document.querySelectorAll('.problems .problem')].some((p) => p.textContent.includes('missing')), null, { timeout: 5000 })
      .then(
        () => true,
        () => false,
      );
    assert(
      (await b.getByRole('button', { name: '🖼️ Media (1)' }).count()) === 1 && nothingMissing,
      '🔗 Find file… on a missing sound’s row puts that file back (same name, no second copy) and the checklist stops saying a file is missing',
    );
    // 🗑 Deleted in 🖼️ Media: its row says so, and how to bring it back (it has no file left to find).
    await b.getByRole('button', { name: '🖼️ Media (1)' }).click();
    await b
      .locator('.card', { hasText: 'intro-music.wav' })
      .getByRole('button', { name: /^Delete / })
      .click();
    await b.getByRole('button', { name: '🔊 Sounds' }).click();
    await row.getByText('⚠ Its file was deleted: plays the built-in sound (Undo in 🕘 History, or Change…)').waitFor();
    assert(
      (await row.getByRole('button', { name: '🔗 Find file…' }).count()) === 0,
      'deleted in 🖼️ Media, a sound’s row says its file was deleted: Undo in 🕘 History, or Change…',
    );
    await fresh.close();
  }

  // ---------- A picture whose file is missing (a .json export has none) is marked ⚠ in Layers and its panel ----------
  {
    const first = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const a = await first.newPage();
    a.on('pageerror', (e) => errors.push(`[export] ${e.message}`));
    await a.goto(pathToFileURL(file).href);
    await addClassicRounds(a);
    await a.locator('.grid .tile').first().click();
    await a.getByRole('button', { name: '🖼️ Picture' }).click();
    const [fc] = await Promise.all([a.waitForEvent('filechooser'), a.getByRole('button', { name: '⬆ Upload image file…' }).click()]);
    await fc.setFiles({ name: 'lost.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
    await a.locator('.layers-box .row', { hasText: 'lost.png' }).waitFor();
    // (A small box: the slide's "Missing image" has to fit in it.)
    const size = inspectorIn(a).locator('section', { hasText: 'Position' });
    await size.getByLabel('W', { exact: true }).fill('120');
    await size.getByLabel('W', { exact: true }).press('Tab');
    await a.getByRole('button', { name: 'Done' }).click();
    const [json] = await Promise.all([
      a.waitForEvent('download'),
      a
        .getByRole('button', { name: /^More:/ })
        .click()
        .then(() => a.getByRole('menuitem', { name: /Export JSON/ }).click()),
    ]);
    const fresh = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const b = await fresh.newPage();
    b.on('pageerror', (e) => errors.push(`[fresh] ${e.message}`));
    await b.goto(pathToFileURL(file).href);
    const jsonPath = resultsPath('editormedia-picture.json');
    await json.saveAs(jsonPath);
    await first.close();
    await openGameFile(b, jsonPath);
    const openClue = async () => {
      await roundTabsIn(b).first().click();
      await b.locator('.grid .tile').first().click();
      await b.getByRole('dialog', { name: 'Edit clue' }).waitFor();
    };
    await openClue();
    const row = b.locator('.layers-box .row', { hasText: 'lost.png' });
    await row.waitFor();
    const mark = row.locator('.gone');
    assert(
      (await mark.count()) === 1 && (await mark.getAttribute('title')) === 'Its file is missing (🔗 Find missing files… in 🖼️ Media)',
      'a picture whose file is missing (opened from a .json) has a ⚠ on its layer row, saying where to find it again',
    );
    const placeholder = b.locator('.canvas .missing').first();
    const fits = await placeholder.evaluate((box) => {
      const r = box.getBoundingClientRect();
      const t = box.querySelector('span').getBoundingClientRect();
      return { text: box.innerText, inside: t.left >= r.left - 1 && t.right <= r.right + 1 && t.top >= r.top - 1 && t.bottom <= r.bottom + 1, box: r.width };
    });
    assert(fits.text === 'Missing image' && fits.inside, `on the slide, its "Missing image" fits inside its small box (${JSON.stringify(fits)})`);
    await row.locator('.name').click();
    const note = inspectorIn(b).locator('p.missing');
    assert(
      (await note.innerText()) === '⚠ Its file is missing: 🔗 Find missing files… in 🖼️ Media, or 🔁 Use another picture…',
      `selected, its panel says its file is missing and where to find it (${await note.innerText()})`,
    );
    // 🖼️ Media in it goes there, to its file; 🔗 Find missing files… puts it back and both marks go.
    await note.getByRole('button', { name: '🖼️ Media' }).click();
    const [pick] = await Promise.all([b.waitForEvent('filechooser'), b.getByRole('button', { name: '🔗 Find missing files…' }).click()]);
    await pick.setFiles({ name: 'lost.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
    await b.getByText(/Reconnected 1 file/).waitFor();
    await openClue();
    await row.waitFor();
    assert(
      (await row.locator('.gone').count()) === 0 && (await b.locator('.canvas .missing').count()) === 0,
      'once 🔗 Find missing files… has put it back, its layer row has no ⚠ and the slide shows the picture',
    );
    await row.locator('.name').click();
    assert((await inspectorIn(b).locator('p.missing').count()) === 0, 'and its panel has no note');
    await fresh.close();
  }

  // ---------- A damaged picture already in a game (kept from before pictures were checked) says so on its slide ----------
  {
    const el = { id: 'e1', x: 100, y: 100, w: 800, h: 400, rotation: 0, opacity: 1, zIndex: 1, kind: 'image', media: 'bad', fit: 'contain' };
    const game = {
      id: 'g_damaged',
      version: 2,
      title: 'Damaged picture',
      settings: { allowNegativeScores: true, deductOnWrong: false, defaultTimerSeconds: 30, finalTimerSeconds: 30, currencySymbol: '$', maxPlayers: 8 },
      players: [],
      rounds: [],
      media: [{ id: 'bad', name: 'pic.png', mime: 'image/png', size: damaged.length, kind: 'image' }],
      audio: {},
      wheels: [],
      dice: [],
      theme: {},
      cards: [{ id: 'sc_bad', name: 'Bad', background: {}, elements: [el] }],
    };
    const packPath = resultsPath('editormedia-damaged.brainrot');
    writeFileSync(packPath, await packGame(game, { bad: damaged }));
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const c = await ctx.newPage();
    c.on('pageerror', (e) => errors.push(`[damaged] ${e.message}`));
    await c.goto(pathToFileURL(file).href);
    await openGameFile(c, packPath);
    await c.locator('nav > button', { hasText: '🤫 Cards' }).click();
    await c.locator('.canvas').getByText("Couldn't show this picture (a damaged file?)").waitFor();
    assert(
      (await c.locator('.canvas').getByText('pic.png').count()) === 0,
      'a damaged picture already in the game says so on its slide (not its file name), not just an empty box',
    );
    await ctx.close();
  }

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('\nEditor media E2E passed.');
} catch (e) {
  await failureShots('editormedia', browser);
  await shot('em-fail');
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
