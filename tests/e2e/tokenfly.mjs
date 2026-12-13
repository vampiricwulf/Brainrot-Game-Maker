// @ts-check
// Tokens on the fly, in a show (docs/HOST-UX-SPEC.md 2.6): a plain Jeopardy game with no tokens at all. A player's
// right-click › ＋ Give a token… opens the 💠 New token box ("For Bob") in the 🏦 Bank's box on the tools row; made, the
// token is tonight's, on the plates, and the 🏦 chip is there from then on. Shift+B before then says where to go. A
// token made tonight has ✎ This token… on its menu (its box again: a rename, 🔒 Host only), and in one window a 🔒
// token's name answers "Pick another name", and so does a prize viewers haven't seen, in the New token box and in ✎ This
// token… alike. A tile's picture or words on the stage › 💠 Make it a token… (never on a
// covered one until it's shown): the box, its name empty for a picture whose file is "secret-boss.png", the picker gets
// it, it's on their plate, and the tile's 💠 Give row lists it as given; 💾 Keep for next time on its menu writes it
// into the editor's game, the picture giving it there. In one window an adventure's live ✎ Edit screen names no file.
// In an adventure, a picture or words with no name viewers see has the line (a hidden one has none): made a token, it
// stays on the map, as scenery, while an object with a name leaves it (Undo brings it back); in a board game, a
// space viewers see (the box starts with its picture or emoji and name; a hidden one has none), and a picture or words
// on the board. One window names no file, 🔒 token or screen nobody has stood on: the pre-game screen's player picture
// (from this computer), an adventure's object card (its Hide of an unnamed picture, a Show / Hide of an object on a
// screen nobody has stood on: "Hide an object (? (not visited))", in its toast and the Log too), the live ✎ Edit
// screen's button lists (👁 Show / 🙈 Hide, 🔊 Play a sound, 🚪 Go to a screen and Arrive at), a pile's token list,
// 💠 Tokens ▾ and the Font list, and a file dropped on the stage ("a picture"), with no toast naming one of the game's
// files.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  assertEq,
  boardIn,
  failureShots,
  launchChromium,
  logIn,
  menuLines,
  hostPanelIn,
  openGameFile,
  openMenu,
  packGame,
  png,
  section,
  sleep,
  stageBoxIn,
  stored,
  toastsIn,
  toolsRowIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
/** @type {import('playwright-core').Page} */
let page = await fresh();
/** A page in a context of its own (a show left open has nothing to say to the next one). */
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
}

