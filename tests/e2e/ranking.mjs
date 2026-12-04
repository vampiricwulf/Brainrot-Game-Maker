// @ts-check
// Forge Phase 1: 🏅 Rank. Shift+Q (or 🏅 Rank in the tools row) puts the Rank row in the Amount row's place: the players'
// numbers place them best first, = ties, anyone left out sat out, and Enter gives the placement points as ONE step (Ctrl+Z
// takes it all back, Ctrl+Y gives it again). Ranking the same thing again replaces the ranking before. In one window the
// stage keeps its size, and the row says only what viewers can read.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  boardIn,
  boardTilesIn,
  failureShots,
  goOnCheck,
  hostPanelIn,
  inspectorIn,
  leaveAnswer,
  answerAsk,
  launchChromium,
  openGameFile,
  playerRowsIn,
  quick,
  roundRulesIn,
  section,
  setRoundRule,
  stageBoxIn,
  stored,
  toolsRowIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());

const plates = () => stageBoxIn(page).locator('button[data-player-id]');
const rankRow = () => hostPanelIn(page).locator('[data-rank-row]');
const box = async (/** @type {import('playwright-core').Locator} */ l) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('not on screen');
  return b;
};
const money = (/** @type {string} */ t) => Number(t.trim().replace('−', '-').replace(/[$,]/g, ''));
/**
 * Every player's score, in seat order (Ann, Bob, Cy, Di): their chips in the host panel, or (a slides round has none)
 * the score log autosave holds, less `base`.
 */
const scores = async () => {
  const chips = await playerRowsIn(page).locator('.score').allInnerTexts();
  if (chips.length) return chips.map((t, i) => money(t) - (base[i] ?? 0));
  const s = (await stored(page))?.session;
  if (!s) return [];
  /** @param {string} id */
  const of = (id) =>
    s.scoreLog.filter((/** @type {any} */ e) => !e.undone && e.playerId === id).reduce((/** @type {number} */ n, /** @type {any} */ e) => n + e.delta, 0);
  return s.players.map((/** @type {any} */ p, /** @type {number} */ i) => of(p.id) - (base[i] ?? 0));
};
/** What the scores were when the board came up (the board's sections count from there). */
let base = [0, 0, 0, 0];
const scoresAre = async (/** @type {number[]} */ want, /** @type {string} */ msg) => {
  await until(async () => JSON.stringify(await scores()) === JSON.stringify(want), { timeout: 6000, every: 150 }).catch(() => {});
  const got = await scores();
  assert(JSON.stringify(got) === JSON.stringify(want), `${msg} (${got})`);
};
const sameBox = (/** @type {{x:number,y:number,width:number,height:number}} */ a, /** @type {typeof a} */ b) =>
  Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;
