// @ts-check
// Who picks (Forge Phase 1): a board round's own "Who picks" in ⚖ This round's rules, saved with the game, one step
// Ctrl+Z takes back, kept after a reload.
import { pathToFileURL } from 'node:url';
import { addClassicRounds, appFile, assert, failureShots, launchChromium, roundRulesIn, section, setRoundRule, stored, until } from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());

/** The editor's saved copy of the first round. */
const savedRound = async () => (await stored(page, 'editorDraft'))?.rounds?.[0] ?? {};
const pickerBox = () => roundRulesIn(page).first().locator('[data-round-picker]');

try {
  section('The editor: a board’s Who picks, saved, undone and redone, kept after a reload');
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  const fold = roundRulesIn(page).first();
  assert((await fold.locator('summary').innerText()).includes('As ⚖ Game rules say'), 'a new board goes by ⚖ Game rules');
  await setRoundRule(page, '[data-round-picker]', 'seat');
  await until(async () => (await savedRound()).picker === 'seat', { timeout: 10_000, every: 100 });
  assert((await fold.locator('summary').innerText()).includes('In seat order'), 'the fold says so when closed');
  await fold.locator('summary').click();
  await page.keyboard.press('Control+z');
  await until(async () => (await savedRound()).picker === undefined, { timeout: 10_000, every: 100 });
  await page.keyboard.press('Control+y');
  await until(async () => (await savedRound()).picker === 'seat', { timeout: 10_000, every: 100 });
  await page.reload();
  await pickerBox().waitFor({ state: 'attached' });
  assert((await pickerBox().inputValue()) === 'seat', 'kept after a reload');

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
} catch (e) {
  await failureShots('pickers', [page]);
  throw e;
} finally {
  await browser.close();
}
