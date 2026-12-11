// @ts-check
// 🙈 Hidden values in a show, end to end (docs/JUST-SLIDES-SPEC.md, area H), on a game file whose tiles are ticked
// "Hidden in play": one worth 777, with nothing typed in Tile shows, and one worth 888 that says "Mystery".
// 1. One window, where viewers see the host panel too: nothing in the page (its words, tooltips, spoken names, fields)
//    says 777 while that tile is hidden: on the board, with the keys on it, in its menu, open, with a player picked, in
//    the Amount row (a digit typed and deleted leaves it as it was), a player's menu, the Done check, the 📜 Log, after it
//    is used up and after Ctrl+Z. The same as a 🤝 partner tile, a ✍ tile, a ⭐ Daily Double (where the wager is said)
//    and a 📽️ Just slides tile.
import { pathToFileURL } from 'node:url';
import {
  anyway,
  appFile,
  assert,
  assertEq,
  awardRowIn,
  boardIn,
  boardTilesIn,
  editorReady,
  failureShots,
  flowIs,
  gameJson,
  giveButtonIn,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  logIn,
  logRowsIn,
  menuLines,
  notYet,
  openGameFile,
  openMenu,
  playerRowsIn,
  quick,
  section,
  sleep,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  takeButtonIn,
  textSlide,
  toastsIn,
  untilWith,
} from './helpers.mjs';

const file = appFile();
const until = untilWith({ timeout: 10_000, every: 50 });
/** @typedef {import('playwright-core').Page} Page */

// ---------- The game ----------

/** The two hidden values: a leak is a plain text search. */
const BARE = '777';
const WORDED = '888';

/** A tile. @param {string} id @param {number} value @param {object} [more] */
const tile = (id, value, more = {}) => ({
  id,
  value,
  type: 'standard',
  questionSlide: textSlide(`Question ${id}`),
  answerSlide: textSlide(`Answer ${id}`),
  ...more,
});
/** A board of two categories; `first`: what else the tile worth 777 is. @param {object} [first] */
const game = (first = {}) => ({
  id: 'g_hidden',
  version: 2,
  title: 'Hidden values',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: null,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    picker: 'stay',
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
    stream: { clueCaption: true },
    buzzer: false,
  },
  players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round one',
      mode: 'board',
      values: [200, 400, 600],
      dailyDoubleCount: 0,
      partnerCount: 0,
      categories: [
        {
          id: 'c0',
          title: 'Memes',
          clues: [
            tile('bare', +BARE, { hideValue: true, ...first }),
            tile('worded', +WORDED, { hideValue: true, tileFace: { text: 'Mystery' } }),
            tile('plain', 600),
          ],
        },
        { id: 'c1', title: 'Cheese', clues: [tile('b1', 200), tile('b2', 400), tile('b3', 600)] },
      ],
    },
  ],
  media: [],
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
});

const browser = await launchChromium();
/** @type {string[]} */
const errors = [];
/** @param {Page} p @param {string} name */
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/**
 * A game started in a window of its own, Ann picking. @param {string} name @param {object} g
 * @param {import('playwright-core').BrowserContextOptions} [opts]
 */
async function show(name, g, opts = { viewport: { width: 1280, height: 720 } }) {
  const ctx = await browser.newContext(opts);
  const page = watch(await ctx.newPage(), name);
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameJson(g));
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await startNewGame(page);
  await tileIn(page, 'bare').waitFor();
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  return page;
}
/** A tile of the board on the host's stage. @param {Page} page @param {string} id */
const tileIn = (page, id) => boardTilesIn(boardIn(stageBoxIn(page))).and(page.locator(`[data-clue="${id}"]`));
/** Words on one line. @param {import('playwright-core').Locator} l */
const line = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ').trim();
/** The open tile's value on the status line. @param {Page} page */
const valueChip = (page) => statusLineIn(page).locator('[data-value-chip]');
/** The open tile's caption on the stage. @param {Page} page */
const caption = (page) => stageBoxIn(page).locator('.caption');
/** Ann's row in the host panel. @param {Page} page */
const ann = (page) => playerRowsIn(page).first();
/** What ✔ Right / ＋ Give and ✘ Wrong / − Take say, as they're read out. @param {Page} page */
const verdicts = async (page) => [await giveButtonIn(page).getAttribute('aria-label'), await takeButtonIn(page).getAttribute('aria-label')];
/** The Amount box. @param {Page} page */
const amountBox = (page) => awardRowIn(page).locator('input[type=number]');
/** What the Amount box holds, and the grey words in it. @param {Page} page */
const amountNow = async (page) => [await amountBox(page).inputValue(), await amountBox(page).getAttribute('placeholder')];
/** Open a tile: its question is up. @param {Page} page @param {string} id */
async function open(page, id) {
  await tileIn(page, id).click();
  await stageBoxIn(page).locator('[data-slide]').waitFor();
}
/** Ann picked (nobody was). @param {Page} page */
async function pickAnn(page) {
  await page.keyboard.press('1');
  await ann(page).locator('.sel[aria-pressed="true"]').waitFor();
}
/**
 * Where the page says `words`: in its text, a tooltip, a spoken name, a grey placeholder, a picture's words or a field.
 * (Not its ids, styles or drawings: a number there is nobody's value.)
 * @param {Page} page @param {string} words
 */
