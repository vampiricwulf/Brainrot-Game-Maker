// @ts-check
// Who picks (Forge Phase 1): a board round's own "Who picks" in ⚖ This round's rules, saved with the game, one step
// Ctrl+Z takes back, kept after a reload. And the 🏫 Classroom board from the first screen: four teams that pick in seat
// order (Team 2 after Team 1's clue closes, Ctrl+Z gives it back, Shift+P and ⏭ pass it on), kept after a reload.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  failureShots,
  launchChromium,
  mainButton,
  noDailyDoubles,
  roundRulesIn,
  section,
  setRoundRule,
  statusLineIn,
  stored,
  until,
} from './helpers.mjs';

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

  section('🏫 Classroom board from the first screen: Team 1–4 pick in seat order');
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const cls = await ctx.newPage();
  cls.on('pageerror', (e) => errors.push(e.message));
  cls.on('dialog', (d) => d.accept());
  await cls.goto(pathToFileURL(file).href);
  await cls.locator('[data-classroom]').click();
  // (No Daily Double placed at random: the first tile opens as a plain clue.)
  await noDailyDoubles(cls);
  const game = await until(
    async () => {
      const g = await stored(cls, 'editorDraft');
      return g?.rounds?.length === 1 && g.rounds[0].dailyDoubleCount === 0 && g;
    },
    { timeout: 10_000, every: 100 },
  );
  assert(game.settings.missesFree === true && !game.settings.buzzer, 'the game’s misses cost nothing, and no phone buzzers');
  assert(game.players.map((/** @type {any} */ p) => p.name).join() === 'Team 1,Team 2,Team 3,Team 4', 'four teams to rename');
  assert(game.rounds[0].picker === 'seat' && game.rounds[0].categories.length === 4, 'a 4 × 5 board played in seat order');
  await cls.getByRole('button', { name: '▶ Play' }).click();
  await cls.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = cls.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  const line = () => statusLineIn(cls).innerText();
  await until(async () => (await line()).includes('Team 1 picks (in seat order: Team 2 next)'), { what: 'Team 1 picks first, in seat order' });
  assert(!(await line()).includes('Who picks first?'), 'it never asks who picks first');
  await cls.waitForFunction(() => document.activeElement?.matches('.stage-box .board .tile:not(.used)'));
  await cls.keyboard.press('Enter');
  await mainButton(cls, '👁 Reveal answer').click();
  await mainButton(cls, /Done/).click();
  await until(async () => (await line()).includes('Team 2 picks (in seat order: Team 3 next)'), { what: 'Team 2 picks once the clue closes' });
  await cls.keyboard.press('Control+z');
  await mainButton(cls, /Done/).waitFor();
  await cls.keyboard.press('Shift+Escape');
  await until(async () => (await line()).includes('Team 1 picks'), { what: 'Ctrl+Z on the close gives Team 1 the pick back' });
  await cls.keyboard.press('Shift+P');
  await until(async () => (await line()).includes('Team 2 picks'), { what: 'Shift+P passes it to Team 2' });
  await statusLineIn(cls).locator('[data-next-picker]').click();
  await until(async () => (await line()).includes('Team 3 picks'), { what: '⏭ passes it to Team 3' });
  await cls.reload();
  await cls.getByRole('button', { name: 'Resume game' }).click();
  await cls.locator('.mode', { hasText: 'Single window' }).click();
  await until(async () => (await line().catch(() => '')).includes('Team 3 picks (in seat order: Team 4 next)'), { what: 'kept after a reload' });
  await ctx.close();

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
} catch (e) {
  await failureShots('pickers', browser);
  throw e;
} finally {
  await browser.close();
}
