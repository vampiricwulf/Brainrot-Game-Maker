// @ts-check
// A final pass, end to end: the built app hosts a game saved with "passFinal": true (📱 A pass is final, ⚖ Game rules)
// against the buzzer room (buzzer/ under `wrangler dev`, local, never the real server), with phones for Ann (390×844),
// Bob (360×640) and Cat (a desktop window, keys only).
// 1. The rule and the phones: ⚖ Game rules shows the tick on; each Pass reads "Pass (final): I’m out of this one"; the
//    who-passed line keeps its room, empty, so BUZZ! doesn't move when Ann passes; her button goes, her phone says the
//    pass is final and "Passed 1 of 3: you", the others "Passed 1 of 3: Ann"; Cat passes with P and her key hint says so.
// 2. The stage and the plates: "⏭ Passed" with Ann's and Cat's chips (the stage keeps its size), ⏭ on their plates in
//    the scores window (the plate keeps its size); Bob passes: "⏭ Everyone passed" on the stage and the phones.
// 3. The host's last word: ↩ Take back Ann’s pass on her menu: the toast, her Pass back, her chip un-faded, every list
//    recounted, and her buzz taken; after ↺ Reset and one pass by Bob, her line is greyed.
// 4. Live: unticked mid-clue in ⚖ Rules, a passed phone can take it back; Ctrl+Z makes it final again; ↺ Reset (0)
//    clears the passes and Ctrl+Z brings them back, still final.
// 5. A new game has the tick on in the editor's ⚖ Game rules…; a game file saved without it has it off.
// Needs `npm ci` in buzzer/.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  answerReplace,
  appFile,
  assert,
  boardIn,
  editorReady,
  failureShots,
  hostPanelIn,
  launchChromium,
  openGameFile,
  openGameFileAnyway,
  resultsPath,
  roundRulesIn,
  section,
  sleep,
  stageBoxIn,
  startBuzzer,
  startRoomOn,
  statusLineIn,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();

const text = (id, t) => ({
  id,
  kind: 'text',
  text: t,
  x: 160,
  y: 340,
  w: 1600,
  h: 400,
  rotation: 0,
  opacity: 1,
  zIndex: 1,
  font: 'Arial',
  size: 72,
  weight: 700,
  italic: false,
  underline: false,
  uppercase: false,
  color: '#fff',
  align: 'center',
  vAlign: 'middle',
  lineHeight: 1.2,
  letterSpacing: 0,
  autoFit: true,
});
const slide = (id, t) => ({ background: { color: '#0a1a6b' }, elements: [text(id, t)] });
const cats = ['Memes', 'Rizz', 'Lore'];
/** Three players on one board; `final`: saved with a pass that is final (a new game's), else as a game from before. */
const game = (final) => ({
  id: final ? 'g_passfinal' : 'g_passold',
  version: 2,
  title: final ? 'Final Pass Night' : 'Old Pass Night',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: 15,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
    buzzer: true,
    ...(final ? { passFinal: true } : {}),
  },
  players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i], startScore: 0 })),
  rounds: [
    {
      id: 'r_board',
      name: 'Jeopardy!',
      mode: 'board',
      values: [200, 400],
      dailyDoubleCount: 0,
      categories: cats.map((c, ci) => ({
        id: `cat${ci}`,
        title: c,
        clues: [0, 1].map((ri) => ({
          id: `c${ci}_${ri}`,
          value: null,
          type: 'standard',
          questionSlide: slide(`q${ci}_${ri}`, `${c} question ${ri}`),
          answerSlide: slide(`a${ci}_${ri}`, `Answer ${ci}.${ri}`),
        })),
      })),
    },
  ],
  media: [],
  audio: {},
  theme: {},
  wheels: [],
  dice: [],
  statFields: [],
  items: [],
});
const finalFile = resultsPath('passfinal.json');
writeFileSync(finalFile, JSON.stringify(game(true)));
const oldFile = resultsPath('passfinal-old.json');
writeFileSync(oldFile, JSON.stringify(game(false)));

const buzzer = await startBuzzer('buzzer-passfinal-');
const browser = await launchChromium();
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => (errors.push(`[${name}] dialog: ${d.message()}`), d.accept()));
  return p;
};

/** A phone on the room: a touch screen of `w`×`h`, or (`desk`) a desktop window with a mouse and keys. */
async function phone(name, code, { w = 390, h = 844, desk = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(desk ? {} : { hasTouch: true, isMobile: true }) });
  const p = watch(await ctx.newPage(), name);
  await p.goto(`${buzzer.base}/${code}`);
  await p.locator('#seat-list button.seat').first().waitFor();
  await p.locator('#seat-list button.seat', { hasText: name }).first().click();
  await p.locator('#me').getByText(name).waitFor();
  return p;
}

