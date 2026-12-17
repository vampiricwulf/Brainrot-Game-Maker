// @ts-check
// 🤝 Partner clues whose guessers buzz in, races and the guessers losing together (docs/PARTNER-CLUES-SPEC.md §25.9).
// By hand, with no phones: (b) Ann describes, the others each for themselves: a guesser's number then Shift+Enter is a
// wrong guess (their chip "✘ −$200", theirs alone), a second's number then Enter gets it (the board is theirs); Ctrl+Z
// opens the clue again with the first still wrong, Ctrl+Z again takes that back too. (c) Bob, Cat and Dan describe, Ann
// guesses alone: her number then Enter. (a) A race where the guessers lose together: Bob's wrong guess costs Cat and
// Dan the same (no mark of their own), nothing from Ann; then Ann's number and Enter wins it for her.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardTilesIn,
  editorReady,
  failureShots,
  hostPanelIn,
  launchChromium,
  openGameFile,
  packGame,
  playerRowsIn,
  resultsPath,
  section,
  stageBoxIn,
  until,
} from './helpers.mjs';

const file = appFile();
/** @param {string} id @param {string} t */
const text = (id, t) => ({
  id,
  x: 160,
  y: 300,
  w: 1600,
  h: 300,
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
/** @param {string} id @param {object} rules */
const partnerClue = (id, rules) => ({
  id,
  value: null,
  type: 'partner',
  partner: { game: 'describe', giver: 'partner', got: { giver: 100, guesser: 50 }, missed: { giver: 0, guesser: -50 }, points: 'game', ...rules },
  questionSlide: { background: {}, elements: [text(`${id}q`, 'Describe a cat')] },
  answerSlide: { background: {}, elements: [text(`${id}a`, 'Cat')] },
  cards: [],
});
const game = {
  id: 'g_partner_buzz',
  version: 2,
  title: 'Partner buzz',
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
  players: ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round 1',
      mode: 'board',
      values: [400],
      dailyDoubleCount: 0,
      categories: [
        { id: 'c1', title: 'Racers', clues: [partnerClue('q1', { sides: 'everyone', rivals: true, giver: 'picker', buzz: true, wrong: 50 })] },
        { id: 'c2', title: 'One guesses', clues: [partnerClue('q2', { sides: 'everyone', buzz: true })] },
        {
          id: 'c3',
          title: 'Race',
          clues: [
            partnerClue('q3', {
              sides: 'everyone',
              race: true,
              together: true,
              wrong: 50,
              got: { giver: 0, guesser: 100 },
              missed: { giver: 0, guesser: 0 },
              points: 'custom',
            }),
          ],
        },
      ],
    },
  ],
  media: [],
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
};
const packPath = resultsPath('partner-buzz.brainrot');
writeFileSync(packPath, await packGame(game, {}));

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
  const panel = hostPanelIn(page);
  const stage = stageBoxIn(page);
  const box = panel.locator('[data-partner-panel]');
  const rows = async () => (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  /** @param {string} row */
  const money = (row) => {
    const m = /(-?)\$([\d,]+)/.exec(row.replace(/[−–]/g, '-'));
    return m ? Number(m[1] + m[2].replace(/,/g, '')) : NaN;
  };
  const totals = async () => (await rows()).map(money);
  /** Open a tile, Ann picking it, and show its question. @param {number} n */
  const open = async (n) => {
    await boardTilesIn(page).nth(n).click();
    await box.waitFor();
    const ann = box.getByRole('button', { name: 'Ann picked it' });
    if (await ann.count()) await ann.click();
    await page.keyboard.press('n');
    await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
    // (A moment after the question went up: Enter right behind it judges nothing.)
    await page.waitForTimeout(1100);
  };

  section('(b) By hand: Ann describes, the others each for themselves');
  await open(0);
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ Ann describes → 🔔 everyone buzzes to guess', 'the badge: they buzz to guess');
  const start = await totals();
  await page.keyboard.press('2');
  await until(async () => (await panel.locator('[data-partner-answering]').count()) === 1, 'Bob is answering');
  assertEq((await panel.locator('[data-partner-answering]').innerText()).trim(), 'Bob is answering:', 'the foot says who is answering');
  assertEq((await panel.locator('[data-judge-wrong-shares]').innerText()).trim(), 'Bob −$200', 'what a wrong guess costs, Bob alone');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await rows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
  assertEq(
    (await totals()).map((t, i) => t - start[i]),
    [0, -200, 0, 0],
    'only Bob loses',
  );
  assertEq(await panel.locator('[data-judged]').count(), 0, 'the clue goes on');
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - start[i]),
    [400, -200, 200, 0],
    'Cat gets the guesser’s share, Ann the describer’s, Dan 0, Bob keeps his −$200',
  );
  await page.keyboard.press('Control+z');
  await until(async () => (await panel.locator('[data-judged]').count()) === 0, 'open again after Ctrl+Z');
  assert((await rows())[1].includes('✘ −$200'), 'Bob still ✘ −$200');
  await page.keyboard.press('Control+z');
  await until(async () => !(await rows())[1].includes('✘'), 'Bob’s ✘ taken back by the second Ctrl+Z');
  assertEq(await totals(), start, 'everyone back where they were');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, '✘ Missed');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(c) By hand: Bob, Cat and Dan describe, Ann guesses alone');
  const before = await totals();
  await open(1);
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ everyone else describes → 🔔 Ann buzzes to guess', 'the badge');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - before[i]),
    [200, 400, 400, 400],
    'Ann gets the guesser’s share, each describer theirs',
  );
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(a) By hand: a race, the guessers losing together');
  const pre = await totals();
  // (Ann picks: after (c) she kept the board.)
  await open(2);
  assertEq(
    (await stage.locator('[data-partner-badge]').innerText()).trim(),
    '⚔ Ann vs everyone else: first right answer wins · they lose together',
    'the race’s badge',
  );
  assert((await panel.locator('[data-partner-parts]').innerText()).includes('⚔ A race: Ann vs everyone else'), 'the box says it’s a race');
  assertEq(await box.getByRole('button', { name: '⇄ Swap' }).count(), 0, 'no ⇄ Swap in a race');
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await rows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
  assertEq(
    (await totals()).map((t, i) => t - pre[i]),
    [0, -200, -200, -200],
    'Bob’s wrong guess costs his side, nothing from Ann',
  );
  assert(!(await rows())[2].includes('✘'), 'Cat has no mark of her own');
  assertEq(await playerRowsIn(page).nth(2).locator('[data-shared-lost]').count(), 1, 'her chip shows what she lost, muted');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - pre[i]),
    [400, -200, -200, -200],
    'Ann wins the race: +$400, the other side 0 more',
  );
  assertEq(errors, [], 'no errors');
  console.log('Partner buzz passed.');
} catch (e) {
  await failureShots('partnerbuzz', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
