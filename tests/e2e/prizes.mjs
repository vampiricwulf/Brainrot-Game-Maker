// @ts-check
// 💠 Prizes in a show, end to end (docs/JUST-SLIDES-SPEC.md, area G): a tile's slide whose pictures and words hand out
// tokens, on a game file that has them. One window: nothing in the page names a prize before its card is turned; then the
// Give group beside 🙈 Hidden here has its button, which gives it to who picked the tile, or to who is picked; its ✓ and
// Ctrl+Z take it back; a double-click gives once; a 🔒 token is "a token" everywhere; one of a kind someone else holds is
// asked about in the strip (Shift+click moves it without asking), and its ✓ gives it back to them. Not before viewers see it: a 🎡 tile's while its wheel is up,
// one that comes in late (again each time its slide comes back), any under the Be right back card. After a ✔ the group goes on naming who was right; Done doesn't ask about a player handed a
// prize; Esc after a give uses the tile up, ↩ Put back leaves it on the board with the prize still taken, and the played
// tile's menu says who got what. The stage keeps its size with the group there. With the audience window, viewers see
// nothing new on a given picture. The 🖨 answer key says what every card gives, in a window of its own. The editor: a
// picture made a 💠 Prize with a new token, its name typed into an empty box; its badge;
// 💠 Tokens ▾ above the slide, for a token the game has and for a new one; a token deleted and brought back; and that game
// played: the new token, given, is a chip on the plate.
import { pathToFileURL } from 'node:url';
import {
  answerAsk,
  appFile,
  assert,
  assertEq,
  boardIn,
  boardTilesIn,
  checkItem,
  confirmStrip,
  editorReady,
  failureShots,
  flowIs,
  gameJson,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  mainButton,
  menuLines,
  openMenu,
  openGameFile,
  playerRowsIn,
  png,
  roundTabsIn,
  section,
  sleep,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  stored,
  textSlide,
  toastsIn,
  untilWith,
} from './helpers.mjs';

const file = appFile();
const until = untilWith({ timeout: 10_000, every: 50 });
/** @typedef {import('playwright-core').Page} Page */

// ---------- The game ----------

/** A one-of-a-kind token, shown on the plates. @param {string} id @param {string} name @param {object} [more] */
const token = (id, name, more = {}) => ({
  id,
  name,
  type: 'number',
  min: 0,
  start: 0,
  color: '#e6194b',
  audience: 'sheet',
  onPlates: true,
  unique: true,
  ...more,
});
/**
 * Words on a slide that may give a token. @param {string} id @param {string} words @param {number} y
 * @param {object} [more] its card, what it gives, its entrance…
 */
const words = (id, words, y, more = {}) => ({ ...textSlide(words).elements[0], id, y, h: 150, ...more });
/** A slide with these on it. @param {object[]} elements */
const slide = (...elements) => ({ background: {}, elements });
const CARD = { cover: { look: 'card' } };
/** A 📽️ Just slides tile. @param {string} id @param {object} questionSlide @param {object} [more] */
const tile = (id, questionSlide, more = {}) => ({
  id,
  value: 0,
  type: 'standard',
  noAnswer: true,
  questionSlide,
  answerSlide: textSlide(''),
  ...more,
});

/** What the cards hide: the tokens' names, found nowhere in the page before their cards are turned. */
const MARIO = 'Mariozq';
const PEACH = 'Peachzq';
const SECRET = 'Doomzq';
/** A token made in the editor, and the file of the picture it's made from, whose name its box must not start with. */
const WARIO = 'Wario';
/** One made from 💠 Tokens ▾ above the slide, with no picture. */
const DAISY = 'Daisy';
const FILE = 'wario-final-v2';

const game = () => ({
  id: 'g_prizes',
  version: 2,
  title: 'Prizes',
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
  statFields: [
    token('mario', MARIO),
    token('peach', PEACH),
    token('doom', SECRET, { audience: 'hidden', onPlates: false }),
    token('tix', 'Tickets', { symbol: '🎟', unique: false, max: 3 }),
    token('yoshi', 'Yoshi'),
    token('toad', 'Toad'),
    token('luigi', 'Luigi'),
  ],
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
            // Two one-of-a-kind tokens and a 🔒 one, each under a card.
            tile(
              'walls',
              slide(
                words('e_mario', 'Plumber', 60, { ...CARD, gives: { token: 'mario' } }),
                words('e_peach', 'Princess', 300, { ...CARD, gives: { token: 'peach' } }),
                words('e_doom', 'Skull', 540, { ...CARD, gives: { token: 'doom' } }),
              ),
            ),
            // In plain sight, on a 🎡 tile with a question.
            tile('wheel', slide(words('e_yoshi', 'Egg', 300, { gives: { token: 'yoshi' } })), { type: 'wheel', wheelId: 'w1' }),
            // It comes in after 4 seconds; then a slide with nothing to give.
            tile('late', slide(words('e_late', 'Mushroom', 300, { gives: { token: 'toad' }, entrance: { type: 'fade', delay: 4, duration: 0.5 } })), {
              extraSlides: [{ id: 'late2', ...textSlide('A slide with no prize') }],
            }),
          ],
        },
        {
          id: 'c1',
          title: 'Cheese',
          clues: [
            // Tickets in plain sight on tiles worth points; the same one of a kind as on the first tile.
            tile('points', slide(words('e_tix', 'Three tickets', 300, { gives: { token: 'tix', qty: 3 } })), { value: 200 }),
            tile('again', slide(words('e_again', 'Plumber again', 300, { gives: { token: 'mario' } })), { value: 400 }),
            tile('plain', textSlide('Nothing to give here')),
          ],
        },
        {
          id: 'c2',
          title: 'Dogs',
          clues: [
            tile('luigi', slide(words('e_luigi', 'Green plumber', 300, { gives: { token: 'luigi' } }))),
            // An ordinary question that holds a prize.
            tile('asked', slide(words('e_q', 'Which dog?', 60), words('e_bone', 'A bone', 300, { gives: { token: 'tix' } })), {
              value: 200,
              noAnswer: undefined,
              answerSlide: textSlide('Doge'),
            }),
            tile('worth', slide(words('e_worth', 'A ticket', 300, { gives: { token: 'tix' } })), { value: 400 }),
          ],
        },
      ],
    },
  ],
  media: [],
  audio: {},
  wheels: [
    {
      id: 'w1',
      name: 'Dares',
      spinDurationMs: 500,
      removeAfterLanding: false,
      segments: ['Sing', 'Dance'].map((label, i) => ({ id: `s${i}`, label, color: ['#cc0000', '#0000cc'][i], weight: 1 })),
    },
  ],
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
 * The game started in a window of its own, Ann picking. @param {string} name
 * @param {import('playwright-core').BrowserContextOptions} [opts]
 */
