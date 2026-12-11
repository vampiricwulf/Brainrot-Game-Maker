// @ts-check
// Who picks next (Forge Phase 1): a board round's own "Who picks next" in ⚖ This round's rules, saved with the game, one
// step Ctrl+Z takes back, kept after a reload; the fold says the rules as the round plays them; its "⚖ Game rules…" link
// opens the game's rules in a window, where Who picks next is the same four-way choice (an editor step, and ▶ Play has
// it). And the 🏫 Classroom board from the first screen: four teams that pick in seat order (the game's rule: Team 2
// after Team 1's clue closes, Ctrl+Z gives it back, Shift+P and the ★ picker chip's ⏭ pass it on, its ★ makes another
// team the picker), kept after a reload; mid-game ⚖ Rules opens with "This round" first, its change one step. And who
// picked it is who the host named: with nobody picking, a Daily Double given to Team 3 and missed passes the pick to
// Team 4, the seat after Team 3 (not the first seat). Last, after a 💰 Everyone wagers tile a right answer never takes the
// pick: taking turns, the seat after whoever picked it has it, the same one however often the tile is closed (Ctrl+Z,
// ↶ Reopen); where whoever scores picks next, the picker keeps it.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  boardIn,
  editorReady,
  failureShots,
  finalControlsIn,
  flowButton,
  flowIs,
  gameJson,
  hostPanelIn,
  launchChromium,
  mainButton,
  noDailyDoubles,
  openGameFile,
  openMenu,
  playerRowsIn,
  roundRulesIn,
  section,
  setRoundRule,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  stored,
  until,
  wagerTileGame,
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
  assert(
    (await fold.locator('summary').innerText()).includes('As ⚖ Game rules: misses cost points · 🏅 1 for last, +1 each place up · whoever scores picks next'),
    'a new board goes by ⚖ Game rules, the fold saying them as it plays',
  );
  await setRoundRule(page, '[data-round-picker]', 'seat');
  await until(async () => (await savedRound()).picker === 'seat', { timeout: 10_000, every: 100 });
  assert((await fold.locator('summary').innerText()).includes('In seat order · as ⚖ Game rules: misses cost points'), 'the fold says so when closed');

  section('The editor: ⚖ Game rules… from the round’s fold, Who picks next game-wide, an editor step');
  await fold.locator('[data-game-rules-link]').click();
  const win = page.locator('[data-game-rules-window]');
  await win.waitFor();
  for (const part of ['Scoring', 'Turns', 'Final & specials', 'Host panel'])
    assert(await win.locator('h3', { hasText: part }).isVisible(), `⚖ Game rules has its ${part} part`);
  await win.locator('select[data-picker-rule]').selectOption('stay');
  await until(async () => (await stored(page, 'editorDraft'))?.settings?.picker === 'stay', { timeout: 10_000, every: 100 });
  await page.keyboard.press('Escape');
  await win.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await until(async () => (await stored(page, 'editorDraft'))?.settings?.picker === undefined, { timeout: 10_000, every: 100 });
  await page.keyboard.press('Control+y');
  await until(async () => (await stored(page, 'editorDraft'))?.settings?.picker === 'stay', { timeout: 10_000, every: 100 });
  assert(
    (await pickerBox().locator('option[value=""]').innerText()).includes('As ⚖ Game rules say (the picker keeps the pick)'),
    'the round’s choice says what the game’s rule is now',
  );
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
  assert(
    game.settings.picker === 'seat' && game.rounds[0].picker === undefined && game.rounds[0].categories.length === 4,
    'a 4 × 5 board played in seat order (the game’s rule)',
  );
  // (One Daily Double by hand, on the last tile, which nothing opens before the last section.)
  await cls.locator('[data-tile="3,4"]').click();
  await cls.getByRole('combobox', { name: /^Type/ }).selectOption('dailyDouble');
  await cls.getByRole('button', { name: 'Done' }).click();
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
  const chip = statusLineIn(cls).locator('[data-picker-chip]');
  assert((await chip.innerText()).startsWith('★ Team 2 picks (in seat order'), `the picker's words are the ★ chip (${await chip.innerText()})`);
  assert((await statusLineIn(cls).locator('[data-next-picker]').count()) === 0, 'no ⏭ of its own on the status line');
  await chip.click();
  await openMenu(cls).waitFor();
  assert(
    (await openMenu(cls).innerText()).includes('Rule: in seat order (⚖ Game rules)'),
    `its menu says the rule and where it's from (${await openMenu(cls).innerText()})`,
  );
  await openMenu(cls).getByRole('menuitem', { name: '★ Next seat picks (Team 3)' }).click();
  await until(async () => (await line()).includes('Team 3 picks'), { what: 'the chip’s ★ Next seat picks (Team 3) passes it on' });
  await chip.click();
  await openMenu(cls)
    .getByRole('menuitem', { name: /★ Team 1/ })
    .click();
  await until(async () => (await line()).includes('Team 1 picks'), { what: 'the chip’s ★ makes Team 1 the picker' });
  await cls.keyboard.press('Control+z');
  await until(async () => (await line()).includes('Team 3 picks'), { what: 'Ctrl+Z takes the chip’s ★ back' });

  section('Mid-game ⚖ Rules: This round first, its change one step, the game’s rule noted');
  await cls.locator('[data-rules-button]').click();
  const rules = cls.locator('.rules-modal');
  await rules.waitFor();
  const thisRound = rules.locator('[data-this-round-rules]');
  assert((await thisRound.locator('h3').innerText()).startsWith('This round: '), 'the window opens with the round being played');
  await thisRound.locator('select[data-round-picker]').selectOption('award');
  await until(async () => (await stored(cls, 'editorDraft'))?.rounds?.[0]?.picker === 'award', { timeout: 10_000, every: 100 });
  assert(
    (await rules.locator('[data-round-note="picker"]').innerText()).includes('this round: whoever scores picks next'),
    'the game’s Who picks next says the round sets it otherwise',
  );
  const rulesTitle = (await cls.locator('[data-rules-button]').getAttribute('title')) ?? '';
  assert(
    rulesTitle.startsWith('⚖ Rules: this round’s, every round’s, and 📺 On stream (the card’s words, captions)…') &&
      rulesTitle.includes('This round: whoever scores picks next'),
    `the ⚖ button’s tooltip names its parts, 📺 On stream too, and says what this round sets (${rulesTitle})`,
  );
  await until(async () => (await line()).includes('Team 3 picks · pick a tile'), { what: 'the status line goes by the round’s rule at once' });
  await thisRound.locator('select[data-round-picker]').selectOption('');
  await until(async () => (await stored(cls, 'editorDraft'))?.rounds?.[0]?.picker === undefined, { timeout: 10_000, every: 100 });
  assert((await rules.locator('[data-round-note]').count()) === 0, 'back as the game’s rules say: no note');
  await cls.keyboard.press('Escape');
  await rules.waitFor({ state: 'detached' });
  await cls.reload();
  await cls.getByRole('button', { name: 'Resume game' }).click();
  await cls.locator('.mode', { hasText: 'Single window' }).click();
  await until(async () => (await line().catch(() => '')).includes('Team 3 picks (in seat order: Team 4 next)'), { what: 'kept after a reload' });

  section('Seat order counts from who the host named: nobody picking, a Daily Double given to Team 3, missed: Team 4 picks');
  await chip.click();
  await openMenu(cls)
    .getByRole('menuitem', { name: /★ Team 3 picks now/ })
    .click();
  await until(async () => (await line()).includes('Who picks?'), { what: 'the chip’s ☆ Clear: nobody picks' });
  await boardIn(stageBoxIn(cls)).locator('[data-board-tile][data-cat="3"][data-row="4"]').click();
  const dd = hostPanelIn(cls).locator('[data-dd]');
  await dd.waitFor();
  await dd.locator('[data-dd-names] button.chip').nth(2).click();
  await dd.locator('input[type=number]').fill('100');
  await mainButton(cls, 'Show question ▶').click();
  await playerRowsIn(cls)
    .nth(2)
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await playerRowsIn(cls).nth(2).locator('.mark.wrong').waitFor();
  await flowButton(cls, 'reveal', '👁 Reveal answer').click();
  await mainButton(cls, /Done/).click();
  await until(async () => (await line()).includes('Team 4 picks (in seat order: Team 1 next)'), {
    what: 'the pick passes to the seat after Team 3, who the host named (not the first seat)',
  });
  await ctx.close();

  section('A 💰 Everyone wagers tile: a right answer never takes the pick, and closing it again names the same seat');
  for (const [policy, before, after] of /** @type {const} */ ([
    ['alternate', 'Ann picks (a right answer takes the pick, else Bob)', 'Bob picks (a right answer takes the pick, else Cat)'],
    ['award', 'Ann picks', 'Ann picks'],
  ])) {
    const wctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const w = await wctx.newPage();
    w.on('pageerror', (e) => errors.push(e.message));
    w.on('dialog', (d) => d.accept());
    await w.goto(pathToFileURL(file).href);
    await openGameFile(w, gameJson(wagerTileGame({ settings: { picker: policy } })));
    await w.getByText(/^Opened “/).waitFor();
    await editorReady(w);
    await w.getByRole('button', { name: '▶ Play' }).click();
    await startNewGame(w);
    const says = (/** @type {string} */ words, /** @type {string} */ what) =>
      until(async () => (await statusLineIn(w).innerText()).includes(words), { timeout: 10_000, what: `${policy}: ${what} (“${words}”)` });
    const board = boardIn(stageBoxIn(w));
    await board.waitFor();
    // (P then 1: Ann picks.)
    await w.keyboard.press('p');
    await w.keyboard.press('1');
    await says(before, 'Ann picks first');
    await board.locator('.tile[data-cat="0"][data-row="0"]').click();
    const fc = finalControlsIn(w);
    for (const id of ['p1', 'p2', 'p3']) await fc.locator(`input[data-wager="${id}"]`).fill('50');
    await fc.locator('[data-wagers-in]').waitFor();
    for (const label of ['Show question ▶', '👁 Reveal answer', 'Start player reveals ▶']) await mainButton(w, label).click();
    // Only Cat is right: whoever scores would be her.
    const rows = fc.locator('.pl');
    await rows.getByRole('button', { name: '✘ Wrong: Ann' }).click();
    await rows.getByRole('button', { name: '✘ Wrong: Bob' }).click();
    await rows.getByRole('button', { name: '✔ Right: Cat' }).click();
    const close = async () => {
      await until(() => flowIs(w, '▦ Done ▶ board'), { timeout: 10_000, what: `${policy}: everyone judged, the blue button closes the tile` });
      await mainButton(w).click();
      await board.waitFor();
    };
    await close();
    await says(after, 'the pick once it closes');
    await statusLineIn(w).click({ position: { x: 4, y: 4 } });
    await w.keyboard.press('Control+z');
    await rows.first().waitFor();
    await close();
    await says(after, 'the same after Ctrl+Z and closing it again');
    await statusLineIn(w).getByRole('button', { name: '↶ Reopen Memes $200' }).click();
    await rows.first().waitFor();
    await close();
    await says(after, 'the same after ↶ Reopen and closing it again');
    assert(true, `${policy}: only Cat right, the pick after the tile: “${after}”, closed once, twice and a third time`);
    await wctx.close();
  }

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
} catch (e) {
  await failureShots('pickers', browser);
  throw e;
} finally {
  await browser.close();
}
