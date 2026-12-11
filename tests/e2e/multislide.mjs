// @ts-check
// Clues with several question slides: the host builds one in the clue editor (＋ Add slide, the tabs, moving, duplicating
// and deleting slides, each one an undo step), saves it, opens the pack again, then plays it: the main button goes
// Next slide ▶ (N) through the slides, ◀ Slide goes back, the audience window shows the slide the host is on, and then
// 👁 Reveal answer as before. A game made before clues had more slides still opens and plays as it did.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';
import {
  appFile,
  failureShots,
  addClassicRounds,
  flowButton,
  mainButton,
  mainLabel,
  nameGame,
  openGameFile,
  answerReplace,
  startNewGame,
  assert,
  launchChromium,
  boardIn,
  boardTilesIn,
  hostPanelIn,
  stageBoxIn,
  toastsIn,
  resultsPath,
  until,
} from './helpers.mjs';

const file = appFile();
const url = pathToFileURL(file).href;
const browser = await launchChromium();
const errors = [];

const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => (errors.push('dialog: ' + d.message()), d.accept()));

try {
  await page.goto(url);
  await addClassicRounds(page);
  await page.locator('.cat textarea').first().fill('Lore');

  // ---------- The clue editor ----------
  await page.locator('.tile').first().click();
  const dialog = page.getByRole('dialog', { name: 'Edit clue' });
  await dialog.waitFor();
  const tabs = dialog.getByRole('tablist', { name: 'Slides' });
  const tabNames = () => tabs.getByRole('tab').allInnerTexts();
  const q = dialog.locator('[data-field="q"]');
  const addSlide = dialog.getByRole('button', { name: '＋ Add slide' });
  // ＋ Add slide and ＋ 🤫 Card are the size of the slide's other buttons.
  {
    const sizes = await Promise.all(
      ['＋ Add slide', '＋ 🤫 Card', '⧉ Duplicate slide'].map(async (name) => (await dialog.getByRole('button', { name }).boundingBox()).height),
    );
    assert(
      sizes.every((h) => h === sizes[2]),
      `＋ Add slide and ＋ 🤫 Card are as tall as ⧉ Duplicate slide (${sizes.join(', ')})`,
    );
  }
  const undo = () => page.keyboard.press('Control+z');
  const redo = () => page.keyboard.press('Control+y');
  /** An opened game (answering Discard if it asks first about unsaved changes). */
  async function opened() {
    const ask = page.getByRole('dialog', { name: /^(Start a new game|Open|Reopen)/ });
    const done = page.getByText(/^Opened “/);
    if ((await Promise.race([done.waitFor().then(() => 'done'), ask.waitFor().then(() => 'ask')])) === 'ask') await answerReplace(page, 'Discard');
    await done.waitFor();
  }
  /** Click away from the text fields (Ctrl+Z in a field with typing of its own undoes the typing first). */
  const away = () => dialog.locator('header .value').click();
  /** The slide tab that's open comes to be this one within a few seconds. */
  const opens = (name) =>
    tabs
      .locator('[role="tab"][aria-selected="true"]', { hasText: name })
      .waitFor({ timeout: 3000 })
      .then(
        () => true,
        () => false,
      );
  // Ctrl+D, and whether the page kept it from the browser (which would bookmark the page).
  await page.evaluate(() => window.addEventListener('keydown', (e) => e.key.toLowerCase() === 'd' && (window.__lastD = e.defaultPrevented)));
  const ctrlD = async () => {
    await page.evaluate(() => (window.__lastD = undefined));
    await page.keyboard.press('Control+d');
    return page.evaluate(() => window.__lastD === true);
  };

  // One slide: the plain tabs, then the slide's group (＋ Add slide…), its 🗑 Delete slide greyed.
  assert(
    JSON.stringify(await tabNames()) === JSON.stringify(['Question slide', 'Answer slide (hidden until revealed)']),
    'a clue starts with its one question slide and the answer',
  );
  assert(await dialog.getByRole('button', { name: '🗑 Delete slide' }).isDisabled(), 'on a one-slide clue, the slide group’s 🗑 Delete slide is there, greyed');
  await q.fill('This started as a lead-in');
  await dialog.locator('[data-field="a"]').fill('Skibidi Toilet');
  // Ctrl+D on the only question slide's tab duplicates it too; on the Answer tab it does nothing. Neither bookmarks the page.
  await tabs.getByRole('tab', { name: 'Answer slide (hidden until revealed)' }).click();
  assert((await ctrlD()) && (await tabs.getByRole('tab').count()) === 2, 'Ctrl+D on the Answer tab does nothing (nor the browser’s Bookmark this page)');
  await tabs.getByRole('tab', { name: 'Question slide' }).click();
  assert(
    (await ctrlD()) && JSON.stringify(await tabNames()) === JSON.stringify(['Question 1', 'Question 2', 'Answer']),
    'Ctrl+D on the only question slide’s tab duplicates it',
  );
  await away();
  await undo();
  assert(
    (await opens('Question slide')) && (await q.inputValue()) === 'This started as a lead-in',
    'Ctrl+Z takes the copy back, the slide it was made from open',
  );
  // Alt+→ on the only slide's tab has nothing to move, so it goes to the tile beside, as anywhere else in the clue.
  const only = tabs.getByRole('tab', { name: 'Question slide' });
  await only.focus();
  await page.keyboard.press('Alt+ArrowRight');
  assert(await until(async () => (await q.inputValue()) === ''), 'Alt+→ on the only question slide’s tab goes to the tile beside');
  await only.focus();
  await page.keyboard.press('Alt+ArrowLeft');
  assert(await until(async () => (await q.inputValue()) === 'This started as a lead-in'), 'and Alt+← there comes back');
  // The same on the Answer's tab, which never moves (the tile beside opens on its question).
  const answerTab = tabs.getByRole('tab', { name: 'Answer slide (hidden until revealed)' });
  await answerTab.click();
  await page.keyboard.press('Alt+ArrowRight');
  assert(await until(async () => (await q.inputValue()) === ''), 'Alt+→ on the Answer’s tab goes to the tile beside');
  await answerTab.click();
  await page.keyboard.press('Alt+ArrowLeft');
  assert(await until(async () => (await q.inputValue()) === 'This started as a lead-in'), 'and Alt+← there comes back');

  await addSlide.click();
  assert(JSON.stringify(await tabNames()) === JSON.stringify(['Question 1', 'Question 2', 'Answer']), '＋ Add slide makes Question 1 · Question 2 · Answer');
  assert((await tabs.getByRole('tab', { name: 'Question 2' }).getAttribute('aria-selected')) === 'true', 'the new slide is open');
  assert(await q.evaluate((e) => e === document.activeElement), 'its question field has the focus, ready to type');
  assert((await q.inputValue()) === '', 'the new slide starts empty');
  assert(
    (await dialog.locator('label.field', { has: page.locator('[data-field="q"]') }).innerText()).includes('slide 2 of 2'),
    'the Question field says which slide it is',
  );
  await q.fill('It is a YouTube series');
  await addSlide.click();
  await q.fill('Toilets with heads');
  assert(
    (await dialog.locator('label.field', { has: page.locator('[data-field="q"]') }).innerText()).includes('slide 3 of 3'),
    'the Question field says Slide 3 of 3',
  );

  await page.screenshot({ path: resultsPath('multislide-editor.png') });
  // The first slide still has its own text.
  await tabs.getByRole('tab', { name: 'Question 1' }).click();
  assert((await q.inputValue()) === 'This started as a lead-in', 'Question 1 keeps its text');
  await q.fill('Lead-in: a meme from 2023');

  // Duplicate, move and delete: each one an undo step.
  await away();
  await tabs.getByRole('tab', { name: 'Question 2' }).click();
  await dialog.getByRole('button', { name: '⧉ Duplicate slide' }).click();
  assert((await tabs.getByRole('tab').count()) === 5, '⧉ Duplicate slide adds a copy');
  assert((await q.inputValue()) === 'It is a YouTube series', 'the copy opens, with the slide’s text');
  await away();
  await undo();
  assert((await tabs.getByRole('tab').count()) === 4 && (await opens('Question 2')), 'Ctrl+Z takes the copy back, the slide it was copied from open');
  await tabs.getByRole('tab', { name: 'Question 3' }).click();
  await dialog.getByRole('button', { name: 'Move slide earlier' }).click();
  assert(
    (await q.inputValue()) === 'Toilets with heads' && (await tabs.getByRole('tab', { name: 'Question 2' }).getAttribute('aria-selected')) === 'true',
    '◀ moves the slide earlier (it stays open)',
  );
  await away();
  await undo();
  assert((await opens('Question 3')) && (await q.inputValue()) === 'Toilets with heads', 'Ctrl+Z puts it back in its place, and shows it there');
  await dialog.getByRole('button', { name: '🗑 Delete slide' }).click();
  assert((await tabs.getByRole('tab').count()) === 3, '🗑 Delete slide takes it out');
  // (Another slide opened before the undo: the undo shows the one it brought back.)
  await tabs.getByRole('tab', { name: 'Question 1' }).click();
  await away();
  await undo();
  assert((await tabs.getByRole('tab').count()) === 4, 'Ctrl+Z brings the deleted slide back');
  assert((await opens('Question 3')) && (await q.inputValue()) === 'Toilets with heads', 'and opens it');
  await redo();
  assert((await tabs.getByRole('tab').count()) === 3, 'Ctrl+Y deletes it again');
  await undo();
  await tabs.getByRole('tab', { name: 'Question 3' }).click();
  assert((await q.inputValue()) === 'Toilets with heads', 'the slide came back with its text');
  // A double-click on 🗑 Delete slide deletes one: the slide opened in its place, under the same 🗑, stays.
  await tabs.getByRole('tab', { name: 'Question 2' }).click();
  await dialog.getByRole('button', { name: '🗑 Delete slide' }).dblclick();
  assert((await tabs.getByRole('tab').count()) === 3, `a double-click on 🗑 Delete slide deletes one slide (${await tabNames()})`);
  await away();
  await undo();
  assert(
    (await tabs.getByRole('tab').count()) === 4 && (await opens('Question 2')) && (await q.inputValue()) === 'It is a YouTube series',
    'and Ctrl+Z brings it back',
  );
  await tabs.getByRole('tab', { name: 'Question 3' }).click();

  // ---------- The tabs' keys ----------
  const selected = () => tabs.locator('[role="tab"][aria-selected="true"]');
  const focused = () =>
    page.evaluate(() => document.activeElement?.getAttribute('role') === 'tab' && document.activeElement.getAttribute('aria-selected') === 'true');
  assert((await tabs.locator('[role="tab"][tabindex="0"]').count()) === 1, 'the tabs are one Tab stop (the open slide’s)');
  await tabs.getByRole('tab', { name: 'Question 3' }).focus();
  await page.keyboard.press('ArrowLeft');
  assert(
    (await selected().innerText()) === 'Question 2' && (await focused()) && (await q.inputValue()) === 'It is a YouTube series',
    '← opens the slide before, with the focus on its tab',
  );
  await page.keyboard.press('End');
  assert((await selected().innerText()) === 'Answer', 'End: the answer');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  assert((await selected().innerText()) === 'Question 2', 'Home, →: the second slide');
  await page.keyboard.press('Alt+ArrowRight');
  assert(
    (await selected().innerText()) === 'Question 3' && (await q.inputValue()) === 'It is a YouTube series' && (await focused()),
    'Alt+→ on a tab moves the slide later (it stays open, its tab in focus)',
  );
  assert((await dialog.locator('header .value').innerText()) === '$200', 'and stays on this clue (not the clue beside it)');
  await undo();
  await tabs.getByRole('tab', { name: 'Question 2' }).click();
  assert((await q.inputValue()) === 'It is a YouTube series', 'Ctrl+Z puts it back');
  await page.keyboard.press('Control+d');
  assert(
    (await tabs.getByRole('tab').count()) === 5 && (await selected().innerText()) === 'Question 3' && (await focused()),
    'Ctrl+D on a tab duplicates the slide',
  );
  await page.keyboard.press('Delete');
  assert((await tabs.getByRole('tab').count()) === 4 && (await focused()), 'Delete on a tab deletes the slide (the focus stays on the tabs)');
  await toastsIn(page, { hasText: 'Deleted question slide 3' }).waitFor({ timeout: 3000 });
  assert(true, 'with a note saying so (Ctrl+Z brings it back)');
  // Many slides: short tab names on one line.
  await addSlide.click();
  await addSlide.click();
  assert(JSON.stringify(await tabNames()) === JSON.stringify(['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Answer']), 'five slides or more: short tab names (Q1, Q2…)');
  assert((await tabs.getByRole('tab', { name: 'Question 5' }).count()) === 1, 'that still read “Question 5” to a screen reader');
  const tops = await tabs.getByRole('tab').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  assert(tops === 1, 'the tabs stay on one line');
  await away();
  await undo();
  await undo();
  assert((await tabs.getByRole('tab').count()) === 4, 'Ctrl+Z takes the added slides back');
  await tabs.getByRole('tab', { name: 'Question 3' }).click();

  // ---------- The open slide's group, right after the tabs, and the tabs' menus ----------
  {
    const group = dialog.getByRole('group', { name: 'This slide' });
    await page.setViewportSize({ width: 1280, height: 720 });
    const [t, g, d] = await Promise.all([tabs.boundingBox(), group.boundingBox(), dialog.boundingBox()]);
    assert(
      !!t && !!g && !!d && Math.abs(t.y + t.height - (g.y + g.height)) < 8 && g.x >= t.x + t.width - 1 && g.x + g.width <= d.x + d.width,
      'at 1280×720 the slide’s group is on the tabs’ line, right after them',
    );
    await page.setViewportSize({ width: 1400, height: 900 });
    const first = await tabs.getByRole('tab', { name: 'Question 1' }).getAttribute('title');
    assert(first.startsWith('Question 1 · “Lead-in: a meme from 2023”'), `a tab’s tooltip gives its slide’s first words (${first.split('\n')[0]})`);
    // A right-click on a tab opens it, with its menu in the one order.
    await tabs.getByRole('tab', { name: 'Question 2' }).click({ button: 'right' });
    const items = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((x) => x.split('\n')[0].trim());
    const want = [
      '⧉ Duplicate slide',
      '📋 Copy slide',
      '📋 Paste as a new slide after it',
      '📋 Paste over it',
      '◀ Move earlier',
      '▶ Move later',
      '🗑 Delete slide',
    ];
    assert(
      JSON.stringify(items) === JSON.stringify(want) && (await selected().innerText()) === 'Question 2',
      `a right-click on a tab opens it and gives its menu (${items.join(' | ')})`,
    );
    await page.getByRole('menuitem', { name: /📋 Copy slide/ }).click();
    // 📋 Paste slide: the copy as a new slide right after the open one, one undo step.
    await group.getByRole('button', { name: '📋 Paste slide' }).click();
    assert(
      JSON.stringify(await tabNames()) === JSON.stringify(['Question 1', 'Question 2', 'Question 3', 'Question 4', 'Answer']) &&
        (await selected().innerText()) === 'Question 3' &&
        (await q.inputValue()) === 'It is a YouTube series',
      '📋 Paste slide puts the copy in as a new slide after the open one, and opens it',
    );
    await away();
    await undo();
    assert((await tabs.getByRole('tab').count()) === 4, 'one Ctrl+Z takes it out');
    // Ctrl+V on a tab pastes it after that slide too.
    await tabs.getByRole('tab', { name: 'Question 1' }).click();
    await page.keyboard.press('Control+v');
    assert(
      (await tabs.getByRole('tab').count()) === 5 && (await selected().innerText()) === 'Question 2' && (await q.inputValue()) === 'It is a YouTube series',
      'Ctrl+V on a tab pastes the copied slide after it',
    );
    await away();
    await undo();
    // The ▾ beside it pastes over the open slide instead (the Answer here), with Undo.
    await tabs.getByRole('tab', { name: 'Answer' }).click();
    await group.getByRole('button', { name: 'More ways to paste' }).click();
    await page.getByRole('menuitem', { name: '📋 Paste over the answer slide' }).click();
    const answer = dialog.locator('[data-field="a"]');
    assert((await answer.inputValue()) === 'It is a YouTube series', '▾ 📋 Paste over the answer slide replaces what’s on it');
    await away();
    await undo();
    assert((await answer.inputValue()) === 'Skibidi Toilet' && (await tabs.getByRole('tab').count()) === 4, 'and one Ctrl+Z puts the answer back');
    await tabs.getByRole('tab', { name: 'Question 3' }).click();
  }

  // The history names each step.
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page
    .getByRole('button', { name: /History/ })
    .first()
    .click();
  const history = await page.locator('main').innerText();
  for (const label of ['Added question slide 2 to Lore $200', 'Added question slide 3 to Lore $200', 'Edited question “Lead-in: a meme from 2023”'])
    assert(history.includes(label), `the history says “${label}”`);
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  assert((await page.locator('.tile').first().innerText()).includes('▤ 3'), 'the board tile shows it has 3 question slides');

  // ---------- Save, then open the pack again ----------
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: 'Save', exact: true })
      .click()
      .then(() => nameGame(page, 'Slides Night')),
  ]);
  const packPath = resultsPath('multislide.brainrot');
  await download.saveAs(packPath);
  const zip = await JSZip.loadAsync(await import('node:fs').then((fs) => fs.readFileSync(packPath)));
  const saved = JSON.parse(await zip.file('game.json').async('string'));
  const savedClue = saved.rounds[0].categories[0].clues[0];
  assert(savedClue.extraSlides?.length === 2 && savedClue.extraSlides.every((s) => s.id), 'the pack keeps the extra slides (with their ids)');

  await openGameFile(page, packPath);
  await opened();
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await page.locator('.tile').first().click();
  await dialog.waitFor();
  assert(
    JSON.stringify(await tabNames()) === JSON.stringify(['Question 1', 'Question 2', 'Question 3', 'Answer']),
    'the reopened pack has the clue’s three question slides',
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });

  // ---------- Play ----------
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await page.getByRole('button', { name: '＋ Add player' }).click();
  await page.getByRole('button', { name: '＋ Add player' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await hostPanelIn(page).waitFor();
  if (await page.getByRole('button', { name: 'Skip intro' }).count()) await page.getByRole('button', { name: 'Skip intro' }).click();
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  aud.on('pageerror', (e) => errors.push('[audience] ' + e.message));
  await boardIn(aud).waitFor();

  await boardTilesIn(boardIn(stageBoxIn(page)))
    .first()
    .click();
  const audSlide = aud.locator('.full[data-slide]');
  const audSays = async (n, text) => {
    await aud.locator(`.full[data-slide="${n}"]`).waitFor();
    await aud.locator('.full').getByText(text).waitFor();
    return true;
  };
  assert(await audSays(1, 'Lead-in: a meme from 2023'), 'the audience window shows slide 1');
  assert((await hostPanelIn(page).locator('[data-slidepos]').innerText()) === 'Slide 1 of 3', 'the host sees “Slide 1 of 3”');
  assert((await mainLabel(page)) === 'Next slide ▶' && (await mainButton(page).locator('kbd').innerText()) === 'N', 'the main button is Next slide ▶ (N)');
  assert(await flowButton(page, 'pager', '◀ Slide').isDisabled(), '◀ Slide is off on the first slide');
  assert(
    (await page.locator('.info .q').innerText()) === 'Lead-in: a meme from 2023' &&
      (await page.locator('.info .notes').first().innerText()) === 'It is a YouTube series',
    'the host info shows the slide on screen and the next one',
  );

  await mainButton(page).click();
  assert(await audSays(2, 'It is a YouTube series'), 'Next slide ▶ moves the audience window to slide 2');
  assert((await hostPanelIn(page).locator('[data-slidepos]').innerText()) === 'Slide 2 of 3', 'the host sees “Slide 2 of 3”');
  assert((await aud.getByText('Skibidi Toilet').count()) === 0, 'the answer is still hidden');
  await page.screenshot({ path: resultsPath('multislide-host.png') });

  // A player buzzes in (picked by hand) mid-way: the slides go on, nobody's pick is reset.
  await page.keyboard.press('1');
  await page.keyboard.press('n');
  assert(await audSays(3, 'Toilets with heads'), 'N goes to slide 3');
  assert((await hostPanelIn(page).locator('.p.on').count()) === 1, 'moving through the slides leaves the selected player alone');
  await page.keyboard.press('1');
  assert((await hostPanelIn(page).locator('.p.on').count()) === 0, '1 again lets go of the player');
  assert((await mainLabel(page)) === '👁 Reveal answer', 'on the last slide the main button is 👁 Reveal answer');

  await page.keyboard.press('Shift+N');
  assert(await audSays(2, 'It is a YouTube series'), 'Shift+N goes back a slide');
  await flowButton(page, 'pager', '◀ Slide').click();
  assert(await audSays(1, 'Lead-in: a meme from 2023'), '◀ Slide goes back too');
  // Clicking the slide goes on to the next one, then the answer.
  await stageBoxIn(page).locator('.full').click();
  assert(await audSays(2, 'It is a YouTube series'), 'clicking the slide shows the next one');
  await page.waitForTimeout(500);
  await page.keyboard.press('n');
  await audSays(3, 'Toilets with heads');
  await mainButton(page).click();
  await aud.locator('.full[data-slide="answer"]').getByText('Skibidi Toilet').waitFor();
  assert(true, '👁 Reveal answer shows the answer in the audience window');
  assert((await hostPanelIn(page).locator('[data-slidepos]').count()) === 0, 'with the answer up, no slide position');
  await page.keyboard.press('r');
  assert(await audSays(3, 'Toilets with heads'), 'hiding the answer goes back to the last slide');
  await page.keyboard.press('r');
  await page.keyboard.press('Escape');
  await boardIn(aud).waitFor();

  // Another clue (one slide) plays as always.
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(1)
    .click();
  await audSlide.waitFor();
  assert(
    (await hostPanelIn(page).locator('[data-slidepos]').count()) === 0 && (await mainLabel(page)) === '👁 Reveal answer',
    'a one-slide clue: no slide position, the main button reveals',
  );
  await page.keyboard.press('Escape');
  await boardIn(aud).waitFor();

  // ---------- A game made before clues had more slides ----------
  const text = (id, t) => ({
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
  });
  const slide = (id, t) => ({ background: { color: '#0a1a6b' }, elements: [text(id, t)] });
  const old = {
    id: 'g_old',
    version: 2,
    title: 'Old Night',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 8,
    },
    players: [{ id: 'p1', name: 'Ann', color: '#e6194b' }],
    rounds: [
      {
        id: 'r1',
        name: 'Old Board',
        mode: 'board',
        values: [100],
        dailyDoubleCount: 0,
        categories: [
          {
            id: 'c1',
            title: 'Old',
            clues: [{ id: 'k1', value: null, type: 'standard', questionSlide: slide('q1', 'An old question'), answerSlide: slide('a1', 'An old answer') }],
          },
        ],
      },
    ],
    media: [],
    audio: {},
    theme: {},
    wheels: [],
    dice: [],
  };
  const oldFile = resultsPath('multislide-old.json');
  writeFileSync(oldFile, JSON.stringify(old));
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Keep & leave', exact: true }).click();
  await openGameFile(page, oldFile);
  await opened();
  await page.getByRole('button', { name: 'Old Board', exact: true }).click();
  await page.locator('.tile').first().click();
  await dialog.waitFor();
  assert(
    JSON.stringify(await tabNames()) === JSON.stringify(['Question slide', 'Answer slide (hidden until revealed)']) &&
      (await q.inputValue()) === 'An old question',
    'an older game opens with its one question slide',
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '▶ Play' }).click();
  // (The game left in progress above can still be resumed: start this one anyway.)
  const anyway = page.getByRole('button', { name: 'Start a new game' });
  const start = page.getByRole('button', { name: 'Start game ▶' });
  if ((await Promise.race([anyway.waitFor().then(() => 'ask'), start.waitFor().then(() => 'start')])) === 'ask') await anyway.click();
  // (Start asks first when that game has points or tiles played: Start new game.)
  await startNewGame(page);
  await hostPanelIn(page).waitFor();
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .first()
    .click();
  // (The audience window closed with the last game: the host's own stage shows what viewers see.)
  await stageBoxIn(page).locator('.full[data-slide="1"]').getByText('An old question').waitFor();
  assert((await mainLabel(page)) === '👁 Reveal answer', 'it plays as before: the main button reveals');
  await mainButton(page).click();
  await stageBoxIn(page).locator('.full[data-slide="answer"]').getByText('An old answer').waitFor();
  assert(true, 'and the answer shows');

  assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nMulti-slide clues E2E passed.');
} catch (e) {
  console.error(e);
  console.error('Page errors:', errors);
  await failureShots('multislide', page);
  process.exitCode = 1;
} finally {
  await browser.close();
}