const said = (page, words) =>
  page.evaluate((w) => {
    /** @type {string[]} */
    const at = [];
    const tell = (/** @type {Element | null} */ e, /** @type {string} */ how, /** @type {string | null} */ text) => {
      if (text?.includes(w))
        at.push(`${how} of <${e?.tagName.toLowerCase()} class="${e?.getAttribute('class') ?? ''}">: ${text.replace(/\s+/g, ' ').trim().slice(0, 120)}`);
    };
    tell(null, 'title', document.title);
    for (const e of document.body.querySelectorAll('*')) {
      if (e.matches('script, style')) continue;
      for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) tell(e, 'text', n.textContent);
      for (const a of ['title', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder', 'alt', 'data-mark']) tell(e, a, e.getAttribute(a));
      if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) tell(e, 'value', e.value);
    }
    return at;
  }, words);
/** The sweep: nothing says the tile's value. @param {Page} page @param {string} when */
const swept = async (page, when) => assertEq(await said(page, BARE), [], `${when}: nothing in the page says ${BARE}`);
/** The right-click menu of something, read, swept and put away. @param {Page} page @param {import('playwright-core').Locator} on @param {string} when */
async function menuOf(page, on, when) {
  await on.click({ button: 'right' });
  const lines = await menuLines(page);
  await swept(page, when);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  return lines;
}

