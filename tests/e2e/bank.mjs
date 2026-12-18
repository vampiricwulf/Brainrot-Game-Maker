// @ts-check
// 🏦 The Bank (docs/TOKEN-BANK-SPEC.md, Part C): the 🏦 chip on the tools row (or Shift+B) opens every token in one box,
// to give to the players picked in it (its own names, started from the panel's selection). A count or a thing goes to
// each one picked as one step; a one of a kind someone else has asks before it moves (Shift+click: at once). In one
// window it's on stream: a 🔒 token is "🔒 Token N" and nothing else, a prize viewers haven't seen isn't named, until
// 🫣 Peek. Esc, ✕, a click outside it, 🏦 again or a question in the panel's strip closes it, and nothing else.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  assertEq,
  boardIn,
  confirmStrip,
  dragBy,
  failureShots,
  giveButtonIn,
  launchChromium,
  logIn,
  logRowsIn,
  menuLines,
  openGameFile,
  openMenu,
  packGame,
  playerRowsIn,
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
let page = await fresh();
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
}

const plates = () => stageBoxIn(page).locator('button[data-player-id]');
const chip = () => toolsRowIn(page).locator('[data-bank-chip]');
const box = () => toolsRowIn(page).getByRole('dialog', { name: 'Bank' });
const token = (/** @type {string} */ id) => box().locator(`[data-bank-token="${id}"] button`).first();
const name = (/** @type {string} */ id) => box().locator(`[data-bank-name="${id}"]`);
const picked = async () =>
  box()
    .locator('[data-bank-name][aria-pressed="true"]')
    .evaluateAll((bs) => bs.map((b) => b.textContent?.trim()));
