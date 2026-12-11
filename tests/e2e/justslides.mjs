// @ts-check
// 📽️ Just slides tiles in a show, end to end (docs/JUST-SLIDES-SPEC.md, area T): a tile that is its slides alone, with no
// answer step. Start's placement at random: on a board whose only free tiles are Just slides no Daily Double and no
// partner clue is placed, and the boxes' lines on the board page say there's room for none; with one Standard tile among
// them, the Daily Double goes on that one.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardIn,
  boardTilesIn,
  editorReady,
  failureShots,
  gameJson,
  launchChromium,
  openGameFile,
  section,
  stageBoxIn,
  startNewGame,
  stored,
  textSlide,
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

try {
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
