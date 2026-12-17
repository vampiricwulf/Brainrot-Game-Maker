// Board game rounds: build a board (a loop with a fork, a Start bonus, an off-board zone), then play it: roll, move,
// pick the way at the fork, pass Start, take turns, send someone to the Shadow Realm, undo; a reload keeps a roll. The
// editor shows a backdrop or zone with its background reset in the color viewers see. A zone's card (📍 Spaces…, its
// label, the notes row) and its buttons, on its card and in the turn box on the turn of the player in it.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  failureShots,
  addClassicRounds,
  answerReplace,
  anyway,
  checkItem,
  dragBy,
  goOnCheck,
  mainButton,
  mainLabel,
  notYet,
  menuLines,
  openGameFile,
  openMenu,
  playWithPlayers,
  png,
  quick,
  leaveAnswer,
  startNewGame,
  stepButton,
  assert,
  assertEq,
  giveButtonIn,
  launchChromium,
  logIn,
  section,
  confirmStrip,
  hostPanelIn,
  roundTabsIn,
  stageBoxIn,
  statusLineIn,
  toastsIn,
  resultsPath,
  keepAndLeave,
  until,
  sleep,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const toast = () => toastsIn(page).innerText();
// The editor's board: its spaces are buttons named after them.
const spaces = page.locator('.canvas [data-space]');
const space = (name) => page.locator('.canvas').getByRole('button', { name, exact: true });
const pieceOn = async (name) =>
  page.evaluate((n) => {
    const t = document.querySelector(`.stage .on-board[data-player="${n}"]`);
    return t ? { x: parseFloat(t.style.left), y: parseFloat(t.style.top) } : null;
  }, name);

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Board game/ }).click();
  assert((await spaces.count()) === 12, 'a new board has a loop of 12 spaces');
  // A new board game's spaces act by themselves (HOST-UX-SPEC 3.3, boardturn.mjs plays that): this file plays the
  // confirming path, a board game's as one made before the rule has it, so the tick goes off.
  const selfRun = page.locator('[data-self-run]');
  assert(await selfRun.isChecked(), 'its Spaces act by themselves is on');
  await selfRun.uncheck();
  // Space names are hidden from viewers by default: the editor shows them all, dimmed.
  assert((await page.locator('.canvas .label[data-name-hidden]').count()) === 12, 'its names are hidden from viewers by default (dimmed in the editor)');
  // Ctrl+click adds a space (a plain click only deselects); Delete removes the selected one; right-click has both.
  const canvasBox = await page.locator('.canvas-box').boundingBox();
  await page.mouse.click(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.5);
  assert((await spaces.count()) === 12, 'a plain click on the board adds nothing');
  await page.keyboard.down('Control');
  await page.mouse.click(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.5);
  await page.keyboard.up('Control');
  assert((await spaces.count()) === 13, 'Ctrl+click adds a space');
  await page.keyboard.press('Delete');
  assert((await spaces.count()) === 12, 'Delete removes the selected space');
  await space('Space 5').click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '＋ Add a space after it' }).click();
  assert((await spaces.count()) === 13, 'right-click a space: add a space after it');
  await space('Space 13').click({ button: 'right' });
  {
    // The editors' one order: what it can do (🏁 Make it the start), Make it a…, Rename · Duplicate · Copy · Paste,
    // ＋ Add, then 🗑 Delete space last.
    const order = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
    const at = (x) => order.findIndex((t) => t.startsWith(x));
    const want = [
      '🔗 Connect to…',
      '🏁 Make it the start',
      '✎ Rename',
      '⧉ Duplicate space',
      '📋 Copy space',
      '📋 Paste',
      '＋ Add a space after it',
      '🗑 Delete space',
    ].map(at);
    assert(
      want.every((n, i) => n >= 0 && (i === 0 || n > want[i - 1])) && order.at(-1).startsWith('🗑 Delete space'),
      `a space's menu goes in the one order (${order.join(' | ')})`,
    );
  }
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Delete space' }).click();
  assert((await spaces.count()) === 12, 'and delete it');
  // ＋ Add space on the board's tools row: a space after the selected one, selected to set up; its actions are right
  // under its name, 🗑 Delete space apart at the row's end.
  await space('Space 5').click();
  await page.locator('[data-add-space]').click();
  const acts = page.locator('.side [data-space-actions]');
  await acts.waitFor();
  const actNames = (await acts.getByRole('button').allInnerTexts()).map((t) => t.trim());
  const [nameAt, actsAt, kindAt] = await Promise.all([
    page.getByLabel('Space name').boundingBox(),
    acts.boundingBox(),
    page.locator('.side [data-space-kind]').boundingBox(),
  ]);
  assert(
    (await spaces.count()) === 13 &&
      (await page.getByLabel('Space name').inputValue()) === 'Space 13' &&
      (await page.locator('.side [data-leads]').innerText()).includes('← Space 5') &&
      JSON.stringify(actNames) === JSON.stringify(['🏁 Make it the start', '＋ Add a space after it', '⧉ Duplicate', '🗑 Delete space']) &&
      actsAt.y > nameAt.y &&
      actsAt.y < kindAt.y,
    `＋ Add space adds one after the selected space, selected, its actions under its name (${actNames.join(' | ')})`,
  );
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.canvas [data-space]').length === 12, null, { timeout: 3000 }).catch(() => {});
  assert((await spaces.count()) === 12, 'and Undo takes it back');
  // A fork: Space 3 can also go straight to Space 7.
  await space('Space 3').click();
  await page.getByRole('button', { name: '🔗 Connect to…' }).click();
  await space('Space 7').click();
  assert((await page.locator('.side').innerText()).includes('A fork'), 'linking a second way makes a fork');
  assert((await page.locator('.side').getByRole('button', { name: '🗑 Delete space' }).count()) === 1, 'the space card’s Delete space has its 🗑');
  // Both ways: one line with an arrow at each end.
  const arrowsBefore = await page.locator('.canvas line[marker-start]').count();
  await space('Space 2').click();
  await page.getByRole('button', { name: 'Both ways with Space 3' }).click();
  assert((await page.locator('.side').innerText()).includes('↔ Space 3'), 'a link can be made both ways');
  assert((await page.locator('.canvas line[marker-start]').count()) === arrowsBefore + 1, 'a two-way link is drawn with arrows at both ends');
  await page.getByRole('button', { name: 'Both ways with Space 3' }).click();
  assert((await page.locator('.canvas line[marker-start]').count()) === arrowsBefore, 'and back to one way');
  // The gestures of ✎ Edit board in play: double-click adds a space, a click on a link picks it, Delete disconnects it.
  const undoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  await space('Space 9').click();
  await page.mouse.dblclick(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.62);
  assert((await spaces.count()) === 13 && (await page.getByLabel('Space name').inputValue()) === 'Space 13', 'double-click on the board adds a space');
  assert((await undoTitle()).includes('Added space “Space 13” after “Space 9”'), `after the space selected before, as one named step (${await undoTitle()})`);
  assert((await page.locator('.side [data-leads]').innerText()).includes('From:'), 'its card says where it’s reached from');
  await page.getByLabel('Connect Space 13 to', { exact: true }).selectOption({ label: 'Space 2' });
  assert((await undoTitle()).includes('Connected Space 13 → Space 2'), `→ Connect to a space… connects it, named as in play (${await undoTitle()})`);
  await page.getByRole('button', { name: 'Disconnect Space 13 from Space 2' }).click();
  assert((await undoTitle()).includes('Disconnected Space 13 → Space 2'), 'and its ✂ disconnects it');
  const hit = await page
    .locator('.canvas line.hit')
    .first()
    .evaluate((e) => [e.getAttribute('data-link'), +e.getAttribute('x1'), +e.getAttribute('y1'), +e.getAttribute('x2'), +e.getAttribute('y2')]);
  const k = canvasBox.width / 1920;
  await page.mouse.click(canvasBox.x + ((hit[1] + hit[3]) / 2) * k, canvasBox.y + ((hit[2] + hit[4]) / 2) * k);
  assert((await page.locator('[data-picked-link]').getAttribute('data-picked-link')) === hit[0], 'a click on a link picks it');
  assert(await page.locator('.side [data-edit-link]').isVisible(), 'and its card shows beside the board');
  const linksBefore = await page.locator('.canvas line.hit').count();
  await page.keyboard.press('Delete');
  assert(
    (await page.locator('.canvas line.hit').count()) === linksBefore - 1 && (await page.locator('[data-picked-link]').count()) === 0,
    'Delete disconnects the picked link',
  );
  assert((await page.locator('.history-notice').innerText()).startsWith('Disconnected'), 'with a note that offers Undo');
  await page.locator('.history-notice').getByRole('button', { name: '↶ Undo' }).click();
  await space('Space 13').dblclick();
  await page.keyboard.type('Detour');
  assert((await page.getByLabel('Space name').inputValue()) === 'Detour', 'double-click on a space renames it');
  await space('Detour').click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗑 Delete space' }).click();
  assert((await spaces.count()) === 12, 'and it can go again');
  // A space with a picture moves when dragged by its picture (the picture never drags off on its own).
  await space('Space 4').click();
  const iconFile = page.waitForEvent('filechooser');
  await page.locator('.side').getByRole('button', { name: /Icon$/ }).click();
  await page.getByRole('button', { name: '⬆ Upload image file…' }).click();
  await (await iconFile).setFiles({ name: 'icon.png', mimeType: 'image/png', buffer: png(200, 40, 40) });
  const iconImg = space('Space 4').locator('img');
  await iconImg.waitFor();
  assert(
    await page.locator('.side').getByRole('button', { name: '⌫ Take off icon' }).isVisible(),
    'the picture icon is taken off with a button named as an action',
  );
  const iconAt = await space('Space 4').boundingBox();
  await dragBy(page, iconImg, { x: iconAt.x + iconAt.width / 2 + 80, y: iconAt.y + iconAt.height / 2 + 60 });
  const iconTo = await space('Space 4').boundingBox();
  assert(
    iconTo.x - iconAt.x > 40 && iconTo.y - iconAt.y > 30,
    `a space is dragged by its picture (${Math.round(iconAt.x)},${Math.round(iconAt.y)} → ${Math.round(iconTo.x)},${Math.round(iconTo.y)})`,
  );
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await space('Space 4').locator('img').waitFor({ state: 'detached' });

  // Every arrowhead clears the name under the space it points at (11 → 12 and 12 → Start came in from below, under it).
  const hiddenHeads = () =>
    page.evaluate(() => {
      const labels = [...document.querySelectorAll('.canvas .label')].map((l) => l.getBoundingClientRect());
      return [...document.querySelectorAll('.canvas line.link')].filter((line) => {
        const svg = line.ownerSVGElement;
        const p = svg.createSVGPoint();
        p.x = +line.getAttribute('x2');
        p.y = +line.getAttribute('y2');
        const s = p.matrixTransform(line.getScreenCTM());
        return labels.some((r) => s.x > r.left && s.x < r.right && s.y > r.top && s.y < r.bottom);
      }).length;
    });
  assert((await hiddenHeads()) === 0, 'no arrowhead is hidden under a space’s name');
  // The two lists of buttons say which is which.
  await space('Space 6').click();
  // The space just clicked (focused by the mouse) shows its dashed selection ring.
  const selRing = await space('Space 6').evaluate((el) => [document.activeElement === el, el.classList.contains('sel'), getComputedStyle(el).outlineStyle]);
  assert(selRing[0] && selRing[1] && selRing[2] === 'dashed', `the clicked space shows it is selected (${selRing.join(', ')})`);
  const addLabels = await page
    .locator('.side .actions')
    .getByRole('button', { name: /＋ Add button/ })
    .allInnerTexts();
  assert(
    addLabels.join('|') === '＋ Add button (when passed)|＋ Add button (when landed on)',
    `the space’s two ＋ Add buttons say which they are (${addLabels.join(' | ')})`,
  );
  // Make it a…: a kind of space fills in its landing buttons, its color and an emoji in it.
  await space('Space 6').click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '⏭ Skip a turn' }).click();
  assert((await undoTitle()).includes('Made “Space 6” a Skip a turn space'), `right-click → Make it a… ⏭ Skip a turn is one named step (${await undoTitle()})`);
  assert(
    (await page.getByLabel('Space name').inputValue()) === 'Skip a turn' && (await space('Skip a turn').locator('.mark').innerText()) === '⏭',
    'it takes the kind’s name and shows ⏭ in its circle',
  );
  assert(
    (await page.locator('.side [data-show-name]').isChecked()) &&
      (await page.locator('.canvas .label:not([data-name-hidden])').allInnerTexts()).includes('Skip a turn'),
    'and its name shows on the board (“Show name on the board” ticked): viewers can tell what it is',
  );
  assert((await page.locator('.side [data-space-kind]').inputValue()) === 'skip', 'its card’s Make it a… box says which kind it is');
  assert((await page.locator('.side .actions').nth(1).innerText()).includes('Skip'), 'and skipping a turn is its landing button');
  // A space's buttons are for whoever landed there (or passes it): the host isn't asked who.
  const askOption = (list) => page.locator('.side .actions').nth(list).getByLabel('Who').first().locator('option[value="ask"]').innerText();
  assert(
    (await askOption(1)) === 'Whoever landed there',
    `a landing button's Who box says “Whoever landed there”, not “Host picks who” (${await askOption(1)})`,
  );
  await space('Space 8').click();
  await page.locator('.side [data-space-kind]').selectOption('shop');
  assert((await space('Shop').locator('.mark').innerText()) === '🛒', 'Make it a… 🛒 Shop in the space’s card');
  assert((await page.locator('.side [data-space-kind]').inputValue()) === 'shop', 'and the box shows 🛒 Shop now');
  const shopPicked = await page.locator('.side .actions').nth(1).getByLabel('Shop', { exact: true }).locator('option:checked').innerText();
  assert(/^Shop \d/.test(shopPicked), `with no shop in the game, it makes one to open (${shopPicked})`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame-kinds.png` });
  // ⑂ Add a fork here: a second way on, beside the first.
  await space('Space 4').click();
  await page.locator('.side').getByRole('button', { name: '⑂ Add a fork here' }).click();
  assert((await spaces.count()) === 13 && (await page.getByLabel('Space name').inputValue()) === 'Space 13', '⑂ Add a fork here adds a space, picked');
  assert(
    (await page.locator('.side [data-leads]').innerText()).includes('→ Space 6') ||
      (await page.locator('.side [data-leads]').innerText()).includes('→ Skip a turn'),
    'that leads on to the space after the next one',
  );
  await space('Space 4').click();
  assert((await page.locator('.side').innerText()).includes('A fork'), 'so Space 4 is a fork now');
  assert((await hiddenHeads()) === 0, 'the fork’s arrowheads show too');
  // Deleting the fork: the space before it leads both ways (the loop isn't cut there).
  await page.locator('.side').getByRole('button', { name: '🗑 Delete space' }).click();
  await space('Space 3').click();
  const forkGone = await page.locator('.side [data-leads]').innerText();
  assert(
    forkGone.includes('→ Space 5') && forkGone.includes('→ Space 13'),
    `deleting a fork: the space before it leads both ways (${forkGone.replace(/\s+/g, ' ')})`,
  );
  // (The game below has none of them.)
  for (let i = 0; i < 4; i++) await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert((await spaces.count()) === 12 && (await page.locator('.canvas .space .mark').count()) === 0, 'Undo takes the fork and the kinds back');
  // Start gives points when passed.
  await space('Start').click();
  // Its name, shown on the board: the box in its card, one named step.
  const shownNames = () => page.locator('.canvas .label:not([data-name-hidden])').allInnerTexts();
  await page.locator('.side [data-show-name]').check();
  assert(
    (await undoTitle()).includes('Showed the name of “Start”') && (await shownNames()).join() === 'Start',
    `ticking “Show name on the board” shows only that name (${await undoTitle()})`,
  );
  await page.locator('.tools [data-names-all="show"]').click();
  assert((await undoTitle()).includes('Showed all space names') && (await shownNames()).length === 12, 'Names on the board: Show all');
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert((await shownNames()).join() === 'Start', 'and Undo takes it back');
  await space('Start').click();
  // Its menu closes on a second click, like the other menus, and on Esc (the focus goes back to the button).
  const addAction = page.locator('.side .actions').first().getByRole('button', { name: '＋ Add button' });
  await addAction.click();
  await addAction.click();
  assert((await page.getByRole('menu').count()) === 0, '＋ Add button closes on a second click');
  await addAction.click();
  await page.keyboard.press('Escape');
  assert((await page.getByRole('menu').count()) === 0 && (await addAction.evaluate((b) => b === document.activeElement)), 'and on Esc, back to its button');
  await addAction.click();
  await page.getByRole('menuitem', { name: /Change the score/ }).click();
  assert(
    await page
      .locator('.side .actions')
      .first()
      .getByLabel('Points')
      .evaluate((e) => e === document.activeElement),
    'a new button has the focus on its first setting',
  );
  await page.locator('.side .actions').first().getByLabel('Points').fill('100');
  assert((await askOption(0)) === 'Whoever passes it', `a passing button's Who box says “Whoever passes it” (${await askOption(0)})`);
  await page.locator('.side .actions').first().getByLabel('Who').selectOption('party');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame-editor.png` });

  // ---------- The keyboard: the board is one tab stop ----------
  const active = () =>
    page.evaluate(() => ({
      label: document.activeElement?.getAttribute('aria-label'),
      space: !!document.activeElement?.closest('[data-space]'),
      side: !!document.activeElement?.closest('.side'),
      tag: document.activeElement?.tagName,
    }));
  const picked = () => page.locator('.canvas .space.sel').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  const note = page.locator('.history-notice');
  await page.locator('[data-round-name]').focus();
  let tabs = 0;
  while (!(await active()).space && tabs < 25) {
    await page.keyboard.press('Tab');
    tabs++;
  }
  assert((await active()).label === 'Start', `Tab from the round's name reaches the board, at the selected space (${tabs} tabs)`);
  await page.keyboard.press('Tab');
  assert((await active()).side, `the next Tab leaves the board for the space's settings (${JSON.stringify(await active())})`);
  await page.keyboard.press('Shift+Tab');
  assert((await active()).label === 'Start', 'Shift+Tab comes back to it');
  await page.keyboard.press('ArrowRight');
  assert((await active()).label === 'Space 2' && (await picked()).join() === 'Space 2', 'the arrow keys go from space to space');
  await page.keyboard.press('Enter');
  assert((await active()).label === 'Space name' && (await page.getByLabel('Space name').inputValue()) === 'Space 2', 'Enter opens its settings');
  await space('Space 2').click();
  await page.keyboard.press('F2');
  await page.keyboard.type('Lava');
  assert((await spaces.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).includes('Lava'), 'F2 renames it');
  await space('Lava').click();
  await page.keyboard.press('F2');
  await page.keyboard.type('Space 2');
  await space('Space 2').click();
  // Copy and paste, with Ctrl+C / Ctrl+V on the board.
  await page.keyboard.press('Control+c');
  assert((await toast()).startsWith('Copied Space 2'), 'Ctrl+C copies the space');
  await page.keyboard.press('Control+v');
  assert(
    (await spaces.count()) === 13 && (await picked()).join() === 'Space 13' && (await active()).label === 'Space 13',
    'Ctrl+V pastes a copy (named afresh), selected, with the focus',
  );
  await page.keyboard.press('Control+z');
  assert((await spaces.count()) === 12, 'one Ctrl+Z takes it back');
  // Several: Ctrl+D and the right-click menu.
  await space('Space 2').click();
  await page.keyboard.press('Shift+ArrowRight');
  assert((await picked()).join() === 'Space 2,Space 3', 'Shift+arrow picks several');
  await page.keyboard.press('Control+d');
  assert(
    (await spaces.count()) === 14 && (await picked()).length === 2 && !(await picked()).includes('Space 2'),
    'Ctrl+D duplicates all of them (the copies are selected)',
  );
  await page.keyboard.press('Control+z');
  await space('Space 2').click();
  await space('Space 3').click({ modifiers: ['Shift'] });
  await space('Space 3').click({ button: 'right' });
  const several = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    ['⧉ Duplicate them', '📋 Copy 2 spaces', '🗑 Delete 2 spaces'].every((x) => several.some((t) => t.startsWith(x))),
    `right-click on several: duplicate, copy, delete (${several.join(', ')})`,
  );
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /Copy 2 spaces/ })
    .click();
  await space('Space 3').focus();
  await page.keyboard.press('Delete');
  assert((await spaces.count()) === 10 && (await note.innerText()).includes('Deleted 2 spaces'), 'Delete deletes them, with the app’s note (and its Undo)');
  await note.getByRole('button', { name: '↶ Undo' }).click();
  assert((await spaces.count()) === 12, 'which brings them back');
  // Pasted where the board is right-clicked: both, with the link between them.
  const cbox = await page.locator('.canvas-box').boundingBox();
  await page.mouse.click(cbox.x + cbox.width * 0.45, cbox.y + cbox.height * 0.55, { button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '📋 Paste 2 spaces here' }).click();
  assert((await spaces.count()) === 14 && (await picked()).length === 2, 'the board’s menu pastes the copied spaces there');
  // The several-selected bar: ⧉ Duplicate · 📋 Copy · Clear selection, then 🗑 Delete 2 spaces last, red, apart.
  const bar = page.locator('.side [data-space-actions] button');
  const barWords = await bar.allInnerTexts();
  const del = page.locator('.side').getByRole('button', { name: '🗑 Delete 2 spaces' });
  const [delColor, gap] = await del.evaluate((b) => [
    getComputedStyle(b).color,
    b.getBoundingClientRect().left - b.previousElementSibling.getBoundingClientRect().right,
  ]);
  assert(
    barWords.join('|') === '⧉ Duplicate|📋 Copy|Clear selection|🗑 Delete 2 spaces' && delColor === 'rgb(255, 107, 107)' && gap >= 12,
    `several selected: ${barWords.join(' · ')}, 🗑 last in red, apart (${gap}px)`,
  );
  await del.click();
  assert((await spaces.count()) === 12, 'and they go again');
  await space('Start').click();

  // Move by › ＋ Add wheel…: its slices say how far (1 to 6), not “Option 1”…
  await page.getByLabel('Move by').selectOption('new-wheel');
  const wheelPop = page.getByRole('dialog', { name: 'Wheel' });
  await wheelPop.waitFor();
  const slices = await wheelPop.getByLabel(/^Slice \d+ label$/).evaluateAll((els) => els.map((e) => e.value));
  assert(slices.join() === '1,2,3,4,5,6', `Move by › ＋ Add wheel… makes a wheel of 1 to 6 (${slices.join(', ')})`);
  await wheelPop.getByRole('button', { name: 'Close' }).click();
  // Move by › ＋ Add dice…: the list says the new dice (not "＋ Add dice…"), and the dice stay linked when renamed.
  const moveBy = page.getByLabel('Move by');
  const moveByText = () => moveBy.evaluate((s) => s.selectedOptions[0]?.text);
  await moveBy.selectOption('new-dice');
  const dicePop = page.getByRole('dialog', { name: 'Dice' });
  await dicePop.waitFor();
  await dicePop.getByLabel('Dice name').fill('Big dice');
  await dicePop.getByRole('button', { name: 'Close' }).click();
  assert(
    (await moveBy.inputValue()).startsWith('id:') && (await moveByText()) === '🎲 Big dice',
    `after ＋ Add dice…, Move by says the new dice, the ones rolled (${await moveByText()})`,
  );
  assert((await page.locator('.bge input[list="bg-dice"]').count()) === 0, 'no Dice text box beside Move by any more');
  await page.getByRole('button', { name: '✎ Edit dice' }).click();
  await dicePop.getByLabel('Dice name').fill('Huge dice');
  await dicePop.getByRole('button', { name: 'Close' }).click();
  assert(
    (await moveByText()) === '🎲 Huge dice' && (await page.getByRole('button', { name: '✎ Edit dice' }).count()) === 1,
    'renaming the dice keeps them (they are linked by id, not name)',
  );
  await moveBy.selectOption('std:d6');
  assert(!(await page.getByRole('button', { name: '✎ Edit dice' }).count()), 'picking standard dice rolls those instead');
  // Standard dice, then your own: half-typed dice are refused and never the round's; good ones are one named step.
  await moveBy.selectOption('std:d20');
  assert((await moveBy.inputValue()) === 'std:d20', 'Move by › 🎲 d20');
  await moveBy.selectOption('type');
  const ownDice = page.getByLabel('Your own dice');
  assert(await until(() => ownDice.evaluate((e) => e === document.activeElement)), 'Type your own dice… opens a box, focused');
  assert((await moveBy.inputValue()) === 'std:d20', 'and Move by still says what the round moves by');
  await ownDice.fill('2d');
  await ownDice.press('Enter');
  assert(
    (await page.locator('.bge [role="status"]', { hasText: 'Use dice like d20 or 2d6' }).count()) === 1 &&
      (await moveBy.inputValue()) === 'std:d20' &&
      (await ownDice.inputValue()) === '2d',
    '“2d” is refused with the reason, the round still rolls a d20, and the box keeps the text',
  );
  await ownDice.fill('3d4');
  await page.getByRole('button', { name: 'Use these dice' }).click();
  assert(
    (await ownDice.count()) === 0 && (await moveBy.inputValue()) === 'own' && (await moveByText()) === '🎲 3d4',
    `“3d4” is taken: Move by says 🎲 3d4 (${await moveByText()})`,
  );
  const editorUndo = page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' });
  assert((await editorUndo.getAttribute('title'))?.startsWith('Undo: Move by: 🎲 3d4'), `one named step (${await editorUndo.getAttribute('title')})`);
  // At 360 px wide the settings row wraps, it doesn't scroll sideways.
  const wide = page.viewportSize();
  await page.setViewportSize({ width: 360, height: wide.height });
  await sleep(200);
  const sideways = await page
    .locator('.bge .settings')
    .first()
    .evaluate((r) => r.scrollWidth - r.clientWidth);
  assert(sideways <= 1, `at 360 px the settings row doesn't scroll sideways (${sideways}px)`);
  await page.setViewportSize(wide);
  // (Back to a d6, what the show below rolls.)
  await moveBy.selectOption('std:d6');

  // ↺ Reset background on the board's backdrop (and a zone's screen): the editor shows the color viewers will see, not
  // the theme's tile color.
  const resetBg = async (at) => {
    await at.getByRole('button', { name: /Background ▾/ }).click();
    await at.getByRole('button', { name: '↺ Reset background' }).click();
    const bgs = await at
      .locator('.canvas .slide')
      .evaluate((e) => [e, e.closest('.se').querySelector('.swatch')].map((x) => getComputedStyle(x).backgroundColor));
    await at.getByRole('button', { name: /Background ▾/ }).click();
    const title = await at.getByRole('button', { name: '↺ Reset background' }).getAttribute('title');
    await at.getByLabel(/^(Slide|Board) background color$/).press('Escape');
    return { bgs, title };
  };
  await page.getByRole('button', { name: '🖼️ Board backdrop' }).click();
  let reset = await resetBg(page.locator('.se-wrap'));
  assert(
    reset.bgs.every((c) => c === 'rgb(29, 94, 58)') && reset.title === 'Back to the default background',
    `the board's backdrop with its background reset shows green in the editor, as on stage (${reset.bgs.join(', ')}; "${reset.title}")`,
  );

  // A zone: listed beside the board in the Spaces view while nothing is selected; ＋ Add zone selects the new one, its
  // panel the space's (MERGES-3-SPEC §Z.2).
  await page.getByRole('button', { name: /^⬤ Spaces \(/ }).click();
  await page.locator('.bge .canvas').focus();
  await page.keyboard.press('Escape');
  await page.locator('[data-zone-list]').getByRole('button', { name: '＋ Add zone' }).click();
  const zonePanel = page.locator('[data-zone-panel]');
  assert((await zonePanel.getByLabel('Zone name').inputValue()) === 'Shadow Realm', 'the first zone is the Shadow Realm');
  assert(
    await zonePanel.getByLabel('Zone name').evaluate((e) => e === document.activeElement && e.selectionStart === 0 && e.selectionEnd === e.value.length),
    '＋ Add zone selects the new zone: the typing is in its panel’s Name, selected',
  );
  await zonePanel.getByRole('button', { name: '✎ Edit its screen…' }).click();
  const zoneEditor = page.getByRole('dialog', { name: 'Shadow Realm' });
  reset = await resetBg(zoneEditor);
  assert(
    reset.bgs.every((c) => c === 'rgb(42, 8, 69)'),
    `so does a zone's screen, in its own purple (${reset.bgs.join(', ')})`,
  );
  await zoneEditor.getByRole('button', { name: 'Done' }).click();
  // Esc in a dialog opened from the zone's Buttons list (here a 🔊 Play a sound's picker) closes that dialog only: the
  // zone's panel stays. The next Esc, in the panel, goes back to the zone list.
  await zonePanel.getByRole('button', { name: '＋ Add button' }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /^🔊 Play a sound/ })
    .click();
  await zonePanel.getByRole('button', { name: 'Choose sound…' }).click();
  const soundPicker = page.getByRole('dialog', { name: 'Choose sound' });
  await soundPicker.waitFor();
  await page.keyboard.press('Escape');
  await soundPicker.waitFor({ state: 'detached', timeout: 3000 });
  assert((await zonePanel.count()) === 1, 'Esc in a sound picker opened from a zone’s Buttons list closes the picker, not the zone’s panel');
  await zonePanel.locator('.act .del').last().click();
  await zonePanel.getByLabel('Zone name').press('Escape');
  assert((await zonePanel.count()) === 0 && (await page.locator('[data-zone-list]').count()) === 1, 'and Esc in the panel then goes back to the zone list');

  // Play with two players, straight to the board game.
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await page.waitForTimeout(450);
  const yes = leaveAnswer(page);
  if (await yes.isVisible()) await yes.click();
  // The round opens on its title card (the host's status line says so): clicking it goes on.
  await stageBoxIn(page).locator('.title-card').waitFor();
  assert((await page.locator('.status').first().innerText()).includes('Title card'), 'the host panel says the title card is up');
  // Under it the turn box's one slot waits, 🎲 Roll and (a count typed) ▶ Move, as D and Enter do (nobody would see the
  // dice or the move).
  const startFirst = 'Start the round first (N, or click the title card)';
  await page
    .locator('.bh .move')
    .getByRole('button', { name: /^🎲 Roll/ })
    .click();
  assert(
    (await toast()) === startFirst && !(await stageBoxIn(page).locator('.ov').count()),
    `under the title card, 🎲 Roll says to start the round first (${await toast()})`,
  );
  await page.getByLabel('Steps').fill('3');
  await page
    .locator('.bh .move')
    .getByRole('button', { name: /^▶ Move/ })
    .click();
  assert(
    (await toast()) === startFirst && !(await page.locator('[data-host-panel] [data-landing]').count()),
    `and so does ▶ Move, moving nobody (${await toast()})`,
  );
  await page.getByLabel('Steps').fill('');
  await stageBoxIn(page).locator('.title-card').click();
  await page.locator('.bh').waitFor();
  assert((await page.locator('.stage .turn-banner').innerText()).includes('Player 1'), 'Player 1 goes first');
  assert((await page.locator('.stage .turn-banner').innerText()).trim() === '🎲 Player 1’s turn', 'the turn banner’s sign is the round’s mover: 🎲 for dice');
  assert((await page.locator('.stage .on-board').count()) === 2, 'both pieces are on the board');
  // The round's box, the turn first: the turn box, then one small row (HOST-UX-SPEC 4.2): the turn order folded to one
  // line (“Turn order: Player 1 → Player 2 ✎ Change”), then ✎ Edit board, 📍 Spaces… and 📺 The board. Beside the stage
  // (this window is 3:2) the turn's part is at the column's foot instead, by the blue button.
  const besideStage = (await page.locator('.play.side').count()) > 0;
  const boxParts = await page
    .locator('.bh')
    .evaluate((b) =>
      [...b.children]
        .flatMap((c) => ('boardRow' in c.dataset ? [...c.children] : [c]))
        .flatMap((c) => ('turnPart' in c.dataset ? ['turn'] : 'turnOrder' in c.dataset ? ['order'] : c.classList.contains('more') ? ['more'] : [])),
    );
  const orderRow = page.locator('.bh [data-turn-order]');
  const orderSays = async () => (await orderRow.innerText()).replace(/\s+/g, ' ').trim();
  assert(
    boxParts.join() === (besideStage ? 'order,more,turn' : 'turn,order,more') &&
      (await orderSays()) === 'Turn order: Player 1 → Player 2 ✎ Change' &&
      !(await page.locator('.bh .ord').count()),
    `the round's box: the turn (${besideStage ? 'at its foot, beside the stage' : 'first'}), the turn order in one line (${boxParts.join()} · ${await orderSays()})`,
  );
  assert(
    (await page
      .locator('.bh .more')
      .getByRole('button', { name: /✎ Edit board/ })
      .count()) === 1 &&
      (await page.locator('.bh .more').getByLabel("Open a space's card").count()) === 1 &&
      (await page.locator('.bh .move').getByLabel('Send to').count()) === 1,
    '✎ Edit board and 📍 Spaces… are on the line after it; 📍 Send to… is in the turn box',
  );
  await orderRow.getByRole('button', { name: '✎ Change' }).click();
  assert(
    (await page.locator('.bh .ord').count()) === 2 &&
      (await orderRow.getByRole('button', { name: '🔀 Shuffle' }).count()) === 1 &&
      (await orderRow.getByRole('button', { name: '✎ Change' }).getAttribute('aria-expanded')) === 'true',
    '✎ Change opens its chips and 🔀 Shuffle (this computer remembers it open)',
  );
  const stageNames = await page.locator('.stage .space .label').allInnerTexts();
  assert(stageNames.join() === 'Start', `one window: the stage shows only the names ticked to show (${stageNames.join()})`);

  // O: the roll-off's winner goes first, the host panel says so as the stage does (nobody "picks" in a board game).
  await page.keyboard.press('o');
  const rolledOff = page.locator('[data-tool-controls]', { hasText: 'goes first.' });
  await rolledOff.waitFor({ timeout: 15000 });
  const goesFirst = (await rolledOff.innerText()).match(/(Player \d) goes first\./)?.[1];
  await page.keyboard.press('Escape');
  await stageBoxIn(page).locator('.ov').waitFor({ state: 'detached' });
  assert(
    !!goesFirst && (await page.locator('.stage .turn-banner').innerText()).includes(goesFirst),
    `O: "${goesFirst} goes first." on the host panel, and it's their turn`,
  );

  // Right-click a piece: make it their turn (the player the roll-off didn't pick: the winner's item is greyed out), then
  // Player 1's again.
  const other = goesFirst === 'Player 2' ? 'Player 1' : 'Player 2';
  await page.locator(`.stage .on-board[data-player="${other}"]`).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🎲 Make it their turn' }).click();
  assert((await page.locator('.stage .turn-banner').innerText()).includes(other), `right-click a piece: make it their turn (${other})`);
  if (other !== 'Player 1') {
    await page.locator('.stage .on-board[data-player="Player 1"]').click({ button: 'right' });
    await page.getByRole('menu').getByRole('menuitem', { name: '🎲 Make it their turn' }).click();
  }

  // Who's up in a board game is whose turn it is: P then 2 makes it Player 2's (the chip says “Whose turn: press 1–2”),
  // never a picker (no plate lights one); Shift+P is Next turn ▶ once the turn is played, and says so before;
  // Ctrl+Z gives the turn back.
  {
    await page.keyboard.press('p');
    await hostPanelIn(page).locator('.pending', { hasText: 'Whose turn: press 1–2' }).waitFor();
    await page.keyboard.press('2');
    await page.locator('.stage .turn-banner', { hasText: 'Player 2' }).waitFor();
    // (The ★ on a host-panel row is the board's picker, never whose turn it is.)
    assert((await hostPanelIn(page).locator('[data-player-row].picker').count()) === 0, 'P then 2: Player 2’s turn (the banner says so), and no picker is set');
    // ▭ Scores window: its plates light who's up, here whose turn it is.
    const [sc] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Shift+A')]);
    sc.on('pageerror', (e) => errors.push(`scores window: ${e.message}`));
    await sc.locator('.plate.picker', { hasText: 'Player 2' }).waitFor({ timeout: 5000 });
    assert((await sc.locator('.plate.picker').count()) === 1, '▭ Scores window: Player 2’s plate is lit, whose turn it is (nobody else’s)');
    await sc.close();
    // (HOST-UX-SPEC 3.2: the blue button is the turn's step now, 🎲 Roll ▶, and Shift+P never presses it: it says so.)
    await page.keyboard.press('Shift+P');
    await toastsIn(page, { hasText: 'The turn isn’t played yet: N presses the blue button, or click Skip beside it' }).waitFor();
    assert(
      (await goOnCheck(page).count()) === 0 && (await page.locator('.stage .turn-banner').innerText()).includes('Player 2'),
      'Shift+P on a turn not played: a toast says N presses the blue button (🎲 Roll ▶) or Skip goes on; no check, still Player 2’s turn',
    );
    await page.keyboard.press('Control+z');
    await page.locator('.stage .turn-banner', { hasText: 'Player 1' }).waitFor();
    assert(true, 'Ctrl+Z gives the turn back to Player 1');
  }

  // The 🎯 Pick a player wheel gives the turn, not a picker: 🎲 Make it their turn, or 🎲 It’s …’s turn. when it is.
  {
    const tools = page.locator('[data-tool-controls]');
    await hostPanelIn(page).getByRole('button', { name: '🎡 Wheel' }).click();
    await page.getByRole('button', { name: '🎯 Pick a player', exact: true }).click();
    await stepButton(tools, '🎡 Spin!').click();
    const give = tools.getByRole('button', { name: '🎲 Make it their turn' });
    const already = tools.getByText(/^🎲 It’s Player \d’s turn\.$/);
    await give.or(already).waitFor({ timeout: 15000 });
    let landedOn = (await already.count()) ? (await already.innerText()).match(/Player \d/)?.[0] : undefined;
    if (!landedOn) {
      landedOn = (await give.getAttribute('title'))?.match(/Player \d/)?.[0];
      await give.click();
      await already.waitFor();
    }
    assert(
      !!landedOn &&
        (await page.locator('.stage .turn-banner').innerText()).includes(landedOn) &&
        !(await tools.getByRole('button', { name: /★ Make .+ the picker/ }).count()),
      `the Pick a player wheel: 🎲 Make it their turn, then “🎲 It’s ${landedOn}’s turn.” (no ★ picker)`,
    );
    await page.keyboard.press('Escape');
    await stageBoxIn(page).locator('.ov').waitFor({ state: 'detached' });
    if (landedOn !== 'Player 1') {
      await page.locator('.stage .on-board[data-player="Player 1"]').click({ button: 'right' });
      await page.getByRole('menu').getByRole('menuitem', { name: '🎲 Make it their turn' }).click();
    }
  }
  // P then 2, then P then 1, kept (not undone): the Jeopardy board visited below (◀ Previous round) still asks who picks
  // first, as nothing in the board game set a picker.
  await page.keyboard.press('p');
  await page.keyboard.press('2');
  await page.locator('.stage .turn-banner', { hasText: 'Player 2' }).waitFor();
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  await page.locator('.stage .turn-banner', { hasText: 'Player 1' }).waitFor();

  // Roll with D: the result fills in the steps.
  await page.keyboard.press('d');
  await page.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 8000 });
  assert(true, 'D rolls the dice and fills in the steps');
  // A reload keeps the roll: the same count, the dice still on stream (not rolled again). Even with the scores up over
  // them (S): the dice come back without the scores.
  const rolled = await page.getByLabel('Steps').inputValue();
  await page.keyboard.press('s');
  await stageBoxIn(page).locator('.ov .sb').waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await page.waitForFunction((n) => document.querySelector('.bh input[aria-label="Steps"]')?.value === n, rolled);
  assert(
    (await stageBoxIn(page).locator('.ov').count()) === 1 && (await stageBoxIn(page).locator('.ov .sb').count()) === 0,
    `a reload (the scores up over the dice) and Resume keep the roll: Steps still ${rolled}, the dice back on the stage`,
  );
  await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
  const diceTip = await page.getByRole('button', { name: '🎲 Dice' }).getAttribute('title');
  assert(diceTip.includes('round’s own dice'), `and the 🎲 Dice button’s tooltip says D rolls the round’s own dice (${diceTip})`);
  // The dice don't stay on stream into another round.
  assert((await stageBoxIn(page).locator('.ov').count()) === 1, 'the dice are on the stage');
  await page.getByRole('button', { name: '◀ Previous round' }).click();
  await page.waitForTimeout(450);
  assert((await stageBoxIn(page).locator('.ov').count()) === 0, 'and gone once the round changes');
  // The board round there starts with nobody picking: the board game's O, P, its pieces' menus and the 🎯 wheel only
  // ever moved the turn.
  await until(async () => (await statusLineIn(page).innerText()).includes('Who picks first?'), 'the Jeopardy board asks who picks first');
  assert(
    (await hostPanelIn(page).locator('[data-player-row].picker').count()) === 0 && (await stageBoxIn(page).locator('.plate.picker').count()) === 0,
    'the board round after the board game’s turns starts without a picker: “Who picks first?”, no plate lit',
  );
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await page.waitForTimeout(450);
  if (await yes.isVisible()) await yes.click();
  if (await stageBoxIn(page).locator('.title-card').count()) await stageBoxIn(page).locator('.title-card').click();
  await page.locator('.bh').waitFor();

  // D, then S at once (the scores over the dice still rolling): the count still goes in once they land under the scores,
  // and S again brings back the dice with no second roll.
  await page.keyboard.press('d');
  await page.keyboard.press('s');
  await stageBoxIn(page).locator('.ov .sb').waitFor();
  await page.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 8000 });
  const underScores = await page.getByLabel('Steps').inputValue();
  assert((await stageBoxIn(page).locator('.ov .sb').count()) === 1, `dice that land under the scores fill in the steps (${underScores})`);
  await page.keyboard.press('s');
  await stageBoxIn(page).locator('.ov .sb').waitFor({ state: 'detached' });
  assert((await page.getByLabel('Steps').inputValue()) === underScores, 'S again brings the dice back, the count as it was');
  await page.keyboard.press('Escape');

  await page.getByLabel('Steps').fill('2');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 1/ })
    .click();
  assert((await toast()).includes('Landed on Space 3'), 'moving 2 from Start lands on Space 3');
  assert((await page.getByLabel('Steps').inputValue()) === '', 'the move uses up the count (no second move with the same roll)');
  await page.waitForTimeout(1200);
  const s3 = await pieceOn('Player 1');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame-board.png` });
  assert(s3 && s3.x > 900 && s3.x < 1000, `the piece walked to Space 3 (${JSON.stringify(s3)})`);

  await page.keyboard.press('n');
  assert((await page.locator('.stage .turn-banner').innerText()).includes('Player 2'), 'N passes the turn to Player 2');
  await page.keyboard.press('b');
  await page.locator('.cover').waitFor();
  assert(true, 'B covers the screen in a board game too');
  await page.keyboard.press('b');
  await page.getByLabel('Steps').fill('5');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 2/ })
    .click();
  await page.locator('.fork').waitFor();
  assert((await page.locator('.fork').innerText()).includes('at Space 3: which way? (3 to go)'), 'a move stops at the fork and asks');
  // (Its button carries the arrow key that picks it, HOST-UX-SPEC 3.2: boardturn.mjs checks which.)
  await page
    .locator('.fork')
    .getByRole('button', { name: /^(?:[←→↑↓] )?Space 7$/ })
    .click();
  assert((await toast()).includes('Landed on Space 9'), 'taking the shortcut lands on Space 9');
  // A typo in the steps: whole steps only, and at most 99 (100000 used to freeze the app).
  await page.getByLabel('Steps').fill('2.5');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 2/ })
    .click();
  assert((await toast()).includes('Landed on Space 12'), '2.5 steps are 3');
  await page.getByLabel('Steps').fill('100000');
  const typoAt = Date.now();
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 2/ })
    .click();
  await page.locator('.fork').waitFor();
  assert(
    (await page.locator('.fork').innerText()).includes('(96 to go)') && Date.now() - typoAt < 3000,
    `100000 steps are 99, at once (${Date.now() - typoAt} ms)`,
  );
  // Enter in the steps at a fork doesn't replace the steps left: it says to pick the way.
  await page.getByLabel('Steps').fill('9');
  await page.getByLabel('Steps').press('Enter');
  assert(
    (await toast()).includes('pick the way first') && (await page.locator('.fork').innerText()).includes('(96 to go)'),
    'Enter in the steps at a fork says to pick the way, and keeps the steps left',
  );

  // Passing Start offers its action.
  await page.getByLabel('Send to').selectOption({ label: 'Space 12' });
  await page.getByLabel('Steps').fill('2');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 2/ })
    .click();
  await page.locator('.acts').getByRole('button', { name: '+$100' }).click();
  assert((await page.locator('.stage .strip .card').nth(1).innerText()).includes('$100'), 'passing Start and pressing its button gives the points');
  {
    // Pressed, its button is ticked and can't be pressed twice; Ctrl+Z gives it back.
    const passBtn = page.locator('.acts').getByRole('button', { name: /\+\$100/ });
    assert(
      (await passBtn.innerText()).startsWith('✓') && (await passBtn.isDisabled()),
      `the Passed button is ticked once pressed (${await passBtn.innerText()})`,
    );
    await page.keyboard.press('Control+z'); // the points
    await page.locator('.acts').getByRole('button', { name: '+$100', exact: true }).waitFor();
    // Not pressed, the blue button names it (a plain space landed on), and N runs it and goes on (HOST-UX-SPEC 3.2).
    await mainButton(page)
      .filter({ hasText: /^▶ Start: / })
      .waitFor();
    const said = await mainLabel(page);
    assert(said === '▶ Start: +$100 ▶ next turn', `the blue button names what passing Start owes (${said})`);
    await page.keyboard.press('n');
    await page.locator('.stage .turn-banner:not(:has-text("Player 2"))').waitFor();
    assert(
      (await page.locator('.stage .strip .card').nth(1).innerText()).includes('$100') && !(await goOnCheck(page).count()),
      'N gives the passing points and the turn goes on, no check',
    );
    await page.keyboard.press('Control+z'); // the turn
    await page.locator('.stage .turn-banner', { hasText: 'Player 2' }).waitFor();
    // Pressed on Start's own card instead: it counts for the move as the owed list's does (ticked there and on the card),
    // so the blue button is Next turn ▶ and the $100 is given once.
    await page.keyboard.press('Control+z'); // the blue button's points
    await page.locator('.acts').getByRole('button', { name: '+$100', exact: true }).waitFor();
    await page.getByLabel("Open a space's card").selectOption({ label: 'Start' });
    const startCard = page.getByRole('dialog', { name: 'Space: Start' });
    const cardPass = startCard.getByRole('button', { name: /\+\$100/ });
    await cardPass.click();
    await until(async () => (await cardPass.innerText()).startsWith('✓'), 'the card’s passing button is ticked once pressed');
    assert(
      (await cardPass.isDisabled()) && (await passBtn.innerText()).startsWith('✓') && (await passBtn.isDisabled()),
      `Start’s card’s +$100 counts for the move: ticked on the card and in the turn box (${await passBtn.innerText()})`,
    );
    await page.keyboard.press('Escape');
    await startCard.waitFor({ state: 'detached' });
    await mainButton(page, 'Next turn ▶').waitFor();
    await page.keyboard.press('n');
    await page.locator('.stage .turn-banner:not(:has-text("Player 2"))').waitFor();
    const twice = await page.locator('.stage .strip .card').nth(1).innerText();
    assert(
      twice.includes('$100') && !twice.includes('$200') && !(await goOnCheck(page).count()),
      `then the blue button is Next turn ▶, N goes on, and the $100 was given once (${twice.replace(/\s+/g, ' ')})`,
    );
    await page.keyboard.press('Control+z'); // the turn
    await page.locator('.stage .turn-banner', { hasText: 'Player 2' }).waitFor();
  }

  // Ctrl+Z undoes the last move.
  await page.keyboard.press('Control+z'); // the points
  await page.keyboard.press('Control+z'); // the move
  await page.waitForTimeout(300);
  assert((await page.locator('.last').innerText()).includes('Player 2 →'), 'undo steps back through the log');
  // Landing on Start counts as passing it.
  await page.getByLabel('Steps').fill('1');
  await page
    .locator('.bh')
    .getByRole('button', { name: /^▶ Move Player 2/ })
    .click();
  await page.locator('.acts').getByRole('button', { name: '+$100' }).waitFor();
  assert(
    (await page.locator('.acts').innerText()).includes('Landed on Start (counts as passing)'),
    'landing on Start offers its passing button too (“counts as passing”)',
  );
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  // Sent back onto Start, though, passes nothing (as being sent back past it doesn't).
  await page.getByLabel('Send to').selectOption({ label: 'Space 2' });
  await page.getByLabel('Steps').fill('1');
  await page.locator('.bh .move').getByRole('button', { name: '⤺ Move back 1', exact: true }).click();
  await page.locator('.acts', { hasText: 'Landed on Start' }).waitFor();
  const backOnto = await page.locator('.acts').innerText();
  assert(
    !backOnto.includes('counts as passing') && !(await page.locator('.acts').getByRole('button', { name: '+$100' }).count()),
    `moved back onto Start: no passing button (${backOnto})`,
  );
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);

  // The blue button walks a turn (HOST-UX-SPEC 3.2): N rolls, N moves, N is Next turn ▶, never a check. Player 2 was
  // put on Space 12 by hand after the fork's stop, which had passed Start: a correction leaves the blue button as it
  // was (the stop's passing Start still owed, Skip Start beside it); Skip goes on to Player 1, saying it didn't run.
  await mainButton(page, '▶ Start: +$100 ▶ next turn').waitFor();
  const skipStart = hostPanelIn(page).locator('[data-next-also]', { hasText: /^Skip Start$/ });
  assert(
    await skipStart.isVisible(),
    'put on Space 12 by hand after the stop: what it passed is still owed (▶ Start: +$100 ▶ next turn), Skip Start beside it',
  );
  await skipStart.click();
  await page.locator('.stage .turn-banner', { hasText: 'Player 1' }).waitFor();
  await toastsIn(page, { hasText: 'Start’s actions didn’t run' }).waitFor();
  assert(!(await goOnCheck(page).count()), 'Skip Start goes on, to Player 1, without asking, and says Start’s actions didn’t run');
  // (Player 1 off the fork, on a straight run with no buttons: Space 5 on. Whatever the roll, they land past Space 5,
  // where their piece is dragged back to below.)
  await page.getByLabel('Send to').selectOption({ label: 'Space 5' });
  assert(
    (await stepButton(page, '🎲 Roll d6').count()) === 1 && (await mainLabel(page)) === '🎲 Roll ▶',
    `the turn box’s one slot is 🎲 Roll, and the blue button 🎲 Roll ▶ (${await mainLabel(page)})`,
  );
  // (A second past the N that ended Player 2's turn: selectOption() presses no key nor pointer, which would end the guard.)
  await page.waitForTimeout(1100);
  await page.keyboard.press('n');
  await mainButton(page)
    .filter({ hasText: /^▶ Move Player 1: \d/ })
    .waitFor();
  assert(!(await goOnCheck(page).count()), `N rolls: the blue button is ${await mainLabel(page)}, no check`);
  // (A press within a second of a step that changed the blue button only says what it is now.)
  await page.waitForTimeout(1100);
  await page.keyboard.press('n');
  await mainButton(page, 'Next turn ▶').waitFor();
  assert(!(await goOnCheck(page).count()), 'N moves them: the blue button is Next turn ▶ (no buttons where they landed)');
  await page.waitForTimeout(1100);
  await page.keyboard.press('n');
  await page.locator('.stage .turn-banner', { hasText: 'Player 2' }).waitFor();
  assert(!(await goOnCheck(page).count()), 'then N is Next turn ▶: three presses for the whole turn');

  // The Shadow Realm.
  await page.getByLabel('Send to').selectOption({ label: '🌀 Shadow Realm' });
  await page.locator('.stage .zones').waitFor();
  assert((await page.locator('.stage .zones').innerText()).includes('Shadow Realm: Player 2'), 'the board lists who is in the Shadow Realm');
  await page.getByLabel('On screen', { exact: true }).selectOption({ label: '📺 Shadow Realm' });
  await page.locator('.stage .zone-players').waitFor();
  assert((await page.locator('.stage .zone-players').innerText()).includes('Player 2'), 'the zone can be put on screen, with its players');

  // On the stage: a click on a piece selects the player, a piece dragged onto a space sends them there, and a click on
  // a space opens its card (Esc closes it).
  await page.getByLabel('On screen', { exact: true }).selectOption({ label: '📺 The board' });
  const piece1 = page.locator('.stage .on-board[data-player="Player 1"]');
  // (Their piece walks the roll space by space, 380 ms a space: it's grabbed once it stands still, two looks 500 ms
  // apart finding it in the same place.)
  await page.waitForFunction(
    () => {
      const r = document.querySelector('.stage .on-board[data-player="Player 1"]')?.getBoundingClientRect();
      const at = r ? `${Math.round(r.x)},${Math.round(r.y)}` : null;
      const still = !!at && window.__piece1At === at;
      window.__piece1At = at;
      return still;
    },
    null,
    { polling: 500, timeout: 5000 },
  );
  await piece1.click();
  // (The players' chips are the panel's, above the box: HOST-UX-SPEC 4.2.)
  assert((await page.locator('[data-host-players] .sel[aria-pressed="true"]').count()) === 1, 'clicking a piece selects that player');
  // Their tokens and stats are in 👥 Players: I opens it at the selected player's card, 👥 Their sheet on a chip's menu
  // at theirs (Esc closes it); Shift+I puts the selected player's sheet on screen.
  const playersWin = page.getByRole('dialog', { name: 'Players' });
  await page.keyboard.press('i');
  await playersWin.getByRole('group', { name: "Player 1's card" }).waitFor();
  assert(true, 'a board game round: I opens 👥 Players at the selected player’s card');
  await page.keyboard.press('Escape');
  await playersWin.waitFor({ state: 'detached' });
  await page.locator('[data-host-players] [data-player-id]').nth(1).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
  await playersWin.getByRole('group', { name: "Player 2's card" }).waitFor();
  assert(true, '…and 👥 Their sheet on a chip’s menu opens it at theirs');
  await page.keyboard.press('Escape');
  await playersWin.waitFor({ state: 'detached' });
  await page.keyboard.press('Shift+I');
  await page.locator('.sheet').first().waitFor();
  assert((await page.locator('.sheet').first().innerText()).includes('Player 1'), 'Shift+I puts the selected player’s sheet on screen');
  await page.keyboard.press('Escape');
  await page.locator('.sheet').first().waitFor({ state: 'detached' });
  await piece1.click();
  await dragBy(page, piece1, page.locator('.stage [data-space]').nth(4));
  assert((await toast()) === 'Player 1 → Space 5', 'a piece dragged onto a space sends them there');
  await page.locator('.stage [data-space]').nth(1).click();
  const card = page.getByRole('dialog', { name: 'Space: Space 2' });
  await card.waitFor();
  // (A player's piece is a piece on screen: “token” is for what players hold.)
  const cardWords = (await card.innerText()).replace(/\s+/g, ' ');
  assert(cardWords.includes('or drag a piece onto it') && !/\btokens?\b/i.test(cardWords), `a space’s card says “drag a piece onto it” (${cardWords})`);
  await page.keyboard.press('Escape');
  assert(!(await card.count()), 'clicking a space opens its card, and Esc closes it');
  // …and from the keyboard: the host panel's 📍 Spaces… list opens it, with the focus in it.
  await page.getByLabel("Open a space's card").selectOption({ label: 'Space 2' });
  await card.waitFor();
  assert(await card.evaluate((c) => c.contains(document.activeElement)), 'the Spaces… list opens a space’s card, focus inside');
  await page.keyboard.press('Escape');
  assert(!(await card.count()), 'Esc closes it');
  // …and on the board itself: one Tab stop (Shift+Tab from the panel's first button lands on it), the arrows go to the
  // nearest space that way, Enter opens its card, Shift+F10 its menu.
  const focusedSpace = () => page.evaluate(() => document.activeElement?.closest('.stage [data-space]')?.getAttribute('aria-label') ?? null);
  // (Player 1's turn: Player 2 is in the Shadow Realm.)
  await page.locator('.bh .ord .nm', { hasText: 'Player 1' }).click();
  await hostPanelIn(page).locator('button:visible').first().focus();
  await page.keyboard.press('Shift+Tab');
  const firstStop = await focusedSpace();
  assert(!!firstStop && (await page.locator('.stage [data-space][tabindex="0"]').count()) === 1, `the board is one Tab stop: a space (${firstStop})`);
  await page.keyboard.press('ArrowRight');
  const arrowed = await focusedSpace();
  assert(!!arrowed && arrowed !== firstStop, `→ goes to the nearest space that way (${firstStop} → ${arrowed})`);
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: `Space: ${arrowed}` }).waitFor();
  assert(true, 'Enter on it opens its card');
  await page.keyboard.press('Escape');
  await page.locator(`.stage [data-space][aria-label="${arrowed}"]`).focus();
  await page.keyboard.press('Shift+F10');
  const spaceMenu = await menuLines(page);
  assert(spaceMenu[0] === `# ${arrowed}` && spaceMenu.some((l) => l.startsWith('📍 Move ')), `Shift+F10 on it opens its menu (${spaceMenu.join(' | ')})`);
  // Its ✎ Edit this space opens ✎ Edit board with that space picked (✓ Done editing goes back to play).
  await openMenu(page).getByRole('menuitem', { name: '✎ Edit this space' }).click();
  const doneEditing = page.locator('[data-board-editing]').getByRole('button', { name: '✓ Done editing' });
  await doneEditing.waitFor();
  assert((await page.getByLabel('Space name').inputValue()) === arrowed, `✎ Edit this space opens ✎ Edit board at that space (${arrowed})`);
  await doneEditing.click();
  await doneEditing.waitFor({ state: 'detached' });
  await openMenu(page).waitFor({ state: 'detached' });
  // A click on the board lets the space go: then D and Enter move the piece (Enter never opens a card).
  const moved = await page.locator('.last').innerText();
  await stageBoxIn(page).click({ position: { x: 12, y: 12 } });
  assert(!(await focusedSpace()), 'a click on the board takes the keys off the space');
  await page.keyboard.press('d');
  await page.waitForFunction(() => document.querySelector('[aria-label="Steps"]')?.value !== '');
  await page.keyboard.press('Enter');
  await page.waitForFunction((was) => document.querySelector('.last')?.textContent !== was, moved);
  assert(
    (await page.getByRole('dialog', { name: /^Space: / }).count()) === 0,
    `a click on the board, then D and Enter move the piece, and open no card (${await page.locator('.last').innerText()})`,
  );
  await page.keyboard.press('Control+z');
  // A click on the landed dice moves the piece too, with Enter's checks (Esc only puts them away).
  await page.waitForFunction((was) => document.querySelector('.last')?.textContent === was, moved);
  await page.getByLabel('Steps').fill('');
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('d');
  await page.waitForFunction(() => document.querySelector('[aria-label="Steps"]')?.value !== '');
  await stageBoxIn(page).locator('.ov').click();
  await page.waitForFunction((was) => document.querySelector('.last')?.textContent !== was, moved);
  // (The dice fade out in 200 ms.)
  const diceGone = await stageBoxIn(page)
    .locator('.ov')
    .waitFor({ state: 'detached', timeout: 2000 })
    .then(
      () => true,
      () => false,
    );
  assert((await toast()).includes('Landed on') && diceGone, `a click on the landed dice moves the piece, and puts the dice away (${await toast()})`);
  await page.keyboard.press('Control+z');
  // The turn order: a click on a name makes it their turn; a chip dragged before another moves it there (one undo step).
  await page.locator('.bh .ord .nm', { hasText: 'Player 1' }).click();
  assert((await page.locator('.stage .turn-banner').innerText()).includes('Player 1'), 'clicking a name in the turn order makes it their turn');
  const firstChip = await page.locator('.bh .ord').first().boundingBox();
  await dragBy(page, page.locator('.bh .ord', { hasText: 'Player 2' }), { x: firstChip.x + 4, y: firstChip.y + firstChip.height / 2 });
  const order = () => page.locator('.bh .ord .nm').allInnerTexts();
  assert(
    (await order()).join() === 'Player 2,Player 1' && (await page.locator('.stage .turn-banner').innerText()).includes('Player 1'),
    'a turn-order chip dragged before another moves there, and the turn stays',
  );
  await page.keyboard.press('Control+z');
  assert((await order()).join() === 'Player 1,Player 2', 'one Ctrl+Z puts the order back');

  // One space a turn: the players pick the way (no dice).
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await roundTabsIn(page, { hasText: 'Board game' }).click();
  await page.getByLabel('Move by').selectOption('step');
  await page.getByRole('button', { name: '▶ Play' }).click();
  // (The game kept above has turns rolled: Start asks before throwing it away, and Start new game goes on.)
  await startNewGame(page);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await page.waitForTimeout(450);
  if (await yes.isVisible()) await yes.click();
  await page.locator('.bh').waitFor();
  // Its title card has a Skip intro too.
  await page.getByRole('button', { name: 'Skip intro' }).click();
  assert(!(await page.getByRole('button', { name: /Roll(?!-off)/ }).count()), 'one-space boards have no dice');
  assert(
    /^Player \d’s turn$/.test((await page.locator('.stage .turn-banner').innerText()).trim()),
    `one space a turn: the turn banner has no sign (${await page.locator('.stage .turn-banner').innerText()})`,
  );
  // (HOST-UX-SPEC 3.2: the blue button walks the turn, ▶ Move Player 1: 1 to the one way on; the turn box has it too,
  // Enter's.)
  const way2 = page.locator('.bh .move').getByRole('button', { name: '→ Space 2' });
  const turnName = (await page.locator('.stage .turn-banner').innerText()).trim().replace(/’s turn$/, '');
  assert(
    (await mainLabel(page)) === `▶ Move ${turnName}: 1` && (await way2.evaluate((b) => b.textContent.includes('⏎'))),
    `the main button is ▶ Move ${turnName}: 1; the way on is the turn box's too, Enter's (${await mainLabel(page)})`,
  );
  await way2.click();
  assert((await toast()).includes('Landed on Space 2'), 'a player moves one space');
  await mainButton(page, 'Next turn ▶').waitFor();
  assert((await mainLabel(page)) === 'Next turn ▶', `then it's Next turn ▶ (${await mainLabel(page)})`);
  // Enter then is Next turn ▶ too (it presses the blue button, whatever it says), never a second move.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('Enter');
  await page.locator(`.stage .turn-banner:not(:has-text("${turnName}"))`).waitFor();
  assert(
    !(await goOnCheck(page).count()) && (await mainLabel(page)).startsWith('▶ Move '),
    `one space a turn: Enter after the move is Next turn ▶, no second move (the next player’s ${await mainLabel(page)})`,
  );
  // The next player's turn not played: Skip the turn beside the blue button passes it.
  const skipTurn = hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip the turn' });
  await skipTurn.click();
  await page.locator('.bh .move').getByRole('button', { name: '→ Space 3' }).click();
  // Their next turn starts on the fork: N, then Skip the turn passes the other player's; at the fork the blue button is
  // Pick the way, greyed, and Enter says how.
  await mainButton(page, 'Next turn ▶').waitFor();
  await page.keyboard.press('n');
  await page.locator('.stage .turn-banner', { hasText: turnName }).waitFor({ state: 'detached' });
  await skipTurn.click();
  await page.locator('.stage .turn-banner', { hasText: turnName }).waitFor();
  assert(!(await goOnCheck(page).count()), 'N, then Skip the turn: back to the player at the fork, nothing asked');
  await mainButton(page, 'Pick the way').waitFor();
  await page.keyboard.press('Enter');
  assert(
    (await toast()) === 'Pick the way: an arrow key, its button, or its space on the stage' && (await mainButton(page).isDisabled()),
    `and at the fork the blue button is Pick the way, greyed: Enter says how (${await toast()})`,
  );
  const ways = await page.locator('.bh .move button.good').allInnerTexts();
  // (Each with the arrow key that picks it, as a fork's: HOST-UX-SPEC 3.2.)
  assert(ways.join('|') === '→ Space 4|↓ Space 7', `at a fork the host picks the way, each by its arrow key too (${ways.join(', ')})`);
  await page.locator('.stage [data-space]').nth(6).click();
  assert((await toast()).includes('Landed on Space 7'), 'or clicks it on the stage');

  // A game opened over the board (here an earlier save of it, with the same ids) brings back none of its undo steps.
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await page.getByRole('button', { name: /Board game/ }).click();
  const [json] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: /^More:/ })
      .click()
      .then(() => page.getByRole('menuitem', { name: /Export JSON/ }).click()),
  ]);
  const saved = resultsPath('boardgame-save.json');
  await json.saveAs(saved);
  await space('Space 5').click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(500);
  await openGameFile(page, saved);
  await answerReplace(page, 'Discard');
  await page.getByText(/^Opened “/).waitFor();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  assert(
    (await spaces.count()) === 12 && (await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).isDisabled()),
    'a game opened over the board starts its undo afresh (Ctrl+Z brings back nothing from before)',
  );

  // A board from a file: a fork whose ways meet again, a "Move +3" space, a space that rolls a d20, Finish low down,
  // and a movement wheel.
  const sp = (id, name, x, y, next, more = {}) => ({ id, name, x, y, color: '#4363d8', next, ...more });
  const board = {
    id: 'r_bg',
    name: 'Board game',
    mode: 'boardgame',
    slide: { background: { color: '#1d5e3a' }, elements: [] },
    spaces: [
      sp('b0', 'Start', 300, 300, ['b1']),
      sp('b1', 'Space 2', 500, 300, ['b2']),
      sp('b2', 'Fork', 700, 300, ['b3', 'b5']),
      sp('b3', 'Move +3', 900, 300, ['b4'], { onLand: [{ id: 'a1', do: 'steps', steps: 3, who: 'party' }] }),
      sp('b4', 'Space 5', 1100, 300, ['b5']),
      sp('b5', 'Merge', 1300, 450, ['b6']),
      sp('b6', 'Roll a d20', 1500, 450, ['b7'], { onLand: [{ id: 'a2', do: 'dice', dice: 'd20' }] }),
      sp('b7', 'Space 8', 1500, 650, ['b8']),
      sp('b8', 'Finish', 1000, 910, []),
    ],
    mover: { kind: 'wheel', wheel: 'w_move' },
    zones: [],
  };
  const g = {
    id: 'g_board_e2e',
    version: 2,
    title: 'Board check',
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
    rounds: [board],
    media: [],
    audio: {},
    dice: [],
    theme: {},
    wheels: ['Move wheel', 'Word wheel'].map((name, w) => ({
      id: ['w_move', 'w_words'][w],
      name,
      segments: [
        ['1', '2', '3'],
        ['One', 'Two', 'Three'],
      ][w].map((label, i) => ({ id: `s${w}${i}`, label, color: ['#f00', '#0f0', '#00f'][i], weight: 1 })),
      spinDurationMs: 800,
      removeAfterLanding: false,
    })),
  };
  const boardFile = resultsPath('boardgame-check.json');
  writeFileSync(boardFile, JSON.stringify(g));
  await openGameFile(page, boardFile);
  const replace = page.getByRole('dialog', { name: /^(Start a new game|Open|Reopen)/ });
  if (await replace.isVisible().catch(() => false)) await replace.getByRole('button', { name: / anyway$/ }).click();
  await page.getByText(/^Opened “/).waitFor();
  // A movement wheel whose slices name no number: Move by says a spin won't fill in the steps, and so does the checklist.
  await roundTabsIn(page, { hasText: 'Board game' }).click();
  await page.getByLabel('Move by').selectOption({ label: '🎡 Word wheel' });
  const noNumbers = page.locator('.bge .warn', { hasText: 'Its slices have no numbers' });
  // (The checklist is worked out a moment after the change.)
  const noNumbersLine = page.locator('nav .problem', { hasText: 'slices have no numbers' });
  await noNumbers.waitFor();
  await noNumbersLine.waitFor();
  assert((await noNumbersLine.count()) === 1, 'Move by a wheel of words (“One”, “Two”): it and the checklist say a spin won’t fill in the steps');
  await page.getByLabel('Move by').selectOption({ label: '🎡 Move wheel' });
  await noNumbersLine.waitFor({ state: 'detached' });
  assert(!(await noNumbers.count()), 'a wheel of numbers: no warning');
  await page.getByRole('button', { name: '▶ Play' }).click();
  // (The game left behind earlier, a board game with turns played, is asked about first: Start new game goes on.)
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const startAsk = page.locator('.actions [data-start-ask]');
  await startAsk.waitFor();
  assert(
    (await startAsk.innerText()).includes('Start a new game? The game in progress (Board game, round 2 of 3) is discarded.'),
    `Start asks before throwing away the game left behind (${await startAsk.innerText()})`,
  );
  await page.waitForTimeout(450); // (the question's double-click guard)
  await startAsk.getByRole('button', { name: 'Start new game' }).click();
  await page.locator('.bh').waitFor();
  if (await stageBoxIn(page).locator('.title-card').count()) await stageBoxIn(page).locator('.title-card').click();
  assert((await page.locator('.stage [data-space] .n').count()) === 0, 'no space draws a number in its circle');
  assert((await page.getByRole('button', { name: 'Ann later in the turn order' }).count()) === 1, 'the turn order’s arrows say whose they are');
  assert((await page.locator('.stage .turn-banner').innerText()).trim() === '🎡 Ann’s turn', 'a movement wheel: the turn banner says 🎡');
  // One press spins the movement wheel, and its slice fills in the steps.
  await page.getByRole('button', { name: '🎡 Spin to move' }).click();
  await page.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 5000 });
  assert(true, 'one press spins the movement wheel, and where it lands fills in the steps');
  // Another roll (a space's d20) doesn't.
  await page.keyboard.press('Escape');
  await page.getByLabel('Steps').fill('');
  await page.locator('.stage [data-space="b6"]').click();
  await page.getByRole('dialog', { name: 'Space: Roll a d20' }).getByRole('button', { name: 'Roll d20' }).click();
  await page.waitForTimeout(1800);
  assert(
    (await stageBoxIn(page).locator('.ov').count()) === 1 && (await page.getByLabel('Steps').inputValue()) === '',
    'a space’s d20 roll doesn’t fill in the steps',
  );
  // Side dice up: D rolls those (not the move), and the move waits until they're put away (the turn box's 🎡 Spin to
  // move, and W in a round whose move is a wheel, say so). Esc: the dice go, then the card; then W spins the movement
  // wheel.
  await page.waitForFunction(() => !document.querySelector('.stage-box .die.rolling'), null, { timeout: 8000 });
  await page.keyboard.press('d');
  await stageBoxIn(page).locator('.die.rolling').first().waitFor({ timeout: 3000 });
  assert((await page.getByLabel('Steps').inputValue()) === '', 'D with a space’s d20 up rolls the d20 again, not the move');
  await page.waitForFunction(() => !document.querySelector('.stage-box .die.rolling'), null, { timeout: 8000 });
  const waits = 'Put the 🎲 d20 away first (Esc or Next ▶): then the move';
  // (The turn box's 🎡 Spin to move is greyed with no D on it, as D rolls the d20: its tooltip says why.)
  const spinSlot = page.locator('.bh [data-step]', { hasText: '🎡 Spin to move' });
  assert(
    (await spinSlot.isDisabled()) && (await spinSlot.getAttribute('title')) === waits && (await spinSlot.locator('kbd').count()) === 0,
    `the turn box’s spin waits for the side dice: greyed, no D, “${await spinSlot.getAttribute('title')}”`,
  );
  await page.keyboard.press('w');
  await until(async () => (await toast()).includes(waits), 'W says the move waits for the d20');
  assert((await page.getByLabel('Steps').inputValue()) === '' && (await stageBoxIn(page).locator('.die').count()) > 0, 'W waits too: the d20 stays up');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('w');
  await page.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 5000 });
  assert(true, 'W in a round whose move is a wheel spins it, and where it lands fills in the steps');
  await page.keyboard.press('Escape');
  await page.getByLabel('Steps').fill('');
  await page.getByLabel('Steps').blur();
  // Ann's turn; Bob selected: the Move +3 space's button moves Bob, not Ann.
  await page.keyboard.press('2');
  await page.locator('.stage [data-space="b3"]').click();
  const plus3 = page.getByRole('dialog', { name: 'Space: Move +3' });
  assert((await plus3.innerText()).includes('Landing on it (Bob)'), 'the space’s card is for the selected player');
  await plus3.getByRole('button', { name: 'Forward 3 spaces' }).click();
  assert((await toast()).includes('Forward 3 spaces: Bob · At Fork'), `its button moves Bob, whoever’s turn it is (${await toast()})`);
  assert((await pieceOn('Ann')).x < 400, 'and Ann stays at Start');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  // (HOST-UX-SPEC 3.2: Enter presses the blue button, Pick the way while a fork waits, greyed: a press says how.)
  assert(
    (await toast()) === 'Pick the way: an arrow key, its button, or its space on the stage' && (await mainLabel(page)) === 'Pick the way',
    `Enter at a fork says to pick the way (${await toast()})`,
  );
  // One window marks no ways on the stage: the turn box's first line says to click the space there.
  const firstLine = await page.locator('.bh [data-turn-next]').innerText();
  assert(
    firstLine.includes('Bob is at a fork') && firstLine.includes('or click the space on the stage'),
    `one window: the fork doesn't point at a “marked space” (${firstLine})`,
  );
  await page
    .locator('.fork')
    .getByRole('button', { name: /^(?:[←→↑↓] )?Merge$/ })
    .click();
  assert((await toast()).includes('Landed on Merge'), 'the fork’s other way leads to where the ways meet');
  // Back 1 from where the ways meet goes back the way Bob came (the Fork), not along the other way.
  await page.locator('.bh .ord .nm', { hasText: 'Bob' }).click();
  await page.keyboard.press('Escape');
  await page.getByLabel('Steps').fill('1');
  await page.getByRole('button', { name: /^⤺ Move back/ }).click();
  assert((await toast()) === 'Bob: Landed on Fork', `moving back retraces the way (${await toast()})`);
  await page.getByLabel('Steps').fill('2');
  await page.keyboard.press('Enter');
  assert((await toast()).includes('Bob: At Fork: which way?'), `after moving back onto the fork, the next move asks the way again (${await toast()})`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame-file.png` });

  // A race to the finish: this board has one end space (Finish). Someone sent there has won the race: the status line
  // says so, and ▶ (🏆 Results ▶, its only round) goes on without asking.
  assert(!(await page.locator('[data-race-finish]').count()), 'nobody on Finish yet: no race line');
  await page.getByLabel('Send to').selectOption({ label: 'Finish' });
  await page.locator('[data-race-finish]').waitFor();
  const raceSaid = await page.locator('[data-race-finish]').innerText();
  assert(/^🏁 (Ann|Bob) reached Finish$/.test(raceSaid), `the status line says who reached the finish (${raceSaid})`);
  await page.locator('[data-round-nav] .next').click();
  await statusLineIn(page, { hasText: 'Game over' }).waitFor();
  assert(!(await confirmStrip(page).count()), 'the race won, ▶ goes on without asking');

  // Twelve players: the stats strip is one row of compact cards, and it never covers a space (Finish is low down). A
  // plated Pot gets a card of its own after theirs, in the same row.
  section('Twelve players on the board');
  const crowd = { ...g, id: 'g_board_crowd', title: 'Board crowd', settings: { ...g.settings, maxPlayers: 12 } };
  crowd.players = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jay', 'Kim', 'Lou'].map((name, i) => ({
    id: `p${i + 1}`,
    name,
    color: ['#e6194b', '#56b4e9', '#f0e442', '#1f3a93', '#d55e00', '#f2f2f2', '#009e73', '#cc79a7', '#911eb4', '#9a6324', '#bfef45', '#f032e6'][i],
  }));
  // (With a zone to send them all to.)
  crowd.rounds = [{ ...board, zones: [{ id: 'z_shadow', name: 'Shadow Realm', slide: { background: { color: '#2a0845' }, elements: [] } }] }];
  crowd.statFields = [
    { id: 'f_pot', name: 'Pot', type: 'number', start: 500, symbol: '🏦', audience: 'sheet', display: 'counter', owner: 'game', onPlates: true },
  ];
  const crowdFile = resultsPath('boardgame-crowd.json');
  writeFileSync(crowdFile, JSON.stringify(crowd));
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctx2.newPage();
  host.on('pageerror', (e) => errors.push(`[crowd] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, crowdFile);
  await host.getByText(/^Opened “/).waitFor();
  await host.getByRole('button', { name: '▶ Play' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud.on('pageerror', (e) => errors.push(`[crowd audience] ${e.message}`));
  await aud.setViewportSize({ width: 1280, height: 720 });
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.locator('.bh').waitFor();
  if (await aud.locator('.title-card').count())
    await stageBoxIn(host)
      .locator('.title-card')
      .click()
      .catch(() => {});
  await aud.locator('[data-space="b8"]').waitFor();
  await aud.waitForTimeout(600);
  assert(
    (await aud.locator('.space .label').count()) === 0 && (await host.locator('.stage .space .label').count()) === 0,
    'a game saved before names could be hidden: no names in the audience window, nor in the host’s copy',
  );
  const cards = aud.locator('.strip .card');
  const all = aud.locator('.strip :is(.card, [data-counter-card])');
  const tops = await all.evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
  const potCardText = (await aud.locator('.strip [data-counter-card="f_pot"]').innerText()).replace(/\s+/g, ' ').trim();
  assert(
    (await cards.count()) === 12 && (await all.count()) === 13 && tops.length === 1 && potCardText === 'Pot 🏦500',
    `the stats strip is one row of 13 cards: 12 players’ and the Pot’s (rows at ${tops.join(', ')}; ${potCardText})`,
  );
  const cut = await all.evaluateAll(
    (els) => els.filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < -0.5).length,
  );
  assert(cut === 0, `none of the 13 cards goes past the window's edge (${cut})`);
  const stripTop = (await aud.locator('.bg > .strip').boundingBox()).y;
  const lowest = await aud.locator('[data-space]').evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().bottom)));
  assert(lowest <= stripTop + 1, `no space is under the stats strip (lowest space ends at ${Math.round(lowest)}, the strip starts at ${Math.round(stripTop)})`);
  const piecesLow = await aud.locator('.tok.on-board').evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().bottom)));
  assert(piecesLow <= stripTop + 1, 'nor a piece');
  if (process.env.SHOTS) await aud.screenshot({ path: `${process.env.SHOTS}/boardgame-crowd.png` });
  // Everyone sent to the zone, and it on screen: 12 pieces are wider than the board in one row, so they wrap (none is cut
  // off at its edges).
  await host.evaluate(() => document.activeElement?.blur?.());
  await host.keyboard.press('0');
  await host.getByLabel('Send to').selectOption({ label: '🌀 Shadow Realm' });
  await host.getByLabel('On screen', { exact: true }).selectOption({ label: '📺 Shadow Realm' });
  await aud.waitForFunction(() => document.querySelectorAll('.zone-players .tok').length === 12);
  const inZone = await aud.locator('.zone-players').evaluate((z) => {
    const area = z.closest('.play-area').getBoundingClientRect();
    const rs = [...z.querySelectorAll('.tok, .tok *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const rows = new Set([...z.querySelectorAll('.tok')].map((t) => Math.round(t.getBoundingClientRect().top))).size;
    return { rows, left: Math.round(Math.min(...rs.map((r) => r.left)) - area.left), right: Math.round(area.right - Math.max(...rs.map((r) => r.right))) };
  });
  assert(inZone.left >= 0 && inZone.right >= 0, `12 players in a zone on screen: none cut off at the edges (${JSON.stringify(inZone)})`);
  if (process.env.SHOTS) await aud.screenshot({ path: `${process.env.SHOTS}/boardgame-crowd-zone.png` });
  await ctx2.close();

  // Six players, long names beside short ones: each card gets an even share, no wider than it needs, so the short names
  // stay whole and only the long ones are cut (each card used to shrink in proportion to its width: "Ann" down to "A").
  section('Six long and short names on the stats strip');
  const six = { ...crowd, id: 'g_board_six', title: 'Board six', statFields: [] };
  six.players = ['Ann', 'Bartholomew Fitzgerald-Worthington III', 'Xx_NoScope_Gamer_xX', 'Zoë', 'Christopher', 'Siobhán Ní Bhriain'].map((name, i) => ({
    id: `p${i + 1}`,
    name,
    color: ['#e6194b', '#56b4e9', '#f0e442', '#1f3a93', '#d55e00', '#009e73'][i],
  }));
  const sixFile = resultsPath('boardgame-six.json');
  writeFileSync(sixFile, JSON.stringify(six));
  const ctx6 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host6 = await ctx6.newPage();
  host6.on('pageerror', (e) => errors.push(`[six] ${e.message}`));
  await host6.goto(pathToFileURL(file).href);
  await openGameFile(host6, sixFile);
  await host6.getByText(/^Opened “/).waitFor();
  await host6.getByRole('button', { name: '▶ Play' }).click();
  await host6.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const [aud6] = await Promise.all([host6.waitForEvent('popup'), host6.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud6.on('pageerror', (e) => errors.push(`[six audience] ${e.message}`));
  await aud6.setViewportSize({ width: 1280, height: 720 });
  await host6.getByRole('button', { name: 'Start game ▶' }).click();
  await host6.locator('.bh').waitFor();
  if (await aud6.locator('.title-card').count())
    await stageBoxIn(host6)
      .locator('.title-card')
      .click()
      .catch(() => {});
  await aud6.locator('.strip .card').nth(5).waitFor();
  await aud6.waitForTimeout(400);
  const names6 = await aud6
    .locator('.strip .card .name')
    .evaluateAll((els) => Object.fromEntries(els.map((e) => [e.textContent.trim(), e.scrollWidth > e.clientWidth + 1 ? 'cut' : 'whole'])));
  assert(
    ['Ann', 'Zoë', 'Christopher'].every((n) => names6[n] === 'whole') && names6['Bartholomew Fitzgerald-Worthington III'] === 'cut',
    `six on the strip: the short names whole, the longest cut (${JSON.stringify(names6)})`,
  );
  const row6 = await aud6.locator('.bg > .strip').evaluate((s) => {
    const r = s.getBoundingClientRect();
    const cs = [...s.querySelectorAll('.card')].map((c) => c.getBoundingClientRect());
    return { tops: new Set(cs.map((c) => Math.round(c.top))).size, inside: cs.every((c) => c.left >= r.left - 1 && c.right <= r.right + 1) };
  });
  assert(row6.tops === 1 && row6.inside, `and the six cards are one row inside the strip (${JSON.stringify(row6)})`);
  if (process.env.SHOTS) await aud6.screenshot({ path: `${process.env.SHOTS}/boardgame-six.png` });
  await ctx6.close();

  // Twelve long names in one window at 1280×720 (beside the stage): the turn order, opened, wraps onto many rows, and a
  // move that stops at the fork has its "which way?" row in view (the turn's part is at the column's foot; the stage
  // doesn't move). (A second board after it, for the Steps box going into another round.)
  section('A fork under a long turn order, one window at 1280×720');
  const longNames = [
    'xXx_DarkLord_Skibidi_420_xXx',
    'TheRealMcCoy Bartholomew',
    'Cat',
    'Mrs. Featherstonehaugh',
    'EveEveEveEveEveEve',
    'Fay',
    'Gustavo Fring Fan Club',
    'Hal',
    'Ivy-Rose Montgomery',
    'JJ',
    'Kimberly Kardashian',
    'Louis the Fourteenth',
  ];
  const long = {
    ...crowd,
    id: 'g_board_long',
    title: 'Board long names',
    players: crowd.players.map((p, i) => ({ ...p, name: longNames[i] })),
    // (The first board has a long name shown at its right edge; the second moves by a wheel of words.)
    rounds: [
      { ...crowd.rounds[0], spaces: [...board.spaces, sp('b9', 'The Very Long Lava Pit of Doom', 1860, 760, [], { showName: true })] },
      { ...crowd.rounds[0], id: 'r_bg2', name: 'Board two', mover: { kind: 'wheel', wheel: 'w_words' } },
    ],
  };
  const longFile = resultsPath('boardgame-long.json');
  writeFileSync(longFile, JSON.stringify(long));
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const one = await ctx3.newPage();
  one.on('pageerror', (e) => errors.push(`[long names] ${e.message}`));
  await one.goto(pathToFileURL(file).href);
  await openGameFile(one, longFile);
  await one.getByText(/^Opened “/).waitFor();
  // A long name at the right edge moves in to stay on the board, in the editor and on stream (it was cut off).
  const lavaIn = (where) =>
    one.evaluate((sel) => {
      const [frame, label] = sel.split(' | ').map((q) => document.querySelector(q)?.getBoundingClientRect());
      return label && frame ? { left: Math.round(label.left - frame.left), right: Math.round(frame.right - label.right) } : null;
    }, where);
  await roundTabsIn(one, { hasText: 'Board game' }).click();
  await one.locator('.canvas [data-space="b9"] .label').waitFor();
  const lavaEditor = await lavaIn('.canvas-box | .canvas [data-space="b9"] .label');
  assert(
    lavaEditor.right >= 0 && lavaEditor.left >= 0,
    `a long name at the board's right edge is all on the board in the editor (${JSON.stringify(lavaEditor)})`,
  );
  await one.getByRole('button', { name: '▶ Play' }).click();
  await one.getByRole('button', { name: 'Start game ▶' }).click();
  await one.locator('.bh').waitFor();
  if (await stageBoxIn(one).locator('.title-card').count()) await stageBoxIn(one).locator('.title-card').click();
  await one.locator('.stage [data-space="b9"] .label').waitFor();
  const lavaStage = await lavaIn('.stage .play-area | .stage [data-space="b9"] .label');
  assert(lavaStage.right >= 0 && lavaStage.left >= 0, `and on the stage (${JSON.stringify(lavaStage)})`);
  await one.locator('.bh [data-turn-order]').getByRole('button', { name: '✎ Change' }).click();
  await one.locator('.bh .ord').first().waitFor();
  const stageAt = () =>
    one.evaluate(() => ({
      stage: Math.round(document.querySelector('.stage-box').getBoundingClientRect().top),
      scrolled: document.querySelector('main.play').scrollTop,
    }));
  const stageBefore = await stageAt();
  // 3 from Start: through Space 2 onto the Fork, with 1 to go.
  await one.getByLabel('Steps').fill('3');
  await one.getByLabel('Steps').press('Enter');
  await one.locator('.fork button.good').first().waitFor();
  const forkInView = await one
    .waitForFunction(
      () => {
        const r = document.querySelector('.fork button.good').getBoundingClientRect();
        return !!document.elementFromPoint(r.left + 5, r.top + 5)?.closest('.fork');
      },
      null,
      { timeout: 5000 },
    )
    .then(
      () => true,
      () => false,
    );
  const forkBox = await one.locator('.fork button.good').first().boundingBox();
  assert(forkInView, `the fork's "which way?" buttons come into view, where a click reaches them (first at y ${Math.round(forkBox.y)})`);
  const stageAfter = await stageAt();
  assert(
    JSON.stringify(stageAfter) === JSON.stringify(stageBefore),
    `and the stage stays where it was (${JSON.stringify(stageBefore)} → ${JSON.stringify(stageAfter)})`,
  );
  if (process.env.SHOTS) await one.screenshot({ path: `${process.env.SHOTS}/boardgame-fork-long.png` });
  // Ctrl+Z of that move puts its 3 back in the Steps box. Then on to the next board: its first turn starts with an empty
  // box (the count undone on the last board isn't for this one).
  const stepsBox = one.getByLabel('Steps');
  await one.evaluate(() => document.activeElement?.blur?.());
  await one.keyboard.press('Control+z');
  const countBack = await one
    .waitForFunction(() => document.querySelector('.bh input[aria-label="Steps"]')?.value === '3', null, { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(countBack && !(await one.locator('.fork').count()), `Ctrl+Z of the move to the fork puts its count back (${await stepsBox.inputValue()})`);
  // (Next: <round> ▶ and its answer each ignore a click in their first moment: the second half of a double-click.)
  const leave = confirmStrip(one);
  for (let i = 0; !(await leave.count()); i++) {
    if (i === 10) throw new Error('Assertion failed: Next: … ▶ asks “Leave Board game for …?”');
    await one.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
    await leave.waitFor({ timeout: 1000 }).catch(() => {});
  }
  for (let i = 0; await leave.count(); i++) {
    if (i === 10) throw new Error('Assertion failed: Next: … ▶ on “Leave Board game for …?” goes on to the next board');
    await leaveAnswer(one).click();
    await leave.waitFor({ state: 'detached', timeout: 1000 }).catch(() => {});
  }
  await one.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '◀ Previous round' && !b.disabled));
  await one.locator('.bh').waitFor();
  const emptied = await one
    .waitForFunction(() => document.querySelector('.bh input[aria-label="Steps"]')?.value === '', null, { timeout: 3000 })
    .then(
      () => true,
      () => false,
    );
  assert(
    emptied && (await stepButton(one, '🎡 Spin to move').count()) === 1 && (await mainLabel(one)) === '🎡 Spin ▶',
    `the next board starts with an empty Steps box and the slot's 🎡 Spin to move (${await stepsBox.inputValue()}, ${await mainLabel(one)})`,
  );
  // Its wheel's slices are words: once it lands, the host is told to type the steps (it used to say nothing).
  await stepButton(one, '🎡 Spin to move').click();
  const typeSteps = toastsIn(one, { hasText: 'No number on “' });
  await typeSteps.waitFor({ timeout: 8000 });
  assert(
    /No number on “(One|Two|Three)”: type the steps/.test(await typeSteps.innerText()) && (await stepsBox.inputValue()) === '',
    `a wheel of words: “${await typeSteps.innerText()}”, the Steps box left empty`,
  );
  await ctx3.close();

  section('Esc on a movement wheel with its score effect not given');
  // Its slices give +$100 each. A board game's own wheel has no tool step to ask in the check: the first Esc says so in
  // the status line and the wheel stays, a second one closes it without them (it closed at once).
  const paid = {
    ...g,
    id: 'g_board_paid',
    title: 'Board paid',
    wheels: g.wheels.map((w) =>
      w.id === 'w_move' ? { ...w, segments: w.segments.map((s) => ({ ...s, scoreAction: { kind: 'addPoints', amount: 100 } })) } : w,
    ),
  };
  const paidFile = resultsPath('boardgame-paid.json');
  writeFileSync(paidFile, JSON.stringify(paid));
  const ctx4 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const four = await ctx4.newPage();
  four.on('pageerror', (e) => errors.push(`[paid wheel] ${e.message}`));
  await four.goto(pathToFileURL(file).href);
  await openGameFile(four, paidFile);
  await four.getByText(/^Opened “/).waitFor();
  await four.getByRole('button', { name: '▶ Play' }).click();
  await four.getByRole('button', { name: 'Start game ▶' }).click();
  await four.locator('.bh').waitFor();
  if (await stageBoxIn(four).locator('.title-card').count()) await stageBoxIn(four).locator('.title-card').click();
  await four.getByRole('button', { name: '🎡 Spin to move' }).click();
  await four.locator('.ac').waitFor({ timeout: 8000 });
  const paidWheel = stageBoxIn(four).locator('.ov .wheel');
  await four.keyboard.press('Escape');
  await four.getByText('Score effect not given yet: Confirm or Skip it (Esc again closes without it)').waitFor();
  assert((await paidWheel.count()) === 1, 'Esc on a movement wheel with its score effect not given says so first, and the wheel stays');
  await four.keyboard.press('Escape');
  await paidWheel.waitFor({ state: 'detached' });
  assert(!(await four.locator('.ac').count()), 'Esc again closes it, its score effect with it');
  await ctx4.close();

  section('A movement wheel’s ↔ Move with its score effect not given: the first press says so, the second moves');
  // The same +$100 slices, each with a Forward 1 space for whoever's up. No tool step to ask in the check here either:
  // the first press says so in the status line and the wheel stays, a second one moves without the score effect.
  const paidMove = {
    ...paid,
    id: 'g_board_paid_move',
    title: 'Board paid move',
    wheels: paid.wheels.map((w) =>
      w.id === 'w_move' ? { ...w, segments: w.segments.map((s) => ({ ...s, actions: [{ id: `mv${s.id}`, do: 'steps', steps: 1, who: 'picker' }] })) } : w,
    ),
  };
  const paidMoveFile = resultsPath('boardgame-paid-move.json');
  writeFileSync(paidMoveFile, JSON.stringify(paidMove));
  const ctxMove = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const moving = await ctxMove.newPage();
  moving.on('pageerror', (e) => errors.push(`[paid move] ${e.message}`));
  await moving.goto(pathToFileURL(file).href);
  await openGameFile(moving, paidMoveFile);
  await moving.getByText(/^Opened “/).waitFor();
  await moving.getByRole('button', { name: '▶ Play' }).click();
  await moving.getByRole('button', { name: 'Start game ▶' }).click();
  await moving.locator('.bh').waitFor();
  if (await stageBoxIn(moving).locator('.title-card').count()) await stageBoxIn(moving).locator('.title-card').click();
  await moving.getByRole('button', { name: '🎡 Spin to move' }).click();
  await moving.locator('.ac').waitFor({ timeout: 8000 });
  const moveWheel = stageBoxIn(moving).locator('.ov .wheel');
  const forward = moving.locator('[data-tool-controls]').getByRole('button', { name: 'Forward 1 space', exact: true });
  await forward.click();
  await moving.getByText('Score effect not given yet: Confirm or Skip it (press the move again to go without it)').waitFor();
  assert(
    (await moveWheel.count()) === 1 && !(await toastsIn(moving, { hasText: 'Forward 1 space' }).count()),
    'a movement wheel’s Move with its score effect not given says so first: the wheel stays, nobody moves',
  );
  await forward.click();
  await moveWheel.waitFor({ state: 'detached', timeout: 5000 });
  const forwardSaid = toastsIn(moving, { hasText: 'Forward 1 space' });
  await forwardSaid.waitFor({ timeout: 5000 });
  assert((await forwardSaid.innerText()).includes('Ann'), `pressed again, the wheel goes and Ann moves on, without it (${await forwardSaid.innerText()})`);
  await ctxMove.close();

  section('A Chance wheel’s ↔ Move: it puts the wheel away, the slice’s other buttons wait under the landing box (MERGES-3-SPEC §B)');
  // One window (the panel is on stream). Chance, five on from Start, spins a wheel whose slices are “Back 3”: a score card
  // (+$100), ↔ Move −3 and +1 Coins. Back 3 from Chance is Trap Door, a secret space. Each player holds a “Get out of
  // jail” token that moves them one on.
  const chanceSlice = (i) => ({
    id: `ch${i}`,
    label: 'Back 3',
    color: ['#f00', '#00f'][i],
    weight: 1,
    actions: [
      { id: `card${i}`, do: 'score', amount: 100, card: true },
      { id: `back${i}`, do: 'steps', steps: -3, who: 'party' },
      { id: `coin${i}`, do: 'stat', field: 'f_coins', op: 'add', amount: 1, who: 'ask' },
    ],
  });
  const chance = {
    ...g,
    id: 'g_board_chance',
    title: 'Board chance',
    statFields: [
      { id: 'f_coins', name: 'Coins', type: 'number', start: 0, audience: 'sheet', display: 'counter', min: 0 },
      {
        id: 'f_jail',
        name: 'Get out of jail',
        type: 'number',
        start: 1,
        audience: 'sheet',
        display: 'counter',
        min: 0,
        spendCost: 1,
        onUse: [{ id: 'j1', do: 'steps', steps: 1, who: 'ask' }],
      },
    ],
    rounds: [
      {
        ...board,
        id: 'r_chance',
        mover: { kind: 'dice', dice: 'd6' },
        spaces: [
          sp('c0', 'Start', 300, 300, ['c1']),
          sp('c1', 'Space 2', 500, 300, ['c2']),
          sp('c2', 'Trap Door', 700, 300, ['c3'], { secret: true }),
          sp('c3', 'Space 4', 900, 300, ['c4']),
          sp('c4', 'Space 5', 1100, 300, ['c5']),
          sp('c5', 'Chance', 1300, 300, ['c6'], { onLand: [{ id: 'spin', do: 'wheel', wheel: 'w_chance' }] }),
          sp('c6', 'Finish', 1500, 300, []),
        ],
      },
    ],
    wheels: [{ id: 'w_chance', name: 'Chance', segments: [0, 1].map(chanceSlice), spinDurationMs: 800, removeAfterLanding: false }],
  };
  const chanceFile = resultsPath('boardgame-chance.json');
  writeFileSync(chanceFile, JSON.stringify(chance));
  const ctx5 = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const five = await ctx5.newPage();
  five.on('pageerror', (e) => errors.push(`[chance] ${e.message}`));
  five.on('dialog', (d) => d.accept());
  await five.goto(pathToFileURL(file).href);
  await openGameFile(five, chanceFile);
  await five.getByText(/^Opened “/).waitFor();
  await five.getByRole('button', { name: '▶ Play' }).click();
  await five.getByRole('button', { name: 'Start game ▶' }).click();
  await five.locator('.bh').waitFor();
  if (await stageBoxIn(five).locator('.title-card').count()) await stageBoxIn(five).locator('.title-card').click();
  await five.getByLabel('Steps').fill('5');
  await five.getByLabel('Steps').press('Enter');
  const landing = five.locator('[data-host-panel] [data-landing]');
  await landing.getByRole('button', { name: 'Spin Chance' }).click();
  const box = five.locator('[data-tool-controls]');
  // (A space's 🎡 Spin Chance puts the wheel up: 🎡 Spin! spins it.)
  await stepButton(box, '🎡 Spin!').click();
  const back3 = box.getByRole('button', { name: 'Back 3 spaces', exact: true });
  await back3.waitFor({ timeout: 8000 });
  // For Ann (the spin's “Who was it for?”): the coin, the card and the move are hers.
  await box.locator('.row', { hasText: 'Who was it for?' }).locator('.chip[data-player-id="p1"]').click();
  const coinWords = (
    await box
      .locator('.row', { has: five.getByRole('button', { name: 'Back 3 spaces', exact: true }) })
      .getByRole('button')
      .nth(1)
      .innerText()
  ).trim();
  const wheelUp = stageBoxIn(five).locator('.ov .wheel');
  // A score card left on the slice: asked about first, the wheel still up.
  await back3.click();
  await goOnCheck(five, { ready: true }).waitFor();
  assert(
    (await goOnCheck(five).innerText()).includes('isn’t given yet') && (await wheelUp.count()) === 1,
    `pressing Back 3 with the slice's score card not given asks about it first (${(await goOnCheck(five).innerText()).replace(/\s+/g, ' ')})`,
  );
  // A click opened it, not Esc: Esc is Not yet, and N again is the move without the card, in the move's own words.
  const goOnWords = (await anyway(five).innerText()).replace(/\s+/g, ' ').trim();
  const notYetWords = (await notYet(five).innerText()).replace(/\s+/g, ' ').trim();
  assert(goOnWords === 'Back 3 spaces without it N again' && notYetWords.endsWith('Esc'), `the check's buttons: “${goOnWords}” and “${notYetWords}”`);
  // Where the blue button was: the move waits for the card, not Next ▶.
  const spotStep = goOnCheck(five).locator('.spot .step');
  const spotWords = (await spotStep.count()) ? (await spotStep.innerText()).trim() : '(no spot)';
  assert((await spotStep.count()) === 1 && spotWords === 'Back 3 spaces', `the blue button's spot names the move (${spotWords})`);
  await five.keyboard.press('Escape');
  await goOnCheck(five).waitFor({ state: 'detached', timeout: 5000 });
  assert(
    (await wheelUp.count()) === 1 &&
      (await box.locator('[data-score-card]').count()) === 1 &&
      !(await toastsIn(five, { hasText: 'Back 3 spaces: Ann' }).count()),
    'Esc in it is Not yet: the wheel and its score card stay, and Ann hasn’t moved',
  );
  await back3.click();
  await goOnCheck(five, { ready: true }).waitFor();
  await quick(five, /^✔ Give Ann/).click();
  await wheelUp.waitFor({ state: 'detached', timeout: 5000 });
  const movedBack = toastsIn(five, { hasText: 'Back 3 spaces: Ann' });
  await movedBack.waitFor({ timeout: 5000 });
  assert(
    (await movedBack.innerText()).includes('Landed on ? (secret)') && (await landing.innerText()).includes('Landed on ?'),
    `given, the wheel goes and Ann walks back 3, onto the secret Trap Door: “? (secret)” in one window (${await movedBack.innerText()})`,
  );
  const kept = five.locator('.bh [data-kept-row]');
  assert(
    (await kept.count()) === 1 &&
      (await kept.innerText()).startsWith('From Chance → Back 3:') &&
      (await kept.getByRole('button').count()) === 1 &&
      (await kept.getByRole('button').innerText()).trim() === coinWords,
    `the slice's other button waits under the landing box, reading as it did in the wheel's box (${(await kept.innerText()).replace(/\s+/g, ' ')})`,
  );
  await kept.getByRole('button').click();
  const coinSaid = toastsIn(five, { hasText: `Chance → Back 3: ${coinWords}` });
  await coinSaid.waitFor({ timeout: 5000 });
  assert((await coinSaid.innerText()).includes('Ann'), `and it still works: for Ann, whom the spin was for (${await coinSaid.innerText()})`);
  // The Log says the move, never the secret space's name; nowhere in the page does.
  await five.keyboard.press('l');
  await logIn(five).waitFor();
  const logText = await logIn(five).innerText();
  const named = await five.evaluate(() => document.body.innerText.includes('Trap Door'));
  assert(logText.includes('Chance → Back 3: Back 3 spaces') && !named, `the Log has the move, and “Trap Door” is nowhere in the page (${named})`);
  await five.keyboard.press('l');
  // ▶ Spend on Ann's “Get out of jail”: one on, from Trap Door to Space 4.
  await five.keyboard.press('i');
  const players = five.getByRole('dialog', { name: 'Players' });
  await players
    .getByRole('group', { name: "Ann's card" })
    .locator('[data-token-line]', { hasText: 'Get out of jail' })
    .getByRole('button', { name: '▶ Spend', exact: true })
    .click();
  const jail = toastsIn(five, { hasText: 'Get out of jail' });
  await jail.waitFor({ timeout: 5000 });
  assert(
    (await jail.innerText()).includes('Forward 1 space: Ann · Landed on Space 4'),
    `a “Get out of jail” token with Move +1 moves Ann on (${await jail.innerText()})`,
  );
  for (let i = 0; i < 3 && (await players.count()); i++) await five.keyboard.press('Escape');
  await players.waitFor({ state: 'detached' });
  // Undo: the spend, the coin, then the move (one step each): Ann is back on Chance.
  await five.evaluate(() => document.activeElement?.blur?.());
  for (let i = 0; i < 3; i++) await five.keyboard.press('Control+z');
  assert(
    await until(async () => (await landing.innerText()).includes('Landed on Chance')),
    `Ctrl+Z takes back the spend, the coin and the move, one each: Ann is on Chance again (${await landing.innerText()})`,
  );
  // The kept row stays through the turn (Undo doesn't take it) and goes at Next turn ▶.
  assert((await kept.count()) === 1, 'the kept row stays through the turn, Ctrl+Z too');
  // The next spin drops it: a wheel up again is a new spin.
  await landing.getByRole('button', { name: 'Spin Chance' }).click();
  await kept.waitFor({ state: 'detached', timeout: 5000 });
  await stepButton(box, '🎡 Spin!').click();
  await back3.waitFor({ timeout: 8000 });
  // For Bob, still on Start: nowhere to go back to. The press says so and does nothing else (no check, the wheel stays).
  const forWhom = box.locator('.row', { hasText: 'Who was it for?' });
  await forWhom.locator('.chip[data-player-id="p2"]').click();
  await back3.click();
  await toastsIn(five, { hasText: 'Nowhere to go from here' }).waitFor({ timeout: 5000 });
  assert(
    (await wheelUp.count()) === 1 && (await back3.count()) === 1 && !(await goOnCheck(five).count()) && !(await kept.count()),
    'Back 3 for Bob on Start: “Nowhere to go from here”, and the wheel and its buttons stay',
  );
  await forWhom.locator('.chip[data-player-id="p2"]').click();
  await forWhom.locator('.chip[data-player-id="p1"]').click();
  // N in the Move's check: the move without the card. The wheel goes, Ann walks back 3 again, and the coin waits again.
  await back3.click();
  await goOnCheck(five, { ready: true }).waitFor();
  await five.keyboard.press('n');
  await wheelUp.waitFor({ state: 'detached', timeout: 5000 });
  await kept.waitFor({ timeout: 5000 });
  assert(
    !(await goOnCheck(five).count()) && (await landing.innerText()).includes('Landed on ?') && (await kept.innerText()).startsWith('From Chance → Back 3:'),
    `N in the check moves without the card: Ann is on the secret space again, the coin in a new kept row (${(await landing.innerText()).replace(/\s+/g, ' ')})`,
  );
  await mainButton(five, 'Next turn ▶').click({ modifiers: ['Shift'] });
  await kept.waitFor({ state: 'detached', timeout: 5000 });
  await ctx5.close();

  section('An off-board zone’s card and buttons, in one window (MERGES-3-SPEC §Z)');
  // One window (the panel is on stream). The Shadow Realm has notes and its own buttons: “Escape: roll dice” (a d6), a
  // shop, +$100 and a Send to Trap Door, a secret space. Ann is sent there on her turn.
  const zoneGame = {
    ...g,
    id: 'g_board_zone',
    title: 'Board zone',
    shops: [{ id: 'sh_realm', name: 'Realm shop', currency: 'score', stock: [] }],
    rounds: [
      {
        ...board,
        id: 'r_zone',
        mover: { kind: 'dice', dice: 'd6' },
        spaces: [
          sp('t0', 'Start', 300, 300, ['t1']),
          sp('t1', 'Space 2', 600, 300, ['t2']),
          sp('t2', 'Trap Door', 900, 300, ['t3'], { secret: true }),
          sp('t3', 'Finish', 1200, 300, []),
        ],
        zones: [
          {
            id: 'z_shadow',
            name: 'Shadow Realm',
            hostNotes: 'Roll a 6 to get out',
            slide: { background: { color: '#2a0845' }, elements: [] },
            actions: [
              { id: 'zd', do: 'dice', dice: 'd6' },
              { id: 'zs', do: 'shop', shop: 'sh_realm' },
              { id: 'zp', do: 'score', amount: 100, who: 'ask' },
              { id: 'zg', do: 'goto', space: 't2', who: 'party' },
              { id: 'zc', do: 'card', slide: { background: { color: '#2a0845' }, elements: [] }, to: 'trigger' },
            ],
          },
        ],
      },
    ],
  };
  const zoneFile = resultsPath('boardgame-zone.json');
  writeFileSync(zoneFile, JSON.stringify(zoneGame));
  const ctxZ = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const zp = await ctxZ.newPage();
  zp.on('pageerror', (e) => errors.push(`[zone] ${e.message}`));
  zp.on('dialog', (d) => d.accept());
  await zp.goto(pathToFileURL(file).href);
  await openGameFile(zp, zoneFile);
  await zp.getByText(/^Opened “/).waitFor();
  await zp.getByRole('button', { name: '▶ Play' }).click();
  await zp.getByRole('button', { name: 'Start game ▶' }).click();
  await zp.locator('.bh').waitFor();
  if (await stageBoxIn(zp).locator('.title-card').count()) await stageBoxIn(zp).locator('.title-card').click();
  await zp.getByLabel('Send to').selectOption({ label: '🌀 Shadow Realm' });
  const zoneLabel = stageBoxIn(zp).locator('[data-zone="z_shadow"]');
  await zoneLabel.waitFor();
  const zoneCard = zp.getByRole('dialog', { name: 'Zone: Shadow Realm' });
  const zoneWords = async () => (await zoneCard.innerText()).replace(/\s+/g, ' ');
  // The notes row: the zone's entry is a button that opens its card.
  const zoneNotes = hostPanelIn(zp).locator('[data-zone-notes="z_shadow"]');
  assert(
    (await zoneNotes.evaluate((b) => b.tagName)) === 'BUTTON' && (await zoneNotes.innerText()).includes('Roll a 6 to get out'),
    `one window: the zone's entry on the notes row is a button, with its notes (${await zoneNotes.innerText()})`,
  );
  assert((await zoneNotes.evaluate((b) => getComputedStyle(b).whiteSpace)) === 'normal', 'the zone’s entry on the notes row wraps, as a note does');
  await zoneNotes.click();
  await zoneCard.waitFor();
  const cardSays = await zoneWords();
  assert(
    cardSays.includes('📝 Roll a 6 to get out') &&
      cardSays.includes('In it: Ann') &&
      ['Roll d6', 'Open Realm shop', '+$100'].every((n) => cardSays.includes(n)) &&
      !(await zoneCard.getByRole('button', { name: /Run all|^▶ Start/ }).count()) &&
      !(await zoneCard.getByRole('button', { name: /Show to viewers|Hide from viewers/ }).count()),
    `…its card: the notes, who's in it, its buttons, and no ▶ Run all nor Show / Hide to viewers (${cardSays})`,
  );
  const toSecret = zoneCard.getByRole('button', { name: /^Send to / });
  assert(
    (await toSecret.innerText()).includes('?') && !cardSays.includes('Trap Door'),
    `one window: the zone's Send to a secret space says “?” (${await toSecret.innerText()})`,
  );
  await zp.keyboard.press('Escape');
  await zoneCard.waitFor({ state: 'detached' });
  assert(true, 'Esc closes a zone’s card');
  // 📍 Spaces…: the spaces, then the zones; a zone's line opens its card, the focus in it.
  const spacesList = zp.getByLabel("Open a space's card");
  const listLines = await spacesList.locator('option').allInnerTexts();
  assert(listLines.at(-1)?.trim() === '🌀 Shadow Realm', `📍 Spaces… lists the zone after the spaces (${listLines.join(' | ')})`);
  await spacesList.selectOption({ label: '🌀 Shadow Realm' });
  await zoneCard.waitFor();
  assert(await zoneCard.evaluate((c) => c.contains(document.activeElement)), 'its line in 📍 Spaces… opens the zone’s card, the focus in it');
  // Its button runs for whoever's turn it is (nobody picked), as one step named with the zone; Undo takes it back.
  const annCard = zp.locator('.stage .strip .card').first();
  await zoneCard.getByRole('button', { name: '+$100' }).click();
  await until(async () => (await toastsIn(zp).innerText()).includes('Shadow Realm: +$100'), 'the toast names the zone');
  await until(async () => (await annCard.innerText()).includes('$100'), 'the zone’s +$100 gives Ann the points');
  assert((await toastsIn(zp).innerText()).includes('Shadow Realm: +$100'), `a zone's button is one step named with it (${await toastsIn(zp).innerText()})`);
  await zp.keyboard.press('Control+z');
  await until(async () => !(await annCard.innerText()).includes('$100'), 'Ctrl+Z takes the zone’s +$100 back');
  assert(true, 'Ctrl+Z takes it back');
  await zp.keyboard.press('Escape');
  await zoneCard.waitFor({ state: 'detached' });
  // A click on its label on the stage (no piece in hand) opens it too; it's no Tab stop (the board stays one).
  assert((await zoneLabel.getAttribute('tabindex')) === '-1', 'the zone’s label is no Tab stop');
  assert((await zoneLabel.getAttribute('title')) === null, 'one window: the zone’s label has no tooltip (it would show over the stream’s stage)');
  await zoneLabel.click();
  await zoneCard.waitFor();
  assert(true, 'a click on the zone’s label on the stage opens its card');
  assert(
    !(await zoneLabel.evaluate((b) => b === document.activeElement)),
    'one window: a click on the zone’s label leaves the keys where they were (no focus ring on the stream’s stage)',
  );
  await zp.keyboard.press('Escape');
  await zoneCard.waitFor({ state: 'detached' });
  // While ✎ Edit board is on, the label is the plain one and the notes row's entry opens nothing: no card waits unseen to
  // pop up when editing ends.
  const editBoard = hostPanelIn(zp).getByRole('button', { name: /^✎ Edit board/ });
  await editBoard.click();
  await until(async () => (await editBoard.getAttribute('aria-pressed')) === 'true', '✎ Edit board is on');
  assert((await zoneLabel.evaluate((e) => e.tagName)) === 'DIV', 'while editing the board, the zone’s label is no button');
  await zoneLabel.dispatchEvent('click');
  await zoneNotes.click();
  await editBoard.click();
  await until(async () => (await editBoard.getAttribute('aria-pressed')) === 'false', '✎ Edit board is off');
  await zp.waitForTimeout(200);
  assert((await zoneCard.count()) === 0, 'a click on a zone’s label or notes while editing the board opens no card when editing ends');
  // On the turn of the player in it (Ann's), the turn box keeps its line and shows the zone's buttons under it, for her.
  const zoneTurn = hostPanelIn(zp).locator('[data-zone-turn]');
  await zoneTurn.waitFor();
  const turnSays = (await zoneTurn.innerText()).replace(/\s+/g, ' ').trim();
  const turnLine = await hostPanelIn(zp).locator('[data-turn-next]').getAttribute('title');
  assert(
    turnSays.startsWith('In 🌀 Shadow Realm (Ann):') &&
      ['Roll d6', 'Open Realm shop', '+$100'].every((n) => turnSays.includes(n)) &&
      turnSays.includes('Send to ?') &&
      !turnSays.includes('Trap Door') &&
      !!turnLine?.includes('Ann is in Shadow Realm'),
    `Ann's turn in the zone: its line, and the zone's buttons under it for her, its Send to a secret space saying “?” (${turnLine} · ${turnSays})`,
  );
  // Pressed, it says “?” in the toast and the panel's Last line too, both on stream in one window; Ctrl+Z puts Ann back.
  await zoneTurn.getByRole('button', { name: /^Send to / }).click();
  const sentToast = toastsIn(zp, { hasText: 'Shadow Realm: Send to' });
  await sentToast.waitFor();
  const lastLine = hostPanelIn(zp).locator('.last');
  await until(async () => (await lastLine.innerText()).includes('Shadow Realm: Send to'), 'the Last line names the zone’s Send to');
  const sentSays = await sentToast.innerText();
  const lastSays = await lastLine.innerText();
  assert(
    !sentSays.includes('Trap Door') && !lastSays.includes('Trap Door'),
    `one window: the turn row's Send to a secret space says “?” in the toast and the Last line (${sentSays} · ${lastSays})`,
  );
  await zoneTurn.waitFor({ state: 'detached' });
  await zp.keyboard.press('Control+z');
  await zoneTurn.waitFor();
  await zoneTurn.getByRole('button', { name: '+$100' }).click();
  await until(async () => (await annCard.innerText()).includes('$100'), 'the turn row’s +$100 gives Ann the points');
  await zp.keyboard.press('Control+z');
  await until(async () => !(await annCard.innerText()).includes('$100'), 'Ctrl+Z takes the turn row’s +$100 back');
  assert(true, 'the turn row’s buttons run for Ann, and Ctrl+Z takes it back');
  // With the zone's card open too, a 🤫 card from the turn row shows once, under the row (not under the card as well).
  await spacesList.selectOption({ label: '🌀 Shadow Realm' });
  await zoneCard.waitFor();
  await zoneTurn.getByRole('button', { name: /^🤫 Card/ }).click();
  const offers = zp.locator('[data-card-offer]');
  await offers.first().waitFor();
  await zp.waitForTimeout(200);
  assert(
    (await offers.count()) === 1 &&
      !(await zoneCard.locator('[data-card-offer]').count()) &&
      !(await zoneCard.evaluate((c) => !!c.parentElement?.querySelector('[data-card-offer]'))),
    `with the zone's card open and the turn row up, the turn row's 🤫 card is offered once, under the row (${await offers.count()})`,
  );
  // The offer sits under the row itself; one pressed on the open card shows once too, under the card (not under the row).
  assert(await zoneTurn.evaluate((r) => !!r.nextElementSibling?.matches('[data-card-offer]')), 'the turn row’s 🤫 card is under the row');
  await zoneCard.getByRole('button', { name: /^🤫 Card/ }).click();
  await until(async () => (await offers.count()) >= 2, 'the zone card’s 🤫 card is offered');
  await zp.waitForTimeout(200);
  const underCard = await zoneCard.evaluate((c) => c.parentElement?.querySelectorAll('[data-card-offer]').length ?? 0);
  assert(
    (await offers.count()) === 2 && underCard === 1,
    `with the turn row up, the zone card's 🤫 card is offered once, under the card (${await offers.count()} in all, ${underCard} under the card)`,
  );
  if (process.env.SHOTS) await zp.screenshot({ path: `${process.env.SHOTS}/boardgame-zone-turn.png` });
  await ctxZ.close();

  section('A Score button’s card off a wheel: a Thief space, ▶ Run all, a 🔒 token’s Spend (MERGES-3-SPEC §S)');
  // One window (the panel is on stream). Thief steals $200 as a card; Treasure gives a coin and steals as a card; Vault,
  // a secret space, steals as a card too; each player holds a 🔒 Lockpick whose Spend steals as a card. No negative
  // scores: a card is exact all the same.
  const stealCard = (id) => ({ id, do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } });
  const thiefGame = {
    ...g,
    settings: { ...g.settings, allowNegativeScores: false },
    id: 'g_board_thief',
    title: 'Board thief',
    statFields: [
      { id: 'f_coins', name: 'Coins', type: 'number', start: 0, audience: 'sheet', display: 'counter', min: 0 },
      { id: 'f_pick', name: 'Lockpick', type: 'number', start: 1, audience: 'hidden', display: 'counter', min: 0, spendCost: 1, onUse: [stealCard('pk')] },
    ],
    rounds: [
      {
        ...board,
        id: 'r_thief',
        mover: { kind: 'dice', dice: 'd6' },
        spaces: [
          sp('h0', 'Start', 300, 300, ['h1']),
          sp('h1', 'Thief', 600, 300, ['h2'], { onLand: [stealCard('st')] }),
          sp('h2', 'Treasure', 900, 300, ['h3'], { onLand: [{ id: 'tc', do: 'stat', field: 'f_coins', op: 'add', amount: 1, who: 'ask' }, stealCard('ts')] }),
          sp('h3', 'Vault', 1200, 300, ['h4'], { secret: true, onLand: [stealCard('vs')] }),
          sp('h4', 'Finish', 1500, 300, []),
        ],
      },
    ],
  };
  const thiefFile = resultsPath('boardgame-thief.json');
  writeFileSync(thiefFile, JSON.stringify(thiefGame));
  const ctxT = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const tp = await ctxT.newPage();
  tp.on('pageerror', (e) => errors.push(`[thief] ${e.message}`));
  tp.on('dialog', (d) => d.accept());
  await tp.goto(pathToFileURL(file).href);
  await openGameFile(tp, thiefFile);
  await tp.getByText(/^Opened “/).waitFor();
  await tp.getByRole('button', { name: '▶ Play' }).click();
  await tp.getByRole('button', { name: 'Start game ▶' }).click();
  await tp.locator('.bh').waitFor();
  if (await stageBoxIn(tp).locator('.title-card').count()) await stageBoxIn(tp).locator('.title-card').click();
  const blurT = () => tp.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  const [annT, bobT] = [0, 1].map((i) => tp.locator('.stage .strip .card').nth(i));
  // Ann lands on Thief: its button in the owed list puts the card up in the turn box; no score changes yet.
  await tp.getByLabel('Steps').fill('1');
  await tp.getByLabel('Steps').press('Enter');
  const landingT = tp.locator('[data-host-panel] [data-landing]');
  await landingT.getByRole('button', { name: 'Steal $200', exact: true }).click();
  const thiefCard = tp.locator('.bh [data-score-card^="wait-"]');
  await thiefCard.waitFor({ timeout: 5000 });
  assert(
    (await thiefCard.innerText()).includes('Thief: Steal $200') && (await thiefCard.getByRole('button', { name: 'Confirm', exact: true }).isDisabled()),
    `the Thief's steal card waits in the turn box, headed with what ran it, Confirm greyed until who it steals from is picked (${(await thiefCard.innerText()).replace(/\s+/g, ' ')})`,
  );
  // Ctrl+Z of the move (the press made no step of its own): Ann is back on Start, and the landing's card goes with it.
  await blurT();
  await tp.keyboard.press('Control+z');
  await until(async () => !(await tp.locator('[data-score-card^="wait-"]').count()), 'Ctrl+Z of the move takes the landing’s card off');
  assert(
    !(await landingT.count()) || !(await landingT.innerText()).includes('Thief'),
    'Ctrl+Z of the move takes the landing back, and its card with it (nothing left for Next turn ▶ to ask about)',
  );
  // Moved again, Steal $200 pressed on Thief's own card (where the turn landed): the card waits in the turn box.
  await tp.getByLabel('Steps').fill('1');
  await tp.getByLabel('Steps').press('Enter');
  await landingT.waitFor();
  await tp.getByLabel("Open a space's card").selectOption({ label: 'Thief' });
  const thiefSpace = tp.getByRole('dialog', { name: 'Space: Thief' });
  await thiefSpace.getByRole('button', { name: 'Steal $200', exact: true }).click();
  // (The card waits in the turn box: the owed list is by the blue button, HOST-UX-SPEC 3.2.)
  const landCard = tp.locator('.bh [data-score-card^="wait-"]');
  await landCard.waitFor({ timeout: 5000 });
  const underSpace = await thiefSpace.locator('xpath=..').locator('[data-score-card^="wait-"]').count();
  assert(
    underSpace === 0 && (await landCard.innerText()).includes('Thief: Steal $200'),
    `pressed on the landed space's own card, the steal card waits in the turn box, not under the space's card (${underSpace} there)`,
  );
  await thiefSpace.getByRole('button', { name: 'Close' }).click();
  await thiefSpace.waitFor({ state: 'detached' });
  // Next turn ▶ (N) asks about it while it waits; Esc is Not yet. (Once Ann's piece is there: while it's on its way the
  // blue button is Moving…, HOST-UX-SPEC 3.2.)
  await blurT();
  await mainButton(tp, 'Next turn ▶').waitFor();
  await tp.keyboard.press('n');
  await goOnCheck(tp, { ready: true }).waitFor();
  assert(
    (await goOnCheck(tp).innerText()).includes('“Thief: Steal $200” for Ann isn’t confirmed yet'),
    `Next turn ▶ asks about the landing's card first (${(await goOnCheck(tp).innerText()).replace(/\s+/g, ' ')})`,
  );
  await tp.keyboard.press('Escape');
  await goOnCheck(tp).waitFor({ state: 'detached' });
  // Steal from Bob, Confirm: exact, Bob goes below 0. Ctrl+Z takes both back and the card returns.
  await thiefCard.locator('.row', { hasText: 'Steal from:' }).locator('[data-player-id="p2"]').click();
  await thiefCard.getByRole('button', { name: 'Confirm', exact: true }).click();
  await until(async () => /[−-]\$200/.test(await bobT.innerText()) && (await annT.innerText()).includes('$200'), 'Confirm steals $200 from Bob, below 0');
  assert((await thiefCard.count()) === 0, 'Confirm takes $200 from Bob (below 0) for Ann, and the card goes');
  await blurT();
  await tp.keyboard.press('Control+z');
  await until(async () => !(await bobT.innerText()).includes('200') && (await thiefCard.count()) === 1, 'Ctrl+Z takes the steal back, and the card returns');
  assert(true, 'Ctrl+Z takes the steal back, and the card waits again');
  // Skip: dealt with. Next turn ▶ goes on without asking.
  await thiefCard.getByRole('button', { name: 'Skip', exact: true }).click();
  await thiefCard.waitFor({ state: 'detached' });
  await blurT();
  await tp.keyboard.press('n');
  await until(async () => (await tp.locator('.bh [data-turn-next]').innerText()).includes('Bob'), 'it’s Bob’s turn');
  assert((await goOnCheck(tp).count()) === 0, 'with its card skipped, Next turn ▶ goes on without asking');
  // ▶ Run all on Treasure's card (for Bob, whose turn it is): the coin is given, the card waits under the space's card.
  await tp.getByLabel("Open a space's card").selectOption({ label: 'Treasure' });
  const treasure = tp.getByRole('dialog', { name: 'Space: Treasure' });
  await treasure.getByRole('button', { name: '▶ Run all' }).click();
  const ranAll = toastsIn(tp, { hasText: 'Coins +1' });
  await ranAll.waitFor({ timeout: 5000 });
  const treasureCard = treasure.locator('xpath=..').locator('[data-score-card^="wait-"]');
  await treasureCard.waitFor({ timeout: 5000 });
  assert(
    (await ranAll.innerText()).includes('Treasure: Coins +1: Bob') && (await treasureCard.innerText()).includes('Treasure: Steal $200'),
    `▶ Run all gives the coin and leaves the steal card waiting under the space's card (${(await ranAll.innerText()).replace(/\s+/g, ' ')})`,
  );
  await treasureCard.getByRole('button', { name: 'Skip', exact: true }).click();
  await treasureCard.waitFor({ state: 'detached' });
  await treasure.getByRole('button', { name: 'Close' }).click();
  await treasure.waitFor({ state: 'detached' });
  // One window: Ann's 🔒 Lockpick spent (▶ Spend or use): its card waits at the top of the panel, naming no token;
  // Ctrl+Z of the Spend takes the card off with it.
  await blurT();
  await tp.keyboard.press('i');
  const playersT = tp.getByRole('dialog', { name: 'Players' });
  await playersT
    .getByRole('group', { name: "Ann's card" })
    .getByRole('button', { name: /^🔒 Token \d+: more$/ })
    .click();
  await openMenu(tp).getByRole('menuitem', { name: '▶ Spend or use' }).click();
  for (let i = 0; i < 3 && (await playersT.count()); i++) await tp.keyboard.press('Escape');
  await playersT.waitFor({ state: 'detached' });
  const spendCard = hostPanelIn(tp).locator('[data-score-card^="wait-"]');
  await spendCard.waitFor({ timeout: 5000 });
  const spendWords = (await spendCard.innerText()).replace(/\s+/g, ' ');
  assert(
    spendWords.includes('Ann spends or uses a token: Steal $200') && !spendWords.includes('Lockpick'),
    `one window: a 🔒 token's Spend card, at the top of the panel, names no token (${spendWords})`,
  );
  await blurT();
  await tp.keyboard.press('Control+z');
  await spendCard.waitFor({ state: 'detached', timeout: 5000 });
  assert(true, 'Ctrl+Z of the Spend takes its card off');
  // Bob lands on Vault, a secret space: in one window its card and Next turn ▶'s check say “? (secret)”, never its name.
  await tp.getByLabel('Steps').fill('3');
  await tp.getByLabel('Steps').press('Enter');
  await until(async () => (await landingT.count()) === 1 && (await landingT.innerText()).includes('?'), 'Bob lands on the secret Vault');
  await landingT.getByRole('button', { name: 'Steal $200', exact: true }).click();
  await thiefCard.waitFor({ timeout: 5000 });
  const vaultCard = (await thiefCard.innerText()).replace(/\s+/g, ' ');
  assert(
    vaultCard.includes('? (secret): Steal $200') && !vaultCard.includes('Vault'),
    `one window: a secret space's card in the turn box is headed “? (secret)” (${vaultCard})`,
  );
  await blurT();
  await mainButton(tp, 'Next turn ▶').waitFor();
  await tp.keyboard.press('n');
  await goOnCheck(tp, { ready: true }).waitFor();
  const vaultAsk = (await goOnCheck(tp).innerText()).replace(/\s+/g, ' ');
  const vaultNamed = await tp.evaluate(() => document.body.innerText.includes('Vault'));
  assert(
    vaultAsk.includes('“? (secret): Steal $200” for Bob isn’t confirmed yet') && !vaultNamed,
    `one window: Next turn ▶ asks about a secret space's card in its quiet words, and “Vault” is nowhere in the page (${vaultAsk})`,
  );
  await tp.keyboard.press('Escape');
  await goOnCheck(tp).waitFor({ state: 'detached' });
  if (process.env.SHOTS) await tp.screenshot({ path: `${process.env.SHOTS}/boardgame-thief.png` });
  await ctxT.close();

  section('A question space starts with its lander picked (HOST-UX-SPEC 1.11)');
  // Quiz asks a $200 question anyone may answer. Ann lands on it with nobody picked: run from the landing box, its
  // question goes up with Ann picked, so ✔ marks her; run from the blue button (▶ Start Quiz), the same.
  const blank = { background: { color: '#123' }, elements: [] };
  const quizGame = {
    ...g,
    id: 'g_board_quiz',
    title: 'Board quiz',
    rounds: [
      {
        ...board,
        id: 'r_quiz',
        mover: { kind: 'dice', dice: 'd6' },
        spaces: [
          sp('q0', 'Start', 300, 300, ['q1']),
          sp('q1', 'Quiz', 600, 300, ['q2'], { onLand: [{ id: 'qq', do: 'question', question: blank, answer: blank, value: 200 }] }),
          sp('q2', 'Finish', 900, 300, []),
        ],
      },
    ],
  };
  const quizFile = resultsPath('boardgame-quiz.json');
  writeFileSync(quizFile, JSON.stringify(quizGame));
  const ctxQ = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const qp = await ctxQ.newPage();
  qp.on('pageerror', (e) => errors.push(`[quiz] ${e.message}`));
  await qp.goto(pathToFileURL(file).href);
  await openGameFile(qp, quizFile);
  await qp.getByText(/^Opened “/).waitFor();
  await qp.getByRole('button', { name: '▶ Play' }).click();
  await qp.getByRole('button', { name: 'Start game ▶' }).click();
  await qp.locator('.bh').waitFor();
  if (await stageBoxIn(qp).locator('.title-card').count()) await stageBoxIn(qp).locator('.title-card').click();
  const blurQ = () => qp.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  const chipQ = (id) => qp.locator(`[data-host-players] [data-player-id="${id}"] .sel`);
  await qp.getByLabel('Steps').fill('1');
  await qp.getByLabel('Steps').press('Enter');
  const landingQ = qp.locator('[data-host-panel] [data-landing]');
  await landingQ.getByRole('button', { name: 'Ask the question', exact: true }).click();
  await until(async () => (await chipQ('p1').getAttribute('aria-pressed')) === 'true', 'Ann, who landed, is picked');
  assertEq(await chipQ('p2').getAttribute('aria-pressed'), 'false', 'the question up from the landing box: Ann, who landed, is picked, Bob isn’t');
  const rightQ = giveButtonIn(qp);
  await until(async () => (await rightQ.innerText()).includes('Ann'), '✔ names Ann');
  await rightQ.click();
  await until(async () => (await qp.locator('.stage .strip .card').nth(0).innerText()).includes('$200'), 'Ann gets $200');
  assert(true, '✔ marks Ann at once: +$200');
  // Run from the blue button instead: two Ctrl+Z take back the ✔ and the question, Ann is let go, and N (▶ Start Quiz)
  // runs the landing: Ann is picked again.
  await blurQ();
  await qp.keyboard.press('Control+z');
  await qp.keyboard.press('Control+z');
  await until(async () => !(await qp.locator('[data-asked]').count()), 'the question taken back');
  if ((await chipQ('p1').getAttribute('aria-pressed')) === 'true') await chipQ('p1').click();
  await until(async () => (await chipQ('p1').getAttribute('aria-pressed')) === 'false', 'nobody picked');
  // Run from Quiz's own card: the same (and its Ctrl+Z takes the question back, the landing not run).
  await qp.getByLabel("Open a space's card").selectOption({ label: 'Quiz' });
  const quizCard = qp.getByRole('dialog', { name: 'Space: Quiz' });
  await quizCard.getByRole('button', { name: 'Ask the question', exact: true }).click();
  await until(async () => (await chipQ('p1').getAttribute('aria-pressed')) === 'true', 'Ann, who landed, is picked');
  assertEq(await chipQ('p2').getAttribute('aria-pressed'), 'false', 'run from Quiz’s card: Ann, who landed, is picked');
  await until(async () => (await rightQ.innerText()).includes('Ann'), '✔ names Ann');
  assert(true, 'and ✔ names her');
  await quizCard.getByRole('button', { name: 'Close' }).click();
  await quizCard.waitFor({ state: 'detached' });
  await blurQ();
  await qp.keyboard.press('Control+z');
  await until(async () => !(await qp.locator('[data-asked]').count()), 'the question taken back');
  if ((await chipQ('p1').getAttribute('aria-pressed')) === 'true') await chipQ('p1').click();
  await until(async () => (await chipQ('p1').getAttribute('aria-pressed')) === 'false', 'nobody picked');
  await blurQ();
  await mainButton(qp, '▶ Start Quiz').waitFor();
  await qp.keyboard.press('n');
  await until(async () => (await chipQ('p1').getAttribute('aria-pressed')) === 'true', 'Ann, who landed, is picked');
  assertEq(await chipQ('p2').getAttribute('aria-pressed'), 'false', 'run from the blue button (▶ Start Quiz, N): Ann, who landed, is picked');
  await until(async () => (await rightQ.innerText()).includes('Ann'), '✔ names Ann');
  assert(true, 'and ✔ names her');
  await ctxQ.close();

  section('The owed list’s one of a kind asks who gets it; a passing Move run by the blue button leaves the old landing (HOST-UX-SPEC 1.10, 3.2)');
  // Gem's landing gives the one-of-a-kind Crown to the players picked: with Ann and Bob picked, its button in the turn
  // box asks who gets it; with Ann alone it gives it. Then Bob passes Spring (Move +2 when passed) and lands on Coin
  // (+$50): N (▶ Start what Bob owes) moves him on to Far, and Coin's landing doesn't run (he isn't on it); the blue
  // button then names Far.
  const crownGame = {
    ...g,
    id: 'g_board_crown',
    title: 'Board crown',
    statFields: [{ id: 'f_crown', name: 'Crown', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'sheet', display: 'counter' }],
    rounds: [
      {
        ...board,
        id: 'r_crown',
        mover: { kind: 'dice', dice: 'd6' },
        spaces: [
          sp('c0', 'Start', 200, 300, ['c1']),
          sp('c1', 'Gem', 400, 300, ['c2'], { onLand: [{ id: 'cg', do: 'stat', field: 'f_crown', op: 'add', amount: 1, who: 'selected' }] }),
          sp('c2', 'Spring', 600, 300, ['c3'], { onPass: [{ id: 'cs', do: 'steps', steps: 2, who: 'ask' }] }),
          sp('c3', 'Coin', 800, 300, ['c4'], { onLand: [{ id: 'cc', do: 'score', amount: 50, who: 'ask' }] }),
          sp('c4', 'Plain', 1000, 300, ['c5']),
          sp('c5', 'Far', 1200, 300, ['c6'], { onLand: [{ id: 'cf', do: 'score', amount: 25, who: 'ask' }] }),
          // (Not the end: reaching the last space finishes the race.)
          sp('c6', 'End', 1400, 300, []),
        ],
      },
    ],
  };
  const crownFile = resultsPath('boardgame-crown.json');
  writeFileSync(crownFile, JSON.stringify(crownGame));
  const ctxC = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const cp = await ctxC.newPage();
  cp.on('pageerror', (e) => errors.push(`[crown] ${e.message}`));
  await cp.goto(pathToFileURL(file).href);
  await openGameFile(cp, crownFile);
  await cp.getByText(/^Opened “/).waitFor();
  await cp.getByRole('button', { name: '▶ Play' }).click();
  await cp.getByRole('button', { name: 'Start game ▶' }).click();
  await cp.locator('.bh').waitFor();
  if (await stageBoxIn(cp).locator('.title-card').count()) await stageBoxIn(cp).locator('.title-card').click();
  const blurC = () => cp.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  const chipC = (id) => cp.locator(`[data-host-players] [data-player-id="${id}"] .sel`);
  const toastC = () => toastsIn(cp).innerText();
  await cp.getByLabel('Steps').fill('1');
  await cp.getByLabel('Steps').press('Enter');
  const crownBtn = cp.locator('[data-host-panel] [data-landing]').getByRole('button', { name: /Crown \+1/ });
  await crownBtn.waitFor();
  await chipC('p1').click();
  await chipC('p2').click();
  await until(async () => (await chipC('p2').getAttribute('aria-pressed')) === 'true', 'Ann and Bob picked');
  await crownBtn.click();
  await until(async () => (await toastC()).includes('Pick who gets Crown first'), 'the turn box’s Crown +1 asks');
  const crowned = async () => (await cp.locator('.stage .strip .card').allInnerTexts()).join(' ').includes('Crown');
  assert(!(await crowned()), 'Crown +1 in the turn box with Ann and Bob picked asks “Pick who gets Crown first” and gives nobody the Crown');
  await chipC('p2').click();
  await until(async () => (await chipC('p2').getAttribute('aria-pressed')) === 'false', 'Bob let go');
  await crownBtn.click();
  await until(async () => !(await toastC()).includes('Pick who'), 'Crown +1 runs');
  assert((await toastC()).includes('Crown'), `with Ann alone picked it gives her the Crown (${await toastC()})`);
  await chipC('p1').click();
  await until(async () => (await chipC('p1').getAttribute('aria-pressed')) === 'false', 'nobody picked');
  await blurC();
  await until(async () => (await mainLabel(cp)) === 'Next turn ▶', `Gem's landing run, the blue button is Next turn ▶ (${await mainLabel(cp)})`);
  await cp.keyboard.press('n');
  await cp.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  await cp.getByLabel('Steps').fill('3');
  await cp.getByLabel('Steps').press('Enter');
  await blurC();
  // (Once his piece is there: Moving… till then.) Spring's Move +2 needs no judgment (HOST-UX-SPEC 3.3's selfRuns, read
  // by the blue button too), so the blue button runs what he owes; as it moves him on, it doesn't promise the next turn
  // (where he lands is owed next). The owed list has a line for each.
  await mainButton(cp)
    .filter({ hasText: /^▶ Run what Bob owes/ })
    .waitFor();
  const owesC = await mainLabel(cp);
  const owedC = (await cp.locator('[data-host-panel] [data-landing]').innerText()).replace(/\s+/g, ' ');
  assert(
    owesC === '▶ Run what Bob owes (2)' && owedC.includes('Passed Spring') && owedC.includes('Landed on Coin'),
    `the blue button starts what passing Spring and landing on Coin owe (${owesC} · ${owedC})`,
  );
  // (N: Spring moved him on, so the turn stays for where he is now.)
  await cp.keyboard.press('n');
  await cp.locator('[data-host-panel] [data-landing]', { hasText: 'Landed on Far' }).waitFor();
  await cp.waitForTimeout(800);
  const bobC = await cp.locator('.stage .strip .card').nth(1).innerText();
  assert(!bobC.includes('$50') && !bobC.includes('$75'), `Coin’s landing doesn’t run once Spring moved Bob off it (${bobC.replace(/\s+/g, ' ')})`);
  await mainButton(cp, '▶ Far: +$25 ▶ next turn').waitFor();
  assert(!(await goOnCheck(cp).count()), `and the blue button then names Far, where he is (${await mainLabel(cp)})`);
  await ctxC.close();

  section('How to win: hidden until the host shows it, behind 🫣 Peek in one window (MERGES-3-SPEC §W)');
  // One window (the panel is on stream), each game in its own context. RULE is in no sample.
  const RULE = 'Collect four Narwhals then reach Finish';
  /** A board game whose How to win is RULE, ticked “Show it on the board” or not, opened and started in its own context. */
  const playWin = async (name, ticked, rounds = {}) => {
    const winGame = {
      ...g,
      id: `g_board_win_${name}`,
      title: `Board win ${name}`,
      rounds: [{ ...board, id: 'r_win', winNotes: RULE, winPublic: ticked, ...rounds }],
    };
    const winFile = resultsPath(`boardgame-win-${name}.json`);
    writeFileSync(winFile, JSON.stringify(winGame));
    const winCtx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
    const p = await winCtx.newPage();
    p.on('pageerror', (e) => errors.push(`[win ${name}] ${e.message}`));
    p.on('dialog', (d) => d.accept());
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, winFile);
    await p.getByText(/^Opened “/).waitFor();
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.bh').waitFor();
    if (await stageBoxIn(p).locator('.title-card').count()) await stageBoxIn(p).locator('.title-card').click();
    return { p, winCtx };
  };
  {
    const { p, winCtx } = await playWin('hidden', false);
    const line = hostPanelIn(p).locator('[data-win-line]');
    const onStage = stageBoxIn(p).locator('[data-win]');
    const ruleInPage = () => p.evaluate((r) => document.body.innerText.includes(r) || document.body.outerHTML.includes(r), RULE);
    await line.waitFor();
    assert(
      (await onStage.count()) === 0 && (await line.innerText()).replace(/\s+/g, ' ').trim() === '🏆 How to win (secret) 🫣 Peek' && !(await ruleInPage()),
      `an unticked How to win isn't on the board, and in one window the panel says “🏆 How to win (secret)”: its words nowhere in the page, not even a tooltip (${(await line.innerText()).replace(/\s+/g, ' ')})`,
    );
    // Held, 🫣 Peek reads it (⚠ Viewers see this beside it); let go, it's gone again.
    await line.getByRole('button', { name: /Peek/ }).hover();
    await p.mouse.down();
    await line.getByText(RULE).waitFor();
    assert(await line.locator('[data-peek-warn]').isVisible(), 'holding How to win’s 🫣 Peek shows the rule in its line, with ⚠ Viewers see this');
    await p.mouse.up();
    assert(await until(async () => !(await ruleInPage())), 'let go, the rule is nowhere in the page again');
    // 👁 Show to viewers: on the board, and in the line; the step never quotes it.
    await hostPanelIn(p).locator('[data-win-verb="show"]').click();
    await onStage.waitFor({ timeout: 5000 });
    assert(
      (await onStage.innerText()).includes(RULE) &&
        (await line.innerText()).includes(`🏆 ${RULE}`) &&
        (await hostPanelIn(p).locator('[data-win-verb="hide"]').count()) === 1 &&
        (await hostPanelIn(p)
          .getByRole('button', { name: /^Last: Show How to win to viewers/ })
          .count()) === 1,
      `👁 Show to viewers puts it on the board's top row and in the line, the Last step “Show How to win to viewers” (${(await line.innerText()).replace(/\s+/g, ' ')})`,
    );
    // Ctrl+Z: off the board again, and its words gone from the page.
    await p.evaluate(() => document.activeElement?.blur?.());
    await p.keyboard.press('Control+z');
    assert(
      await until(async () => (await onStage.count()) === 0 && !(await ruleInPage()) && (await hostPanelIn(p).locator('[data-win-verb="show"]').count()) === 1),
      'Ctrl+Z takes it off the board, and the line is “How to win (secret)” again',
    );
    await winCtx.close();
  }
  {
    const { p, winCtx } = await playWin('ticked', true);
    const onStage = stageBoxIn(p).locator('[data-win]');
    await onStage.waitFor();
    assert((await onStage.innerText()).includes(RULE), 'a ticked How to win is on the board from the start');
    // 🙈 Hide from viewers on a ticked one (tonight only).
    await hostPanelIn(p).locator('[data-win-verb="hide"]').click();
    await onStage.waitFor({ state: 'detached', timeout: 5000 });
    assert(
      (await hostPanelIn(p).locator('[data-win-line]').innerText()).replace(/\s+/g, ' ').trim() === '🏆 How to win (secret) 🫣 Peek' &&
        (await hostPanelIn(p).locator('[data-win-verb="show"]').count()) === 1,
      '🙈 Hide from viewers takes a ticked rule off the board: in one window its line is “How to win (secret)” with 👁 Show to viewers',
    );
    await winCtx.close();
  }
  {
    // A ticked How to win of only spaces: no empty 🏆 pill on the board, and no line (so no 🙈 Hide) in the panel.
    const { p, winCtx } = await playWin('blank', true, { winNotes: '   ' });
    // Anchor on the stage's top row, always drawn, so a count of 0 isn't read before the stage has drawn.
    await stageBoxIn(p).locator('.labels').waitFor({ state: 'attached' });
    assert(
      (await stageBoxIn(p).locator('[data-win]').count()) === 0 && (await hostPanelIn(p).locator('[data-win-line]').count()) === 0,
      'a ticked How to win of only spaces draws no 🏆 pill on the board, and the panel has no line for it',
    );
    await winCtx.close();
  }
  {
    // A space's 👁 Show to viewers button aimed at 🏆 How to win (W2): landing there and pressing it shows the real rule.
    const { p, winCtx } = await playWin('space', false, {
      mover: { kind: 'dice', dice: 'd6' },
      spaces: board.spaces.map((s) => (s.id === 'b1' ? { ...s, name: 'Oracle', onLand: [{ id: 'ow', do: 'reveal', win: true }] } : s)),
    });
    const onStage = stageBoxIn(p).locator('[data-win]');
    await p.getByLabel('Steps').fill('1');
    await p.getByLabel('Steps').press('Enter');
    const landing = p.locator('[data-host-panel] [data-landing]');
    const showWin = landing.getByRole('button', { name: 'Show How to win', exact: true });
    await showWin.waitFor({ timeout: 5000 });
    assert((await onStage.count()) === 0 && !(await p.evaluate((r) => document.body.innerText.includes(r), RULE)), 'before it’s pressed the rule is nowhere');
    await showWin.click();
    await onStage.waitFor({ timeout: 5000 });
    const said = toastsIn(p, { hasText: 'Show How to win' });
    await said.first().waitFor({ timeout: 5000 });
    assert(
      (await onStage.innerText()).includes(RULE) && (await said.count()) >= 1 && !(await said.first().innerText()).includes(RULE),
      `a space’s “Show How to win” button puts the rule on the board, its words never in what it says (${(await said.first().innerText()).replace(/\s+/g, ' ')})`,
    );
    await winCtx.close();
  }

  assert(!errors.length, 'no page errors' + (errors.length ? `: ${errors.join('; ')}` : ''));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boardgame.png` });
  console.log('boardgame: all passed');
} catch (e) {
  await failureShots('boardgame', page);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
