// @ts-check
// 📽️ Just slides tiles in a show and in the editor, end to end (docs/JUST-SLIDES-SPEC.md, area T): a tile that is its slides alone, with no
// answer step. The show in one window: N steps its slides and the blue button is ▦ Done ▶ board, R and a click on the
// last slide stay on it, the status line says what it is (with the answer key's link only while a card is covered), and
// the host panel holds nothing of the answer it keeps; ▦ Done asks about a picked player only when the tile is worth
// points. Without phone buzzers the player picked shows as answering, and others can be picked too, by number or click, or
// everyone with 0, for points and for prizes. With the audience window open: the host's info box has no Answer,
// and the host's own board marks it 📽️. With phone buzzers (the real buzzer room, buzzer/ under `wrangler dev`, local;
// needs `npm ci` in buzzer/) its buzzers stay off until U, whatever Buzzers open says: the phones say "Get ready…" with
// no Pass, a number only picks a player (nobody is answering on stage or phones), 0 only lets go, there's no ↺ Reset, and
// a reload or opening it again has them off again; after U it's an ordinary buzz-in tile, also once the player picked was
// judged. An older one with ✍ Everyone answers ticked too plays the same: no box to type in on the phones. An older Daily Double ticked No answer
// plays with no answer step too, and so does an older partner clue, whose box never says 👁 Reveal answer. Start's
// placement at random: on a board whose only free tiles are Just slides no Daily Double and no partner clue is placed,
// and the boxes' lines on the board page say there's room for none; with one Standard tile among them, the Daily Double
// goes on that one. In the editor: the Type box's last kind, in place of the No answer tick: picked on a tile with an
// answer there's no Answer tab or box, the tabs are Slide and the cards (reached by → and End), the boxes leave no empty
// column, a line says how it plays (with phone buzzers too), a toast that the answer is kept, and the checklist offers no
// ⧉ on its empty card; ✍ Everyone answers is greyed and unticked there, its tick kept for another Type; Standard, Undo and Redo go between them. On the board page: 📽️ and no red No answer, and
// Make it a… each way. An older Daily Double says what it is, and gets its answer step back by its button or another Type.
// Last, one tile from its maker's first click to the show's end (the spec's 4.1), with a hidden value and prizes: made in
// the editor, played in one window with two phones, and at every step nothing on the page says its value, a token under a
// card, or the answer typed on it before it was Just slides; the stage keeps its size.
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
  flowButton,
  flowIs,
  gameJson,
  giveButtonIn,
  goOnCheck,
  hostPanelIn,
  inspectorIn,
  keepAndLeave,
  launchChromium,
  logRowsIn,
  menuLines,
  notYet,
  openGameFile,
  openMenu,
  openStartScores,
  packGame,
  playerRowsIn,
  png,
  quick,
  section,
  showChecklist,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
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

const buzzer = await startBuzzer('buzzer-slides-');
const browser = await launchChromium();
/** @type {string[]} */
const errors = [];
/** @param {import('playwright-core').Page} p @param {string} name */
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/**
 * A page of its own with this game open in the editor. @param {string} name @param {ReturnType<typeof gameOf>} game
 * @param {Record<string, Buffer>} [files] its media's files, by id
 */
async function editorWith(name, game, files) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  // (Phone buzzers, where a game has them on, go to this test's own buzzer room.)
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, buzzer.base);
  const page = watch(await ctx.newPage(), name);
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, files ? { name: `${game.title}.brainrot`, mimeType: 'application/zip', buffer: await packGame(game, files) } : gameJson(game));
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
/** Memes: a Just slides tile worth $0, three slides and a card on the first, then a Standard one; Cheese: another Just slides tile at the row's $200, and an older one with ✍ Everyone answers ticked too. */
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

/**
 * An older Just slides tile's ✍ Everyone answers, with multiple choices: both kept, with no effect. (A choice's words are
 * found nowhere in a show.)
 */
const CHOICE = 'Goudazq';
const typedBefore = {
  everyone: true,
  choices: [
    { id: 'k1', text: CHOICE, right: true },
    { id: 'k2', text: 'Briezq' },
  ],
};
/** A game with phone buzzers: a Standard tile, a Just slides one, an older one with ✍ ticked too and a ✍ Standard one. @param {string} title @param {'open' | 'host'} buzzArm */
const phonesGame = (title, buzzArm) =>
  gameOf(
    title,
    [
      ['Memes', [tile('q1', 'Which dog says wow?', 'Doge'), slidesTile('s0', 'Draw a meme')]],
      ['Cheese', [slidesTile('s3', 'Name a cheese', typedBefore), tile('q4', 'Which cheese has holes?', 'Emmental', { hideValue: true })]],
    ],
    { settings: { buzzer: true, buzzArm } },
  );
