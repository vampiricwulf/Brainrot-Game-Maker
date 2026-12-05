// @ts-check
// A verdict switched on a clue (✔ after ✘): a tile reopened and the page reloaded mid-clue switches only marks from
// this opening, and the 📜 Log's ↩ Count again on the mark a switch took back takes the switch back (never counted twice).
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  playWithPlayers,
  stored,
  failureShots,
  assert,
  launchChromium,
  until,
  boardIn,
  boardTilesIn,
  playerRowsIn,
  stageBoxIn,
  awardRowIn,
  giveButtonIn,
  takeButtonIn,
  logIn,
  logRowsIn,
  openMenu,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const tile = (i) => boardTilesIn(boardIn(stageBoxIn(page))).nth(i);
const chip = () => playerRowsIn(page).first();
const money = (t) => Number(t.trim().replace('−', '-').replace(/[$,]/g, ''));
const scoreOf = async () => money(await chip().locator('.score').innerText());
const opened = () => page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
/** Waits for autosave to hold what's on screen (a reload resumes what it stored). */
async function saved() {
  const at = Date.now();
  await until(async () => (await stored(page))?.savedAt >= at, {
    timeout: 10_000,
    every: 100,
  });
}

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();

  // ---------- A tile played, put back, opened again and the page reloaded: its old ✘ isn't switched ----------
  await tile(0).click();
  await opened();
  await chip()
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await chip().locator('.mark.wrong').waitFor();
  const missed = await scoreOf();
  await page.waitForTimeout(700); // past Not yet's bounce guard
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await tile(0).click({ button: 'right', force: true });
  await page.getByRole('menuitem', { name: /Put back on the board/ }).click();
  await tile(0).click();
  await opened();
  assert((await chip().locator('.mark.wrong').count()) === 0, 'the tile reopened: the earlier ✘ isn’t on the chip');
  await saved();
  await page.reload();
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  await page.keyboard.press('Enter');
  await opened();
  assert((await chip().locator('.mark.wrong').count()) === 0, 'after a reload, still not: marks count since the tile opened again');
  await chip()
    .getByRole('button', { name: /^Right:/ })
    .click();
  await chip().locator('.mark.right').waitFor();
  assert(
    (await scoreOf()) === missed + 200 && (await chip().locator('.mark').innerText()).trim() === '✔ +$200',
    `✔ after the reload gives +$200 on top of the earlier ✘ (no switch of a mark from before it reopened): ${await scoreOf()}`,
  );
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();

  // ---------- 📜 Log: ↩ Count again on the ✘ a switch took back takes the switch back ----------
  await tile(1).click();
  await opened();
  const before = await scoreOf();
  await chip()
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await chip().locator('.mark.wrong').waitFor();
  await chip()
    .getByRole('button', { name: /^Right:/ })
    .click();
  await chip().locator('.mark.right').waitFor();
  assert((await scoreOf()) === before + 200, '✘ then ✔ (a switch): +$200');
  await page.keyboard.press('l');
  // (The one list: the ✘ the switch took back is its one row not counted.)
  const offRows = logRowsIn(logIn(page)).filter({ hasText: 'not counted' });
  await offRows.first().waitFor();
  await offRows.first().hover();
  await offRows.first().getByRole('button', { name: '⋯ More' }).click();
  const restore = openMenu(page).getByRole('menuitem', { name: '↩ Count again' });
  assert(
    (await offRows.count()) === 1 && (await restore.getAttribute('title')) === 'Takes back the switched verdict that replaced it',
    'the ✘ the switch took back reads “not counted”, its ⋯’s ↩ Count again saying it takes the switch back',
  );
  // At 1280×720 a row's buttons sit side by side (✕ Don’t count and ⇄ were once in one cell, on top of each other).
  const overlaps = await logRowsIn(logIn(page)).evaluateAll((rows) =>
    rows.flatMap((row) => {
      const boxes = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
      return boxes.flatMap((a, i) =>
        boxes
          .slice(i + 1)
          .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          .map(() => row.textContent?.trim() ?? ''),
      );
    }),
  );
  const pairs = await logRowsIn(logIn(page)).evaluateAll((rows) => rows.filter((row) => row.querySelectorAll('button').length > 1).length);
  assert(pairs > 0 && !overlaps.length, `no two buttons in a 📜 Log row overlap at 1280×720 (${pairs} rows with two; ${overlaps.join(' | ')})`);
  await restore.click();
  await until(async () => (await scoreOf()) === before - 200, {
    timeout: 2_000,
    every: 100,
  });
  assert(
    (await scoreOf()) === before - 200 && (await offRows.count()) === 1 && (await offRows.first().innerText()).includes('+$400 (Player 1, ✘ → ✔)'),
    `↩ Count again on it: the ✘ counts and the switch (+$400, ✘ → ✔) is now the row not counted (−$200, not counted twice): ${await scoreOf()}`,
  );

  // ---------- The green and red buttons say their job; Enter in the Amount box does what they show ----------
  await page.keyboard.press('l');
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await tile(2).click();
  await opened();
  const start = await scoreOf();
  const box = awardRowIn(page).locator('input');
  await page.keyboard.press('1');
  const green = giveButtonIn(page);
  const red = takeButtonIn(page);
  const said = async () => [await green.getAttribute('aria-label'), await red.getAttribute('aria-label')];
  const [g1, r1] = await said();
  const value = money(/\+(\$[\d,]+)/.exec(g1 ?? '')?.[1] ?? '0');
  assert(
    value > 0 && g1 === `✔ Right Player 1 +$${value}` && r1 === `✘ Wrong Player 1 −$${value}`,
    `one player at the clue's value: the buttons judge (“${g1}” / “${r1}”)`,
  );
  const verdictWidth = (await green.boundingBox())?.width ?? 0;
  await green.click();
  await until(async () => (await scoreOf()) === start + value, { timeout: 2_000, every: 100 });
  // Shift+Enter in the Amount box at the clue's value: ✘ Wrong, a switch (−value from where they started, not 0).
  await page.keyboard.press('1');
  await box.fill(String(value));
  await box.press('Shift+Enter');
  await until(async () => (await scoreOf()) === start - value, { timeout: 2_000, every: 100 });
  assert(true, `the Amount box's Shift+Enter at the clue's value switches ✔ to ✘ (${start} → ${start - value}), never stacking`);
  // Another amount: ＋ Give / − Take, on top. The green one keeps its width when its job flips.
  await page.keyboard.press('1');
  await box.fill(String(value + 100));
  const [g2, r2] = await said();
  const addWidth = (await green.boundingBox())?.width ?? 0;
  assert(
    g2 === `＋ Give Player 1 +$${value + 100}` && r2 === `− Take Player 1 −$${value + 100}` && Math.abs(addWidth - verdictWidth) <= 1,
    `another amount: ＋ Give / − Take (“${g2}” / “${r2}”), the button as wide as before (${verdictWidth} → ${addWidth})`,
  );
  await green.click();
  await until(async () => (await scoreOf()) === start + 100, { timeout: 2_000, every: 100 });
  assert(true, '＋ Give adds on top of the verdict');

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('verdictswitch: all passed');
} catch (e) {
  await failureShots('verdictswitch', browser);
  throw e;
} finally {
  await browser.close();
}
