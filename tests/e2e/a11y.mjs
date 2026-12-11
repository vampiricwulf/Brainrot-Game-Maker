// Accessibility and consistency: windows keep the focus (Tab stays inside, the rest is inert, the focus goes back on
// close), the tools row's pop-ups close when Tab leaves them, the app asks in its own windows, the header fits at 150%
// zoom, readable colors, reduced motion (and Settings' line when the computer asks for less), names, and with forced
// colors what's chosen still shows (the color picker's Hex or RGB too).
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  cardsTool,
  failureShots,
  addClassicRounds,
  clickExportHtml,
  openGameFile,
  returningHost,
  stored,
  assert,
  launchChromium,
  until,
  boardIn,
  boardTilesIn,
  hostPanelIn,
  lineOf,
  playerRowsIn,
  roundTabsIn,
  stageBoxIn,
  toastsIn,
  resultsPath,
  toolsRowIn,
  keepAndLeave,
  giveButtonIn,
  logIn,
  logRowsIn,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const dialogs = [];
page.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
/** The focused element's accessible-ish name (aria-label or text). */
const focused = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    return el && el !== document.body ? (el.getAttribute('aria-label') || el.textContent || '').trim() : 'BODY';
  });
const focusInside = (sel) => page.evaluate((s) => !!document.querySelector(s)?.contains(document.activeElement), sel);
/** WCAG contrast of an element's text on its background color. */
const contrastOf = (loc) =>
  loc.evaluate((el) => {
    const rgb = (c) =>
      c
        .match(/\d+(\.\d+)?/g)
        .slice(0, 3)
        .map(Number);
    const lum = (c) => {
      const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const cs = getComputedStyle(el);
    const [a, b] = [lum(cs.color), lum(cs.backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
/** The same, on the first background under the text (a link, a key chip on a button); 0 if it's faded (opacity). */
const inkOn = (loc) =>
  loc.evaluate((el) => {
    const rgb = (c) =>
      c
        .match(/\d+(\.\d+)?/g)
        .slice(0, 3)
        .map(Number);
    const lum = (c) => {
      const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let faded = false;
    let bg = getComputedStyle(document.body).backgroundColor;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.opacity !== '1') faded = true;
      if (!/^rgba\(.*,\s*0\)$|^transparent$/.test(cs.backgroundColor)) {
        bg = cs.backgroundColor;
        break;
      }
    }
    const [a, b] = [lum(getComputedStyle(el).color), lum(bg)].sort((x, y) => y - x);
    return faded ? 0 : (a + 0.05) / (b + 0.05);
  });

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // ---------- A window keeps the focus ----------
  const more = page.getByRole('button', { name: /^More:/ });
  await more.click();
  await page.getByRole('menuitem', { name: '⚙ Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.waitFor();
  assert(await focusInside('[role="dialog"]'), 'opening ⚙ Settings puts the focus in it');
  let escaped = 0;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (!(await focusInside('[role="dialog"]'))) escaped++;
  }
  assert(escaped === 0, 'Tab ×30 never leaves it');
  await page.keyboard.press('Shift+Tab');
  assert(await focusInside('[role="dialog"]'), 'nor does Shift+Tab');
  assert(await page.locator('.editor nav').evaluate((n) => !!n.closest('[inert]')), 'the page behind it is inert');
  assert((await settings.getAttribute('aria-modal')) === 'true', 'it says it is modal');
  await settings.getByRole('button', { name: 'Close' }).click();
  assert(await more.evaluate((b) => b === document.activeElement), 'closing it gives the focus back to ⋯');
  assert(!(await page.locator('[inert]').count()), 'and nothing stays inert');

  // The hosting guide, from the ⋯ menu (a new tab; GitHub is a stand-in here) and from ℹ About.
  await context.route('https://github.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Guide</title>' }));
  await more.click();
  const [guide] = await Promise.all([context.waitForEvent('page'), page.getByRole('menuitem', { name: /How to host/ }).click()]);
  await guide.waitForURL('https://github.com/vampiricwulf/Brainrot-Game-Maker/blob/main/docs/hosting.md');
  await guide.close();
  await more.click();
  await page.getByRole('menuitem', { name: 'ℹ About' }).click();
  const about = page.getByRole('dialog', { name: 'About Brainrot Games Maker' });
  await about.waitFor();
  assert(
    (await about.getByRole('link', { name: /How to host/ }).getAttribute('href')) ===
      'https://github.com/vampiricwulf/Brainrot-Game-Maker/blob/main/docs/hosting.md',
    'the ⋯ menu’s 📖 How to host opens the hosting guide in a new tab, and ℹ About links to it',
  );
  assert(
    (await more.getAttribute('aria-label')).includes('Settings, Keys, How to host (guide), About') &&
      (await more.getAttribute('title')).includes('📖 How to host (guide), ℹ About'),
    '⋯’s name and tooltip list 📖 How to host (guide) with the rest of its menu',
  );
  await page.keyboard.press('Escape');
  assert(
    (await page.getByRole('dialog').count()) === 0 && (await more.evaluate((b) => b === document.activeElement)),
    'Esc on ℹ About gives the focus back too',
  );
  // ❔ Help, between 🔍 Find and ⋯: the keys, the game's keys, the tips, the guide and ℹ About, in that order.
  const help = page.getByRole('button', { name: /^Help:/ });
  await help.click();
  const helpText = (await page.getByRole('menu').innerText()).replace(/\s+/g, ' ');
  const helpAt = ['⌨ Keys', 'Keys during the game', 'Show all tips again', 'How to host (guide)', 'About'].map((w) => helpText.indexOf(w));
  assert(
    helpAt.every((n, i) => n >= 0 && (i === 0 || n > helpAt[i - 1])),
    `❔ Help lists the keys, the game's keys, the tips, the guide and ℹ About (${helpText})`,
  );
  await page.getByRole('menuitem', { name: /Keys during the game/ }).click();
  const gameKeys = page.getByRole('dialog', { name: /keyboard shortcuts/i });
  await gameKeys.waitFor();
  assert(
    (await gameKeys.getByRole('button', { name: 'During the game', exact: true }).getAttribute('aria-pressed')) === 'true',
    '❔ Help › 🎮 Keys during the game opens the keys window on During the game',
  );
  // Its name says which keys it shows, as its switch does.
  assert(
    (await gameKeys.getAttribute('aria-label')) === 'Help: Keyboard shortcuts during the game',
    `the keys window on During the game is named for it (${await gameKeys.getAttribute('aria-label')})`,
  );
  await gameKeys.getByRole('button', { name: 'Editor', exact: true }).click();
  assert((await gameKeys.getAttribute('aria-label')) === 'Help: Editor keyboard shortcuts', 'switched to Editor, it’s named Help: Editor keyboard shortcuts');
  await page.keyboard.press('Escape');
  await gameKeys.waitFor({ state: 'detached' });
  assert(await help.evaluate((b) => b === document.activeElement), 'closing it gives the focus back to ❔ Help');
  // ⋯ starts with "Save a copy as": the two exports, each saying what it's for under its name.
  await more.click();
  const copies = await page.locator('.cm').evaluate((m) => ({
    heading: m.querySelector('.heading')?.textContent,
    items: [...m.querySelectorAll('[role="menuitem"]')]
      .slice(0, 2)
      .map((b) => [b.getAttribute('aria-label'), document.getElementById(b.getAttribute('aria-describedby'))?.textContent]),
  }));
  assert(
    copies.heading === 'Save a copy as' &&
      JSON.stringify(copies.items) ===
        JSON.stringify([
          ['⬇ Export as a web page… (play-only)', 'Plays without this app. Shows the answers: keep it to yourself.'],
          ['{ } Export JSON (text only, no pictures)', 'For editing by hand.'],
        ]),
    `⋯ starts with “Save a copy as”, each export with what it's for on a line under it (${JSON.stringify(copies)})`,
  );
  await page.keyboard.press('Escape');
  // A window only for reading closes on Enter too, as its Done does (not from a link or a button in it).
  await more.click();
  await page.getByRole('menuitem', { name: 'ℹ About' }).click();
  await about.waitFor();
  await about.getByRole('link', { name: /How to host/ }).focus();
  await about.getByRole('link', { name: /How to host/ }).evaluate((a) => a.addEventListener('click', (e) => e.preventDefault(), { once: true }));
  await page.keyboard.press('Enter');
  assert((await about.count()) === 1, 'Enter on a link in ℹ About is the link’s');
  await about.getByText(/^Build game shows/).click();
  await page.keyboard.press('Enter');
  await about.waitFor({ state: 'detached' });
  assert(await more.evaluate((b) => b === document.activeElement), 'Enter on ℹ About’s words closes it, the focus back on ⋯');

  // Every window has the same ✕ named Close.
  await more.click();
  await page.getByRole('menuitem', { name: /⌨ Keys/ }).click();
  // (Named for the part shown: it switches to During the game below.)
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  assert(
    (await sheet.getByRole('button', { name: 'Close' }).count()) === 1 && (await sheet.getByRole('button', { name: 'Done' }).count()) === 1,
    '❔ Help: a ✕ named Close and a Done',
  );
  // Enter in its filter is the filter's; Enter on the window closes it.
  await sheet.getByLabel('Filter shortcuts').press('Enter');
  assert((await sheet.count()) === 1, 'Enter in the keys window’s filter leaves it open');
  // During the game: the blue button's keys and the check's are a group of their own, under its heading, right after
  // Everywhere (N first, Shift+click, where Enter is Next, O's place in a buzzer tie said in its row).
  await sheet.getByRole('button', { name: 'During the game', exact: true }).click();
  const heads = await sheet.locator('section h3').allInnerTexts();
  const blueRows = await sheet
    .locator('section', { has: page.getByRole('heading', { name: 'The blue button and the check' }) })
    .locator('tr td:first-child')
    .allInnerTexts();
  assert(
    heads.map((h) => h.toLowerCase()).indexOf('the blue button and the check') === heads.map((h) => h.toLowerCase()).indexOf('everywhere') + 1 &&
      blueRows[0] === 'N' &&
      blueRows.includes('Shift+click on the blue button') &&
      blueRows.includes('Enter') &&
      blueRows.includes('W, D, U, O, C, X, T in the check'),
    `the game's keys: the blue button's and the check's group, under its heading after Everywhere (${blueRows.join(' | ')})`,
  );
  assert((await sheet.getByRole('heading', { name: '⌨ Keys', level: 3 }).count()) === 1, 'the window is ❔ Help, its first part’s heading ⌨ Keys');
  await sheet.getByRole('heading', { name: '❔ Help', level: 2 }).click();
  await page.keyboard.press('Enter');
  await sheet.waitFor({ state: 'detached' });
  assert(true, 'Enter on the keys window closes it');

  // ---------- Windows' buttons: Cancel and the main one together at the right, the main one last; the rest at the left ----------
  /**
   * A window's footer buttons, in the order they show (left to right), with their DOM order alongside. `together`:
   * Cancel right before the main one, which ends at the foot's right edge; `apart`: what else is there (a hint, another
   * button) is at the left, well clear of Cancel.
   */
  const footer = (dlg) =>
    dlg.locator('.modal-foot').evaluate((f) => {
      const bs = [...f.querySelectorAll('button')];
      const visual = [...bs].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((b) => b.textContent.trim());
      const r = (el) => el.getBoundingClientRect();
      const [cancel, main] = bs.slice(-2);
      const together = !!main && r(main).right >= r(f).right - 1 && r(main).left - r(cancel).right <= 12;
      const rest = [...f.children].filter((el) => el !== cancel && el !== main && !el.classList.contains('spacer') && r(el).width);
      const apart = rest.every((el) => r(el).right < r(cancel).left - 24);
      return {
        dom: bs.map((b) => b.textContent.trim()),
        visual,
        mainClass: bs.at(-1)?.className ?? '',
        together,
        apart,
        rest: rest.map((el) => el.textContent.trim()),
      };
    });
  await page.getByRole('button', { name: /Save/ }).first().click();
  const naming = page.getByRole('dialog', { name: 'Name your game' });
  await naming.waitFor();
  let foot = await footer(naming);
  assert(
    foot.dom.join('|') === 'Cancel|Save' && foot.visual.join('|') === 'Cancel|Save' && foot.mainClass.includes('primary'),
    `💾 Name your game: Cancel on the left, Save (the main one) rightmost (${foot.visual.join(' · ')})`,
  );
  await page.keyboard.press('Escape');
  await naming.waitFor({ state: 'detached' });
  // An export's first time asks the same, as ⬇ Name your game with Export.
  await clickExportHtml(page);
  await naming.waitFor();
  foot = await footer(naming);
  assert(
    (await naming.getByRole('heading').innerText()) === '⬇ Name your game' && foot.visual.join('|') === 'Cancel|Export' && foot.mainClass.includes('primary'),
    `an export asks “⬇ Name your game”, Export rightmost (${foot.visual.join(' · ')})`,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /New/ }).first().click();
  const replacing = page.getByRole('dialog', { name: /Start a new game/ });
  await replacing.waitFor();
  foot = await footer(replacing);
  assert(
    foot.dom.join('|') === 'Start new anyway|Cancel|Save first' &&
      foot.visual.join('|') === 'Start new anyway|Cancel|Save first' &&
      foot.together &&
      foot.apart,
    `Start a new game?: Start new anyway at the left, Cancel and Save first together at the right (${foot.visual.join(' · ')})`,
  );
  await replacing.getByRole('button', { name: 'Cancel' }).click();
  // 📂 Open…: its hint at the left, Cancel and Browse for a game file… at the right (the hint on one line).
  await page.getByRole('button', { name: /Open…/ }).first().click();
  const opening = page.getByRole('dialog', { name: 'Open a game' });
  await opening.waitFor();
  foot = await footer(opening);
  const hintLines = await opening
    .locator('.modal-foot .hint')
    .evaluate((h) => Math.round(h.getBoundingClientRect().height / (parseFloat(getComputedStyle(h).fontSize) * 1.25)));
  assert(
    foot.visual.join('|') === 'Cancel|Browse for a game file…' &&
      foot.together &&
      foot.apart &&
      foot.rest[0] === 'or drop a game file on the editor' &&
      hintLines === 1,
    `📂 Open a game: “or drop a game file on the editor” at the left on one line, Cancel and Browse for a game file… together at the right (${JSON.stringify(foot)}, ${hintLines} line)`,
  );
  await opening.getByRole('button', { name: 'Cancel' }).click();
  await opening.waitFor({ state: 'detached' });
  // On a phone the foot wraps: what's at the left gets a line of its own above Cancel and the main button (still
  // together at the right), and nothing runs off the window or the screen.
  const narrowFoot = (dlg) =>
    dlg.locator('.modal-foot').evaluate((f) => {
      const r = (el) => el.getBoundingClientRect();
      const box = r(f.closest('[role="dialog"], [role="alertdialog"]'));
      const bs = [...f.querySelectorAll('button')];
      const [cancel, main] = bs.slice(-2);
      const shown = [...f.children].filter((el) => r(el).width);
      const left = shown.filter((el) => el !== cancel && el !== main && !el.classList.contains('spacer'));
      return {
        inside: shown.every((el) => r(el).left >= Math.max(box.left, 0) - 1 && r(el).right <= Math.min(box.right, innerWidth) + 1),
        above: left.length > 0 && left.every((el) => r(el).bottom <= r(cancel).top + 1),
        together: r(main).right >= r(f).right - 1 && r(main).left - r(cancel).right <= 12 && Math.abs(r(main).top - r(cancel).top) <= 1,
        gap: Math.round(r(cancel).top - Math.max(...left.map((el) => r(el).bottom))),
      };
    });
  for (const [w, h] of [
    [390, 844],
    [360, 740],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.getByRole('button', { name: /New/ }).first().click();
    await replacing.waitFor();
    const nf = await narrowFoot(replacing);
    assert(
      nf.inside && nf.above && nf.together && nf.gap <= 12,
      `at ${w}×${h}, Start a new game?'s foot wraps: Start new anyway above, Cancel and Save first together at the right, all in the window (${JSON.stringify(nf)})`,
    );
    await replacing.getByRole('button', { name: 'Cancel' }).click();
    await page.keyboard.press('Control+o');
    await opening.waitFor();
    const of = await narrowFoot(opening);
    assert(
      of.inside && of.above && of.together && of.gap <= 12,
      `at ${w}×${h}, 📂 Open a game's foot wraps: the hint above, Cancel and Browse together at the right, all in the window (${JSON.stringify(of)})`,
    );
    await opening.getByRole('button', { name: 'Cancel' }).click();
    await opening.waitFor({ state: 'detached' });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  // 📥 Import clues…: the same.
  await roundTabsIn(page).first().click();
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  const importing = page.getByRole('dialog', { name: 'Import clues' });
  await importing.waitFor();
  foot = await footer(importing);
  assert(
    foot.visual.join('|') === 'Cancel|Import' && foot.together && foot.mainClass.includes('primary'),
    `📥 Import clues: Cancel and Import together at the right (${foot.visual.join(' · ')})`,
  );
  await importing.getByRole('button', { name: 'Cancel' }).click();
  await importing.waitFor({ state: 'detached' });

  // ---------- One focus ring, for the keyboard ----------
  const ring = () =>
    page.evaluate(() => {
      const cs = getComputedStyle(document.activeElement);
      return { style: cs.outlineStyle, color: cs.outlineColor, width: parseFloat(cs.outlineWidth) };
    });
  await page.getByRole('button', { name: '🔊 Sounds' }).click();
  assert((await ring()).style === 'none', 'a button clicked with the mouse shows no focus ring');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const kb = await ring();
  assert(
    kb.style === 'solid' && kb.width >= 2 && kb.color === 'rgb(80, 128, 255)',
    `the same button reached with Tab shows the accent ring (${JSON.stringify(kb)})`,
  );

  // ---------- A toast over a window stays clear of its buttons ----------
  await roundTabsIn(page).first().click();
  await page.locator('.grid .tile').first().click();
  const clueDlg = page.getByRole('dialog', { name: 'Edit clue' });
  await clueDlg.waitFor();
  await clueDlg.getByRole('button', { name: /Copy slide/ }).click();
  const toastBox = await toastsIn(page).boundingBox();
  const hit = await clueDlg.locator('button:visible').evaluateAll(
    (bs, t) =>
      bs
        .map((b) => [b.textContent.trim() || b.getAttribute('aria-label'), b.getBoundingClientRect()])
        .filter(([, r]) => r.width && r.left < t.x + t.width && r.right > t.x && r.top < t.y + t.height && r.bottom > t.y)
        .map(([n]) => n),
    toastBox,
  );
  assert(toastBox && hit.length === 0, `a toast while the clue editor is open covers none of its buttons (${hit.join(', ') || 'none'})`);
  // (Short enough for one line there, and not cut off before it says where to paste.)
  const fits = await toastsIn(page).evaluate((t) => [t.scrollWidth, t.clientWidth, t.scrollHeight, t.clientHeight]);
  const { lines: toastLines } = await toastsIn(page).evaluate(lineOf);
  assert(
    toastLines === 1 && fits[0] <= fits[1] && fits[2] <= fits[3],
    `📋 Copy slide's toast over the clue editor fits on one line (${toastLines}: ${fits.join(' / ')})`,
  );
  // What's said while a window is open is still read: the live region isn't made inert with the page.
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => document.getElementById('live-region')?.dataset.said?.endsWith('Category 1 $400.'), null, { timeout: 3000 });
  assert(
    !(await page.locator('#live-region').evaluate((r) => !!r.closest('[inert]'))),
    'Ctrl+Enter in the clue editor says which tile it’s on, in a live region the window leaves usable',
  );
  await page.keyboard.press('Escape');
  await clueDlg.waitFor({ state: 'detached' });

  // ---------- Board editor: names and focus ----------
  const firstTile = page.locator('.tile').first();
  assert(
    /^Category 1, \$200: no question yet, no answer$/.test(await firstTile.getAttribute('aria-label')),
    `a tile is named by category, value and question (${await firstTile.getAttribute('aria-label')})`,
  );
  await page.locator('.cat textarea').first().fill('Memes');
  // Its moves and Delete are in its ⋯ menu (named after the category).
  await page.getByRole('button', { name: 'More for category 1: Memes' }).click();
  await page.getByRole('menuitem', { name: /Delete category/ }).click();
  assert(/^More for category 1/.test(await focused()), `after deleting a category the focus goes to the next one’s ⋯ (${await focused()})`);
  await page.keyboard.press('Control+z');
  assert((await page.locator('nav [aria-current="page"]').count()) === 1, 'the sidebar marks the tab on screen (aria-current)');

  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Jeopardy board/ }).click();
  assert(await page.evaluate(() => document.activeElement?.matches('main [data-round-name]')), 'a new round puts the focus in its name field');

  // ---------- Readable colors ----------
  const play = page.getByRole('button', { name: '▶ Play' });
  assert((await contrastOf(play)) >= 4.5, `▶ Play (white on the accent) reads at ${(await contrastOf(play)).toFixed(2)}:1`);
  // "Selected" looks different from "press me": the tab on screen is the one selected look (a tint, an accent edge, the
  // usual text), not ▶ Play's solid blue, and its words read at 4.5:1.
  const onTab = page.locator('nav > button[aria-current="page"]');
  const fill = (loc) => loc.evaluate((e) => getComputedStyle(e).backgroundColor);
  const [tabFill, playFill] = [await fill(onTab), await fill(play)];
  assert(
    tabFill !== playFill && (await onTab.evaluate((e) => getComputedStyle(e).borderTopColor)) === 'rgb(80, 128, 255)' && (await contrastOf(onTab)) >= 4.5,
    `the tab on screen is tinted with an accent edge (${tabFill}, ▶ Play ${playFill}) and reads at ${(await contrastOf(onTab)).toFixed(2)}:1`,
  );
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  const pastel = page.getByRole('button', { name: 'Pastel', exact: true });
  assert((await pastel.getAttribute('aria-pressed')) === 'false', 'theme presets are named by their label and say which is on');
  await pastel.click();
  assert((await pastel.getAttribute('aria-pressed')) === 'true', 'Pastel is pressed once chosen');
  const plate = page.locator('.preview .plate .score').first();
  assert((await plate.evaluate((e) => getComputedStyle(e).color)) === 'rgb(74, 59, 92)', 'Pastel scores are dark text on the pale tiles');

  // A sound switched off: its name is muted, still readable (on its row's background).
  await page.getByRole('button', { name: '🔊 Sounds' }).click();
  await page.getByLabel('Play the Right sound').uncheck();
  const offName = page.locator('.sound.off .what b').first();
  const offContrast = await offName.evaluate((el) => {
    const rgb = (c) =>
      c
        .match(/\d+(\.\d+)?/g)
        .slice(0, 3)
        .map(Number);
    const lum = (c) => {
      const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el.closest('.sound')).backgroundColor)].sort((x, y) => y - x);
    return ((a + 0.05) / (b + 0.05)) * (getComputedStyle(el.closest('.what')).opacity === '1' ? 1 : 0);
  });
  assert(offContrast >= 4.5, `a switched-off sound’s name reads at ${offContrast.toFixed(2)}:1`);
  await page.getByLabel('Play the Right sound').check();

  // ---------- Landmarks and headings ----------
  assert((await page.getByRole('main').getByRole('heading', { level: 1 }).count()) === 1, 'the editor has a main part with a heading naming the game');
  // 💠 Tokens & stats is always in the sidebar: muted, "(optional)", until an RPG or board game round is there to use it.
  const statsNav = page.getByRole('button', { name: /^💠 Tokens & stats/ });
  assert(
    (await statsNav.innerText()).includes('(optional)') && (await statsNav.evaluate((b) => b.classList.contains('optional'))),
    'a game of Jeopardy boards lists 💠 Tokens & stats muted, “(optional)”',
  );
  const roundTabs = await roundTabsIn(page).count();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /RPG/ }).click();
  await page.waitForFunction(() => ![...document.querySelectorAll('nav > button.optional')].some((b) => b.textContent.includes('Tokens & stats')));
  assert(!(await statsNav.innerText()).includes('(optional)'), 'with an RPG round it is no longer marked optional');
  await statsNav.click();
  assert((await page.locator('[role="list"]:not(:has([role="listitem"]))').count()) === 0, 'Tokens & stats has no empty lists (nothing added yet)');
  await page.keyboard.press('Control+z');
  await page.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n, roundTabs);
  // 🤫 Cards: no empty list either (no card made yet), and one tab marked as the one on screen; nor with a card in it.
  await page.locator('nav > button', { hasText: '🤫 Cards' }).click();
  await page.locator('main .empty', { hasText: 'No cards yet.' }).waitFor();
  assert((await page.locator('[role="list"]:not(:has([role="listitem"]))').count()) === 0, '🤫 Cards has no empty list (no card made yet)');
  assert((await page.locator('nav [aria-current="page"]').count()) === 1, 'and the sidebar marks only 🤫 Cards as on screen');
  await page.getByRole('button', { name: '＋ Add card' }).click();
  await page.locator('[data-saved-card]').waitFor();
  assert(
    (await page.locator('[role="list"]:not(:has([role="listitem"]))').count()) === 0 && (await page.locator('nav [aria-current="page"]').count()) === 1,
    'nor with a card in it',
  );
  // Its slide toolbar at 1280: ▶ Preview and 🔈 stay on the add buttons' line (no hidden ↻ Replay keeping a slot of its
  // own), before and during a preview; the keys go from ▶ Preview to ■ Stop and back.
  const cardBar = page.locator('main .toolbar');
  const barSize = () => cardBar.evaluate((t) => `${Math.round(t.getBoundingClientRect().width)}×${Math.round(t.getBoundingClientRect().height)}`);
  const barBefore = await barSize();
  assert(Number(barBefore.split('×')[1]) <= 24, `🤫 Cards' slide toolbar is one line at 1280 (${barBefore})`);
  const previewBtn = page.getByRole('button', { name: '▶ Preview', exact: true });
  await previewBtn.focus();
  await page.keyboard.press('Enter');
  const stopBtn = page.getByRole('button', { name: '■ Stop', exact: true });
  await page.waitForFunction(() => document.activeElement?.matches('[data-stop-preview]'));
  assert(
    (await barSize()) === barBefore && (await page.getByRole('button', { name: '↻ Replay' }).isVisible()) && (await previewBtn.count()) === 0,
    `previewing, ↻ Replay and ■ Stop take ▶ Preview's place (the toolbar stays ${await barSize()}), the keys on ■ Stop`,
  );
  await stopBtn.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('[data-preview]'));
  assert((await page.getByRole('button', { name: '↻ Replay' }).count()) === 0, '■ Stop puts the keys back on ▶ Preview, and ↻ Replay is out of reach again');
  await page.keyboard.press('Control+z');
  await page.locator('[data-saved-card]').waitFor({ state: 'detached' });

  // ---------- In-app questions ----------
  // A game in progress, then ▶ Play again: the app asks in its own window, with the focus on the safe answer.
  await play.click();
  assert(await page.locator('.pregame h1').evaluate((h) => h === document.activeElement), '▶ Play puts the focus at the top of the pre-game page');
  assert((await page.getByRole('main').locator('h1').count()) === 1, 'the pre-game page is the main part, under the game’s title');

  // Pre-game (where players are added): deleting a player offers Undo.
  await page.getByRole('button', { name: '＋ Add player' }).click();
  await page.getByRole('button', { name: '＋ Add player' }).click();
  const names = page.locator('.pregame input.name');
  const before = await names.count();
  await page.getByRole('button', { name: /^Delete Player 2$/ }).click();
  const undoNote = page.locator('.undo-note');
  assert((await names.count()) === before - 1 && (await undoNote.innerText()).includes('Deleted Player 2'), 'deleting a player before the game says so');
  await undoNote.getByRole('button', { name: '↶ Undo' }).focus();
  await page.keyboard.press('Enter');
  assert((await names.count()) === before, 'and its Undo brings them back');
  await page.waitForFunction(() => document.activeElement?.matches('.pregame input.name') && document.activeElement.value === 'Player 2');
  assert(
    await page.evaluate(() => document.activeElement.selectionStart === document.activeElement.selectionEnd),
    'the keys go to the name of the one brought back (not selected), not the page',
  );
  await page.getByRole('button', { name: /^Delete Player 2$/ }).click();
  await undoNote.getByRole('button', { name: 'Dismiss' }).focus();
  await page.keyboard.press('Enter');
  await undoNote.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === '＋ Add player');
  assert(true, 'the note’s ✕ puts them on ＋ Add player');
  await page.getByRole('button', { name: '＋ Add player' }).click();
  // ✅ Before you start's going-live tips: their ✕ puts the keys on Show them, and Show them back on the ✕.
  await page.getByRole('button', { name: 'Hide the going-live tips' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Show them');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Hide the going-live tips');
  assert(true, 'hiding the going-live tips puts the keys on Show them, and showing them on their ✕ (not the page)');
  // ✅ Before you start: each check's Fix › is described by its own line's words (they're all named “Fix ›”), so Tab
  // and a screen reader tell them apart.
  const fixes = await page.locator('[data-checks] [data-check-fix]').evaluateAll((els) =>
    els.map((b) => {
      const said = (b.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
        .join(' ');
      return { said, own: b.closest('li')?.querySelector('span')?.textContent?.trim() ?? '?' };
    }),
  );
  assert(
    fixes.length >= 2 && fixes.every((f) => f.said && f.said === f.own) && new Set(fixes.map((f) => f.said)).size === fixes.length,
    `each Fix › is described by its own check's line (${fixes.map((f) => `“${f.said}”`).join(', ')})`,
  );
  // Small text (✅ Before you start's 🔊 Test the sound…), and Start game's key chip, read at 4.5:1.
  const testSound = await inkOn(page.getByRole('button', { name: '🔊 Test the sound…' }));
  const startKey = await inkOn(page.locator('.start-key'));
  assert(testSound >= 4.5 && startKey >= 4.5, `“🔊 Test the sound…” reads at ${testSound.toFixed(2)}:1, and Start game’s Ctrl+⏎ at ${startKey.toFixed(2)}:1`);
  // Grey words inside a button stay readable under the mouse too (📺 Separate audience window's, not picked, on --hover).
  const audienceCard = page.locator('.mode[aria-pressed="false"]', { hasText: 'Separate audience window' });
  await audienceCard.hover();
  await page.waitForFunction(() => document.querySelector('.mode[aria-pressed="false"]')?.matches(':hover'));
  const hoveredMuted = await inkOn(audienceCard.locator('.muted'));
  assert(hoveredMuted >= 4.5, `under the mouse, 📺 Separate audience window’s grey words read at ${hoveredMuted.toFixed(2)}:1`);
  await page.mouse.move(0, 0);

  const startedAt = await page.evaluate(() => Date.now());
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  // The whole page changed: screen readers are told, and the keys are on the panel (not on <body>).
  const said = () => page.evaluate(() => document.getElementById('live-region')?.dataset.said ?? '');
  const saidHas = (re) => page.waitForFunction((src) => new RegExp(src).test(document.getElementById('live-region')?.dataset.said ?? ''), re.source);
  await saidHas(/Untitled Game has started/);
  assert((await focused()) !== 'BODY', `starting the game says so, and puts the keys on the panel (${await focused()})`);
  // Regions a screen reader can jump between: the stage and the host controls (🚪 Exit).
  const main = page.getByRole('main');
  assert(
    (await main.getByRole('region', { name: 'Stage' }).count()) === 1 &&
      (await main.getByRole('region', { name: 'Host controls' }).getByRole('button', { name: '🚪 Exit' }).count()) === 1,
    'the game screen has a Stage region and a Host controls region (🚪 Exit)',
  );
  // The same after a reload (once the game is stored) and Resume game, Enter picking how it's shown.
  await until(async () => (await stored(page))?.savedAt >= startedAt, { timeout: 10_000, every: 100 });
  await page.reload();
  await page.getByRole('button', { name: 'Resume game' }).click();
  // (The keys go to the one used last a frame after the question shows.)
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  await page.keyboard.press('Enter');
  await saidHas(/Untitled Game resumed/);
  assert((await focused()) !== 'BODY', `Resume game says so too, and puts the keys on the panel (${await focused()})`);
  // The round's intro is said as it goes: the board coming up, then each category by its name once it's on stage (the
  // last one too, though the status line goes straight on to Pick a tile), and never the next one before it is.
  await page.keyboard.press('n');
  await saidHas(/Round intro: the board comes up/);
  assert(true, 'N on the title card: the board coming up is said');
  await saidHas(/Revealing the categories: 0 of \d+/);
  const cats = Number((await said()).match(/0 of (\d+)/)[1]);
  const catHeads = boardIn(page).locator('.header .title');
  const named = [];
  for (let k = 1; k <= cats; k++) {
    await page.keyboard.press('n');
    if (k < cats) {
      await saidHas(new RegExp(`Revealing the categories: ${k} of ${cats}, `));
      named.push((await said()).match(new RegExp(`${k} of ${cats}, (.+?)\\.`))[1]);
    } else {
      await saidHas(/ revealed\./);
      named.push((await said()).match(/(?:^|\. )([^.]+) revealed\./)[1]);
    }
  }
  // (Soft hyphens aside: the stage's long words may break.)
  const onStage = await catHeads.evaluateAll((els) => els.map((e) => e.textContent.replace(/\u00ad/g, '').trim()));
  assert(
    cats > 1 && named.join('|') === onStage.join('|'),
    `each category is named as it's revealed, the last one too (${named.join(', ')}; on stage: ${onStage.join(', ')})`,
  );
  // 📜 Log with nothing in it yet: its note, and no empty list (a screen reader's "list, 0 items" with words in it). The
  // keys go to its ✕, never the Only scores tick.
  await page.keyboard.press('l');
  const emptyLog = logIn(page);
  await emptyLog.getByText('Nothing yet. Scores, moves, tokens and rolls show up here').waitFor();
  assert(
    (await emptyLog.locator('[role="list"]').count()) === 0 && (await page.locator('[role="list"]:not(:has([role="listitem"]))').count()) === 0,
    '📜 Log with nothing yet says so, and has no empty list',
  );
  assert(
    await emptyLog.getByRole('button', { name: 'Close' }).evaluate((b) => b === document.activeElement),
    'opened with nothing in it, the 📜 Log’s keys are on its ✕ (not the Only scores tick)',
  );
  await page.keyboard.press('l');
  await emptyLog.waitFor({ state: 'detached' });
  // P then a player's number, and S, are said.
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  await saidHas(/Player 1 picks next/);
  await page.keyboard.press('s');
  await saidHas(/Standings on screen/);
  await page.keyboard.press('s');
  await saidHas(/Standings off screen/);
  assert(true, 'P, 1 says who picks next, and S whether the standings are on screen');
  assert(
    (await page.getByRole('main').getByRole('heading', { level: 1, name: 'Untitled Game' }).count()) === 1,
    'the stage and host panel are the main part, under a heading with the game’s title',
  );
  await boardTilesIn(boardIn(page)).first().click();
  assert((await focused()).includes('Reveal answer'), 'opening a clue puts the focus on 👁 Reveal answer');
  // The status line is read without its glyphs (⏱️ is the timer's, not words).
  await page.waitForFunction(() => /Answer hidden/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(!(await said()).includes('⏱'), `the status line is read without the timer's ⏱️ (“${await said()}”)`);
  // Screen readers hear an award from the page's polite live region (on the page all along, not mounted with its words).
  const region = page.locator('#live-region');
  await page.keyboard.press('1');
  // (Who's selected, before Enter awards them.)
  await page.waitForFunction(() => /Selected: Player 1/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(true, 'pressing a player’s number says who is selected');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Player 1 \+\$200, now \$200/.test(document.getElementById('live-region')?.dataset.said ?? ''), null, { timeout: 3000 });
  assert(true, `the live region announces the award (“${await region.getAttribute('data-said')}”)`);
  await page.keyboard.press('Escape');
  // A button the keys come back to (a window closed with Esc) is pressed by Enter, as one reached with Tab is (Enter
  // isn't an award there, as it is after a click).
  const rulesBtn = hostPanelIn(page).getByRole('button', { name: '⚖ Rules', exact: true });
  const rulesDlg = page.getByRole('dialog', { name: 'Rules', exact: true });
  await rulesBtn.focus();
  await page.keyboard.press('Enter');
  await rulesDlg.waitFor();
  await page.keyboard.press('Escape');
  await rulesDlg.waitFor({ state: 'detached' });
  assert(await rulesBtn.evaluate((b) => b === document.activeElement), 'Esc on the ⚖ Rules window gives the keys back to ⚖ Rules');
  await page.keyboard.press('Enter');
  await rulesDlg.waitFor();
  assert(true, 'and Enter there opens it again (not “Select a player first”)');
  await page.keyboard.press('Escape');
  await rulesDlg.waitFor({ state: 'detached' });
  // Clicked with the mouse instead, Enter there still awards once Esc gives it the keys back.
  const scoreOf = (i) => playerRowsIn(page).nth(i).locator('.score').innerText();
  const scoreNot = (i, was) => page.waitForFunction(([i, was]) => document.querySelectorAll('.panel .p .score')[i]?.textContent?.trim() !== was, [i, was]);
  await boardIn(page).locator('.tile:not(.used)').first().click();
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('Reveal answer'));
  let was = await scoreOf(0);
  await rulesBtn.click();
  await rulesDlg.waitFor();
  await page.keyboard.press('Escape');
  await rulesDlg.waitFor({ state: 'detached' });
  assert(await rulesBtn.evaluate((b) => b === document.activeElement), '⚖ Rules clicked, then Esc: the keys are back on it');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await scoreNot(0, was);
  assert((await rulesDlg.count()) === 0, 'and 1, Enter award Player 1 there (Enter doesn’t open ⚖ Rules again)');
  // ✔ Right (the green button) reached with the keys: it turns off once pressed, and the keys go to a button near it,
  // but 2, Enter still award (not ▦ Done ▶ board, which would close the clue).
  const awardBtn = giveButtonIn(hostPanelIn(page));
  await page.keyboard.press('1');
  await awardBtn.focus();
  was = await scoreOf(0);
  await page.keyboard.press('Enter');
  await scoreNot(0, was);
  await page.waitForFunction(() => {
    const a = document.activeElement;
    return !!a?.matches('.panel button:not(:disabled)') && !a.matches('[data-award-give]');
  });
  was = await scoreOf(1);
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await scoreNot(1, was);
  assert(
    (await boardIn(page).count()) === 0,
    `✔ Right pressed with Enter: then 2, Enter award Player 2, and the clue stays open (the keys were on ${await focused()})`,
  );
  await page.keyboard.press('Escape');
  await boardIn(page).waitFor();
  // Esc on any of a host-panel question's answers cancels the question (as on its Cancel), and goes no further: during
  // a clue it never closes the clue too.
  const strip = hostPanelIn(page).locator('[data-ask]');
  const exitBtn = hostPanelIn(page).getByRole('button', { name: '🚪 Exit' });
  const usedBefore = await boardIn(page).locator('.tile.used').count();
  await boardIn(page).locator('.tile:not(.used)').first().click();
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('Reveal answer'));
  await exitBtn.click();
  await page.waitForFunction(() => document.activeElement?.textContent === 'Stay');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert((await focused()) === 'Keep & leave', `🚪 Exit's question: Tab twice reaches Keep & leave (${await focused()})`);
  await page.keyboard.press('Escape');
  await strip.waitFor({ state: 'detached' });
  await page.waitForTimeout(300);
  assert(
    (await boardIn(page).count()) === 0 && (await exitBtn.evaluate((b) => b === document.activeElement)),
    'Esc on Keep & leave cancels the question, the keys back on 🚪 Exit, and the clue stays open',
  );
  await page.keyboard.press('Escape');
  await boardIn(page).waitFor();
  assert(
    (await boardIn(page).locator('.tile.used').count()) === usedBefore,
    'and Esc then closes the clue, as before (nothing given, the answer not shown: put back, still to play)',
  );
  await exitBtn.click();
  await page.waitForFunction(() => document.activeElement?.textContent === 'Stay');
  await page.keyboard.press('Tab');
  assert((await focused()) === 'Discard & leave', `on the board, Tab reaches Discard & leave (${await focused()})`);
  await page.keyboard.press('Escape');
  await strip.waitFor({ state: 'detached' });
  assert(await exitBtn.evaluate((b) => b === document.activeElement), 'and Esc there cancels it too');
  const nextRoundBtn = page.locator('.panel .rn > button').last();
  await page.waitForTimeout(450); // (the round buttons ignore clicks right after they appear)
  await nextRoundBtn.click();
  await page.waitForFunction(() => document.activeElement?.textContent === 'Keep playing');
  await page.keyboard.press('Tab');
  assert((await focused()).startsWith('Next: '), `leaving the round early asks, Tab reaching its Next: … ▶ (${await focused()})`);
  await page.keyboard.press('Escape');
  await strip.waitFor({ state: 'detached' });
  assert((await boardIn(page).count()) === 1, 'and Esc there cancels it, the round still on');
  // A player's score button and the box it opens are named for the player.
  const scoreBtn = playerRowsIn(page).first().locator('button.score');
  assert(
    /^Player 1’s score: \$\d+$/.test(await scoreBtn.getAttribute('aria-label')),
    `a player's score button is named for them (${await scoreBtn.getAttribute('aria-label')})`,
  );
  await scoreBtn.focus();
  await page.keyboard.press('Enter');
  const scoreBox = hostPanelIn(page).locator('.score-edit');
  await scoreBox.waitFor();
  assert((await scoreBox.getAttribute('aria-label')) === 'Player 1’s score', 'and the box it opens is named “Player 1’s score”');
  await scoreBox.press('Escape');
  await scoreBox.waitFor({ state: 'detached' });
  // N and Shift+N on the board (no blue button): they say how to pick a tile.
  await hostPanelIn(page).getByRole('button', { name: '⚖ Rules', exact: true }).focus();
  await page.keyboard.press('n');
  await saidHas(/Pick a tile on the board: click it, or Enter on it/);
  assert((await toastsIn(page, { hasText: 'Pick a tile' }).count()) === 1, 'N on the board says how to pick a tile (said and shown)');
  await page.evaluate(() => (document.getElementById('live-region').dataset.said = ''));
  await page.keyboard.press('Shift+N');
  await saidHas(/Pick a tile on the board/);
  assert(true, 'and so does Shift+N');
  // H says whether the controls are hidden.
  await page.keyboard.press('h');
  await saidHas(/Host controls hidden/);
  await page.keyboard.press('h');
  await saidHas(/Host controls shown/);
  assert(true, 'H says the host controls are hidden, then shown');
  // Time's up is said as a part of its own of the status line.
  await boardIn(page).locator('.tile:not(.used)').first().click();
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('Reveal answer'));
  await page.getByLabel('Countdown seconds').fill('1');
  await page.getByLabel('Countdown seconds').press('Enter');
  await saidHas(/Time's up/);
  assert(/ · Time's up\.$/.test(await said()), `“Time's up” comes after a “·” in what's said (“${await said()}”)`);
  await page.keyboard.press('Escape');
  await boardIn(page).waitFor();
  // The tools row's pop-ups close when Tab leaves them and their button, as a click outside does: 🎲 Dice's items, its
  // Roll, then on to 🎡 Wheel with Dice closed. Shift+Tab from a pop-up's first item goes back to its own button, open.
  const tools = toolsRowIn(page);
  const diceDlg = page.getByRole('dialog', { name: 'Dice' });
  await tools.getByRole('button', { name: '🎲 Dice', exact: true }).click();
  await diceDlg.waitFor();
  const inDice = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-label="Dice"], .pop'));
  let tabs = 0;
  for (; tabs < 30 && (await inDice()) && (await focused()) !== '🎡 Wheel'; tabs++) await page.keyboard.press('Tab');
  assert(
    (await focused()) === '🎡 Wheel' && (await diceDlg.count()) === 0 && tabs > 3,
    `Tab through 🎲 Dice's pop-up (${tabs} presses) and on: it closes, the focus on 🎡 Wheel (${await focused()})`,
  );
  // (Its tooltip says its key, as 🎲 Dice's says D.)
  const wheelTitle = await tools.getByRole('button', { name: '🎡 Wheel', exact: true }).getAttribute('title');
  assert(/^W spins the wheel on screen/.test(wheelTitle ?? ''), `🎡 Wheel's tooltip says W spins it (“${wheelTitle}”)`);
  const wheelDlg = page.getByRole('dialog', { name: 'Wheels' });
  await page.keyboard.press('Space');
  await wheelDlg.waitFor();
  await page.keyboard.press('Tab');
  assert(await wheelDlg.evaluate((d) => d.contains(document.activeElement)), `and Space opens 🎡 Wheel, Tab going into it (${await focused()})`);
  await page.keyboard.press('Shift+Tab');
  assert(
    (await focused()) === '🎡 Wheel' && (await wheelDlg.isVisible()),
    `Shift+Tab from its first item goes back to 🎡 Wheel, its pop-up still open (${await focused()})`,
  );
  await page.keyboard.press('Shift+Tab');
  assert((await wheelDlg.count()) === 0, `and Shift+Tab on out of the button closes it (${await focused()})`);
  // Only Tab does: the app moving the focus by itself (a check or an offer coming up, a step's main button) leaves
  // 🤫 Cards open, with what's typed in it.
  const sendDlg = await cardsTool(page).openSend();
  const typedBox = sendDlg.locator('textarea, input[type="text"], input:not([type])').first();
  await typedBox.fill('Half a card');
  await boardTilesIn(page)
    .first()
    .evaluate((t) => /** @type {HTMLElement} */ (t).focus());
  await page.waitForTimeout(100);
  assert(
    (await sendDlg.isVisible()) && (await typedBox.inputValue()) === 'Half a card',
    'the app moving the focus out of 🤫 Cards leaves it open, with what was typed',
  );
  await page.keyboard.press('Escape');
  await sendDlg.waitFor({ state: 'detached' });
  // (A click on what takes no focus, here the pop-up's own edge, keeps it open.)
  await tools.getByRole('button', { name: '🎲 Dice', exact: true }).click();
  await diceDlg.click({ position: { x: 3, y: 3 } });
  assert(await diceDlg.isVisible(), 'a click inside a pop-up, not on a button, keeps it open');
  await page.keyboard.press('Escape');
  await diceDlg.waitFor({ state: 'detached' });
  // One window: ?, 📜 Log, ⚖ Rules, 🔊 Sound and 👥 Players open in the host panel's own box, scrolling there, and the
  // stage viewers see keeps its size (the panel doesn't grow for them; playcopies.mjs checks 🗜 Make smaller).
  const stageH = () => stageBoxIn(page).evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const boardH = await stageH();
  const panelBox = await page.locator('.play > .panel').boundingBox();
  const inPanel = [];
  /** The number keys' range, as ⚖ Rules and 👥 Players each say it. */
  const keysRange = {};
  for (const [what, open, box] of [
    ['?', () => page.keyboard.press('?'), page.getByRole('dialog', { name: 'Keyboard shortcuts' })],
    ['📜 Log', () => page.keyboard.press('l'), logIn(page)],
    ['⚖ Rules', () => rulesBtn.click(), rulesDlg],
    ['🔊 Sound', () => hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click(), page.getByRole('dialog', { name: 'Sound', exact: true })],
    ['👥 Players', () => page.getByRole('button', { name: '👥 Players' }).click(), page.getByRole('dialog', { name: 'Players' })],
  ]) {
    await open();
    await box.waitFor();
    await page.waitForTimeout(300);
    const r = await box.boundingBox();
    inPanel.push(`${what} ${await stageH()}px, top ${Math.round(r.y)}`);
    assert(
      (await stageH()) === boardH && r.y >= panelBox.y - 1 && r.y + r.height <= 720 + 1,
      `one window, ${what} open: the stage keeps its size (${boardH}px) and the window is in the panel (${inPanel.at(-1)}, the panel from ${Math.round(panelBox.y)})`,
    );
    if (what === '⚖ Rules') keysRange.rules = /the number keys (1–\d+)/.exec(await box.innerText())?.[1];
    if (what === '👥 Players') {
      // (One game, one range: the Players note on reordering says the keys ⚖ Rules › Most players says.)
      keysRange.players = /reordering changes the number keys \((1–\d+)/.exec(await box.innerText())?.[1];
      assert(keysRange.rules && keysRange.players === keysRange.rules, `👥 Players and ⚖ Rules give the same number keys (${JSON.stringify(keysRange)})`);
      break;
    }
    await page.keyboard.press('Escape');
    await box.waitFor({ state: 'detached' });
    await page.waitForFunction((h) => Math.round(document.querySelector('.stage-box').getBoundingClientRect().height) === h, boardH);
  }
  const playersDlg = page.getByRole('dialog', { name: 'Players' });
  const ariaFocused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? 'BODY');
  const rowNames = () => playersDlg.locator('input.name').evaluateAll((els) => els.map((e) => e.value).join());
  // Each row's score chip: its ✎ is named with the player and their score, and asks right there, named by its question,
  // with a Score box and ✎ Set (Cancel puts the chip back).
  const scoreSet = playersDlg.getByRole('button', { name: /^Player 1’s score: .+\. ✎ Set$/ });
  assert(
    (await scoreSet.count()) === 1,
    `👥 Players mid-game: Player 1’s score chip has its ✎ named for a screen reader (${await scoreSet.getAttribute('aria-label')})`,
  );
  await scoreSet.click();
  const scoreAsk = playersDlg.getByRole('group', { name: 'Player 1’s score:' });
  await scoreAsk.waitFor();
  assert(
    (await scoreAsk.getByRole('textbox', { name: 'Score' }).count()) === 1 &&
      (await scoreAsk.getByRole('button').allInnerTexts()).map((t) => t.trim()).join(' | ') === 'Cancel | ✎ Set',
    'its ✎ asks under the row: a group named “Player 1’s score:”, a Score box, Cancel then ✎ Set',
  );
  await scoreAsk.getByRole('button', { name: 'Cancel' }).click();
  await scoreAsk.waitFor({ state: 'detached' });
  await scoreSet.waitFor();
  await playersDlg
    .getByRole('button', { name: /^Remove / })
    .first()
    .click();
  const removeAsk = await playersDlg.locator('.ask button').allInnerTexts();
  assert(
    (await focused()) === 'Keep' && removeAsk.join(' | ') === 'Keep | Remove',
    `removing a player mid-game asks with the focus on Keep, before Remove, as every ask puts the safe answer first (${removeAsk.join(' | ')})`,
  );
  await playersDlg.getByRole('button', { name: 'Keep' }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Remove Player 1');
  assert(true, 'Keep gives the keys back to that player’s −');
  // ▼ with the keyboard: the keys stay on the moved row's arrow (the other one at the end), so Enter moves it again.
  const unmoved = await rowNames();
  await playersDlg.getByRole('button', { name: 'Move Player 1 down' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /^Move Player 1 (down|up)$/.test(document.activeElement?.getAttribute('aria-label') ?? ''));
  const once = await rowNames();
  assert(once !== unmoved, `▼ moves the player, and the keys stay on their arrow (${await ariaFocused()})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((was) => [...document.querySelectorAll('[role="dialog"] input.name')].map((e) => e.value).join() !== was, once);
  assert(/^Move Player 1 (down|up)$/.test(await ariaFocused()), 'and a second Enter moves them again');
  // Removed, the keys go to the next row's −; restored, to theirs.
  await playersDlg.getByRole('button', { name: 'Remove Player 1' }).click();
  await playersDlg.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('[role="dialog"] button.del, [role="dialog"] button.add'));
  assert(true, `a player removed mid-game: the keys go on from the next row (${await focused()})`);
  await playersDlg.getByRole('button', { name: '↩ Restore' }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Remove Player 1');
  assert(true, 'and ↩ Restore puts them on that player’s −');
  await playersDlg.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Exit/ }).click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await page.getByRole('button', { name: 'Resume game' }).waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('.editor button.play'));
  assert(true, 'leaving the game puts the keys on ▶ Play (not on the page)');
  // (Discard on the line over the editor asks in the app.)
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  const ask = page.getByRole('alertdialog');
  await ask.waitFor();
  assert((await ask.getAttribute('aria-modal')) === 'true', 'an in-app question is aria-modal');
  assert(
    (await ask.innerText()).includes('Its scores and used tiles are deleted') && (await focused()) === 'Keep',
    'Discarding a saved game asks in the app, the focus on “Keep”',
  );
  const askFoot = await footer(ask);
  assert(
    askFoot.visual.join('|') === 'Keep|Discard' && askFoot.dom[0] === 'Keep',
    `its safe answer is on the left, the answer rightmost (${askFoot.visual.join(' · ')})`,
  );
  assert((await ask.getByRole('heading', { name: /^Discard the saved game .*\?$/ }).count()) === 1, 'and its question is its title');
  await page.keyboard.press('Escape');
  assert((await ask.count()) === 0 && (await page.getByRole('button', { name: 'Resume game' }).isVisible()), 'Esc keeps the saved game');
  assert(dialogs.length === 0, `no browser dialog anywhere (${dialogs.join(' | ')})`);

  // ---------- Reduce motion on stream ----------
  await more.click();
  await page.getByRole('menuitem', { name: '⚙ Settings' }).click();
  // (The computer asking for less motion ticks nothing: a line under the box says the stage still moves.)
  const osMotion = page.getByRole('dialog', { name: 'Settings' }).locator('[data-os-motion]');
  assert((await osMotion.count()) === 0, 'Settings: no motion line while the computer asks for nothing');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await osMotion.waitFor();
  assert(
    !(await page.getByRole('dialog', { name: 'Settings' }).getByLabel('Reduce motion on stream').isChecked()) &&
      !(await page.evaluate(() => document.documentElement.classList.contains('reduce-stream'))) &&
      (await osMotion.innerText()).startsWith('Your computer asks for less motion, but the stage'),
    `the computer asking for less motion leaves Reduce motion on stream off, a line under it saying so (${await osMotion.innerText()})`,
  );
  await page.getByRole('dialog', { name: 'Settings' }).getByText('Reduce motion on stream').click();
  await osMotion.waitFor({ state: 'detached' });
  await page.emulateMedia({ reducedMotion: null });
  assert(await page.evaluate(() => document.documentElement.classList.contains('reduce-stream')), '“Reduce motion on stream” calms the stage');
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Done' }).click();
  const motion = await page.evaluate(() => JSON.parse(localStorage.getItem('jb.prefs')).reduceMotion);
  assert(motion === true, 'and is remembered');

  // ---------- The header at 150% zoom (912 px: a 1366 laptop; 853 px: 1280) ----------
  /** The header's overflow, ▶ Play's and ❔ Help's right edges, and how many lines its buttons take. */
  const headerFit = () =>
    page.evaluate(async () => {
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const h = document.querySelector('header');
      const buttons = [...h.querySelectorAll('button')];
      const right = (name) => buttons.find((b) => (b.getAttribute('aria-label') ?? b.textContent).startsWith(name)).getBoundingClientRect().right;
      return {
        over: h.scrollWidth - h.clientWidth,
        play: right('▶ Play'),
        help: right('Help'),
        lines: new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top))).size,
      };
    });
  await page.setViewportSize({ width: 912, height: 513 });
  const fit912 = await headerFit();
  assert(
    fit912.over <= 0 && fit912.lines === 1 && fit912.play <= 912 && fit912.help <= 912,
    `at 912px the header is one line, ❔ Help and ▶ Play in it (${JSON.stringify(fit912)})`,
  );
  await page.setViewportSize({ width: 853, height: 480 });
  const fit = await headerFit();
  assert(fit.over <= 0 && fit.play <= 853 && fit.help <= 853, `at 150% zoom (853px) the header fits and ❔ Help and ▶ Play show (${JSON.stringify(fit)})`);
  // Wrapped (a tablet), 🔍 ❔ ⋯ ▶ Play stay together at the right end of their line, as on one line: the browser's note
  // gives way first, never moving into their place.
  for (const w of [900, 820, 760]) {
    await page.setViewportSize({ width: w, height: 700 });
    const ends = await page.evaluate(async () => {
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const h = document.querySelector('.editor > header');
      const edge = h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight);
      const named = (n) =>
        [...h.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent.trim()).startsWith(n)).getBoundingClientRect();
      const [find, help, more, play] = ['Find', 'Help', 'More', '▶ Play'].map(named);
      const note = h.querySelector('.autosave').getBoundingClientRect();
      return {
        lines: new Set([find, help, more, play].map((r) => Math.round(r.top))).size,
        gap: Math.round(edge - play.right),
        order: find.left < help.left && help.left < more.left && more.left < play.left,
        noteRight: Math.round(note.right),
        findLeft: Math.round(find.left),
        noteTop: Math.round(note.top),
        playTop: Math.round(play.top),
      };
    });
    assert(
      ends.lines === 1 && ends.gap === 0 && ends.order && (ends.noteTop !== ends.playTop || ends.noteRight <= ends.findLeft),
      `at ${w}px 🔍 ❔ ⋯ ▶ Play are together at the header's right, ▶ Play last (${JSON.stringify(ends)})`,
    );
  }

  // ---------- 200% zoom on a laptop (720 CSS px): the header wraps, nothing runs off the side ----------
  await page.setViewportSize({ width: 720, height: 450 });
  await page.waitForTimeout(150);
  const fit720 = await page.evaluate(() => {
    const h = document.querySelector('header');
    const right = Math.max(...[...h.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect().right));
    const play = [...h.querySelectorAll('button')].find((b) => b.textContent.includes('Play')).getBoundingClientRect();
    return { over: h.scrollWidth - h.clientWidth, right, page: document.documentElement.scrollWidth, playRight: play.right };
  });
  assert(
    fit720.over <= 0 && fit720.right <= 720 && fit720.page <= 720 && fit720.playRight <= 720,
    `at 200% zoom (720px) every header button is on screen and the page doesn’t scroll sideways (${JSON.stringify(fit720)})`,
  );
  // (640×360, as 1280×720 at 200%: the round list, a bar across the top, keeps to 30% of the height and scrolls.)
  await page.setViewportSize({ width: 640, height: 360 });
  const navH = await page.locator('.editor nav').evaluate(async (n) => {
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return { h: Math.round(n.getBoundingClientRect().height), all: n.scrollHeight };
  });
  assert(navH.h <= 108, `at 200% zoom (640×360) the round list takes at most 30% of the height (${navH.h}px of ${navH.all}px)`);
  await page.setViewportSize({ width: 1280, height: 720 });

  // ---------- The keys after a move, a menu left with Tab, and New ----------
  const saidNow = () => page.evaluate(() => document.getElementById('live-region')?.dataset.said ?? '');
  await roundTabsIn(page).first().click();
  assert(
    (await page.getByRole('group', { name: /^Board: arrow keys move between tiles/ }).count()) === 1,
    'the board’s tiles are a group whose name says how the keys reach them',
  );
  await page.locator('.cat textarea').first().fill('Animals');
  await page.getByRole('button', { name: 'More for category 1: Animals' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: /Move right/ }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'More for category 2: Animals');
  assert(true, '⋯ → ▶ Move right: the keys stay on that category’s ⋯ (not the page)');
  await saidHas(/“Animals” moved to column 2 of/);
  assert(true, `and the move is said (“${await saidNow()}”)`);
  await page.keyboard.press('Enter');
  await page.locator('.cm').waitFor();
  await page.keyboard.press('Shift+Tab');
  await page.locator('.cm').waitFor({ state: 'detached' });
  assert((await focused()) === 'More for category 2: Animals', 'Shift+Tab out of an open ⋯ menu closes it, the keys back on its ⋯');
  const nameBox = page.locator('.cat textarea').nth(1);
  await nameBox.focus();
  await page.keyboard.type('!');
  assert((await nameBox.inputValue()) === 'Animals!', 'and typing in a category name works again');
  await page.getByRole('button', { name: /New/ }).first().click();
  const startNew = page.getByRole('dialog', { name: /Start a new game/ }).getByRole('button', { name: 'Start new anyway' });
  await startNew.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !!document.activeElement?.matches('.first-round .sample'));
  assert(true, 'New → Start new anyway: the keys go to the new game’s first screen (not the page)');
  await saidHas(/Started a new game/);
  assert(true, `and it’s said (“${await saidNow()}”)`);

  // ---------- What's on stream is said: the question as it shows, the answer once it's revealed ----------
  {
    const text = (id, t, more = {}) => ({
      id,
      kind: 'text',
      text: t,
      x: 160,
      y: 340,
      w: 1600,
      h: 400,
      rotation: 0,
      opacity: 1,
      zIndex: 1,
      font: 'Arial',
      size: 72,
      weight: 700,
      italic: false,
      underline: false,
      uppercase: false,
      color: '#fff',
      align: 'center',
      vAlign: 'middle',
      lineHeight: 1.2,
      letterSpacing: 0,
      autoFit: true,
      ...more,
    });
    const slide = (id, t, more = []) => ({ background: { color: '#0a1a6b' }, elements: [text(id, t), ...more] });
    const clue = (id, q, a, more = {}) => ({
      id,
      value: null,
      type: 'standard',
      questionSlide: slide(`q${id}`, q, [text(`s${id}`, 'Psst: host only', { y: 800, secret: true })]),
      answerSlide: slide(`a${id}`, a),
      ...more,
    });
    const said = {
      id: 'g_said',
      version: 2,
      title: 'Said Night',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: true,
        defaultTimerSeconds: 15,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: false,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
        maxPlayers: 8,
      },
      players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i], startScore: 0 })),
      rounds: [
        {
          id: 'r_board',
          name: 'Jeopardy!',
          mode: 'board',
          values: [200, 400],
          dailyDoubleCount: 0,
          categories: [
            {
              id: 'cat0',
              title: 'Memes',
              clues: [
                clue('c0', '“Never gonna give you up” is the song of this prank', 'Rickroll'),
                clue('c1', 'A Daily Double question', 'Its answer', { type: 'dailyDouble' }),
              ],
            },
          ],
        },
      ],
      media: [],
      audio: {},
      theme: {},
      wheels: [],
      dice: [],
      statFields: [],
      items: [],
    };
    const saidFile = resultsPath('a11y-said.json');
    writeFileSync(saidFile, JSON.stringify(said));
    const sc = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await returningHost(sc);
    const sp = await sc.newPage();
    sp.on('pageerror', (e) => errors.push(`[said] ${e.message}`));
    await sp.goto(pathToFileURL(file).href);
    await openGameFile(sp, saidFile);
    await sp.getByText(/^Opened “/).waitFor();
    await sp.getByRole('button', { name: '▶ Play' }).click();
    await sp.getByRole('button', { name: 'Start game ▶' }).click();
    await sp.getByRole('button', { name: 'Skip intro' }).click();
    const spoken = [];
    await sp.exposeFunction('heard', (t) => spoken.push(t));
    await sp.evaluate(() => {
      const r = document.getElementById('live-region');
      new MutationObserver(() => window.heard(r.dataset.said ?? '')).observe(r, { attributes: true, attributeFilter: ['data-said'] });
    });
    const heardHas = (words) => sp.waitForFunction((w) => (document.getElementById('live-region')?.dataset.said ?? '').includes(w), words, { timeout: 4000 });
    // A Daily Double: nothing of its question while its splash is up (a moment past when it would be said).
    await boardIn(stageBoxIn(sp)).locator('.tile[data-clue="c1"]').click();
    await stageBoxIn(sp).locator('.dd').waitFor();
    await sp.waitForTimeout(1500);
    assert(
      !spoken.some((t) => t.includes('Daily Double question')),
      `a Daily Double's splash: its question isn't said before it shows (${JSON.stringify(spoken)})`,
    );
    await sp.keyboard.press('Escape');
    await boardIn(stageBoxIn(sp)).waitFor();
    // A clue: its question as it shows (after its name), never its answer nor the host's secret words; its answer after R.
    await boardIn(stageBoxIn(sp)).locator('.tile[data-clue="c0"]').click();
    await heardHas('“Never gonna give you up” is the song of this prank.');
    await sp.waitForTimeout(700);
    assert(
      spoken.some((t) =>
        /Memes \$200 · Answer hidden \(one window: check your 🖨 answer key\)\. “Never gonna give you up” is the song of this prank\./.test(t),
      ) && !spoken.some((t) => /Rickroll|Psst/.test(t)),
      `opening a clue says its question, after its name (“${spoken.at(-1)}”), never its answer nor a secret text box`,
    );
    await sp.keyboard.press('r');
    await heardHas('Rickroll.');
    assert(true, `R says the answer as it goes on stream (“${spoken.at(-1)}”)`);
    await sc.close();
  }

  // ---------- Windows High Contrast (forced colors): the selected and pressed states still show ----------
  const fc = await browser.newContext({ viewport: { width: 1280, height: 720 }, forcedColors: 'active' });
  const hc = await fc.newPage();
  hc.on('pageerror', (e) => errors.push(`[forced colors] ${e.message}`));
  await hc.goto(pathToFileURL(file).href);
  await addClassicRounds(hc);
  // (And no hover, as on a touch screen: the buttons a row shows when pointed at show anyway, so a tap never presses
  // one unseen. 🕘 History's Go there › here, 📜 Log's ↶ Undo to here in play.)
  const noHover = await fc.newCDPSession(hc);
  await noHover.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await hc.locator('nav > button', { hasText: '🕘 History' }).click();
  const goThere = hc.locator('main .list .hr:not(.current) .gobtn').first();
  assert(
    (await goThere.evaluate((b) => getComputedStyle(b).visibility)) === 'visible',
    'on a screen without hover, 🕘 History’s Go there › shows on every row',
  );
  await hc.getByRole('button', { name: '🎨 Theme' }).click();
  const outlined = (loc) =>
    loc.evaluate((e) => {
      const cs = getComputedStyle(e);
      return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    });
  const chosen = hc.locator('.preset[aria-pressed="true"]');
  const other = hc.locator('.preset[aria-pressed="false"]').first();
  assert((await outlined(chosen)) && !(await outlined(other)), 'with forced colors, the chosen theme preset is outlined (the others aren’t)');
  const swatches = await hc.locator('.preset .sw').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
  assert(new Set(swatches).size > 1, `and the preset cards keep their own colors (${swatches.join(' | ')})`);
  // (The PC's animations off too: app.css then gives every move 1ms, which a pop-up being placed must not take.)
  await hc.emulateMedia({ reducedMotion: 'reduce' });
  const hcValues = hc.getByLabel('Values', { exact: true });
  await hcValues.click();
  const hcPicker = hc.getByRole('dialog', { name: 'Color picker: Values' });
  const hcSquare = hcPicker.getByRole('slider', { name: 'Saturation and brightness' });
  await hcSquare.waitFor();
  assert(
    (await outlined(hcPicker.getByRole('button', { name: 'Hex', exact: true }))) &&
      !(await outlined(hcPicker.getByRole('button', { name: 'RGB', exact: true }))) &&
      (await hcSquare.evaluate((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 204, 0)')),
    'and the color picker outlines Hex, the one in use (not RGB), and its square keeps its colors',
  );
  const [pickerX, boxX] = [(await hcPicker.boundingBox()).x, (await hcValues.boundingBox()).x];
  assert(Math.abs(pickerX - boxX) < 1, `with the PC's animations off, the picker opens lined up with its box (at ${pickerX}, the box at ${boxX})`);
  await hc.keyboard.press('Escape');
  await hcPicker.waitFor({ state: 'detached' });
  await hc.emulateMedia({ reducedMotion: null });
  await hc.getByRole('button', { name: '▶ Play' }).click();
  await hc.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await hc.getByRole('button', { name: '＋ Add player' }).click();
  await hc.getByRole('button', { name: '＋ Add player' }).click();
  await hc.getByRole('button', { name: 'Start game ▶' }).click();
  await hc.getByRole('button', { name: 'Skip intro' }).click();
  // What viewers see follows the game's theme, not the host's display: a board tile keeps the theme's color.
  const [tileBg, themeBg] = await hc
    .locator('.stage .tile')
    .first()
    .evaluate((e) => {
      const cs = getComputedStyle(e);
      const c = document.createElement('canvas').getContext('2d');
      const norm = (v) => ((c.fillStyle = '#000'), (c.fillStyle = v), c.fillStyle);
      return [norm(cs.backgroundColor), norm(cs.getPropertyValue('--tile-bg').trim() || cs.getPropertyValue('--tile').trim())];
    });
  assert(tileBg === themeBg, `with forced colors, a board tile on stage keeps the theme's color (${tileBg}, the theme's ${themeBg})`);
  await hc.keyboard.press('1');
  const sel = hostPanelIn(hc).locator('.p.on');
  assert(
    (await sel.count()) === 1 && (await outlined(sel)) && !(await outlined(hostPanelIn(hc).locator('.p:not(.on)').first())),
    'and a selected player in the host panel is outlined',
  );
  // (Two steps: the older one has ↶ Undo to here.)
  for (const who of ['2', '1']) {
    await hc.keyboard.press('p');
    await hc.keyboard.press(who);
  }
  await hc.keyboard.press('l');
  const backHere = logRowsIn(logIn(hc)).getByRole('button', { name: '↶ Undo to here' }).first();
  assert(
    (await backHere.evaluate((b) => getComputedStyle(/** @type {Element} */ (b.parentElement)).opacity)) === '1',
    'and 📜 Log’s ↶ Undo to here shows on its rows',
  );
  await fc.close();

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
  console.log('a11y: all passed');
} catch (e) {
  console.error(e);
  await failureShots('a11y', page);
  process.exitCode = 1;
} finally {
  await browser.close();
}