async function show(name, opts = { viewport: { width: 1280, height: 720 } }) {
  const ctx = await browser.newContext(opts);
  const page = watch(await ctx.newPage(), name);
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameJson(game()));
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await startNewGame(page);
  await tileIn(page, 'walls').waitFor();
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  return page;
}
/** The game in the editor, in a window of its own, on its board's page. @param {string} name */
async function editor(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = watch(await ctx.newPage(), name);
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameJson(game()));
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.locator('.grid [data-tile="1,2"]').waitFor();
  return page;
}
/** A tile of the board on the host's stage. @param {Page} page @param {string} id */
const tileIn = (page, id) => boardTilesIn(boardIn(stageBoxIn(page))).and(page.locator(`[data-clue="${id}"]`));
/** The tile is on the board, played. @param {Page} page @param {string} id */
const played = async (page, id) => (await tileIn(page, id).count()) === 1 && (await tileIn(page, id).evaluate((e) => e.classList.contains('used')));
/** Open a tile: its slide is on stage. @param {Page} page @param {string} id */
async function open(page, id) {
  await tileIn(page, id).click();
  await stageBoxIn(page).locator('[data-slide]').waitFor();
}
/** The Give group. @param {Page} page */
const group = (page) => hostPanelIn(page).locator('[data-give-row]');
/** A prize's button, by its item. @param {Page} page @param {string} item */
const give = (page, item) => group(page).locator(`[data-give="${item}"]`);
/** A given prize's ✓. @param {Page} page @param {string} item */
const given = (page, item) => group(page).locator(`[data-given="${item}"]`);
/** Words on one line. @param {import('playwright-core').Locator} l */
const line = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ').trim();
/** Who the group gives to: "Give Ann:". @param {Page} page */
const names = (page) => line(group(page).locator('.nm'));
/** Turn an item's card, from 🙈 Hidden here. @param {Page} page @param {string} item */
const turn = (page, item) => hostPanelIn(page).locator(`[data-cover-row] [data-cover="${item}"]`).click();
/** A token's chip on a player's plate (0: Ann). @param {Page} page @param {number} i @param {string} id */
const chip = (page, i, id) => stageBoxIn(page).locator(`[data-player-id="p${i + 1}"] [data-plate-chip="token"][data-token="${id}"]`);
/** Pick this one player by number, letting go of whoever was picked. @param {Page} page @param {number} n */
async function pickOnly(page, n) {
  const on = playerRowsIn(page).locator('.sel[aria-pressed="true"]');
  // (0 picks everyone, or with everyone picked nobody.)
  for (let was = await on.count(); was; was = await on.count()) {
    await page.keyboard.press('0');
    await until(async () => (await on.count()) !== was, { what: '0 heard' });
  }
  await page.keyboard.press(String(n));
  await until(async () => (await on.count()) === 1 && (await names(page)) === `Give ${['Ann', 'Bob', 'Cat'][n - 1]}:`, { what: `player ${n} picked` });
}
/**
 * A click soon after another on the same spot is the rest of a slow double-click to the panel (a given prize's ✓ comes
 * where its button was, and so does the next tile's prize): let that pass.
 */
const apart = () => sleep(1100);
/**
 * Which of these the page holds anywhere: its words, its attributes, its fields (not its scripts and styles).
 * @param {Page} page @param {string[]} wanted
 */
const held = (page, wanted) =>
  page.evaluate((all) => {
    const copy = /** @type {HTMLElement} */ (document.documentElement.cloneNode(true));
    copy.querySelectorAll('script, style').forEach((e) => e.remove());
    const typed = [...document.querySelectorAll('input, textarea')].map((e) => /** @type {HTMLInputElement} */ (e).value);
    const html = [copy.outerHTML, document.title, ...typed].join('\n');
    return all.filter((w) => html.includes(w));
  }, wanted);
/** The show as autosave last kept it. @param {Page} page @returns {Promise<any>} */
const session = async (page) => (await stored(page))?.session;
/** How many steps the undo list holds, once `item` has `n` gives noted. @param {Page} page @param {string} item @param {number} n */
async function stepsWith(page, item, n) {
  await until(async () => ((await session(page))?.prizes?.[item] ?? []).length === n, { what: `${n} gives of ${item} saved` });
  return (await session(page)).actionLog.length;
}
/** Back to the board from a tile, by its key. @param {Page} page @param {string} [id] a tile to wait for there */
async function putBack(page, id = 'walls') {
  await page.keyboard.press('Shift+Escape');
  await tileIn(page, id).waitFor();
}

