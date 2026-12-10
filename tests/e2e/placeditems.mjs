// @ts-check
// Pictures placed in the editor (a slide's, the board's 🖼️ Board images) during the game. A right-click on one gives
// its group at the head of the moment's menu (the clue's own Reveal and Done stay under it); 🔓 Unlock it to move it,
// then it drags, resizes by its handles (a turned one too) and turns, each one Ctrl+Z; a board picture is found under a
// tile too. Cover it, take its cover off (Ctrl+Z puts it back), then 👁 Show to viewers. Two windows: the audience window
// follows. The editor's game never changes.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardTilesIn,
  editorReady,
  failureShots,
  launchChromium,
  menuLines,
  openGameFile,
  openMenu,
  packGame,
  png,
  resultsPath,
  section,
  sleep,
  stageBoxIn,
  until,
} from './helpers.mjs';

const file = appFile();
const files = { red: png(220, 30, 30, 60, 60), blue: png(40, 60, 220, 60, 60) };
/** @param {string} id @param {string} t */
const text = (id, t) => ({
  id,
  x: 160,
  y: 40,
  w: 1600,
  h: 160,
  rotation: 0,
  opacity: 1,
  zIndex: 1,
  kind: 'text',
  text: t,
  font: 'Inter',
  size: 90,
  weight: 700,
  italic: false,
  underline: false,
  uppercase: false,
  color: '#ffffff',
  align: 'center',
  vAlign: 'middle',
  lineHeight: 1.2,
  letterSpacing: 0,
  autoFit: true,
});
const pic = (/** @type {string} */ id, /** @type {string} */ media, /** @type {number} */ x, /** @type {number} */ y, extra = {}) => ({
  id,
  x,
  y,
  w: 400,
  h: 400,
  rotation: 0,
  opacity: 1,
  zIndex: 2,
  kind: 'image',
  media,
  fit: 'cover',
  ...extra,
});
const game = {
  id: 'g_placed_items',
  version: 2,
  title: 'Placed items',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: false,
    defaultTimerSeconds: 30,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
  },
  players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round 1',
      mode: 'board',
      values: [200],
      dailyDoubleCount: 0,
      decor: [pic('d1', 'blue', 1450, 650)],
      categories: [
        {
          id: 'c1',
          title: 'Pictures',
          clues: [
            {
              id: 'q1',
              value: null,
              type: 'standard',
              questionSlide: {
                background: {},
                elements: [text('t1', 'What is this?'), pic('e1', 'red', 300, 300, { locked: true }), pic('e2', 'blue', 1100, 300, { rotation: 30 })],
              },
              answerSlide: { background: {}, elements: [text('a1', 'Red')] },
            },
          ],
        },
        {
          id: 'c2',
          title: 'Plain',
          clues: [
            {
              id: 'q2',
              value: null,
              type: 'standard',
              questionSlide: { background: {}, elements: [text('t2', 'Q2')] },
              answerSlide: { background: {}, elements: [text('a2', 'A2')] },
            },
          ],
        },
      ],
    },
  ],
  media: Object.entries(files).map(([id, b]) => ({ id, name: `${id}.png`, mime: 'image/png', size: b.length, kind: 'image' })),
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
};
const packPath = resultsPath('placed-items.brainrot');
writeFileSync(packPath, await packGame(game, files));