try {
  // =====================================================================================================================
  section('One window: nothing says the value while it is hidden');
  const solo = await show('one window', game());
  const bare = tileIn(solo, 'bare');
  assertEq(
    [await line(bare), await line(tileIn(solo, 'worded')), await line(tileIn(solo, 'plain'))],
    ['?', 'Mystery', '$600'],
    'the board: “?”, what Tile shows says, and a tile that hides nothing',
  );
  assertEq(await bare.getAttribute('aria-label'), 'Memes, value hidden', 'as it’s read out');
  await swept(solo, 'the board');
  await bare.focus();
  await until(async () => (await line(statusLineIn(solo))).includes('Enter opens Memes ? (row 1)'), {
    what: 'the status line naming the tile the keys are on',
  });
  await swept(solo, 'the keys on the tile');
  const tileMenu = await menuOf(solo, bare, 'the tile’s menu');
  assert(tileMenu[0].includes('Memes ? (row 1)'), `its menu names it without the value (${tileMenu[0]})`);

  await open(solo, 'bare');
  assertEq([await line(valueChip(solo)), await line(caption(solo))], ['?', 'Memes · ?'], 'open: the panel and the caption say “?”');
  await swept(solo, 'the tile open');
  await pickAnn(solo);
  assertEq(await verdicts(solo), ['✔ Right Ann +?', '✘ Wrong Ann −?'], 'Ann picked: what she gets and loses is “?”');
  assertEq(await amountNow(solo), ['', '?'], 'and the Amount box is empty, with “?”');
  await swept(solo, 'a player picked');
  const annMenu = await menuOf(solo, ann(solo).locator('.sel'), 'a player’s menu');
  assert(annMenu.some((l) => l.includes('+?')) && annMenu.some((l) => l.includes('−?')), `her menu’s ✔ and ✘ too (${annMenu.join(' | ')})`);
  // A digit typed by mistake and deleted: the tile's value again, not nothing.
  await amountBox(solo).fill('5');
  assertEq(await verdicts(solo), ['＋ Give Ann +$5', '− Take Ann −$5'], 'an amount the host types is said as typed');
  await amountBox(solo).fill('');
  assertEq(
    [await amountNow(solo), await verdicts(solo)],
    [
      ['', '?'],
      ['✔ Right Ann +?', '✘ Wrong Ann −?'],
    ],
    'deleted: as it was',
  );
  assert(await giveButtonIn(solo).isEnabled(), 'and ✔ Right can still be pressed');
  await amountBox(solo).press('Escape');

  await solo.keyboard.press('r');
  await stageBoxIn(solo).locator('[data-slide="answer"]').waitFor();
  assert(await until(() => flowIs(solo, '▦ Done ▶ board')), 'the answer up: ▦ Done ▶ board next');
  await solo.keyboard.press('n');
  await goOnCheck(solo, { ready: true }).waitFor();
  assert((await line(quick(solo, '✔ Right'))).startsWith('✔ Right Ann +? ▶ board'), `the Done check’s lines say “?” (${await line(quick(solo, '✔ Right'))})`);
  assertEq(await quick(solo, '✔ Right').getAttribute('aria-label'), 'Ann is right, the tile’s value, then back to the board', 'read out as the tile’s value');
  await swept(solo, 'the Done check');
  await notYet(solo).click();
  await goOnCheck(solo).waitFor({ state: 'detached' });
  await sleep(600);
  await solo.keyboard.press('n');
  await goOnCheck(solo, { ready: true }).waitFor();
  await anyway(solo).click();
  await statusLineIn(solo).getByRole('button', { name: '↶ Reopen Memes ? (row 1)' }).waitFor();
  await swept(solo, 'back on the board, the tile used up');
  await statusLineIn(solo)
    .getByRole('button', { name: /Put back on the board/ })
    .click();
  assertEq((await menuLines(solo)).slice(1), ['Memes ? (row 1)'], '↩ Put back on the board… names it the same way');
  await swept(solo, 'that menu');
  await solo.keyboard.press('Escape');
  await openMenu(solo).waitFor({ state: 'detached' });

  await solo.keyboard.press('l');
  await logRowsIn(logIn(solo)).first().waitFor();
  assert((await line(logIn(solo))).includes('Memes ? (row 1)'), 'the 📜 Log names the tile without its value');
  await swept(solo, 'the 📜 Log');
  await solo.keyboard.press('l');
  await logIn(solo).waitFor({ state: 'detached' });
  await solo.keyboard.press('Control+z');
  await toastsIn(solo, { hasText: /^Undid .*Memes \? \(row 1\)/ }).waitFor();
  await swept(solo, 'after Ctrl+Z');
  await solo.context().close();

  // =====================================================================================================================
  section('The same tile as every other kind');
  const pair = await show(
    'partner',
    game({
      type: 'partner',
      partner: {
        game: 'describe',
        giver: 'partner',
        got: { giver: 100, guesser: 50 },
        missed: { giver: 0, guesser: -50 },
        partnerSafe: true,
        points: 'game',
        steal: true,
      },
    }),
  );
  await tileIn(pair, 'bare').click();
  await stageBoxIn(pair).locator('[data-partner-up]').waitFor();
  await swept(pair, 'a 🤝 partner tile, PARTNER UP!');
  await pair.keyboard.press('2');
  await pair.keyboard.press('Enter');
  await stageBoxIn(pair).locator('[data-partner-badge]').waitFor();
  const judge = hostPanelIn(pair).locator('[data-partner-judge]');
  await judge.locator('[data-judge-got]').waitFor();
  assertEq(
    [await line(judge.locator('[data-judge-got]')), await line(judge.locator('[data-judge-missed]'))],
    ['Bob +? · Ann +?', 'Ann −?'],
    'its shares are “?” too, a share of nothing left out as ever',
  );
  await swept(pair, 'its question up');
  await pair.context().close();

  const typed = await show('everyone answers', game({ everyone: true }));
  await open(typed, 'bare');
  await pickAnn(typed);
  assertEq(await verdicts(typed), ['✔ Right Ann +?', '✘ Wrong Ann −?'], 'a ✍ tile: “?”');
  await swept(typed, 'a ✍ tile, a player picked');
  await typed.context().close();

  const slides = await show('just slides', game({ noAnswer: true }));
  await open(slides, 'bare');
  await pickAnn(slides);
  await swept(slides, 'a 📽️ Just slides tile, a player picked');
  await slides.keyboard.press('n');
  await goOnCheck(slides, { ready: true }).waitFor();
  assert((await line(quick(slides, '✔ Right'))).startsWith('✔ Right Ann +? ▶ board'), 'a 📽️ Just slides tile’s ▦ Done asks with “?”');
  await swept(slides, 'its Done check');
  await slides.context().close();

  const double = await show('daily double', game({ type: 'dailyDouble' }));
  await tileIn(double, 'bare').click();
  const dd = hostPanelIn(double).locator('[data-dd]');
  await dd.waitFor();
  await swept(double, 'a ⭐ Daily Double, its wager to come');
  await dd.locator('[data-dd-names] button.chip', { hasText: 'Ann' }).click();
  await dd.locator('input[type=number]').fill('500');
  await double.keyboard.press('Enter');
  await stageBoxIn(double).locator('[data-slide]').waitFor();
  await until(async () => (await verdicts(double))[0] === '✔ Right Ann +$500', { what: '✔ Right at the wager' });
  assertEq(
    [await line(valueChip(double)), (await amountNow(double))[0]],
    ['?', '500'],
    'its question up: the value is “?”, the wager is said: viewers heard it',
  );
  assert((await line(statusLineIn(double))).includes('DD $500'), 'and so is the tag beside the value');
  await swept(double, 'a ⭐ Daily Double at its question');
  await double.context().close();

  // =====================================================================================================================
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll hidden value checks passed.');
} catch (e) {
  await failureShots('hiddenvalues', browser);
  throw e;
} finally {
  await browser.close();
}
