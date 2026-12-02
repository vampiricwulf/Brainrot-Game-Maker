// @ts-check
// ⚖ Misses cost nothing: a ✘ leaves the score as it was and pops "✘ $0" (the player still marked wrong), as one Ctrl+Z
// step; a Daily Double's miss costs nothing either, and 📜 Log's ⇄ Switch to ✔ gives its wager; − Deduct on the board
// (no question up) still takes points; a round whose own rule says "as usual" deducts.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  awardRowIn,
  assert,
  boardIn,
  boardTilesIn,
  failureShots,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  openGameFile,
  playerRowsIn,
  roundNavIn,
  section,
  sleep,
  stageBoxIn,
  stored,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const tile = (i) => boardTilesIn(boardIn(stageBoxIn(page))).nth(i);
const chip = (i = 0) => playerRowsIn(page).nth(i);
const money = (/** @type {string} */ t) => Number(t.trim().replace('−', '-').replace(/[$,]/g, ''));
const scoreOf = async (i = 0) => money(await chip(i).locator('.score').innerText());
const opened = () => page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
/** Back to the board from an open clue (its ▦ Done ▶ board, past the check's "anyway"). */
async function toBoard() {
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
}

/** A copy of a round with ids of its own (its categories and clues too). */
function copyRound(/** @type {any} */ r, /** @type {string} */ tag) {
  const c = JSON.parse(JSON.stringify(r));
  c.id += tag;
  c.name = 'Round two';
  for (const cat of c.categories ?? []) {
    cat.id += tag;
    for (const clue of cat.clues) clue.id += tag;
  }
  return c;
}

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await until(async () => (await stored(page, 'editorDraft'))?.rounds?.length === 2, { timeout: 10_000, every: 100 });
  // The game's rule on, a Daily Double in the second column, and a second board whose own rule says "as usual".
  const game = await stored(page, 'editorDraft');
  game.settings.missesFree = true;
  game.rounds[0].categories[1].clues[0].type = 'dailyDouble';
  game.rounds.splice(1, 0, { ...copyRound(game.rounds[0], 'b'), missesFree: false });
  game.rounds[1].categories[1].clues[0].type = 'standard';
  await openGameFile(page, { name: 'Free.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: '＋ Add player' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();

  section('✘ costs nothing, the player still wrong');
  await tile(0).click();
  await opened();
  await chip()
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await chip().locator('.mark.wrong').waitFor();
  const pop = stageBoxIn(page).locator('.pop.wrong').first();
  await pop.waitFor();
  const popText = (await pop.innerText()).replace(/\s+/g, ' ');
  assert((await scoreOf()) === 0 && popText.includes('✘') && popText.includes('$0'), `✘ leaves the score at $0 and pops “✘ … $0” (${popText})`);
  assert((await chip().locator('.mark').innerText()).trim() === '✘', `the chip reads ✘, no amount (${await chip().locator('.mark').innerText()})`);
  // One Ctrl+Z takes the mark back, and nothing else.
  await page.keyboard.press('Control+z');
  await until(async () => (await chip().locator('.mark.wrong').count()) === 0);
  assert((await scoreOf()) === 0, 'Ctrl+Z takes the ✘ back as one step');
  await page.keyboard.press('Control+Shift+z');
  await chip().locator('.mark.wrong').waitFor();
  await toBoard();

  section('− Deduct on the board still takes points');
  await page.getByRole('button', { name: '± Adjust score' }).click();
  const amountBox = awardRowIn(page).getByLabel('Amount');
  await amountBox.fill('200');
  await amountBox.blur();
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await scoreOf()) === -200);
  assert(true, '− Deduct with no question up takes $200');

  section('A Daily Double’s miss costs nothing; 📜 Log’s ⇄ Switch to ✔ gives the wager');
  await tile(1).click();
  const dd = hostPanelIn(page).locator('[data-dd]');
  await dd.waitFor();
  await dd.locator('[data-dd-names] button.chip').nth(1).click();
  await dd.locator('input[type=number]').fill('400');
  await hostPanelIn(page).getByRole('button', { name: 'Show question ▶' }).click();
  await opened();
  await chip(1)
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await chip(1).locator('.mark.wrong').waitFor();
  assert((await scoreOf(1)) === 0, `Bob’s Daily Double miss costs nothing (${await scoreOf(1)})`);
  await toBoard();
  await page.keyboard.press('l');
  const log = page.locator('aside[aria-label="Log"]');
  await log.waitFor();
  await log.getByRole('button', { name: /^Scores/ }).click();
  const row = log.locator('.ev', { hasText: 'cost nothing' }).first();
  await row.waitFor();
  assert((await row.innerText()).includes('was −$400'), `the Log says what the miss would have cost (${(await row.innerText()).replace(/\s+/g, ' ')})`);
  await row.getByRole('button', { name: '⇄ Give to… or switch' }).click();
  await page.getByRole('menuitem', { name: '⇄ Switch to ✔' }).click();
  await until(async () => (await scoreOf(1)) === 400);
  assert(true, '⇄ Switch to ✔ gives Bob the $400 wager');
  await page.keyboard.press('l');
  await log.waitFor({ state: 'detached' });

  section('A round whose own rule says "as usual": ✘ deducts');
  await sleep(450);
  await roundNavIn(page).getByRole('button', { name: 'Next round ▶' }).click();
  await leaveAnswer(page).waitFor();
  await sleep(450);
  await leaveAnswer(page).evaluate((e) => /** @type {HTMLElement} */ (e).click());
  await leaveAnswer(page).waitFor({ state: 'detached' });
  const skip = page.getByRole('button', { name: 'Skip intro' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await boardIn(stageBoxIn(page)).waitFor();
  const before = await scoreOf(1);
  await tile(0).click();
  await opened();
  await chip(1)
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await until(async () => (await scoreOf(1)) === before - 200);
  assert(true, `round two’s own “as usual” beats the game’s rule: ✘ takes $200 (${before} → ${await scoreOf(1)})`);

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('missesfree: all passed');
} catch (e) {
  await failureShots('missesfree', browser);
  throw e;
} finally {
  await browser.close();
}