const browser = await launchChromium();
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => (errors.push(`dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, packPath);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play').waitFor();
  await boardTilesIn(page).first().waitFor();
  const stage = stageBoxIn(page);
  const sb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await stage.locator('.stage').boundingBox());
  /** A point on the stage, in its 1920×1080. @param {number} x @param {number} y */
  const at = (x, y) => ({ x: sb.x + (x / 1920) * sb.width, y: sb.y + (y / 1080) * sb.height });
  /** Where an item's box is, in the stage's 1920×1080. @param {import('playwright-core').Locator} l */
  const where = async (l) => {
    const b = /** @type {{ x: number, y: number, width: number, height: number }} */ (await l.boundingBox());
    return { x: Math.round(((b.x - sb.x) / sb.width) * 1920), y: Math.round(((b.y - sb.y) / sb.height) * 1080), w: Math.round((b.width / sb.width) * 1920) };
  };
  /** Drag from one point to another (screen pixels). @param {{ x: number, y: number }} a @param {{ x: number, y: number }} b */
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };

  section('A board picture: its menu (under a tile too), unlocked, dragged');
  const p = at(1650, 850);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  const boardMenu = await menuLines(page);
  assert(
    boardMenu[0] === '# 🖼️ A picture on the board' && boardMenu.includes('🔓 Unlock it to move it') && boardMenu.includes('# Round 1'),
    `its group heads the board's menu (${boardMenu.slice(0, 3).join(' | ')} …)`,
  );
  // (One window: the editor's layers name files, so the full editor isn't offered.)
  assert(!boardMenu.some((l) => /Edit the board/.test(l)), `in one window its menu has no ⚙ Edit the board’s pictures… (${boardMenu.join(' | ')})`);
  await openMenu(page)
    .getByRole('menuitem', { name: /Unlock it to move it/ })
    .click();
  const decorHit = stage.locator('[data-placed-item="d1"]');
  await decorHit.waitFor();
  // (Clear of the lines it would snap to: the stage's middle and edges.)
  await drag(p, at(1450, 770));
  const moved = await where(decorHit);
  assert(Math.abs(moved.x - 1250) < 8 && Math.abs(moved.y - 570) < 8, `it dragged (${JSON.stringify(moved)})`);
  await page.keyboard.press('Control+z');
  await until(async () => Math.abs((await where(decorHit)).x - 1450) < 8, 'Ctrl+Z put it back');
  // Its 🗑 Take it off shows Delete once it's unlocked (locked, Delete does nothing, and the line shows no key): the
  // right-click picks it, so Delete then takes it off, and Ctrl+Z brings it back.
  assert(boardMenu.includes('🗑 Take it off (this game)'), 'locked, its 🗑 Take it off shows no key');
  const unlockedAt = await where(decorHit);
  await page.mouse.click(at(unlockedAt.x + 20, unlockedAt.y + 20).x, at(unlockedAt.x + 20, unlockedAt.y + 20).y, { button: 'right' });
  const looseMenu = await menuLines(page);
  assert(looseMenu.includes('🗑 Take it off (this game) · Delete'), `unlocked, its 🗑 Take it off shows Delete (${looseMenu.join(' | ')})`);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  await page.keyboard.press('Delete');
  await decorHit.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await decorHit.waitFor();
  assert(true, 'and Delete takes it off, as the line says (Ctrl+Z brings it back)');

  section('A slide’s pictures: the clue’s menu under theirs; a locked one unlocked; a turned one resized');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().click();
  await stage.locator('[data-slide]').waitFor();
  await stage.locator('.slide-area [data-el="e1"]').click({ button: 'right' });
  const slideMenu = await menuLines(page);
  assert(
    slideMenu[0] === '# 🖼️ A picture on the slide' && slideMenu.includes('👁 Reveal answer · N') && slideMenu.includes('▦ Done ▶ board'),
    'the picture’s group, then the clue’s own (Reveal answer, Done)',
  );
  assert(
    slideMenu.some((l) => l.startsWith('🎨 Edit the picture…')) && !slideMenu.some((l) => /Edit the slide/.test(l)),
    `in one window its menu edits the picture, with no ⚙ Edit the slide… (${slideMenu.join(' | ')})`,
  );
  await openMenu(page)
    .getByRole('menuitem', { name: /Unlock it to move it/ })
    .click();
  const e1 = stage.locator('.slide-area [data-placed-item="e1"]');
  await e1.waitFor();
  const e1a = await where(e1);
  const c = at(e1a.x + 200, e1a.y + 200);
  await drag(c, { x: c.x + 100, y: c.y });
  await until(async () => (await where(e1)).x > e1a.x + 50, 'the editor-locked picture moves once unlocked in play');
  assertEq(await stage.locator('[data-slide]').count(), 1, 'dragging it didn’t go on');
  await stage.locator('.slide-area [data-el="e2"]').click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Unlock it to move it/ })
    .click();
  const e2 = stage.locator('.slide-area [data-placed-item="e2"]');
  await e2.waitFor();
  // (Its middle: a turned box's corner is beside it.)
  await e2.click();
  const handle = e2.locator('.handle').nth(4);
  await handle.waitFor();
  const hb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await handle.boundingBox());
  const w0 = (await e2.evaluate((n) => /** @type {HTMLElement} */ (n).offsetWidth)) || 0;
  await drag({ x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }, { x: hb.x + 60, y: hb.y + 60 });
  await until(async () => (await e2.evaluate((n) => /** @type {HTMLElement} */ (n).offsetWidth)) > w0 + 30, 'a turned picture grows by its corner');

  section('Cover it, uncover it; two windows; undo');
  await e1.click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /numbered card/ })
    .click();
  await until(async () => (await stage.locator('.slide-area [data-el="e1"] .cover-card').count()) === 1, 'covered with a card');
  // ✕ Take its cover off: it shows as it is, and leaves the 🙈 Hidden here row; Ctrl+Z puts the cover back.
  await e1.click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Take its cover off/ })
    .click();
  await until(async () => (await stage.locator('.slide-area [data-el="e1"] .cover-card').count()) === 0, 'its cover taken off');
  assertEq(await page.locator('[data-cover-row]').count(), 0, 'nothing in the 🙈 Hidden here row');
  await page.keyboard.press('Control+z');
  await until(async () => (await stage.locator('.slide-area [data-el="e1"] .cover-card').count()) === 1, 'Ctrl+Z put its cover back');
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  aud.on('pageerror', (e) => errors.push(`[audience] ${e.message}`));
  await until(async () => (await aud.locator('.slide-area [data-el="e1"] .cover-card').count()) === 1, 'the audience window has it covered');
  assertEq(await aud.locator('.slide-area [data-el="e1"] img').count(), 0, 'nothing of the picture under its card for viewers');
  await e1.click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Show to viewers/ })
    .click();
  await until(async () => (await aud.locator('.slide-area [data-el="e1"] img').count()) === 1, 'uncovered for viewers');
  const audX = async () => aud.locator('.slide-area [data-el="e1"]').evaluate((n) => parseFloat(/** @type {HTMLElement} */ (n).style.left));
  assert((await audX()) > 350, `the audience window has the moved picture (left ${await audX()})`);
  for (let i = 0; i < 6; i++) await page.keyboard.press('Control+z');
  await until(async () => (await audX()) === 300, 'Ctrl+Z, again and again, puts it all back');

  section('The audience window closes: ⚙ Edit the slide… goes (its layers name the slide’s files), and so does an open menu');
  {
    const lost = page.locator('[data-audience-lost]');
    const slideEditor = page.locator('[data-items-editor]');
    const editSlide = openMenu(page).getByRole('menuitem', { name: /Edit the slide…/ });
    const words = stage.locator('.slide-area [data-el="t1"]');
    const photo = stage.locator('.slide-area [data-el="e1"]');
    await photo.click({ button: 'right' });
    await editSlide.click();
    await slideEditor.waitFor();
    await aud.close();
    await lost.waitFor();
    await slideEditor.waitFor({ state: 'detached' });
    assert(true, 'the slide’s editor went with the audience window, as one window never opens it');
    const [again] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Reopen (A)' }).click()]);
    again.on('pageerror', (e) => errors.push(`[audience] ${e.message}`));
    await lost.waitFor({ state: 'detached' });
    await photo.click({ button: 'right' });
    await editSlide.waitFor();
    await again.close();
    await lost.waitFor();
    await openMenu(page).waitFor({ state: 'detached' });
    assert(true, 'a menu open then closes: its lines were for two windows');
    await words.waitFor();
    await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Reopen (A)' }).click()]);
    await lost.waitFor({ state: 'detached' });
    // (The right-click picked it, if it's unlocked.)
    await page.keyboard.press('Control+z');
  }

  section('Points given and a picture picked: ▦ Done shows no Esc, as Esc puts the picture down first');
  // (Ann right before the answer is up: Esc would close the clue, ▦ Done ▶ board a way out with Esc on it.)
  await page.keyboard.press('1');
  await page.getByRole('button', { name: /^✔ Right Ann/ }).click();
  await page.getByRole('button', { name: /^✔ Right Ann/ }).waitFor({ state: 'detached' });
  await stage.locator('.slide-area [data-el="t1"]').click({ button: 'right' });
  const scoredMenu = await menuLines(page);
  assert(scoredMenu.includes('▦ Done ▶ board · Esc'), `points given, ▦ Done ▶ board shows Esc (${scoredMenu.join(' | ')})`);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  // (Ctrl+Z locked it again.)
  await stage.locator('.slide-area [data-el="e2"]').click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Unlock it to move it/ })
    .click();
  await e2.waitFor();
  await e2.click({ button: 'right' });
  const pickedMenu = await menuLines(page);
  assert(
    pickedMenu.includes('▦ Done ▶ board') && !pickedMenu.some((l) => l.startsWith('▦ Done ▶ board ·')),
    `with the picture picked (its right-click picks it), ▦ Done ▶ board shows no Esc (${pickedMenu.join(' | ')})`,
  );
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await sleep(300);
  assertEq(await stage.locator('[data-slide]').count(), 1, 'Esc put the picture down, and the clue stays open');
  await stage.locator('.slide-area [data-el="t1"]').click({ button: 'right' });
  assert((await menuLines(page)).includes('▦ Done ▶ board · Esc'), 'with nothing picked, ▦ Done ▶ board shows Esc again');
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await stage.locator('[data-slide]').waitFor({ state: 'detached' });
  assert(true, 'and then Esc closes the clue, as the line says');
  assertEq(errors, [], 'no errors');
  console.log('Placed items passed.');
} catch (e) {
  await failureShots('placeditems', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
