// @ts-check
// 🙈 Hidden values in a show, end to end (docs/JUST-SLIDES-SPEC.md, area H), on a game file whose tiles are ticked
// "Hidden in play": one worth 777, with nothing typed in Tile shows, and one worth 888 that says "Mystery".
// 1. One window, where viewers see the host panel too: nothing in the page (its words, tooltips, spoken names, fields)
//    says 777 while that tile is hidden: on the board, with the keys on it, in its menu, open, with a player picked, in
//    the Amount row (a digit typed and deleted leaves it as it was), a player's menu, the Done check, the 📜 Log, after it
//    is used up and after Ctrl+Z. The same as a 🤝 partner tile, a ✍ tile, a ⭐ Daily Double (where the wager is said)
//    and a 📽️ Just slides tile.
// 2. 👁 Show value: its button on the status line, V, the tile's menu and Ctrl+Z; V says why where there's nothing to show.
// 3. Points show the value, and Ctrl+Z of them hides it again, everywhere. A tile with a picture and no words keeps its
//    picture. A question pop-up over the tile is judged at its own worth, and its Amount goes with it.
// 4. With the audience window open the host's own window says the value, with 🙈; the audience window says "?".
// 5. The stage keeps its size through it. 6. What Tile shows says, long, right to left or an emoji, in a hidden value's
//    place. 8. A reload mid-show keeps what was shown.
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
  finalControlsIn,
  flowIs,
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
  packGame,
  png,
  playerRowsIn,
  quick,
  section,
  sleep,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  stored,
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
/** Long words, right to left, with an emoji: what one tile shows. */
const LONG = 'لغز كبير جدا عن قطة تحب الجبن 🧀';
/** Words that don't fit a phone's status line whole, and a category's name that leaves them no room on one on its side. */
const WIDE = 'Mystery words here long';
const WIDE_CATEGORY = 'Famous Movie Quotes 2000s';
/** The question that spending Ann's 🔮 Orb asks, worth $200, her 💎 Gem's, worth nothing, and the picture on a tile. */
const ORB_Q = 'What is in the orb?';
const GEM_Q = 'What is the gem?';
const PICTURE = { m_face: png(200, 40, 40) };
/** A board of three categories; `first`: what else the tile worth 777 is. @param {object} [first] */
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
        {
          id: 'c1',
          title: 'Cheese',
          clues: [
            tile('long', 200, { hideValue: true, tileFace: { text: LONG } }),
            tile('pic', 400, { hideValue: true, tileFace: { image: 'm_face' } }),
            tile('wide', 600, { hideValue: true, tileFace: { text: WIDE } }),
          ],
        },
        {
          id: 'c2',
          title: WIDE_CATEGORY,
          clues: [tile('wider', 600, { hideValue: true, tileFace: { text: WIDE } })],
        },
      ],
    },
  ],
  media: [{ id: 'm_face', name: 'face.png', mime: 'image/png', size: PICTURE.m_face.length, kind: 'image' }],
  audio: {},
  statFields: [
    {
      id: 'orb',
      name: 'Orb',
      type: 'number',
      start: 1,
      symbol: '🔮',
      audience: 'sheet',
      onUse: [{ id: 'a_orb', do: 'question', question: textSlide(ORB_Q), answer: textSlide('A map'), value: 200 }],
    },
    {
      id: 'gem',
      name: 'Gem',
      type: 'number',
      start: 1,
      symbol: '💎',
      audience: 'sheet',
      onUse: [{ id: 'a_gem', do: 'question', question: textSlide(GEM_Q), answer: textSlide('A ruby') }],
    },
  ],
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
  await openGameFile(page, { name: 'Hidden values.brainrot', mimeType: 'application/zip', buffer: await packGame(g, PICTURE) });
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
/** 👁 Show value, or 🙈 Hide value, beside it. @param {Page} page */
const showButton = (page) => statusLineIn(page).locator('[data-show-value]');
/** The panel's chip and the caption say this of the open tile. @param {Page} page @param {string} value */
const valueIs = async (page, value) => {
  await until(async () => (await line(valueChip(page))) === value && (await line(caption(page))) === `Memes · ${value}`, {
    what: `the panel and the caption saying ${value}`,
  });
};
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
/** Ann picked, whether she was or not. @param {Page} page */
async function pickAnnOnly(page) {
  if (!(await ann(page).locator('.sel[aria-pressed="true"]').count())) await pickAnn(page);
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
      for (const a of ['title', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder', 'alt', 'data-mark', 'data-worth'])
        tell(e, a, e.getAttribute(a));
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
  section('👁 Show value: the button, V, the tile’s menu and Ctrl+Z; the stage keeps its size');
  const shown = await show('showing', game());
  /** The stage's size on screen. */
  const stageSize = async () => {
    const b = await stageBoxIn(shown).boundingBox();
    return b && [b.width, b.height].map(Math.round);
  };
  await open(shown, 'bare');
  await valueIs(shown, '?');
  assertEq(await line(showButton(shown)), '👁 Show value', 'beside the “?”: 👁 Show value');
  assertEq(
    await showButton(shown).getAttribute('title'),
    'Shows this tile’s value to everyone, on the board and here (V). Giving points shows it too.',
    'and what it does',
  );
  const wide = await stageSize();
  await showButton(shown).click();
  await valueIs(shown, '$777');
  assertEq(
    [await line(showButton(shown)), await stageSize()],
    ['🙈 Hide value', wide],
    'pressed: the value is up, 🙈 Hide value is in its place, the stage as big as it was',
  );
  await pickAnn(shown);
  assertEq(await verdicts(shown), ['✔ Right Ann +$777', '✘ Wrong Ann −$777'], 'and ✔ Right says it');
  assertEq((await amountNow(shown))[0], BARE, 'as the Amount box does');
  // The box emptied while the value shows, then the value hidden again: the tile's value, not nothing.
  await amountBox(shown).fill('');
  assert(await giveButtonIn(shown).isDisabled(), 'the box emptied while the value shows: nothing to give');
  await amountBox(shown).press('Escape');
  await shown.keyboard.press('v');
  await valueIs(shown, '?');
  await until(async () => (await verdicts(shown))[0] === '✔ Right Ann +?', { what: '✔ Right at the hidden value' });
  assertEq(
    [await amountNow(shown), await giveButtonIn(shown).isEnabled()],
    [['', '?'], true],
    'hidden again: the Amount box is the tile’s, “?”, and ✔ Right can be pressed',
  );
  await shown.keyboard.press('v');
  await valueIs(shown, '$777');
  assert(true, 'V hides it again, and V shows it');
  await shown.keyboard.press('Control+z');
  await valueIs(shown, '?');
  await until(async () => !(await said(shown, BARE)).length, { what: 'nothing left saying the value' });
  await swept(shown, 'Ctrl+Z of 👁 Show value');
  // (A narrow window: the button is its picture alone, so the line it's on stays one line.)
  await shown.setViewportSize({ width: 360, height: 740 });
  await showButton(shown).waitFor();
  await sleep(400);
  const narrow = await stageSize();
  await showButton(shown).click();
  await valueIs(shown, '$777');
  assertEq(await stageSize(), narrow, 'at 360 px wide the stage keeps its size too');
  await showButton(shown).click();
  await valueIs(shown, '?');
  assertEq(await stageSize(), narrow, 'and as it is hidden again');
  await shown.setViewportSize({ width: 1280, height: 720 });
  await until(async () => String(await stageSize()) === String(wide), { what: 'the stage at its size again' });

  await shown.keyboard.press('Escape');
  const face = tileIn(shown, 'bare');
  await face.waitFor();
  assertEq(await line(face), '?', 'put back: “?” on the board');
  await face.click({ button: 'right' });
  assert((await menuLines(shown)).includes('👁 Show value · V'), 'the tile’s menu has 👁 Show value');
  await openMenu(shown).getByRole('menuitem', { name: '👁 Show value' }).click();
  await until(async () => (await line(face)) === '$777', { what: 'the value on the tile' });
  assertEq(await face.getAttribute('aria-label'), 'Memes for $777', 'which says it to everyone, read out too');
  await face.focus();
  await shown.keyboard.press('v');
  await until(async () => (await line(face)) === '?', { what: 'V on the tile the keys are on hiding it' });
  await tileIn(shown, 'plain').focus();
  await shown.keyboard.press('v');
  await toastsIn(shown, { hasText: 'This tile’s value isn’t hidden' }).waitFor();
  assert(true, 'V on a tile that hides nothing says so');
  await tileIn(shown, 'worded').focus();
  await shown.keyboard.press('v');
  await until(async () => (await line(tileIn(shown, 'worded'))) === '$888', { what: 'the value in the words’ place' });
  assert(true, 'on a tile with words of its own the value takes their place');
  await shown.keyboard.press('v');
  await until(async () => (await line(tileIn(shown, 'worded'))) === 'Mystery', { what: 'the words again' });

  // =====================================================================================================================
  section('What Tile shows says in the value’s place: words, long ones right to left, a picture');
  await open(shown, 'worded');
  assertEq([await line(valueChip(shown)), await line(caption(shown))], ['Mystery', 'Memes · Mystery'], 'open: its words, in the panel and the caption');
  await shown.keyboard.press('r');
  await shown.keyboard.press('Escape');
  await statusLineIn(shown).getByRole('button', { name: '↶ Reopen Memes Mystery' }).waitFor();
  assertEq(await said(shown, WORDED), [], 'used up: ↶ Reopen names it by them, and nothing says its value');
  const long = tileIn(shown, 'long');
  const fits = await long.evaluate((e) => {
    const words = /** @type {HTMLElement} */ (e.querySelector('.face > span'));
    const [box, of] = [e.getBoundingClientRect(), words.getBoundingClientRect()];
    return [words.textContent, of.left >= box.left - 1 && of.right <= box.right + 1 && of.top >= box.top - 1 && of.bottom <= box.bottom + 1];
  });
  assertEq(fits, [LONG, true], 'long words, right to left and with an emoji, stay inside their tile');
  const pic = tileIn(shown, 'pic');
  await pic.locator('img').waitFor();
  assertEq([await line(pic), await pic.getAttribute('aria-label')], ['', 'Cheese, value hidden'], 'a picture with no words: the picture, and nothing over it');
  await pic.focus();
  await shown.keyboard.press('v');
  await until(async () => (await pic.getAttribute('aria-label')) === 'Cheese for $400', { what: 'the picture’s value shown' });
  assertEq(await line(pic), '', 'its value shown: still nothing over it');
  await shown.keyboard.press('v');
  await until(async () => (await pic.getAttribute('aria-label')) === 'Cheese, value hidden');
  await open(shown, 'pic');
  assertEq(await line(caption(shown)), 'Cheese · ?', 'open, its caption says “?”');
  await shown.keyboard.press('v');
  await until(async () => (await line(caption(shown))) === 'Cheese · $400', { what: 'its caption with the value' });
  // The words are cut short before the status line wraps, on a phone upright or on its side and in a window just wider
  // than one: what's under the line stays where it is.
  await shown.keyboard.press('Escape');
  await open(shown, 'wide');
  assertEq(await valueChip(shown).getAttribute('title'), `“${WIDE}” · Hidden value: 👁 Show value shows it to everyone`, 'long words: whole in the tooltip');
  const lineHeight = async () => Math.round((await statusLineIn(shown).boundingBox())?.height ?? 0);
  /** The status line is as tall with the open tile's long words as with its value. @param {number} width @param {number} height */
  const lineHolds = async (width, height) => {
    await shown.setViewportSize({ width, height });
    await sleep(400);
    const heights = [await lineHeight()];
    await showButton(shown).click();
    await until(async () => (await line(valueChip(shown))) === '$600', { what: 'the value in the long words’ place' });
    heights.push(await lineHeight());
    await showButton(shown).click();
    await until(async () => (await line(valueChip(shown))) !== '$600', { what: 'the long words again' });
    heights.push(await lineHeight());
    assertEq(heights, [heights[1], heights[1], heights[1]], `at ${width}×${height} the status line is as tall with the long words as with the value`);
  };
  await lineHolds(360, 740);
  await shown.setViewportSize({ width: 1280, height: 720 });
  await shown.keyboard.press('Escape');
  await open(shown, 'wider');
  await lineHolds(640, 360);
  await lineHolds(640, 900);
  await lineHolds(1280, 720);
  assert(await valueChip(shown).evaluate((e) => e.scrollWidth <= e.clientWidth), 'and where there’s room nothing more is cut off them');
  await shown.context().close();

  // =====================================================================================================================
  section('Points show the value; Ctrl+Z of them hides it again, everywhere');
  const points = await show('points', game());
  await open(points, 'bare');
  await pickAnn(points);
  await giveButtonIn(points).click();
  await valueIs(points, '$777');
  assertEq(await showButton(points).count(), 0, '✔ Right: the value is up, with no button while the points count');
  await ann(points).locator('.mark', { hasText: '+$777' }).waitFor();
  await points.keyboard.press('v');
  await toastsIn(points, { hasText: 'Its value shows while its points count' }).waitFor();
  await points.keyboard.press('Control+z');
  await valueIs(points, '?');
  await toastsIn(points, { hasText: /^Undid \+\? \(Ann\) · .*Memes \? \(row 1\)/ }).waitFor();
  // (Its pop over the plates goes on a moment.)
  await until(async () => !(await said(points, BARE)).length, { what: 'nothing left saying the value' });
  await swept(points, 'Ctrl+Z of the points: the board, the panel, ↶ and ↷');
  await points.keyboard.press('Control+Shift+Z');
  await valueIs(points, '$777');
  assert(true, '↷ Redo shows it again');
  // Closed with the value up, then the points taken back from the board: the steps logged meanwhile don't say it.
  await points.keyboard.press('Escape');
  await statusLineIn(points).getByRole('button', { name: '↶ Reopen Memes $777' }).waitFor();
  await points.keyboard.press('Control+z');
  await valueIs(points, '$777');
  await points.keyboard.press('Control+z');
  await valueIs(points, '?');
  await until(async () => !(await said(points, BARE)).length, { what: 'nothing left saying the value' });
  await swept(points, 'both taken back');
  await points.keyboard.press('v');
  await valueIs(points, '$777');
  await points.keyboard.press('v');
  await valueIs(points, '?');
  await until(async () => !(await said(points, BARE)).length, { what: 'nothing left saying the value' });
  await swept(points, '👁 Show value, then 🙈 Hide value: “Undo: Hide value…” too');

  // =====================================================================================================================
  section('A question pop-up over the tile is judged at its own worth');
  await pickAnnOnly(points);
  await ann(points).locator('.sel').click({ button: 'right' });
  await openMenu(points).getByRole('menuitem', { name: '🔮 Orb', exact: true }).click();
  await openMenu(points).getByRole('menuitem', { name: '▶ Spend 1' }).click();
  await stageBoxIn(points).locator('[data-asked]').getByText(ORB_Q).waitFor();
  await until(async () => (await verdicts(points))[0] === '✔ Right Ann +$200', { what: '✔ Right at the pop-up’s worth' });
  assertEq([(await amountNow(points))[0], await line(valueChip(points))], ['200', '?'], 'the Amount box has its $200, the tile’s value is still “?”');
  await swept(points, 'a pop-up over the tile');
  await points.keyboard.press('r');
  await giveButtonIn(points).click();
  await ann(points).locator('.score', { hasText: '$200' }).waitFor();
  await sleep(600);
  await points.keyboard.press('n');
  await stageBoxIn(points).locator('[data-asked]').waitFor({ state: 'detached' });
  await until(async () => String(await amountNow(points)) === ',?', { what: 'the Amount box empty again, with “?”' });
  await pickAnnOnly(points);
  assertEq(await verdicts(points), ['✔ Right Ann +?', '✘ Wrong Ann −?'], 'judged and put away: the tile’s own “?” again');
  await swept(points, 'the pop-up put away');
  // One worth nothing, a digit typed under it and deleted: the Amount is the tile's all the same once it's gone.
  await ann(points).locator('.sel').click({ button: 'right' });
  await openMenu(points).getByRole('menuitem', { name: '💎 Gem', exact: true }).click();
  await openMenu(points).getByRole('menuitem', { name: '▶ Spend 1' }).click();
  await stageBoxIn(points).locator('[data-asked]').getByText(GEM_Q).waitFor();
  await amountBox(points).fill('5');
  await amountBox(points).fill('');
  await amountBox(points).press('Escape');
  await points.keyboard.press('Escape');
  await stageBoxIn(points).locator('[data-asked]').waitFor({ state: 'detached' });
  await pickAnnOnly(points);
  await until(async () => (await verdicts(points))[0] === '✔ Right Ann +?', { what: '✔ Right at the tile’s hidden value' });
  assert(await giveButtonIn(points).isEnabled(), 'a pop-up worth nothing, a digit typed under it and deleted: ✔ Right gives the tile’s value after it');
  await giveButtonIn(points).click();
  await ann(points).locator('.mark', { hasText: '+$777' }).waitFor();

  // =====================================================================================================================
  section('A Daily Double’s value isn’t shown while it’s open; a reload keeps what was shown');
  const wager = await show('wager', game({ type: 'dailyDouble' }));
  await tileIn(wager, 'bare').click();
  await hostPanelIn(wager).locator('[data-dd]').waitFor();
  assertEq(await showButton(wager).count(), 0, 'a ⭐ Daily Double open: no 👁 Show value');
  // (The keys are in the Wager box as it opens: V is for the show once they're out of it.)
  await wager.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
  await wager.keyboard.press('v');
  await toastsIn(wager, { hasText: 'This tile is played for a wager: its value shows once it’s judged' }).waitFor();
  await wager.keyboard.press('Escape');
  await tileIn(wager, 'worded').waitFor();
  await tileIn(wager, 'worded').focus();
  await wager.keyboard.press('v');
  await until(async () => (await line(tileIn(wager, 'worded'))) === '$888', { what: 'one value shown' });
  await until(async () => Object.keys((await stored(wager))?.session?.reveals ?? {}).length === 1, { what: 'the show saved' });
  await wager.reload();
  await wager.getByRole('button', { name: 'Resume game' }).click();
  await wager.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await tileIn(wager, 'worded').waitFor();
  assertEq(
    [await line(tileIn(wager, 'worded')), await line(tileIn(wager, 'bare'))],
    ['$888', '?'],
    'a reload: the one shown is still shown, the other still hidden',
  );
  await wager.context().close();
  await points.context().close();

  // =====================================================================================================================
  section('V on a 💰 Everyone wagers tile that is up says why its value stays hidden');
  const all = await show('everyone wagers', game({ wager: true }));
  await tileIn(all, 'bare').click();
  await finalControlsIn(all).locator('.wagers').waitFor();
  await swept(all, 'a 💰 Everyone wagers tile, its wagers to come');
  await all.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
  await all.keyboard.press('v');
  await toastsIn(all, { hasText: 'This tile is played for a wager: its value shows once it’s judged' }).waitFor();
  await swept(all, 'V there: still nothing');
  await all.context().close();

  // =====================================================================================================================
  section('With the audience window open: the value and 🙈 in the host’s window, “?” in the audience’s');
  const host = await show('host', game());
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  watch(aud, 'audience');
  const audTile = aud.locator('.tile[data-clue="bare"]');
  await audTile.waitFor();
  const marked = tileIn(host, 'bare');
  await until(async () => (await marked.getAttribute('data-worth')) === `🙈 $${BARE}`, { what: 'the mark on the host’s own board' });
  assertEq(
    [await line(marked), await marked.getAttribute('aria-label')],
    ['?', `Memes, value hidden, worth $${BARE}, hidden from viewers`],
    'the host’s tile: “?” as viewers see it, its value and 🙈 in the corner, and said',
  );
  assertEq(
    [await line(audTile), await audTile.getAttribute('data-worth'), await audTile.getAttribute('aria-label')],
    ['?', null, 'Memes, value hidden'],
    'the audience’s: “?” alone',
  );
  assertEq(await tileIn(host, 'plain').getAttribute('data-worth'), null, 'a tile that hides nothing has no mark');
  await open(host, 'bare');
  await pickAnn(host);
  const audCaption = aud.locator('.caption');
  await until(async () => (await audCaption.count()) === 1 && (await line(audCaption)) === 'Memes · ?', { what: 'the audience’s caption' });
  assertEq(
    [await line(valueChip(host)), await valueChip(host).getAttribute('title'), (await verdicts(host))[0]],
    [`$${BARE} 🙈`, 'Viewers see “?” until you show it', `✔ Right Ann +$${BARE}`],
    'the panel says the value, that viewers don’t see it, and what ✔ Right gives',
  );
  assertEq(await line(host.locator('.stage-area .meta .val')), `$${BARE} 🙈`, 'and so does the column beside the stage');
  assertEq(await said(aud, BARE), [], 'nothing in the audience window says it');
  await showButton(host).click();
  await until(async () => (await line(audCaption)) === `Memes · $${BARE}`, { what: 'the value in the audience’s caption' });
  assertEq([await line(valueChip(host)), await line(showButton(host))], [`$${BARE}`, '🙈 Hide value'], '👁 Show value: viewers have it, and the 🙈 goes');
  await host.keyboard.press('Escape');
  await until(async () => (await line(audTile)) === `$${BARE}`, { what: 'the value on the audience’s board' });
  assertEq(await tileIn(host, 'bare').getAttribute('data-worth'), null, 'on the host’s board the mark is gone with it');
  await host.context().close();

  // =====================================================================================================================
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll hidden value checks passed.');
} catch (e) {
  await failureShots('hiddenvalues', browser);
  throw e;
} finally {
  await browser.close();
}
