// @ts-check
// Tokens on the fly, in a show (docs/HOST-UX-SPEC.md 2.6): a plain Jeopardy game with no tokens at all. A player's
// right-click › ＋ Give a token… opens the 💠 New token box ("For Bob") in the 🏦 Bank's box on the tools row; made, the
// token is tonight's, on the plates, and the 🏦 chip is there from then on. Shift+B before then says where to go. A
// token made tonight has ✎ This token… on its menu (its box again: a rename, 🔒 Host only), and in one window a 🔒
// token's name answers "Pick another name".
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  assertEq,
  boardIn,
  failureShots,
  launchChromium,
  menuLines,
  openGameFile,
  openMenu,
  section,
  stageBoxIn,
  stored,
  toastsIn,
  toolsRowIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));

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

/** The classic game, no tokens, three players, then ▶ Play and Start in one window, until its board shows. */
async function play() {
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
  await openGameFile(page, { name: 'Plain.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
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

/** A player's plate's right-click menu, then its line `label`. */
async function plateMenu(/** @type {string} */ id, /** @type {string} */ label) {
  await plate(id).click({ button: 'right' });
  await openMenu(page).waitFor();
  await openMenu(page).getByRole('menuitem', { name: label, exact: true }).click();
}

try {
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

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
} catch (e) {
  await failureShots('tokenfly', [page]);
  throw e;
} finally {
  await browser.close();
}
