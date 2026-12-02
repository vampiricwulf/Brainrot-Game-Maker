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
  hostPanelIn,
  launchChromium,
  openGameFile,
  playerRowsIn,
  section,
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
/** Every player's score (their chip in the host panel), in seat order (Ann, Bob, Cy, Di). */
const scores = async () => (await playerRowsIn(page).locator('.score').allInnerTexts()).map(money);
const scoresAre = async (/** @type {number[]} */ want, /** @type {string} */ msg) => {
  await until(async () => JSON.stringify(await scores()) === JSON.stringify(want), { timeout: 3000, every: 100 }).catch(() => {});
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
  await openGameFile(page, { name: 'Ranking.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await boardIn(stageBoxIn(page)).waitFor();
  await plates().first().waitFor();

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
  assert((await stageBoxIn(page).getByText('🥇 Cy').count()) > 0, 'a 🥇 pop over Cy’s plate');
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

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('ranking: all passed');
} catch (e) {
  await failureShots('ranking', browser);
  throw e;
} finally {
  await browser.close();
}
