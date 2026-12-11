// @ts-check
// 📽️ Just slides tiles in a show and in the editor, end to end (docs/JUST-SLIDES-SPEC.md, area T): a tile that is its slides alone, with no
// answer step. The show in one window: N steps its slides and the blue button is ▦ Done ▶ board, R and a click on the
// last slide stay on it, the status line says what it is (with the answer key's link only while a card is covered), and
// the host panel holds nothing of the answer it keeps; ▦ Done asks about a picked player only when the tile is worth
// points. With the audience window open: the host's info box has no Answer,
// and the host's own board marks it 📽️. With phone buzzers (the real buzzer room, buzzer/ under `wrangler dev`, local;
// needs `npm ci` in buzzer/) its buzzers stay off until U, whatever Buzzers open says: the phones say "Get ready…" with
// no Pass, a number only picks a player (nobody is answering on stage or phones), 0 only lets go, there's no ↺ Reset, and
// a reload or opening it again has them off again; after U it's an ordinary buzz-in tile. A ✍ one has the phones' box to
// type in from the open, and worth nothing it's left with the answers not judged. An older Daily Double ticked No answer
// plays with no answer step too, and so does an older partner clue, whose box never says 👁 Reveal answer. Start's
// placement at random: on a board whose only free tiles are Just slides no Daily Double and no partner clue is placed,
// and the boxes' lines on the board page say there's room for none; with one Standard tile among them, the Daily Double
// goes on that one. In the editor: the Type box's last kind, in place of the No answer tick: picked on a tile with an
// answer there's no Answer tab or box, the tabs are Slide and the cards (reached by → and End), the boxes leave no empty
// column, a line says how it plays (by ✍, and by phone buzzers), a toast that the answer is kept, and the checklist
// offers no ⧉ on its empty card; Standard, Undo and Redo go between them. On the board page: 📽️ and no red No answer, and
// Make it a… each way. An older Daily Double says what it is, and gets its answer step back by its button or another Type.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardIn,
  boardTilesIn,
  checkItem,
  editorReady,
  failureShots,
  flowButton,
  flowIs,
  gameJson,
  giveButtonIn,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  menuLines,
  openGameFile,
  openMenu,
  playerRowsIn,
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
/** A page of its own with this game open in the editor. @param {string} name @param {ReturnType<typeof gameOf>} game */
async function editorWith(name, game) {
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

/** A game with phone buzzers: a Standard tile, a Just slides one and a ✍ Just slides one worth nothing. @param {string} title @param {'open' | 'host'} buzzArm */
const phonesGame = (title, buzzArm) =>
  gameOf(
    title,
    [
      ['Memes', [tile('q1', 'Which dog says wow?', 'Doge'), slidesTile('s0', 'Draw a meme')]],
      ['Cheese', [slidesTile('s3', 'Name a cheese', { everyone: true, value: 0 }), tile('q4', 'Which cheese has holes?', 'Emmental', { hideValue: true })]],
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
  section('Phone buzzers: off on a Just slides tile until U');
  /** @type {import('playwright-core').Page[]} */
  const phones = [];
  const buzzed = await roomShow('phones', phonesGame('Buzz', 'open'), async (code) => {
    for (const name of ['Ann', 'Bob']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const p = watch(await ctx.newPage(), name);
      await p.goto(`${buzzer.base}/${code}`);
      await p.locator('#seat-list button.seat', { hasText: name }).first().click();
      await p.locator('#me').getByText(name).waitFor();
      phones.push(p);
    }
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

  section('A ✍ Just slides tile: the phones type from the open, and worth nothing ▦ Done asks nothing');
  await tileIn(buzzed, 's3').click();
  const box = ann.getByLabel(/Your answer/);
  await box.waitFor();
  assertEq(await at.waits.count(), 0, 'nobody buzzes on it: no word about U');
  await box.fill('Gouda');
  await ann.getByRole('button', { name: 'Send answer' }).click();
  await ann.locator('#answer-state').getByText('📨 Sent').waitFor();
  await hostPanelIn(buzzed).locator('[data-answer-row]').first().waitFor();
  await until(async () => ((await stored(buzzed))?.session?.remote?.answers?.seats?.p1?.text ?? '') === 'Gouda', { what: 'Ann’s answer with the host' });
  await buzzed.keyboard.press('n');
  assert(await until(() => played(buzzed, 's3')), 'N goes back to the board with her answer not judged: it is worth nothing');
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

  // ✍: the phones' box. Then another Type, and back by Undo and Redo.
  const everyone = dlg.getByRole('checkbox', { name: /^✍ Everyone answers/ });
  await everyone.check();
  const TYPED = '✍ Phones get a box to type in as soon as the tile opens. It never locks: there is no answer to reveal.';
  await until(async () => (await says7()) === `${LINE} ${TYPED} ${KEPT_LINE}`, { what: 'the ✍ sentence' });
  await everyone.uncheck();
  await until(async () => (await says7()) === `${LINE} ${KEPT_LINE}`);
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
  await pick('📽️ Just slides');
  await lastStep(ed, 'Made Memes $200 a Just slides tile');
  assertEq(await dlg.count(), 0, 'Make it a… 📽️ Just slides doesn’t open the tile');
  const now = await onBoard(0, 0);
  assert(
    now.badge === 1 && now.label.includes(', just slides') && !/no answer/i.test(now.words + now.label),
    `it wears 📽️, said too, with no No answer (${now.label})`,
  );
  assertEq(await ticked(0, 0), ['✓ 📽️ Just slides'], 'its menu ticks Just slides alone');
  await pick('Standard');
  await lastStep(ed, 'Made Memes $200 a standard tile');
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
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('\nAll Just slides checks passed.');
} catch (e) {
  await failureShots('justslides', browser);
  throw e;
} finally {
  await browser.close();
  buzzer.stop();
}