try {
  // =====================================================================================================================
  section('One window: no prize is named before its card is turned; a press gives it, a press takes it back');
  const solo = await show('one window');
  await open(solo, 'walls');
  assertEq(await held(solo, [MARIO, PEACH, SECRET]), [], 'every card covered: the page names none of the tokens, in its words or its attributes');
  assertEq(await group(solo).count(), 0, 'and there is no Give group');
  // 🖨 Answer key, from the status line: a sheet in a window of its own says what each card gives.
  const [sheet] = await Promise.all([solo.context().waitForEvent('page'), statusLineIn(solo).locator('[data-answer-key-link]').click()]);
  await sheet.waitForLoadState();
  const key = await sheet.locator('body').innerText();
  await sheet.close();
  const cards = [`Card 1: gives ${MARIO}`, `Card 2: gives ${PEACH}`, `Card 3: gives ${SECRET}`, 'In plain sight: Egg gives Yoshi'];
  assertEq(
    cards.filter((c) => !key.includes(c)),
    [],
    'the 🖨 answer key has them all, the 🔒 one by its name',
  );
  assertEq(await held(solo, [MARIO, PEACH, SECRET]), [], 'and the page itself still names none');
  await turn(solo, 'e_mario');
  await give(solo, 'e_mario').waitFor();
  assertEq([await names(solo), await line(give(solo, 'e_mario'))], ['Give Ann:', MARIO], 'its card turned, with nobody picked: Ann, who picked the tile');
  assertEq(await group(solo).locator('button').count(), 1, 'only the one viewers can see');
  assertEq(await held(solo, [PEACH, SECRET]), [], 'the others are still named nowhere');
  assertEq(await give(solo, 'e_mario').getAttribute('aria-label'), `Give ${MARIO} to Ann`, 'what it does, for a screen reader');

  await give(solo, 'e_mario').click();
  await given(solo, 'e_mario').waitFor();
  assertEq(await line(given(solo, 'e_mario')), `✓ ${MARIO} to Ann`, 'given: its ✓ says to whom');
  assertEq(await give(solo, 'e_mario').count(), 0, 'in place of its button');
  await turn(solo, 'e_peach');
  await give(solo, 'e_peach').waitFor();
  await pickOnly(solo, 2);
  await give(solo, 'e_peach').click();
  await given(solo, 'e_peach').waitFor();
  assertEq(await line(given(solo, 'e_peach')), `✓ ${PEACH} to Bob`, 'another to Bob, picked by his number');

  await solo.keyboard.press('Control+z');
  await give(solo, 'e_peach').waitFor();
  assertEq([await given(solo, 'e_peach').count(), await given(solo, 'e_mario').count()], [0, 1], 'Ctrl+Z takes the last one back only');
  await solo.keyboard.press('Control+y');
  await given(solo, 'e_peach').waitFor();
  await apart();
  await given(solo, 'e_mario').click();
  await give(solo, 'e_mario').waitFor();
  assertEq([await given(solo, 'e_mario').count(), await given(solo, 'e_peach').count()], [0, 1], 'a ✓ pressed takes that one back, the other as it was');

  // =====================================================================================================================
  section('A double-click gives once');
  await apart();
  /** @type {any[]} */
  const log = await until(
    async () => {
      const a = (await session(solo))?.actionLog ?? [];
      return a.at(-1)?.text === `${MARIO} back from Ann` && a;
    },
    { what: 'the take-back saved' },
  );
  const before = log.length;
  await pickOnly(solo, 1);
  await give(solo, 'e_mario').dblclick();
  await given(solo, 'e_mario').waitFor();
  await sleep(700);
  assertEq(await given(solo, 'e_mario').count(), 1, 'its ✓ is still there after the second click');
  assertEq(await stepsWith(solo, 'e_mario', 1), before + 1, 'one step more on the undo list, not two');

  // =====================================================================================================================
  section('A 🔒 token in one window is “a token” everywhere');
  await turn(solo, 'e_doom');
  await give(solo, 'e_doom').waitFor();
  await pickOnly(solo, 2);
  assertEq(await line(give(solo, 'e_doom')), 'a token (3)', 'its button says its card, never its name');
  await give(solo, 'e_doom').click();
  await given(solo, 'e_doom').waitFor();
  assertEq(await line(given(solo, 'e_doom')), '✓ a token (3) to Bob', 'nor does its ✓');
  assertEq(await held(solo, [SECRET]), [], 'nor anything else in the page, the undo button’s words included');
  await solo.keyboard.press('Control+z');
  await toastsIn(solo, { hasText: 'A token to Bob' }).waitFor();
  assertEq(await held(solo, [SECRET]), [], 'nor the toast that says it was undone');

  // =====================================================================================================================
  section('Esc after a give uses the tile up, and its menu says who got what');
  await solo.keyboard.press('Escape');
  assert(await until(() => played(solo, 'walls')), 'Esc after a give: back to the board, the tile used');
  await chip(solo, 0, 'mario').waitFor();
  await chip(solo, 1, 'peach').waitFor();
  assert(true, 'each prize is a chip on its winner’s plate');
  await tileIn(solo, 'walls').click({ button: 'right', force: true });
  const lines = (await menuLines(solo)).join(' | ');
  assert(lines.includes('No points given') && lines.includes(`${MARIO} to Ann`) && lines.includes(`${PEACH} to Bob`), `the played tile’s menu (${lines})`);
  await solo.keyboard.press('Escape');

  // =====================================================================================================================
  section('↩ Put back after a give: the tile stays on the board, its prize still taken');
  await open(solo, 'luigi');
  await give(solo, 'e_luigi').waitFor();
  await give(solo, 'e_luigi').click();
  await given(solo, 'e_luigi').waitFor();
  const to = await line(given(solo, 'e_luigi'));
  await putBack(solo);
  assert(!(await played(solo, 'luigi')), '↩ Put back (⇧Esc) is there after a give, and keeps the tile');
  await open(solo, 'luigi');
  await given(solo, 'e_luigi').waitFor();
  assertEq([await line(given(solo, 'e_luigi')), await give(solo, 'e_luigi').count()], [to, 0], 'opened again, its prize is still given');
  await solo.keyboard.press('Escape');
  await tileIn(solo, 'luigi').waitFor();
  assert(!(await played(solo, 'luigi')), 'Esc on that visit, with nothing given on it, puts it back');

  // =====================================================================================================================
  section('Shift+click on its Give: one of a kind someone else holds moves at once, without the question');
  await open(solo, 'again');
  await give(solo, 'e_again').waitFor();
  await pickOnly(solo, 3);
  await apart();
  /** Who holds Mario, in the show autosave kept: Ann's, Bob's, Cat's. */
  const marios = async () => {
    const s = await session(solo);
    return ['p1', 'p2', 'p3'].map((p) => s?.stats?.[p]?.mario ?? 0).join(',');
  };
  await give(solo, 'e_again').click({ modifiers: ['Shift'] });
  await given(solo, 'e_again').waitFor();
  assertEq(await line(given(solo, 'e_again')), `✓ ${MARIO} to Cat`, 'Shift+click moves it to Cat');
  assertEq(await confirmStrip(solo).getByText(`Ann has ${MARIO}: move to Cat?`).count(), 0, 'and asks nothing');
  await until(async () => (await session(solo))?.prizes?.e_again?.[0]?.from === 'p1' && (await marios()) === '0,0,1', {
    what: 'Ann holds none, Cat holds it; the record says it came from Ann',
  });
  await solo.keyboard.press('Control+z');
  await give(solo, 'e_again').waitFor();
  await until(async () => !(await session(solo))?.prizes?.e_again?.length && (await marios()) === '1,0,0', {
    what: 'Ctrl+Z: it is Ann’s again, the give forgotten',
  });
  assertEq(await given(solo, 'e_again').count(), 0, 'Ctrl+Z puts it back with Ann, its Give button back');
  await solo.keyboard.press('Escape');
  await tileIn(solo, 'again').waitFor();
  assert(!(await played(solo, 'again')), 'nothing given on that visit: Esc puts the tile back');

  // =====================================================================================================================
  section('One of a kind someone else holds: the strip asks; its ✓ gives it back to them');
  await open(solo, 'again');
  await give(solo, 'e_again').waitFor();
  await pickOnly(solo, 3);
  await apart();
  await give(solo, 'e_again').click();
  const strip = confirmStrip(solo);
  await strip.getByText(`Ann has ${MARIO}: move to Cat?`).waitFor();
  assertEq(await given(solo, 'e_again').count(), 0, 'nothing moved before the answer');
  await answerAsk(strip.getByRole('button', { name: 'Move', exact: true }));
  await given(solo, 'e_again').waitFor();
  assertEq(await line(given(solo, 'e_again')), `✓ ${MARIO} to Cat`, 'Move gives it to Cat');
  await until(async () => (await session(solo))?.prizes?.e_again?.[0]?.from === 'p1', { what: 'who it came from, in the record' });
  // (One more step in between, points to Cat: the ✓ finds its own give, as Undo wouldn't.)
  await pickOnly(solo, 3);
  await solo.keyboard.press('Enter');
  await until(async () => ((await session(solo))?.scoreLog ?? []).some((/** @type {any} */ e) => e.playerId === 'p3' && e.delta === 400), {
    what: 'Cat’s $400',
  });
  await apart();
  await given(solo, 'e_again').click();
  await give(solo, 'e_again').waitFor();
  await solo.keyboard.press('Escape');
  await tileIn(solo, 'again').waitFor();
  await chip(solo, 0, 'mario').waitFor();
  assertEq(await chip(solo, 2, 'mario').count(), 0, 'its ✓ pressed: Ann has it again, not Cat');
  await solo.context().close();

  // =====================================================================================================================
  section('Not before viewers see it: under the tile’s wheel, or still to come in');
  const shy = await show('not yet');
  await tileIn(shy, 'wheel').click();
  await until(() => flowIs(shy, 'Show question ▶'), { what: 'the tile’s wheel up' });
  assertEq([await held(shy, ['Yoshi']), await group(shy).count()], [[], 0], 'the wheel up: the prize on the slide behind it is named nowhere');
  await hostPanelIn(shy).getByRole('button', { name: /Spin!/ }).first().click();
  await sleep(2500);
  assertEq(await held(shy, ['Yoshi']), [], 'nor once it has landed');
  await mainButton(shy).click();
  await give(shy, 'e_yoshi').waitFor();
  assertEq(await line(give(shy, 'e_yoshi')), 'Yoshi', 'its question up: its button is there');
  await putBack(shy);

  await tileIn(shy, 'late').click();
  await stageBoxIn(shy).locator('[data-slide]').waitFor();
  const opened = Date.now();
  await sleep(1500);
  assertEq([await group(shy).count(), await held(shy, ['Toad'])], [0, []], 'one that comes in after 4 seconds: no button while it isn’t there');
  await give(shy, 'e_late').waitFor({ timeout: 15_000 });
  assert(Date.now() - opened >= 4000, `a button once it has come in (${Date.now() - opened} ms)`);
  await putBack(shy);
  // Its slide left before it came in: back on it, the stage brings it in again from nothing.
  const onSlide = (/** @type {number} */ n) => stageBoxIn(shy).locator(`[data-slide="${n}"]`).waitFor();
  await open(shy, 'late');
  await sleep(1000);
  await shy.keyboard.press('n');
  await onSlide(2);
  await sleep(5000);
  await shy.keyboard.press('Shift+N');
  await onSlide(1);
  const again = Date.now();
  await sleep(1500);
  assertEq([await group(shy).count(), await held(shy, ['Toad'])], [0, []], 'its slide left and come back to: still no button before it’s in again');
  await give(shy, 'e_late').waitFor({ timeout: 15_000 });
  assert(Date.now() - again >= 4000, `a button once it has come in again (${Date.now() - again} ms)`);
  await putBack(shy);

  // ⬛ Be right back over the slide: a card turned under it names nothing until the card goes.
  await open(shy, 'walls');
  const covered = statusLineIn(shy).getByText('⬛ Viewers see “Be right back”');
  await shy.keyboard.press('k');
  await covered.waitFor();
  await turn(shy, 'e_mario');
  await until(async () => (await session(shy))?.reveals?.['item:e_mario'] === true, { what: 'the card turned' });
  assertEq([await held(shy, [MARIO]), await group(shy).count()], [[], 0], 'a card turned under Be right back: its prize is named nowhere');
  await shy.keyboard.press('k');
  await give(shy, 'e_mario').waitFor();
  assertEq(await line(give(shy, 'e_mario')), MARIO, 'the stage back on: its button is there');
  await putBack(shy);

  // =====================================================================================================================
  section('After a ✔ the group goes on naming who was right');
  await open(shy, 'asked');
  await give(shy, 'e_bone').waitFor();
  await pickOnly(shy, 2);
  await shy.keyboard.press('Enter');
  await until(async () => ((await session(shy))?.scoreLog ?? []).some((/** @type {any} */ e) => e.playerId === 'p2' && e.delta === 200), {
    what: 'Bob’s $200',
  });
  assertEq(await playerRowsIn(shy).locator('.sel[aria-pressed="true"]').count(), 0, 'the ✔ lets go of Bob');
  assertEq(await names(shy), 'Give Bob:', 'and the group still says Bob, not Ann who picked the tile');
  await give(shy, 'e_bone').click();
  await given(shy, 'e_bone').waitFor();
  assertEq(await line(given(shy, 'e_bone')), '✓ 1 🎟 Tickets to Bob', 'the press gives it to Bob');
  await shy.keyboard.press('Escape');
  assert(await until(() => played(shy, 'asked')), 'Esc closes it as played');

  // =====================================================================================================================
  section('▦ Done doesn’t ask about a player handed a prize; with nothing given it does');
  await open(shy, 'points');
  await give(shy, 'e_tix').waitFor();
  await pickOnly(shy, 3);
  await apart();
  await give(shy, 'e_tix').click();
  await given(shy, 'e_tix').waitFor();
  assertEq(await line(given(shy, 'e_tix')), '✓ 3 🎟 Tickets to Cat', 'a count is handed over whole');
  await shy.keyboard.press('n');
  assert(await until(() => played(shy, 'points')), 'N: back to the board, the tile used');
  assertEq(await goOnCheck(shy).count(), 0, 'and nothing is asked about Cat, on a tile worth $200');
  await open(shy, 'worth');
  await give(shy, 'e_worth').waitFor();
  await pickOnly(shy, 3);
  // (She has 3 tickets, the most anyone can carry: a press gives none, and says why.)
  await apart();
  await give(shy, 'e_worth').click();
  await toastsIn(shy, { hasText: /^Cat can’t carry any more Tickets/ }).waitFor();
  assertEq(await given(shy, 'e_worth').count(), 0, 'at her most: none given');
  await shy.keyboard.press('n');
  await goOnCheck(shy, { ready: true }).waitFor();
  const asked = await line(checkItem(shy, 'picked'));
  assert(asked.includes('Cat is picked and has no points for this tile yet.'), `with nothing given it asks (${asked})`);
  await shy.keyboard.press('Escape');
  await goOnCheck(shy).waitFor({ state: 'detached' });
  await shy.context().close();

  // =====================================================================================================================
  section('The stage keeps its size with the group there, and nothing scrolls sideways');
  for (const [width, height] of [
    [1280, 720],
    [700, 800],
  ]) {
    const page = await show(`layout ${width}`);
    await page.setViewportSize({ width, height });
    await sleep(300);
    const stage = async () => {
      const b = await stageBoxIn(page).boundingBox();
      return b && [b.x, b.y, b.width, b.height].map(Math.round);
    };
    await open(page, 'plain');
    const plain = await stage();
    await putBack(page);
    await open(page, 'walls');
    assertEq(await stage(), plain, `${width}×${height}: the same stage with cards to show`);
    for (const item of ['e_mario', 'e_peach', 'e_doom']) await turn(page, item);
    await give(page, 'e_doom').waitFor();
    assertEq(await stage(), plain, 'and with three prizes to give');
    await give(page, 'e_mario').click();
    await given(page, 'e_mario').waitFor();
    assertEq(await stage(), plain, 'and with one given');
    const wide = await page.evaluate(() => {
      const edge = (/** @type {string} */ sel) => /** @type {Element} */ (document.querySelector(sel)).getBoundingClientRect().right;
      return [document.documentElement.scrollWidth - innerWidth, edge('[data-give-row]') - edge('[data-host-panel]')];
    });
    assert(
      wide.every((n) => n <= 0),
      `nothing scrolls sideways (${wide.join(', ')})`,
    );
    await page.context().close();
  }
  const touch = await show('touch', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await open(touch, 'walls');
  await turn(touch, 'e_mario');
  await give(touch, 'e_mario').waitFor();
  const size = await give(touch, 'e_mario').boundingBox();
  assert(!!size && size.width >= 32 && size.height >= 32, `on a touch screen a prize’s button is big enough for a finger (${size?.width} × ${size?.height})`);
  await touch.context().close();

  // =====================================================================================================================
  section('With the audience window: the same group, its names whole, and nothing new for viewers');
  const host = await show('two windows');
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  watch(aud, 'audience');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  await open(host, 'walls');
  await turn(host, 'e_doom');
  await give(host, 'e_doom').waitFor();
  assertEq([await names(host), await line(give(host, 'e_doom'))], ['Give Ann:', SECRET], 'the host’s own window names the 🔒 token');
  const slideNow = () => aud.locator('[data-slide]').evaluate((e) => /** @type {HTMLElement} */ (e).innerText);
  await until(async () => (await slideNow()).includes('Skull'), { what: 'the card turned for viewers' });
  const seen = await slideNow();
  await give(host, 'e_doom').click();
  await given(host, 'e_doom').waitFor();
  await sleep(700);
  assertEq(await slideNow(), seen, 'given, the slide viewers see is as it was');
  assertEq(await held(aud, [SECRET, 'data-give']), [], 'and their window has no Give group, nor the token’s name');
  await host.context().close();

  // =====================================================================================================================
  section('The editor: a picture made a 💠 Prize, with a new token named by hand');
  const ed = await editor('the editor');
  const dlg = ed.getByRole('dialog', { name: 'Edit clue' });
  const prize = dlg.locator('[data-prize-settings]');
  const prizeBox = prize.getByRole('combobox', { name: 'Prize', exact: true });
  const nameBox = dlg.locator('[data-token-name]');
  const nameField = nameBox.getByRole('textbox', { name: 'Name', exact: true });
  const makeIt = nameBox.getByRole('button', { name: '＋ Make token' });
  const badges = dlg.locator('.gives-badge');
  /** Every 💠 badge on the slide reads so, in the slide's order. @param {string[]} want @param {string} msg */
  const badgesSay = async (want, msg) => {
    await until(async () => (await badges.allInnerTexts()).join() === want.join(), { what: `the badges ${want.join(', ')}` });
    assert(true, msg);
  };
  /** The last step is this one. @param {string} words */
  const lastStep = async (words) => {
    const title = () => ed.getByRole('button', { name: 'Undo (Ctrl+Z)' }).first().getAttribute('title');
    await until(async () => ((await title()) ?? '').startsWith(`Undo: ${words}`), { what: `the step “${words}”` });
    assert(true, `one step: “${words}”`);
  };
  const openPlain = async () => {
    await ed.locator('.grid [data-tile="1,2"]').click();
    await dlg.waitFor();
  };
  await openPlain();
  await dlg.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  const [chooser] = await Promise.all([ed.waitForEvent('filechooser'), ed.getByRole('button', { name: '⬆ Upload image file…' }).click()]);
  await chooser.setFiles({ name: `${FILE}.png`, mimeType: 'image/png', buffer: png(200, 30, 30, 240, 240) });
  await prize.waitFor();
  assertEq(
    [await line(prize.locator('h4')), await prizeBox.inputValue(), (await prizeBox.locator('option').allInnerTexts()).at(-1)?.trim()],
    ['💠 Prize', '', '＋ New token from this picture…'],
    'a picture on a question slide: 💠 Prize, not one yet, a new token last in the list',
  );
  await dlg.getByRole('combobox', { name: '🙈 Hidden in play' }).selectOption({ label: 'Under a numbered card' });
  await prizeBox.selectOption({ label: '＋ New token from this picture…' });
  await nameField.waitFor();
  assertEq(
    [await nameField.inputValue(), await nameField.getAttribute('placeholder'), await makeIt.isDisabled()],
    ['', 'Its name', true],
    'its name box is empty (“Its name” its placeholder), ＋ Make token greyed',
  );
  /** The New token box's ticks: One of a kind, On the plates, 🔒 Host only. @param {import('playwright-core').Locator} box */
  const ticks = (box) => Promise.all(['One of a kind', 'On the plates', '🔒 Host only'].map((t) => box.getByRole('checkbox', { name: t }).isChecked()));
  assertEq(
    [await line(nameBox.locator('[data-token-look]')), await nameBox.locator('[data-token-look] img').count(), await ticks(nameBox)],
    ['Look: this picture', 1, [true, true, false]],
    'its look is this picture (its thumbnail beside it); one of a kind and on the plates, not 🔒',
  );
  await until(() => nameField.evaluate((e) => e === document.activeElement), { what: 'the keys in the name box' });
  await ed.keyboard.press('Enter');
  assertEq(await nameBox.count(), 1, 'Enter with nothing typed makes nothing');
  await ed.keyboard.press('Escape');
  await nameBox.waitFor({ state: 'detached' });
  assertEq([await dlg.count(), await prizeBox.inputValue()], [1, ''], 'Esc puts the box away, not the tile’s window, and the choice is back on Not a prize');
  await prizeBox.selectOption({ label: '＋ New token from this picture…' });
  await nameField.fill(WARIO);
  await ed.keyboard.press('Enter');
  await badgesSay([`💠 ${WARIO}`], 'named, the picture wears a 💠 badge of what it gives');
  await lastStep(`Added token “${WARIO}” from a picture`);
  assertEq((await line(prize)).includes('How many'), false, 'one of a kind: no How many');
  assert((await line(prize)).includes('the host panel gets a Give button for it once viewers can see it'), 'and the section says what play does');
  // A name the game has, Yoshi, who has no picture: this picture gives him and is his picture now, in one step
  // (HOST-UX-SPEC 1.8). Ctrl+Z puts it back on Wario.
  await prizeBox.selectOption({ label: '＋ New token from this picture…' });
  await nameField.fill('yoshi');
  await ed.keyboard.press('Enter');
  await toastsIn(ed, { hasText: '“Yoshi” is a token already: this picture gives it now, and is its picture' }).waitFor();
  await badgesSay(['💠 Yoshi'], 'Yoshi’s name: the picture gives Yoshi, said so');
  await lastStep('“Yoshi” gets this picture, which gives it');
  await ed.keyboard.press('Control+z');
  await badgesSay([`💠 ${WARIO}`], 'Undo: the picture gives Wario again');

  // Its words can give a token too, and how many.
  await dlg.locator('[data-layer]', { hasText: 'Nothing to give here' }).click();
  await prizeBox.selectOption({ label: '🎟 Tickets' });
  await prize.getByRole('spinbutton', { name: 'How many' }).fill('2');
  await prize.getByRole('spinbutton', { name: 'How many' }).press('Tab');
  await badgesSay(['💠 2 🎟 Tickets', `💠 ${WARIO}`], 'a text box gives two tickets');
  await lastStep('Changed what text box “Nothing to give here” gives');
  assert((await line(prize)).includes('These words are yours'), 'and is told its words don’t follow the token’s name');

  section('💠 Tokens ▾ above a tile’s slide: a token’s picture put there, already set to give it');
  const tokensBtn = dlg.getByRole('button', { name: '💠 Tokens ▾' });
  await tokensBtn.click();
  assertEq(
    await menuLines(ed),
    [MARIO, PEACH, SECRET, '🎟 Tickets', 'Yoshi', 'Toad', 'Luigi', WARIO, '—', '＋ Add new token…'],
    'its menu: every token players hold, then a new one',
  );
  await openMenu(ed).getByRole('menuitem', { name: WARIO, exact: true }).click();
  await badgesSay(['💠 2 🎟 Tickets', `💠 ${WARIO}`, `💠 ${WARIO}`], 'picked, it’s on the slide as a prize');
  await lastStep(`Added image “${WARIO}”`);
  await tokensBtn.click();
  await openMenu(ed).getByRole('menuitem', { name: '＋ Add new token…' }).click();
  await nameField.waitFor();
  assertEq([await nameField.inputValue(), await makeIt.isDisabled()], ['', true], '＋ Add new token… asks its name first, in an empty box');
  assertEq(
    [await nameBox.getByRole('textbox', { name: 'Emoji' }).getAttribute('placeholder'), await ticks(nameBox)],
    ['🍄', [false, true, false]],
    'with nothing to make it from: an emoji box, and a count on the plates',
  );
  await nameField.fill('toad');
  assertEq(
    [await line(nameBox.locator('[data-token-said]')), await line(nameBox.getByRole('button', { name: /Toad|Make token/ }))],
    ['“Toad” is a token already: this uses it', 'Use Toad'],
    'a name the game has says it uses that token',
  );
  await nameField.fill('');
  await ed.keyboard.press('Escape');
  await nameBox.waitFor({ state: 'detached' });
  assertEq([await dlg.count(), await badges.count()], [1, 3], 'Esc puts the box away: nothing made, the tile’s window still open');
  await until(() => tokensBtn.evaluate((e) => e === document.activeElement), { what: 'the keys back on 💠 Tokens ▾' });
  // The box stays open as you click around the slide: Esc is its own there too, before the selection's or the window's.
  const canvas = dlg.locator('.canvas');
  const height = (await canvas.boundingBox())?.height ?? 0;
  for (const [where, press] of /** @type {[string, () => Promise<void>][]} */ ([
    ['on an empty part of the slide', () => canvas.click({ position: { x: 5, y: height - 5 } })],
    ['on an item picked in Layers', () => dlg.locator('[data-layer]', { hasText: 'Nothing to give here' }).click()],
  ])) {
    await tokensBtn.click();
    await openMenu(ed).getByRole('menuitem', { name: '＋ Add new token…' }).click();
    await nameField.fill('Peach');
    await press();
    await until(() => nameField.evaluate((e) => e !== document.activeElement), { what: `the keys ${where}, not in the name box` });
    await ed.keyboard.press('Escape');
    await nameBox.waitFor({ state: 'detached' });
    assertEq([await dlg.count(), await badges.count()], [1, 3], `with the keys ${where}, Esc puts only the box away`);
  }
  assertEq(await prize.count(), 1, 'the item picked is still picked');
  // What's typed in a field that Esc cancels is that field's: the box waits for the next Esc.
  const newToken = dlg.getByRole('dialog', { name: 'New token', exact: true });
  const layerName = dlg.getByRole('textbox', { name: 'Layer name' });
  const typedLayer = dlg.locator('[data-layer] button.name', { hasText: 'Nothing to give here' });
  const undoSays = () => ed.getByRole('button', { name: 'Undo (Ctrl+Z)' }).first().getAttribute('title');
  const stepBefore = await undoSays();
  await tokensBtn.click();
  await openMenu(ed).getByRole('menuitem', { name: '＋ Add new token…' }).click();
  await newToken.waitFor();
  await typedLayer.click();
  await typedLayer.press('F2');
  await layerName.fill('HALF TYPED');
  await ed.keyboard.press('Escape');
  await layerName.waitFor({ state: 'detached' });
  assertEq(
    [await typedLayer.count(), await undoSays(), await newToken.count(), await dlg.count()],
    [1, stepBefore, 1, 1],
    'Esc in a Layers rename drops the typed name (no step), the New token box still open',
  );
  // (Any picture that gives it: the one added from a file is named by that, much the same.)
  await dlg.locator('[data-layer] button.name', { hasText: WARIO }).first().click();
  const gave = await prizeBox.inputValue();
  await prizeBox.selectOption({ label: '＋ New token from this picture…' });
  await prize.getByRole('textbox', { name: 'Name', exact: true }).fill('Peach');
  await ed.keyboard.press('Escape');
  await prize.locator('[data-token-name]').waitFor({ state: 'detached' });
  assertEq([await prizeBox.inputValue(), await newToken.count(), await dlg.count()], [gave, 1, 1], 'Esc in the Prize section’s name box puts that one away');
  await ed.keyboard.press('Escape');
  await newToken.waitFor({ state: 'detached' });
  assertEq([await dlg.count(), await badges.count(), await undoSays()], [1, 3, stepBefore], 'and the next Esc the New token box: nothing made');
  await tokensBtn.click();
  await openMenu(ed).getByRole('menuitem', { name: '＋ Add new token…' }).click();
  await nameField.fill(DAISY);
  // (A bare name starts as a count: ticked one of a kind, it's made one.)
  await nameBox.getByRole('checkbox', { name: 'One of a kind' }).check();
  await nameField.press('Enter');
  await badgesSay(['💠 2 🎟 Tickets', `💠 ${WARIO}`, `💠 ${WARIO}`, `💠 ${DAISY}`], 'named and ticked one of a kind, it’s on the slide as a prize');
  await lastStep(`Added token “${DAISY}” and its prize on this slide`);
  // (The slide's own words: the badge over them reads the same.)
  await dlg.locator('.text .inner', { hasText: `💠 ${DAISY}` }).waitFor();
  assert(true, 'with no picture yet, as its words');

  section('A token deleted: the note says how many pictures no longer give it, and Undo brings them back');
  await dlg.getByRole('button', { name: /^Done/ }).click();
  await dlg.waitFor({ state: 'detached' });
  await ed.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
  await ed.getByRole('button', { name: `Delete ${WARIO}`, exact: true }).click();
  const note = ed.locator('.history-notice', { hasText: `Deleted token “${WARIO}”` });
  await note.waitFor();
  assert((await line(note)).includes('2 pictures no longer give it'), `the note (${await line(note)})`);
  /** The tile opened from its board's page, its badges read, and closed again. @param {string[]} want @param {string} msg */
  const tileBadges = async (want, msg) => {
    await roundTabsIn(ed).first().click();
    await openPlain();
    await badgesSay(want, msg);
    await dlg.getByRole('button', { name: /^Done/ }).click();
    await dlg.waitFor({ state: 'detached' });
    await ed.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
    await ed.getByRole('button', { name: `Delete ${DAISY}`, exact: true }).waitFor();
  };
  await tileBadges(['💠 2 🎟 Tickets', `💠 ${DAISY}`], 'its two pictures are no prizes any more; the others still are');
  // (The header's Undo: the note has gone by now.)
  await lastStep(`Deleted token “${WARIO}”`);
  await ed.keyboard.press('Control+z');
  await ed.getByRole('button', { name: `Delete ${WARIO}`, exact: true }).waitFor();
  await tileBadges(['💠 2 🎟 Tickets', `💠 ${WARIO}`, `💠 ${WARIO}`, `💠 ${DAISY}`], 'undone, both pictures give it again');
  const daisyRow = ed.locator('[data-place^="stat:"]').filter({ has: ed.getByRole('button', { name: `Delete ${DAISY}`, exact: true }) });
  const onPlate = daisyRow.getByRole('checkbox', { name: /plate/i });
  assertEq(await onPlate.isChecked(), true, `${DAISY} is a token in 💠 Tokens & stats, on the plates`);

  section('That game played: the token made above the slide, given, is a chip on the plate');
  await ed.getByRole('button', { name: '▶ Play' }).click();
  await ed.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await startNewGame(ed);
  await tileIn(ed, 'plain').waitFor();
  await ed.keyboard.press('p');
  await ed.keyboard.press('1');
  await open(ed, 'plain');
  assertEq(await ed.locator('.gives-badge').count(), 0, 'no badge in play');
  await pickOnly(ed, 2);
  await group(ed).locator('[data-give]', { hasText: DAISY }).click();
  // (Given, its ✓ is there in place of its button.)
  const daisyGiven = group(ed).locator('[data-given]', { hasText: DAISY });
  await daisyGiven.waitFor();
  assertEq(await line(daisyGiven), `✓ ${DAISY} to Bob`, `the Give row hands ${DAISY} to Bob`);
  await putBack(ed, 'plain');
  await stageBoxIn(ed).locator('[data-player-id="p2"] [data-plate-chip="token"]', { hasText: DAISY }).waitFor();
  assert(true, `and ${DAISY} is a chip on Bob’s plate`);

  // =====================================================================================================================
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll prize checks passed.');
} catch (e) {
  await failureShots('prizes', browser);
  throw e;
} finally {
  await browser.close();
}