const big = (p) => p.locator('#buzz-big').innerText();
const small = (p) => p.locator('#buzz-small').innerText();
const passBtn = (p) => p.locator('#pass');
const who = (p) => p.locator('#pass-who');
/** Pass is up and can be pressed (in sight), saying `words`. */
const passSays = async (p, words) => (await passBtn(p).isVisible()) && (await passBtn(p).innerText()) === words;
/** Pass keeps its place, out of sight (a final pass: nothing to take back). */
const passGone = (p) => passBtn(p).evaluate((b) => !b.hidden && b.classList.contains('gone') && getComputedStyle(b).visibility === 'hidden');
const FINAL = 'Pass (final): I’m out of this one';
const row = (page) => hostPanelIn(page).locator('[data-buzzrow]');
const chip = (page, name) => hostPanelIn(page).locator('.players .p', { has: page.locator('.who', { hasText: name }) });
const stageSize = (page) =>
  stageBoxIn(page)
    .locator('.stage')
    .evaluate((s) => {
      const r = s.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    });
/** The stage's size once it has stopped changing. */
async function settledStageSize(page) {
  let was = '';
  for (let i = 0; i < 40; i++) {
    const now = await stageSize(page);
    if (now === was) return now;
    was = now;
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  throw new Error(`the stage never settled at one size (last ${was})`);
}
// (A layout box, without the armed pulse's scale: the button grows and shrinks while it waits for a buzz.)
const layoutBox = (loc) =>
  loc.evaluate((el) => {
    let y = 0;
    let x = 0;
    for (let e = el; e; e = e.offsetParent) ((y += e.offsetTop), (x += e.offsetLeft));
    return { x, y, width: el.offsetWidth, height: el.offsetHeight };
  });
const settledBox = async (loc) => {
  let last = await layoutBox(loc);
  for (let i = 0; i < 25; i++) {
    await sleep(200);
    const b = await layoutBox(loc);
    if (JSON.stringify(b) === JSON.stringify(last)) return b;
    last = b;
  }
  return last;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

try {
  // ---------- 1. The rule and the phones ----------
  section('A final pass: the rule and the phones');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: s }));
    } catch {}
  }, buzzer.base);
  const page = watch(await ctx.newPage(), 'host');
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, finalFile);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const card = page.getByRole('region', { name: 'Phone buzzers' });
  const code = await startRoomOn(card);
  assert(await page.locator('[data-pass-final] input').isChecked(), '⚖ Game rules › Turns: 📱 A pass is final, ticked (the game was saved so)');
  assert((await page.locator('[data-pass-final-note]').count()) === 0, 'and no note: this buzzer server knows it');

  const ann = await phone('Ann', code);
  const bob = await phone('Bob', code, { w: 360, h: 640 });
  const cat = await phone('Cat', code, { w: 1280, h: 720, desk: true });
  await card.getByText('3 of 3 players joined').waitFor();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await boardIn(stageBoxIn(page)).waitFor();
  // The scores window, opened before the clue: the plates during it.
  const [sc] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Shift+A')]);
  watch(sc, 'scores');
  await sc.locator('.strip .plate').first().waitFor();

  await boardIn(stageBoxIn(page)).locator('.tile[data-clue="c0_0"]').click();
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  await ann.locator('#buzz.armed').waitFor();
  assert(
    (await passSays(ann, FINAL)) && (await passSays(bob, FINAL)) && (await passSays(cat, FINAL)),
    'every phone’s Pass says it is final before the tap: "Pass (final): I’m out of this one"',
  );
  const emptyLine = async (p) => p.locator('#pass-who').evaluate((e) => !e.hidden && e.textContent === '' && getComputedStyle(e).visibility === 'hidden');
  assert((await emptyLine(ann)) && (await emptyLine(bob)) && (await emptyLine(cat)), 'the who-passed line is in place under Pass, empty');
  const [bob0, cat0] = [await settledBox(bob.locator('#buzz')), await settledBox(cat.locator('#buzz'))];
  const size0 = await settledStageSize(page);
  const annPlate = sc.locator('.strip .plate', { hasText: 'Ann' });
  const plate0 = await annPlate.boundingBox();

  await passBtn(ann).click();
  await ann.locator('#pass.passed').waitFor({ state: 'attached' });
  await who(bob).getByText('Passed 1 of 3: Ann').waitFor();
  await who(cat).getByText('Passed 1 of 3: Ann').waitFor();
  assert(
    (await passGone(ann)) && (await big(ann)) === 'You passed' && (await small(ann)) === 'A pass is final: you’re out of this one',
    `Ann passes: her button goes (no taking it back), her phone says the pass is final (${await small(ann)})`,
  );
  assert((await who(ann).innerText()) === 'Passed 1 of 3: you', `her phone lists her first, as you (${await who(ann).innerText()})`);
  assert(true, 'Bob’s and Cat’s phones read "Passed 1 of 3: Ann"');
  const [bob1, cat1] = [await settledBox(bob.locator('#buzz')), await settledBox(cat.locator('#buzz'))];
  assert(same(bob0, bob1) && same(cat0, cat1), `BUZZ! stays where it was on Bob’s and Cat’s (${JSON.stringify([bob0, bob1, cat0, cat1])})`);
  const bobFits = await bob.evaluate(() => [document.scrollingElement?.scrollHeight ?? 0, innerHeight]);
  assert(bobFits[0] <= bobFits[1], `at 360×640, BUZZ!, Pass and the line fit the screen: nothing to scroll (${bobFits.join(' ≤ ')})`);
  await ann.locator('#buzz').click({ force: true });
  await sleep(500);
  assert((await hostPanelIn(page).locator('.buzz-queue').count()) === 0, 'a press on Ann’s buzzer does nothing');

  await cat.keyboard.press('p');
  await cat.locator('#pass.passed').waitFor({ state: 'attached' });
  await cat.locator('#keys', { hasText: 'You passed on this one' }).waitFor();
  assert((await cat.locator('#keys').innerText()) === 'You passed on this one', 'Cat passes with P: her key hint says she passed (no key does anything now)');
  await row(page).getByText('Passed 2 of 3: Ann, Cat').waitFor();

  // ---------- 2. The stage and the plates ----------
  section('The stage and the plates');
  const line = stageBoxIn(page).locator('[data-passed-line]');
  await line.waitFor();
  const chips = await line.locator('.who').allInnerTexts();
  assert(
    (await line.innerText()).startsWith('⏭ Passed') && same(chips, ['Ann', 'Cat']),
    `the stage says "⏭ Passed" with Ann’s and Cat’s chips (${(await line.innerText()).replace(/\s+/g, ' ')})`,
  );
  const size1 = await settledStageSize(page);
  assert(size0 === size1, `the stage keeps its size (${size0}, ${size1})`);
  await sc.locator('[data-plate-passed="p1"]').waitFor();
  await sc.locator('[data-plate-passed="p3"]').waitFor();
  const marks = await sc.locator('[data-plate-passed]').evaluateAll((els) => els.map((e) => e.getAttribute('data-plate-passed')));
  assert(same(marks, ['p1', 'p3']), `the scores window: ⏭ on Ann’s and Cat’s plates only (${marks.join()})`);
  assert(
    (await sc.locator('[data-plate-passed="p1"]').innerText()) === '⏭ Pass' &&
      (await sc.locator('[data-plate-passed="p1"]').getAttribute('title')) === 'Ann passed on this clue',
    'the mark reads "⏭ Pass", its tip "Ann passed on this clue"',
  );
  const plate1 = await annPlate.boundingBox();
  assert(same(plate0, plate1), `and Ann’s plate keeps its box (${JSON.stringify([plate0, plate1])})`);

  await passBtn(bob).click();
  await stageBoxIn(page).locator('[data-passed-line="all"]', { hasText: '⏭ Everyone passed' }).waitFor();
  await ann.locator('#buzz-small', { hasText: 'Everyone passed' }).waitFor();
  await bob.locator('#buzz-small', { hasText: 'Everyone passed' }).waitFor();
  assert((await small(bob)) === 'Everyone passed', 'Bob passes: "⏭ Everyone passed" on the stage, "Everyone passed" on the phones');
  assert((await settledStageSize(page)) === size0, 'the stage still keeps its size');

  // ---------- 3. The host's last word ----------
  section('↩ Take back Ann’s pass');
  const menu = page.getByRole('menu');
  await chip(page, 'Ann').click({ button: 'right' });
  const takeBack = menu.getByRole('menuitem', { name: '↩ Take back Ann’s pass' });
  await takeBack.waitFor();
  assert(await takeBack.isEnabled(), 'Ann’s menu has ↩ Take back Ann’s pass, enabled');
  await takeBack.click();
  await toastsIn(page, { hasText: '↩ Ann can buzz again' }).waitFor();
  await ann.locator('#buzz.armed').waitFor();
  assert(await passSays(ann, FINAL), 'the toast, and her Pass is back');
  assert(await until(async () => !(await chip(page, 'Ann').evaluate((e) => e.classList.contains('passed'))), 5_000), 'her chip un-fades');
  for (const p of [ann, bob, cat])
    await who(p)
      .getByText(/^Passed 2 of 3/)
      .waitFor();
  await row(page).getByText('Passed 2 of 3: Bob, Cat').waitFor();
  await stageBoxIn(page).locator('[data-passed-line="all"]').waitFor({ state: 'detached' });
  assert(true, 'every list reads "Passed 2 of 3", and "Everyone passed" is gone');
  await ann.locator('#buzz').click({ force: true });
  await ann.locator('#buzz.first').waitFor();
  assert(true, 'and her buzz is taken');
  await page.keyboard.press('0');
  await bob.locator('#buzz.armed').waitFor();
  await passBtn(bob).click();
  await row(page).getByText('Passed 1 of 3: Bob').waitFor();
  await chip(page, 'Ann').click({ button: 'right' });
  await takeBack.waitFor();
  assert(
    (await takeBack.isDisabled()) && (await takeBack.getAttribute('title')) === 'Ann hasn’t passed on this clue',
    'after ↺ Reset and a pass by Bob, Ann’s line is greyed: "Ann hasn’t passed on this clue"',
  );
  await page.keyboard.press('Escape');

  // ---------- 4. Live ----------
  section('Changed mid-clue');
  const rulesDlg = page.getByRole('dialog', { name: 'Rules', exact: true });
  await hostPanelIn(page).getByRole('button', { name: '⚖ Rules', exact: true }).click();
  await rulesDlg.waitFor();
  await rulesDlg.locator('[data-pass-final] input').uncheck();
  await bob.locator('#pass.passed:not(.gone)').waitFor();
  assert(await passSays(bob, 'Take back my pass'), 'unticked mid-clue: Bob’s phone offers "Take back my pass"');
  await passBtn(bob).click();
  await bob.locator('#buzz.armed').waitFor();
  assert((await passBtn(bob).innerText()) === 'Pass: I won’t buzz on this one', 'and it works: BUZZ! again');
  await page.keyboard.press('Escape');
  await rulesDlg.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  assert(await until(() => passSays(bob, FINAL), 5_000), 'Ctrl+Z on the host: the rule is back, Bob’s Pass says final');
  await passBtn(bob).click();
  await bob.locator('#pass.passed').waitFor({ state: 'attached' });
  assert(await passGone(bob), 'Bob passes again: final, nothing to take back');
  await page.keyboard.press('0');
  await bob.locator('#buzz.armed').waitFor();
  assert(await passSays(bob, FINAL), '↺ Reset (0) clears the passes');
  await page.keyboard.press('Control+z');
  await bob.locator('#pass.passed').waitFor({ state: 'attached' });
  assert((await passGone(bob)) && (await big(bob)) === 'You passed', 'Ctrl+Z brings them back, still final');

  // ---------- 5. A new game, and a game saved before the rule ----------
  section('A new game; a game from before');
  const ed = watch(await browser.newPage({ viewport: { width: 1280, height: 800 } }), 'editor');
  await ed.goto(pathToFileURL(file).href);
  await ed.getByRole('button', { name: 'Open…' }).waitFor();
  await ed.getByRole('button', { name: 'New', exact: true }).click();
  if (await ed.getByRole('dialog', { name: 'Start a new game?' }).isVisible()) await answerReplace(ed);
  await editorReady(ed);
  await addClassicRounds(ed);
  const rulesTick = async () => {
    const fold = roundRulesIn(ed).first();
    if (!(await fold.evaluate((el) => /** @type {HTMLDetailsElement} */ (el).open))) await fold.locator('summary').click();
    await fold.locator('[data-game-rules-link]').click();
    const win = ed.locator('[data-game-rules-window]');
    await win.waitFor();
    const on = await win.locator('[data-pass-final] input').isChecked();
    await ed.keyboard.press('Escape');
    await win.waitFor({ state: 'detached' });
    return on;
  };
  assert(await rulesTick(), 'New in the editor: ⚖ Game rules… shows 📱 A pass is final ticked');
  await openGameFileAnyway(ed, oldFile, 'Old Pass Night');
  assert(!(await rulesTick()), 'a game file saved without it: the tick is off (its players take a pass back)');

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('Final pass: all good');
} catch (e) {
  await failureShots('passfinal', browser);
  throw e;
} finally {
  await browser.close();
  buzzer.stop();
}
