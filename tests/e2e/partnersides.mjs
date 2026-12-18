// @ts-check
// 🤝 Partner clues played by sides (the clue's Who plays). The picker against everyone else: every other player is on the
// partner's side as it opens, the stage says "Ann vs everyone else" and "everyone else describes → Ann guesses", and ✔ Got
// it scores everyone on both sides (each the side's share). The wheel picks partners: it spins until there are as many as
// the clue wants, never one twice, then Show question ▶. Two teams made as it opens: each player's chip puts them on the
// other side, then the picker's, then out; PARTNER UP! shows both sides. And the editor's Who plays sets it. With the
// countdown running, taking the other side's lead out of the game leaves the clue where it is, the next one leading.
// Each for themselves (the picker against everyone, the others racing): the editor's choice sets it and clears it with
// Who plays; in play, a rival's number then Enter scores only that rival (the guesser's share) and the picker theirs.
// Each for themselves with partners the wheel picks: the wheel picks two racers, "Ann vs each of Bob, Cat", and one of
// them marked as getting it scores alone.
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
  stored,
  toastsIn,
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
/** @param {string} id @param {object} sides */
const partnerClue = (id, sides) => ({
  id,
  value: null,
  type: 'partner',
  partner: { game: 'describe', giver: 'partner', got: { giver: 50, guesser: 100 }, missed: { giver: 0, guesser: 0 }, points: 'custom', ...sides },
  questionSlide: { background: {}, elements: [text(`${id}q`, 'Describe a cat')] },
  answerSlide: { background: {}, elements: [text(`${id}a`, 'Cat')] },
  cards: [],
});
const game = {
  id: 'g_partner_sides',
  version: 2,
  title: 'Partner sides',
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
  players: ['Ann', 'Bob', 'Cat', 'Dan', 'Eve'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round 1',
      mode: 'board',
      values: [400],
      dailyDoubleCount: 0,
      categories: [
        { id: 'c1', title: 'Everyone', clues: [partnerClue('q1', { sides: 'everyone' })] },
        { id: 'c2', title: 'Pick two', clues: [partnerClue('q2', { sides: 'pick', sideCount: 2 })] },
        { id: 'c3', title: 'Teams', clues: [partnerClue('q3', { sides: 'teams' })] },
        { id: 'c4', title: 'One', clues: [partnerClue('q4', {})] },
        { id: 'c6', title: 'Race', clues: [partnerClue('q6', { sides: 'everyone', rivals: true, giver: 'picker' })] },
        {
          id: 'c5',
          title: 'Cards',
          clues: [
            {
              ...partnerClue('q5', { sides: 'teams' }),
              cards: [
                { id: 'k1', background: {}, elements: [text('k1t', 'Cat')], to: 'giver' },
                { id: 'k2', background: {}, elements: [text('k2t', 'Guess the animal')], to: 'guesser' },
              ],
            },
          ],
        },
        { id: 'c7', title: 'Pick racers', clues: [partnerClue('q7', { sides: 'pick', sideCount: 2, rivals: true, giver: 'picker' })] },
      ],
    },
  ],
  media: [],
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
};
const packPath = resultsPath('partner-sides.brainrot');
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

  section('The editor’s Who plays');
  await page.locator('[data-tile="3,0"]').click();
  const sides = page.locator('[data-partner-sides]');
  await sides.waitFor();
  assertEq(await sides.inputValue(), 'one', 'a partner clue without sides is the picker and one partner');
  await sides.selectOption('pick');
  await page.getByLabel('How many partners').waitFor();
  assertEq(await page.getByLabel('How many partners').inputValue(), '2', 'partners the wheel picks: 2 to start with');
  section('The editor’s each for themselves');
  await sides.selectOption('everyone');
  const rivals = page.locator('[data-partner-rivals]');
  await rivals.waitFor();
  assertEq(await rivals.inputValue(), 'side', 'everyone else plays as one side to start with');
  await rivals.selectOption('rivals');
  assertEq(await rivals.inputValue(), 'rivals', 'each for themselves, chosen');
  assert(await page.getByRole('radio', { name: 'the picker' }).isChecked(), 'switched on, the picker gives the clues (the others race to guess)');
  await sides.selectOption('pick');
  assertEq(await rivals.inputValue(), 'rivals', 'partners the wheel picks keep each for themselves');
  assert((await page.locator('label', { has: rivals }).innerText()).includes('The partners'), 'its label with partners picked: The partners');
  await sides.selectOption('teams');
  assertEq(await rivals.count(), 0, 'only with the picker against everyone, or partners picked');
  await sides.selectOption('everyone');
  assertEq(await page.locator('[data-partner-rivals]').inputValue(), 'side', 'another Who plays cleared it');
  section('The editor’s buzzers and races');
  /** The clue's rules as the editor saved them. */
  const savedRules = async () => {
    const d = await stored(page, 'editorDraft');
    const g = d?.game ?? d;
    return g?.rounds?.[0]?.categories?.[3]?.clues?.[0]?.partner ?? null;
  };
  const raceRadio = page.locator('[data-partner-race]');
  await sides.selectOption('one');
  assertEq(await raceRadio.count(), 0, 'no race with the picker and one partner');
  await sides.selectOption('everyone');
  await raceRadio.check();
  assert(
    !(await page.getByRole('radio', { name: 'the partner' }).isChecked()) && !(await page.getByRole('radio', { name: 'the picker' }).isChecked()),
    'a race: neither of the other two radios is ticked',
  );
  assertEq(
    (await page.locator('.partner-opts .money').innerText()).trim(),
    'got → the side that gets it +$400 · nobody → no points · wrong guess → −$200',
    'the money line in a race, with what a wrong guess costs',
  );
  if ((await page.locator('[data-more-rules]').getAttribute('aria-expanded')) !== 'true') await page.locator('[data-more-rules]').click();
  const buzzTick = page.locator('[data-partner-buzz]');
  assert((await buzzTick.isChecked()) && (await buzzTick.isDisabled()), 'a race always buzzes: ticked, and can’t be unticked');
  const sideGets = page.locator('[data-partner-side-gets]');
  await sideGets.selectOption('only');
  await until(async () => (await savedRules())?.answererOnly === true, 'only whoever answered scores, saved');
  // (The picker and one partner: no sides, so how a side scores goes too, not left behind to change play.)
  await sides.selectOption('one');
  await until(async () => (await savedRules())?.answererOnly === undefined, 'the picker and one partner: only whoever answered scores is gone');
  await sides.selectOption('everyone');
  await raceRadio.check();
  await sideGets.selectOption('split');
  await until(async () => {
    const r = await savedRules();
    return r?.sideScore === 'split' && r?.answererOnly === undefined;
  }, 'they split it, saved');
  await sideGets.selectOption('each');
  await page.getByRole('radio', { name: 'the picker' }).check();
  await until(async () => (await savedRules())?.race === undefined, 'the picker describing: no race');
  assert(!(await buzzTick.isChecked()) && !(await buzzTick.isDisabled()), 'out of a race, the buzzers are the clue’s to tick');
  await buzzTick.check();
  await until(async () => (await savedRules())?.buzz === true, 'the guessers buzz in, saved');
  assert((await page.locator('.partner-opts .money').innerText()).includes('wrong guess →'), 'the money line says what a wrong guess costs');
  assertEq(await page.locator('.partner-opts').getByText('A side of several splits its points').count(), 0, 'no split tick while the clue buzzes');
  await buzzTick.uncheck();
  await sides.selectOption('pick');
  await page.locator('[data-partner-rivals]').selectOption('rivals');
  assertEq(
    await page.locator('.partner-opts').getByText('A side of several splits its points').count(),
    0,
    'no split tick with each for themselves and partners picked',
  );
  // (Buzzing, each for themselves: the hint says who buzzes, whichever part the picker plays.)
  await buzzTick.check();
  const hint = page.locator('.partner-opts > .hint');
  await page.getByRole('radio', { name: 'the partner' }).check();
  assert(
    await until(async () => (await hint.innerText()).includes('for themselves and the picker buzzes in to guess')),
    `the others describing: the picker buzzes (${await hint.innerText()})`,
  );
  await page.getByRole('radio', { name: 'the picker' }).check();
  assert(
    await until(async () => (await hint.innerText()).includes('the others race to buzz in and guess')),
    `the picker describing: the others buzz (${await hint.innerText()})`,
  );
  await buzzTick.uncheck();
  await page.locator('[data-partner-rivals]').selectOption('side');
  await sides.selectOption('one');
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play').waitFor();
  const panel = hostPanelIn(page);
  const stage = stageBoxIn(page);
  const box = panel.locator('[data-partner-panel]');
  const sidesLine = panel.locator('[data-partner-sides-line]');
  /** Open a tile, Ann picking it. @param {number} n */
  const open = async (n) => {
    await boardTilesIn(page).nth(n).click();
    await box.waitFor();
    const ann = box.getByRole('button', { name: 'Ann picked it' });
    if (await ann.count()) await ann.click();
  };

  section('The picker against everyone else');
  await open(0);
  assertEq(await sidesLine.innerText(), 'Ann vs everyone else', 'every other player is on the partner’s side as it opens');
  assertEq(
    await stage
      .locator('.pu-pair')
      .innerText()
      .then((t) => t.replace(/\s+/g, ' ').trim()),
    'Ann vs everyone else',
    'PARTNER UP! says so',
  );
  await page.keyboard.press('n');
  await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ everyone else describes → 🎯 Ann guesses', 'the badge names the parts');
  await panel.getByRole('button', { name: /Got it/ }).click();
  await until(async () => (await playerRowsIn(page).first().innerText()).includes('$400'), 'the points');
  const rows = (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  assert(
    rows[0].includes('$400') && rows.slice(1).every((r) => r.includes('$200')),
    `✔ Got it scores everyone: the guesser all of it, each describer half (${rows.join(' / ')})`,
  );
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('Partners the wheel picks');
  await open(1);
  const spin = panel.locator('[data-partner-sides] button', { hasText: /Spin/ });
  for (const n of [1, 2]) {
    await spin.click();
    await until(async () => (await sidesLine.innerText()).split(' vs ')[1]?.split(', ').length === n, { timeout: 12_000, what: `partner ${n} from the wheel` });
  }
  const [, partners] = (await sidesLine.innerText()).split(' vs ');
  assert(new Set(partners.split(', ')).size === 2 && !partners.includes('Ann'), `two partners, never the picker, never one twice (${partners})`);
  await until(async () => (await spin.count()) === 0, 'no more spins once there are two');
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
  assert((await stage.locator('[data-partner-badge]').innerText()).includes('describe → 🎯 Ann guesses'), 'two describe, Ann guesses');
  await panel.getByRole('button', { name: /Missed/ }).click();
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('Two teams made as it opens');
  await open(2);
  const chip = (/** @type {string} */ name) => panel.locator('[data-partner-sides] button', { hasText: name });
  await chip('Bob').click();
  await chip('Bob').click();
  await chip('Cat').click();
  await chip('Dan').click();
  await chip('Eve').click();
  await chip('Eve').click();
  await chip('Eve').click();
  assertEq(await sidesLine.innerText(), 'Ann, Bob vs Cat, Dan', 'Bob on Ann’s side, Cat and Dan on the other, Eve out again');
  assertEq(
    await stage
      .locator('.pu-pair')
      .innerText()
      .then((t) => t.replace(/\s+/g, ' ').trim()),
    'Ann Bob vs Cat Dan',
    'PARTNER UP! shows both sides',
  );
  await page.keyboard.press('n');
  await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ Cat & Dan describe → 🎯 Ann & Bob guess', 'the badge names both sides');
  await panel.getByRole('button', { name: /Missed/ }).click();
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('The picker against everyone, each for themselves');
  // (The scores before it, on the board: the player rows are out of sight on PARTNER UP!)
  const before = (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  // (Columns: Everyone, Pick two, Teams, One, Race, Cards.)
  await open(4);
  assertEq(await sidesLine.innerText(), 'Ann vs each of the others', 'the others each for themselves');
  assertEq(
    await stage
      .locator('.pu-pair')
      .innerText()
      .then((t) => t.replace(/\s+/g, ' ').trim()),
    'Ann vs each of the others',
    'PARTNER UP! says so',
  );
  await page.keyboard.press('n');
  await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ Ann describes → 🎯 everyone races to guess', 'the badge says it’s a race');
  await panel.locator('[data-partner-who]').waitFor();
  assertEq(
    await panel
      .locator('[data-partner-foot] .chip')
      .allInnerTexts()
      .then((t) => t.map((x) => x.replace(/\s+/g, ' ').trim())),
    ['2Bobguesser', '3Catguesser', '4Danguesser', '5Eveguesser'],
    'Who got it? names each of the others, with their number',
  );
  assertEq(await panel.locator('[data-judge-got]').innerText(), 'winner +$400 · Ann +$200', 'what ✔ gives: the winner the guesser’s share, Ann hers');
  // (A moment after the question went up: Enter right behind it judges nothing.)
  await page.waitForTimeout(1100);
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  const after = (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  /** @param {string} row */
  const money = (row) => Number(/\$(-?[\d,]+)/.exec(row)?.[1].replace(/,/g, '') ?? NaN);
  const gained = after.map((r, i) => money(r) - money(before[i]));
  assertEq(gained, [200, 0, 400, 0, 0], `only Cat gets the guesser’s share, Ann the describer’s, the rest nothing (${after.join(' / ')})`);
  assert((await panel.locator('[data-judged]').innerText()).includes('Bob ✘ 0'), 'the ones who lost the race are marked ✘ 0');
  // One Ctrl+Z takes it all back (the board back with Ann too); ✘ Missed then (no points) keeps Ann picking.
  await page.keyboard.press('Control+z');
  await until(async () => (await panel.locator('[data-partner-who]').count()) === 1, 'Who got it? again after Ctrl+Z');
  assertEq(
    (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')),
    before,
    'one undo step',
  );
  await panel.getByRole('button', { name: /Missed/ }).click();
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('Each for themselves with partners the wheel picks');
  const before2 = (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  // (Columns: Everyone, Pick two, Teams, One, Race, Cards, Pick racers.)
  await open(6);
  assert((await panel.locator('[data-partner-sides] .muted').first().innerText()).startsWith('Racers (0 of 2)'), 'the chips row says Racers');
  for (const n of [1, 2]) {
    await spin.click();
    await until(async () => (await sidesLine.innerText()).split(' vs each of ')[1]?.split(', ').length === n, {
      timeout: 12_000,
      what: `racer ${n} from the wheel`,
    });
  }
  const racers = (await sidesLine.innerText()).split(' vs each of ')[1].split(', ');
  assert(/^Ann vs each of \w+, \w+$/.test(await sidesLine.innerText()), `"Ann vs each of" the two the wheel picked (${racers.join(', ')})`);
  await until(async () => (await spin.count()) === 0, 'no more spins once there are two');
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await panel.locator('[data-partner-who]').waitFor();
  const winner = racers[1];
  const names = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve'];
  await page.waitForTimeout(1100);
  await page.keyboard.press(String(names.indexOf(winner) + 1));
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  const after2 = (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  const gained2 = after2.map((r, i) => money(r) - money(before2[i]));
  assertEq(
    gained2,
    names.map((n) => (n === 'Ann' ? 200 : n === winner ? 400 : 0)),
    `only ${winner} gets the guesser’s share, Ann the describer’s (${after2.join(' / ')})`,
  );
  assert((await panel.locator('[data-judged]').innerText()).includes(`${racers[0]} ✘ 0`), 'the other racer lost the race: ✘ 0');
  // (Taken back, and ✘ Missed with no points: Ann keeps the board for the next one.)
  await page.keyboard.press('Control+z');
  await until(async () => (await panel.locator('[data-partner-who]').count()) === 1, 'Who got it? again after Ctrl+Z');
  await panel.getByRole('button', { name: /Missed/ }).click();
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('Cards go to a whole side; who picked it corrected keeps the teams');
  await open(5);
  await chip('Bob').click();
  await chip('Bob').click();
  await chip('Cat').click();
  await chip('Dan').click();
  await box.getByRole('button', { name: /Someone else picked it/ }).click();
  await page.locator('.cm[role="menu"]').getByRole('menuitem', { name: 'Cat' }).click();
  assertEq(await sidesLine.innerText(), 'Cat, Dan vs Ann, Bob', 'Cat picked it, from the other side: the sides change places');
  await page.keyboard.press('n');
  const goesTo = async (/** @type {number} */ n) => (await box.locator(`[data-card="${n}"]`).getAttribute('aria-label')) ?? '';
  await box.locator('[data-card="1"]').waitFor();
  const giverCard = await goesTo(1);
  const guesserCard = await goesTo(2);
  assert(
    /Ann \(describer\)/.test(giverCard) && /Bob \(describer\)/.test(giverCard) && !giverCard.includes('Cat'),
    `the describer’s card goes to the whole describing side (${giverCard})`,
  );
  assert(/Cat \(guesser\)/.test(guesserCard) && /Dan \(guesser\)/.test(guesserCard), `the guesser’s card goes to the whole guessing side (${guesserCard})`);

  section('The other side’s lead taken out with the countdown running: the next one leads, the clue goes on');
  // (Ann leads the describing side, Bob with her.)
  // (A moment after the question went up: Enter right behind it starts nothing.)
  await page.waitForTimeout(1100);
  await page.keyboard.press('Enter');
  await stage.locator('.timer').waitFor();
  await page.getByRole('button', { name: '👥 Players' }).click();
  await page.getByRole('button', { name: 'Remove Ann' }).click();
  await page.locator('.modal .ask').getByRole('button', { name: 'Remove', exact: true }).click();
  await until(
    async () => (await toastsIn(page).allInnerTexts()).some((t) => t.includes('Ann left: Bob leads the other side now')),
    'the toast names the new lead',
  );
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  assertEq(await stage.locator('[data-partner-up]').count(), 0, 'the clue isn’t back at PARTNER UP!');
  assert(
    (await stage.locator('[data-partner-badge]').innerText()).includes('Bob describes → 🎯 Cat & Dan guess'),
    'the question stays up, Bob describing alone',
  );
  assertEq(await stage.locator('.timer').count(), 1, 'and the countdown is still on');
  assertEq(errors, [], 'no errors');
  console.log('Partner sides passed.');
} catch (e) {
  await failureShots('partnersides', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