const plates = () => stageBoxIn(page).locator('button[data-player-id]');
const plate = (/** @type {string} */ id) => stageBoxIn(page).locator(`button[data-player-id="${id}"]`);
const chip = () => toolsRowIn(page).locator('[data-bank-chip]');
const box = () => toolsRowIn(page).getByRole('dialog', { name: 'Bank' });
const tokenBox = () => box().locator('[data-token-box]');
const nameBox = () => tokenBox().getByRole('textbox', { name: 'Name', exact: true });
const words = async (/** @type {import('playwright-core').Locator} */ l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
/** The newest toast's words, once one says something. */
const toasted = async () => (await until(async () => (await toastsIn(page).count()) && (await words(toastsIn(page).last())), { what: 'a toast' })) || '';
/** How many of token `f` player `p` holds, as the show has saved it. */
const holds = async (/** @type {string} */ p, /** @type {string} */ f, /** @type {number} */ n) =>
  until(async () => Number((await stored(page))?.session?.stats?.[p]?.[f] ?? 0) === n, { what: `${p} holding ${n} of ${f}` });
/** Tonight's tokens, as the show has saved them. */
const madeUp = async () => /** @type {any[]} */ ((await stored(page))?.session?.madeUp ?? []);

/** The pictures the first tile's question shows: a boss in plain sight (its file "secret-boss.png") and one covered. */
const PICS = { m_boss: png(200, 40, 40), m_hid: png(40, 200, 40) };
/** Pictures of bytes of their own (none of the game's), so a name they're given could show. */
const OWN = { scenery: png(40, 40, 200), drop: png(200, 200, 40) };
/** A picture on a slide, as a game file has it. */
const picture = (/** @type {string} */ id, /** @type {string} */ media, /** @type {number} */ x, more = {}) => ({
  id,
  kind: 'image',
  media,
  fit: 'contain',
  x,
  y: 300,
  w: 300,
  h: 300,
  rotation: 0,
  opacity: 1,
  zIndex: 2,
  ...more,
});
/** Words on a slide, as a game file has it. */
const words1 = (/** @type {string} */ id, /** @type {string} */ text, /** @type {number} */ x) => ({
  ...picture(id, '', x),
  kind: 'text',
  text,
  font: 'Georgia, serif',
  size: 40,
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

/**
 * The classic game, no tokens, three players, the first tile's question showing a boss picture, a covered one and the
 * words "Golden Banana", then ▶ Play and Start in one window, until its board shows. `crown`: the game has a token Crown,
 * a 💠 Prize on the second tile's slide (not shown yet).
 */
async function play({ crown = false } = {}) {
  if (page.url().startsWith('file:')) page = await fresh();
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await until(async () => (await stored(page, 'editorDraft'))?.rounds?.length === 2, { timeout: 10_000, every: 100 });
  const game = await stored(page, 'editorDraft');
  game.players = [
    { id: 'p1', name: 'Ann', color: '#e6194b' },
    { id: 'p2', name: 'Bob', color: '#3cb44b' },
    { id: 'p3', name: 'Cy', color: '#4363d8' },
  ];
  game.statFields = [];
  game.media = [
    ...(game.media ?? []),
    { id: 'm_boss', name: 'secret-boss.png', mime: 'image/png', size: PICS.m_boss.length, kind: 'image' },
    { id: 'm_hid', name: 'hidden-thing.png', mime: 'image/png', size: PICS.m_hid.length, kind: 'image' },
  ];
  const clue = game.rounds[0].categories[0].clues[0];
  clue.type = 'standard';
  delete clue.dailyDouble;
  clue.questionSlide.elements = [
    ...clue.questionSlide.elements.map((/** @type {any} */ e) => ({ ...e, y: 40, h: 200 })),
    picture('el_boss', 'm_boss', 100),
    picture('el_hid', 'm_hid', 600, { cover: { look: 'card' } }),
    words1('el_words', 'Golden Banana', 1100),
    // (A covered shape over the words' right side.)
    {
      ...picture('el_cov', '', 1300, { zIndex: 3, cover: { look: 'card' } }),
      kind: 'shape',
      shape: 'rect',
      fill: '#ffcc00',
      stroke: '#000000',
      strokeWidth: 0,
      radius: 0,
    },
  ];
  if (crown) {
    game.statFields = [{ id: 'crown', name: 'Crown', type: 'number', start: 0, min: 0, max: 1, audience: 'sheet', unique: true, onPlates: true }];
    const second = game.rounds[0].categories[0].clues[1];
    second.questionSlide.elements = [...second.questionSlide.elements, picture('el_crown', 'm_hid', 600, { gives: { token: 'crown' } })];
  }
  await openGameFile(page, { name: 'Plain.brainrot', mimeType: 'application/zip', buffer: await packGame(game, PICS) });
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await boardIn(stageBoxIn(page)).waitFor();
  await plates().first().waitFor();
}

/** A space of a board game, as a game file has it. */
const space = (/** @type {string} */ id, /** @type {string} */ name, /** @type {number} */ x, /** @type {string[]} */ next, more = {}) => ({
  id,
  name,
  x,
  y: 300,
  color: '#4363d8',
  next,
  ...more,
});
/**
 * A game of one round `round` (an adventure on the world below, or a board game), Ann, Bob and Cy, no tokens: its one
 * screen has a picture with no name or class (its file "secret-boss.png"), words with none ("Magic Lamp"), a hidden
 * picture with none ("hidden-thing.png") and an object named "Sword", then ▶ Play and Start in one window. `tweak`
 * changes the game first (with `files`, more files for it); `pregame` runs on the pre-game screen, one window picked.
 */
async function playRound(
  /** @type {object} */ round,
  /** @type {{ tweak?: (game: any) => void, files?: Record<string, Buffer>, pregame?: () => Promise<void> }} */ { tweak, files = {}, pregame } = {},
) {
  if (page.url().startsWith('file:')) page = await fresh();
  await page.goto(pathToFileURL(file).href);
  const game = {
    id: 'g_things',
    version: 2,
    title: 'Things',
    settings: {
      currencySymbol: '$',
      defaultTimerSeconds: 15,
      finalTimerSeconds: 30,
      rollOffDie: 20,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: [
      { id: 'p1', name: 'Ann', color: '#e6194b' },
      { id: 'p2', name: 'Bob', color: '#3cb44b' },
      { id: 'p3', name: 'Cy', color: '#4363d8' },
    ],
    rounds: [round],
    media: [
      { id: 'm_boss', name: 'secret-boss.png', mime: 'image/png', size: PICS.m_boss.length, kind: 'image' },
      { id: 'm_hid', name: 'hidden-thing.png', mime: 'image/png', size: PICS.m_hid.length, kind: 'image' },
    ],
    audio: {},
    theme: {},
    wheels: [],
    dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
    statFields: [],
    items: [],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Overworld',
            cols: 1,
            rows: 1,
            screens: [
              {
                id: 'sc_0',
                name: 'Field',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#553322' },
                  elements: [
                    picture('el_pic', 'm_boss', 100),
                    words1('el_txt', 'Magic Lamp', 1100),
                    picture('el_hid', 'm_hid', 1500, { secret: true }),
                    picture('el_obj', 'm_boss', 600, { y: 650, name: 'Sword' }),
                  ],
                },
              },
            ],
            visibility: 'full',
            showExits: true,
            revealNeighbors: true,
            diagonals: true,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  tweak?.(game);
  await openGameFile(page, { name: 'Things.brainrot', mimeType: 'application/zip', buffer: await packGame(game, { ...PICS, ...files }) });
  const anyway = page.getByRole('button', { name: 'Open anyway' });
  const opened = page.getByText(/^Opened “/);
  await anyway.or(opened).first().waitFor();
  if (await anyway.isVisible()) await anyway.click();
  await opened.waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await pregame?.();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await plates().first().or(stageBoxIn(page).locator('[data-player-id]').first()).first().waitFor();
}

/** A player's plate's right-click menu, then its line `label`. */
async function plateMenu(/** @type {string} */ id, /** @type {string} */ label) {
  await plate(id).click({ button: 'right' });
  await openMenu(page).waitFor();
  await openMenu(page).getByRole('menuitem', { name: label, exact: true }).click();
}

/** The open tile's slide's item `id` on the stage. */
const onStage = (/** @type {string} */ id) => stageBoxIn(page).locator(`.slide-area [data-el="${id}"]`).first();
/** The lines of the menu a right-click on `l` opens (then Esc). */
async function menuOn(/** @type {import('playwright-core').Locator} */ l) {
  await l.click({ button: 'right' });
  await openMenu(page).waitFor();
  return menuLines(page);
}

try {
  section('A game with no tokens: a tile’s picture on the stage › 💠 Make it a token…: the picker gets it, on their plate');
  await play();
  assert(!(await chip().count()), 'no 🏦 chip');
  await boardIn(stageBoxIn(page)).locator('.tile').first().click();
  await onStage('el_boss').waitFor();
  const coveredMenu = await menuOn(onStage('el_hid'));
  assert(!coveredMenu.includes('💠 Make it a token…'), `no line on a covered picture (${coveredMenu.join(' | ')})`);
  await page.keyboard.press('Escape');
  const bossMenu = await menuOn(onStage('el_boss'));
  assert(bossMenu.includes('💠 Make it a token…'), `a picture viewers see has it (${bossMenu.join(' | ')})`);
  const fly = openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' });
  assertEq(await fly.getAttribute('title'), 'A new token with this as its look, given to who you pick', 'nobody picked or selected: its hint says so');
  await fly.click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), '', 'its name starts empty (never the file’s, secret-boss)');
  assertEq(await words(box().locator('[data-token-for]')), 'For: pick who (1–9)', 'the box asks who');
  assert((await words(tokenBox())).includes('Look: this picture'), 'its look: this picture');
  assert(await tokenBox().getByRole('checkbox', { name: 'One of a kind' }).isChecked(), 'from a thing: one of a kind');
  // (The keys out of the name box: 2 picks Bob.)
  await tokenBox().locator('.head').click();
  await page.keyboard.press('2');
  await until(async () => (await words(box().locator('[data-token-for]'))) === 'For Bob', { what: 'For Bob' });
  assert(true, '2 picks Bob: “For Bob”');
  const picker = 'p2';
  const pickerName = 'Bob';
  await nameBox().fill('Boss');
  await nameBox().press('Enter');
  assertEq(await toasted(), `${pickerName} gets Boss (new, from a picture on the stage)`, 'Enter: the picker gets it');
  await chip().waitFor();
  assert(true, 'the 🏦 chip is there now');
  assert(await holds(picker, 'mu_1', 1), 'Bob has it');
  assertEq((await madeUp())[0]?.icon, 'm_boss', 'its picture is the token’s');
  await hostPanelIn(page)
    .locator('[data-given]', { hasText: `✓ Boss to ${pickerName}` })
    .waitFor();
  assert(true, 'the tile’s 💠 Give row lists it as given (its ✓ takes it back)');
  assert(await onStage('el_boss').isVisible(), 'the picture stays where it is');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });

  section('A covered picture has the line once it’s shown; words on the slide start its name');
  await menuOn(onStage('el_hid'));
  await openMenu(page).getByRole('menuitem', { name: '👁 Show to viewers' }).click();
  await until(
    async () => {
      const has = (await menuOn(onStage('el_hid'))).includes('💠 Make it a token…');
      if (!has) await page.keyboard.press('Escape');
      return has;
    },
    { what: 'the line on the shown picture' },
  );
  await page.keyboard.press('Escape');
  const wordsMenu = await menuOn(onStage('el_words'));
  assert(wordsMenu.includes('💠 Make it a token…'), `words on the slide have it too (${wordsMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Golden Banana', 'its words start its name');
  assert((await words(tokenBox())).includes('Look: its words'), 'its look: its words');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  // (Its cover where it lies over the words: the cover's line, not the words'.)
  const cover = stageBoxIn(page).locator('[data-uncover="el_cov"]');
  const coverBox = await cover.boundingBox();
  await cover.click({ button: 'right', position: { x: 5, y: (coverBox?.height ?? 20) / 2 } });
  await openMenu(page).waitFor();
  const coverMenu = await menuLines(page);
  assert(
    coverMenu.includes('👁 Show to viewers') && !coverMenu.some((l) => l.includes('Words on the slide') || l.includes('Make it a token')),
    `a covered shape over the words: its cover’s line (${coverMenu.join(' | ')})`,
  );
  await page.keyboard.press('Escape');

  section('One window, the 📜 Log over the panel: 💠 Make it a token… and ✎ This token… open no box unseen under it');
  await page.keyboard.press('l');
  await logIn(page).waitFor();
  await menuOn(onStage('el_boss'));
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await page.keyboard.press('l');
  await logIn(page).waitFor({ state: 'detached' });
  await sleep(200);
  assert(!(await box().count()), '💠 Make it a token…: no Bank box left open under the Log once it closes');
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await plate(picker).locator('[data-plate-chip="token"][data-token="mu_1"]').waitFor();
  assert(true, 'back on the board: on Bob’s plate (one of a kind, on the plates)');

  const bossChip = plate(picker).locator('[data-plate-chip="token"][data-token="mu_1"]');
  await page.keyboard.press('l');
  await logIn(page).waitFor();
  await menuOn(bossChip);
  await openMenu(page).getByRole('menuitem', { name: '✎ This token…' }).click();
  await page.keyboard.press('l');
  await logIn(page).waitFor({ state: 'detached' });
  await sleep(200);
  assert(!(await box().count()), '✎ This token… on a plate’s chip: none either');

  section('💾 Keep for next time: the token is in the editor’s game, and the picture gives it there');
  const keepMenu = await menuOn(bossChip);
  assert(keepMenu.includes('💾 Keep for next time'), `tonight’s token’s menu has 💾 Keep for next time (${keepMenu.join(' | ')})`);
  const keepLine = openMenu(page).getByRole('menuitem', { name: '💾 Keep for next time' });
  assertEq(await keepLine.getAttribute('title'), 'Write it into the game, as it is now', 'its hint');
  await keepLine.click();
  assertEq(await toasted(), 'Kept: “Boss” is in the game from now on', 'kept, said so');
  const keptGame = await until(
    async () => {
      const g = await stored(page, 'editorDraft');
      return g?.statFields?.some((/** @type {any} */ f) => f.name === 'Boss') ? g : null;
    },
    { what: 'Boss in the editor’s game' },
  );
  const boss = keptGame.statFields.find((/** @type {any} */ f) => f.name === 'Boss');
  assertEq([boss.icon, !!boss.unique], ['m_boss', true], 'as it is now: its picture, one of a kind');
  const keptEl = keptGame.rounds[0].categories[0].clues[0].questionSlide.elements.find((/** @type {any} */ e) => e.id === 'el_boss');
  assertEq(keptEl?.gives?.token, boss.id, 'the boss picture on its slide gives it next time');
  assert(!JSON.stringify(keptGame).includes('"mu_1"'), 'nobody holds it in the game (tonight’s id is nowhere in it)');
  const keptMenu = await menuOn(bossChip);
  assert(keptMenu.includes('✓ Kept for next time (off)'), `its line now reads ✓ Kept for next time, off (${keptMenu.join(' | ')})`);
  await page.keyboard.press('Escape');

  section('A game with no tokens: no 🏦 chip; Shift+B says where to go; a player’s menu has ＋ Give a token…');
  await play();
  assert(!(await chip().count()), 'no 🏦 chip');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Shift+B');
  assertEq(await toasted(), 'No tokens yet: right-click a player › ＋ Give a token…', 'Shift+B says where to make one');
  await plate('p2').click({ button: 'right' });
  const bobMenu = await menuLines(page);
  assert(bobMenu.includes('＋ Give a token…'), `Bob’s menu has ＋ Give a token… (${bobMenu.join(' | ')})`);
  const line = openMenu(page).getByRole('menuitem', { name: '＋ Give a token…' });
  assertEq(await line.getAttribute('title'), 'Make a token and give it to Bob', 'its hint, with no token in the game');
  await line.click();

  section('＋ Give a token…: the New token box, “For Bob”, in the Bank’s box; one window: no 🔒 tick');
  await tokenBox().waitFor();
  assertEq(await words(box().locator('[data-token-for]')), 'For Bob', 'it says who gets it');
  assertEq(await nameBox().inputValue(), '', 'its name starts empty');
  assert(await nameBox().evaluate((el) => el === document.activeElement), 'its name box has the keys');
  assert(!(await tokenBox().getByRole('checkbox', { name: '🔒 Host only' }).count()), 'one window: no 🔒 Host only tick…');
  assert((await words(tokenBox())).includes('🔒 Host only: from its menu afterwards'), '…but a line on where to set it');
  assert(await tokenBox().getByRole('checkbox', { name: 'On the plates' }).isChecked(), 'from a bare name: on the plates…');
  assert(!(await tokenBox().getByRole('checkbox', { name: 'One of a kind' }).isChecked()), '…and a count');
  await nameBox().fill('Mushroom');
  await tokenBox().getByRole('textbox', { name: 'Emoji' }).fill('🍄');
  await nameBox().press('Enter');
  assertEq(await toasted(), 'Bob gets 🍄 Mushroom (new)', 'Enter makes it: Bob gets it, said as its step');
  await holds('p2', 'mu_1', 1);
  assert(await until(async () => (await madeUp())[0]?.name === 'Mushroom'), 'a token for tonight (never written to the game)');
  await chip().waitFor();
  assert(true, 'the 🏦 chip is there now');
  await plate('p2').locator('[data-plate-chip="token"][data-token="mu_1"]').waitFor();
  assert(!(await plate('p1').locator('[data-token="mu_1"]').count()), 'on Bob’s plate, not on Ann’s (she holds none)');

  section('With a token in the game, ＋ Give a token… opens the Bank with that player picked');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  await plateMenu('p1', '＋ Give a token…');
  await box().waitFor();
  const picked = await box()
    .locator('[data-bank-name][aria-pressed="true"]')
    .evaluateAll((bs) => bs.map((b) => b.textContent?.trim()));
  assertEq(JSON.stringify(picked), '["Ann"]', 'Ann picked in the Bank');
  assert(!(await tokenBox().count()), 'no New token box: the Bank’s list');
  await box().locator('[data-bank-token="mu_1"] button').first().click();
  assertEq(await toasted(), 'Ann: Mushroom +1', 'a click on Mushroom gives Ann one');

  section('＋ New token… in the Bank; ✎ This token… renames tonight’s token, and can make it 🔒');
  await box().getByRole('button', { name: '＋ New token…' }).click();
  await nameBox().fill('mushroom');
  assertEq(await words(tokenBox().locator('[data-token-said]')), '“Mushroom” is a token already: this uses it', 'a name tonight has: it uses it');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await box().getByRole('button', { name: 'Mushroom: who has it' }).click();
  await openMenu(page).locator('.mrow', { hasText: 'Bob · 1' }).locator('button.rname').click();
  const menu = await menuLines(page);
  assert(menu.includes('✎ This token…'), `tonight’s token’s menu has ✎ This token… (${menu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '✎ This token…' }).click();
  await tokenBox().waitFor();
  assert((await words(tokenBox())).startsWith('✎ Mushroom'), 'its box, headed with its name');
  assertEq(await nameBox().inputValue(), 'Mushroom', 'its name in it');
  assertEq(await tokenBox().getByRole('textbox', { name: 'Emoji' }).inputValue(), '🍄', 'and its emoji');
  assertEq(await words(tokenBox().locator('[data-keep-token]')), '💾 Keep for next time', 'its box has 💾 Keep for next time too');
  await nameBox().fill('Shroom');
  await tokenBox().getByRole('button', { name: 'Save' }).click();
  assertEq(await toasted(), 'Rename tonight’s “Mushroom” to “Shroom”', 'Save: the rename, one step');
  assert(await until(async () => (await madeUp())[0]?.name === 'Shroom'), 'renamed');
  await box().getByRole('button', { name: 'Shroom: who has it' }).click();
  await openMenu(page).locator('.mrow', { hasText: 'Bob · 1' }).locator('button.rname').click();
  await openMenu(page).getByRole('menuitem', { name: '✎ This token…' }).click();
  await tokenBox().getByRole('checkbox', { name: '🔒 Host only' }).check();
  await tokenBox().getByRole('button', { name: 'Save' }).click();
  assertEq(await toasted(), 'A token changed', 'made 🔒: in one window its step says only “a token”');
  assert(await until(async () => (await madeUp())[0]?.audience === 'hidden'), 'it’s host only now');
  await until(async () => !(await plate('p2').locator('[data-token="mu_1"]').count()), { what: 'Shroom off the plates' });
  assert(true, 'and off the plates');
  await box().getByRole('button', { name: '＋ New token…' }).click();
  await nameBox().fill('shroom');
  assertEq(await words(tokenBox().locator('[data-token-said]')), 'Pick another name', 'one window: a 🔒 token’s name answers “Pick another name”');
  assert(await tokenBox().getByRole('button', { name: '＋ Make token' }).isDisabled(), 'its button off');
  await page.keyboard.press('Escape');

  section('One window: ✎ This token… renamed to a prize viewers haven’t seen answers “Pick another name”, never naming it');
  await play({ crown: true });
  await plateMenu('p2', '＋ Give a token…');
  await box().waitFor();
  await box().getByRole('button', { name: '＋ New token…' }).click();
  await nameBox().fill('crown');
  assertEq(await words(tokenBox().locator('[data-token-said]')), 'Pick another name', 'the New token box: the unseen prize’s name refused');
  await nameBox().fill('Mushroom');
  await nameBox().press('Enter');
  assertEq(await toasted(), 'Bob gets Mushroom (new)', 'Bob gets tonight’s Mushroom');
  await holds('p2', 'mu_1', 1);
  if (!(await box().count())) await plateMenu('p2', '＋ Give a token…');
  await box().getByRole('button', { name: 'Mushroom: who has it' }).click();
  await openMenu(page).locator('.mrow', { hasText: 'Bob · 1' }).locator('button.rname').click();
  await openMenu(page).getByRole('menuitem', { name: '✎ This token…' }).click();
  await tokenBox().waitFor();
  await nameBox().fill('crown');
  assertEq(await words(tokenBox().locator('[data-token-said]')), 'Pick another name', '✎ This token…: the same answer, not “Crown” is a token already');
  assert(await tokenBox().getByRole('button', { name: 'Save' }).isDisabled(), 'its Save off');
  await page.keyboard.press('Escape');

  section('One window, an adventure: ✎ Edit screen names no file (an unnamed picture’s layer, a hidden one’s)');
  await playRound({ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' });
  const thing = (/** @type {string} */ id) => stageBoxIn(page).locator(`[data-thing="${id}"]`);
  await thing('el_pic').waitFor();
  const fold = hostPanelIn(page).locator('[data-improvise-fold]');
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  await hostPanelIn(page).getByRole('button', { name: '✎ Edit screen' }).click();
  const liveEditor = page.getByRole('dialog', { name: / live$/ });
  await liveEditor.waitFor();
  await liveEditor
    .getByText(/Picture/)
    .first()
    .waitFor();
  const editorText = await liveEditor.innerText();
  assert(
    !/secret-boss|hidden-thing/.test(editorText) && !/secret-boss|hidden-thing/.test((await liveEditor.innerHTML()).replace(/src="[^"]*"/g, '')),
    `the live editor names neither picture’s file (${editorText.replace(/\s+/g, ' ').slice(0, 300)})`,
  );
  await liveEditor.getByRole('button', { name: 'Done' }).click();
  await liveEditor.waitFor({ state: 'detached' });

  section('One window, an adventure: ✎ Edit screen’s 🖼️ Picture stays unnamed scenery; a dialogue slide’s dialog names no file');
  const thingIds = async () =>
    stageBoxIn(page)
      .locator('[data-thing]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-thing') ?? ''));
  const thingsBefore = await thingIds();
  await hostPanelIn(page).getByRole('button', { name: '✎ Edit screen' }).click();
  await liveEditor.waitFor();
  const layerRows = () => liveEditor.locator('.layers [data-layer]');
  const rowsBefore = await layerRows().count();
  /** How many layers read Picture (an unnamed picture's, on stream). */
  const pictureRows = async () => (await layerRows().allInnerTexts()).filter((t) => /\bPicture\b/.test(t)).length;
  const picturesBefore = await pictureRows();
  const [screenChooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 5000 }),
    liveEditor.getByRole('button', { name: '🖼️ Picture' }).click(),
  ]);
  await screenChooser.setFiles({ name: 'secret-scenery.png', mimeType: 'image/png', buffer: OWN.scenery });
  await until(async () => (await layerRows().count()) === rowsBefore + 1, { what: 'the picture added' });
  assertEq(await pictureRows(), picturesBefore + 1, '🖼️ Picture: one from this computer, its layer reading Picture');
  assert(!/secret-boss|hidden-thing|secret-scenery/.test((await liveEditor.innerHTML()).replace(/src="[^"]*"/g, '')), 'the live editor names no file');
  await liveEditor.getByRole('button', { name: '🧙 Character' }).click();
  await liveEditor.getByRole('button', { name: '＋ Add dialogue slide' }).click();
  const dialogue = page.getByRole('dialog', { name: /^Dialogue slide for/ });
  await dialogue.waitFor();
  const dialoguePicture = dialogue.getByRole('button', { name: '🖼️ Picture' });
  assertEq(
    await dialoguePicture.getAttribute('title'),
    'Add a picture from this computer',
    'the dialogue slide’s 🖼️ Picture: from this computer, no picker listing the game’s files',
  );
  const dialogueRows = await dialogue.locator('.layers [data-layer]').count();
  const [dialogueChooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), dialoguePicture.click()]);
  await dialogueChooser.setFiles({ name: 'secret-dialogue.png', mimeType: 'image/png', buffer: PICS.m_hid });
  await until(async () => (await dialogue.locator('.layers [data-layer]').count()) === dialogueRows + 1, { what: 'the dialogue’s picture added' });
  const fileNamed = /secret-boss|hidden-thing|secret-scenery|secret-dialogue/;
  const dialogueText = await dialogue.innerText();
  assert(
    !fileNamed.test(dialogueText) && !fileNamed.test((await dialogue.innerHTML()).replace(/src="[^"]*"/g, '')),
    `the dialogue slide’s dialog names no file (${dialogueText.replace(/\s+/g, ' ').slice(0, 300)})`,
  );
  await dialogue.getByRole('button', { name: 'Done' }).click();
  await dialogue.waitFor({ state: 'detached' });
  assert(!fileNamed.test((await liveEditor.innerHTML()).replace(/src="[^"]*"/g, '')), 'nor does the live editor, the dialogue’s picture added');
  await liveEditor.getByRole('button', { name: 'Done' }).click();
  await liveEditor.waitFor({ state: 'detached' });
  await until(async () => (await thingIds()).length === thingsBefore.length + 1, { what: 'the new picture’s target' });
  const added = (await thingIds()).filter((id) => !thingsBefore.includes(id));
  assertEq(added.length, 1, 'the picture added is scenery viewers see (a thing’s target)');
  assertEq(await stageBoxIn(page).locator(`[data-object="${added[0]}"]`).count(), 0, 'not an object: it was given no name');
  await page.keyboard.press('Control+z');
  await until(async () => (await thingIds()).join() === thingsBefore.join(), { what: 'Ctrl+Z: the edit undone' });
  assert(true, 'Ctrl+Z takes the edit back');

  section('One window, an adventure: an unnamed picture or words viewers see › 💠 Make it a token…; a hidden one offers nothing');
  assert(!(await thing('el_hid').count()), 'a hidden picture has no target (nothing to offer)');
  const picMenu = await menuOn(thing('el_pic'));
  assert(picMenu.includes('💠 Make it a token…'), `an unnamed picture viewers see has the line (${picMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), '', 'its name starts empty (never the file’s, secret-boss)');
  assert((await words(tokenBox())).includes('Look: this picture'), 'its look: this picture');
  assert(await tokenBox().getByRole('checkbox', { name: 'One of a kind' }).isChecked(), 'one of a kind');
  await tokenBox().locator('.head').click();
  await page.keyboard.press('2');
  await until(async () => (await words(box().locator('[data-token-for]'))) === 'For Bob', { what: 'For Bob' });
  await nameBox().fill('Map');
  await nameBox().press('Enter');
  assertEq(await toasted(), 'Bob gets Map (new, from a picture on the stage)', 'Enter: Bob gets it');
  assert(await holds('p2', 'mu_1', 1), 'Bob has it');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  /** Object `id`'s state tonight on the adventure's world, as the show has saved it. */
  const objectState = async (/** @type {string} */ id) => /** @type {any} */ (Object.values((await stored(page))?.session?.worlds ?? {})[0])?.objects?.[id];
  assertEq((await objectState('el_pic'))?.taken, undefined, 'the picture is not taken: it stays on the map, as scenery');
  assertEq(await thing('el_pic').count(), 1, 'its target is still there');
  assert(await thing('el_pic').isVisible(), 'it stays on the map');
  const againMenu = await menuOn(thing('el_pic'));
  assert(againMenu.includes('💠 Make it a token…'), `it still has the line (${againMenu.join(' | ')})`);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  const txtMenu = await menuOn(thing('el_txt'));
  assert(txtMenu.includes('💠 Make it a token…'), `unnamed words viewers see have it too (${txtMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Magic Lamp', 'its words start its name');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });

  section('One window, an adventure: an object with a name made a token leaves the map; Ctrl+Z brings it back');
  const sword = stageBoxIn(page).locator('[data-object="el_obj"]');
  const swordMenu = await menuOn(sword);
  assert(swordMenu.includes('💠 Make it a token…'), `a named object viewers see has the line (${swordMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Sword', 'its name starts its name');
  await tokenBox().locator('.head').click();
  await page.keyboard.press('2');
  await until(async () => (await words(box().locator('[data-token-for]'))) === 'For Bob', { what: 'For Bob' });
  await nameBox().press('Enter');
  assertEq(await toasted(), 'Bob gets Sword (new, from a picture on the stage)', 'Enter: Bob gets it');
  assert(await holds('p2', 'mu_2', 1), 'Bob has it');
  await sword.waitFor({ state: 'detached' });
  assertEq((await objectState('el_obj'))?.taken, true, 'the object leaves the map, as a pile picked up does');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await sword.waitFor();
  assert(await holds('p2', 'mu_2', 0), 'Ctrl+Z: Bob no longer has it');
  assertEq((await objectState('el_obj'))?.taken, undefined, 'and the object is back on the map');

  section('One window, the pre-game screen: a player’s picture comes from this computer, and no toast names a file');
  /** What one window must never name: the game's files, a 🔒 token, a screen nobody has stood on and what's hidden on it. */
  const secretWords = /secret-boss|hidden-thing|secret-sound|zz-secret-font|secret-drop|Skeleton Key Secret|Dragon Lair|Hidden Treasure/;
  /** The page's HTML, its pictures' addresses left out (a picture's src isn't on stream as words). */
  const pageHtml = async () => (await page.locator('body').innerHTML()).replace(/src="[^"]*"/g, '');
  /** Every toast said since the page's toasts were last watched (watchToasts), as words: one put over by the next too. */
  const allToasts = async () =>
    page.evaluate(() => {
      const w = /** @type {any} */ (window);
      return (w.seenToasts ?? []).join(' | ');
    });
  /** Watch the page's toasts from now on (allToasts). */
  const watchToasts = () =>
    page.evaluate(() => {
      const w = /** @type {any} */ (window);
      w.seenToasts = [];
      w.toastWatch?.disconnect();
      const note = () => document.querySelectorAll('[data-toast]').forEach((t) => t.textContent?.trim() && w.seenToasts.push(t.textContent.trim()));
      w.toastWatch = new MutationObserver(note);
      w.toastWatch.observe(document.body, { subtree: true, childList: true, characterData: true });
    });
  /** A file named `name`, of bytes `bytes`, dropped on `l` the way one dragged from the desktop arrives. */
  async function dropFile(/** @type {import('playwright-core').Locator} */ l, /** @type {string} */ name, /** @type {Buffer} */ bytes) {
    const dt = await page.evaluateHandle(
      ([n, b64]) => {
        const d = new DataTransfer();
        d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n, { type: 'image/png' }));
        return d;
      },
      [name, bytes.toString('base64')],
    );
    await l.dispatchEvent('dragover', { dataTransfer: dt });
    await l.dispatchEvent('drop', { dataTransfer: dt });
  }
  const SOUND = Buffer.from('ID3 not really a sound, only bytes of its own '.repeat(8));
  /** A picture of bytes of its own on Dragon Lair, the screen nobody has stood on: "Lair Chest", its file "lair-chest-secret.png". */
  const CHEST = png(90, 30, 150);
  /** What the Seer's card must never name: the unvisited screen, what's on it, and its picture's file. */
  const lairWords = /Dragon Lair|Lair Chest|lair-chest-secret|Hidden Treasure/;
  await playRound(
    { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' },
    {
      files: { m_snd: SOUND, m_font: Buffer.from('not really a font'), m_chest: CHEST },
      tweak: (game) => {
        game.statFields = [
          { id: 'gem', name: 'Gem', type: 'number', start: 0, audience: 'sheet', display: 'counter' },
          { id: 'skey', name: 'Skeleton Key Secret', type: 'number', start: 0, audience: 'hidden', display: 'counter' },
        ];
        game.media.push(
          { id: 'm_snd', name: 'secret-sound.mp3', mime: 'audio/mpeg', size: SOUND.length, kind: 'audio' },
          { id: 'm_font', name: 'zz-secret-font.ttf', mime: 'font/ttf', size: 17, kind: 'font' },
          { id: 'm_chest', name: 'lair-chest-secret.png', mime: 'image/png', size: CHEST.length, kind: 'image' },
        );
        const map = game.worlds[0].maps[0];
        map.cols = 2;
        /** An object of words, as a game file has it. */
        const object = (/** @type {string} */ id, /** @type {string} */ text, /** @type {number} */ x, /** @type {object} */ more) => ({
          ...words1(id, text, x),
          y: 20,
          h: 200,
          ...more,
        });
        map.screens[0].slide.elements.push(
          object('el_npc', 'Guard', 300, {
            name: 'Guard',
            role: {
              class: 'npc',
              actions: [
                { id: 'a_hide', do: 'hide', object: 'el_pic' },
                { id: 'a_snd', do: 'sound', media: 'm_snd' },
              ],
            },
          }),
          object('el_door', '🚪', 900, {
            name: 'Doorway',
            role: { class: 'doorway', actions: [{ id: 'a_go', do: 'move', to: { map: 'm1', screen: 'sc_1' } }] },
          }),
          object('el_pile', '💠 Gem', 1500, { name: 'Gem pile', role: { class: 'item', item: 'gem', qty: 1 } }),
          // (Its Hide and Show aim at objects on Dragon Lair, as a character copied there from another screen keeps them.)
          object('el_seer', 'Seer', 1200, {
            y: 800,
            name: 'Seer',
            role: {
              class: 'npc',
              actions: [
                { id: 'a_hx', do: 'hide', object: 'el_chest' },
                { id: 'a_sx', do: 'reveal', object: 'el_tr' },
              ],
            },
          }),
        );
        map.screens.push({
          id: 'sc_1',
          name: 'Dragon Lair',
          col: 1,
          row: 0,
          slide: {
            background: { color: '#222222' },
            elements: [
              { ...words1('el_tr', 'Gold', 600), name: 'Hidden Treasure', secret: true },
              picture('el_chest', 'm_chest', 1000, { name: 'Lair Chest' }),
            ],
          },
        });
      },
      pregame: async () => {
        const avatar = page.getByRole('button', { name: 'Picture for Ann' });
        await watchToasts();
        const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), avatar.click()]);
        assert(true, 'Ann’s picture: from this computer, no picker listing the game’s pictures');
        // (The same bytes as the boss picture: the game's file is used, and no toast names it.)
        await chooser.setFiles({ name: 'ann.png', mimeType: 'image/png', buffer: PICS.m_boss });
        await avatar.locator('img').waitFor();
        await sleep(300);
        assert(!/secret-boss/.test(await allToasts()), `no toast names the game’s file (${await allToasts()})`);
        assert(!secretWords.test(await pageHtml()), 'nor does the page');
      },
    },
  );

  section('One window, an adventure: an object’s card and ✎ Edit screen’s button lists name no file, 🔒 token or unvisited screen');
  await stageBoxIn(page).locator('[data-object="el_npc"]').click();
  const guardCard = page.getByRole('dialog', { name: 'Object: Guard' });
  await guardCard.waitFor();
  const guardWords = await words(guardCard);
  assert(guardWords.includes('Hide Picture (Field)') && !secretWords.test(guardWords), `its Hide names the picture by what it is (${guardWords})`);
  await guardCard.getByRole('button', { name: 'Close' }).click();
  await guardCard.waitFor({ state: 'detached' });

  section('One window, an adventure: a Show / Hide aimed at an object on a screen nobody has stood on names neither');
  await stageBoxIn(page).locator('[data-object="el_seer"]').click();
  const seerCard = page.getByRole('dialog', { name: 'Object: Seer' });
  await seerCard.waitFor();
  const seerWords = await words(seerCard);
  assert(
    seerWords.includes('Hide an object (? (not visited))') && seerWords.includes('Show 🙈 Hidden object 1 (? (not visited))') && !lairWords.test(seerWords),
    `its Hide and Show name neither the screen nor what's on it (${seerWords})`,
  );
  assert(!lairWords.test((await seerCard.innerHTML()).replace(/src="[^"]*"/g, '')), 'nor does its HTML');
  await watchToasts();
  await seerCard.getByRole('button', { name: 'Hide an object (? (not visited))' }).click();
  await until(async () => (await allToasts()).length > 0, { what: 'its toast' });
  await sleep(300);
  assert(!lairWords.test(await allToasts()), `its toast names neither (${await allToasts()})`);
  assert(!lairWords.test(await pageHtml()), 'nor does the page (↶ Undo, the 📜 Log)');
  if (await seerCard.isVisible()) await seerCard.getByRole('button', { name: 'Close' }).click();
  await seerCard.waitFor({ state: 'detached' });
  const chestShown = async () => (await stored(page))?.session?.reveals?.['object:w1/el_chest'];
  assert(await until(async () => (await chestShown()) === false, { what: 'the chest hidden' }), 'the press hid the chest');
  await page.keyboard.press('Control+z');
  assert(await until(async () => (await chestShown()) === undefined, { what: 'the chest back' }), 'Ctrl+Z: the chest is back');
  assert(!lairWords.test(await allToasts()), `its Undid toast names neither (${await allToasts()})`);
  // (Its toasts gone, so the next section's toast is the newest.)
  await until(async () => (await toastsIn(page).count()) === 0, { what: 'the toasts gone', timeout: 20_000 });
  const fold2 = hostPanelIn(page).locator('[data-improvise-fold]');
  if ((await fold2.getAttribute('aria-expanded')) === 'false') await fold2.click();
  await hostPanelIn(page).getByRole('button', { name: '✎ Edit screen' }).click();
  const live = page.getByRole('dialog', { name: / live$/ });
  await live.waitFor();
  /** Selects layer `id` in the live editor. */
  const pickLayer = (/** @type {string} */ id) => live.locator(`.layers [data-layer="${id}"]`).click();
  /** The live editor's HTML, its pictures' addresses left out. */
  const liveHtml = async () => (await live.innerHTML()).replace(/src="[^"]*"/g, '');
  await pickLayer('el_npc');
  const target = live.locator('select[data-show-target]');
  await target.waitFor();
  const targets = await target.locator('option').allInnerTexts();
  assert(
    targets.includes('Picture') && !targets.some((t) => secretWords.test(t)),
    `👁 Show / 🙈 Hide’s list: the picture by what it is (${targets.join(' | ')})`,
  );
  const soundButton = live.getByRole('button', { name: '🔊 A sound file' });
  await soundButton.waitFor();
  assert(!secretWords.test(await liveHtml()), '🔊 Play a sound names no file');
  await watchToasts();
  const [soundChooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), soundButton.click()]);
  assert(true, '🔊 Play a sound’s button: a file from this computer, no picker listing the game’s sounds');
  // (The same bytes as the game's sound: that one is used, and no toast names it.)
  await soundChooser.setFiles({ name: 'other.mp3', mimeType: 'audio/mpeg', buffer: SOUND });
  await sleep(500);
  assert(!secretWords.test(await allToasts()), `no toast names a file (${await allToasts()})`);
  assert(!secretWords.test(await liveHtml()), 'nor does the editor');

  await pickLayer('el_door');
  const leadsTo = live.getByRole('combobox', { name: 'Leads to: screen' });
  await leadsTo.waitFor();
  const screens = await leadsTo.locator('option').allInnerTexts();
  assert(
    screens.includes('? (not visited) 2') && !screens.includes('Dragon Lair'),
    `🚪 Go to a screen: one nobody has stood on unnamed (${screens.join(' | ')})`,
  );
  const arrive = await live.getByRole('combobox', { name: 'Arrive at' }).locator('option').allInnerTexts();
  assert(!arrive.some((t) => secretWords.test(t)), `Arrive at names nothing hidden there (${arrive.join(' | ')})`);
  assert(!secretWords.test(await liveHtml()), 'nor does the editor');

  await pickLayer('el_pile');
  const pileTokens = await live.getByRole('combobox', { name: 'Token', exact: true }).locator('option').allInnerTexts();
  assert(pileTokens.includes('Gem') && pileTokens.some((t) => t.startsWith('🔒 Token')), `a pile’s token list: a 🔒 one masked (${pileTokens.join(' | ')})`);
  assert(!secretWords.test(await liveHtml()), 'the editor names no 🔒 token');
  await live.getByRole('button', { name: '💠 Tokens ▾' }).click();
  const tokenLines = await menuLines(page);
  const locked = tokenLines.find((t) => t.startsWith('🔒 Token'));
  assert(!!locked && !tokenLines.some((t) => secretWords.test(t)), `💠 Tokens ▾: a 🔒 one masked (${tokenLines.join(' | ')})`);
  await openMenu(page)
    .getByRole('menuitem', { name: locked ?? '🔒 Token' })
    .click();
  await sleep(300);
  assert(!secretWords.test(await liveHtml()), 'its pile, put on the screen, names it neither');

  await pickLayer('el_txt');
  const fonts = await live.getByRole('combobox', { name: 'Font' }).locator('option').allInnerTexts();
  assert(fonts.includes('Uploaded font 1') && !fonts.some((t) => secretWords.test(t)), `the Font list names no uploaded font’s file (${fonts.join(' | ')})`);
  await live.getByRole('button', { name: 'Done' }).click();
  await live.waitFor({ state: 'detached' });

  section('One window, an adventure: a file dropped on the stage is “a picture”, never named by its file');
  await watchToasts();
  await dropFile(stageBoxIn(page), 'secret-drop.png', OWN.drop);
  assertEq(await toasted(), 'Added a picture, hidden: reveal it from its card', 'its toast: a picture');
  assert(!secretWords.test(await pageHtml()), 'nothing on the page names its file (its card, the hidden list, ↶ Undo, the 📜 Log)');
  // (The same bytes as the boss picture: the game's file is used, and no toast names it.)
  await watchToasts();
  await dropFile(stageBoxIn(page), 'copy.png', PICS.m_boss);
  await until(async () => (await allToasts()).includes('Added'), { what: 'the second toast' });
  await sleep(300);
  assert(!secretWords.test(await allToasts()), `no toast names the game’s file (${await allToasts()})`);
  assert(!secretWords.test(await pageHtml()), 'nor does the page');

  section('One window, a board game: a space viewers see › 💠 Make it a token… (its picture and name); a hidden one offers nothing');
  await playRound({
    id: 'r_bg',
    name: 'Board game',
    mode: 'boardgame',
    slide: {
      background: { color: '#1d5e3a' },
      elements: [picture('el_bpic', 'm_boss', 100, { y: 650 }), { ...words1('el_bwords', 'Treasure Map', 1400), y: 650 }],
    },
    spaces: [
      space('b0', 'Start', 300, ['b1'], { mark: '⭐' }),
      space('b1', 'Lamp', 900, ['b2'], { icon: 'm_boss' }),
      space('b2', 'Vault', 1500, [], { secret: true }),
    ],
    mover: { kind: 'dice', dice: 'dp1' },
    zones: [],
  });
  const spaceOn = (/** @type {string} */ id) => stageBoxIn(page).locator(`[data-space="${id}"]`).first();
  await spaceOn('b1').waitFor();
  const vaultMenu = await menuOn(spaceOn('b2'));
  assert(vaultMenu.length > 0 && !vaultMenu.includes('💠 Make it a token…'), `a hidden space has no line (${vaultMenu.join(' | ')})`);
  await page.keyboard.press('Escape');
  const lampMenu = await menuOn(spaceOn('b1'));
  assert(lampMenu.includes('💠 Make it a token…'), `a space viewers see has it (${lampMenu.join(' | ')})`);
  const lampLine = openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' });
  assertEq(await lampLine.getAttribute('title'), 'A new token with this as its look, given to Ann', 'its hint: whose turn it is gets it');
  await lampLine.click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Lamp', 'the space’s name starts its name');
  assert((await words(tokenBox())).includes('Look: this picture'), 'its look: the space’s picture');
  assert(await tokenBox().getByRole('checkbox', { name: 'One of a kind' }).isChecked(), 'one of a kind');
  await nameBox().press('Enter');
  assertEq(await toasted(), 'Ann gets Lamp (new, from a space on the board)', 'Enter: Ann gets it');
  assert(await holds('p1', 'mu_1', 1), 'Ann has it');
  assertEq((await madeUp())[0]?.icon, 'm_boss', 'its picture is the space’s');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  const startMenu = await menuOn(spaceOn('b0'));
  assert(startMenu.includes('💠 Make it a token…'), `a space with an emoji has it (${startMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Start', 'its name: the space’s');
  assert((await words(tokenBox())).includes('Look: ⭐'), 'its look: the space’s emoji');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });

  section('One window, a board game: a picture or words on the board › 💠 Make it a token…');
  const onBoard = (/** @type {string} */ id) => stageBoxIn(page).locator(`[data-el="${id}"]`).first();
  const bpicMenu = await menuOn(onBoard('el_bpic'));
  assert(bpicMenu.includes('💠 Make it a token…'), `a picture on the board has it (${bpicMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), '', 'its name starts empty (never the file’s)');
  assert((await words(tokenBox())).includes('Look: this picture'), 'its look: this picture');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  const bwordsMenu = await menuOn(onBoard('el_bwords'));
  assert(bwordsMenu.includes('💠 Make it a token…'), `words on the board have it (${bwordsMenu.join(' | ')})`);
  await openMenu(page).getByRole('menuitem', { name: '💠 Make it a token…' }).click();
  await tokenBox().waitFor();
  assertEq(await nameBox().inputValue(), 'Treasure Map', 'its words start its name');
  await page.keyboard.press('Escape');
  await tokenBox().waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
} catch (e) {
  await failureShots('tokenfly', browser);
  throw e;
} finally {
  await browser.close();
}