/** That game started with its room open, the phones that `sit` (by the room's code) in it. @param {string} name @param {ReturnType<typeof gameOf>} game @param {(code: string) => Promise<void>} [sit] */
async function roomShow(name, game, sit) {
  const page = await editorWith(name, game);
  await pregame(page);
  const code = await startRoomOn(page.getByRole('region', { name: 'Phone buzzers' }));
  await sit?.(code);
  await startNewGame(page);
  await tileIn(page, 's0').waitFor();
  return page;
}
/** A phone in that room, sat down as this player. @param {string} code @param {string} name */
async function phoneOf(code, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = watch(await ctx.newPage(), name);
  await p.goto(`${buzzer.base}/${code}`);
  await p.locator('#seat-list button.seat', { hasText: name }).first().click();
  await p.locator('#me').getByText(name).waitFor();
  return p;
}
/** The buzzers' row, what it says while a tile waits for U, and its ↺ Reset. @param {import('playwright-core').Page} page */
const buzzRow = (page) => {
  const row = hostPanelIn(page).locator('[data-buzzrow]');
  return { row, waits: row.locator('[data-buzz-waits]'), reset: row.getByRole('button', { name: /Reset/ }), open: row.locator('[data-box="buzzers"]') };
};
/** Who is picked in the host panel: their rows' count. @param {import('playwright-core').Page} page */
const pickedCount = (page) => playerRowsIn(page).locator('.sel[aria-pressed="true"]').count();
/** "🔔 Buzz now!" and the light around the stage, as viewers see them. @param {import('playwright-core').Page} page */
const buzzCue = (page) => stageBoxIn(page).locator('[data-buzz-now]');
/** "🎤 Ann" over the stage: somebody is answering. @param {import('playwright-core').Page} page */
const answeringOn = (page) => stageBoxIn(page).locator('.mic').count();
const WAITS = 'Buzzers off on this tile until you open them (U) · 1–3 only picks a player, 0 lets go';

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
  await solo.keyboard.press('1');
  await until(async () => (await pickedCount(solo)) === 1);
  await solo.keyboard.press('n');
  assert(await until(() => played(solo, 's0')), 'worth $0 with Ann picked, N after its last slide goes back to the board, the tile used');
  assertEq(await goOnCheck(solo).count(), 0, 'and nothing is asked: there are no points to give');

  // (Ann is let go as the tile closes, or not: the next tile starts with her picked either way.)
  await tileIn(solo, 's3').click();
  await slideOn(solo).waitFor();
  if (!(await pickedCount(solo))) await solo.keyboard.press('1');
  await until(async () => (await pickedCount(solo)) === 1);
  await solo.keyboard.press('n');
  await goOnCheck(solo, { ready: true }).waitFor();
  const asked = ((await checkItem(solo, 'picked').innerText()) ?? '').replace(/\s+/g, ' ');
  assert(asked.includes('Ann is picked and has no points for this tile yet.'), `worth $200 it asks (${asked})`);
  await solo.keyboard.press('Enter');
  assert(await until(() => played(solo, 's3')), 'Enter gives them and goes back to the board');
  assert((await playerRowsIn(solo).first().innerText()).includes('$200'), 'Ann has her $200');
  await solo.context().close();

  // =====================================================================================================================
  section('One window, no phone buzzers: the player picked shows as answering, and the others can be picked too');
  const prize = (/** @type {string} */ id, /** @type {string} */ words, /** @type {number} */ y) => ({
    ...textSlide(words).elements[0],
    id,
    y,
    h: 150,
    gives: { token: 'tix' },
  });
  const picks = await showWith('picks', {
    ...gameOf('Picks', [['Memes', [slidesTile('s0', '', { questionSlide: { background: {}, elements: [prize('e1', 'One', 60), prize('e2', 'Two', 300)] } })]]]),
    statFields: [{ id: 'tix', name: 'Tickets', type: 'number', min: 0, start: 0, symbol: '🎟', color: '#e6194b', audience: 'sheet', onPlates: true }],
  });
  await tileIn(picks, 's0').click();
  await slideOn(picks).waitFor();
  /** Who is picked, who the stage says is answering and who the Give group names. */
  const atPicks = async () => ({
    picked: (await playerRowsIn(picks).locator('.sel[aria-pressed="true"] .who').allInnerTexts()).join(),
    answering: (await stageBoxIn(picks).locator('.plate:has(.mic) .name').allInnerTexts()).join(),
    give: ((await hostPanelIn(picks).locator('[data-give-row] .nm').textContent()) ?? '').trim(),
  });
  /** They come to be these. @param {string} picked @param {string} answering @param {string} give @param {string} msg */
  const picksAre = async (picked, answering, give, msg) => {
    const want = JSON.stringify({ picked, answering, give });
    await until(async () => JSON.stringify(await atPicks()) === want, { what: `the picks ${want}` });
    assert(true, msg);
  };
  const ticketFor = async (/** @type {string} */ name, /** @type {string} */ item) => {
    await hostPanelIn(picks).locator(`[data-give="${item}"]`).click();
    await hostPanelIn(picks)
      .locator(`[data-given="${item}"]`, { hasText: `to ${name}` })
      .waitFor();
  };
  await picks.keyboard.press('1');
  await picksAre('Ann', 'Ann', 'Give Ann:', '1 picks Ann: the stage says she is answering, as on any tile, and the prizes are for her');
  await ticketFor('Ann', 'e1');
  await picks.keyboard.press('2');
  await picksAre('Ann,Bob', '', 'Give Ann:', '2 picks Bob too: two are picked, so the stage names nobody');
  await picks.keyboard.press('1');
  await picksAre('Bob', 'Bob', 'Give Bob:', '1 again lets Ann go: Bob is answering, and the prize left is for him');
  await playerRowsIn(picks).nth(2).locator('.sel').click();
  await picksAre('Bob,Cat', '', 'Give Bob:', 'a click picks Cat as well');
  await playerRowsIn(picks).nth(1).locator('.sel').click();
  await picksAre('Cat', 'Cat', 'Give Cat:', 'and a click lets Bob go: the prize is for Cat');
  await ticketFor('Cat', 'e2');
  await picks.keyboard.press('0');
  await picksAre('Ann,Bob,Cat', '', 'Give Ann:', '0 picks everyone');
  await picks.keyboard.press('0');
  await until(async () => (await pickedCount(picks)) === 0, { what: '0 again: nobody picked' });
  await picks.keyboard.press('2');
  await picks.keyboard.press('3');
  await picksAre('Bob,Cat', '', 'Give Bob:', 'Bob and Cat picked, without Ann');
  await picks.keyboard.press('Enter');
  const scores = async () => (await playerRowsIn(picks).locator('.score').allInnerTexts()).map((s) => s.trim()).join();
  await until(async () => (await scores()) === '$0,$200,$200', { what: 'Bob’s and Cat’s points' });
  assert(true, 'Enter gives them both the points');
  await picks.keyboard.press('n');
  assert(await until(() => played(picks, 's0')), 'and N goes back to the board');
  await picks.context().close();

  // =====================================================================================================================
  section('Two windows: no Answer in the host’s info box, and 📽️ on the host’s own board');
  const host = await showWith('two windows', showGame());
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  watch(aud, 'audience');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  const mark = (/** @type {string} */ id) => tileIn(host, id).getAttribute('data-mark');
  await until(async () => (await mark('s0')) === '📽️', { what: '📽️ on the Just slides tile' });
  assertEq([await mark('s3'), await mark('s4'), await mark('q2')], ['📽️', '📽️', null], 'one with ✍ ticked too is 📽️ as well, a Standard tile has no mark');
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
  section('Phone buzzers: off on a Just slides tile until U');
  /** @type {import('playwright-core').Page[]} */
  const phones = [];
  const buzzed = await roomShow('phones', phonesGame('Buzz', 'open'), async (code) => {
    for (const name of ['Ann', 'Bob']) phones.push(await phoneOf(code, name));
  });
  const [ann, bob] = phones;
  /** A phone's button comes to say this. @param {import('playwright-core').Page} p @param {string} words */
  const says = (p, words) => until(async () => (await p.locator('#buzz-big').innerText()) === words, { what: `a phone saying “${words}”` });
  /** The phone says it now, and still does a moment later. @param {import('playwright-core').Page} p @param {string} words @param {string} when */
  const stays = async (p, words, when) => {
    await says(p, words);
    await sleep(700);
    assertEq(await p.locator('#buzz-big').innerText(), words, when);
  };
  const pass = (/** @type {import('playwright-core').Page} */ p) => p.locator('#pass');
  const at = buzzRow(buzzed);
  // The control: an ordinary tile in this game opens with BUZZ! lit.
  await tileIn(buzzed, 'q1').click();
  await says(ann, 'BUZZ!');
  await pass(ann).waitFor();
  assertEq(await at.waits.count(), 0, 'a Standard tile: the buzzers open with the clue, with Pass on the phones');
  await buzzed.keyboard.press('Escape');

  await tileIn(buzzed, 's0').click();
  await at.waits.waitFor();
  assertEq((await at.waits.innerText()).replace(/\s+/g, ' ').trim(), WAITS, 'the buzzers’ row says they are off until U');
  await stays(ann, 'Get ready…', 'the phones wait');
  assert(await pass(ann).isHidden(), 'and have no Pass: there is nothing to pass on yet');
  assertEq([await at.reset.count(), await at.open.count()], [0, 1], 'no ↺ Reset (nothing to reset), and 🔔 Open the buzzers');
  const height = (await at.row.boundingBox())?.height;
  await buzzed.keyboard.press('1');
  await until(async () => (await pickedCount(buzzed)) === 1);
  await stays(ann, 'Get ready…', '1 picks Ann in the panel only: her phone says nothing new');
  assertEq([await answeringOn(buzzed), await at.waits.count(), await at.open.count()], [0, 1, 1], 'nobody is answering on stage, and the row and its 🔔 stay');
  await buzzed.keyboard.press('0');
  await until(async () => (await pickedCount(buzzed)) === 0);
  await stays(bob, 'Get ready…', '0 lets the pick go and opens nothing');
  assertEq(await buzzCue(buzzed).count(), 0, 'and the stage has no 🔔 Buzz now! yet');
  await buzzed.keyboard.press('1');
  await until(async () => (await pickedCount(buzzed)) === 1);
  await buzzed.keyboard.press('u');
  await says(ann, 'BUZZ!');
  await says(bob, 'BUZZ!');
  assertEq([await pickedCount(buzzed), await at.waits.count(), await at.reset.count()], [0, 0, 1], 'U opens them, the pick let go first, and ↺ Reset is there');
  await buzzCue(buzzed).getByText('🔔 Buzz now!').waitFor();
  assert(true, 'and viewers see it: 🔔 Buzz now! on the stage, though this game’s buzzers open with the clue');
  assertEq((await at.row.boundingBox())?.height, height, 'the row keeps its height');
  await pass(ann).waitFor();
  // Put back with no points, and opened again: off again.
  await buzzed.keyboard.press('Escape');
  await tileIn(buzzed, 's0').click();
  await at.waits.waitFor();
  await stays(ann, 'Get ready…', 'opened again, the buzzers are off again');
  // A reload before U: still off. (The game in progress is saved a moment after a change.)
  await until(async () => (await stored(buzzed))?.session?.currentClue, { what: 'the open tile saved' });
  await sleep(800);
  await buzzed.reload();
  await buzzed.getByRole('button', { name: 'Resume game' }).click();
  await buzzed.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await at.waits.waitFor();
  await ann.locator('#host-note').waitFor({ state: 'hidden' });
  await stays(ann, 'Get ready…', 'a reload on the tile before U: still off');
  await buzzed.keyboard.press('u');
  await says(ann, 'BUZZ!');
  await ann.locator('#buzz').dispatchEvent('pointerdown');
  await says(ann, "You're answering!");
  await until(async () => (await answeringOn(buzzed)) === 1, { what: 'Ann answering on stage' });
  assertEq(await pickedCount(buzzed), 1, 'after U it is an ordinary buzz-in tile: Ann’s phone buzzes, and she answers');
  await buzzCue(buzzed).waitFor({ state: 'detached' });
  await buzzed.keyboard.press('Shift+Enter');
  await says(bob, 'BUZZ!');
  await bob.locator('#buzz').dispatchEvent('pointerdown');
  await says(bob, "You're answering!");
  await buzzed.keyboard.press('u');
  await says(ann, 'BUZZ!');
  assertEq(await pickedCount(buzzed), 0, 'a ✘ lets the others buzz, and U while one answers resets them for everyone');
  await buzzed.keyboard.press('n');
  assert(await until(() => played(buzzed, 's0')), 'N goes back to the board, the tile used');

  section('An older Just slides tile with ✍ Everyone answers ticked: no typing, its buzzers wait for U, also after a pick is judged');
  await tileIn(buzzed, 's3').click();
  await at.waits.waitFor();
  await stays(ann, 'Get ready…', 'the phones wait, as on any Just slides tile');
  assert(await ann.getByLabel(/Your answer/).isHidden(), 'and have no box to type in');
  assert(
    !(await ann.locator('body').innerText()).includes(CHOICE) && !(await buzzed.locator('body').innerText()).includes(CHOICE),
    'nor choices, on a phone or here',
  );
  assertEq(
    [await hostPanelIn(buzzed).locator('[data-answer-in]').count(), await at.open.count()],
    [0, 1],
    'the panel has 🔔 Open the buzzers, and no answers box',
  );
  /** The panel's scores come to these. @param {string} want @param {string} msg */
  const scoresAre = async (want, msg) => {
    await until(async () => (await playerRowsIn(buzzed).locator('.score').allInnerTexts()).map((s) => s.trim()).join() === want, {
      what: `the scores ${want}`,
    });
    assert(true, msg);
  };
  await scoresAre('−$400,$0,$0', 'the scores so far: Ann’s miss on the tile before');
  // Like a Daily Double: Ann alone has a go, and is judged, before the buzzers open.
  await buzzed.keyboard.press('1');
  await until(async () => (await pickedCount(buzzed)) === 1);
  assertEq([await answeringOn(buzzed), await at.waits.count()], [0, 1], '1 picks Ann in the panel only: nobody is answering on the stage');
  await buzzed.keyboard.press('Enter');
  await scoresAre('−$200,$0,$0', 'Enter marks her right');
  assertEq([await pickedCount(buzzed), await at.waits.count(), await at.open.count()], [0, 1, 1], 'the buzzers still wait for U');
  await stays(bob, 'Get ready…', 'and Bob’s phone with them');
  await buzzed.keyboard.press('2');
  await until(async () => (await pickedCount(buzzed)) === 1);
  await at.open.click();
  await says(bob, 'BUZZ!');
  assertEq([await pickedCount(buzzed), await at.waits.count()], [0, 0], 'then 🔔 Open the buzzers, with Bob picked: he is let go, and they open for everyone');
  await bob.locator('#buzz').dispatchEvent('pointerdown');
  await says(bob, "You're answering!");
  await until(async () => (await answeringOn(buzzed)) === 1, { what: 'Bob answering on stage' });
  await buzzed.keyboard.press('Shift+Enter');
  await scoresAre('−$200,−$200,$0', 'Bob buzzed, and is marked wrong');
  // (Ann was marked right before the buzzers opened, not locked out: she can still buzz.)
  await says(ann, 'BUZZ!');
  await ann.locator('#buzz').dispatchEvent('pointerdown');
  await says(ann, "You're answering!");
  await buzzed.keyboard.press('3');
  await until(async () => (await pickedCount(buzzed)) === 2, { what: 'Cat picked by hand beside Ann' });
  await buzzed.keyboard.press('Enter');
  await scoresAre('$0,−$200,$200', 'Ann buzzed in too, Cat was picked by hand beside her, and Enter gives both');
  await buzzed.keyboard.press('u');
  await says(ann, 'BUZZ!');
  assertEq(await at.waits.count(), 0, 'after a right answer U opens them again');
  await buzzed.keyboard.press('n');
  assert(await until(() => played(buzzed, 's3')), 'N goes back to the board, the tile used');
  assertEq(await goOnCheck(buzzed).count(), 0, 'and nothing is asked');

  section('A tile whose value is hidden: “?” on the phones too, until it’s shown');
  await tileIn(buzzed, 'q4').click();
  const onPhone = ann.locator('#clue-cap');
  await onPhone.getByText('Cheese · ?', { exact: true }).waitFor();
  assert(true, 'open: the phone’s line says “Cheese · ?”');
  await buzzed.keyboard.press('v');
  await onPhone.getByText('Cheese · $400', { exact: true }).waitFor();
  assert(true, 'V shows it: “Cheese · $400”');
  for (const p of phones) await p.context().close();
  await buzzed.context().close();

  const byHost = await roomShow('host opens', phonesGame('Host opens', 'host'));
  const hostRow = buzzRow(byHost);
  await tileIn(byHost, 'q1').click();
  await hostRow.row.getByText('Buzzers closed (number keys still pick)').waitFor();
  await byHost.keyboard.press('1');
  await until(async () => (await answeringOn(byHost)) === 1, { what: 'a pick on a Standard tile answering' });
  await byHost.keyboard.press('Escape');
  await tileIn(byHost, 's0').click();
  await hostRow.waits.waitFor();
  await byHost.keyboard.press('1');
  await until(async () => (await pickedCount(byHost)) === 1);
  assertEq([await answeringOn(byHost), await hostRow.reset.count()], [0, 0], 'a game whose host opens the buzzers: a pick is only a pick there too');
  await byHost.keyboard.press('0');
  await until(async () => (await pickedCount(byHost)) === 0);
  assertEq([await hostRow.waits.count(), await hostRow.reset.count()], [1, 0], 'and 0 only lets it go');
  await byHost.keyboard.press('1');
  await until(async () => (await pickedCount(byHost)) === 1);
  await byHost.keyboard.press('Shift+Enter');
  await playerRowsIn(byHost).first().getByText('−$400').first().waitFor();
  assertEq(await hostRow.waits.count(), 1, 'Ann marked wrong before U: the buzzers still wait');
  await byHost.keyboard.press('u');
  await hostRow.row.getByText('🔔 Buzzers open').waitFor();
  assertEq(await hostRow.row.getByText('Missed:').count(), 0, 'and U opens them for everyone, Ann too');
  await byHost.context().close();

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
  section('An older partner clue ticked No answer: judged, it is ▦ Done ▶ board next, never 👁 Reveal answer');
  const pair = await showWith(
    'older partner clue',
    gameOf('Older pair', [
      [
        'Memes',
        [
          slidesTile('s0', 'Describe a meme', {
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
            extraSlides: [{ id: 's0b', ...textSlide('One more look') }],
          }),
          tile('q2', 'Which dog says wow?', 'Doge'),
        ],
      ],
    ]),
  );
  await pair.keyboard.press('p');
  await pair.keyboard.press('1');
  await tileIn(pair, 's0').click();
  await stageBoxIn(pair).locator('[data-partner-up]').waitFor();
  await pair.keyboard.press('2');
  await pair.keyboard.press('Enter');
  await slideOn(pair).waitFor();
  // (The app holds ✔ / ✘ back a second after the question went up.)
  await sleep(1100);
  await pair.keyboard.press('Shift+Enter');
  const stealRow = hostPanelIn(pair).locator('[data-partner-steal]');
  await stealRow.getByText('🔔 Steal!').waitFor();
  await pair.keyboard.press('3');
  await until(async () => (await pickedCount(pair)) === 1);
  await pair.keyboard.press('Shift+Enter');
  await stealRow.getByText('🔔 Nobody stole it: everyone missed (Next slide ▶)').waitFor();
  const nextSays = async () => (await hostPanelIn(pair).locator('[data-partner-next]').getAttribute('title')) ?? '';
  assert(
    (await nextSays()).startsWith('Next: Next slide ▶'),
    `nobody is left to steal it, on the first of its two slides: its box says the next slide comes next (${await nextSays()})`,
  );
  assert(await until(() => flowIs(pair, 'Next slide ▶')), 'as the blue button does');
  await until(async () => (await pickedCount(pair)) === 0);
  await pair.keyboard.press('Enter');
  await toastsIn(pair, { hasText: 'Everyone missed the steal: N shows the next slide' }).waitFor();
  await pair.keyboard.press('n');
  await stealRow.getByText('🔔 Nobody stole it: everyone missed (▦ Done ▶ board)').waitFor();
  assert((await nextSays()).startsWith('Next: ▦ Done ▶ board'), `N shows its last slide, and the box says the board comes next (${await nextSays()})`);
  assert(await until(() => flowIs(pair, '▦ Done ▶ board')), 'and so does the blue button');
  await pair.keyboard.press('Enter');
  await toastsIn(pair, { hasText: 'Everyone missed the steal: N goes back to the board' }).waitFor();
  await pair.keyboard.press('n');
  assert(await until(() => played(pair, 's0')), 'and N does: the board, the tile used');
  await pair.context().close();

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
  section('The editor: Just slides is a Type, with no Answer tab or box, and a line that says how it plays');
  const toCard = { cards: [{ id: 'k1', to: 'picker', ...textSlide('') }] };
  const ed = await editorWith(
    'the editor',
    gameOf('Editing', [
      ['Memes', [tile('q1', 'Pick a box', KEPT, toCard), tile('q2', 'Which dog says wow?', 'Doge', { wager: true })]],
      ['Cheese', [tile('q3', 'Three', 'Brie'), slidesTile('s4', 'Draw a meme', { type: 'dailyDouble' })]],
    ]),
  );
  await showChecklist(ed);
  const dlgIn = (/** @type {import('playwright-core').Page} */ page) => page.getByRole('dialog', { name: 'Edit clue' });
  /** A tile on the board page. @param {import('playwright-core').Page} page @param {number} cat @param {number} row */
  const editTile = (page, cat, row) => page.locator(`.grid [data-tile="${cat},${row}"]`);
  /** The last step is this one. @param {import('playwright-core').Page} page @param {string} words */
  const lastStep = async (page, words) => {
    const title = () => page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).first().getAttribute('title');
    await until(async () => ((await title()) ?? '').startsWith(`Undo: ${words}`), { what: `the step “${words}”` });
    assert(true, `one step: “${words}”`);
  };
  const dlg = dlgIn(ed);
  const typeBox = dlg.getByRole('combobox', { name: /^Type/ });
  const answerTab = dlg.getByRole('tab', { name: /^Answer/ });
  const answerBox = dlg.locator('[data-field="a"]');
  const hint = dlg.locator('[data-slides-hint]');
  const says7 = async () => (await hint.innerText()).replace(/\s+/g, ' ').trim();
  const LINE = '📽️ Just slides: no answer slide. After the last slide, Next (N) goes back to the board.';
  const KEPT_LINE = 'Its answer slide is kept: pick another Type to get it back.';
  /** The checklist's words, those of its lines' tooltips too, and how many of its lines offer ⧉ Same as the answer. */
  const checklist = async () => {
    const lines = await ed.locator('#checklist-lines .problem').evaluateAll((ls) => ls.map((l) => `${l.textContent} ${l.getAttribute('title') ?? ''}`));
    return { words: lines.join(' | ').replace(/\s+/g, ' '), same: await ed.locator('#checklist-lines [data-checklist-same]').count() };
  };

  await editTile(ed, 0, 0).click();
  await dlg.waitFor();
  assertEq(
    (await typeBox.locator('option').allInnerTexts()).map((t) => t.trim()),
    ['Standard', '⭐ Daily Double', '🎡 Wheel', '🎲 Dice', '🤝 Partner clue', '💰 Everyone wagers', '📽️ Just slides'],
    'the Type box’s kinds, 📽️ Just slides last',
  );
  assertEq(await dlg.getByText('No answer').count(), 0, 'and there’s no No answer tick');
  await until(async () => (await checklist()).same === 1, { what: 'the checklist’s ⧉ beside the Standard tile’s empty card' });
  await answerTab.click();
  await typeBox.selectOption({ label: '📽️ Just slides' });
  await toastsIn(ed, { hasText: 'The answer slide is kept, not shown: pick another Type to get it back' }).waitFor();
  await lastStep(ed, 'Made Memes $200 a Just slides tile');
  assertEq([await answerTab.count(), await answerBox.count()], [0, 0], 'picked on a tile with an answer, from its Answer tab: no Answer tab nor box is left');
  const slideTab = dlg.getByRole('tab', { name: 'Slide', exact: true });
  assertEq(await slideTab.getAttribute('aria-selected'), 'true', 'its first slide opens instead, its tab called Slide');
  const textBox = dlg.locator('[data-field="q"]');
  assertEq(
    [(await dlg.locator('label', { has: ed.locator('[data-field="q"]') }).innerText()).trim().split('\n')[0].trim(), await textBox.inputValue()],
    ['Text', 'Pick a box'],
    'and its box Text',
  );
  assertEq(await says7(), `${LINE} ${KEPT_LINE}`, 'the line says how it plays, and that its answer is kept (this game has no phone buzzers: no word about U)');

  // The boxes fill their row: no empty column where the Answer was.
  const boxes = () =>
    dlg.locator('.quick').evaluate((q) => {
      const right = q.getBoundingClientRect().right;
      const fields = [...q.children].map((f) => f.getBoundingClientRect());
      const rows = [...new Set(fields.map((f) => Math.round(f.bottom)))];
      return {
        fields: fields.length,
        rows: rows.length,
        gaps: rows.map((b) => Math.round(right - Math.max(...fields.filter((f) => Math.round(f.bottom) === b).map((f) => f.right)))),
      };
    });
  const cardTab = dlg.getByRole('tab', { name: /^🤫/ });
  /** At a narrow window and a wide one, the `n` boxes leave no gap at the end of a row. @param {number} n @param {string} which */
  const boxesFill = async (n, which) => {
    for (const width of [860, 1400]) {
      await ed.setViewportSize({ width, height: 900 });
      const got = await boxes();
      assertEq(
        [got.fields, got.rows, Math.max(...got.gaps)],
        [n, width > 900 ? 1 : n, 0],
        `${width} wide, ${which}: its boxes fill their row, no empty column`,
      );
    }
  };
  await boxesFill(3, 'with a card (Text, the card’s words, Host notes)');

  // Its card's tab is reached by the keys, and is the last one.
  await slideTab.click();
  const onCard = async () => (await cardTab.getAttribute('aria-selected')) === 'true';
  await ed.keyboard.press('ArrowRight');
  await until(onCard, { what: '→ on the card' });
  await ed.keyboard.press('ArrowRight');
  await ed.keyboard.press('End');
  assert(await onCard(), '→ goes on to its 🤫 card and stops there, as End does');
  await ed.keyboard.press('Home');
  await until(async () => (await slideTab.getAttribute('aria-selected')) === 'true');
  await ed.keyboard.press('End');
  await until(onCard, { what: 'End on the card' });
  assertEq(await dlg.getByRole('button', { name: '⧉ Same as the answer' }).count(), 0, 'its empty card has no ⧉ Same as the answer');
  await slideTab.click();

  // The checklist: no ⧉ on its empty card, and its empty slide isn't a question.
  await textBox.fill('');
  await until(async () => (await checklist()).words.includes('Round one: 1 tile with nothing on its slide'), {
    what: 'the checklist’s words for its empty slide',
  });
  const listed = await checklist();
  assert(!listed.words.includes('no question') && listed.same === 0, `never “no question”, and no ⧉ for its empty card (${listed.words})`);
  await textBox.fill('Pick a box');
  await textBox.press('Tab');
  await until(async () => !(await checklist()).words.includes('nothing on its slide'));

  // ✍: greyed and unticked here, its tick and choices kept for another Type. Then back by Undo and Redo.
  const everyone = dlg.getByRole('checkbox', { name: /^✍ Everyone answers/ });
  const everyoneNow = async () => [await everyone.isChecked(), await everyone.isEnabled(), await choicesBox.count()];
  const choicesBox = dlg.getByRole('button', { name: 'Take the choices off' });
  assertEq(await everyoneNow(), [false, false, 0], '✍ Everyone answers is greyed on a Just slides tile');
  const why = (await dlg.locator('label', { hasText: '✍ Everyone answers' }).getAttribute('title')) ?? '';
  assert(why.includes('there’s no answer to judge the typed ones against') && why.includes('A Standard tile has it'), `and its tooltip says why (${why})`);
  await typeBox.selectOption({ label: 'Standard' });
  await answerTab.waitFor();
  await everyone.check();
  await dlg.getByRole('button', { name: '＋ Multiple choice' }).click();
  await choicesBox.waitFor();
  await typeBox.selectOption({ label: '📽️ Just slides' });
  await hint.waitFor();
  assertEq(await everyoneNow(), [false, false, 0], 'ticked on a Standard tile made Just slides: greyed and unticked, and no choices');
  assertEq(await says7(), `${LINE} ${KEPT_LINE}`, 'and the line says nothing of typing');
  await typeBox.selectOption({ label: 'Standard' });
  await answerTab.waitFor();
  assertEq(await everyoneNow(), [true, true, 1], 'Standard again: its tick is back, and its choices');
  await choicesBox.click();
  await everyone.uncheck();
  await typeBox.selectOption({ label: '📽️ Just slides' });
  await hint.waitFor();
  await typeBox.selectOption({ label: 'Standard' });
  await answerTab.waitFor();
  assertEq([await answerBox.inputValue(), await hint.count()], [KEPT, 0], 'Standard brings the Answer tab and box back, with their words');
  await dlg.getByRole('tab').first().click();
  await ed.keyboard.press('Control+z');
  await hint.waitFor();
  assertEq([await answerTab.count(), await typeBox.inputValue()], [0, 'slides'], 'Ctrl+Z makes it Just slides again');
  await slideTab.click();
  await ed.keyboard.press('Control+y');
  await answerTab.waitFor();
  assertEq(await typeBox.inputValue(), 'standard', 'and Ctrl+Y Standard');
  /** @param {import('playwright-core').Page} page */
  const closeTile = async (page) => {
    await dlgIn(page).getByRole('button', { name: /^Done/ }).click();
    await dlgIn(page).waitFor({ state: 'detached' });
  };
  await closeTile(ed);

  const withRoom = await editorWith('phone buzzers on', gameOf('Phones on', [['Memes', [slidesTile('s0', 'Draw a meme')]]], { settings: { buzzer: true } }));
  await editTile(withRoom, 0, 0).click();
  const roomHint = dlgIn(withRoom).locator('[data-slides-hint]');
  await roomHint.waitFor();
  assertEq(
    (await roomHint.innerText()).replace(/\s+/g, ' ').trim(),
    `${LINE} Phone buzzers stay off until you press U. ${KEPT_LINE}`,
    'a game with phone buzzers: the line says they stay off until U',
  );
  await withRoom.context().close();

  // =====================================================================================================================
  section('The board page: 📽️, no red No answer, and Make it a… 📽️ Just slides');
  /** What a tile says on the board page: its spoken label, its badges and words. @param {number} cat @param {number} row */
  const onBoard = async (cat, row) => ({
    label: (await editTile(ed, cat, row).getAttribute('aria-label')) ?? '',
    words: (await editTile(ed, cat, row).innerText()).replace(/\s+/g, ' '),
    badge: await editTile(ed, cat, row).locator('[title="Just slides: its slides alone, no answer to reveal"]').count(),
  });
  /** ✍ Everyone answers in the open menu, as it reads, and its tooltip. */
  const typedLine = async () => {
    const line = openMenu(ed).getByRole('menuitem', { name: /✍ Everyone answers/ });
    return { says: (await menuLines(ed)).find((l) => l.includes('✍ Everyone answers')), why: (await line.getAttribute('title')) ?? '' };
  };
  /** The ticked kinds in a tile's menu (it's left open). @param {number} cat @param {number} row */
  const ticked = async (cat, row) => {
    await editTile(ed, cat, row).click({ button: 'right' });
    const lines = await menuLines(ed);
    const from = lines.indexOf('# Make it a…') + 1;
    return lines.slice(from, from + 7).filter((l) => l.startsWith('✓'));
  };
  /** Press a line of the open menu. @param {string} name */
  const pick = async (name) => {
    await openMenu(ed).getByRole('menuitem', { name, exact: true }).click();
    await openMenu(ed).waitFor({ state: 'detached' });
  };
  assertEq(await ticked(0, 0), ['✓ Standard'], 'the Standard tile’s menu: one kind ticked');
  await pick('✍ Everyone answers');
  await lastStep(ed, 'Made Memes $200 ✍ Everyone answers');
  await ticked(0, 0);
  assertEq((await typedLine()).says, '✓ ✍ Everyone answers', 'and ✍ Everyone answers, once it is');
  await pick('📽️ Just slides');
  await lastStep(ed, 'Made Memes $200 a Just slides tile');
  assertEq(await dlg.count(), 0, 'Make it a… 📽️ Just slides doesn’t open the tile');
  const now = await onBoard(0, 0);
  assert(
    now.badge === 1 && now.label.includes(', just slides') && !/no answer|✍|everyone answers/i.test(now.words + now.label),
    `it wears 📽️, said too, with no No answer and no ✍ (${now.label})`,
  );
  assertEq(await ticked(0, 0), ['✓ 📽️ Just slides'], 'its menu ticks Just slides alone');
  const off = await typedLine();
  assert(
    off.says === '✍ Everyone answers (off)' && off.why.includes('no answer to judge the typed ones against'),
    `and ✍ Everyone answers is greyed, not ticked, with why (${off.why})`,
  );
  await pick('Standard');
  await lastStep(ed, 'Made Memes $200 a standard tile');
  await ticked(0, 0);
  assertEq((await typedLine()).says, '✓ ✍ Everyone answers', 'Standard again, its ✍ tick is back');
  await pick('✓ ✍ Everyone answers');
  assertEq((await onBoard(0, 0)).badge, 0, 'Standard takes it off');
  assertEq(await ticked(0, 1), ['✓ 💰 Everyone wagers'], 'a 💰 tile’s menu');
  await pick('📽️ Just slides');
  await lastStep(ed, 'Made Memes $400 a Just slides tile');
  assertEq(await ticked(0, 1), ['✓ 📽️ Just slides'], 'made Just slides it’s no longer 💰');
  await ed.keyboard.press('Escape');
  await openMenu(ed).waitFor({ state: 'detached' });

  // =====================================================================================================================
  section('An older Daily Double ticked No answer in the editor: it says so, and can have its answer step back');
  const was = await onBoard(1, 1);
  assert(
    was.words.includes('No answer step') && was.label.endsWith(', no answer step') && was.badge === 0,
    `on the board page: No answer step, no 📽️ (${was.label})`,
  );
  await editTile(ed, 1, 1).click();
  await dlg.waitFor();
  assertEq(await typeBox.inputValue(), 'dailyDouble', 'its Type box says ⭐ Daily Double');
  const older = dlg.locator('[data-older-hint]');
  assert(
    (await older.innerText())
      .replace(/\s+/g, ' ')
      .startsWith(
        'This ⭐ Daily Double was ticked No answer in an earlier version: it has no answer step, and Next after its last slide goes back to the board.',
      ),
    'a line says what it is',
  );
  assertEq([await answerTab.count(), await answerBox.count()], [0, 0], 'it has no Answer tab nor box');
  await boxesFill(2, 'with no card (Text, Host notes)');
  await older.locator('[data-answer-step]').click();
  await answerTab.waitFor();
  await lastStep(ed, 'Gave Cheese $400 an answer step');
  assertEq(
    [await answerBox.inputValue(), await older.count(), await typeBox.inputValue()],
    [KEPT, 0, 'dailyDouble'],
    '＋ Give it an answer step brings the Answer back, with its words, still a Daily Double',
  );
  await closeTile(ed);
  await ed.context().close();

  const turned = await editorWith('an older one’s Type', gameOf('Older type', [['Memes', [slidesTile('s0', 'Draw a meme', { type: 'dailyDouble' })]]]));
  await editTile(turned, 0, 0).click();
  await dlgIn(turned).getByRole('combobox', { name: /^Type/ }).selectOption({ label: '🎡 Wheel' });
  await toastsIn(turned, { hasText: 'Memes $200 has an answer step again' }).waitFor();
  await dlgIn(turned)
    .getByRole('tab', { name: /^Answer/ })
    .waitFor();
  assert(true, 'given another Type it has an answer step again, and a toast says so');
  await turned.context().close();

  // =====================================================================================================================
  section('One tile from its maker’s first click: Just slides, its value hidden, and cards that give tokens');
  const MARIO = 'Mariozq';
  const PEACH = 'Peachzq';
  const TICKETS = 'Ticketzq';
  /** The answer typed while it was still a Standard tile. */
  const TYPED_ANSWER = 'Wombatzq';
  /** @param {string} id @param {string} name @param {object} more */
  const token = (id, name, more) => ({ id, name, type: 'number', min: 0, start: 0, color: '#e6194b', audience: 'sheet', onPlates: true, ...more });
  const walkGame = {
    ...gameOf(
      'The walk',
      [['Memes', [slidesTile('s0', 'An earlier tile'), tile('q2', 'Which dog says wow?', 'Doge'), { ...tile('walk', '', ''), answerSlide: textSlide('') }]]],
      { settings: { buzzer: true, buzzArm: 'open', picker: 'stay' } },
    ),
    statFields: [token('peach', PEACH, { unique: true, icon: 'm_peach' }), token('tix', TICKETS, { symbol: '🎟' })],
    media: [{ id: 'm_peach', name: 'peach.png', mime: 'image/png', size: 1, kind: 'image' }],
  };
  const walk = await editorWith('the walk', walkGame, { m_peach: png(240, 120, 180, 200, 200) });
  const made = dlgIn(walk);
  const openTile = async (/** @type {number} */ row) => {
    await editTile(walk, 0, row).click();
    await made.waitFor();
  };
  // (Its answer typed first, on the Standard tile it still is.)
  await openTile(2);
  await made.locator('[data-field="a"]').fill(TYPED_ANSWER);
  await closeTile(walk);
  await editTile(walk, 0, 2).click({ button: 'right' });
  await openMenu(walk).getByRole('menuitem', { name: '📽️ Just slides', exact: true }).click();
  await lastStep(walk, 'Made Memes $600 a Just slides tile');

  await openTile(2);
  assertEq(
    [await made.getByRole('combobox', { name: /^Type/ }).inputValue(), await made.getByRole('tab', { name: 'Slide', exact: true }).count()],
    ['slides', 1],
    'opened, it is a Just slides tile with one tab, its Slide',
  );
  const valueBox = made.locator('label.field', { hasText: /^\s*Value/ }).locator('input[type=number]');
  await valueBox.fill('777');
  await made.getByRole('checkbox', { name: '🙈 Hidden in play', exact: true }).check();
  await made.locator('[data-field="tile-face"]').fill('Mystery');
  await made.locator('[data-field="q"]').fill('Pick a card');

  /** An item picked in Layers, by the words of its row. @param {string} words */
  const pickLayer = async (words) => {
    const row = made.locator('[data-layer] button.name', { hasText: words });
    await row.click();
    await until(async () => (await row.getAttribute('aria-pressed')) === 'true', { what: `“${words}” picked in Layers` });
  };
  /** A picture from a file put on the slide, and picked. @param {string} name @param {Buffer} file */
  const addPicture = async (name, file) => {
    await made.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
    const [chooser] = await Promise.all([walk.waitForEvent('filechooser'), walk.getByRole('button', { name: '⬆ Upload image file…' }).click()]);
    await chooser.setFiles({ name, mimeType: 'image/png', buffer: file });
    await pickLayer(name);
  };
  const coverBox = made.getByRole('combobox', { name: '🙈 Hidden in play' });
  const coverIt = () => coverBox.selectOption({ label: 'Under a numbered card' });
  const givesBox = made.locator('[data-prize-settings]').getByRole('combobox', { name: 'Prize', exact: true });
  /** Every 💠 badge on the slide, in the slide's order. @param {string[]} want @param {string} msg */
  const givesAre = async (want, msg) => {
    await until(async () => String(await made.locator('.gives-badge').allInnerTexts()) === String(want), { what: `the badges ${want.join(', ')}` });
    assert(true, msg);
  };
  await addPicture('wall.png', png(40, 40, 90, 320, 180));
  await addPicture('plumber.png', png(200, 30, 30, 240, 240));
  await coverIt();
  await givesBox.selectOption({ label: '＋ New token from this picture…' });
  await made.locator('[data-token-name]').getByRole('textbox', { name: 'Name', exact: true }).fill(MARIO);
  await made.locator('[data-token-name]').getByRole('button', { name: '＋ Make token' }).click();
  await givesAre([`💠 ${MARIO}`], 'picture 1, under a card, gives a token made from it');
  await made.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await openMenu(walk).getByRole('menuitem', { name: PEACH, exact: true }).click();
  await givesAre([`💠 ${MARIO}`, `💠 ${PEACH}`], '💠 Tokens ▾: Peach’s picture is there, already set to give it');
  await pickLayer(PEACH);
  await coverIt();
  await made.getByRole('button', { name: '🅣 Text', exact: true }).click();
  await inspectorIn(made).getByPlaceholder('Type here…').fill('Two of these');
  await pickLayer('Two of these');
  await givesBox.selectOption({ label: `🎟 ${TICKETS}` });
  const howMany = made.locator('[data-prize-settings]').getByRole('spinbutton', { name: 'How many' });
  await howMany.fill('2');
  await howMany.press('Tab');
  await coverIt();
  await addPicture('dud.png', png(90, 90, 90, 200, 200));
  await coverIt();
  await givesAre([`💠 ${MARIO}`, `💠 ${PEACH}`, `💠 2 🎟 ${TICKETS}`], 'a text box gives two tickets, and the last picture nothing');
  await until(async () => (await made.locator('.cover-badge').count()) === 4, { what: 'four cards on the slide' });
  await closeTile(walk);
  assertEq(
    [
      await editTile(walk, 0, 2).locator('[data-value-hidden]').count(),
      await editTile(walk, 0, 2).locator('[title="Just slides: its slides alone, no answer to reveal"]').count(),
    ],
    [1, 1],
    'on the board page it wears 🙈 and 📽️',
  );
  // (The tile before it gives Mario too: Bob is to hold it by the time this one is opened.)
  await openTile(0);
  await made.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await openMenu(walk).getByRole('menuitem', { name: MARIO, exact: true }).click();
  await givesAre([`💠 ${MARIO}`], 'an earlier tile gives Mario as well');
  await closeTile(walk);
  await walk.locator('nav[aria-label="Editor"]').getByText('✓ Ready to play').waitFor();
  assert(true, 'the checklist has nothing to say of it: it is finished without an answer');

  /**
   * Which of `wanted` the whole page says: its text, its tooltips and spoken names, its fields and their grey words, its
   * data- attributes. (Ids made at random are left out, and a number counts only whole: 777 in 17770 is nobody's value.)
   * @param {string[]} wanted
   */
  const heldIn = (wanted) =>
    walk.evaluate((all) => {
      /** @type {string[]} */
      const texts = [document.title];
      for (const e of document.querySelectorAll('*')) {
        if (e.matches('script, style')) continue;
        for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) texts.push(n.textContent ?? '');
        for (const a of e.attributes) if (/^(title|alt|placeholder|value|aria-.*|data-.*)$/.test(a.name)) texts.push(a.value);
        if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) texts.push(e.value);
      }
      const clean = texts.map((t) => t.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, ''));
      const whole = (/** @type {string} */ w) => new RegExp(`(?<![0-9])${w.replace(/[$]/g, '\\$&')}(?![0-9])`);
      return all.flatMap((w) => clean.filter((t) => whole(w).test(t)).map((t) => `${w}: “${t.replace(/\s+/g, ' ').trim().slice(0, 100)}”`));
    }, wanted);
  /** What the tile is worth in this show, as it would be written. */
  let worth = '777';
  /** The sweep: no value, no kept answer, and none of the tokens still `under` a card. @param {string} when @param {string[]} under */
  const swept = async (when, under) =>
    assertEq(await heldIn([worth, TYPED_ANSWER, ...under]), [], `${when}: nothing says ${['its value', 'its kept answer', ...under].join(', ')}`);
  const givesRow = hostPanelIn(walk).locator('[data-give-row]');
  /** The Give group, read on one line: who, then each prize. */
  const givesSay = async () => [
    ((await givesRow.locator('.nm').textContent()) ?? '').replace(/\s+/g, ' ').trim(),
    ...(await givesRow.locator('button').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()),
  ];
  /** The group comes to say this. @param {string[]} want @param {string} msg */
  const givesAt = async (want, msg) => {
    await until(async () => (await givesRow.count()) === 1 && String(await givesSay()) === String(want), { what: `the Give group: ${want.join(' ')}` });
    assert(true, msg);
  };
  const offered = (/** @type {string} */ name) => givesRow.locator('[data-give]', { hasText: name });
  const handed = (/** @type {string} */ name) => givesRow.locator('[data-given]', { hasText: name });
  const coverRow = hostPanelIn(walk).locator('[data-cover-row]');
  const turnCard = (/** @type {number} */ n) => coverRow.getByRole('button', { name: `Show ${n} to viewers`, exact: true }).click();
  /** What each card's button does now. */
  const cardsNow = () => coverRow.locator('button[data-cover]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  const COVERED = [1, 2, 3, 4].map((n) => `Show ${n} to viewers`);
  /** The last step in play is this one, whole. @param {string} words */
  const stepIs = async (words) => {
    const title = () => hostPanelIn(walk).getByRole('button', { name: /Undo/ }).first().getAttribute('title');
    await until(async () => ((await title()) ?? '').startsWith(`Undo: ${words} (`), { what: `the step “${words}”` });
    assert(true, `one step: “${words}”`);
  };
  const stageNow = async () => {
    const r = await stageBoxIn(walk).boundingBox();
    return r && [r.x, r.y, r.width, r.height].map(Math.round);
  };
  /** @type {Awaited<ReturnType<typeof stageNow>>} */
  let stageWas = null;
  const stageKept = async (/** @type {string} */ when) => assertEq(await stageNow(), stageWas, `${when}: the stage’s box is the same size`);
  const walked = tileIn(walk, 'walk');
  const valueSays = async () => ((await statusLineIn(walk).locator('[data-value-chip]').textContent()) ?? '').trim();
  /** Start the show: nobody starts on $0 (one of the values looked for), and Ann has the pick. */
  const startWalk = async () => {
    await openStartScores(walk);
    for (const i of [0, 1, 2]) {
      const score = walk.locator('.pregame .player input.score').nth(i);
      await score.fill(String((i + 1) * 100));
      await score.press('Tab');
    }
    await startNewGame(walk);
    await walked.waitFor();
    await walk.keyboard.press('p');
    await walk.keyboard.press('1');
    await statusLineIn(walk).getByText('Ann picks').waitFor();
  };

  // =====================================================================================================================
  section('That tile in a show, one window and two phones: its cards turned, its tokens given, worth 777 that nothing says');
  await pregame(walk);
  const [keySheet] = await Promise.all([
    walk.context().waitForEvent('page'),
    walk.locator('[data-answer-key]').getByRole('button', { name: '🖨 Answer key' }).click(),
  ]);
  await keySheet.waitForLoadState();
  const keyRow = (await keySheet.locator('tr', { hasText: 'Pick a card' }).innerText()).replace(/\s+/g, ' ');
  await keySheet.close();
  const inKey = [
    '$777',
    '📽️ Just slides',
    '🙈 Value hidden in play (tile shows “Mystery”)',
    `Card 1: gives ${MARIO}`,
    `Card 2: gives ${PEACH}`,
    `Card 3: gives 2 🎟 ${TICKETS}`,
    'Card 4: dud.png',
  ];
  assertEq(
    inKey.filter((w) => !keyRow.includes(w)),
    [],
    `the host’s 🖨 answer key has it all in the tile’s row (${keyRow})`,
  );
  assert(!keyRow.includes(TYPED_ANSWER), 'but no answer: it plays none');
  await swept('before the start', [MARIO, PEACH, TICKETS]);
  const walkCode = await startRoomOn(walk.getByRole('region', { name: 'Phone buzzers' }));
  const annPhone = await phoneOf(walkCode, 'Ann');
  const bobPhone = await phoneOf(walkCode, 'Bob');
  await startWalk();
  assertEq((await walked.innerText()).trim(), 'Mystery', 'the board’s tile says Mystery');
  await walked.focus();
  await statusLineIn(walk).getByText('Enter opens Memes Mystery').waitFor();
  await walked.click({ button: 'right' });
  const boardMenu = await menuLines(walk);
  assert(boardMenu[0] === '# Memes Mystery' && boardMenu.includes('👁 Show value · V'), `its menu names it so, with 👁 Show value (${boardMenu.join(' | ')})`);
  await swept('the board, the tile’s menu open', [MARIO, PEACH, TICKETS]);
  await walk.keyboard.press('Escape');
  await openMenu(walk).waitFor({ state: 'detached' });

  // The tile before it: Mario to Bob.
  await tileIn(walk, 's0').click();
  await givesAt(['Give Ann:', MARIO], 'an earlier tile: Mario in plain sight, for Ann, who picked it');
  await walk.keyboard.press('2');
  await givesAt(['Give Bob:', MARIO], '2 picks Bob: for him');
  await offered(MARIO).click();
  await givesAt(['Give Bob:', `✓ ${MARIO} to Bob`], 'Bob has Mario');
  await walk.keyboard.press('Escape');
  await walked.waitFor();

  await walked.click();
  await until(async () => String(await cardsNow()) === String(COVERED), { what: 'four covered cards' });
  // (What was said of Mario a moment ago, to a screen reader, goes as the tile's own words come.)
  await until(async () => (await heldIn([MARIO])).length === 0, { what: 'Mario, Bob’s, named nowhere with the tile open' });
  stageWas = await stageNow();
  await swept('opened', [MARIO, PEACH, TICKETS]);
  assertEq(
    [await valueSays(), await givesRow.count(), await saysNow(walk)],
    ['Mystery', 0, '📽️ Just slides · what’s hidden: 🖨 answer key'],
    'its value is Mystery, and there is no Give group yet',
  );
  assertEq((await stageBoxIn(walk).locator('.caption').textContent()).replace(/\s+/g, ' ').trim(), 'Memes · Mystery', 'the caption says so too');
  assertEq((await buzzRow(walk).waits.innerText()).replace(/\s+/g, ' ').trim(), WAITS, 'the buzzers are off until U');
  await annPhone.locator('#clue-cap').getByText('Memes · Mystery', { exact: true }).waitFor();
  await says(annPhone, 'Get ready…');
  assert(await pass(annPhone).isHidden(), 'and phones: Memes · Mystery, Get ready…, no Pass');

  await turnCard(2);
  await givesAt(['Give Ann:', PEACH], 'card 2 turned, nobody picked: Peach is for Ann, who picked the tile');
  await swept('card 2 turned', [MARIO, TICKETS]);
  await stageKept('card 2 turned');
  await offered(PEACH).click();
  await givesAt(['Give Ann:', `✓ ${PEACH} to Ann`], 'one press: Peach to Ann');
  await stepIs(`${PEACH} to Ann`);
  await annPhone.locator('#sheet-btn').click();
  await annPhone.locator('#sheet-list').getByText(PEACH).waitFor();
  assert(true, 'her phone’s own sheet has it');
  await annPhone.keyboard.press('Escape');
  assertEq(await valueSays(), 'Mystery', 'a token is not points: the value is still hidden');
  await swept('Peach given', [MARIO, TICKETS]);

  await turnCard(1);
  await walk.keyboard.press('3');
  await givesAt(['Give Cat:', MARIO, `✓ ${PEACH} to Ann`], '3 picks Cat: card 1’s Mario is for her');
  await stays(annPhone, 'Get ready…', 'phones still wait');
  assertEq(await answeringOn(walk), 0, 'and nobody is answering on the stage: it’s only a pick');
  assertEq(await giveButtonIn(walk).getAttribute('aria-label'), '✔ Right Cat +?', 'the green button says +?');
  await swept('Cat picked', [TICKETS]);
  await offered(MARIO).click();
  await confirmStrip(walk).getByText(`Bob has ${MARIO}: move to Cat?`).waitFor();
  await swept('the strip’s question', [TICKETS]);
  await stageKept('the strip’s question');
  await answerAsk(confirmStrip(walk).getByRole('button', { name: 'Move', exact: true }));
  await givesAt(['Give Cat:', `✓ ${MARIO} to Cat`, `✓ ${PEACH} to Ann`], 'Move: Mario to Cat');
  await stepIs(`${MARIO} to Cat, from Bob`);

  // A slip. (A click soon after another on the same spot is the rest of a slow double-click: let that pass.)
  await sleep(1100);
  await handed(PEACH).click();
  await givesAt(['Give Cat:', `✓ ${MARIO} to Cat`, PEACH], 'its ✓ pressed, Peach is on offer again');
  await stepIs(`${PEACH} back from Ann`);
  await walk.keyboard.press('Control+z');
  await givesAt(['Give Cat:', `✓ ${MARIO} to Cat`, `✓ ${PEACH} to Ann`], 'and Ctrl+Z gives it to Ann again');
  await swept('a prize taken back and given again', [TICKETS]);

  await walk.keyboard.press('u');
  await says(annPhone, 'BUZZ!');
  await says(bobPhone, 'BUZZ!');
  assertEq(await pickedCount(walk), 0, 'U lets Cat’s pick go, and phones say BUZZ!');
  await stageKept('the buzzers open');
  await bobPhone.locator('#buzz').dispatchEvent('pointerdown');
  await says(bobPhone, "You're answering!");
  await givesAt(['Give Bob:', `✓ ${MARIO} to Cat`, `✓ ${PEACH} to Ann`], 'Bob buzzes: the group names him');
  await swept('Bob answering', [TICKETS]);
  await stageKept('Bob answering');

  // Worth 777, with Bob picked and given nothing: ▦ Done asks, and doesn't say how much.
  await walk.keyboard.press('n');
  await goOnCheck(walk, { ready: true }).waitFor();
  assert((await checkItem(walk, 'picked').innerText()).includes('Bob is picked and has no points for this tile yet.'), 'worth points, ▦ Done asks about Bob');
  assert((await quick(walk, '✔ Right').innerText()).replace(/\s+/g, ' ').includes('✔ Right Bob +? ▶ board'), 'its ✔ says +?');
  await swept('the Done check', [TICKETS]);
  await stageKept('the Done check');
  await notYet(walk).click();
  await goOnCheck(walk).waitFor({ state: 'detached' });
  await walk.keyboard.press('Shift+Escape');
  await walked.waitFor();
  assert(!(await played(walk, 'walk')), '↩ Put back (⇧Esc) is there after a give: the tile stays on the board');
  await swept('put back', [TICKETS]);

  // =====================================================================================================================
  section('The same tile worth nothing, in a new show: all covered and on offer again, and ▦ Done asks nothing');
  await hostPanelIn(walk).getByRole('button', { name: '🚪 Exit' }).click();
  await keepAndLeave(walk);
  await openTile(2);
  await valueBox.fill('0');
  await closeTile(walk);
  worth = '$0';
  await pregame(walk);
  await startWalk();
  assertEq((await walked.innerText()).trim(), 'Mystery', 'a new show: its value is hidden');
  await until(async () => (await heldIn([MARIO, PEACH])).length === 0, { what: 'nobody holding a token from the show before' });
  await swept('the board', [MARIO, PEACH, TICKETS]);
  await walked.click();
  await until(async () => String(await cardsNow()) === String(COVERED), { what: 'its cards covered again' });
  stageWas = await stageNow();
  assertEq([await valueSays(), await givesRow.count()], ['Mystery', 0], 'all four cards covered, and nothing to give yet');
  await swept('opened', [MARIO, PEACH, TICKETS]);
  await annPhone.locator('#clue-cap').getByText('Memes · Mystery', { exact: true }).waitFor();
  await turnCard(2);
  await givesAt(['Give Ann:', PEACH], 'card 2’s Peach is on offer again');
  await offered(PEACH).click();
  await givesAt(['Give Ann:', `✓ ${PEACH} to Ann`], 'given to Ann');
  await turnCard(1);
  await walk.keyboard.press('3');
  await givesAt(['Give Cat:', MARIO, `✓ ${PEACH} to Ann`], 'and Mario is for Cat');
  await swept('cards 1 and 2 turned', [TICKETS]);
  await offered(MARIO).click();
  await givesAt(['Give Cat:', `✓ ${MARIO} to Cat`, `✓ ${PEACH} to Ann`], 'who gets it with no question: nobody held it');
  await walk.keyboard.press('u');
  await says(bobPhone, 'BUZZ!');
  await bobPhone.locator('#buzz').dispatchEvent('pointerdown');
  await says(bobPhone, "You're answering!");
  await until(async () => (await pickedCount(walk)) === 1);
  assert(await until(() => flowIs(walk, '▦ Done ▶ board')), 'the blue button is ▦ Done ▶ board');
  await swept('Bob answering', [TICKETS]);
  await stageKept('Bob answering');
  await walk.keyboard.press('n');
  assert(await until(() => played(walk, 'walk')), 'N with Bob picked goes back to the board, the tile used');
  assertEq(await goOnCheck(walk).count(), 0, 'and nothing is asked: it is worth nothing');
  await swept('the board after it', [TICKETS]);
  /** A token on a player's plate. @param {string} id @param {string} name */
  const onPlateOf = (id, name) => stageBoxIn(walk).locator(`[data-player-id="${id}"] [data-plate-chip="token"]`, { hasText: name });
  await onPlateOf('p1', PEACH).waitFor();
  await onPlateOf('p3', MARIO).waitFor();
  assert(true, 'the tokens are on Ann’s plate and Cat’s');

  // (A played tile isn't one to press: only its menu is there.)
  await walked.click({ button: 'right', force: true });
  const after = await menuLines(walk);
  assert(
    after[0] === '# Memes Mystery' && after.includes('# No points given') && after.some((l) => l.includes(`${PEACH} to Ann`) && l.includes(`${MARIO} to Cat`)),
    `the played tile’s menu: Mystery, no points, and who got what (${after.join(' | ')})`,
  );
  await swept('the played tile’s menu', [TICKETS]);
  await walk.keyboard.press('Escape');
  await openMenu(walk).waitFor({ state: 'detached' });
  await statusLineIn(walk).getByRole('button', { name: '↶ Reopen Memes Mystery' }).click();
  await until(async () => String(await cardsNow()) === String(['Hide 1 again', 'Hide 2 again', 'Show 3 to viewers', 'Show 4 to viewers']), {
    what: 'the cards as they were',
  });
  assertEq(
    [await valueSays(), await handed(PEACH).count(), await handed(MARIO).count()],
    ['Mystery', 1, 1],
    '↶ Reopen opens it as it was: cards turned, prizes taken, its value hidden',
  );
  await swept('opened again', [TICKETS]);
  await walk.keyboard.press('Escape');
  await toastsIn(walk, { hasText: 'Memes Mystery used up · Ctrl+Z or ↶ Reopen opens it again' }).waitFor();
  assert(await until(() => played(walk, 'walk')), 'Esc uses it up, and the toast names it Mystery');
  await hostPanelIn(walk).getByRole('button', { name: '📜 Log' }).click();
  await logRowsIn(walk)
    .filter({ hasText: `${PEACH} to Ann` })
    .first()
    .waitFor();
  assertEq(
    (await logRowsIn(walk).allInnerTexts()).filter((r) => r.includes('$')),
    [],
    'the 📜 Log has no score line for it',
  );
  await swept('the 📜 Log', [TICKETS]);
  for (const p of [annPhone, bobPhone]) await p.context().close();
  await walk.context().close();

  // =====================================================================================================================
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll Just slides checks passed.');
} catch (e) {
  await failureShots('justslides', browser);
  throw e;
} finally {
  await browser.close();
  buzzer.stop();
}