const words = async (/** @type {import('playwright-core').Locator} */ l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
/** The newest toast's words, once one says something. */
const toasted = async () => (await until(async () => (await toastsIn(page).count()) && (await words(toastsIn(page).last())), { what: 'a toast' })) || '';
/** The pictures a game here may use, by media id: given, the game opens as a pack (.brainrot) with them. */
const PICS = { m_ring: png(200, 40, 40), m_star: png(240, 200, 40) };
/**
 * The classic game with these tokens (and changes), then ▶ Play and Start (no intro), in one window (`dual`: with an
 * audience window), until its board shows (`rpg`: its RPG round, until the players are on it).
 */
async function play(/** @type {(game: any) => void} */ change, rpg = false, dual = false) {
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
  change(game);
  const pics = Object.fromEntries(Object.entries(PICS).filter(([id]) => game.media?.some((/** @type {any} */ m) => m.id === id)));
  await openGameFile(
    page,
    Object.keys(pics).length
      ? { name: 'Bank.brainrot', mimeType: 'application/zip', buffer: await packGame(game, pics) }
      : { name: 'Bank.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) },
  );
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  if (dual) await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  else await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  if (rpg) return void (await stageBoxIn(page).locator('.rpg .avatar[data-player-id="p1"]').waitFor());
  await boardIn(stageBoxIn(page)).waitFor();
  await plates().first().waitFor();
}

/** Tickets (a count on the plates, at most 5), Mario (one of a kind), Potion (a thing). */
function tokens(/** @type {any} */ game) {
  game.statFields = [
    { id: 'f_tix', name: 'Tickets', type: 'number', start: 0, min: 0, max: 5, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true },
    { id: 'f_mario', name: 'Mario', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'sheet', display: 'counter', onPlates: true },
    { id: 'f_potion', name: 'Potion', type: 'number', start: 0, min: 0, symbol: '🧪', spendCost: 1, audience: 'sheet', display: 'counter' },
  ];
}

/** Eight players: Ann, Bob and Cy as play() gives them, then Dee, Eve, Fay, Gus and Hal (p1..p8). */
function eight(/** @type {any} */ game) {
  const names = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'];
  const colors = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c'];
  game.players = names.map((nm, i) => ({ id: `p${i + 1}`, name: nm, color: colors[i] }));
}

/** `n` plain counts more (Extra 1…): each a line on the card and the sheet, even at 0. */
function extras(/** @type {any} */ game, /** @type {number} */ n) {
  for (let i = 1; i <= n; i++) {
    game.statFields.push({ id: `f_e${i}`, name: `Extra ${i}`, type: 'number', start: 1, min: 0, audience: 'sheet', display: 'counter' });
  }
}

/** Whether one locator's box is within another's (0.5 px of slack). */
async function inside(/** @type {import('playwright-core').Locator} */ a, /** @type {import('playwright-core').Locator} */ b) {
  const r = await a.boundingBox();
  const o = await b.boundingBox();
  return !!r && !!o && r.x >= o.x - 0.5 && r.y >= o.y - 0.5 && r.x + r.width <= o.x + o.width + 0.5 && r.y + r.height <= o.y + o.height + 0.5;
}

/**
 * Whether a row's top 24 px (all of it when shorter) are in sight in a dialog: within its box, below its [data-head],
 * and not covered there (what is at its middle is in the row).
 */
async function inSight(/** @type {import('playwright-core').Locator} */ row, /** @type {import('playwright-core').Locator} */ dlg) {
  const d = await dlg.elementHandle();
  return row.evaluate((r, d) => {
    if (!d) return false;
    const a = r.getBoundingClientRect();
    const b = d.getBoundingClientRect();
    const top = a.top;
    const bottom = a.top + Math.min(24, a.height);
    const head = d.querySelector(':scope > [data-head]')?.getBoundingClientRect().bottom ?? b.top;
    if (top < b.top - 0.5 || bottom > b.bottom + 0.5 || top < head - 0.5) return false;
    const at = document.elementFromPoint(a.left + Math.min(a.width / 2, 40), (top + bottom) / 2);
    return !!at && r.contains(at);
  }, d);
}

/**
 * The tokens, then a 🔒 Doom (host only, a count: “🔒 Token 1”), a 🔒 Ring (host only, one of a kind: “🔒 Token 2”), a
 * Star the first tile's question gives (one of a kind), the game's Pot and its 🔒 Mood (“🔒 Token 3”). The Ring and the
 * Star have pictures, whose file names say whose they are (ringpic-qzv.png, starpic-qzv.png).
 */
function secrets(/** @type {any} */ game) {
  tokens(game);
  game.media = [
    ...(game.media ?? []),
    { id: 'm_ring', name: 'ringpic-qzv.png', mime: 'image/png', size: PICS.m_ring.length, kind: 'image' },
    { id: 'm_star', name: 'starpic-qzv.png', mime: 'image/png', size: PICS.m_star.length, kind: 'image' },
  ];
  game.statFields.push(
    { id: 'f_doom', name: 'Doom', type: 'number', start: 0, min: 0, audience: 'hidden', display: 'counter' },
    { id: 'f_ring', name: 'Ring', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'hidden', display: 'counter', icon: 'm_ring' },
    {
      id: 'f_star',
      name: 'Star',
      type: 'number',
      start: 0,
      min: 0,
      max: 1,
      unique: true,
      audience: 'sheet',
      display: 'counter',
      onPlates: true,
      icon: 'm_star',
    },
    { id: 'f_pot', name: 'Pot', type: 'number', start: 500, symbol: '🏦', audience: 'hud', display: 'counter', owner: 'game' },
    { id: 'f_mood', name: 'Mood', type: 'number', start: 9, audience: 'hidden', display: 'counter', owner: 'game' },
  );
  const slide = game.rounds[0].categories[0].clues[0].questionSlide;
  slide.elements = [
    ...slide.elements,
    {
      id: 'el_star',
      kind: 'text',
      text: 'A star',
      x: 100,
      y: 100,
      w: 400,
      h: 200,
      rotation: 0,
      opacity: 1,
      zIndex: 5,
      font: 'Georgia, serif',
      size: 60,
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
      gives: { token: 'f_star' },
    },
  ];
}

/** How many of token `id` player `who` holds, once autosave has it so (null: not that in time). */
async function holds(/** @type {string} */ who, /** @type {string} */ id, /** @type {number} */ n) {
  return until(async () => Number((await stored(page))?.session?.stats?.[who]?.[id] ?? 0) === n, { timeout: 8000, every: 150 });
}
const rowsOn = async () => playerRowsIn(page).evaluateAll((rs) => rs.filter((r) => r.classList.contains('on')).map((r) => r.getAttribute('aria-label')));
const chipWords = async (/** @type {string} */ id) => words(box().locator(`[data-bank-token="${id}"]`));

try {
  section('A game with only players’ tokens has the 🏦 chip: it opens the Bank, Esc closes it and nothing else');
  await play(tokens);
  await chip().waitFor();
  assertEq(await words(chip()), '🏦 Bank ▾', 'the chip reads 🏦 Bank ▾ (no game token to name)');
  const stageBefore = JSON.stringify(await stageBoxIn(page).boundingBox());
  await boardIn(stageBoxIn(page)).locator('.tile').first().click();
  await until(async () => !(await boardIn(stageBoxIn(page)).isVisible()), { what: 'the clue open' });
  await chip().click();
  await box().waitFor();
  assertEq(
    await words(box()),
    '🏦 Bank ✕ Give to: Ann Bob Cy click who gets it, or drag a token onto a name One of a kind Mario · not held ▾ Counts 🎟 Tickets ▾ Things 🧪 Potion ▾ ＋ New token…',
    'the box: its title, Give [1] to: the names, then each group of tokens',
  );
  const inPanel = await box().evaluate((b) => {
    const r = b.getBoundingClientRect();
    const p = /** @type {HTMLElement} */ (document.querySelector('.play .panel')).getBoundingClientRect();
    return r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5 && r.left >= p.left - 0.5 && r.right <= p.right + 0.5;
  });
  assert(
    inPanel && JSON.stringify(await stageBoxIn(page).boundingBox()) === stageBefore,
    'one window: the box lies inside the panel, the stage keeps its size',
  );
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  assert(!(await boardIn(stageBoxIn(page)).isVisible()), 'Esc closes the Bank and nothing else: the clue stays open');
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();

  section('A game with no token: no chip, and Shift+B only says where to go (it no longer covers the stage)');
  await play((game) => (game.statFields = []));
  assert(!(await chip().count()), 'no 🏦 chip');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Shift+B');
  assertEq(await toasted(), 'No tokens yet: right-click a player › ＋ Give a token…', 'Shift+B says where to make one (HOST-UX-SPEC 2.6)');
  assert(!(await stageBoxIn(page).locator('.cover').count()), 'and the stage isn’t covered');
  await page.keyboard.press('b');
  await stageBoxIn(page).locator('.cover').waitFor();
  assert(true, 'B still covers it');
  await page.keyboard.press('b');
  await stageBoxIn(page).locator('.cover').waitFor({ state: 'detached' });

  section('Bob selected, Shift+B: Bob is picked; a click on 🎟 Tickets gives him one, one step, its toast');
  await play(tokens);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assertEq(JSON.stringify(await picked()), '["Bob"]', 'the Bank’s names start as who is selected');
  assertEq(await page.evaluate(() => document.activeElement?.hasAttribute('data-bank-chip')), true, 'Shift+B gives the 🏦 chip the keys');
  await token('f_tix').click();
  assertEq(await toasted(), 'Bob: Tickets +1', 'the step’s words, toasted');
  assert(await holds('p2', 'f_tix', 1), 'Bob has 1 Ticket');
  assertEq(await chipWords('f_tix'), '🎟 Tickets · 1 held ▾', 'its chip says how many are held');
  await page.keyboard.press('Control+z');
  assert(await holds('p2', 'f_tix', 0), 'Ctrl+Z takes it back');

  section('Three picked, How many 2: each gets 2 as one step; one Ctrl+Z takes all of it back; How many is 1 again');
  await name('p1').click();
  await name('p3').click();
  await box().getByLabel('How many to give').fill('2');
  await token('f_tix').click();
  assertEq(await toasted(), '🎟 Tickets +2: Ann, Bob and Cy', 'one step for the three');
  assert(await until(async () => (await chipWords('f_tix')) === '🎟 Tickets · 6 held ▾'), 'six held');
  assertEq(await box().getByLabel('How many to give').inputValue(), '1', 'How many is 1 again after a give');
  await page.keyboard.press('Control+z');
  assert(await until(async () => (await chipWords('f_tix')) === '🎟 Tickets ▾'), 'one Ctrl+Z: none held again');

  section('The picks are the Bank’s own: a name clicked there leaves the panel’s selection; a number key leaves the names');
  assertEq(JSON.stringify(await rowsOn()), '["Bob"]', 'Bob is still the one selected in the panel');
  await name('p3').click();
  assertEq(JSON.stringify(await rowsOn()), '["Bob"]', 'Cy let go in the Bank: the panel’s selection is as it was');
  await page.keyboard.press('1');
  await until(async () => JSON.stringify(await rowsOn()) === '["Ann","Bob"]', { what: 'Ann selected too' });
  assertEq(JSON.stringify(await picked()), '["Ann","Bob"]', '1 selects Ann in the panel; the Bank’s names are what they were');

  section('One of a kind: not held → given; held by another → asked in the Bank; Shift+click moves it at once');
  await name('p2').click();
  await token('f_mario').click();
  assertEq(await toasted(), 'Ann: Mario +1', 'Mario to Ann');
  assert(await until(async () => (await chipWords('f_mario')) === 'Mario · Ann ▾'), 'its chip says Ann has it');
  await name('p1').click();
  await name('p2').click();
  await token('f_mario').click();
  const ask = box().locator('[data-bank-ask]');
  await ask.waitFor();
  assert((await words(ask)).startsWith('Ann has Mario: move to Bob?'), `asked in the Bank: “Ann has Mario: move to Bob?” (${await words(ask)})`);
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await ask.waitFor({ state: 'detached' });
  assertEq(await chipWords('f_mario'), 'Mario · Ann ▾', 'Cancel changes nothing');
  await token('f_mario').click();
  await ask.locator('[data-ready]').waitFor();
  await ask.getByRole('button', { name: 'Move' }).click();
  await ask.waitFor({ state: 'detached' });
  assertEq(await toasted(), 'Ann gives Mario to Bob', 'Move moves it, and the move is toasted as every give is');
  assert(await until(async () => (await chipWords('f_mario')) === 'Mario · Bob ▾'), 'Bob has it now');
  await name('p2').click();
  await name('p1').click();
  // (Reached with Tab, as Space presses only a button the keys went to.)
  for (let i = 0; i < 12 && !(await page.evaluate(() => !!document.activeElement?.closest('[data-bank-token="f_mario"]'))); i++)
    await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Space');
  await ask.waitFor();
  assert(
    (await words(ask)).startsWith('Bob has Mario: move to Ann?') && (await chipWords('f_mario')) === 'Mario · Bob ▾',
    `Shift with Space (no mouse) asks, as a plain press does (${await words(ask)})`,
  );
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await ask.waitFor({ state: 'detached' });
  await token('f_mario').click({ modifiers: ['Shift'] });
  assertEq(await toasted(), 'Bob gives Mario to Ann', 'Shift+click moves it, no question');
  assert(await until(async () => (await chipWords('f_mario')) === 'Mario · Ann ▾'), 'Ann has it now');
  assert(!(await ask.count()), 'nothing asked');
  await name('p2').click();
  await token('f_mario').click();
  assertEq(await toasted(), 'Mario is one of a kind: pick one player', 'two picked: one of a kind isn’t given');

  section('▾: who has it, ＋ 1 on a holder’s line; ＋ New token…');
  await token('f_tix').click();
  await box().getByRole('button', { name: '🎟 Tickets: who has it' }).click();
  const who = await menuLines(page);
  assert(who.includes('Ann · 1: − 1 · ＋ 1') && who.includes('Bob · 1: − 1 · ＋ 1'), `its holders’ lines (${who})`);
  await openMenu(page).locator('.mrow', { hasText: 'Ann · 1' }).getByRole('menuitem', { name: '＋ 1' }).click();
  assert(await holds('p1', 'f_tix', 2), '＋ 1 on Ann’s line gives her one');
  await box().getByRole('button', { name: '＋ New token…' }).click();
  const naming = box().getByRole('textbox', { name: 'Name', exact: true });
  await naming.fill('Stic');
  await page.keyboard.press('Escape');
  await naming.waitFor({ state: 'detached' });
  assert(
    (await box().isVisible()) && JSON.stringify(await picked()) === '["Ann","Bob"]',
    'Esc in its New token box cancels the box only: the Bank stays open, its picks kept',
  );
  await box().getByRole('button', { name: '＋ New token…' }).click();
  await naming.fill('Sticker');
  await naming.press('Enter');
  assertEq(await toasted(), 'Ann and Bob get Sticker (new)', 'made for tonight and given to the two picked');
  assert(await until(async () => (await words(box().locator('[data-bank-group="madeUp"]'))) === 'Made up tonight'), 'listed under Made up tonight');
  {
    // On the plates (the New token box's tick, from a bare name: HOST-UX-SPEC 2.2), it's on the plates of those who hold
    // one only, never “Sticker 0” on Cy's (1.4); its token menu has no “▶ Spend 1”, which only did what − 1 does (1.5).
    const sticker = (/** @type {number} */ i) => plates().nth(i).locator('[data-plate-chip="token"][data-token="mu_1"]');
    await sticker(0).waitFor();
    assert(
      (await sticker(1).count()) === 1 && (await sticker(2).count()) === 0,
      'a token made up tonight, on the plates: on Ann’s and Bob’s, who hold one, not on Cy’s (no “Sticker 0”)',
    );
    await box().getByRole('button', { name: 'Sticker: who has it' }).click();
    await openMenu(page).locator('.mrow', { hasText: 'Ann · 1' }).locator('button.rname').click();
    const stickerMenu = await menuLines(page);
    assert(
      stickerMenu.includes('− 1') && !stickerMenu.some((l) => l.startsWith('▶')),
      `its token menu has − 1, and no ▶ Spend line (${stickerMenu.join(' | ')})`,
    );
    await page.keyboard.press('Escape');
    await box().getByRole('button', { name: 'Sticker: who has it' }).click();
    await openMenu(page).getByRole('menuitem', { name: 'Hide from the plates' }).click();
  }
  // In one window the name line takes the list's place while it's open (the names row above it picks who gets it): the
  // rest of the double-click that opened it has no token to land on, and the name box keeps the focus. Closed, the list
  // is back as it was.
  const potionWas = await chipWords('f_potion');
  await box().getByRole('button', { name: '＋ New token…' }).click();
  await naming.waitFor();
  assert(
    (await box().locator('[data-bank-token]').count()) === 0 && (await naming.evaluate((el) => el === document.activeElement)),
    'in one window the name line takes the list’s place while it’s open, and has the focus',
  );
  await page.keyboard.press('Escape');
  await naming.waitFor({ state: 'detached' });
  await sleep(600);
  assertEq(await chipWords('f_potion'), potionWas, 'closed, the list is back as it was');
  const bobTix = Number((await stored(page))?.session?.stats?.p2?.f_tix ?? 0);
  await token('f_tix').dblclick();
  assert(await holds('p2', 'f_tix', bobTix + 2), 'a double-click on 🎟 Tickets with no line opening still gives two');

  section('A new name with nobody picked waits for who gets it; a name the game has gives that token (HOST-UX-SPEC 1.6, 1.7)');
  await play(tokens);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  {
    const nameBox = box().getByRole('textbox', { name: 'Name', exact: true });
    const wait = box().locator('[data-bank-wait]');
    await box().getByRole('button', { name: '＋ New token…' }).click();
    await nameBox.fill('Mushroom');
    await nameBox.press('Enter');
    await wait.waitFor();
    assertEq(await words(wait), '“Mushroom” is ready: click who gets it (1–9) ✕', 'nobody picked: the name waits in a line of its own');
    await page.keyboard.press('2');
    assertEq(await toasted(), 'Bob gets Mushroom (new)', '2 picks Bob: he gets it, one step');
    await wait.waitFor({ state: 'detached' });
    assert(await holds('p2', 'mu_1', 1), 'Bob has a Mushroom');
    await page.keyboard.press('2'); // (Bob let go in the panel again: the Bank's names never changed.)
    await box().getByRole('button', { name: '＋ New token…' }).click();
    await nameBox.fill('Pebble');
    await nameBox.press('Enter');
    await wait.waitFor();
    await page.keyboard.press('Escape');
    await wait.waitFor({ state: 'detached' });
    assert((await box().isVisible()) && !(await words(box())).includes('Pebble'), 'Esc drops the waiting name only: the Bank stays open, nothing made');
    // A name the game has (any case), waiting, then a name clicked in the Bank: that token, no second one.
    await box().getByRole('button', { name: '＋ New token…' }).click();
    await nameBox.fill('tickets');
    await nameBox.press('Enter');
    await wait.waitFor();
    await name('p3').click();
    assertEq(await toasted(), '“Tickets” is a token already: Cy gets it', 'clicked Cy: the game’s Tickets, said so');
    assert(await holds('p3', 'f_tix', 1), 'Cy has 1 Ticket');
    assertEq(await words(box().locator('[data-bank-group="madeUp"]')), 'Made up tonight', 'and no second Tickets was made up (Mushroom only)');
    assertEq(await chipWords('mu_1'), 'Mushroom · 1 held ▾', 'Made up tonight: the Mushroom alone');
  }

  section('With the Bank open, a click on a score plate closes it and does nothing else; Shift+B, Tab, Enter gives');
  const pickerBefore = await playerRowsIn(page).evaluateAll((rs) => rs.findIndex((r) => r.classList.contains('picker')));
  // (The tools row's backdrop lies over it: the click lands there, as a host's would.)
  await plates().nth(2).click({ force: true });
  await box().waitFor({ state: 'detached' });
  assertEq(
    await playerRowsIn(page).evaluateAll((rs) => rs.findIndex((r) => r.classList.contains('picker'))),
    pickerBefore,
    'the click on Cy’s plate only closed the Bank',
  );
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Escape');
  await page.keyboard.press('3');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  for (let i = 0; i < 12 && !(await page.evaluate(() => !!document.activeElement?.closest('[data-bank-token="f_potion"]'))); i++)
    await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assertEq(await toasted(), 'Cy: Potion +1', 'Enter on 🧪 Potion gives it');
  const scores = await plates().evaluateAll((ps) => ps.map((p) => p.querySelector('.score')?.textContent?.trim()));
  assertEq(JSON.stringify(scores), '["$0","$0","$0"]', 'and awards nobody');

  section('One window: a 🔒 token says nothing, a prize not out isn’t named, until 🫣 Peek');
  await play(secrets);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  assertEq(await words(chip()), '🏦 Pot 500 ▾', 'the chip’s face: the Pot, never the 🔒 Mood');
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  const all = async () =>
    box().evaluate((b) =>
      [/** @type {HTMLElement} */ (b).innerText, ...[...b.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.value))].join(' '),
    );
  const seen = await all();
  assert(
    !/Doom|Ring|Star|Mood|pic-qzv/.test(seen) && seen.includes('🔒 Token 1') && seen.includes('🔒 Token 2'),
    `no 🔒 token’s name, nor the prize’s, nor their pictures’ file names, in the box’s words, titles or attributes (${seen.match(/.{0,60}(Doom|Ring|Star|Mood|pic-qzv).{0,60}/)?.[0] ?? 'none'})`,
  );
  assertEq(await box().locator('img').count(), 0, 'nor their pictures: the 🔒 Ring’s and the Star’s');
  assert((await words(box().locator('[data-bank-group="locked"]'))) === '🔒 Kept off stream', 'their group: 🔒 Kept off stream');
  const mood = await words(box().locator('[data-game-counter]').nth(1));
  assert(mood.startsWith('🔒 Token 3') && mood.includes('•••'), `the 🔒 Mood is “🔒 Token 3 •••” in The game (${mood})`);
  await box()
    .locator('[data-game-counter="f_mood"]')
    .getByRole('button', { name: /reveal to viewers/ })
    .click();
  const reveal = box().getByRole('group', { name: /^Reveal 🔒 Token 3 to viewers\?/ });
  await reveal.waitFor();
  await page.keyboard.press('Escape');
  await reveal.waitFor({ state: 'detached' });
  assert(await box().isVisible(), 'Esc in its 🔒’s reveal question is Not yet: the Bank stays open');
  assertEq(await words(box().locator('[data-bank-prizes]')), '＋ Prizes not out yet', 'the Star: “＋ Prizes not out yet”');
  const ring = box().locator('[data-bank-token]').filter({ hasText: '🔒 Token 2' }).locator('button');
  await ring.click();
  assertEq(await toasted(), 'Ann’s tokens changed', 'a 🔒 one given: “Ann’s tokens changed”');
  await name('p1').click();
  await name('p2').click();
  await ring.click();
  assertEq(await toasted(), '🔒 Token 2 wasn’t given to Bob', 'held by Ann: the one refusal, nothing asked');
  assert(!(await box().locator('[data-bank-ask]').count()), 'no move question for a masked token');
  await ring.click({ modifiers: ['Shift'] });
  assertEq(await toasted(), 'Bob’s tokens changed', 'Shift+click moves it, in the same words');
  assert(await holds('p2', 'f_ring', 1), 'Bob has the Ring now');
  await box().getByRole('button', { name: '🫣 Peek at the 🔒 tokens' }).click();
  await until(async () => (await all()).includes('Ring'), { what: 'the Ring named' });
  const peeked = await words(box());
  assert(peeked.includes('Ring 🔒 · Bob') && peeked.includes('Star · not held') && peeked.includes('Doom'), `🫣 Peek shows them all (${peeked})`);
  assertEq(await box().locator('img').count(), 2, 'and the Ring’s and the Star’s pictures');
  assert((await page.locator('[data-peek-warn]').count()) > 0, '⚠ Viewers see this is lit');
  await box().getByRole('button', { name: '🫣 Peek at the 🔒 tokens' }).click();
  await until(async () => !(await all()).includes('Ring'), { what: 'the Ring masked again' });
  await box().getByRole('button', { name: '🫣 Peek at the 🔒 tokens' }).click();
  await until(async () => (await all()).includes('Ring'), { what: 'the Ring named' });
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assert(!(await all()).includes('Ring') && !(await page.locator('[data-peek-warn]').count()), 'closing the Bank turned 🫣 Peek off');
  {
    // ＋ New token… with a 🔒 token's name, or the prize's: neither given nor made, and only “Pick another name”
    // (HOST-UX-SPEC 1.7, 2.2); the name box stays for another.
    await box().getByRole('button', { name: '＋ New token…' }).click();
    const nameBox = box().getByRole('textbox', { name: 'Name', exact: true });
    const make = box().locator('[data-bank-make]').getByRole('button', { name: '＋ Make token' });
    for (const typed of ['doom', 'Star']) {
      await nameBox.fill(typed);
      await nameBox.press('Enter');
      assertEq(
        await words(box().locator('[data-token-said]')),
        'Pick another name',
        `one window: “${typed}” (a 🔒 token, or a prize not out) is refused, unnamed, under the name`,
      );
      assert(await make.isDisabled(), `and its ＋ Make token is off (“${typed}”)`);
    }
    assert(
      (await nameBox.isVisible()) && !(await box().locator('[data-bank-group="madeUp"]').count()) && !(await all()).includes('Doom'),
      'the name box stays, nothing is made up, and the 🔒 token still isn’t named',
    );
    await page.keyboard.press('Escape');
    await nameBox.waitFor({ state: 'detached' });
  }

  section('One window: a question in the panel’s strip closes the Bank');
  await plates().nth(0).focus();
  await page.keyboard.press('Shift+F10');
  await openMenu(page).getByRole('menuitem', { name: '✎ Set the score…' }).click();
  await confirmStrip(page).waitFor();
  await box().waitFor({ state: 'detached' });
  assert(true, 'the strip asks: the Bank is gone');
  await confirmStrip(page).getByRole('button', { name: 'Cancel' }).click();
  await page.keyboard.press('l');
  await logRowsIn(logIn(page)).first().waitFor();
  const steps = await logRowsIn(logIn(page)).locator('.words').allInnerTexts();
  assert(
    steps.includes('Ann’s tokens changed') && steps.includes('Bob’s tokens changed') && !steps.some((t) => /Doom|Ring|Star|Mood/.test(t)),
    `the 📜 Log says “tokens changed” for the 🔒 gives, never naming one (${steps.join(' | ')})`,
  );
  // (The Log lies over the panel in one window: Shift+B would open the Bank unseen under it.)
  await page.keyboard.press('Shift+B');
  await page.keyboard.press('l');
  await logIn(page).waitFor({ state: 'detached' });
  await sleep(200);
  assert(!(await box().count()), 'Shift+B with the 📜 Log open does nothing: no Bank standing open once the Log closes');
  // (The Log is no use:modal window: the Bank left open under it would take the first Esc, unseen.)
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  await page.keyboard.press('l');
  await logIn(page).waitFor();
  await page.keyboard.press('Escape');
  assert(await until(async () => !(await logIn(page).count()), 3000), 'the 📜 Log opened over the Bank: one Esc closes the Log');
  assert(!(await box().count()), 'the Bank closed as the Log opened, not left open under it');

  section('14 tokens: Find a token shows, narrows the list, and Enter with one left gives it');
  await play((game) => {
    tokens(game);
    for (let i = 1; i <= 11; i++)
      game.statFields.push({ id: `f_x${i}`, name: `Extra ${i}`, type: 'number', start: 0, min: 0, audience: 'sheet', display: 'counter' });
  });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  await page.keyboard.press('Tab');
  assertEq(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Find a token', 'Tab from the chip: Find a token first');
  await page.keyboard.type('ext');
  assertEq(await box().locator('[data-bank-token]').count(), 11, 'typing narrows it');
  await page.keyboard.type('ra 7');
  await page.keyboard.press('Enter');
  assertEq(await toasted(), 'Ann: Extra 7 +1', 'Enter with one left gives it');
  await page.keyboard.type('zzz');
  assert((await words(box())).includes('No token called “extra 7zzz”'), 'nothing left: it says so');

  section('During a clue: it starts with who is answering, its names change nothing on stream; ✔ with it open only closes it');
  await play(tokens);
  await boardIn(stageBoxIn(page)).locator('.tile').first().click();
  await until(async () => !(await boardIn(stageBoxIn(page)).isVisible()), { what: 'the clue open' });
  await page.keyboard.press('2');
  const answering = stageBoxIn(page).locator('.plate:has(.mic)');
  await until(async () => (await answering.count()) && (await words(answering)).includes('Bob'), { what: 'Bob answering on the stage' });
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assertEq(JSON.stringify(await picked()), '["Bob"]', 'opened during a clue: its names start with who is answering');
  await name('p1').click();
  await name('p2').click();
  assertEq(JSON.stringify(await picked()), '["Ann"]', 'Ann picked in the Bank, Bob let go');
  assert(
    (await words(answering)).includes('Bob') && JSON.stringify(await rowsOn()) === '["Bob"]',
    'viewers still see Bob answering, and he is still the one selected in the panel',
  );
  const scoresNow = async () => (await playerRowsIn(page).locator('.score').allInnerTexts()).map((t) => t.trim());
  const before = JSON.stringify(await scoresNow());
  // (The tools row's backdrop lies over it: the click lands there, as a host's would.)
  await giveButtonIn(page).click({ force: true });
  await box().waitFor({ state: 'detached' });
  assertEq(JSON.stringify(await scoresNow()), before, 'a click on ✔ with the Bank open closed it and judged nobody');
  await giveButtonIn(page).click();
  assert(await until(async () => (await scoresNow())[1] !== '$0'), `the next click judges Bob right (${await scoresNow()})`);

  section('A player taken out of the game: a greyed line under ▾, not counted, not among the names, never given to');
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await page.keyboard.press('3');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  await token('f_mario').click();
  assertEq(await toasted(), 'Cy: Mario +1', 'Mario to Cy');
  await box().getByLabel('How many to give').fill('2');
  await token('f_tix').click();
  assert(await holds('p3', 'f_tix', 2), 'Cy has 2 Tickets');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  await page.keyboard.press('i');
  const roster = page.getByRole('dialog', { name: 'Players' });
  await roster.waitFor();
  // (In a game with tokens the roster's tools wait behind ✎ Edit players: HOST-UX-SPEC 4.4.)
  await roster.locator('[data-edit-players]').click();
  await roster.getByRole('button', { name: 'Remove Cy' }).click();
  await roster.locator('.ask').getByRole('button', { name: 'Remove', exact: true }).click();
  await until(async () => (await playerRowsIn(page).count()) === 2, { what: 'Cy out of the game' });
  await roster.getByRole('button', { name: 'Done', exact: true }).click();
  await roster.waitFor({ state: 'detached' });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assert(!(await name('p3').count()), 'Cy isn’t among the names');
  assertEq(await chipWords('f_tix'), '🎟 Tickets ▾', 'his Tickets aren’t counted as held');
  assertEq(await chipWords('f_mario'), 'Mario · Cy (out) ▾', 'Mario: “Cy (out)”');
  await box().getByRole('button', { name: '🎟 Tickets: who has it' }).click();
  const outLines = await menuLines(page);
  assert(outLines.includes('Cy (out) · 2 (off)') && !outLines.includes('Nobody has any (off)'), `▾: Cy a greyed line (${outLines})`);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  assert(await box().isVisible(), 'Esc closes the ▾ menu only');
  await token('f_mario').click({ modifiers: ['Shift'] });
  assertEq(await toasted(), 'Cy has Mario: not given', 'Mario isn’t given to Ann, Shift held or not');
  assert(await holds('p3', 'f_mario', 1), 'Cy keeps it');

  section('One group of tokens only: no heading; H hides the controls, Shift+B shows them with the Bank open');
  await play((game) => {
    tokens(game);
    game.statFields = game.statFields.filter((/** @type {any} */ f) => f.id === 'f_tix');
  });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('h');
  await until(async () => !(await toolsRowIn(page).count()), { what: 'the controls hidden' });
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assert(await chip().isVisible(), 'the controls are back, the Bank open from the one press');
  assertEq(await box().locator('.head').count(), 0, 'only Counts: no heading');
  assertEq(await page.evaluate(() => document.activeElement?.hasAttribute('data-bank-chip')), true, 'the 🏦 chip has the keys');
  await page.keyboard.press('Escape');
  await box().waitFor({ state: 'detached' });
  assertEq(await page.evaluate(() => document.activeElement?.hasAttribute('data-bank-chip')), true, 'Esc closes it, the keys back on the chip');

  section('Drag: a token onto a name in the Bank, onto a score plate with the box open; elsewhere on the stage, nothing');
  await play(tokens);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  assertEq(JSON.stringify(await picked()), '[]', 'nobody picked');
  await dragBy(page, token('f_tix'), name('p2'));
  assertEq(await toasted(), 'Bob: Tickets +1', 'dropped on Bob’s name: he gets one, its step toasted');
  assert(await holds('p2', 'f_tix', 1), 'Bob has 1 Ticket');
  assertEq(JSON.stringify(await picked()), '[]', 'and the picks are as they were (nobody)');
  await box().getByLabel('How many to give').fill('2');
  await dragBy(page, token('f_tix'), plates().nth(2));
  assertEq(await toasted(), 'Cy: Tickets +2', 'dropped on Cy’s score plate (the box open): he gets How many, the same toast');
  assert(await holds('p3', 'f_tix', 2), 'Cy has 2 Tickets');
  assert(await box().isVisible(), 'the Bank stays open');
  assertEq(await box().getByLabel('How many to give').inputValue(), '1', 'How many is 1 again');
  /** Nobody holds a Potion, read at once (a drop that gives nothing has nothing to wait for), and no toast is up. */
  const noPotion = async () => {
    const stats = (await stored(page))?.session?.stats ?? {};
    return ['p1', 'p2', 'p3'].every((p) => !Number(stats[p]?.f_potion ?? 0)) && !(await toastsIn(page).count());
  };
  await until(async () => !(await toastsIn(page).count()), { what: 'the toasts gone' });
  const stage = await stageBoxIn(page).boundingBox();
  await dragBy(page, token('f_potion'), { x: (stage?.x ?? 0) + 12, y: (stage?.y ?? 0) + 12 });
  assert(await noPotion(), 'dropped on the stage away from the plates: nobody given anything, nothing said');
  assert(!(await stageBoxIn(page).locator('.plate.drop-on').count()), 'and no plate stays lit');
  // (Something over Cy's plate, under the tools row's backdrop, as a sheet or a pop-up on the stage would be.)
  const over = await plates().nth(2).boundingBox();
  if (!over) throw new Error('no plate for Cy');
  await page.evaluate((r) => {
    const d = document.createElement('div');
    d.id = 'cover';
    Object.assign(d.style, { position: 'fixed', left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: '50' });
    document.body.append(d);
  }, over);
  const under = await page.evaluate(
    (r) => document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).map((e) => (e.id === 'cover' ? 'cover' : e.className)),
    over,
  );
  assert(String(under[0]).includes('backdrop') && under[1] === 'cover', `the cover lies over the plate, under the backdrop (${under.slice(0, 3)})`);
  await dragBy(page, token('f_potion'), plates().nth(2));
  assert(await noPotion(), 'dropped on something over Cy’s plate: nothing given, as the stage’s own drops stop there');
  assert(!(await stageBoxIn(page).locator('.plate.drop-on').count()), 'and his plate isn’t lit');
  await page.evaluate(() => document.getElementById('cover')?.remove());

  section('Drag a one of a kind: onto a name held by another asks in the Bank; Shift held at the drop moves it at once');
  await dragBy(page, token('f_mario'), name('p1'));
  assertEq(await toasted(), 'Ann: Mario +1', 'Mario dropped on Ann’s name: hers');
  // (In one window ＋ New token…'s box takes the list's place, so no token can be dragged while it's open: Esc closes it.)
  await box().getByRole('button', { name: '＋ New token…' }).click();
  const newName = box().getByRole('textbox', { name: 'Name', exact: true });
  await newName.fill('Half typed');
  assert(!(await box().locator('[data-bank-token]').count()), '＋ New token…’s box open in one window: the list is put away');
  await page.keyboard.press('Escape');
  await newName.waitFor({ state: 'detached' });
  await dragBy(page, token('f_mario'), plates().nth(1));
  const dropAsk = box().locator('[data-bank-ask]');
  await until(async () => (await words(dropAsk)).startsWith('Ann has Mario: move to Bob?'), { what: 'the move asked' });
  assert(true, 'dropped on Bob’s plate: the move asked in the Bank');
  await dropAsk.getByRole('button', { name: 'Cancel' }).click();
  await dropAsk.waitFor({ state: 'detached' });
  {
    const a = await token('f_mario').boundingBox();
    const b = await name('p2').boundingBox();
    if (!a || !b) throw new Error('no Mario or no Bob');
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
    await page.keyboard.down('Shift');
    await page.mouse.up();
    await page.keyboard.up('Shift');
  }
  assertEq(await toasted(), 'Ann gives Mario to Bob', 'Shift held at the drop on Bob’s name: it moves, no question');
  assert(await until(async () => (await chipWords('f_mario')) === 'Mario · Bob ▾'), 'Bob has it now');
  assert(!(await dropAsk.count()), 'nothing asked');

  section('👥 Players: the Bank folded at its top, the same list; a token dropped on a card is given; the tools box closes');
  await play(tokens);
  // (A taller window: the Bank's list and Bob's card in sight at once, the panel holding 👥 Players.)
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  await page.keyboard.press('i');
  const dlg = page.getByRole('dialog', { name: 'Players' });
  await dlg.waitFor();
  await box().waitFor({ state: 'detached' });
  assert(true, 'opening 👥 Players closed the tools row’s Bank');
  const fold = dlg.locator('[data-bank-fold] > button');
  assertEq(await words(fold), '▸ 🏦 Bank: give a token (3)', 'folded, one line: how many tokens it lists');
  assertEq(await fold.getAttribute('aria-expanded'), 'false', 'closed to begin with');
  await fold.click();
  const inPlayers = dlg.locator('[data-bank="players"]');
  await inPlayers.waitFor();
  assertEq(
    await words(inPlayers),
    'Give to: Ann Bob Cy One of a kind Mario · not held ▾ Counts 🎟 Tickets ▾ Things 🧪 Potion ▾ ＋ New token…',
    'opened: the same list, its names started from the selection, without The game, a title or ✕',
  );
  await inPlayers.locator('[data-bank-token="f_tix"] button').first().click();
  assertEq(await toasted(), 'Ann: Tickets +1', 'a click gives as on the tools row');
  assert(await holds('p1', 'f_tix', 1), 'Ann has 1 Ticket');
  const card = (/** @type {string} */ who) => dlg.getByRole('group', { name: `${who}'s card` });
  await dragBy(page, inPlayers.locator('[data-bank-token="f_potion"] button').first(), card('Bob'));
  assertEq(await toasted(), 'Bob: Potion +1', 'a token dropped on Bob’s card: his');
  assert(await holds('p2', 'f_potion', 1), 'Bob has a Potion');
  await inPlayers.locator('[data-bank-token="f_mario"] button').first().click();
  assertEq(await toasted(), 'Ann: Mario +1', 'Mario to Ann');
  await dragBy(page, inPlayers.locator('[data-bank-token="f_mario"] button').first(), card('Bob'));
  const cardAsk = card('Bob').locator('div.ask');
  await cardAsk.waitFor();
  assert((await words(cardAsk)).includes('Ann has Mario'), `dropped on Bob’s card: the move asked on the card (${await words(cardAsk)})`);
  assert(!(await inPlayers.locator('[data-bank-ask]').count()), 'not in the Bank');
  await cardAsk.locator('[data-ready]').waitFor();
  await cardAsk.getByRole('button', { name: 'Move' }).click();
  await cardAsk.waitFor({ state: 'detached' });
  assertEq(await toasted(), 'Ann gives Mario to Bob', 'Move on the card: the move is toasted, as in the Bank');
  assert(await holds('p2', 'f_mario', 1), 'Bob has Mario');
  // A token made up on a card is toasted too, as the Bank's ＋ New token… is (HOST-UX-SPEC 1.5, 2.6).
  await card('Ann').getByLabel('Give Ann a token').selectOption({ label: '＋ New token…' });
  assertEq(await words(card('Ann').locator('[data-token-for]')), 'For Ann', 'its box says who gets it');
  await card('Ann').getByRole('textbox', { name: 'Name', exact: true }).fill('Mushroom');
  await card('Ann').getByRole('textbox', { name: 'Name', exact: true }).press('Enter');
  assertEq(await toasted(), 'Ann gets Mushroom (new)', 'a token made up on Ann’s card: its step, toasted');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await dlg.waitFor({ state: 'detached' });
  await page.keyboard.press('i');
  await dlg.waitFor();
  assertEq(await fold.getAttribute('aria-expanded'), 'true', 'opened again: the fold is as it was left (this computer remembers)');

  section('👥 Players in one window: its Bank masks the 🔒 tokens, has 🫣 Peek, and a 🔒 token dragged to a card gets the one refusal');
  await play(secrets);
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+B');
  await box().waitFor();
  await box().locator('[data-bank-token]').filter({ hasText: '🔒 Token 2' }).locator('button').click();
  assertEq(await toasted(), 'Ann’s tokens changed', 'the 🔒 Ring given to Ann from the tools row');
  await page.keyboard.press('i');
  const dlg2 = page.getByRole('dialog', { name: 'Players' });
  await dlg2.waitFor();
  const fold2 = dlg2.locator('[data-bank-fold] > button');
  const gameLine = await dlg2.locator('[data-game-counters]').boundingBox();
  const foldAt = await fold2.boundingBox();
  assert(!!gameLine && !!foldAt && foldAt.y >= gameLine.y + gameLine.height, 'folded, the Bank’s line is under 🏦 The game, not beside it');
  await fold2.click();
  const masked = dlg2.locator('[data-bank="players"]');
  await masked.waitFor();
  const shown = await masked.evaluate((b) =>
    [/** @type {HTMLElement} */ (b).innerText, ...[...b.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.value))].join(' '),
  );
  assert(
    !/Doom|Ring|Star|Mood|pic-qzv/.test(shown) && shown.includes('🔒 Token 1') && shown.includes('🔒 Token 2'),
    `no 🔒 token’s name, nor the prize’s, nor their pictures’ file names, in its words, titles or attributes (${shown.match(/.{0,60}(Doom|Ring|Star|Mood|pic-qzv).{0,60}/)?.[0] ?? 'none'})`,
  );
  assertEq(await dlg2.locator('img').count(), 0, 'nor their pictures, in the Bank or on Ann’s card (she has the Ring)');
  assert(await masked.getByRole('button', { name: '🫣 Peek at the 🔒 tokens' }).isVisible(), 'its 🫣 Peek is there');
  await until(async () => !(await toastsIn(page).count()), { what: 'the toasts gone' });
  const card2 = (/** @type {string} */ who) => dlg2.getByRole('group', { name: `${who}'s card` });
  const offers = (await card2('Bob').getByRole('combobox', { name: 'Give Bob a token' }).locator('option').allInnerTexts()).map((o) => o.trim());
  assert(
    !offers.some((o) => /Star/.test(o)) && offers.includes('Mario') && offers.includes('🔒 Token 2'),
    `a card’s ＋ Give a token… doesn’t name the prize viewers haven’t seen either (${offers.join(' | ')})`,
  );
  const convert = dlg2.getByRole('group', { name: 'Convert score' });
  const converts = await convert.evaluate((b) =>
    [/** @type {HTMLElement} */ (b).innerText, ...[...b.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.value))].join(' '),
  );
  const toConvert = (await convert.getByRole('combobox', { name: 'Token to convert' }).locator('option').allInnerTexts()).map((o) => o.trim());
  assert(
    !/Star|pic-qzv/.test(converts) && !toConvert.includes('Star') && toConvert.includes('Mario') && toConvert.includes('🔒 Token 2'),
    `nor does Convert, in its words, options, titles or attributes (${toConvert.join(' | ')})`,
  );
  await dragBy(page, masked.locator('[data-bank-token]').filter({ hasText: '🔒 Token 2' }).locator('button'), card2('Bob'));
  assertEq(await toasted(), '🔒 Token 2 wasn’t given to Bob', 'the 🔒 Ring (Ann’s) dragged onto Bob’s card: the one refusal');
  assert(!(await card2('Bob').locator('div.ask').count()), 'nothing asked on the card');

  section('👥 Their sheet in one window opens at that player’s row: the last plate’s, the 4th by its key');
  {
    await play((g) => {
      tokens(g);
      eight(g);
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    const dlg = page.getByRole('dialog', { name: 'Players' });
    const names = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'];
    /** Their row and card in sight in 👥 Players, then Esc. */
    const shows = async (/** @type {number} */ n, /** @type {string} */ how) => {
      const row = dlg.locator(`[data-place="player:p${n}"]`);
      const card = dlg.getByRole('group', { name: `${names[n - 1]}'s card` });
      await until(async () => (await inSight(row, dlg)) && (await inside(card, dlg)), { what: `${names[n - 1]}’s row and card in sight (${how})` });
      assert(true, `${how}: ${names[n - 1]}’s row (their name) and card are in sight in 👥 Players`);
      await page.keyboard.press('Escape');
      await dlg.waitFor({ state: 'detached' });
    };
    const bySheet = async (/** @type {number} */ n, size = '1280x720') => {
      await plates()
        .nth(n - 1)
        .click({ button: 'right' });
      await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
      await shows(n, `${size}, ${names[n - 1]}’s menu, 👥 Their sheet`);
    };
    for (const n of [1, 4, 8]) await bySheet(n);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('4');
    await page.keyboard.press('i');
    await shows(4, '1280x720, 4 then I');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await bySheet(8, '1920x1080');
  }

  section('… with 24 tokens: a row taller than the box shows its top, the name, under the head');
  {
    await play((g) => {
      tokens(g);
      extras(g, 21);
      eight(g);
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    const dlg = page.getByRole('dialog', { name: 'Players' });
    for (const n of [5, 6, 8]) {
      await plates()
        .nth(n - 1)
        .click({ button: 'right' });
      await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
      const row = dlg.locator(`[data-place="player:p${n}"]`);
      await until(() => inSight(row, dlg), { what: `player ${n}’s row in sight` });
      assert(true, `player ${n}: the top of their row (their name) is in sight, under the head`);
      await page.keyboard.press('Escape');
      await dlg.waitFor({ state: 'detached' });
    }
  }

  section('A game with no tokens: 👥 Their row in Players opens at the row');
  {
    await play(eight);
    await page.setViewportSize({ width: 1280, height: 720 });
    const dlg = page.getByRole('dialog', { name: 'Players' });
    await plates().nth(7).click({ button: 'right' });
    await openMenu(page).getByRole('menuitem', { name: '👥 Their row in Players' }).click();
    await until(() => inSight(dlg.locator('[data-place="player:p8"]'), dlg), { what: 'Hal’s row in sight' });
    assert(true, '👥 Their row in Players: Hal’s row in sight');
    await page.keyboard.press('Escape');
    await dlg.waitFor({ state: 'detached' });
    await plates().nth(6).click({ button: 'right' });
    await openMenu(page).getByRole('menuitem', { name: '✎ Rename…' }).click();
    const nameBox = dlg.locator('[data-place="player:p7"] input.name');
    await until(
      async () =>
        (await nameBox.evaluate((b) => b === document.activeElement).catch(() => false)) && (await inSight(dlg.locator('[data-place="player:p7"]'), dlg)),
      {
        what: 'Gus’s name box focused and his row in sight',
      },
    );
    assert(true, '✎ Rename…: Gus’s name box has the keys and his row is in sight');
    await page.keyboard.press('Escape');
  }

  section('A Bank that scrolls: ＋ New token… brings its box into view, the keys in its name');
  {
    await play((g) => {
      tokens(g);
      extras(g, 21);
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Shift+B');
    await box().waitFor();
    await box().evaluate((b) => (b.scrollTop = b.scrollHeight));
    await box().getByRole('button', { name: '＋ New token…' }).click();
    const nameBox = box().locator('[data-bank-make] input[data-autofocus]');
    await until(async () => (await inside(nameBox, box())) && (await nameBox.evaluate((b) => b === document.activeElement)), {
      what: 'the New token box’s name in sight in the Bank, with the keys',
    });
    assert(true, 'the 💠 New token box’s name is in sight in the Bank, and has the keys');
    await page.keyboard.type('Pebble');
    await page.keyboard.press('Enter');
    const wait = box().locator('[data-bank-wait]');
    await wait.waitFor();
    await until(() => inside(wait, box()), { what: 'the waiting line in sight in the Bank' });
    assert(true, 'nobody picked: “Pebble” is ready, in sight in the Bank');
    await page.keyboard.press('Escape');
    await wait.waitFor({ state: 'detached' });
    // A question the Bank asks (Ann has Mario: move to Bob?) is drawn above the list: asked with the list scrolled to
    // Mario's line, it comes into view.
    await name('p1').click();
    await token('f_mario').click();
    assertEq(await toasted(), 'Ann: Mario +1', 'Mario to Ann');
    await name('p1').click();
    await name('p2').click();
    await box().evaluate((b) => {
      const line = b.querySelector('[data-bank-token="f_mario"]');
      if (line) b.scrollTop += line.getBoundingClientRect().top - b.getBoundingClientRect().top;
    });
    await token('f_mario').click();
    const ask = box().locator('[data-bank-ask]');
    await ask.waitFor();
    await until(() => inside(ask, box()), { what: 'the question in sight in the Bank' });
    assert((await words(ask)).startsWith('Ann has Mario: move to Bob?'), 'the Bank’s question (Ann has Mario: move to Bob?) is in sight in it');
    await ask.getByRole('button', { name: 'Cancel' }).click();
  }
  {
    // With an audience window the Bank's list stays while the box is open, the box above it (44 tokens: the Bank
    // scrolls there too).
    await play(
      (g) => {
        tokens(g);
        extras(g, 41);
      },
      false,
      true,
    );
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Shift+B');
    await box().waitFor();
    await box().evaluate((b) => (b.scrollTop = b.scrollHeight));
    await box().getByRole('button', { name: '＋ New token…' }).click();
    const nameBox = box().locator('[data-bank-make] input[data-autofocus]');
    await until(async () => (await inside(nameBox, box())) && (await nameBox.evaluate((b) => b === document.activeElement)), {
      what: 'with an audience window, the New token box’s name in sight in the Bank, with the keys',
    });
    assert(true, 'with an audience window (the list kept below it): the 💠 New token box’s name is in sight, with the keys');
    await page.keyboard.type('Pebble');
    await page.keyboard.press('Enter');
    const wait = box().locator('[data-bank-wait]');
    await wait.waitFor();
    await until(() => inside(wait, box()), { what: 'the waiting line in sight in the Bank' });
    assert(true, 'and “Pebble” is ready, in sight');
  }

  section('📺 Show their sheet fits every token: 3 as before, 24 in columns, 200 say “+N more”');
  {
    const sheet = () => stageBoxIn(page).locator('.sheet');
    const lines = () => sheet().locator('[data-sheet-line]:visible');
    const more = () => sheet().locator('[data-sheet-more]');
    const linesBox = () => sheet().locator('[data-sheet-lines]');
    /** Ann's sheet with `n` lines (Tickets and the extras), `change` for more changes. */
    const open = async (/** @type {number} */ n, /** @type {(g: any) => void} */ change = () => {}) => {
      await play((g) => {
        tokens(g);
        extras(g, n - 1);
        change(g);
      });
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('1');
      await page.keyboard.press('Shift+I');
      await sheet().locator('[data-sheet-tokens]').waitFor();
    };
    /** Every visible line (and the more line, when shown) whole inside the lines' box. */
    const noneCut = async () => {
      const boxes = await sheet()
        .locator('[data-sheet-line]:visible, [data-sheet-more]:visible')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })));
      const o = await linesBox().boundingBox();
      return !!o && boxes.every((r) => r.l >= o.x - 0.5 && r.t >= o.y - 0.5 && r.r <= o.x + o.width + 0.5 && r.b <= o.y + o.height + 0.5);
    };

    await open(3);
    await until(async () => (await lines().count()) === 3, { what: '3 lines' });
    assertEq(
      await lines()
        .first()
        .evaluate((e) => getComputedStyle(e).fontSize),
      '38px',
      '3 lines: as before, 38 px',
    );
    assert(!(await more().isVisible()), '3 lines: no “+N more”');

    await open(24);
    await until(async () => (await lines().count()) === 24 && (await noneCut()), { what: '24 lines, none cut' });
    assert(await inside(linesBox(), sheet().locator('[data-sheet-cols]')), '24 lines: every line whole in sight, the lines inside the sheet');
    assert(!(await more().isVisible()), '24 lines: no “+N more”');
    const xs = new Set(await lines().evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left))));
    assert(xs.size >= 2, `24 lines: in columns (${xs.size})`);

    await open(200);
    await until(async () => await more().isVisible(), { what: 'the “+N more” line' });
    const said = (await more().innerText()).trim();
    const left = Number(said.match(/^\+(\d+) more$/)?.[1]);
    assertEq((await lines().count()) + left, 200, `200 lines: those shown and “${said}” make 200`);
    assert(await noneCut(), '200 lines: none cut, the “+N more” line too');

    await open(24, (g) => g.statFields.push({ id: 'f_class', name: 'Class', type: 'text', start: 'Mage', audience: 'sheet' }));
    const stats = sheet().locator('[data-sheet-stats]');
    await until(async () => (await lines().count()) === 24 && (await noneCut()), { what: '24 lines beside the stats, none cut' });
    const statsLeft = (await stats.boundingBox())?.x ?? 0;
    const rights = await lines().evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
    assert(
      rights.every((r) => r <= statsLeft),
      'with a stat: every token line is left of the stats',
    );
    assert((await stats.innerText()).includes('Class'), 'and the stats show Class');

    // More stats than the sheet holds at its smallest: they are clipped at their column's foot, and the token lines
    // still show (the stats never fit, with or without them).
    await open(3, (g) => {
      for (let i = 1; i <= 30; i++) g.statFields.push({ id: `f_s${i}`, name: `Stat ${i}`, type: 'text', start: 'Mage', audience: 'sheet' });
    });
    await until(async () => (await lines().count()) === 3 && (await noneCut()), { what: '3 lines beside 30 stats, none cut' });
    assert(!(await more().isVisible()), 'beside 30 stats: the 3 token lines show, no “+N more”');
  }

  section('One window: an NPC’s object card doesn’t list the prize viewers haven’t seen under Compare');
  await play((game) => {
    secrets(game);
    const shape = (/** @type {string} */ id, /** @type {string} */ nm, /** @type {number} */ x, /** @type {object} */ role) => ({
      id,
      name: nm,
      kind: 'shape',
      shape: 'rect',
      x,
      y: 300,
      w: 160,
      h: 160,
      rotation: 0,
      opacity: 1,
      zIndex: 1,
      fill: '#887755',
      stroke: '#000',
      strokeWidth: 0,
      radius: 0,
      role,
    });
    game.rounds.unshift({ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w_bank' });
    game.worlds = [
      {
        id: 'w_bank',
        name: 'World',
        maps: [
          {
            id: 'm_bank',
            name: 'Overworld',
            cols: 1,
            rows: 1,
            screens: [
              {
                id: 's_bank',
                name: 'Start',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#2f6b3a' },
                  elements: [
                    shape('el_goblin', 'Goblin', 300, { class: 'npc', stats: [{ name: 'Power', value: 3 }], statsShown: true }),
                    shape('el_spawn', 'Arrival point', 1200, { class: 'spawn' }),
                  ],
                },
              },
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: true,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ];
  }, true);
  await stageBoxIn(page).locator('.rpg .hit[data-object="el_goblin"]').click();
  const goblin = page.getByRole('dialog', { name: 'Object: Goblin' });
  await goblin.waitFor();
  // (⚖ Compare is folded at the end of the stats row: open it.)
  await goblin.locator('[data-compare-fold]').click();
  const compare = (await goblin.getByRole('combobox', { name: 'Player stat' }).locator('option').allInnerTexts()).map((o) => o.trim());
  const onCard = await goblin.evaluate((b) =>
    [/** @type {HTMLElement} */ (b).innerText, ...[...b.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.value))].join(' '),
  );
  assert(
    !/Doom|Ring|Star|Mood|pic-qzv/.test(onCard) && !compare.includes('Star') && compare.includes('Mario'),
    `Compare lists the tokens viewers see, not the prize nor a 🔒 one (${compare.join(' | ')})`,
  );

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
  console.log('bank passed.');
} catch (e) {
  await failureShots('bank', [page]);
  throw e;
} finally {
  await browser.close();
}
