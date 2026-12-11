// @ts-check
// 📽️ Just slides tiles in a show, end to end (docs/JUST-SLIDES-SPEC.md, area T): a tile that is its slides alone, with no
// answer step. The show in one window: N steps its slides and the blue button is ▦ Done ▶ board, R and a click on the
// last slide stay on it, the status line says what it is (with the answer key's link only while a card is covered), and
// the host panel holds nothing of the answer it keeps. With the audience window open: the host's info box has no Answer,
// and the host's own board marks it 📽️. An older Daily Double ticked No answer plays with no answer step too. Start's
// placement at random: on a board whose only free tiles are Just slides no Daily Double and no partner clue is placed,
// and the boxes' lines on the board page say there's room for none; with one Standard tile among them, the Daily Double
// goes on that one.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardIn,
  boardTilesIn,
  editorReady,
  failureShots,
  flowButton,
  flowIs,
  gameJson,
  giveButtonIn,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  openGameFile,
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

// ---------- The games ----------

/** What every kept, unused answer slide says: found nowhere in a show. */
const KEPT = 'Zebrafinch';

/** A tile. @param {string} id @param {string} q @param {string} a @param {object} [more] */
const tile = (id, q, a, more = {}) => ({ id, value: null, type: 'standard', questionSlide: textSlide(q), answerSlide: textSlide(a), ...more });
/** A 📽️ Just slides tile, an answer kept from when it was a Standard one. @param {string} id @param {string} words @param {object} [more] */
const slidesTile = (id, words, more = {}) => tile(id, words, KEPT, { noAnswer: true, ...more });

/**
 * A game of one board, a list of tiles a category, for Ann, Bob and Cat.
 * @param {string} title
 * @param {[string, object[]][]} categories each one's name and its tiles, a row each
 * @param {{ settings?: object, board?: object }} [more] more settings, and more for the board
 */
const gameOf = (title, categories, { settings = {}, board = {} } = {}) => ({
  id: `g_${title.replace(/\W+/g, '_').toLowerCase()}`,
  version: 2,
  title,
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: null,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    picker: 'seat',
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
    stream: { clueCaption: true },
    buzzer: false,
    ...settings,
  },
  players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round one',
      mode: 'board',
      values: categories[0][1].map((_, i) => (i + 1) * 200),
      dailyDoubleCount: 0,
      partnerCount: 0,
      categories: categories.map(([name, clues], i) => ({ id: `c${i}`, title: name, clues })),
      ...board,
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
/** @param {import('playwright-core').Page} p @param {string} name */
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/** A page of its own with this game open in the editor. @param {string} name @param {ReturnType<typeof gameOf>} game */
async function editorWith(name, game) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = watch(await ctx.newPage(), name);
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameJson(game));
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  return page;
}
/** ▶ Play, on the pre-game screen. @param {import('playwright-core').Page} page */
async function pregame(page) {
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
}
/** The game open in the editor and started: the board on stage. @param {string} name @param {ReturnType<typeof gameOf>} game */
async function showWith(name, game) {
  const page = await editorWith(name, game);
  await pregame(page);
  await startNewGame(page);
  await tileIn(page, 's0').waitFor();
  return page;
}
/** A tile of the board on the host's stage, by its clue's id. @param {import('playwright-core').Page} page @param {string} id */
const tileIn = (page, id) => boardTilesIn(boardIn(stageBoxIn(page))).and(page.locator(`[data-clue="${id}"]`));
/** The tile is on the board, played. @param {import('playwright-core').Page} page @param {string} id */
const played = async (page, id) => (await tileIn(page, id).count()) === 1 && (await tileIn(page, id).evaluate((e) => e.classList.contains('used')));
/** The tile's slide, on the host's stage. @param {import('playwright-core').Page} page */
const slideOn = (page) => stageBoxIn(page).locator('[data-slide]');
/** The status line's own words for the open tile, whole (its tooltip). @param {import('playwright-core').Page} page */
const saysNow = (page) => statusLineIn(page).locator('.say').getAttribute('title');
/** The slide's place on the status line: "Slide 2 of 3", said once. @param {import('playwright-core').Page} page */
const placeNow = async (page) => (await statusLineIn(page).locator('[data-slidepos]').allInnerTexts()).join(' | ');
/** Nothing in the host panel, its words or its attributes, says any of these. @param {import('playwright-core').Page} page @param {string[]} words @param {string} when */
const panelKeeps = async (page, words, when) => {
  const html = await hostPanelIn(page).evaluate((el) => el.outerHTML);
  const said = words.filter((w) => html.includes(w));
  assertEq(said, [], `the host panel says nothing of the answer it keeps, nor of what is under a card (${when})`);
};