/** The keys on the page (not a box in the panel). */
const keysHome = () => page.locator('body').click({ position: { x: 5, y: 5 } });

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await until(async () => (await stored(page, 'editorDraft'))?.rounds?.length === 2, { timeout: 10_000, every: 100 });
  const game = await stored(page, 'editorDraft');
  game.players = [
    { id: 'p1', name: 'Ann', color: '#e6194b' },
    { id: 'p2', name: 'Bob', color: '#3cb44b' },
    { id: 'p3', name: 'Cy', color: '#4363d8' },
    { id: 'p4', name: 'Di', color: '#f58231' },
  ];
  // A debate first: a slides round whose two scenarios are covered and 🏅 Ranked when uncovered (5/3/0 for places), then
  // a slide after them; the classic board after it.
  const text = game.rounds[0].categories[0].clues[0].questionSlide.elements[0];
  const el = (/** @type {string} */ id, /** @type {string} */ words, /** @type {number} */ y, /** @type {any} */ cover) => ({
    ...text,
    id,
    text: words,
    y,
    h: 200,
    ...(cover && { cover }),
  });
  game.rounds.unshift({
    id: 'r_debate',
    name: 'Debate',
    mode: 'slides',
    placement: [5, 3, 0],
    questionSlide: {
      background: {},
      elements: [
        el('s1', 'SECRET PINEAPPLE', 100, { look: 'card', label: 'Scenario 1', ranked: true }),
        el('s2', 'SECRET MANGO', 500, { look: 'card', ranked: true }),
      ],
    },
    extraSlides: [{ background: {}, elements: [el('end', 'That was the debate', 300)] }],
  });
  // A board game round after the board (a one-window round whose Amount row folds into the tools row).
  const spaces = [0, 1, 2].map((i) => ({
    id: `b${i}`,
    name: i ? `Space ${i + 1}` : 'Start',
    x: 400 + i * 500,
    y: 540,
    color: '#4363d8',
    next: [`b${(i + 1) % 3}`],
  }));
  game.rounds.splice(2, 0, {
    id: 'r_bg',
    name: 'Race',
    mode: 'boardgame',
    slide: { background: { color: '#1d5e3a' }, elements: [] },
    spaces,
    mover: { kind: 'dice', dice: 'd6' },
    zones: [],
  });
  await openGameFile(page, { name: 'Ranking.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();

  section('The editor: a covered item’s 🏅 Ranked when uncovered tick, one step Ctrl+Z takes back');
  await page.getByRole('button', { name: 'Debate', exact: true }).click();
  const s1 = page.locator('[data-el="s1"]').first();
  await s1.waitFor();
  await s1.click({ force: true });
  const tick = inspectorIn(page).locator('[data-cover-ranked]');
  await tick.waitFor();
  assert(await tick.isChecked(), 'Scenario 1’s tick is on, as saved');
  await tick.uncheck();
  await until(async () => (await stored(page, 'editorDraft'))?.rounds?.[0]?.questionSlide?.elements?.[0]?.cover?.ranked === undefined, {
    timeout: 5000,
    every: 100,
  });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await until(async () => (await stored(page, 'editorDraft'))?.rounds?.[0]?.questionSlide?.elements?.[0]?.cover?.ranked === true, {
    timeout: 5000,
    every: 100,
  });
  assert(true, 'unticked, then one Ctrl+Z ticks it again (the saved draft says so)');

  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await hostPanelIn(page).locator('[data-cover-row]').waitFor();

  section('A ranked cover uncovered (Q) opens 🏅 Rank on it, by its label, never what’s under it; the stage keeps its size');
  await keysHome();
  const debateStage = await box(stageBoxIn(page));
  const debatePanel = await box(hostPanelIn(page));
  await page.keyboard.press('q');
  await rankRow().waitFor();
  const said = await rankRow().innerText();
  assert(said.includes('🏅 Scenario 1') && !/PINEAPPLE|MANGO/i.test(said), `headed “Scenario 1”, not the words under it (${said})`);
  assert(!/PINEAPPLE|MANGO/i.test(await hostPanelIn(page).innerText()), 'the panel never shows the covered words');
  assert(sameBox(await box(stageBoxIn(page)), debateStage), 'the stage keeps its size in a slides round');
  assert(sameBox(await box(hostPanelIn(page)), debatePanel), 'the host panel keeps its size there too');
  for (const k of ['1', '2', '3']) await page.keyboard.press(k);
  await page.keyboard.press('Enter');
  await scoresAre([5, 3, 0, 0], 'the round’s table: Ann 5, Bob 3, Cy 0 (a place all the same), Di sat out');

  section('Its button in the 🙈 Covered row opens it too; covered again, the row closes');
  const card2 = hostPanelIn(page).locator('[data-cover="s2"]');
  await card2.click();
  await rankRow().waitFor();
  assert((await rankRow().innerText()).includes('🏅 Card 2'), 'a numbered card: “Card 2”');
  await card2.click();
  await rankRow().waitFor({ state: 'detached' });
  await card2.click();
  await rankRow().waitFor();
  await keysHome();
  await page.keyboard.press('Escape');
  await rankRow().waitFor({ state: 'detached' });

  section('Going on with a ranked cover uncovered and no placements: the check asks, 🏅 Rank it opens the row');
  await page.keyboard.press('n');
  const ask = goOnCheck(page).locator('[data-goon-item="rank:s2"]');
  await ask.waitFor();
  assert((await ask.innerText()).includes('Card 2 uncovered, no placements given'), `the check: ${await ask.innerText()}`);
  await goOnCheck(page, { ready: true }).waitFor();
  await quick(page, '🏅 Rank Card 2').click();
  await rankRow().waitFor();
  await keysHome();
  await page.keyboard.press('4');
  await page.keyboard.press('Enter');
  await scoresAre([5, 3, 0, 5], 'Di 1st on Card 2: +5');
  await page.keyboard.press('n');
  await stageBoxIn(page).getByText('That was the debate').waitFor();
  assert((await goOnCheck(page).count()) === 0, 'both ranked: on to the next slide, nothing asked');
  await page.keyboard.press('Control+z');
  await scoresAre([5, 3, 0, 0], 'Ctrl+Z takes Card 2’s ranking back');
  await page.keyboard.press('Control+y');
  await scoresAre([5, 3, 0, 5], 'Ctrl+Y gives it again');
  await page.keyboard.press('n');
  const yes = page.getByRole('button', { name: /^Next: Jeopardy! ▶$/ });
  if (await yes.isVisible({ timeout: 2000 }).catch(() => false)) await yes.click();
  const skip2 = page.getByRole('button', { name: 'Skip intro' });
  await skip2.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip2.isVisible().catch(() => false)) await skip2.click();
  await boardIn(stageBoxIn(page)).waitFor();
  await plates().first().waitFor();
  // (The board's sections count from here.)
  base = [5, 3, 0, 5];

  section('On the board: Shift+Q opens the Rank row in the Amount row’s place; the stage keeps its size');
  await keysHome();
  const stage = await box(stageBoxIn(page));
  const panel = await box(hostPanelIn(page));
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  assert((await rankRow().innerText()).includes('🏅 Jeopardy!'), `the row is headed with the round (${await rankRow().innerText()})`);
  assert(sameBox(await box(stageBoxIn(page)), stage), 'the stage keeps its size and place with the Rank row up');
  assert(sameBox(await box(hostPanelIn(page)), panel), 'the host panel keeps its size too');
  assert(
    (await toolsRowIn(page).locator('[data-rank-tool]').getAttribute('aria-pressed')) === 'true',
    '🏅 Rank in the tools row reads pressed while the row is open',
  );

  section('3 1 4 2, then Enter: placement points 4/3/2/1 as one step, a medal pop over each plate');
  for (const k of ['3', '1', '4', '2']) await page.keyboard.press(k);
  const places = await rankRow()
    .locator('[data-rank-player]')
    .evaluateAll((els) => els.map((e) => `${e.textContent?.trim()}`));
  assert(places[0].startsWith('🥇') && places[0].includes('Cy') && places[0].includes('+$4'), `Cy is first, +$4 (${places})`);
  await page.keyboard.press('Enter');
  await rankRow().waitFor({ state: 'detached' });
  await scoresAre([3, 1, 4, 2], 'Ann 2nd +3, Bob 4th +1, Cy 1st +4, Di 3rd +2');
  assert(
    (await stageBoxIn(page).locator('.plate', { hasText: 'Cy' }).locator('.pop', { hasText: '🥇 Cy' }).count()) === 1,
    'a 🥇 pop over Cy’s plate (on the plate itself: one pop per plate)',
  );
  await page.keyboard.press('Control+z');
  await scoresAre([0, 0, 0, 0], 'one Ctrl+Z takes the whole ranking back');
  await page.keyboard.press('Control+y');
  await scoresAre([3, 1, 4, 2], 'Ctrl+Y gives it all again');

  section('Ranking again replaces the ranking before; a tie shares a place; one left out sat out');
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  assert((await rankRow().locator('[data-rank-place="1"]').innerText()).includes('Cy'), 'the row starts from the ranking given (Cy first), to change it');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace');
  assert((await rankRow().locator('[data-rank-place="out"]').count()) === 4, 'Backspace takes them all off');
  for (const k of ['1', '2', '3']) await page.keyboard.press(k);
  await page.keyboard.press('Equal');
  assert((await rankRow().locator('[data-rank-place="2"]').count()) === 2, '= ties Cy with Bob: both 2nd');
  assert((await rankRow().innerText()).includes('sat out'), 'Di, left out, reads as sat out');
  await page.keyboard.press('Enter');
  await scoresAre([3, 2, 2, 0], 'Ann +3; Bob and Cy share 2nd, +2 each; Di sat out: no points (the first ranking replaced)');
  await page.keyboard.press('Control+z');
  await scoresAre([3, 1, 4, 2], 'Ctrl+Z brings the first ranking back');
  await page.keyboard.press('Control+y');
  await scoresAre([3, 2, 2, 0], 'Ctrl+Y replaces it again');

  section('Esc closes it, nothing given; 🏅 Rank in the tools row opens it too');
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  await page.keyboard.press('Escape');
  await rankRow().waitFor({ state: 'detached' });
  await toolsRowIn(page).locator('[data-rank-tool]').click();
  await rankRow().waitFor();
  await rankRow().getByRole('button', { name: '✕ Cancel' }).click();
  await rankRow().waitFor({ state: 'detached' });
  await scoresAre([3, 2, 2, 0], 'nothing given');

  section('With the keys on a tile: Enter gives the ranking (no tile opens); Shift+Enter never deducts');
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(3)
    .focus();
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await page.keyboard.press('4');
  await page.keyboard.press('Enter');
  await scoresAre([0, 0, 0, 1], 'Di, alone, 1st of 1 (the ranking before replaced)');
  assert(await boardIn(stageBoxIn(page)).isVisible(), 'still on the board: Enter on the tile gave the ranking, it opened no tile');
  await page.keyboard.press('Control+z');
  await scoresAre([3, 2, 2, 0], 'Ctrl+Z: the ranking before is back');
  await keysHome();
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Escape');
  await rankRow().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await scoresAre([3, 2, 2, 0], 'Shift+Enter with Ann selected took nothing from her');

  section('In a clue: headed with the clue’s name; the stage keeps its size; Enter never awards');
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(0)
    .click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await keysHome();
  const clueStage = await box(stageBoxIn(page));
  const cluePanel = await box(hostPanelIn(page));
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  assert(/\$200/.test(await rankRow().innerText()), `headed with the clue’s name (${await rankRow().innerText()})`);
  assert(sameBox(await box(stageBoxIn(page)), clueStage), 'the stage keeps its size in a clue');
  assert(sameBox(await box(hostPanelIn(page)), cluePanel), 'the host panel keeps its size in a clue');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await scoresAre([3, 3, 2, 0], 'Bob, the only one placed, is 1st of 1: +1 (no award on the clue)');
  assert((await hostPanelIn(page).locator('.mark.right, .mark.wrong').count()) === 0, 'no ✔ / ✘ mark on anyone’s chip: a ranking is no verdict');

  section('A board game round in one window: the Rank row keeps the stage’s size');
  await keysHome();
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await answerAsk(leaveAnswer(page));
  const titleCard = stageBoxIn(page).locator('.title-card');
  await titleCard.waitFor({ timeout: 3000 }).catch(() => {});
  if (await titleCard.isVisible()) await titleCard.click();
  await page.waitForFunction(() => !document.querySelector('[data-stage-box] .title-card'));
  await keysHome();
  const bgStage = await box(stageBoxIn(page));
  const bgPanel = await box(hostPanelIn(page));
  await page.keyboard.press('Shift+Q');
  await rankRow().waitFor();
  assert((await rankRow().innerText()).includes('🏅 Race'), `headed with the round (${await rankRow().innerText()})`);
  assert(sameBox(await box(stageBoxIn(page)), bgStage), 'the stage keeps its size in a board game round');
  assert(sameBox(await box(hostPanelIn(page)), bgPanel), 'the host panel keeps its size there too');
  await page.keyboard.press('Escape');

  section('The editor: a board’s 🏅 Placement points, saved, undone and redone, kept after a reload');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ed = await ctx.newPage();
    ed.on('pageerror', (e) => errors.push(e.message));
    ed.on('dialog', (d) => d.accept());
    await ed.goto(pathToFileURL(file).href);
    await addClassicRounds(ed);
    const saved = async () => (await stored(ed, 'editorDraft'))?.rounds?.[0]?.placement;
    const field = roundRulesIn(ed).first().locator('[data-round-placement]');
    await setRoundRule(ed, '[data-round-placement]', '5 3 2 1 0');
    await until(async () => JSON.stringify(await saved()) === '[5,3,2,1,0]', { timeout: 10_000, every: 100 });
    await roundRulesIn(ed).first().locator('summary').click();
    await ed.keyboard.press('Control+z');
    await until(async () => (await saved()) === undefined, { timeout: 10_000, every: 100 });
    await ed.keyboard.press('Control+y');
    await until(async () => JSON.stringify(await saved()) === '[5,3,2,1,0]', { timeout: 10_000, every: 100 });
    await ed.reload();
    await field.waitFor({ state: 'attached' });
    assert((await field.inputValue()) === '5, 3, 2, 1, 0', `kept after a reload (${await field.inputValue()})`);
    await ctx.close();
  }

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('ranking: all passed');
} catch (e) {
  await failureShots('ranking', browser);
  throw e;
} finally {
  await browser.close();
}
