// @ts-check
// ⚖ Misses cost nothing: a ✘ leaves the score as it was and pops "✘ $0" (the player still marked wrong), as one Ctrl+Z
// step; a Daily Double's miss costs nothing either, and 📜 Log's ⇄ Switch to ✔ gives its wager; − Deduct on the board
// (no question up) still takes points; a round whose own rule says "as usual" deducts.
// A Final's "Players at 0 or less" is in its ⚖ This round's rules: "As ⚖ Game rules say" names what the Classic Final
// makes it, and its own Can play / Sit it out is one step, the fold saying it.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  awardRowIn,
  assert,
  boardIn,
  boardTilesIn,
  failureShots,
  finalControlsIn,
  mainButton,
  revealAnyway,
  statusLineIn,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  openGameFile,
  openRules,
  playWithPlayers,
  playerRowsIn,
  roundNavIn,
  roundRulesIn,
  roundTabsIn,
  section,
  setRoundRule,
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
/** Player `i`'s score as the saved session has it (the Final's screens have no player rows), once autosave holds it. */
async function savedScore(i = 0) {
  const s = await stored(page);
  const p = s?.session?.players?.[i] ?? s?.players?.[i];
  const log = s?.session?.scoreLog ?? s?.scoreLog ?? [];
  return (p?.startScore ?? 0) + log.filter((e) => !e.undone && e.playerId === p?.id).reduce((n, e) => n + e.delta, 0);
}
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
  // (Its clock running: nobody else answers a Daily Double, so its miss stops it, $0 or not.)
  const pause = hostPanelIn(page).locator('.tc button[aria-label="Pause countdown"]');
  if (!(await pause.count())) await page.keyboard.press('t');
  await pause.waitFor();
  await chip(1)
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await chip(1).locator('.mark.wrong').waitFor();
  assert((await scoreOf(1)) === 0, `Bob’s Daily Double miss costs nothing (${await scoreOf(1)})`);
  await until(async () => (await pause.count()) === 0);
  assert(true, 'and its clock stops');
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

  section('A wrong Final costs nothing: the stage says ✘ WRONG · $0, the card the same height');
  await toBoard();
  await sleep(450);
  await roundNavIn(page)
    .getByRole('button', { name: /^Final Jeopardy!/ })
    .or(roundNavIn(page).getByRole('button', { name: 'Next round ▶' }))
    .first()
    .click();
  await leaveAnswer(page).waitFor();
  await sleep(450);
  await leaveAnswer(page).evaluate((e) => /** @type {HTMLElement} */ (e).click());
  await finalControlsIn(page).locator('.wagers').or(stageBoxIn(page).locator('.title-card')).first().waitFor();
  if (await stageBoxIn(page).locator('.title-card').count()) await page.keyboard.press('n');
  const wagers = finalControlsIn(page).locator('.wagers input[data-wager]');
  await wagers.first().waitFor();
  for (let i = 0; i < (await wagers.count()); i++) await wagers.nth(i).fill('100');
  const ann = await savedScore(0);
  await page.keyboard.press('n');
  await statusLineIn(page, { hasText: 'Question on screen' }).waitFor();
  await mainButton(page, '👁 Reveal answer').click();
  await revealAnyway(page);
  await statusLineIn(page, { hasText: 'Answer on screen' }).waitFor();
  await page.keyboard.press('n');
  await statusLineIn(page, { hasText: 'Player reveals' }).waitFor();
  // (Lowest score first: Player 1.)
  await page.keyboard.press('n');
  await stageBoxIn(page).locator('.spot-wager', { hasText: '$100' }).waitFor();
  const card = stageBoxIn(page).locator('.spot');
  const was = await card.boundingBox();
  await page.keyboard.press('x');
  const result = stageBoxIn(page).locator('[data-spot-result]');
  await result.waitFor();
  await sleep(500);
  const now = await card.boundingBox();
  await sleep(1500); // (autosave)
  assert(
    (await result.innerText()).trim() === '✘ WRONG · $0' && (await savedScore(0)) === ann,
    `the stage says “${(await result.innerText()).trim()}” and the score stays ${ann} (${await savedScore(0)})`,
  );
  assert(
    Math.round(was?.height ?? 0) === Math.round(now?.height ?? -1) && Math.round(was?.width ?? 0) === Math.round(now?.width ?? -1),
    `the card keeps its size (${was?.width}×${was?.height} → ${now?.width}×${now?.height})`,
  );
  // Judged right again: the wager given, and Ctrl+Z back to the $0.
  await page.keyboard.press('c');
  await until(async () => (await savedScore(0)) === ann + 100, { timeout: 10_000, every: 200 });
  await page.keyboard.press('Control+z');
  await until(async () => (await savedScore(0)) === ann, { timeout: 10_000, every: 200 });
  await stageBoxIn(page).locator('[data-spot-result]', { hasText: '✘ WRONG · $0' }).waitFor();
  assert(true, 'judged right again it gives the $100; Ctrl+Z puts the ✘ $0 back');

  section('⚖ Game rules’ tick: saved with the game, said in the gist, and it works in play');
  {
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p2 = await ctx2.newPage();
    p2.on('pageerror', (e) => errors.push(e.message));
    p2.on('dialog', (d) => d.accept());
    await p2.goto(pathToFileURL(file).href);
    await addClassicRounds(p2);
    await playWithPlayers(p2, 2);
    const rules = await openRules(p2);
    const tick = rules.locator('[data-misses-free]');
    await tick.check();
    await until(async () => (await stored(p2, 'editorDraft'))?.settings?.missesFree === true, { timeout: 10_000, every: 100 });
    assert((await rules.locator('summary').innerText()).includes('Misses cost nothing'), 'ticked: saved with the game, and the rules’ gist says so');
    await tick.uncheck();
    await until(async () => (await stored(p2, 'editorDraft'))?.settings?.missesFree === undefined, { timeout: 10_000, every: 100 });
    assert(!(await rules.locator('summary').innerText()).includes('Misses cost nothing'), 'unticked: left out of the game again, and of the gist');
    // Ctrl+Z takes the tick back, Ctrl+Y brings it back (one step each).
    await tick.check();
    await p2.locator('.pregame h1').click();
    await p2.keyboard.press('Control+z');
    assert(!(await tick.isChecked()), 'Ctrl+Z takes the tick back');
    await p2.keyboard.press('Control+y');
    assert(await tick.isChecked(), 'Ctrl+Y brings it back');
    await p2.getByRole('button', { name: 'Start game ▶' }).click();
    await p2.getByRole('button', { name: 'Skip intro' }).click();
    const t0 = boardTilesIn(boardIn(stageBoxIn(p2))).nth(0);
    await t0.click();
    await p2.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
    const wrong = playerRowsIn(p2)
      .first()
      .getByRole('button', { name: /^Wrong:/ });
    const title = (await wrong.getAttribute('title')) ?? '';
    assert(!title.includes('−$') && title.includes('$0'), `the ✘ says it takes nothing (“${title}”)`);
    await p2.keyboard.press('1');
    const deduct = awardRowIn(p2).getByRole('button', { name: /^− Deduct/ });
    const deductTitle = (await deduct.getAttribute('title')) ?? '';
    assert(
      (await deduct.getAttribute('aria-label'))?.endsWith('$0') && deductTitle.includes('✎ Set the score'),
      `− Deduct with the question up says $0, and how to take points (“${await deduct.getAttribute('aria-label')}”, “${deductTitle}”)`,
    );
    await wrong.click();
    await playerRowsIn(p2).first().locator('.mark.wrong').waitFor();
    assert(money(await playerRowsIn(p2).first().locator('.score').innerText()) === 0, 'and the ✘ takes nothing');
    await ctx2.close();
  }

  section('The editor: a board’s Misses cost nothing, saved, undone and redone, kept after a reload');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ed = await ctx.newPage();
    ed.on('pageerror', (e) => errors.push(e.message));
    ed.on('dialog', (d) => d.accept());
    await ed.goto(pathToFileURL(file).href);
    await addClassicRounds(ed);
    const saved = async () => (await stored(ed, 'editorDraft'))?.rounds?.[0]?.missesFree;
    const field = roundRulesIn(ed).first().locator('[data-round-misses]');
    await setRoundRule(ed, '[data-round-misses]', 'free');
    await until(async () => JSON.stringify(await saved()) === 'true', { timeout: 10_000, every: 100 });
    await roundRulesIn(ed).first().locator('summary').click();
    await ed.keyboard.press('Control+z');
    await until(async () => (await saved()) === undefined, { timeout: 10_000, every: 100 });
    await ed.keyboard.press('Control+y');
    await until(async () => JSON.stringify(await saved()) === 'true', { timeout: 10_000, every: 100 });
    await ed.reload();
    await field.waitFor({ state: 'attached' });
    assert((await field.inputValue()) === 'free', `kept after a reload (${await field.inputValue()})`);
    await ctx.close();
  }

  section('A Final’s Players at 0 or less: in its ⚖ This round’s rules, as ⚖ Game rules’ Classic Final says unless it says otherwise');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ed = await ctx.newPage();
    ed.on('pageerror', (e) => errors.push(e.message));
    ed.on('dialog', (d) => d.accept());
    await ed.goto(pathToFileURL(file).href);
    await addClassicRounds(ed);
    const finalRules = async () => {
      await roundTabsIn(ed).last().click();
      const fold = roundRulesIn(ed).first();
      await fold.waitFor();
      return fold;
    };
    const savedFinal = async () => (await stored(ed, 'editorDraft'))?.rounds?.find((/** @type {any} */ r) => r.mode === 'final') ?? {};
    let fold = await finalRules();
    assert((await ed.locator('input[data-final-nonpositive]').count()) === 0, 'no tick of its own beside the timer any more');
    assert((await fold.locator('summary').innerText()).includes('at 0 or less: can play'), 'a new Final: as ⚖ Game rules say, everyone plays');
    assert(!('nonPositive' in (await savedFinal())) && !('allowNonPositive' in (await savedFinal())), 'a new Final saves nothing for it');
    await playWithPlayers(ed, 2);
    await (await openRules(ed)).locator('[data-final-classic]').check();
    await until(async () => (await stored(ed, 'editorDraft'))?.settings?.finalClassic === true, { timeout: 10_000, every: 100 });
    await ed.getByRole('button', { name: '◀ Back to editor', exact: true }).click();
    fold = await finalRules();
    assert((await fold.locator('summary').innerText()).includes('at 0 or less: sit it out'), 'with the Classic Final on, the fold says they sit it out');
    await fold.locator('summary').click();
    const select = fold.locator('select[data-round-nonpositive]');
    assert(
      (await select.locator('option[value=""]').innerText()).includes('As ⚖ Game rules say (sit it out: the Classic Final)'),
      'its “as ⚖ Game rules say” names what the Classic Final makes it',
    );
    await select.selectOption('play');
    await until(async () => (await savedFinal()).nonPositive === 'play', { timeout: 10_000, every: 100 });
    assert((await fold.locator('[data-round-gist]').innerText()).startsWith('At 0 or less: can play'), 'its own Can play, said first on the fold');
    await fold.locator('summary').click();
    await ed.keyboard.press('Control+z');
    await until(async () => (await savedFinal()).nonPositive === undefined, { timeout: 10_000, every: 100 });
    await fold.locator('summary').click();
    await select.selectOption('sit');
    await until(async () => (await savedFinal()).nonPositive === 'sit', { timeout: 10_000, every: 100 });
    await ctx.close();
  }

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('missesfree: all passed');
} catch (e) {
  await failureShots('missesfree', browser);
  throw e;
} finally {
  await browser.close();
}
