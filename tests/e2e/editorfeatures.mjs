// Editor features: the sample game and round templates, Import clues (and a column pasted on a category), Find
// (Ctrl+F), Copy / Paste round, Most players, my theme (and its contrast warning), the Wheels, dice & deals tab's whole
// name, its ready-made menus' whole names (described in their tooltips) and what its number boxes keep, the Media and
// shortcuts filters, the board-game spaces that move players back, skip a turn or roll again (played, with undo), and a
// whole question copied between a tile, the Final and the tiebreaker, and into another game (📋 Question ▾, and
// “Use as the Final’s question” in a tile’s menu).
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  goOnCheck,
  openRules,
  openThemeShare,
  leaveAnswer,
  lineOf,
  returningHost,
  failureShots,
  assert,
  launchChromium,
  hostPanelIn,
  inspectorIn,
  mainButton,
  mainLabel,
  openGameFileAnyway,
  packGame,
  png,
  roundTabsIn,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
// (A host who used it before: the keys window opens on what moved.)
await returningHost(context);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const tabs = () => roundTabsIn(page).allInnerTexts();
const toast = () => toastsIn(page).last().innerText();

try {
  // ---------- A first run: nothing moved for a new user ----------
  {
    // No ❔ Help dot, in the editor or the game, and the keys window keeps “What moved lately” folded.
    const fresh = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const fp = await fresh.newPage();
    fp.on('pageerror', (e) => errors.push(e.message));
    await fp.goto(pathToFileURL(file).href);
    await fp.getByRole('button', { name: 'Open…' }).waitFor();
    await fp.waitForTimeout(300);
    const seen = await fp.evaluate(() => [localStorage.getItem('jb.whatMovedSeen.editor'), localStorage.getItem('jb.whatMovedSeen.game')]);
    assert(
      (await fp.locator('[data-moved-dot]').count()) === 0 && seen.every((v) => v),
      `a first run has no ❔ Help dot, in the editor or the game (${seen.join(', ')})`,
    );
    await fp.keyboard.press('?');
    const moved = fp.getByRole('dialog', { name: 'Editor keyboard shortcuts' }).locator('[data-what-moved]');
    await moved.waitFor();
    assert((await moved.getAttribute('open')) === null, 'and its keys window keeps “What moved lately” folded, there to open');
    await fp.keyboard.press('Escape');
    // The sample opens on its slides round with the whole slide in the window, at 1280×720 and 1366×768: how the round
    // plays is said in the header's line, and the slide's Text box sits under the slide tabs that pick it.
    await fp.getByRole('button', { name: /Try a sample game/ }).click();
    await fp.locator('.canvas').waitFor();
    for (const [w, h] of [
      [1280, 720],
      [1366, 768],
    ]) {
      await fp.setViewportSize({ width: w, height: h });
      await fp.waitForTimeout(300);
      const box = await fp.locator('main .canvas').evaluate((c) => {
        const r = c.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), scrolled: c.closest('main').scrollTop };
      });
      assert(box.scrolled === 0 && box.bottom <= h && box.width >= 500, `${w}×${h}: the sample's first slide shows whole (${JSON.stringify(box)})`);
    }
    assert(
      (await fp.locator('.page-header .sub').innerText()).includes('Viewers see these slides one after another'),
      'a slides round says how it plays in its header line',
    );
    const order = await fp.evaluate(() => {
      const tabs = document.querySelector('main [role="tablist"]');
      const q = document.querySelector('main [data-field="q"]');
      return !!tabs && !!q && !!(tabs.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert(order, 'and its Text (slide 1 of 2) box comes after the slide tabs');
    // ＋ Add round under the sample's five rounds at 1280×720 and 1366×768: 📥 Import rounds… and 📋 Paste round in sight.
    for (const [w, h] of [
      [1280, 720],
      [1366, 768],
    ]) {
      await fp.setViewportSize({ width: w, height: h });
      await fp.getByRole('button', { name: '＋ Add round' }).click();
      const menu = fp.getByRole('menu');
      await menu.waitFor();
      const seen = await menu.evaluate((m) => {
        const box = m.getBoundingClientRect();
        const inSight = (re) => {
          const b = [...m.querySelectorAll('[role="menuitem"]')].find((x) => re.test(x.textContent))?.getBoundingClientRect();
          return !!b && b.top >= box.top && b.bottom <= box.bottom && b.bottom <= innerHeight;
        };
        return { imp: inSight(/Import rounds/), paste: inSight(/Paste round/), scroll: m.scrollHeight, client: m.clientHeight };
      });
      assert(seen.imp && seen.paste, `${w}×${h}: ＋ Add round shows Import rounds… and Paste round without scrolling (${JSON.stringify(seen)})`);
      await fp.keyboard.press('Escape');
    }
    await fresh.close();
  }

  await page.goto(pathToFileURL(file).href);
  await page.getByRole('button', { name: 'Open…' }).waitFor();

  // ---------- The sample game ----------
  await page.getByRole('button', { name: /Try a sample game/ }).click();
  await page.waitForTimeout(100);
  assert(
    await page.evaluate(
      () =>
        document.activeElement?.closest('nav')?.querySelector('[data-place^="round:"]') === document.activeElement &&
        !document.activeElement.hasAttribute('data-round-name'),
    ),
    'Try a sample game puts the focus on its first round’s tab (its name isn’t selected to type over)',
  );
  // Its toast stays in the editor: it would cover ▶ Play's Start game.
  assert((await toastsIn(page).count()) === 1, 'the sample game says what it added');
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: /Start game/ }).waitFor();
  assert((await toastsIn(page).count()) === 0, 'and its toast doesn’t follow into ▶ Play');
  await page.getByRole('button', { name: '◀ Back to editor' }).click();
  let t = await tabs();
  assert(
    t.length === 5 && t[0].includes('Introduction') && t[1].includes('Jeopardy!') && t[4].includes('Final'),
    `the sample game has an introduction, a board, an adventure, a board game and a Final (${t.join(' | ')})`,
  );
  // (Nothing to fix. One note: its 🤝 partner clue's card is copied to the player, as there are no phone buzzers.)
  await page.locator('.problems:not(.warn) .problem.info', { hasText: 'Partner clues: without phone buzzers' }).waitFor({ timeout: 3000 });
  assert((await page.locator('.problems .problem').count()) === 1, 'and nothing to fix on the checklist (one note, for its partner clue)');
  await page.keyboard.press('Control+z');
  assert((await roundTabsIn(page).count()) === 0, 'Ctrl+Z takes the whole sample back');
  await page.keyboard.press('Control+y');
  assert((await roundTabsIn(page).count()) === 5, 'and Ctrl+Y brings it back');
  // Its board game's special spaces show their names on the board, and their card knows their kind.
  await roundTabsIn(page, { hasText: 'Board game' }).click();
  const named = await page.locator('.canvas .label:not([data-name-hidden])').allInnerTexts();
  assert(
    ['Bonus', 'Go back', 'Nap time', 'Roll again'].every((n) => named.includes(n)) && !named.some((n) => /^Space \d/.test(n)),
    `the sample board game shows its special spaces’ names, not the plain ones’ (${named.join(', ')})`,
  );
  await page.locator('.canvas').getByRole('button', { name: 'Bonus', exact: true }).click();
  const kind = await page.locator('.side [data-space-kind] option:checked').innerText();
  assert(kind === '⭐ Star (bonus points)', `its Bonus space’s Make it a… box says ⭐ Star, from its +100 button (${kind})`);
  // In its Final, "…in this round" is the Final's own slides, not every board question. It starts on "Questions +
  // answers in this round" (its answer): with one question slide, "Questions in this round" is none.
  await roundTabsIn(page, { hasText: 'Final' }).click();
  await page.locator('.canvas .hit').first().click();
  const applyStyle = inspectorIn(page).getByRole('button', { name: 'Apply', exact: true });
  const scope = page.getByRole('combobox', { name: 'Which slides get this style' });
  assert(
    (await scope.inputValue()) === 'round-qa',
    `in the Final, Use this style elsewhere starts on "Questions + answers in this round" (${await scope.inputValue()})`,
  );
  await applyStyle.click();
  assert((await page.locator('.notice').innerText()).includes('Style applied to 1 slide'), 'which restyles its answer');
  await scope.selectOption('round-q');
  await applyStyle.click();
  assert(
    (await page.locator('.notice').innerText()).includes('There are no other slides in that group yet'),
    '"Questions in this round" restyles none of the board’s questions (it has one question slide)',
  );
  await roundTabsIn(page, { hasText: 'Jeopardy!' }).first().click();
  // Its board's 🤝 Partner clues box counts the partner clue on it, and its 🔀 Randomize works.
  {
    const ptBox = page.locator('[data-partner-count]');
    const n = await ptBox.getByRole('spinbutton', { name: 'How many partner clues' }).inputValue();
    assert(
      n === '1' && (await ptBox.getByRole('button', { name: 'Randomize partner clues' }).isEnabled()),
      `the sample board's Partner clues box says 1, as on the board (${n})`,
    );
  }

  // ---------- Import clues ----------
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  const importDlg = page.getByRole('dialog', { name: 'Import clues' });
  // The paste box has the keys as it opens: Ctrl+V pastes the cells copied.
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Clues to import');
  assert(true, '📥 Import clues opens with the keys in its paste box');
  // A sheet whose answer column isn't named so: it says none has an answer, before Import.
  await page.getByLabel('Clues to import').fill('Category\tValue\tClue\tReply\nScience\t200\tH2O is this\tWater');
  assert((await importDlg.getByRole('status').innerText()).includes('none has an answer'), 'clues found without an answer say so');
  // An Excel file dropped on it says in its status line how to bring the clues in (not a toast about pictures).
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['PK'], 'clues.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    document.querySelector('.modal.import').dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  await importDlg.getByRole('status').getByText('“clues.xlsx” can’t be read here: copy its cells and paste them, or save the sheet as CSV.').waitFor();
  assert(
    (await toastsIn(page, { hasText: 'Drop pictures' }).count()) === 0,
    'an Excel file dropped on it says how to bring its clues in, in its own status line',
  );
  // A CSV file dropped on it is read in, as Choose file… does.
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(['category,value,question,answer\nScience,200,H2O is this,Water\nScience,600,CO2 is this,Carbon dioxide'], 'clues.csv', { type: 'text/csv' }),
    );
    document.querySelector('.modal.import').dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  await importDlg.getByText('clues.csv').waitFor();
  assert(
    (await importDlg.innerText()).includes('2 clues found') && (await toastsIn(page, { hasText: 'Drop pictures' }).count()) === 0,
    'a sheet dropped on it is read in, and shows how many clues it has',
  );
  const previewTile = await importDlg.locator('.tile.new').first().innerText();
  assert(/^\$[\d,]+ · H2O is this$/.test(previewTile), `the preview shows each imported tile's value with its question (${previewTile})`);
  await page.getByLabel('Replace the board').check();
  await page.getByRole('button', { name: 'Import 2 clues' }).click();
  const cats = await page.locator('.cat textarea').evaluateAll((els) => els.map((e) => e.value));
  assert(cats.length === 1 && cats[0] === 'Science', `replacing makes the board the imported categories (${cats})`);
  assert(
    (await page.locator('.values input[aria-label^="Row"]').evaluateAll((els) => els.map((e) => e.value))).join() === '200,600',
    'with the imported values as its rows',
  );
  await page.keyboard.press('Control+z');
  assert((await page.locator('.cat textarea').count()) === 4, 'one Ctrl+Z puts the board back');

  // A column pasted on a category's name fills it. (Another category's name typed in first: see Ctrl+Z below.)
  await page.locator('[data-cat-name="0"]').click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Movies');
  await page.keyboard.press('Tab');
  const oldName = await page.locator('[data-cat-name="1"]').inputValue();
  await page.locator('[data-cat-name="1"]').focus();
  await page.evaluate(() => {
    const el = document.querySelector('[data-cat-name="1"]');
    const data = new DataTransfer();
    data.setData('text/plain', 'Snacks\nCrunchy potato slices\tChips\nCheesy triangles\tNachos\n');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  assert((await page.locator('[data-cat-name="1"]').inputValue()) === 'Snacks', 'a column pasted on a category’s name names it');
  assert((await page.locator('[data-tile="1,1"]').innerText()).includes('Cheesy triangles'), 'and fills its tiles top down');
  const pasteStep = await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(pasteStep === 'Undo: Pasted 2 clues into “Snacks” (Ctrl+Z)', `its step is named for what it did (${pasteStep})`);
  assert((await toastsIn(page, { hasText: 'Pasted 2 clues' }).count()) === 0, 'the note at the bottom says it, with no toast on top of it');
  // Ctrl+Z in the renamed box takes the paste back (it was the browser's own undo of the name typed before).
  await page.keyboard.press('Control+z');
  await page.waitForFunction((n) => document.querySelector('[data-cat-name="1"]')?.value === n, oldName, { timeout: 3000 }).catch(() => {});
  const undone = await page.locator('.cat textarea').evaluateAll((els) => els.slice(0, 2).map((e) => e.value));
  assert(
    undone.join('|') === `Movies|${oldName}` && !(await page.locator('[data-tile="1,1"]').innerText()).includes('Cheesy'),
    `one Ctrl+Z right after takes the paste back, and only it (${undone.join(' | ')})`,
  );
  await page.keyboard.press('Control+y');
  await page.waitForFunction(() => document.querySelector('[data-cat-name="1"]')?.value === 'Snacks', null, { timeout: 3000 });
  // A whole sheet (several categories) pasted on a name opens 📥 Import clues with it, instead of one mixed column.
  const wholeSheet = 'Memes\t200\tThis dog started it all\tDoge\nMovies\t200\tBig ship\tTitanic';
  await page.locator('[data-cat-name="2"]').focus();
  await page.evaluate((text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    document.querySelector('[data-cat-name="2"]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, wholeSheet);
  await importDlg.waitFor();
  assert(
    (await importDlg.getByLabel('Clues to import').inputValue()) === wholeSheet &&
      (await importDlg.getByLabel('Fill empty tiles').isChecked()) &&
      !(await page.locator('[data-tile="2,0"]').innerText()).includes('Big ship'),
    'a sheet of two categories pasted on a name opens 📥 Import clues with it (Fill empty tiles), and changes nothing yet',
  );
  await importDlg.getByRole('button', { name: 'Clear' }).click();
  await importDlg.getByRole('button', { name: 'Cancel' }).click();

  // ---------- Find ----------
  await roundTabsIn(page).nth(2).click();
  await page.keyboard.press('Control+f');
  const find = page.getByRole('combobox', { name: 'Find' });
  await find.fill('cheesy');
  const opts = await page.getByRole('listbox', { name: 'Found' }).getByRole('option').allInnerTexts();
  assert(opts.length === 1, `Ctrl+F finds a clue by its words (${opts.join(' | ')})`);
  // Tab past the box goes round to ✕ (the results are reached with ↑/↓), and Esc gives the keys back to the tab.
  await find.press('Tab');
  assert(
    await page.evaluate(() => document.activeElement?.matches('[role="dialog"] .modal-x')),
    'Tab past Find’s box (with a result) goes round to its ✕, not out of the window',
  );
  await page.keyboard.press('Escape');
  assert(
    await roundTabsIn(page)
      .nth(2)
      .evaluate((t) => t === document.activeElement),
    'Esc on Find gives the focus back to the round tab it was opened from',
  );
  await page.keyboard.press('Control+f');
  await find.press('Enter');
  await page
    .locator('.clue-editor, [aria-label*="Clue"]')
    .first()
    .waitFor({ timeout: 3000 })
    .catch(() => {});
  assert((await page.locator('nav > button.round-tab.active').innerText()).includes('Jeopardy!'), 'Enter goes to its round');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+f');
  await find.fill('nap time');
  await find.press('Enter');
  assert((await page.locator('nav > button.round-tab.active').innerText()).includes('Board game'), 'and finds board-game spaces');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Space name', null, { timeout: 3000 });
  assert(true, 'Go there to a space puts the focus on its name');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+f');
  await find.fill('nachos');
  assert((await page.getByRole('option').first().getAttribute('tabindex')) === '-1', 'Find’s results are not Tab stops');
  assert(
    (await find.getAttribute('aria-activedescendant')) === (await page.getByRole('option').first().getAttribute('id')),
    'the box points at the picked result',
  );
  await find.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('data-field') === 'a', null, { timeout: 3000 });
  assert(true, 'an Answer found by Find has the focus in the Answer field');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+f');
  await find.fill('snacks');
  await page
    .getByRole('option', { name: /Category/ })
    .first()
    .click();
  await page.waitForFunction(() => document.activeElement?.closest('[data-place^="category:"]'), null, { timeout: 3000 });
  assert(true, 'and a category its name');
  // A character's line: its screen opens, with the character picked (its Layers row has the focus).
  await page.keyboard.press('Control+f');
  await find.fill('cave is yours');
  await find.press('Enter');
  await page.waitForFunction(() => document.activeElement?.closest('[data-place^="el:"]')?.textContent?.includes('Riddle cat'), null, { timeout: 3000 });
  assert(true, 'a character’s line found by Find opens its screen with the character picked');
  await page.getByRole('button', { name: /Back to the map/ }).click();
  // A list drawn under a pointer resting there keeps the top result picked (moving the pointer picks one).
  const found = page.getByRole('listbox', { name: 'Found' }).getByRole('option');
  await page.keyboard.press('Control+f');
  await find.fill('space');
  const fourth = await found.nth(3).boundingBox();
  await page.keyboard.press('Escape');
  await page.mouse.move(fourth.x + 40, fourth.y + fourth.height / 2);
  await page.keyboard.press('Control+f');
  await found.nth(3).waitFor();
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  assert(
    (await found.and(page.locator('[aria-selected="true"]')).getAttribute('id')) === 'find-hit-0',
    'Find opened again over a resting pointer keeps its top result picked',
  );
  await page.mouse.move(fourth.x + 60, fourth.y + fourth.height / 2);
  await page.locator('#find-hit-3[aria-selected="true"]').waitFor();
  assert(true, 'and moving the pointer over a result picks it');
  await page.keyboard.press('Escape');
  // A world no round plays (its round deleted, no RPG round left): Find says how to add one to see it, and the focus
  // goes back to what had it before Find, as on Esc. Not when it's been put somewhere while Find waited for the screen.
  const adventure = roundTabsIn(page, { hasText: 'Adventure' });
  await adventure.click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Delete round/ }).click();
  await adventure.waitFor({ state: 'detached' });
  const firstTab = roundTabsIn(page).first();
  await firstTab.focus();
  await page.keyboard.press('Control+f');
  await find.fill('cave');
  const worldHit = page.getByRole('option', { name: /Sample world/ }).first();
  await worldHit.click();
  await toastsIn(page, { hasText: "isn't played by any round" }).waitFor();
  assert(
    (await toast()).includes('add an RPG round (＋ Add round › 🗺️ RPG) and pick it there'),
    `with no RPG round left, Find’s toast for a world no round plays says to add one (${await toast()})`,
  );
  // (Once Find has given up waiting for the screen, after 30 frames.)
  assert(
    await firstTab.evaluate(async (t) => {
      for (let i = 0; i < 40; i++) await new Promise((ok) => requestAnimationFrame(ok));
      return t === document.activeElement;
    }),
    'and the focus goes back to the round tab Find was opened from',
  );
  await page.keyboard.press('Control+f');
  await find.fill('cave');
  // (In the page, frame by frame: the Board game's tab takes the focus a frame after the click, then Find gives up
  // waiting for the screen after 30.)
  const kept = await worldHit.evaluate(async (hit) => {
    const frame = () => new Promise((ok) => requestAnimationFrame(ok));
    hit.click();
    await frame();
    const tab = [...document.querySelectorAll('nav > button.round-tab')].find((t) => t.textContent.includes('Board game'));
    tab.focus();
    for (let i = 0; i < 40; i++) await frame();
    return document.activeElement === tab;
  });
  assert(kept, 'but focus put somewhere meanwhile stays there');
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await adventure.waitFor();

  // ---------- Templates, Copy / Paste round ----------
  await page.getByRole('button', { name: '＋ Add round' }).click();
  {
    // The menu's order: the five kinds, then 📥 Import rounds… and 📋 Paste round, then the templates, one line each.
    const items = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.trim());
    const at = (re) => items.findIndex((x) => re.test(x));
    assert(
      at(/Import rounds…/) === 5 && at(/^📋 Paste round$/) === 6 && at(/20-space loop/) > 6 && items.every((x) => !x.includes('\n')),
      `＋ Add round: Import rounds… and Paste round right under the five kinds, every entry one line (${items.join(' | ')})`,
    );
  }
  await page.keyboard.press('End');
  assert((await page.evaluate(() => document.activeElement?.textContent)).includes('The sample game'), 'End in a menu goes to its last item');
  await page.keyboard.press('Home');
  assert(
    (await page.evaluate(() => document.activeElement?.getAttribute('role'))) === 'menuitem' &&
      (await page.evaluate(() => document.activeElement?.parentElement?.querySelector('button:not(:disabled)') === document.activeElement)),
    'Home to its first',
  );
  await page.getByRole('menuitem', { name: /20-space loop/ }).click();
  await page.waitForTimeout(100);
  assert(await page.evaluate(() => document.activeElement?.hasAttribute('data-round-name')), 'a template round has the focus on its name');
  assert((await page.locator('.canvas [data-space]').count()) === 20, 'the 20-space loop template has 20 spaces');
  assert(await page.locator('[data-self-run]').isChecked(), 'and its Spaces act by themselves is on (HOST-UX-SPEC 3.3)');
  t = await tabs();
  assert(t.at(-1).includes('Final'), 'a template round goes before the Final');
  await roundTabsIn(page, { hasText: 'Jeopardy!' }).first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: '📋 Copy round' }).click();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Paste round “Jeopardy!”/ }).click();
  t = await tabs();
  assert(
    t.some((x) => x.includes('Jeopardy! (copy)')),
    `Paste round adds a copy (${t.join(' | ')})`,
  );
  assert((await page.locator('[data-cat-name="1"]').inputValue()) === 'Snacks', 'with its clues');
  const undoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert((await undoTitle()) === 'Undo: Pasted round “Jeopardy! (copy)” (Ctrl+Z)', `its step is named after the round it added (${await undoTitle()})`);
  // From a round's menu, after it: the copy's name has the focus too.
  await roundTabsIn(page, { hasText: 'Jeopardy!' }).first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Paste round “Jeopardy!” after it/ }).click();
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-round-name') && document.activeElement.value === 'Jeopardy! (copy 2)', null, {
    timeout: 3000,
  });
  assert(
    (await undoTitle()) === 'Undo: Pasted round “Jeopardy! (copy 2)” (Ctrl+Z)',
    'Paste round after it (a tab’s menu) puts the focus on the copy’s name, and its step names it',
  );
  // The sample game added to a game that has rounds: its rounds of the same names are told apart ("Board game (2)" is
  // the template's), and taken back after.
  const rounds = (await tabs()).length;
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /The sample game/ }).click();
  await page.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n + 4, rounds);
  const added = (await tabs()).slice(rounds).map((x) => x.replace(/^\S+\s/, '').trim());
  assert(
    added.join('|') === 'Jeopardy! (2)|Adventure (2)|Board game (3)|Final Jeopardy! (2)',
    `the sample game added to a game with rounds names its rounds apart (${added.join(', ')})`,
  );
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n, rounds);
  // (And the second paste: the sample's board game is played below, 3 rounds in.)
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n - 1, rounds);

  // ---------- Board-game space buttons in the editor ----------
  await roundTabsIn(page, { hasText: 'Board game' }).first().click();
  await page.locator('.canvas').getByRole('button', { name: 'Space 2', exact: true }).click();
  await page.getByRole('button', { name: '＋ Add button' }).last().click();
  assert((await page.getByRole('menuitem', { name: '⏭ Skip next turn' }).count()) === 1, 'a space offers ⏭ Skip next turn');
  assert((await page.getByRole('menuitem', { name: '↔ Move ±N spaces' }).count()) === 1, '↔ Move ±N spaces');
  assert((await page.getByRole('menuitem', { name: '🔁 Roll again' }).count()) === 1, 'and 🔁 Roll again');
  // ↔ Move ±N: a negative number turns it round, and the box shows what's kept.
  await page.getByRole('menuitem', { name: '↔ Move ±N spaces' }).click();
  const spaces = page.getByLabel('Spaces').last();
  await spaces.fill('-4');
  await spaces.press('Tab');
  const way = await page.getByLabel('Which way').last().inputValue();
  assert(way === 'on' && (await spaces.inputValue()) === '4', `↔ Move: typing -4 on Back 3 turns it round, Forward 4 (${way} ${await spaces.inputValue()})`);
  await page.getByRole('button', { name: '＋ Add button' }).last().click();
  await page.getByRole('menuitem', { name: '⏭ Skip next turn' }).click();
  assert((await page.getByText('turn(s)').count()) === 0 && (await page.getByText(/^turn$/).count()) >= 1, '“Miss 1 turn”, not “turn(s)”');

  // ---------- Theme: my theme ----------
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page.getByRole('button', { name: 'Brainrot Neon', exact: true }).click();
  await page.getByRole('button', { name: '💾 Save as new theme…' }).click();
  const naming = page.getByRole('dialog', { name: '💾 Save as new theme' });
  await naming.getByLabel('Theme name').fill('Neon nights');
  await naming.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: /^Classic/ }).click();
  const mine = page.locator('.mine .card', { hasText: 'Neon nights' }).locator('.use');
  await mine.click();
  assert(await mine.evaluate((b) => b.getAttribute('aria-pressed') === 'true'), 'using my saved theme puts it back (it is the theme chosen)');
  assert(
    await page.getByRole('button', { name: 'Brainrot Neon', exact: true }).evaluate((b) => !b.classList.contains('on')),
    'not the preset it was saved from',
  );
  await mine.click();
  await page.getByText('This game already looks like “Neon nights”').waitFor({ timeout: 3000 });
  assert(true, 'using it again says nothing changed');
  // Values the colour of the tiles can't be read: a warning says so (and goes once they're apart again).
  const values = page.getByLabel('Values', { exact: true });
  const ownValue = await values.inputValue();
  await values.fill(await page.getByLabel('Tiles & slide background').inputValue());
  assert((await page.getByText(/The values are hard to read on the tiles/).count()) >= 1, 'values the colour of the tiles warn that they are hard to read');
  await values.fill(ownValue);
  assert((await page.getByText(/The values are hard to read on the tiles/).count()) === 0, '…and the warning goes once they’re apart');
  assert((await page.getByLabel('Tile glow color').count()) === 1, 'the tile glow colour box has a name');

  // ---------- Wheels, dice & deals: its tab's whole name, the ready-made menus, what the number boxes keep ----------
  const toolsTab = page.getByRole('button', { name: '🎡 Wheels, dice & deals' });
  assert(
    await toolsTab.evaluate((b) => b.scrollWidth <= b.clientWidth && !!b.title),
    'the 🎡 Wheels, dice & deals tab shows its whole name (on two lines where it must), with a tooltip',
  );
  await toolsTab.click();
  {
    // (Its empty page's words: no "…." where a sentence ends on a button's name.)
    const empty = await page.locator('main p.muted', { hasText: 'Ready-made deal' }).innerText();
    assert(!empty.includes('….'), `the empty page doesn’t end a sentence in “….” (${empty})`);
  }
  for (const menu of ['📋 Ready-made wheel…', '📋 Ready-made deal…']) {
    await page.getByRole('button', { name: menu }).click();
    const items = page.locator('.cm [role="menuitem"]');
    await items.first().waitFor();
    const cut = await items.evaluateAll((els) =>
      els.filter((b) => b.querySelector('.label').scrollWidth > b.querySelector('.label').clientWidth || !b.title).map((b) => b.textContent.trim()),
    );
    assert(cut.length === 0, `${menu}: each one's whole name shows, what it is in its tooltip${cut.length ? ` (not: ${cut.join(', ')})` : ''}`);
    await page.keyboard.press('Escape');
    await page.locator('.cm').waitFor({ state: 'detached' });
  }
  await page.getByRole('button', { name: '＋ Add wheel' }).click();
  const spin = page.getByLabel('Spin (s)');
  for (const [typed, kept] of [
    ['999', '30'],
    ['0.2', '1'],
    ['7', '7'],
  ]) {
    await spin.fill(typed);
    await spin.press('Tab');
    assert((await spin.inputValue()) === kept, `a spin of ${typed} s is kept as ${kept} s, and the box says so`);
  }
  {
    // A slice's ⋯, 🗑 and its % sit on the middle of its label box, as on the other pages' rows.
    const mids = await page
      .locator('.seg')
      .first()
      .evaluate((row) => {
        const mid = (e) => {
          const r = e.getBoundingClientRect();
          return Math.round(r.top + r.height / 2);
        };
        const text = (e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return mid(range);
        };
        return {
          label: mid(row.querySelector('input.label')),
          more: mid(row.querySelector('.row-tools button')),
          del: mid(row.querySelector('.row-tools .del')),
          pct: text(row.querySelector('.pct')),
        };
      });
    assert(
      Math.max(...Object.values(mids)) - Math.min(...Object.values(mids)) <= 1,
      `a slice’s ⋯, 🗑 and % line up with its label box (${JSON.stringify(mids)})`,
    );
  }
  await page.locator('.seg input.label').first().fill('');
  assert((await page.getByText('No label on slice 1: it lands as “Slice 1”.').count()) === 1, 'a slice left without a label is pointed out');
  await page.keyboard.press('Control+z');
  {
    // A long wheel: with its last slice in view, the preview and 🎡 Test spin are still in view beside it.
    const addSlice = page.getByRole('button', { name: '＋ Add slice' });
    for (let i = 0; i < 30; i++) await addSlice.click();
    await page.locator('.seg').last().scrollIntoViewIfNeeded();
    const inView = (el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    };
    assert(!(await page.locator('.seg').first().evaluate(inView)), 'the list is longer than the window (its first slice is scrolled out of view)');
    assert(
      (await page.locator('.we .preview').evaluate(inView)) && (await page.getByRole('button', { name: '🎡 Test spin' }).evaluate(inView)),
      'with a long wheel scrolled to its last slice, the preview and 🎡 Test spin stay in view',
    );
  }
  await page.getByRole('button', { name: '＋ Add dice' }).click();
  const count = page.getByLabel('How many', { exact: true });
  await count.fill('500');
  await count.press('Tab');
  assert((await count.inputValue()) === '20', 'a dice count of 500 is kept as 20');
  const sides = page.getByLabel('Sides', { exact: true });
  await sides.fill('0');
  await sides.press('Tab');
  await sides.fill('1');
  await sides.press('Tab');
  assert((await sides.inputValue()) === '2', 'sides typed 0 then 1 show the d2 it is');
  assert((await page.locator('.die .roll').first().innerText()) === '20d2', 'and the row says what it rolls (20d2)');
  {
    // On stream: dice big enough to watch, every row of 20 on the stage, and the "d6" under a die only where the dice
    // differ (one kind needs none). (Sizes in stage px: offsetWidth, the stage's scale aside.)
    const dice = page.locator('.preview .dice .die');
    const look = () =>
      page.locator('.preview .dice').evaluate((box) => {
        const stage = box.closest('.wrap').getBoundingClientRect();
        const all = [...box.querySelectorAll('.die')];
        return {
          n: all.length,
          size: all[0]?.offsetWidth,
          labels: all
            .map((d) => d.querySelector('small'))
            .filter(Boolean)
            .map((s) => parseFloat(getComputedStyle(s).fontSize)),
          inside: all.every((d) => {
            const r = d.getBoundingClientRect();
            return r.top >= stage.top - 0.5 && r.bottom <= stage.bottom + 0.5;
          }),
        };
      });
    await until(async () => (await dice.count()) === 20, 'the preview shows the 20 dice');
    const twenty = await look();
    assert(
      twenty.inside && twenty.labels.length === 0 && twenty.size >= 150,
      `20 dice of one kind: all on the stage, no “d2” under them (${JSON.stringify(twenty)})`,
    );
    // 28 of them (several kinds of dice can be added): smaller, every row under the set's name.
    await page.getByRole('button', { name: '＋ Add another die' }).click();
    await page.getByLabel('How many', { exact: true }).last().fill('8');
    await page.getByLabel('How many', { exact: true }).last().press('Tab');
    await until(async () => (await dice.count()) === 28, 'the preview shows 28 dice');
    const many = await page.locator('.preview').evaluate((p) => ({
      name: Math.round(p.querySelector('.title').getBoundingClientRect().bottom),
      dice: Math.round(p.querySelector('.dice').getBoundingClientRect().top),
    }));
    assert(many.name <= many.dice, `28 dice: every row under the set's name (${JSON.stringify(many)})`);
    await page.getByRole('button', { name: 'Delete die 2' }).click();
    await until(async () => (await dice.count()) === 20, 'the 20 dice again');
    await count.fill('1');
    await count.press('Tab');
    await until(async () => (await dice.count()) === 1, 'the preview shows one die');
    const one = await look();
    assert(one.size === 400 && one.labels.length === 0, `one die is 400 stage px, no “d2” under it (${JSON.stringify(one)})`);
    await page.getByRole('button', { name: '＋ Add another die' }).click();
    await until(async () => (await dice.count()) === 2, 'the preview shows two dice');
    const mixed = await look();
    assert(mixed.labels.length === 2 && Math.min(...mixed.labels) >= 28, `a d2 and a d6: each says what it is, big enough to read (${JSON.stringify(mixed)})`);
    if (process.env.SHOTS) await page.locator('.preview').screenshot({ path: `${process.env.SHOTS}/dice-mixed.png` });
    // A total's outcome of two lines comes in along the foot under the big dice and their total, not over the total.
    await page.getByRole('button', { name: '＋ Add range' }).click();
    // (To first: a From over To swaps them round as it's left.)
    await page.getByLabel('To', { exact: true }).fill('99');
    await page.getByLabel('From', { exact: true }).fill('2');
    await page.getByLabel('From', { exact: true }).press('Tab');
    await page.getByLabel('What happens on totals 2–99', { exact: true }).fill('Everybody takes a sip and the loser sings a song of chat’s choosing');
    await page.getByLabel('What happens on totals 2–99', { exact: true }).press('Tab');
    await page.getByRole('button', { name: '🎲 Test roll' }).click();
    const card = page.locator('.preview .reveal .card');
    await card.waitFor();
    await page.waitForTimeout(600);
    const [total, cardBox] = [await page.locator('.preview .total').boundingBox(), await card.boundingBox()];
    assert(
      total.y + total.height <= cardBox.y,
      `a two-line outcome card comes in under the dice's total (${Math.round(total.y + total.height)} / ${Math.round(cardBox.y)})`,
    );
    // Many dice in a set with outcomes: smaller, so every row sits under the set's name and the total over the card.
    await page.getByLabel('How many', { exact: true }).first().fill('20');
    await page.getByLabel('How many', { exact: true }).first().press('Tab');
    await until(async () => (await dice.count()) === 21, 'the preview shows 21 dice');
    await page.getByRole('button', { name: '🎲 Test roll' }).click();
    await card.waitFor();
    await page.waitForTimeout(600);
    const crowd = await page.locator('.preview').evaluate((p) => {
      const b = (s) => p.querySelector(s).getBoundingClientRect();
      return {
        name: Math.round(b('.title').bottom),
        dice: Math.round(b('.dice').top),
        total: Math.round(b('.total').bottom),
        card: Math.round(b('.reveal .card').top),
      };
    });
    assert(
      crowd.name <= crowd.dice && crowd.total <= crowd.card,
      `21 dice and an outcome card: the dice under the set's name, the total over the card (${JSON.stringify(crowd)})`,
    );
    await page.getByLabel('How many', { exact: true }).first().fill('1');
    await page.getByLabel('How many', { exact: true }).first().press('Tab');
    await page.keyboard.press('Control+z');
  }
  {
    // ＋ Add range is the size of the page's other ＋ Add buttons.
    const h = async (name) => Math.round((await page.getByRole('button', { name }).boundingBox()).height);
    const [die, range] = [await h('＋ Add another die'), await h('＋ Add range')];
    assert(die === range, `＋ Add range is as tall as ＋ Add another die (${range}, ${die})`);
  }

  // ---------- Shortcuts filter ----------
  await page.getByRole('button', { name: /^More:/ }).click();
  // (On the way: in a browser, ⚙ Settings has no autosaves, and its hint says so; it names the buzzer server.)
  const settingsHint = await page.getByRole('menuitem', { name: '⚙ Settings', exact: true }).getAttribute('title');
  assert(
    !settingsHint.includes('Autosaves') && settingsHint.includes('the phone buzzer server'),
    `⋯ › ⚙ Settings says what’s in it in a browser (${settingsHint})`,
  );
  await page.getByRole('menuitem', { name: /⌨ Keys/ }).click();
  {
    // After this update the Editor part starts with what moved, open: the menus' one order, the lists' ⋯, the new names.
    const moved = page.getByRole('dialog', { name: 'Editor keyboard shortcuts' }).locator('[data-what-moved]');
    await moved.waitFor();
    const text = await moved.innerText();
    assert(
      (await moved.getAttribute('open')) !== null &&
        text.includes('one order') &&
        text.includes('🏁 Make it the start') &&
        text.includes('📋 Paste slide') &&
        text.includes('✏️ Freehand line…') &&
        text.includes('✓ Done cropping') &&
        text.includes('Replace everywhere…') &&
        text.includes('Plays from') &&
        text.includes('⧉ Same as the answer') &&
        text.includes('▸ More rules') &&
        text.includes('＋ Add tiebreaker') &&
        text.includes('＋ Add space') &&
        text.includes('Ways out'),
      `the Editor part opens with “What moved” (the menus’ one order, the new names, the slide editor's bar, tabs' group and Shape ▾, the image and video windows, 🖼️ Media's cards, a video's Plays row, a card's ⧉, the partner rules, the tiebreaker, a board-game space's buttons, Ways out)`,
    );
  }
  // A long key that wraps is a whole chip on each line (not two half-boxes).
  const chips = await page
    .getByRole('dialog', { name: 'Editor keyboard shortcuts' })
    .locator('kbd')
    .evaluateAll((ks) => ({
      wrapped: ks.filter((k) => k.getClientRects().length > 1).length,
      cloned: ks.every((k) => getComputedStyle(k).boxDecorationBreak === 'clone'),
    }));
  assert(chips.cloned, `the shortcuts' key chips are whole on each line they wrap to (${chips.wrapped} wrap here)`);
  await page.getByLabel('Filter shortcuts').fill('ctrl+f');
  const rows = await page.locator('[role="dialog"] tr').allInnerTexts();
  assert(rows.length >= 1 && rows.every((r) => /ctrl\+f/i.test(r)), `the shortcuts filter keeps the matching keys (${rows.length})`);
  // Every Ctrl+A is listed, the RPG map's too; and the list keys name deals beside wheels and dice.
  // (Named for the part shown: Editor keyboard shortcuts, Keyboard shortcuts during the game.)
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await page.getByLabel('Filter shortcuts').fill('ctrl+a');
  await sheet.locator('section', { hasText: 'Map (RPG)' }).getByText('Select every screen on the map').waitFor();
  await page.getByLabel('Filter shortcuts').fill('deal in focus');
  await sheet.locator('tr', { hasText: 'deal in focus' }).first().waitFor();
  assert((await sheet.locator('tr').count()) === 3, 'Enter, F2 and Delete say they go into, rename and delete a deal in focus too');
  // One window for both: a key of the game's found from the editor's part is a click away, and ? types in the filter.
  // (Not “partner clue”: a tile's right-click names 🤝 partner clue among its Make it a… kinds.)
  await page.getByLabel('Filter shortcuts').fill('spin for a partner');
  await sheet.getByText('Nothing matches “spin for a partner” here.').waitFor();
  await sheet.getByRole('button', { name: /^\d+ in During the game ▸$/ }).click();
  await sheet.locator('tr', { hasText: 'W on a partner clue' }).waitFor();
  assert(
    (await sheet.getByRole('button', { name: 'During the game', exact: true }).getAttribute('aria-pressed')) === 'true',
    'a filter with no match in the Editor part offers the During the game part’s, a click away',
  );
  await page.getByLabel('Filter shortcuts').press('End');
  await page.keyboard.press('?');
  assert(
    (await page.getByLabel('Filter shortcuts').inputValue()) === 'spin for a partner?' && (await sheet.count()) === 1,
    '? typed in the filter is a question mark',
  );
  // During the game: the blue button's keys and the check's, in their own group (found whole by its name), and O in a
  // buzzer tie.
  await page.getByLabel('Filter shortcuts').fill('blue button and the check');
  const blueKeys = await sheet.locator('section', { hasText: 'The blue button and the check' }).locator('tr td:first-child').allInnerTexts();
  assert(
    blueKeys[0] === 'N' &&
      ['Shift+click on the blue button', 'Enter', 'Enter in the check', 'N in the check', 'Esc in the check', 'Don’t ask about … again this game'].every((k) =>
        blueKeys.includes(k),
      ),
    `the game's keys have the blue button's group: N, Shift+click, where Enter is Next, the check's keys and its tick (${blueKeys.join(' | ')})`,
  );
  assert(
    (await sheet.locator('section', { hasText: 'The blue button and the check' }).locator('tr').first().innerText()).includes(
      'N again goes on anyway, except into an answer',
    ),
    'N: the blue button, asking first, N again goes on anyway except into an answer',
  );
  await page.getByLabel('Filter shortcuts').fill('o in a buzzer tie');
  await sheet.locator('tr', { hasText: '🏁 Roll-off: who answers' }).first().waitFor();
  await sheet.getByRole('button', { name: 'Editor', exact: true }).click();
  await page.getByLabel('Filter shortcuts').press('Escape');
  assert((await page.getByRole('dialog', { name: 'Editor keyboard shortcuts' }).count()) === 1, 'Esc in the filter clears it first');
  await page.keyboard.press('Escape');

  // ---------- Rounds and a theme from another game ----------
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: /^More:/ })
      .click()
      .then(() => page.getByRole('menuitem', { name: /Export JSON/ }).click()),
  ]);
  // (Saved under its own name: the file's name says it's a game.)
  const other = join(tmpdir(), `editorfeatures-${Date.now()}.json`);
  copyFileSync(await download.path(), other);
  const before = (await tabs()).length;
  await page.getByRole('button', { name: '＋ Add round' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: '📥 Import rounds…' }).click()]);
  // (As Open… does, it lists the web page a game was exported as, and the desktop app's backups.)
  const accept = ((await chooser.element().getAttribute('accept')) ?? '').split(',');
  assert(
    ['.brainrot', '.json', '.html', '.bak'].every((x) => accept.includes(x)),
    `Import rounds… can pick an exported page or a backup (${accept.join(',')})`,
  );
  await chooser.setFiles(other);
  const pick = page.getByRole('dialog', { name: 'Import rounds' });
  await pick.getByLabel(/Adventure/).check();
  await pick.getByLabel(/Final Jeopardy!/).check();
  await pick.getByRole('button', { name: 'Import 2 rounds' }).click();
  t = await tabs();
  assert(t.length === before + 2 && t.at(-1).includes('Final Jeopardy! (copy)'), `Import round brings in the rounds picked (${t.join(' | ')})`);
  await page.keyboard.press('Control+z');
  assert((await tabs()).length === before, 'as one step');
  // Another copy of this game whose Adventure world was changed since: its world comes in as a copy, this one's stays.
  const json = JSON.parse(readFileSync(other, 'utf8'));
  const rpgWorld = json.worlds.find((w) => w.id === json.rounds.find((r) => r.mode === 'rpg').world);
  const ownName = rpgWorld.name;
  rpgWorld.name = `${ownName} v2`;
  const changed = join(tmpdir(), `editorfeatures-changed-${Date.now()}.json`);
  writeFileSync(changed, JSON.stringify(json));
  await page.getByRole('button', { name: '＋ Add round' }).click();
  const [chooser3] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: '📥 Import rounds…' }).click()]);
  await chooser3.setFiles(changed);
  const pick2 = page.getByRole('dialog', { name: 'Import rounds' });
  await pick2.getByLabel(/Adventure/).check();
  await pick2.getByRole('button', { name: 'Import 1 round' }).click();
  await page.getByText(`Brought the file’s “${ownName} v2” world as a copy`).waitFor({ timeout: 3000 });
  assert(true, 'a world changed in the file comes in as a copy, and the toast says so');
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page.getByRole('button', { name: 'Pastel', exact: true }).click();
  await openThemeShare(page);
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Use a theme from another game/ }).click()]);
  await chooser2.setFiles(other);
  await page.waitForTimeout(300);
  // (That game's theme came from “Neon nights”, saved on this computer: that card is the one chosen, as it was there.)
  assert(
    await page
      .locator('.mine .card', { hasText: 'Neon nights' })
      .locator('.use')
      .evaluate((b) => b.getAttribute('aria-pressed') === 'true'),
    'Use a theme from another game takes its theme',
  );
  assert((await page.getByRole('button', { name: 'Pastel', exact: true }).getAttribute('aria-pressed')) === 'false', 'and Pastel is no longer chosen');

  // ---------- Pre-game: ⚖ Rules › Most players ----------
  await page.getByRole('button', { name: '▶ Play' }).click();
  await openRules(page);
  await page.getByLabel('Most players').fill('12');
  await page.getByLabel('Most players').press('Tab');
  assert((await page.locator('.pregame .players').innerText()).includes('3/12 players'), 'Most players raises the cap');
  assert((await page.getByText('only the first 9 players').count()) === 1, 'with a note on the 1–9 keys');
  await page.getByLabel('Most players').fill('');
  await page.getByLabel('Most players').press('Tab');
  assert((await page.getByLabel('Most players').inputValue()) === '12', 'emptied, it keeps its last value (12), not the players listed');
  await page.getByLabel('Most players').fill('1');
  await page.getByLabel('Most players').press('Tab');
  assert((await page.getByLabel('Most players').inputValue()) === '3', 'never fewer than the players listed');

  // ---------- Playing the sample's board game ----------
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page
    .getByRole('button', { name: 'Skip intro' })
    .click()
    .catch(() => {});
  for (let i = 0; i < 3 && !(await page.locator('.bh').count()); i++) {
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
    await page.waitForTimeout(450);
    const yes = leaveAnswer(page);
    if (await yes.isVisible()) await yes.click();
  }
  await page.locator('.bh').waitFor();
  // The round opens on its title card (N would go on from it, not to the next turn).
  await page.getByRole('button', { name: 'Start the round ▶' }).click();
  await page.locator('.title-card .round-name').waitFor({ state: 'detached' });
  // The sample's board game is new: its spaces act by themselves (HOST-UX-SPEC 3.3). Ann: Start + 5 lands on Go back,
  // whose Back 3 runs by itself: she lands on Space 3.
  await page.getByLabel('Steps').fill('5');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Ann/ })
    .click();
  const landing = page.locator('[data-host-panel] [data-landing]');
  await landing.filter({ hasText: 'Landed on Space 3' }).waitFor();
  await toastsIn(page, { hasText: 'Landed on Space 3' }).waitFor();
  assert(true, 'Ann lands on Go back, whose Back 3 runs by itself: she’s on Space 3');
  await mainButton(page, 'Next turn ▶').waitFor();
  await page.keyboard.press('Control+z');
  await landing.filter({ hasText: 'Landed on Go back' }).waitFor();
  assert(true, 'Ctrl+Z undoes the move back');
  // Undone, Go back's landing is owed again, never run again by itself: the blue button names it (HOST-UX-SPEC 3.2: a
  // move needs no judgment, so it runs in one press, but not on to the next turn: where it lands is owed next), and Skip
  // Go back beside it goes on without running it.
  await mainButton(page, '▶ Go back: Back 3 spaces').waitFor({ timeout: 3000 });
  await page.waitForTimeout(1200);
  assert(
    (await landing.innerText()).includes('Landed on Go back') && (await mainLabel(page)) === '▶ Go back: Back 3 spaces',
    'and it doesn’t run again by itself',
  );
  await hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Go back' }).click();
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  await toastsIn(page, { hasText: 'Go back’s actions didn’t run' }).waitFor();
  assert(
    !(await goOnCheck(page).count()),
    'Ctrl+Z of it: the blue button is ▶ Go back: …; Skip Go back goes on to Bob, a toast saying its actions didn’t run, no check',
  );
  // Bob: Start + 8 is Nap time: he misses his next turn, by itself.
  await page.getByLabel('Steps').fill('8');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Bob/ })
    .click();
  // (The turn order's one line, folded: its marks are there too.)
  await page.locator('.bh [data-turn-order]', { hasText: 'Bob ⏭' }).waitFor();
  assert(true, `the turn order shows Bob skips (${await page.locator('.bh [data-turn-order]').innerText()})`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame-skip.png` });
  // His landing ran: N goes on (the blue button is Next turn ▶). Cat's turn: Skip the turn beside 🎲 Roll ▶ goes on, to
  // Ann, and again, passing over Bob, to Cat; nothing asks (rolling is no kind of the check's any more, HOST-UX-SPEC 3.2).
  await mainButton(page, 'Next turn ▶').waitFor();
  await page.keyboard.press('n');
  await page.locator('.stage .turn-banner', { hasText: 'Cat' }).waitFor();
  const skipTurn = hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip the turn' });
  await mainButton(page, '🎲 Roll ▶').waitFor();
  await skipTurn.click();
  await page.locator('.stage .turn-banner', { hasText: 'Ann' }).waitFor();
  await skipTurn.click();
  assert(
    (await page
      .locator('.stage .turn-banner', { hasText: 'Cat' })
      .waitFor()
      .then(() => true)) && !(await goOnCheck(page).count()),
    'Skip the turn passes over Bob (Ann → Cat), nothing asked about',
  );
  // The keys window (?) lists no kinds the check doesn't ask about: none was ticked.
  await page.keyboard.press('?');
  const playKeys = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await playKeys.waitFor();
  assert((await playKeys.locator('[data-quiet]').count()) === 0, 'the keys window lists nothing as not asked about');
  await page.keyboard.press('Escape');
  await playKeys.waitFor({ state: 'detached' });
  // Cat: Start + 10 is Roll again, by itself.
  await page.getByLabel('Steps').fill('10');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Cat/ })
    .click();
  // It says the space's name once, and that Next turn gives Cat another go.
  const ran = await toastsIn(page, { hasText: /^Roll again/ }).innerText();
  assert(ran === 'Roll again: Cat', `the toast says Roll again once (${ran})`);
  await page
    .locator('.bh [data-turn-next]', { hasText: 'rolls again' })
    .waitFor({ timeout: 3000 })
    .catch(() => {});
  const first = await page.locator('.bh [data-turn-next]').innerText();
  assert(first === 'Cat rolls again: Next turn ▶ (N).', `the turn box says Cat rolls again (${first})`);
  // (Once her piece is there: Moving… till then.)
  await mainButton(page, 'Next turn ▶').waitFor();
  await page.keyboard.press('n');
  await mainButton(page, 'Next turn ▶').waitFor({ state: 'detached' });
  assert((await page.locator('.stage .turn-banner').innerText()).includes('Cat'), 'Roll again: Next turn stays with Cat');
  // (Cat's new turn: the blue button is her roll again, 🎲 Roll ▶.)
  const catNew = await until(async () => (await mainButton(page).innerText()).startsWith('🎲 Roll ▶'), 5000);
  assert(catNew && !(await goOnCheck(page).count()), `Cat’s new turn: the blue button is 🎲 Roll ▶, nothing asked (${await mainButton(page).innerText()})`);

  // ---------- A whole question copied between a tile, the Final and the tiebreaker (📋 Question ▾) ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    const slide = (id, text, more = []) => ({
      background: {},
      elements: [{ id, kind: 'text', x: 100, y: 100, w: 1720, h: 880, text, size: 96 }, ...more],
    });
    const clue = (id, q = '', a = '', more = {}) => ({
      id,
      value: null,
      type: 'standard',
      questionSlide: slide(`${id}-q`, q),
      answerSlide: slide(`${id}-a`, a),
      ...more,
    });
    const picture = { id: 'cat-pic', kind: 'image', media: 'cat', x: 100, y: 100, w: 400, h: 240 };
    const first = clue('c1', 'Who is the cat?', 'Maxwell', {
      value: 350,
      hostNotes: 'Accept Max',
      cards: [{ ...slide('tip-t', 'It spins'), id: 'tip', to: 'picker', name: 'Leader hint' }],
    });
    first.questionSlide.elements.push(picture);
    const game = (id, title, clues, media) => ({
      version: 2,
      id,
      title,
      settings: { allowNegativeScores: true, deductOnWrong: true, defaultTimerSeconds: null, finalTimerSeconds: 30, currencySymbol: '$', rollOffDie: 20 },
      theme: {},
      audio: {},
      wheels: [],
      dice: [],
      players: [],
      media,
      rounds: [
        { id: `${id}-b`, name: 'Cats', mode: 'board', values: [200, 400, 600], dailyDoubleCount: 0, categories: [{ id: `${id}-k`, title: 'Lore', clues }] },
        {
          id: `${id}-f`,
          name: 'Final Jeopardy!',
          mode: 'final',
          category: 'Presidents',
          questionSlide: slide(`${id}-fq`, 'Old last question'),
          answerSlide: slide(`${id}-fa`, 'Old last answer'),
          timerSeconds: 45,
        },
      ],
    });
    const cat = { id: 'cat', name: 'cat.png', kind: 'image', mime: 'image/png', size: 1 };
    const load = async (g, files) =>
      openGameFileAnyway(p, { name: `${g.title}.brainrot`, mimeType: 'application/octet-stream', buffer: await packGame(g, files) }, g.title);
    await p.goto(pathToFileURL(file).href);
    await load(game('g_from', 'Cats from', [first, clue('c2'), clue('c3')], [cat]), { cat: png(240, 120, 40) });

    const tab = (name) => roundTabsIn(p).filter({ hasText: name }).first();
    const tiles = p.locator('.grid .tile');
    const dialog = p.getByRole('dialog', { name: 'Edit clue' });
    const main = p.locator('main');
    const note = p.locator('.history-notice');
    /** The toast over the tile's window: its words, its lines, and whether it's whole and above the window. */
    const overWindow = async () => {
      const t = toastsIn(p);
      const top = (await dialog.boundingBox()).y;
      const box = await t.evaluate((e) => ({
        whole: e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight,
        bottom: e.getBoundingClientRect().bottom,
      }));
      return { text: await t.innerText(), lines: (await t.evaluate(lineOf)).lines, clear: box.whole && box.bottom <= top };
    };
    /** 📋 Question ▾ in `where`, and a line of its menu. */
    const question = async (where, line) => {
      await where.getByRole('button', { name: '📋 Question ▾' }).click();
      await p.getByRole('menuitem', { name: new RegExp(`^📋 ${line} question`) }).click();
    };
    const words = async (where) => [await where.locator('[data-field="q"]').inputValue(), await where.locator('[data-field="a"]').inputValue()].join(' | ');
    const openTile = async (n) => {
      await tab('Cats').click();
      await tiles.nth(n).click();
      await dialog.waitFor();
    };
    const close = async () => {
      await dialog.getByRole('button', { name: 'Close' }).click();
      await dialog.waitFor({ state: 'detached' });
    };

    // Tile → Final: with nothing copied 📋 Paste question is greyed.
    await openTile(0);
    await dialog.getByRole('button', { name: '📋 Question ▾' }).click();
    assert(
      (await p.getByRole('menuitem', { name: /^📋 Copy question/ }).isEnabled()) &&
        (await p.getByRole('menuitem', { name: /^📋 Paste question/ }).isDisabled()),
      'a tile’s editor has 📋 Question ▾: 📋 Copy question, and 📋 Paste question greyed with none copied',
    );
    await p.getByRole('menuitem', { name: /^📋 Copy question/ }).click();
    await toastsIn(p, { hasText: 'Copied the question of Lore $350' }).waitFor();
    await close();
    await tab('Final Jeopardy!').click();
    await question(main, 'Paste');
    await note.filter({ hasText: 'Pasted the question of Lore $350 onto Final Jeopardy!' }).waitFor();
    const said = (await note.innerText()).replace(/\s+/g, ' ');
    assert(
      said.includes('its Think time and typed tick are the Final’s own') && said.includes('1 card now goes to nobody: Leader hint'),
      `one note says what stays the Final's own and whose card has no one there (${said})`,
    );
    assert(
      (await words(main)) === 'Who is the cat? | Maxwell' &&
        (await main.locator('[data-field="round-notes"]').inputValue()) === 'Accept Max' &&
        (await main.locator('[data-field="final-category"]').inputValue()) === 'Presidents' &&
        (await main.getByLabel('Think time (seconds)').inputValue()) === '45',
      `the Final has the tile's question, answer and notes, and keeps its category and Think time (${await words(main)})`,
    );
    const tip = main.getByRole('tab', { name: '🤫 Leader hint' });
    await tip.click();
    assert((await main.getByLabel('Goes to').inputValue()) === 'nobody', 'its card came with its name, going to nobody');
    await note.getByRole('button', { name: '↶ Undo' }).click();
    await until(async () => (await words(main)) === 'Old last question | Old last answer', 'the note’s ↶ Undo puts the Final’s old question back');
    assert((await tip.count()) === 0, 'and takes the card away again');
    await p.getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
    await tip.click();
    await main.getByLabel('Goes to').selectOption('playing');

    // Final → tile, by 📋 Paste question: the five parts alone.
    await question(main, 'Copy');
    await toastsIn(p, { hasText: 'Copied the question of Final Jeopardy!' }).waitFor();
    await openTile(1);
    await dialog.getByLabel(/^Type/).selectOption('dailyDouble');
    await dialog.getByLabel(/^Value/).fill('900');
    await question(dialog, 'Paste');
    await until(async () => (await words(dialog)) === 'Who is the cat? | Maxwell', 'the tile has the Final’s question');
    assert(
      (await dialog.getByLabel(/^Type/).inputValue()) === 'dailyDouble' && (await dialog.getByLabel(/^Value/).inputValue()) === '900',
      '📋 Paste question on a tile keeps its Type and Value',
    );
    await toastsIn(p, { hasText: 'onto Lore $900' }).waitFor();
    const onTile = await overWindow();
    assert(
      onTile.clear && onTile.text.includes('1 card now goes to nobody: Leader hint'),
      `over the tile's window its note is read whole, the card's name too (${JSON.stringify(onTile)})`,
    );
    await dialog.getByRole('tab', { name: '🤫 Leader hint' }).click();
    assert((await dialog.getByLabel('Goes to').inputValue()) === 'nobody', 'and its card for everyone playing goes to nobody there');
    await close();

    // Final → an Empty tile: its window has 📋 Question ▾ too, and the question brings the tile back.
    const emptyBox = dialog.getByRole('checkbox', { name: '⬚ Empty tile (not played)' });
    await openTile(2);
    // (Just slides too: that goes as well, and the note is over one line long in any font.)
    await dialog.getByRole('combobox', { name: /^Type/ }).selectOption({ label: '📽️ Just slides' });
    await emptyBox.check();
    await dialog.getByText("An empty tile isn't played").waitFor();
    await question(dialog, 'Copy');
    await toastsIn(p, { hasText: 'Nothing on this tile to copy' }).waitFor();
    await question(dialog, 'Paste');
    await toastsIn(p, { hasText: 'the tile is no longer Empty · the tile is Standard now: the question has an answer' }).waitFor();
    assert(
      !(await emptyBox.isChecked()) && (await words(dialog)) === 'Who is the cat? | Maxwell',
      'a question pasted on an Empty tile takes the mark off, and is there',
    );
    assert(
      (await dialog.getByRole('combobox', { name: /^Type/ }).inputValue()) === 'standard',
      'and a Just slides tile is Standard then: the question has an answer',
    );
    const onEmpty = await overWindow();
    assert(
      onEmpty.clear && onEmpty.lines === 2 && onEmpty.text.includes('1 card now goes to nobody: Leader hint'),
      `its longer note takes two lines, whole and above the window (${JSON.stringify(onEmpty)})`,
    );
    await until(
      () => dialog.locator('[data-field="q"]').evaluate((e) => e === document.activeElement),
      'the keys go to the question that came (its button went with the Empty note)',
    );
    await close();
    // (Undo opens the tile's window again, where the step was made.)
    await p.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
    await dialog.waitFor();
    await until(() => emptyBox.isChecked(), 'one Undo makes it Empty again');
    await close();

    // Final → tile, by 📋 Paste clue here: a Standard tile at the row's value.
    await tiles.nth(2).click({ button: 'right' });
    await p.getByRole('menuitem', { name: /^📋 Paste clue here/ }).click();
    await toastsIn(p, { hasText: '1 card now goes to nobody: Leader hint' }).waitFor();
    await openTile(2);
    assert(
      (await words(dialog)) === 'Who is the cat? | Maxwell' &&
        (await dialog.getByLabel(/^Type/).inputValue()) === 'standard' &&
        (await dialog.getByLabel(/^Value/).inputValue()) === '' &&
        (await dialog.locator('header .value').innerText()) === '$600',
      '📋 Paste clue here makes the tile a Standard one at its row’s value, with the Final’s question',
    );
    await question(dialog, 'Copy');
    await close();

    // The tiebreaker: nothing to paste on while it's off; ticked on, its countdown stays its own.
    await p.locator('nav button', { hasText: 'tiebreaker' }).click({ button: 'right' });
    assert((await p.getByRole('menuitem', { name: /Paste|Copy/ }).count()) === 0, 'the tiebreaker’s tab menu has no copy or paste');
    await p.keyboard.press('Escape');
    await p.locator('nav button', { hasText: 'tiebreaker' }).click();
    const tick = p.getByLabel('Include a tiebreaker clue');
    await tick.waitFor();
    // (＋ Add tiebreaker turns it on at once.)
    if (await tick.isChecked()) await tick.uncheck();
    await main.getByText('No tiebreaker in this game.').waitFor();
    assert((await main.getByRole('button', { name: '📋 Question ▾' }).count()) === 0, 'a tiebreaker that’s off has no 📋 Question ▾');
    await tick.check();
    await main.locator('[data-field="q"]').waitFor();
    await question(main, 'Paste');
    await toastsIn(p, { hasText: 'Pasted the question of Lore $600 onto the tiebreaker' }).waitFor();
    assert((await words(main)) === 'Who is the cat? | Maxwell', 'ticked on, 📋 Paste question gives it the tile’s question');
    await p.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
    await until(async () => (await words(main)) === ' | ', 'Undo empties the tiebreaker again');

    // Into another game: its picture comes along.
    await load(game('g_to', 'Cats to', [clue('d1'), clue('d2'), clue('d3')], []), {});
    await tab('Final Jeopardy!').click();
    await question(main, 'Paste');
    await note.filter({ hasText: 'onto Final Jeopardy!' }).waitFor();
    assert((await words(main)) === 'Who is the cat? | Maxwell', 'a question copied in one game pastes in another');
    await p.locator('nav button', { hasText: /Media \(1\)/ }).waitFor({ timeout: 5000 });
    assert(
      (await main.locator('.canvas img').count()) > 0 &&
        (await main
          .locator('.canvas img')
          .first()
          .evaluate((i) => i.complete && i.naturalWidth > 0)),
      'and brings its picture along',
    );

    // "Use as the Final's question" in a tile's menu: greyed with no Final, one line for one, a line each for several.
    const useLines = async (n) => {
      await tiles.nth(n).click({ button: 'right' });
      return (await p.getByRole('menuitem', { name: /^Use as the/ }).allInnerTexts()).map((t) => t.split('\n')[0]);
    };
    const menuNames = async () => (await p.getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
    await tab('Cats').click();
    assert(JSON.stringify(await useLines(0)) === '["Use as the Final’s question"]', 'a tile’s menu has “Use as the Final’s question”');
    const lines = await menuNames();
    const pasteAt = lines.findIndex((t) => t.startsWith('📋 Paste clue here'));
    assert(lines[pasteAt + 1].startsWith('Use as the Final’s question'), `right after 📋 Paste clue here (${lines.join(' | ')})`);
    await p.getByRole('menuitem', { name: /^⬚ Empty tile/ }).click();
    assert((await useLines(0)).length === 0, 'not on an Empty tile');
    await p.getByRole('menuitem', { name: /^✓ ⬚ Empty tile/ }).click();
    await tiles.nth(1).click({ button: 'right' });
    await p.getByRole('menuitem', { name: /^🤝 Partner clue/ }).click();
    assert((await useLines(1)).length === 0, 'nor on a partner clue');
    await p.keyboard.press('Escape');
    await p.locator('nav').getByRole('button', { name: '＋ Add round' }).click();
    await p.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
    await p.locator('[data-round-name]:focus').waitFor();
    await tab('Cats').click();
    const two = await useLines(0);
    assert(
      JSON.stringify(two) === '["Use as the question of Final Jeopardy!","Use as the question of Final round 2"]',
      `with two Finals, a line each (${two.join(' | ')})`,
    );
    await p.keyboard.press('Escape');
    for (const name of ['Final round 2', 'Final Jeopardy!']) {
      await tab(name).click();
      await main.getByRole('button', { name: 'Delete round' }).click();
    }
    await tab('Cats').click();
    await useLines(0);
    const greyed = p.getByRole('menuitem', { name: /^Use as the Final’s question/ });
    const why = await greyed.getAttribute('title');
    assert((await greyed.isDisabled()) && why === 'Add a Final Jeopardy round first', `with no Final it is greyed, saying to add one (${why})`);
    await p.keyboard.press('Escape');
    await ctx.close();
  }

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
  console.log('editor features: all passed');
} catch (e) {
  await failureShots('editorfeatures', browser);
  throw e;
} finally {
  await browser.close();
}