/** What's under the card on the tile's first slide: the panel never says it. */
const UNDER = 'Golden ticket';
/** A slide of a card to uncover. @param {string} words @param {string} under */
const coveredSlide = (words, under) => {
  const s = textSlide(words);
  const [card] = textSlide(under).elements;
  return { ...s, elements: [...s.elements, { ...card, y: 500, cover: { look: 'card' } }] };
};
/** Memes: a Just slides tile worth $0, three slides and a card on the first, then a Standard one; Cheese: another Just slides tile at the row's $200, and a ✍ one. */
const showGame = () =>
  gameOf('Just slides show', [
    [
      'Memes',
      [
        slidesTile('s0', '', {
          value: 0,
          questionSlide: coveredSlide('Pick a box', UNDER),
          extraSlides: [
            { id: 'x1', ...textSlide('The rules') },
            { id: 'x2', ...textSlide('Thank you') },
          ],
        }),
        tile('q2', 'Which dog says wow?', 'Doge'),
      ],
    ],
    ['Cheese', [slidesTile('s3', 'Holey slides'), slidesTile('s4', 'Type a cheese', { everyone: true })]],
  ]);

try {
  // =====================================================================================================================
  section('One window: a Just slides tile is its slides, then ▦ Done ▶ board');
  const solo = await showWith('one window', showGame());
  await tileIn(solo, 's0').click();
  await slideOn(solo).waitFor();
  assertEq(await saysNow(solo), '📽️ Just slides · what’s hidden: 🖨 answer key', 'a card still covered: the status line says where to read it');
  assertEq(await statusLineIn(solo).locator('[data-answer-key-link]').count(), 1, 'and links to the answer key');
  assertEq(await placeNow(solo), 'Slide 1 of 3', 'its place is said once, before those words');
  assertEq(await flowButton(solo, 'reveal').count(), 0, 'no 👁 Reveal answer');
  await panelKeeps(solo, [KEPT, UNDER], 'a card covered');
  await solo.keyboard.press('q');
  await until(async () => (await saysNow(solo)) === '📽️ Just slides', { what: 'the status line without the answer key once the card is uncovered' });
  assertEq(await statusLineIn(solo).locator('[data-answer-key-link]').count(), 0, 'nothing is covered any more: no link');
  await solo.keyboard.press('n');
  await until(async () => (await placeNow(solo)) === 'Slide 2 of 3');
  assert(!/slide 2/i.test((await saysNow(solo)) ?? ''), 'the words after it don’t say the slide’s place again');
  await solo.keyboard.press('n');
  await until(async () => (await placeNow(solo)) === 'Slide 3 of 3');
  assert(await until(() => flowIs(solo, '▦ Done ▶ board')), 'on its last slide the blue button is ▦ Done ▶ board');

  const nothing = toastsIn(solo, { hasText: 'Nothing to reveal: this tile is just its slides (▦ Done ▶ board when it’s over)' });
  await solo.keyboard.press('r');
  await nothing.waitFor();
  assertEq(await stageBoxIn(solo).locator('[data-slide="answer"]').count(), 0, 'R shows no answer: it says there is none');
  // (A click on the stage soon after another is the rest of a double-click: let it pass.)
  await sleep(600);
  await slideOn(solo).click({ position: { x: 20, y: 20 } });
  await sleep(600);
  assertEq(await placeNow(solo), 'Slide 3 of 3', 'a click on its last slide stays on the tile');
  await nothing.waitFor();
  await solo.keyboard.press('Enter');
  await toastsIn(solo, { hasText: 'Select a player first' }).waitFor();
  assertEq(await placeNow(solo), 'Slide 3 of 3', 'Enter with nobody picked stays on it too');
  await panelKeeps(solo, [KEPT], 'its last slide');

  await solo.keyboard.press('Escape');
  await tileIn(solo, 's0').waitFor();
  assert(!(await played(solo, 's0')), 'Esc with no points puts the tile back');
  await tileIn(solo, 's0').click();
  await until(async () => (await placeNow(solo)) === 'Slide 1 of 3');
  assertEq(await saysNow(solo), '📽️ Just slides', 'opened again, the card uncovered before still is');
  await solo.keyboard.press('n');
  await until(async () => (await placeNow(solo)) === 'Slide 2 of 3');
  await solo.keyboard.press('n');
  await until(() => flowIs(solo, '▦ Done ▶ board'));
  await solo.keyboard.press('n');
  assert(await until(() => played(solo, 's0')), 'N after its last slide goes back to the board, the tile used');
  assertEq(await goOnCheck(solo).count(), 0, 'with nobody picked nothing is asked');
  await solo.context().close();

  // =====================================================================================================================
  section('Two windows: no Answer in the host’s info box, and 📽️ on the host’s own board');
  const host = await showWith('two windows', showGame());
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  watch(aud, 'audience');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  const mark = (/** @type {string} */ id) => tileIn(host, id).getAttribute('data-mark');
  await until(async () => (await mark('s0')) === '📽️', { what: '📽️ on the Just slides tile' });
  assertEq([await mark('s3'), await mark('s4'), await mark('q2')], ['📽️', '✍', null], 'a ✍ one keeps its ✍, a Standard tile has no mark');
  const spoken = (await tileIn(host, 's0').getAttribute('aria-label')) ?? '';
  assert(spoken.endsWith(', just slides'), `and it is said: “${spoken}”`);
  assertEq(await boardIn(aud).locator('[data-mark]').count(), 0, 'viewers’ board has none of it');
  const infoBox = host.locator('.stage-area > .info');
  /** The info box's labels, as written (the page draws them in capitals). */
  const labels = async () => (await infoBox.locator('.label').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  await tileIn(host, 's0').click();
  await until(async () => (await labels())[0] === 'Slide 1 of 3 (on screen)', { what: 'the info box’s label for the slide' });
  assertEq(await labels(), ['Slide 1 of 3 (on screen)', 'Next slide'], 'the slide on screen and the next one, no Answer');
  assert(!((await infoBox.textContent()) ?? '').includes(KEPT), 'and nothing of the answer it keeps');
  assertEq(await saysNow(host), '📽️ Just slides', 'the status line says what it is, with no word about an answer key');
  await host.keyboard.press('Escape');
  await tileIn(host, 's3').click();
  await until(async () => (await labels())[0] === 'Slide (on screen)', { what: 'one slide: no number' });
  await host.keyboard.press('Escape');
  await tileIn(host, 'q2').click();
  await until(async () => (await labels()).includes('Answer (hidden from viewers)'), { what: 'a Standard tile’s Answer' });
  assertEq(await saysNow(host), 'Answer hidden', 'a Standard tile after it has its Answer, and the status line says it is hidden');
  await host.context().close();

  // =====================================================================================================================
  section('An older Daily Double ticked No answer: its wager, its slide, then ▦ Done ▶ board');
  const old = await showWith(
    'older combination',
    gameOf('Older', [['Memes', [slidesTile('s0', 'Draw a meme', { type: 'dailyDouble' }), tile('q2', 'Which dog says wow?', 'Doge')]]]),
  );
  await tileIn(old, 's0').click();
  const dd = hostPanelIn(old).locator('[data-dd]');
  await dd.locator('[data-dd-names] button.chip', { hasText: 'Ann' }).click();
  await dd.locator('input[type=number]').fill('300');
  await old.keyboard.press('Enter');
  await slideOn(old).waitFor();
  await until(async () => (await saysNow(old)) === 'No answer step', { what: 'the status line’s words for it' });
  assertEq(await flowButton(old, 'reveal').count(), 0, 'no 👁 Reveal answer');
  assert(await until(() => flowIs(old, '▦ Done ▶ board')), 'the blue button is ▦ Done ▶ board');
  await giveButtonIn(old).click();
  await until(async () => ((await hostPanelIn(old).locator('[data-player-row]').first().innerText()) ?? '').includes('$300'), {
    what: 'Ann’s $300',
  });
  // (The app holds N back a second after a Daily Double's question went up.)
  await sleep(1100);
  await old.keyboard.press('n');
  assert(await until(() => played(old, 's0')), 'judged, then N: back to the board, the tile used');
  await old.context().close();

  // =====================================================================================================================
  section('Start game places no Daily Double and no partner clue on a Just slides tile');
  /** @param {object[]} memes @param {object[]} cheese */
  const placing = (memes, cheese) =>
    gameOf(
      'Placing',
      [
        ['Memes', memes],
        ['Cheese', cheese],
      ],
      { board: { dailyDoubleCount: 1, partnerCount: 1 } },
    );
  /** The tiles Start made another type, as the game in progress keeps them: "dailyDouble on q4". @param {import('playwright-core').Page} page */
  const placedNow = async (page) => {
    await boardTilesIn(boardIn(stageBoxIn(page)))
      .first()
      .waitFor();
    /** @type {any} */
    const game = await until(async () => (await stored(page))?.game, { what: 'the game in progress saved' });
    return game.rounds[0].categories
      .flatMap((/** @type {any} */ c) => c.clues)
      .flatMap((/** @type {any} */ cl) => (cl.type === 'standard' ? [] : [`${cl.type} on ${cl.id}`]));
  };
  const none = await editorWith(
    'only slides',
    placing([slidesTile('s1', 'One'), slidesTile('s2', 'Two')], [slidesTile('s3', 'Three'), slidesTile('s4', 'Four')]),
  );
  await none.getByText('0 on the board · 1 can’t go yet: one a category, 0 at most').waitFor();
  await none.getByText('0 on the board · 1 can’t go yet: write a question and answer on more tiles first').waitFor();
  assert(true, 'a board of Just slides tiles: both boxes’ lines say there is room for none, though each tile keeps a written answer');
  await pregame(none);
  await startNewGame(none);
  assertEq(await placedNow(none), [], 'Start game places nothing on it');
  await none.context().close();

  const one = await editorWith(
    'one free tile',
    placing([slidesTile('s1', 'One'), slidesTile('s2', 'Two')], [tile('q3', 'Three', 'Brie'), slidesTile('s4', 'Four')]),
  );
  await one.getByText('0 on the board · Start places 1 at random').first().waitFor();
  await pregame(one);
  await startNewGame(one);
  const got = (await until(async () => (await placedNow(one)).length === 1)) ? await placedNow(one) : [];
  assert(got.length === 1 && got[0].endsWith(' on q3'), `with one Standard tile among them, that is the one Start uses (${got.join(', ')})`);
  await one.context().close();

  // =====================================================================================================================
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll Just slides checks passed.');
} catch (e) {
  await failureShots('justslides', browser);
  throw e;
} finally {
  await browser.close();
}
