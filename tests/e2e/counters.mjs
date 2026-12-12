// @ts-check
// 💠 Tokens in every round (docs/TOKENS-SPEC.md): anything someone has a count of (Tickets, the Pot, Mario), counters
// and items as they were before, in one. The score plates get one thin row (the tokens on the plates, "+N" past what
// fits) only when there's something to show: a plain game's plates are as they always were, and the stage keeps its
// size. A 🔒 host-only token never draws there until the host shows it on the plates for the show (👁), and in one
// window nothing on stream names it before that or after it's hidden again.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  boardIn,
  failureShots,
  hostPanelIn,
  boardTilesIn,
  confirmStrip,
  launchChromium,
  logIn,
  menuLines,
  openGameFile,
  openMenu,
  awardRowIn,
  playerRowsIn,
  plateMoreIn,
  roundRulesIn,
  roundTabsIn,
  section,
  sleep,
  setRoundRule,
  stageBoxIn,
  stored,
  toastsIn,
  toolsRowIn,
  until,
  giveButtonIn,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
/** Each game in a browser of its own (a reload would go back to the game being played). */
let page = await fresh();
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  return p;
}

const plates = () => stageBoxIn(page).locator('button[data-player-id]');
const rows = () => stageBoxIn(page).locator('[data-plate-row]');
const box = async (/** @type {import('playwright-core').Locator} */ l) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('not on screen');
  return b;
};

/**
 * The classic game, as saved in the editor, with these changes; then ▶ Play and Start (no intro), in one window, or
 * with the audience window (`dual`).
 */
async function play(/** @type {(game: any) => void} */ change, { dual = false } = {}) {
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
  await openGameFile(page, { name: 'Counters.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
  await page.getByRole('button', { name: 'Open anyway' }).click();
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  if (dual) await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  else await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await skip.waitFor({ timeout: 5000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await boardIn(stageBoxIn(page)).waitFor();
  await plates().first().waitFor();
}

/** Player `name`'s score set to `n`, with ✎ Set the score… on their plate's menu. */
async function setScore(/** @type {string} */ name, /** @type {number} */ n) {
  await plates().filter({ hasText: name }).first().click({ button: 'right', force: true });
  await page.getByRole('menuitem', { name: '✎ Set the score…' }).click();
  const ask = page.getByRole('group', { name: `${name}’s score:` });
  await ask.getByRole('textbox').fill(String(n));
  await ask.getByRole('textbox').press('Enter');
  await ask.waitFor({ state: 'detached' });
}

/**
 * A fixture's tokens: 🎟 Tickets on the plates and a host-only Doom (counters before tokens), then Mario and a 🔒 secret
 * Cursed ring, saved as items as a game from before tokens has them: opening it makes them tokens (after the counters:
 * Doom is “🔒 Token 1”, the ring “🔒 Token 2”), held like things (on a plate only while someone has one: “Mario 1”).
 */
function counters(/** @type {any} */ game) {
  game.statFields = [
    { id: 'f_tix', name: 'Tickets', type: 'number', start: 2, min: 0, symbol: '🎟', audience: 'hud', display: 'counter', onPlates: true },
    { id: 'f_doom', name: 'Doom', type: 'number', start: 7, audience: 'hidden', display: 'counter' },
  ];
  game.items = [
    { id: 'i_mario', name: 'Mario', stackable: false },
    { id: 'i_ring', name: 'Cursed ring', stackable: false, secret: true },
  ];
}

/** 20 players with four tokens each on the plates (🎟 ❤ ⭐ 💎, 12 of each): every plate says “+N”. */
function twenty(/** @type {any} */ game) {
  game.settings.maxPlayers = 20;
  game.players = Array.from({ length: 20 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, color: `hsl(${i * 18}, 70%, 50%)` }));
  game.statFields = ['🎟', '❤', '⭐', '💎'].map((symbol, i) => ({
    id: `f${i}`,
    name: `C${i}`,
    type: 'number',
    start: 12,
    symbol,
    audience: 'hud',
    display: 'counter',
    onPlates: true,
  }));
}

try {
  section('A plain game: no row on the plates, the score box as it always was');
  await play(() => {});
  assert((await rows().count()) === 0, 'no thin row on a plain game’s plates');
  const plainStage = await box(stageBoxIn(page));
  const plainPlate = await box(plates().first());
  const plainScore = await box(plates().first().locator('.score'));
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('i');
  const plainPlayers = page.getByRole('dialog', { name: 'Players' });
  await plainPlayers.waitFor();
  assert((await plainPlayers.getByRole('group', { name: /'s card$/ }).count()) === 0, 'I opens 👥 Players in a plain game too, with no cards in it');
  // A row's right-click menu works in the game too: no ± Start score…, and 🗑 Remove player… (it asks) last.
  await plainPlayers.locator('[data-place^="player:"] .num').first().click({ button: 'right' });
  const midRow = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  assert(
    midRow[0] === '🎨 Color…' &&
      midRow.includes('✎ Rename') &&
      !!midRow.at(-1)?.startsWith('🗑 Remove player…') &&
      !midRow.some((t) => t.startsWith('± Start score')),
    `a 👥 row’s right-click in the game: its menu, without ± Start score…, 🗑 Remove player… last (${midRow.join(', ')})`,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await plainPlayers.waitFor({ state: 'detached' });
  // ✎ Rename… on a player's menu (a plate, right-clicked): 👥 Players at their row, their name ready to type over.
  await plates().nth(1).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '✎ Rename…' }).click();
  await plainPlayers.waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('[role="dialog"] [data-place^="player:"] input.name'));
  assert(
    (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Player 2 name',
    '✎ Rename… on a player’s menu opens 👥 Players with their name ready to type over',
  );
  // Their score is the first chip under each row, in a plain game too; its ✎ asks right there, and the set is a step of
  // its own (not "Changed the players").
  const about = await plainPlayers.evaluate((d) => d.querySelector('.about')?.getAttribute('title') ?? d.querySelector('p.muted')?.textContent ?? '');
  assert(
    about.includes('their score is under each row (✎ to set)') && about.includes('↩ Let back undoes a kick for 2 minutes'),
    `👥 Players’ ⓘ says the score is under each row and what the phone buttons do (${about})`,
  );
  const scoreSet = plainPlayers.getByRole('button', { name: /^Ann’s score: .+\. ✎ Set$/ });
  await scoreSet.click();
  const rowAsk = plainPlayers.getByRole('group', { name: 'Ann’s score:' });
  await rowAsk.getByRole('textbox').fill('500');
  await rowAsk.getByRole('textbox').press('Enter');
  await rowAsk.waitFor({ state: 'detached' });
  assert(
    (await plainPlayers.locator('[data-score-chip]').first().innerText()).includes('$500'),
    '👥 Players: ✎ on Ann’s score asks under the row, and sets it ($500)',
  );
  // Asked again, the score changing under it (↶ Undo, ↷ Redo): the box goes with it until it's typed in.
  await scoreSet.click();
  const rowBox = rowAsk.getByRole('textbox');
  await hostPanelIn(page).locator('button[title^="Undo:"]').first().dispatchEvent('click');
  await until(async () => (await rowBox.inputValue()) === '0', { what: 'the row’s score box on the score Ann is back on' });
  await rowBox.fill('800');
  await hostPanelIn(page).locator('button[title^="Redo:"]').first().dispatchEvent('click');
  await until(async () => (await plates().first().locator('.score').innerText()) === '$500', { what: 'Ann on $500 again' });
  assert((await rowBox.inputValue()) === '800', 'that box follows her score until something is typed in it, which then stays');
  await rowBox.press('Escape');
  await rowAsk.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await plainPlayers.waitFor({ state: 'detached' });
  const setTip = (await hostPanelIn(page).locator('button[title^="Undo:"]').getAttribute('title')) ?? '';
  assert(setTip.includes('500') && !setTip.includes('players'), `the score set is its own ↶ Undo step, not “Changed the players” (${setTip})`);
  await page.keyboard.press('Control+z');
  await until(async () => (await plates().first().locator('.score').innerText()) === '$0', 'one ↶ Undo puts Ann’s score back');

  section('Tickets on the plates: the row, in the same plates and the same stage');
  await play(counters);
  await rows().first().waitFor();
  assert((await rows().count()) === 3, 'every plate has the row, so the scores line up');
  const chips = await rows().first().locator('[data-plate-chip]').allInnerTexts();
  assert(chips.length === 1 && chips[0].replace(/\s+/g, ' ').trim() === '🎟 2', `Ann’s plate reads “🎟 2” (${chips})`);
  const stage = await box(stageBoxIn(page));
  const plate = await box(plates().first());
  const row = await box(rows().first());
  const score = await box(plates().first().locator('.score'));
  assert(Math.abs(stage.width - plainStage.width) < 1 && Math.abs(stage.height - plainStage.height) < 1, 'the stage keeps its size');
  assert(Math.abs(plate.height - plainPlate.height) < 1, `the plate keeps its height (${plate.height} vs ${plainPlate.height})`);
  // (The stage is scaled down into the window: 22px of the 1080px stage.)
  const scale = stage.height / 1080;
  assert(Math.abs(row.height - 22 * scale) < 1.5, `the row is 22px of the stage (${row.height / scale})`);
  assert(score.height < plainScore.height && score.height > plainScore.height - 24 * scale, 'the score gives the row its room');
  const band = await stageBoxIn(page).locator('.score-area').first().boundingBox();
  assert(!!band && Math.abs(band.height / scale - 230) < 1, `the score band stays 230px (${band && band.height / scale})`);
  const text = await stageBoxIn(page).innerText();
  assert(!text.includes('Doom'), 'the host-only Doom never draws');

  /** Esc out of 👥 Players (the first one leaves a box or list in it, if one has the focus). */
  const closePlayers = async () => {
    const dlg = page.getByRole('dialog', { name: 'Players' });
    for (let i = 0; i < 3 && (await dlg.count()); i++) await page.keyboard.press('Escape');
    await dlg.waitFor({ state: 'detached' });
  };
  /**
   * An item of the menu 🎟 Tickets' line opens (a player's menu has a line per token they hold, Mario's too, each opening
   * that token's menu in its place: HOST-UX-SPEC 4.4).
   * @param {string} name
   */
  const tixItem = async (name) => {
    await openMenu(page).locator('.mrow', { hasText: '🎟 Tickets' }).locator('.rname').click();
    return openMenu(page).getByRole('menuitem', { name, exact: true });
  };
  section('The players’ cards (I) and menu in a board round: give tokens, ± Tickets; secrets stay off the stage');
  await play(counters);
  const panelBox = await box(hostPanelIn(page));
  const stageBefore = await box(stageBoxIn(page));
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('i');
  const win = page.getByRole('dialog', { name: 'Players' });
  await win.waitFor();
  // (It moves into the host panel's box once that's measured.)
  const inPanel = async () => {
    const b = await box(win);
    return b.y >= panelBox.y - 1 && b.y + b.height <= panelBox.y + panelBox.height + 1;
  };
  await until(inPanel, 3000).catch(() => {});
  const winBox = await box(win);
  assert(
    winBox.y >= panelBox.y - 1 && winBox.y + winBox.height <= panelBox.y + panelBox.height + 1,
    `one window: I opens 👥 Players, inside the host panel (${JSON.stringify(winBox)} in ${JSON.stringify(panelBox)})`,
  );
  assert((await win.locator('[data-place^="player:"]').getByRole('group', { name: "Ann's card" }).count()) === 1, 'Ann’s tokens and stats are under her row');
  const stageNow = await box(stageBoxIn(page));
  assert(Math.abs(stageNow.height - stageBefore.height) < 1 && Math.abs(stageNow.y - stageBefore.y) < 1, 'the stage keeps its size and place');
  const giveAnn = win.getByLabel('Give Ann a token');
  const offered = (await giveAnn.locator('option').allInnerTexts()).map((t) => t.trim());
  assert(
    offered.join(' | ') === '＋ Give a token… | 🎟 Tickets | 🔒 Token 1 | Mario | 🔒 Token 2 | ＋ New token…',
    `one window: ＋ Give a token… offers every token, the counters first, the 🔒 ones as “🔒 Token N” (${offered.join(' | ')})`,
  );
  await giveAnn.selectOption({ label: 'Mario' });
  await giveAnn.selectOption({ label: '🔒 Token 2' });
  await until(async () => (await rows().first().locator('[data-plate-chip]').count()) === 2);
  const annChips = (await rows().first().locator('[data-plate-chip]').allInnerTexts()).map((t) => t.trim());
  const stageText = await stageBoxIn(page).innerText();
  assert(
    annChips[1] === 'Mario 1' && !stageText.includes('Cursed') && !stageText.includes('a token'),
    `Ann’s plate shows “Mario 1” (a former item, its count even at 1); her 🔒 secret ring never draws, not even as “a token” (${annChips})`,
  );
  await closePlayers();
  await plates().first().click({ button: 'right' });
  const annMenu = await menuLines(page);
  assert(
    annMenu.includes('🎟 Tickets ×2') &&
      annMenu.some((l) => l.startsWith('Mario')) &&
      annMenu.includes('＋ Give a token…') &&
      annMenu.includes('👥 Their sheet · I') &&
      annMenu.includes('📺 Show their sheet · Shift+I') &&
      !/Doom|Cursed/.test(annMenu.join('|')) &&
      annMenu.filter((l) => l.includes('🔒')).every((l) => /^▶ Spend or use 🔒 Token \d$/.test(l)),
    `one window: Ann’s menu has a line a token, “🎟 Tickets ×2” (its count, as her plate shows it; HOST-UX-SPEC 4.4) and Mario, then ＋ Give a token…, 👥 Their sheet (I), a 🔒 token only as “▶ Spend or use 🔒 Token N” (every one, whatever it does), never by name nor a number (${annMenu})`,
  );
  await (await tixItem('＋ 1')).click();
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('3'));
  assert(true, '＋ Tickets from her menu: 🎟 3');
  await page.keyboard.press('Control+z');
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('2'));
  assert(true, 'Ctrl+Z: 🎟 2');
  await plates().first().click({ button: 'right' });
  await (await tixItem('✎ Set…')).click();
  const tixBox = page.getByRole('textbox', { name: 'Ann’s 🎟 Tickets' });
  await tixBox.waitFor();
  assert((await tixBox.inputValue()) === '', 'her ✎ Set… asks in the panel’s strip, without the value it has');
  await tixBox.fill('5');
  await tixBox.press('Enter');
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('5'));
  assert(true, '✎ Set… from her menu: 🎟 5');
  await page.keyboard.press('Control+z');
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('2'));
  // Her plate's 🎟 chip, right-clicked: its token menu, not hers, the same lines as in 👥 Players; its questions in the strip.
  const tixChip = rows().first().locator('[data-plate-chip="token"][data-token="f_tix"]');
  await tixChip.click({ button: 'right' });
  const chipLines = await menuLines(page);
  assert(
    chipLines.slice(0, 4).join('|') === '# 🎟 Tickets · Ann|− 1|＋ 1|✎ Set…' &&
      chipLines.includes('▶ Spend 1') &&
      chipLines.includes('Give to Bob…') &&
      !chipLines.some((l) => /^(Select|★ Make the picker|👥 Their sheet)/.test(l)) &&
      !chipLines.some((l) => /\b2\b/.test(l)),
    `one window: her plate's 🎟 chip opens the token menu (− 1 · ＋ 1 · ✎ Set…, ▶ Spend 1, Give to Bob…), not her player menu, never its value (${chipLines})`,
  );
  await openMenu(page).getByRole('menuitem', { name: '✎ Set…', exact: true }).click();
  const chipSet = page.getByRole('textbox', { name: 'Ann’s 🎟 Tickets' });
  await chipSet.waitFor();
  assert((await chipSet.inputValue()) === '' && (await confirmStrip(page).count()) === 1, 'its ✎ Set… asks in the panel’s strip, without the value it has');
  await chipSet.fill('4');
  await chipSet.press('Enter');
  await until(async () => (await tixChip.innerText()).includes('4'), { what: 'Ann’s 🎟 4 from the plate chip’s ✎ Set…' });
  assert(true, '✎ Set… from her plate’s chip: 🎟 4');
  await page.keyboard.press('Control+z');
  await until(async () => (await tixChip.innerText()).includes('2'));
  // (Give to Bob… asks how many in the strip, in a spin box starting at 1.)
  await tixChip.click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: 'Give to Bob…', exact: true }).click();
  const howMany = confirmStrip(page).getByRole('spinbutton', { name: 'How many' });
  await howMany.waitFor();
  const giveSays = (await confirmStrip(page).innerText()).replace(/\s+/g, ' ');
  assert(
    (await howMany.inputValue()) === '1' && giveSays.includes('How many 🎟 Tickets does Ann give Bob?'),
    `Give to Bob… asks how many in the strip, from 1 (${giveSays})`,
  );
  await confirmStrip(page).getByRole('button', { name: 'Cancel' }).click();
  await confirmStrip(page).waitFor({ state: 'detached' });
  // Her menu's 🎟 Tickets line (“🎟 Tickets ×2”) opens the same token menu in its place.
  await plates().first().click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '🎟 Tickets ×2', exact: true }).click();
  await until(async () => (await menuLines(page))[0] === '# 🎟 Tickets · Ann', { what: 'the 🎟 Tickets · Ann token menu in place of hers' });
  const nameLines = await menuLines(page);
  assert(nameLines.join('|') === chipLines.join('|'), `her menu’s 🎟 Tickets opens the token menu her plate’s chip has, the same lines (${nameLines})`);
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  // ▶ Spend or use 🔒 Token N from her menu never asks (Part 6 Q8: Ctrl+Z is the way back): one step in masked words.
  const undoSays = () => hostPanelIn(page).locator('button[title^="Undo"], button[title="Nothing to undo"]').first().getAttribute('title');
  const undoBefore = await undoSays();
  await plates().first().click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /^▶ Spend or use 🔒 Token \d$/ })
    .first()
    .click();
  await until(async () => (await undoSays()) !== undoBefore, { what: 'the spend, a step at once' });
  assert(!(await confirmStrip(page).count()), 'one window: her menu’s ▶ Spend or use 🔒 Token N asks nothing in the strip');
  const undoAfter = await undoSays();
  assert(!/Doom|Cursed/.test(undoAfter ?? ''), `it spends it, one step that never names it (${undoAfter})`);
  await page.keyboard.press('Control+z');
  await until(async () => (await undoSays()) === undoBefore);

  section('Shift+I: the selected player’s sheet on the stage, then the next selected, then off');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+I');
  const sheet = stageBoxIn(page).locator('.sheet');
  await sheet.waitFor();
  assert((await sheet.innerText()).includes('Bob'), 'Shift+I puts Bob’s sheet (the one selected) on the stage');
  await page.keyboard.press('Shift+I');
  await sheet.waitFor({ state: 'detached' });
  assert(
    !(await page.getByRole('dialog', { name: 'Players' }).count()),
    'Shift+I again takes it off (Bob was the only one selected), and never opens 👥 Players',
  );
  await page.keyboard.press('2');

  section('Points and a count in the same moment: one pop on the plate, the count joining it, no blip after');
  await page.waitForTimeout(2800); // the Ctrl+Z above is long forgotten
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await awardRowIn(page).locator('input').fill('100');
  await giveButtonIn(page).click();
  const annPop = plates().first().locator('[data-plate-pop]');
  await annPop.waitFor();
  await plates().first().click({ button: 'right' });
  await (await tixItem('＋ 1')).click();
  await annPop.locator('[data-plate-blip]').waitFor();
  const merged = (await annPop.innerText()).replace(/\s+/g, ' ').trim();
  assert(
    /^Ann \+\$100 · 🎟 \+1$/.test(merged) && (await plates().first().locator('.blip').count()) === 0,
    `one pop on Ann’s plate: “${merged}”, no blip beside it`,
  );
  await annPop.waitFor({ state: 'detached', timeout: 5000 });
  await page.waitForTimeout(300);
  assert((await plates().first().locator('.blip').count()) === 0, 'and no blip after it: the count was said with the pop');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('2'));

  section('A count changed during a clue says so at the foot of the stage; the board back, it isn’t said again');
  await boardIn(stageBoxIn(page)).locator('.tile').first().click();
  await stageBoxIn(page).locator('.slide-area').first().waitFor();
  await playerRowsIn(page).first().locator('.sel').click({ button: 'right' });
  await (await tixItem('＋ 1')).click();
  const footPop = stageBoxIn(page).locator('.pops [data-plate-blip]:not([inert])');
  await footPop.waitFor();
  const footText = (await footPop.innerText()).replace(/\s+/g, ' ').trim();
  assert(footText === 'Ann 🎟 +1', `during the clue (no plates up), ＋ Tickets pops at the foot: “${footText}”`);
  await page.keyboard.press('Control+z');
  await until(async () => (await stageBoxIn(page).locator('.pops [data-plate-blip]:not([inert])', { hasText: '−1' }).count()) === 1);
  assert(true, 'Ctrl+Z: “Ann 🎟 −1” there too');
  await page.keyboard.press('Escape');
  await plates().first().waitFor();
  await page.waitForTimeout(600);
  assert((await stageBoxIn(page).locator('.plate [data-plate-blip]').count()) === 0, 'back on the board, the plates don’t say it again');
  await stageBoxIn(page).locator('.tile:not(.used)').first().waitFor();

  section('Drag a 🎟 from plate to plate: one step, a coin blip, the stage as it was');
  const chipsOf = async (/** @type {number} */ i) =>
    (await rows().nth(i).locator('[data-plate-chip]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  const tixOn = (/** @type {number} */ i) => rows().nth(i).locator('[data-plate-chip="token"][data-token="f_tix"]');
  const tixOf = async (/** @type {number} */ i) => (await tixOn(i).innerText()).replace(/\s+/g, ' ').trim();
  await tixOn(0).dragTo(plates().nth(1));
  const moved = await until(async () => (await tixOf(0)) === '🎟 1' && (await tixOf(1)) === '🎟 3', 5000);
  assert(moved, `one of Ann’s 🎟 dragged onto Bob’s plate is his: 🎟 1 and 🎟 3 (${await chipsOf(0)} | ${await chipsOf(1)})`);
  const blip = plates().nth(1).locator('[data-plate-blip]');
  await blip.waitFor();
  assert((await blip.innerText()).replace(/\s+/g, ' ').includes('🎟 +1'), `a coin blip on Bob’s plate: “${await blip.innerText()}”`);
  const plateNow = await box(plates().nth(1));
  assert(Math.abs(plateNow.height - (await box(plates().first())).height) < 1, 'the blip never resizes the plate');
  const stageAfter = await box(stageBoxIn(page));
  assert(Math.abs(stageAfter.height - stageBefore.height) < 1 && Math.abs(stageAfter.y - stageBefore.y) < 1, 'the stage keeps its size and place');
  const dragSaid = (await toastsIn(page).allInnerTexts()).join(' | ');
  assert(dragSaid.includes('Ann gives 1 🎟 Tickets to Bob'), `the host is told what moved (${dragSaid})`);
  await page.keyboard.press('Control+z');
  const back = await until(async () => (await tixOf(0)) === '🎟 2' && (await tixOf(1)) === '🎟 2', 5000);
  assert(back, `one Ctrl+Z gives it back to Ann: 🎟 2 each (${await chipsOf(0)} | ${await chipsOf(1)})`);
  assert((await chipsOf(0)).includes('Mario 1'), 'her Mario stays where it was');

  await plates().nth(1).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
  await win.waitFor();
  assert(true, '👥 Their sheet opens 👥 Players');
  await closePlayers();
  await hostPanelIn(page).locator('button', { hasText: '👥' }).first().click();
  await win.getByRole('group', { name: "Bob's card" }).waitFor();
  assert(true, '👥 Players has each player’s tokens and stats');
  await closePlayers();

  section('A game’s and an opponent’s tokens: plates of their own, chips on the tools row, − 1 from the stage');
  await play((game) => {
    counters(game);
    game.statFields.push(
      { id: 'f_pot', name: 'Pot', type: 'number', start: 500, symbol: '🏦', audience: 'hud', display: 'counter', owner: 'game', onPlates: true },
      { id: 'f_boss', name: 'HP', type: 'number', start: 20, min: 0, audience: 'hud', display: 'counter', owner: 'opponent', opponent: 'Boss', onPlates: true },
      { id: 'f_secret', name: 'Mood', type: 'number', start: 9, audience: 'hidden', display: 'counter', owner: 'game' },
    );
  });
  const gamePlates = stageBoxIn(page).locator('[data-counter-plate]');
  await gamePlates.first().waitFor();
  const shownPlates = (await gamePlates.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  assert(shownPlates.length === 2 && shownPlates[0] === 'Pot 🏦500' && shownPlates[1] === 'Boss: HP 20', `Pot and Boss have plates (${shownPlates})`);
  assert(Math.abs((await box(stageBoxIn(page))).height - plainStage.height) < 1, 'the stage keeps its size');
  const boardChip = toolsRowIn(page).locator('[data-counter-chip]');
  await boardChip.waitFor();
  const boardChipText = (await boardChip.innerText()).replace(/\s+/g, ' ').trim();
  assert(
    boardChipText === '🏦 Pot 500 · 1 more ▾',
    `one window: the 🏦 chip on the tools row lists Pot and Boss though their plates are up (Mood is host only: not there) (${boardChipText})`,
  );
  const panelText = await page.locator('.play > .panel').innerText();
  assert(!panelText.includes('Mood'), 'one window: nothing in the host panel names the host-only token');
  // 👥 Players' 🏦 The game line: every game and opponent token, a host-only one as ••• (± still work, unseen).
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('i');
  const playersWin = page.getByRole('dialog', { name: 'Players' });
  const gameLine = playersWin.locator('[data-game-counters]');
  await gameLine.waitFor();
  const lineText = (await gameLine.innerText()).replace(/\s+/g, ' ');
  assert(
    lineText.startsWith('🏦 The game') &&
      (await gameLine.getByRole('spinbutton', { name: 'Pot', exact: true }).inputValue()) === '500' &&
      (await gameLine.getByRole('spinbutton', { name: 'Boss: HP', exact: true }).inputValue()) === '20' &&
      !lineText.includes('9') &&
      !lineText.includes('Mood') &&
      lineText.includes('🔒 Token 2') &&
      lineText.includes('•••'),
    `one window: 👥 Players’ 🏦 The game line has Pot 500 and Boss: HP 20, the host-only Mood as “🔒 Token 2” ••• (its name off stream too) (${lineText})`,
  );
  assert(
    !(await playersWin.locator('[data-place^="player:"]').getByText('Pot').count()),
    'no player’s card lists the game’s tokens (they’re the game’s, not Ann’s)',
  );
  await gameLine.getByRole('button', { name: 'Pot plus 1' }).click();
  await until(async () => (await gamePlates.first().innerText()).includes('501'));
  assert(true, 'Pot’s ＋ there makes it 501 on its plate');
  // Mood's 🔒 with the keys: Enter, Tab from Not yet to 👁 Reveal, Enter. The 🔒 goes with the ask, and the keys stay on
  // Mood's chip (its ▾), never falling to the page. Ctrl+Z hides it again.
  const moodLock = gameLine.getByRole('button', { name: '🔒 Token 2: reveal to viewers…', exact: true });
  await moodLock.focus();
  await page.keyboard.press('Enter');
  await playersWin.locator('[data-ask][data-ready]').waitFor();
  await page.keyboard.press('Tab');
  const onMoodReveal = await page.evaluate(() => document.activeElement?.textContent?.trim());
  assert(onMoodReveal === '👁 Reveal', `Tab from Not yet reaches 👁 Reveal (${onMoodReveal})`);
  await page.keyboard.press('Enter');
  await until(async () => (await gamePlates.count()) === 3, { what: 'Mood’s plate beside Pot’s and Boss’s' });
  const moodKeys = await until(async () =>
    gameLine.locator('[data-game-counter="f_secret"]').evaluate((c) => {
      const a = document.activeElement;
      return a && c.contains(a) ? (a.getAttribute('aria-label') ?? '') : null;
    }),
  );
  assert(
    typeof moodKeys === 'string' && moodKeys.endsWith(': more'),
    `👁 Reveal with the keys on 🏦 The game: they stay on Mood’s chip, on its ▾ (${moodKeys})`,
  );
  await closePlayers();
  await page.keyboard.press('Control+z');
  await until(async () => (await gamePlates.count()) === 2, { what: 'Mood off the plates again' });
  assert(true, 'Ctrl+Z: Mood is off the plates again, Pot and Boss stay');
  await gamePlates.nth(1).click({ button: 'right' });
  const lines = await menuLines(page);
  assert(
    lines.join('|').includes('− 1') && lines.includes('Hide from the plates') && !lines.join('|').includes('20'),
    `Boss’s menu: − 1, ＋ 1, ✎ Set…, Hide from the plates, never its value (${lines})`,
  );
  await openMenu(page).getByRole('menuitem', { name: '− 1' }).click();
  await until(async () => (await gamePlates.nth(1).innerText()).includes('19'));
  assert(true, 'Boss − 1 from the stage: 19');
  await page.keyboard.press('Control+z');
  await until(async () => (await gamePlates.nth(1).innerText()).includes('20'));
  assert(true, 'Ctrl+Z puts Boss back to 20');
  await gamePlates.nth(1).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '✎ Set…' }).click();
  const setBox = page.getByRole('textbox', { name: 'Boss: HP', exact: true });
  await setBox.waitFor();
  assert((await setBox.inputValue()) === '', 'the ✎ Set box doesn’t show the value it has');
  await setBox.fill('7');
  await setBox.press('Enter');
  await until(async () => (await gamePlates.nth(1).innerText()).includes('7'));
  assert(true, '✎ Set… makes it 7');
  // (The Pot's ✎ Set… names it as before, without its 🏦; its menu's heading keeps it.)
  await gamePlates.nth(0).click({ button: 'right' });
  assert((await menuLines(page))[0] === '# 🏦 Pot', 'the Pot’s menu is headed 🏦 Pot');
  await openMenu(page).getByRole('menuitem', { name: '✎ Set…' }).click();
  await page.getByRole('textbox', { name: 'Pot', exact: true }).waitFor();
  const potAsks = (await confirmStrip(page).innerText()).replace(/\s+/g, ' ');
  assert(potAsks.includes('Pot’s new value:') && !potAsks.includes('🏦 Pot’s'), `the Pot’s ✎ Set… asks “Pot’s new value:” (${potAsks})`);
  await confirmStrip(page).getByRole('button', { name: 'Cancel' }).click();
  await confirmStrip(page).waitFor({ state: 'detached' });
  // A clue open: no plates on the stage, and the 🏦 chip is the same (Esc back to the board: still there).
  await boardIn(stageBoxIn(page)).locator('.tile').first().click();
  const clueChip = toolsRowIn(page).locator('[data-counter-chip]');
  await until(async () => !(await gamePlates.count()));
  const clueChipText = (await clueChip.innerText()).replace(/\s+/g, ' ').trim();
  assert(clueChipText === '🏦 Pot 501 · 1 more ▾', `a clue open (no plates drawn): the 🏦 chip still lists Pot and Boss (${clueChipText})`);
  await page.keyboard.press('Escape');
  await gamePlates.first().waitFor();
  assert((await clueChip.count()) === 1, 'back on the board, their plates have them and the 🏦 chip stays: it never comes and goes');

  section('A game token without a plate: one 🏦 chip on the tools row, opening the Bank: − value ＋ and 👁 Show on the plates there');
  await play((game) => {
    counters(game);
    game.statFields.push(
      { id: 'f_pot', name: 'Pot', type: 'number', start: 500, symbol: '🏦', audience: 'hud', display: 'counter', owner: 'game' },
      { id: 'f_boss', name: 'HP', type: 'number', start: 20, min: 0, audience: 'hud', display: 'counter', owner: 'opponent', opponent: 'Boss' },
    );
  });
  const chip = toolsRowIn(page).locator('[data-counter-chip]');
  assert((await chip.count()) === 1, 'one chip for both');
  const chipText = (await chip.innerText()).replace(/\s+/g, ' ').trim();
  assert(chipText === '🏦 Pot 500 · 1 more ▾', `it reads “🏦 Pot 500 · 1 more ▾”: the first one’s value, and how many more (${chipText})`);
  await chip.click();
  const bankGame = toolsRowIn(page).getByRole('dialog', { name: 'Bank' }).locator('[data-game-counters]');
  await bankGame.waitFor();
  const potBox = bankGame.getByRole('spinbutton', { name: 'Pot', exact: true });
  assert(
    (await potBox.inputValue()) === '500' && (await bankGame.getByRole('spinbutton', { name: 'Boss: HP', exact: true }).inputValue()) === '20',
    'it opens the Bank: The game at its top, Pot 500 and Boss: HP 20, each with − and ＋ (its old menu’s − 1, ＋ 1, ✎ Set…)',
  );
  await bankGame.getByRole('button', { name: 'Pot plus 1' }).click();
  await until(async () => (await chip.innerText()).includes('501'));
  assert(true, '＋ there: Pot 501');
  await page.keyboard.press('Control+z');
  await until(async () => (await chip.innerText()).includes('500'));
  assert(true, 'Ctrl+Z: 500');
  await potBox.fill('42');
  await potBox.press('Enter');
  await until(async () => (await chip.innerText()).includes('42'));
  assert(true, 'its value box sets it: 42 (✎ Set…)');
  await bankGame.getByRole('button', { name: 'Boss: HP: more' }).click();
  const bossMenu = await menuLines(page);
  assert(bossMenu.join('|') === '# Boss: HP|👁 Show on the plates', `Boss’s ▾: 👁 Show on the plates, never a value (${bossMenu})`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await toolsRowIn(page).getByRole('dialog', { name: 'Bank' }).waitFor({ state: 'detached' });

  section('Convert at the top of 👥 Players: any token the players hold, for the players picked there (the selected first), one step');
  await play((game) => {
    counters(game);
    // (Gold as a game from before tokens has it, “Spent in shops” ticked: opening it drops the tick.)
    game.statFields.push({ id: 'f_gold', name: 'Gold', type: 'number', start: 300, min: 0, currency: true, symbol: '🪙', audience: 'hud', display: 'counter' });
  });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('i');
  const conv = page.getByRole('dialog', { name: 'Players' }).getByRole('group', { name: 'Convert score' });
  await conv.waitFor();
  const convToken = conv.getByLabel('Token to convert');
  const convOffers = (await convToken.locator('option').allInnerTexts()).map((t) => t.trim()).join(' | ');
  assert(
    convOffers === 'Tickets | 🔒 Token 1 | Gold | Mario | 🔒 Token 2',
    `it offers every token the players hold, the 🔒 ones as “🔒 Token N” in one window (${convOffers})`,
  );
  await convToken.selectOption({ label: 'Gold' });
  const picked = async () => conv.locator('button[aria-pressed="true"]').evaluateAll((bs) => bs.map((b) => b.textContent?.trim()));
  assert(JSON.stringify(await picked()) === '["Ann"]', `it starts with the selected player, Ann (${await picked()})`);
  assert(await conv.getByRole('button', { name: 'Score → Gold' }).isDisabled(), 'with no amount typed, its buttons wait');
  await conv.getByRole('button', { name: 'Cy', exact: true }).click();
  await conv.getByLabel('Amount to convert').fill('100');
  await conv.getByRole('button', { name: 'Gold → Score' }).click();
  const plateTexts = async () => (await plates().allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  const converted = await until(async () => {
    const [a, b, c] = await plateTexts();
    return a.includes('$100') && b.includes('$0') && c.includes('$100');
  }, 5000);
  assert(converted, `Gold → Score: Ann and Cy have $100, Bob’s $0 untouched (${await plateTexts()})`);
  await closePlayers();
  await page.keyboard.press('Control+z');
  const undone = await until(async () => (await plates().first().innerText()).includes('$0') && (await plates().nth(2).innerText()).includes('$0'), 5000);
  assert(undone, 'one Ctrl+Z takes back both');
  await page.keyboard.press('1');

  section('🛒 Shop… on the board: it charges Tickets, Mario bought onto the plate; Ctrl+Z');
  await play((game) => {
    counters(game);
    game.shops = [{ id: 'sh_market', name: 'Market', currency: 'f_tix', stock: [{ item: 'i_mario', price: 1, qty: null }] }];
  });
  await toolsRowIn(page).getByRole('button', { name: '🛒 Shop… ▾' }).click();
  await openMenu(page).getByRole('menuitem', { name: 'Market' }).click();
  await stageBoxIn(page).locator('[data-ware]').first().waitFor();
  // (Nobody selected and nobody's turn: the shop's box asks who's buying first, never the first player by itself,
  // HOST-UX-SPEC 4.3. Ann is, picked there.)
  const buyerAsk = hostPanelIn(page).locator('[data-buyer-ask]');
  assert((await buyerAsk.innerText()).trim() === 'Who’s buying? (1–9)', `nobody selected, the shop's box asks who's buying (${await buyerAsk.innerText()})`);
  await hostPanelIn(page).locator('[data-tool-controls] .chip[data-player-id]').first().click();
  await buyerAsk.waitFor({ state: 'detached' });
  {
    // The shop over the board stops above the score bar (as the Final's wagers do): the plates stay in sight, the
    // buyer's lit, and with Tickets on her plate it doesn't say them again.
    const ov = await box(stageBoxIn(page).locator('.ov'));
    const bar = await box(stageBoxIn(page).locator('.board-screen .score-area'));
    assert(ov.y + ov.height <= bar.y + 1, `the shop leaves the score bar in sight (shop to ${Math.round(ov.y + ov.height)}, bar from ${Math.round(bar.y)})`);
    const who = (await stageBoxIn(page).locator('.shop .who').innerText()).replace(/\s+/g, ' ').trim();
    assert(who === 'Ann is shopping', `the shop says who's shopping, her Tickets on her plate (“${who}”)`);
    assert(
      await plates()
        .first()
        .evaluate((el) => el.classList.contains('picker')),
      'Ann’s plate, the buyer’s, is lit',
    );
  }
  {
    // On a laptop's 1280×720, the shop's name is on its Buyer line, so its Buy row is in sight in the panel.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    const buy = hostPanelIn(page).getByRole('button', { name: /^Mario · / });
    const seen = await buy.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 3);
      return !!hit && el.contains(hit);
    });
    const head = (await hostPanelIn(page).locator('[data-tool-controls] .row').first().innerText()).replace(/\s+/g, ' ');
    assert(seen && head.startsWith('🛒 Market Buyer:'), `1280×720: the shop's Buy row is whole in sight, its name on the Buyer line (“${head}”)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(300);
  }
  await hostPanelIn(page)
    .getByRole('button', { name: /^Mario · / })
    .click();
  await until(async () => (await rows().first().locator('[data-plate-chip]').allInnerTexts()).join('|').replace(/\s+/g, ' ').includes('🎟 1'));
  const bought = (await rows().first().locator('[data-plate-chip]').allInnerTexts()).map((t) => t.trim());
  assert(bought.length === 2 && bought[1] === 'Mario 1', `Ann (picked in the box) buys Mario for a ticket: “🎟 1” and “Mario 1” on her plate (${bought})`);
  assert(Math.abs((await box(stageBoxIn(page))).height - plainStage.height) < 1, 'the shop on the stage keeps its size');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await until(async () => (await rows().first().locator('[data-plate-chip]').count()) === 1);
  assert(
    (await rows().first().locator('[data-plate-chip]').innerText()).replace(/\s+/g, ' ').trim() === '🎟 2',
    'Ctrl+Z takes the purchase back as one step: 🎟 2, no Mario',
  );
  await plates().nth(1).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '🛒 Shop for Bob' }).click();
  await stageBoxIn(page).locator('[data-ware]').first().waitFor();
  const buyerNow = hostPanelIn(page).locator('button.chip[aria-pressed="true"][data-player-id]');
  assert((await buyerNow.innerText()).includes('Bob'), `🛒 Shop for Bob, from his menu: the shop with Bob buying (${await buyerNow.innerText()})`);
  await page.keyboard.press('Escape');

  section('With the audience window: I opens 👥 Players with the cards');
  await play(
    (game) => {
      counters(game);
      // (One of a kind, 🔒: what moving it asks is checked below. A bar, so that it's on the menu of who hasn't got it too.)
      game.statFields.push({ id: 'f_crown', name: 'Crown', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'hidden', display: 'bar' });
    },
    { dual: true },
  );
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('i');
  const dualWin = page.getByRole('dialog', { name: 'Players' });
  await dualWin.waitFor();
  assert((await dualWin.getByRole('group', { name: "Ann's card" }).count()) === 1, 'two windows: I opens 👥 Players with the cards');
  await dualWin.getByLabel('Give Bob a token').selectOption({ label: 'Crown' });
  await closePlayers();
  assert(true, 'Esc puts it away');

  section('What the panel’s strip asks keeps what’s typed while the game goes on under it: a score, a token as the audience window closes');
  {
    const strip = confirmStrip(page);
    /** This question, marked, so one asked afresh in its place is told apart. */
    const mark = async () => {
      await strip.locator('[data-ask][data-ready]').waitFor();
      await strip.locator('[data-ask]').evaluate((el) => el.setAttribute('data-first-asked', ''));
    };
    const same = async () => (await strip.locator('[data-ask][data-first-asked][data-ready]').count()) === 1;
    /** An item of Ann's menu (a token's line by its name: "Doom ×7", one of a kind "Crown"). */
    const annMenu = async (/** @type {string} */ item) => {
      await plates().first().click({ button: 'right', force: true });
      await openMenu(page)
        .getByRole('menuitem', { name: new RegExp(`^${item}( ×-?\\d+)?$`) })
        .click();
    };
    const annScore = async () => (await plates().first().locator('.score').innerText()).replace(/[^\d-]/g, '');
    const undo = hostPanelIn(page).locator('button[title^="Undo:"]').first();
    const redo = hostPanelIn(page).locator('button[title^="Redo:"]').first();
    await setScore('Ann', 500);
    await until(async () => (await annScore()) === '500', { what: 'Ann on 500' });
    await annMenu('✎ Set the score…');
    const scoreBox = strip.getByRole('textbox');
    await mark();
    assert((await scoreBox.inputValue()) === '500', '✎ Set the score… starts with the score she has');
    await undo.click();
    await until(async () => (await annScore()) === '0', { what: 'Ann back on 0' });
    assert(
      (await same()) && (await scoreBox.inputValue()) === '0',
      `her score changed, nothing typed yet: the box goes with it (${await scoreBox.inputValue()})`,
    );
    await scoreBox.fill('800');
    await redo.click();
    await until(async () => (await annScore()) === '500', { what: 'Ann on 500 again' });
    assert((await same()) && (await scoreBox.inputValue()) === '800', `changed again: what was typed stays (${await scoreBox.inputValue()})`);
    await scoreBox.press('Enter');
    await until(async () => (await annScore()) === '800', { what: 'Ann on the 800 typed' });
    await strip.waitFor({ state: 'detached' });

    // A 🔒 token, named for the host while the audience window is up; that window closed, this one is on stream.
    await annMenu('Doom');
    await openMenu(page).getByRole('menuitem', { name: '✎ Set…', exact: true }).click();
    await mark();
    const doomBox = strip.getByRole('textbox');
    assert((await strip.innerText()).includes('Doom'), 'with the audience window, ✎ Set… names the 🔒 token');
    await doomBox.pressSequentially('4');
    const aud = page
      .context()
      .pages()
      .find((p) => p !== page && p.url().endsWith('#audience'));
    if (!aud) throw new Error('no audience window');
    await aud.close();
    await hostPanelIn(page).locator('[data-audience-lost]').waitFor();
    const masked = await strip.evaluate((el) => ({
      words: [
        el.textContent,
        ...[...el.querySelectorAll('*')].flatMap((x) => [x.getAttribute('aria-label'), x.getAttribute('placeholder'), x.getAttribute('title')]),
      ].join(' '),
      typed: el.querySelector('input')?.value,
      keys: document.activeElement === el.querySelector('input'),
    }));
    const stillAsked = await same();
    // (At once, as a host on the way to it would.)
    await strip.getByRole('button', { name: '✎ Set', exact: true }).click();
    assert(
      !masked.words.includes('Doom') && masked.words.includes('🔒 Token 1'),
      `the audience window closed: the question says “🔒 Token 1” at once, its name nowhere in it (${masked.words.replace(/\s+/g, ' ').trim()})`,
    );
    assert(stillAsked && masked.typed === '4' && masked.keys, `the same question, the 4 typed still in its box and the keys too (${masked.typed})`);
    await strip.waitFor({ state: 'detached', timeout: 3000 });
    await until(async () => (await undo.getAttribute('title'))?.includes('Ann’s tokens changed'), { what: 'the token set (↶ Undo says so)' });
    assert(true, 'and ✎ Set pressed just then sets it');

    // ＋ 1 on a 🔒 one of a kind Bob holds asks to move it: its name goes as the window closes, and who holds it.
    const [aud2] = await Promise.all([page.waitForEvent('popup'), hostPanelIn(page).getByRole('button', { name: 'Reopen (A)' }).click()]);
    await hostPanelIn(page).locator('[data-audience-lost]').waitFor({ state: 'detached' });
    await annMenu('Crown');
    await openMenu(page).getByRole('menuitem', { name: '＋ 1', exact: true }).click();
    await mark();
    const moveSays = async () => (await strip.innerText()).replace(/\s+/g, ' ');
    assert((await moveSays()).includes('Bob has Crown: move to Ann?'), `with the audience window, ＋ 1 asks to move it by name (${await moveSays()})`);
    // Nobody holds it any more: nothing to ask, and it isn't asked again by itself once Bob has it back.
    const bobMenu = async (/** @type {string} */ item) => {
      await plates().nth(1).click({ button: 'right', force: true });
      await openMenu(page).getByRole('menuitem', { name: 'Crown', exact: true }).click();
      await openMenu(page).getByRole('menuitem', { name: item, exact: true }).click();
    };
    await bobMenu('− 1');
    await strip.waitFor({ state: 'detached' });
    await bobMenu('＋ 1');
    await sleep(300);
    assert((await strip.count()) === 0, 'Bob’s Crown taken away and given back: the question that went isn’t asked again by itself');
    await annMenu('Crown');
    await openMenu(page).getByRole('menuitem', { name: '＋ 1', exact: true }).click();
    assert((await moveSays()).includes('Bob has Crown: move to Ann?'), `(Bob has it: ＋ 1 on Ann asks again) (${await moveSays()})`);
    await mark();
    await aud2.close();
    await hostPanelIn(page).locator('[data-audience-lost]').waitFor();
    const moveMasked = `${await moveSays()} ${await strip.locator('[data-ask]').getAttribute('aria-label')}`;
    assert(
      (await same()) && /Someone else has 🔒 Token \d: move it to Ann\?/.test(moveMasked) && !/Crown|Bob/.test(moveMasked),
      `the audience window closed: the same question names neither it nor who holds it (${moveMasked})`,
    );
    await strip.getByRole('button', { name: 'Cancel' }).click();
    await strip.waitFor({ state: 'detached' });

    // The same asked on her card in 👥 Players.
    const [aud3] = await Promise.all([page.waitForEvent('popup'), hostPanelIn(page).getByRole('button', { name: 'Reopen (A)' }).click()]);
    await hostPanelIn(page).locator('[data-audience-lost]').waitFor({ state: 'detached' });
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('i');
    const cards = dualWin;
    await cards.waitFor();
    await cards.getByLabel('Give Ann a token').selectOption({ label: 'Crown' });
    const cardAsk = cards.getByRole('group', { name: "Ann's card" }).locator('[data-ask]');
    await cardAsk.getByText('Bob has Crown: move to Ann?').waitFor();
    // (Bob's Crown is a line on his card: its menu has − 1. HOST-UX-SPEC 4.4.)
    const bobCrown = cards.getByRole('group', { name: "Bob's card" }).locator('[data-token="f_crown"] .ln');
    await bobCrown.click();
    await openMenu(page).getByRole('menuitem', { name: '− 1', exact: true }).click();
    await cardAsk.waitFor({ state: 'detached' });
    await cards.getByLabel('Give Bob a token').selectOption({ label: 'Crown' });
    await bobCrown.waitFor();
    await sleep(300);
    assert((await cardAsk.count()) === 0, 'nor on her card, the same way');
    await cards.getByLabel('Give Ann a token').selectOption({ label: 'Crown' });
    await cardAsk.getByText('Bob has Crown: move to Ann?').waitFor();
    await aud3.close();
    await hostPanelIn(page).locator('[data-audience-lost]').waitFor({ state: 'attached' });
    const cardSays = (await cardAsk.innerText()).replace(/\s+/g, ' ');
    assert(/Someone else has 🔒 Token \d: move it to Ann\?/.test(cardSays) && !/Crown|Bob/.test(cardSays), `and so on her card in 👥 Players (${cardSays})`);
    await cardAsk.getByRole('button', { name: 'Cancel' }).click();
    await closePlayers();
  }

  section('🛒 Shop, as the audience window closes: a price in a 🔒 token, and a 🔒 one-of-a-kind ware’s stock, as one window shows them');
  await play(
    (game) => {
      counters(game);
      game.statFields.push({ id: 'f_crown', name: 'Crown', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'hidden', display: 'counter' });
      game.shops = [{ id: 'sh_secret', name: 'Back room', currency: 'f_doom', stock: ['i_mario', 'f_crown'].map((item) => ({ item, price: 43, qty: 1 })) }];
    },
    { dual: true },
  );
  {
    const panel = hostPanelIn(page);
    const closeAudience = async () => {
      const aud = page
        .context()
        .pages()
        .find((p) => p !== page && p.url().endsWith('#audience'));
      if (!aud) throw new Error('no audience window');
      await aud.close();
      await panel.locator('[data-audience-lost]').waitFor();
    };
    const reopen = async () => {
      await Promise.all([page.waitForEvent('popup'), panel.getByRole('button', { name: 'Reopen (A)' }).click()]);
      await panel.locator('[data-audience-lost]').waitFor({ state: 'detached' });
    };
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('i');
    const players = page.getByRole('dialog', { name: 'Players' });
    await players.waitFor();
    await players.getByLabel('Give Bob a token').selectOption({ label: 'Crown' });
    await closePlayers();
    await toolsRowIn(page).getByRole('button', { name: '🛒 Shop… ▾' }).click();
    await openMenu(page).getByRole('menuitem', { name: 'Back room' }).click();
    const shopBox = page.locator('[data-tool-controls]');
    // (Nobody selected, nobody's turn: its box asks who's buying first, HOST-UX-SPEC 4.3. Ann is.)
    await shopBox.locator('[data-buyer-ask]').waitFor();
    await shopBox.locator('.chip[data-player-id]').first().click();
    const priceBox = shopBox.getByRole('spinbutton', { name: 'Price' });
    const otherPrice = async () => {
      await shopBox.locator('[data-ask][data-ready]').waitFor();
      await shopBox.getByRole('button', { name: 'Other price…' }).click();
    };
    await shopBox.getByRole('button', { name: /^Mario · / }).click();
    await otherPrice();
    assert((await priceBox.inputValue()) === '43', `with the audience window, Other price… starts at the price (${await priceBox.inputValue()})`);
    await closeAudience();
    assert(
      (await priceBox.inputValue()) === '' && !(await shopBox.innerText()).includes('43'),
      `that window closed: the box is blank, as in one window, the price masked everywhere in the shop’s box (“${await priceBox.inputValue()}”)`,
    );
    assert(await priceBox.evaluate((b) => b === document.activeElement), 'the keys still in it');
    await reopen();
    await priceBox.fill('42');
    await closeAudience();
    assert((await priceBox.inputValue()) === '', `a price typed with the audience window goes too (“${await priceBox.inputValue()}”)`);
    // (Out of the price, then out of "Not enough…".)
    for (const left of [1, 0]) {
      await shopBox.locator('[data-ask][data-ready]').getByRole('button', { name: 'Cancel' }).click();
      await until(async () => (await shopBox.locator('[data-ask]').count()) === left, { what: 'the question answered' });
    }
    await reopen();

    // The Crown, which Bob holds: none left to the host, one to viewers (who'd else learn that someone has it).
    const stockBox = shopBox.getByRole('spinbutton', { name: 'Stock left' });
    await shopBox.getByRole('button', { name: 'Change the stock of Crown' }).click();
    assert((await stockBox.inputValue()) === '0', `with the audience window, 📦 on the Crown Bob holds starts at 0 (${await stockBox.inputValue()})`);
    await closeAudience();
    assert((await stockBox.inputValue()) === '1', `that window closed: it starts at 1, as 📦 does in one window (${await stockBox.inputValue()})`);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }

  section('20 players with four tokens each on the plates: “+N”, nothing cut off');
  await play(twenty);
  await rows().first().waitFor();
  assert((await rows().count()) === 20, 'every plate has its row');
  assert((await stageBoxIn(page).locator('[data-plate-more]').count()) === 20, 'each plate says “+N” for what doesn’t fit');
  const cut = await rows().evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
  assert(cut === 0, `no row is wider than its plate (${cut} cut off)`);

  section('A plate’s “+N” opens the rest of that player’s tokens: drag one or click it for Give to… (one window)');
  {
    const list = () => plateMoreIn(page);
    const lines = () => list().locator('[data-plate-more-line]');
    const more = (/** @type {number} */ i) => plates().nth(i).locator('[data-plate-more]');
    const pickerIs = () =>
      plates().evaluateAll((els) =>
        els
          .filter((el) => el.classList.contains('picker'))
          .map((el) => el.getAttribute('data-player-id'))
          .join(),
      );
    const lineText = async (/** @type {number} */ i) => (await lines().nth(i).innerText()).replace(/\s+/g, ' ').trim();
    /** Whether `l` lies inside the host panel and clear of the stage viewers see. */
    const inPanel = async (/** @type {import('playwright-core').Locator} */ l) => {
      const b = await box(l);
      const p = await box(hostPanelIn(page));
      const st = await box(stageBoxIn(page));
      const inside = b.x >= p.x - 1 && b.y >= p.y - 1 && b.x + b.width <= p.x + p.width + 1 && b.y + b.height <= p.y + p.height + 1;
      const clear = b.y >= st.y + st.height - 1 || b.y + b.height <= st.y + 1 || b.x >= st.x + st.width - 1 || b.x + b.width <= st.x + 1;
      return inside && clear;
    };
    const tokens = ['f0', 'f1', 'f2', 'f3'];
    // (P2 picks, so a change would show.)
    const p2 = await box(plates().nth(1));
    await page.mouse.click(p2.x + p2.width / 2, p2.y + 12);
    await until(async () => (await pickerIs()) === 'p2', 5000);
    const before = await pickerIs();
    const tip = await more(0).getAttribute('title');
    assert(tip === '4 more: 🎟 12, ❤ 12, ⭐ 12, 💎 12. Click for the list', `“+N” says what it stands for, and that a click lists them (${tip})`);
    await more(0).click();
    await list().waitFor();
    const onPlate = await rows()
      .nth(0)
      .locator('[data-plate-chip="token"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-token')));
    const listed = await lines().evaluateAll((els) => els.map((el) => el.getAttribute('data-token')));
    assert(
      JSON.stringify(listed) === JSON.stringify(tokens.filter((t) => !onPlate.includes(t))),
      `clicking P1’s “+N” lists exactly the chips her plate doesn’t show, in its order (${listed} | on the plate: ${onPlate})`,
    );
    assert((await list().getAttribute('aria-label')) === 'P1’s other tokens', `it’s named for her (${await list().getAttribute('aria-label')})`);
    assert(before === 'p2' && (await pickerIs()) === before, `the click didn’t change the picker (${before} → ${await pickerIs()})`);
    assert(await inPanel(list()), 'one window, the plates at the bottom: the list lies in the host panel, clear of the stage');
    assert((await lines().first().getAttribute('title')) === '🎟 C0 12', `a line’s tooltip: “${await lines().first().getAttribute('title')}”`);
    assert((await lineText(0)).includes('C0') && (await lineText(0)).includes('12'), `a line: its emoji, name and count (${await lineText(0)})`);

    // Click a line: its token menu, in the panel; Give to P2… asks how many in the strip, so the list closes first.
    await lines().first().click();
    const give = openMenu(page).getByRole('menuitem', { name: 'Give to P2…' });
    await give.waitFor();
    assert(await inPanel(openMenu(page)), 'its token menu stays in the panel too');
    await give.click();
    await list().waitFor({ state: 'detached' });
    const strip = confirmStrip(page);
    await strip.getByRole('spinbutton', { name: 'How many' }).press('Enter');
    await strip.waitFor({ state: 'detached' });
    const given = await until(
      async () => (await more(0).getAttribute('title'))?.includes('🎟 11') && (await more(1).getAttribute('title'))?.includes('🎟 13'),
      5000,
    );
    assert(given, `Give to P2… moves one: P1 🎟 11, P2 🎟 13 (${await more(0).getAttribute('title')} | ${await more(1).getAttribute('title')})`);

    // Drag a line onto another plate: one goes, the list stays open and follows; one Ctrl+Z takes it back.
    await more(0).click();
    await list().waitFor();
    await lines().nth(1).dragTo(plates().nth(2));
    const dragged = await until(async () => (await lineText(1)).includes('11') && (await more(2).getAttribute('title'))?.includes('❤ 13'), 5000);
    assert(dragged, `a ❤ dragged from the list onto P3’s plate is hers, and the list follows: “${await lineText(1)}” (${await more(2).getAttribute('title')})`);
    assert(await list().isVisible(), 'the list stays open through the drag');
    const dragSaid = (await toastsIn(page).allInnerTexts()).join(' | ');
    assert(dragSaid.includes('P1 gives 1 ❤ C1 to P3'), `the host is told what moved, as a plate drag says it (${dragSaid})`);
    await page.keyboard.press('Control+z');
    assert(await until(async () => (await lineText(1)).includes('12'), 5000), `one Ctrl+Z gives it back: “${await lineText(1)}”`);

    // A click on another plate: the list closes, and that plate's player is the picker, in one click.
    const p5 = await box(plates().nth(4));
    await page.mouse.click(p5.x + p5.width / 2, p5.y + 12);
    await list().waitFor({ state: 'detached' });
    assert((await pickerIs()) === 'p5', `a click on P5’s plate closes the list and makes her the picker (${await pickerIs()})`);

    // Esc closes it, and nothing else; "+N" again closes it too.
    await more(0).click();
    await list().waitFor();
    await page.keyboard.press('Escape');
    await list().waitFor({ state: 'detached' });
    assert((await pickerIs()) === 'p5' && (await boardIn(stageBoxIn(page)).isVisible()), 'Esc closes the list and nothing else');
    await more(0).click();
    await list().waitFor();
    await more(0).click();
    await list().waitFor({ state: 'detached' });
    assert(true, '“+N” clicked again closes it');

    // A key that opens a window over the panel in one window (I: 👥 Players): the list closes, and Esc closes the window.
    await more(0).click();
    await list().waitFor();
    await page.keyboard.press('i');
    const players = page.getByRole('dialog', { name: 'Players' });
    await players.waitFor();
    await list().waitFor({ state: 'detached', timeout: 3000 });
    await page.keyboard.press('Escape');
    await players.waitFor({ state: 'detached', timeout: 3000 });
    assert(true, 'with the list open, I then Esc: the list closed as 👥 Players opened, and Esc closes 👥 Players');

    // L (the 📜 Log, no use:modal window): the list closes as it opens, so one Esc closes the Log, not the list unseen.
    await more(0).click();
    await list().waitFor();
    await page.keyboard.press('l');
    await logIn(page).waitFor();
    await page.keyboard.press('Escape');
    assert(await until(async () => !(await logIn(page).count()), 3000), 'with the list open, L then one Esc: the 📜 Log closes');
    assert(!(await list().count()), 'and the list is gone, not left open under the Log');

    // Shift+B, a key (no press outside it), opens the 🏦 Bank: the list closes, one box at a time.
    await more(0).click();
    await list().waitFor();
    await page.keyboard.press('Shift+B');
    const bankBox = toolsRowIn(page).getByRole('dialog', { name: 'Bank' });
    await bankBox.waitFor();
    await list().waitFor({ state: 'detached', timeout: 3000 });
    assert(true, 'Shift+B with the list open: the Bank opens and the list closes');
    await page.keyboard.press('Shift+B');
    await bankBox.waitFor({ state: 'detached' });

    // ✎ Set… from a line asks in the strip: the list closes first.
    await more(0).click();
    await lines().first().click();
    await openMenu(page).getByRole('menuitem', { name: '✎ Set…' }).click();
    await list().waitFor({ state: 'detached' });
    await strip.getByRole('textbox').waitFor();
    const setSays = (await strip.innerText()).replace(/\s+/g, ' ').trim();
    assert(setSays.includes('P1’s new 🎟 C0:'), `✎ Set… from a line closes the list and asks in the strip (${setSays})`);
    // "+N" clicked while the strip asks: the tools row is inert under it, so no list opens there.
    await more(1).click();
    await sleep(300);
    assert(
      (await list().count()) === 0 && (await strip.getByRole('textbox').isVisible()),
      'one window, the strip asking: P2’s “+N” opens no list (it would be inert), and the question stays',
    );
    await strip.getByRole('button', { name: 'Cancel' }).click();
    await strip.waitFor({ state: 'detached' });

    // ⛶ Stage only: no panel to hold the list, so "+N" picks, as the rest of the plate does, and says nothing of a list.
    await more(0).click();
    await list().waitFor();
    await page.keyboard.press('h');
    await hostPanelIn(page).waitFor({ state: 'detached' });
    await page.keyboard.press('h');
    await hostPanelIn(page).waitFor();
    await sleep(300);
    assert((await list().count()) === 0, 'a list open when the controls hide closes, and doesn’t come back with them');
    await page.getByRole('button', { name: '⛶ Stage only', exact: true }).click();
    await hostPanelIn(page).waitFor({ state: 'detached' });
    const hiddenTip = await more(3).getAttribute('title');
    assert(hiddenTip === '4 more: 🎟 12, ❤ 12, ⭐ 12, 💎 12', `with the controls hidden, “+N”’s tooltip offers no list (${hiddenTip})`);
    await more(3).click();
    assert(await until(async () => (await pickerIs()) === 'p4', 5000), `⛶ Stage only: a click on P4’s “+N” makes her the picker (${await pickerIs()})`);
    assert((await list().count()) === 0, 'and opens no list');
    await page.keyboard.press('h');
    await hostPanelIn(page).waitFor();
    await sleep(300);
    assert((await list().count()) === 0, 'nor does one open when H brings the controls back');
    assert((await more(3).getAttribute('title'))?.endsWith('Click for the list'), 'and “+N” offers its list again');
  }

  section('“+N” with the plates at the top, one window: the list and its menu stay in the panel');
  await play((game) => {
    twenty(game);
    game.theme = { ...game.theme, scoreBar: 'top' };
  });
  await rows().first().waitFor();
  await plates().nth(3).locator('[data-plate-more]').click();
  await plateMoreIn(page).waitFor();
  {
    const l = plateMoreIn(page);
    const b = await box(l);
    const p = await box(hostPanelIn(page));
    const st = await box(stageBoxIn(page));
    assert(
      b.y >= p.y - 1 && b.y + b.height <= p.y + p.height + 1 && (b.y >= st.y + st.height - 1 || b.x >= st.x + st.width - 1),
      'the list lies in the panel, clear of the stage',
    );
    await l.locator('[data-plate-more-line]').first().click();
    await openMenu(page).getByRole('menuitem', { name: 'Give to P1…' }).waitFor();
    const m = await box(openMenu(page));
    assert(
      m.y >= p.y - 1 && m.y + m.height <= p.y + p.height + 1 && (m.y >= st.y + st.height - 1 || m.x >= st.x + st.width - 1),
      'and so does a menu opened from one of its lines',
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await l.waitFor({ state: 'detached' });
  }

  section('“+N” in a headline round on a narrow plate: the score’s line is there, greyed');
  await play((game) => {
    twenty(game);
    game.rounds[0].headline = 'f0';
  });
  await rows().first().waitFor();
  {
    const plus = plates().first().locator('[data-plate-more]');
    const tip = await plus.getAttribute('title');
    assert(tip?.startsWith('4 more: Score $0, ❤ 12'), `its tooltip names the score first (${tip})`);
    await plus.click();
    const first = plateMoreIn(page).locator('[data-plate-more-line]').first();
    await first.waitFor();
    const it = await first.evaluate((el) => ({ tag: el.tagName, text: el.textContent?.trim() }));
    assert(it.tag === 'SPAN' && it.text === 'Score $0', `the score’s line: “Score $0”, not a button (${JSON.stringify(it)})`);
    await page.keyboard.press('Escape');
  }

  section('“+N” with the audience window: the host’s copy opens the list by it; the audience page’s opens nothing');
  await play(twenty, { dual: true });
  await rows().first().waitFor();
  {
    const plus = plates().first().locator('[data-plate-more]');
    await plus.click();
    const l = plateMoreIn(page);
    await l.waitFor();
    const b = await box(l);
    const c = await box(plus);
    assert(
      Math.abs(b.y + b.height + 6 - c.y) < 3 || Math.abs(b.y - (c.y + c.height + 6)) < 3,
      `it opens by the “+N” (list ${Math.round(b.y)}–${Math.round(b.y + b.height)}, chip at ${Math.round(c.y)})`,
    );
    await page.keyboard.press('Escape');
    await l.waitFor({ state: 'detached' });
    const aud = page
      .context()
      .pages()
      .find((p) => p !== page && p.url().endsWith('#audience'));
    if (!aud) throw new Error('no audience window');
    const audMore = aud.locator('[data-plate-more]').first();
    await audMore.waitFor();
    assert(
      (await audMore.getAttribute('title'))?.endsWith('💎 12'),
      `the audience page’s “+N” has the tooltip without the click (${await audMore.getAttribute('title')})`,
    );
    await audMore.click({ force: true });
    await sleep(300);
    assert((await plateMoreIn(page).count()) === 0 && (await plateMoreIn(aud).count()) === 0, 'and a click on it opens nothing');
    await aud.close();
  }

  section('A round’s headline token: the big number on the plates, the score on the row');
  await play((game) => {
    counters(game);
    game.rounds[0].headline = 'f_tix';
    // (Glow on the leader: once Bob leads on points, his glow carries the "$".)
    game.theme = { ...game.theme, leaderGlow: true };
  });
  await rows().first().waitFor();
  const big = (await plates().first().locator('.score').innerText()).trim();
  const first = (await rows().first().locator('[data-plate-chip]').allInnerTexts()).map((t) => t.trim());
  assert(big.includes('2') && !big.includes('$'), `Ann’s plate’s big number is her Tickets (${big})`);
  assert(first.length === 1 && first[0] === '$0', `her score is on the row, Tickets not twice (${first})`);
  assert(Math.abs((await box(stageBoxIn(page))).height - plainStage.height) < 1, 'the stage keeps its size');
  {
    // The host panel's rows show it beside the score, as the plates do, and opening a clue moves nothing.
    const said = (await playerRowsIn(page).first().locator('[data-headline]').innerText()).trim();
    assert(said === '🎟2', `Ann's row in the host panel shows her Tickets beside her score (${said})`);
    const rowsBefore = await playerRowsIn(page).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)).join());
    await boardTilesIn(stageBoxIn(page)).nth(1).click();
    await page.getByRole('button', { name: '↩ Put back (keep tile)' }).first().waitFor();
    const rowsAfter = await playerRowsIn(page).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)).join());
    assert(
      Math.abs((await box(stageBoxIn(page))).height - plainStage.height) < 1 &&
        (await playerRowsIn(page).first().locator('[data-headline]').count()) === 1 &&
        rowsBefore === rowsAfter,
      `in a clue too, and the stage keeps its size (rows ${rowsBefore} on the board, ${rowsAfter} in the clue)`,
    );
    await page.keyboard.press('Escape');
    await boardIn(stageBoxIn(page)).waitFor();
  }
  {
    // The leader's glow goes by the score, and in a round whose big number is a token its "$" says so.
    await setScore('Bob', 200);
    const tags = stageBoxIn(page).locator('[data-lead-tag]');
    await tags.first().waitFor();
    const tagged = await plates().evaluateAll((els) => els.filter((el) => el.querySelector('[data-lead-tag]')).map((el) => el.getAttribute('data-player-id')));
    const tag = await tags.first().evaluate((el) => ({
      text: el.textContent?.trim(),
      title: el.getAttribute('title'),
      role: el.getAttribute('role'),
      label: el.getAttribute('aria-label'),
    }));
    assert(
      JSON.stringify(tagged) === '["p2"]' && tag.text === '$' && tag.title === 'Leads on points: the score decides the winner',
      `Glow on the leader: Bob leads on points, and his glow carries a small $ saying so (${JSON.stringify({ tagged, tag })})`,
    );
    // (Inside the plate's button: read out as words, never a bare "$".)
    assert(tag.role === 'img' && tag.label === 'Leads on points', `the $ tag reads "Leads on points" to a screen reader (${JSON.stringify(tag)})`);
    assert(Math.abs((await box(stageBoxIn(page))).height - plainStage.height) < 1, 'the stage keeps its size with the $ tag');
  }
  await play((game) => {
    counters(game);
    game.theme = { ...game.theme, leaderGlow: true };
  });
  await setScore('Bob', 200);
  await stageBoxIn(page).locator('.plate.lead').first().waitFor();
  assert(
    (await stageBoxIn(page).locator('[data-lead-tag]').count()) === 0,
    'a round without a headline: the leader glows as ever, with no $ (the big number is the score)',
  );

  section('The editor: ＋ 🎟 Tickets is on the plates; 🔒 Host only or 🔒 Only its holder takes it off them; Ctrl+Z puts it back, one step');
  page = await fresh();
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  await page.getByRole('button', { name: /💠 Tokens & stats/ }).click();
  await page.getByRole('button', { name: /🎟 Tickets/ }).click();
  const tix = page.locator('[data-place^="stat:"]').first();
  /** Tickets' "Shows" select (who sees it) and its "On the plates" tick. */
  const shows = tix.getByLabel('Tickets: who sees it');
  const onPlates = tix.locator('[data-on-plates]');
  await until(async () => (await shows.inputValue()) === 'sheet' && (await onPlates.isChecked()), { timeout: 5000, every: 100 });
  assert(
    (await shows.locator('option').allInnerTexts()).join(' | ') === 'Everyone | 🔒 Only its holder | 🔒 Host only',
    'a player’s token shows to everyone, only its holder, or the host only (no stats strip of its own); the plates are a tick of their own',
  );
  await tix.locator('[data-more]').click();
  assert(await tix.locator('[data-never-down]').isChecked(), 'Tickets never goes down from play (in ▸ More)');
  assert((await tix.getByLabel('Tickets kind').locator('option:checked').innerText()).trim() === 'A token (a number)', 'its kind says a token is a number');
  assert((await page.getByText('Spent in shops').count()) === 0, 'no “Spent in shops” tick: a shop says what it charges');
  await tix.locator('[data-more]').click();
  const platesCounters = page.locator('[data-plates-counters]');
  assert((await platesCounters.innerText()).includes('Tickets'), `the Plates block lists Tickets on the plates (${await platesCounters.innerText()})`);
  /** The editor's saved copy of the first stat, and of the settings. */
  const saved = async () => (await stored(page, 'editorDraft')) ?? {};
  /** Wait until the saved Tickets has this audience and On the plates. */
  const savedTix = async (/** @type {string} */ audience, /** @type {boolean | undefined} */ plated) =>
    until(
      async () => {
        const f = (await saved()).statFields?.[0];
        return f?.audience === audience && f.onPlates === plated;
      },
      { timeout: 10_000, every: 100 },
    );
  const tokensHeading = page.getByRole('heading', { name: 'Tokens', exact: true });
  await until(async () => (await saved()).statFields?.[0]?.onPlates === true, { timeout: 10_000, every: 100 });
  await tokensHeading.click();
  await shows.selectOption('hidden');
  assert(await savedTix('hidden', undefined), '🔒 Host only: saved off the plates');
  assert(
    (await onPlates.isDisabled()) && !(await onPlates.isChecked()) && (await platesCounters.innerText()).includes('Nothing is on the plates'),
    '🔒 Host only: its On the plates tick is off and greyed, and the block says nothing is on them',
  );
  await tokensHeading.click();
  await page.keyboard.press('Control+z');
  await until(async () => (await shows.inputValue()) === 'sheet', { timeout: 5000, every: 100 });
  assert(await savedTix('sheet', true), 'Ctrl+Z: everyone again, on the plates again (one step)');
  await tokensHeading.click();
  await shows.selectOption('holder');
  assert(await savedTix('holder', undefined), '🔒 Only its holder: off the plates too (they’re on stream)');
  await tokensHeading.click();
  await page.keyboard.press('Control+z');
  assert(await savedTix('sheet', true), 'Ctrl+Z puts it back');
  await onPlates.uncheck();
  assert(await savedTix('sheet', undefined), 'On the plates unticked: still everyone’s to see, off the plates');
  await tokensHeading.click();
  await page.keyboard.press('Control+z');
  assert(await savedTix('sheet', true), 'Ctrl+Z ticks it again');
  const platesShow = page.locator('[data-plates-show]');
  assert(
    (await platesShow.locator('option').allInnerTexts()).join(' | ') === 'The tokens and stats ticked On the plates | Nothing but the score',
    `the plates show the ticked tokens and stats, or nothing but the score (${await platesShow.locator('option').allInnerTexts()})`,
  );
  await platesShow.selectOption('none');
  await until(async () => (await saved()).settings?.plates === 'none', { timeout: 10_000, every: 100 });
  assert((await platesCounters.innerText()).includes('not while they show nothing but the score'), 'Nothing but the score: the block says Tickets waits');
  await platesShow.selectOption('');
  await until(async () => (await saved()).settings?.plates === undefined, { timeout: 10_000, every: 100 });
  await page.getByRole('button', { name: /👹 Boss HP/ }).click();
  const boss = page.locator('[data-place^="stat:"]').nth(1);
  assert((await boss.getByLabel('The Boss: HP: whose it is').inputValue()) === 'opponent', 'Boss HP is an opponent’s');
  assert((await boss.getByLabel('The Boss: HP: the opponent’s name').inputValue()) === 'The Boss', 'named The Boss');
  assert(
    (await boss.getByLabel('The Boss: HP: who sees it').locator('option').allInnerTexts()).join(' | ') === 'Everyone | 🔒 Host only',
    'an opponent’s token: everyone, or the host only (no holder to show it to)',
  );
  await boss.locator('[data-more]').click();
  await boss.locator('[data-token-more]').waitFor();
  assert(
    !(await boss.locator('[data-unique], [data-kept]').count()) &&
      !(await boss.getByLabel('HP price').count()) &&
      !(await boss.getByLabel('HP worn on').count()),
    'one value isn’t anyone’s to buy, wear, spend or hold alone: its ▸ More has no Price, One of a kind, Worn or Kept when spent',
  );
  await boss.locator('[data-more]').click();
  // A shop charges a token players hold (no “Spent in shops” tick): a new one charges the first, Tickets.
  await page.getByRole('button', { name: '＋ Add shop' }).click();
  const charges = page
    .locator('[data-place^="shop:"]')
    .first()
    .getByLabel(/: what it charges$/);
  await charges.waitFor();
  assert(
    (await charges.locator('option').allInnerTexts()).map((t) => t.trim()).join(' | ') === 'Points (the score) | 🎟 Tickets',
    `Charges: points or a token each player holds, never the Boss’s HP (${await charges.locator('option').allInnerTexts()})`,
  );
  const tixField = (await saved()).statFields?.[0]?.id;
  await until(async () => (await saved()).shops?.[0]?.currency === tixField, { timeout: 10_000, every: 100 });
  assert((await charges.inputValue()) === tixField, 'a new shop charges the first token players hold, Tickets');

  section('The editor: a board’s Big number on the plates, saved, undone and redone, kept after a reload');
  const tixId = (await saved()).statFields?.[0]?.id;
  await roundTabsIn(page).first().click();
  const headline = roundRulesIn(page).first().locator('[data-round-headline]');
  const options = await headline.locator('option').evaluateAll((els) => els.map((el) => el.textContent?.trim()));
  assert(options.includes('Tickets') && !options.some((o) => /HP/.test(o ?? '')), `it offers each player’s own Tickets, not the Boss’s HP (${options})`);
  await setRoundRule(page, '[data-round-headline]', tixId);
  const savedHeadline = async () => (await saved()).rounds?.[0]?.headline;
  await until(async () => (await savedHeadline()) === tixId, { timeout: 10_000, every: 100 });
  await roundRulesIn(page).first().locator('summary').click();
  await page.keyboard.press('Control+z');
  await until(async () => (await savedHeadline()) === undefined, { timeout: 10_000, every: 100 });
  await page.keyboard.press('Control+y');
  await until(async () => (await savedHeadline()) === tixId, { timeout: 10_000, every: 100 });
  await page.reload();
  await headline.waitFor({ state: 'attached' });
  assert((await headline.inputValue()) === tixId, 'kept after a reload');
  assert(
    (await headline
      .locator('option')
      .first()
      .evaluate((o) => o.textContent?.trim())) === 'The score (the game’s default)',
    'a round’s Big number left as it is: the score, the game’s default',
  );
  await page.getByRole('button', { name: /💠 Tokens & stats/ }).click();
  const headlinesNote = await page.locator('[data-plates-headlines]').innerText();
  assert(headlinesNote.includes('Tickets'), `the Plates block names the round whose big number is Tickets (${headlinesNote})`);

  section('⚖ This round’s rules › The plates show: nothing but the score in one round, Only these in another; saved, undone, redone, kept after a reload');
  {
    const savedPlates = async (/** @type {number} */ i) => (await saved()).rounds?.[i]?.plates;
    // The board: nothing but the score.
    await roundTabsIn(page).first().click();
    await setRoundRule(page, '[data-round-plates]', 'none');
    await until(async () => (await savedPlates(0)) === 'none', { timeout: 10_000, every: 100, what: 'the board saved with nothing but the score' });
    const gist = await roundRulesIn(page).first().locator('[data-round-gist]').innerText();
    assert(gist.includes('On the plates: nothing but the score'), `the fold says so (${gist})`);
    // The Final: Only these, seeded with what it shows now (Tickets, ticked On the plates, among them), then each one
    // unticked: none picked, which is still Only these.
    await roundTabsIn(page).nth(1).click();
    await setRoundRule(page, '[data-round-plates]', 'pick');
    await until(async () => Array.isArray(await savedPlates(1)), { timeout: 10_000, every: 100, what: 'the Final saved with its own list' });
    const seeded = /** @type {string[]} */ (await savedPlates(1));
    assert(seeded.includes(tixId), `Only these starts as what the round shows now, Tickets among it (${JSON.stringify(seeded)})`);
    assert(await roundRulesIn(page).first().locator(`[data-round-plates-pick="${tixId}"]`).isChecked(), 'Tickets ticked');
    for (const id of seeded) await roundRulesIn(page).first().locator(`[data-round-plates-pick="${id}"]`).uncheck();
    await until(async () => JSON.stringify(await savedPlates(1)) === '[]', { timeout: 10_000, every: 100, what: 'the list empty' });
    assert(
      (await roundRulesIn(page).first().locator('[data-round-plates]').inputValue()) === 'pick',
      'none ticked is still Only these, not nothing but the score',
    );
    // One step each: Ctrl+Z ticks the last one again, Ctrl+Y unticks it.
    const last = seeded[seeded.length - 1];
    await roundRulesIn(page).first().locator('summary').click();
    await page.keyboard.press('Control+z');
    await until(async () => JSON.stringify(await savedPlates(1)) === JSON.stringify([last]), {
      timeout: 10_000,
      every: 100,
      what: 'Ctrl+Z: the last one back',
    });
    await page.keyboard.press('Control+y');
    await until(async () => JSON.stringify(await savedPlates(1)) === '[]', { timeout: 10_000, every: 100, what: 'Ctrl+Y: none picked again' });
    await page.reload();
    await roundTabsIn(page).nth(1).click();
    const finalPlates = roundRulesIn(page).first().locator('[data-round-plates]');
    await finalPlates.waitFor({ state: 'attached' });
    assert((await finalPlates.inputValue()) === 'pick', 'the Final’s Only these kept after a reload');
    await roundTabsIn(page).first().click();
    assert((await roundRulesIn(page).first().locator('[data-round-plates]').inputValue()) === 'none', 'the board’s nothing but the score kept after a reload');
    await page.getByRole('button', { name: /💠 Tokens & stats/ }).click();
    const own = await page.locator('[data-plates-rounds]').innerText();
    assert(/nothing but the score/.test(own) && /none picked/.test(own), `💠 Tokens & stats names the rounds with their own choice (${own})`);
  }

  section('The editor: 🎁 a row’s “＋ also gives”, and a tile showing the row’s greyed beside its Value');
  await roundTabsIn(page).first().click();
  const rowChip = page.locator('[data-row-reward="0"]');
  await rowChip.waitFor();
  assert((await rowChip.innerText()).trim() === '＋ also gives', 'each row value has its “＋ also gives” chip (the game has Tickets)');
  await rowChip.click();
  const rewardDlg = page.locator('[data-reward-dialog]');
  await rewardDlg.waitFor();
  await rewardDlg.getByRole('button', { name: '＋ Tokens' }).click();
  const rowReward = async () => (await saved()).rounds?.[0]?.rowOnRight?.[0];
  await until(async () => (await rowReward())?.[0]?.field === tixId, { timeout: 10_000, every: 100 });
  const given = (await rowReward())[0];
  assert(
    given.do === 'stat' && given.op === 'add' && given.amount === 1 && !given.who,
    `row 1 gives Tickets +1, to whoever gets it right (${JSON.stringify(given)})`,
  );
  assert((await rewardDlg.getByLabel('Who').count()) === 0, 'no Who, Take or Set there');
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  assert((await rowChip.innerText()).trim().startsWith('🎁'), `the chip says what it gives (${(await rowChip.innerText()).trim()})`);
  await page.locator('.grid .tile').first().click();
  const clueDlg = page.getByRole('dialog', { name: 'Edit clue' });
  await clueDlg.waitFor();
  const tileReward = clueDlg.locator('[data-clue-reward]');
  assert(
    (await tileReward.getAttribute('class'))?.includes('inherited') && (await tileReward.innerText()).includes('1'),
    `the tile’s 🎁 chip shows the row’s, greyed (${await tileReward.innerText()})`,
  );
  // (At 1280 wide the chip fits its row: nothing in it overlaps, nothing past its edge.)
  const crowded = await tileReward.evaluate((el) => {
    const row = /** @type {HTMLElement} */ (el.parentElement);
    const edge = row.getBoundingClientRect().right + 1;
    const boxes = [...row.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width && r.height);
    const hit = boxes.some((p, i) =>
      boxes.some((q, j) => j > i && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1),
    );
    return hit || boxes.some((r) => r.right > edge);
  });
  assert(!crowded, 'the 🎁 chip fits beside Value: nothing in its row overlaps or runs past it');
  await tileReward.click();
  await rewardDlg.waitFor();
  await rewardDlg.getByLabel(/None \(ignore/).check();
  await until(async () => (await saved()).rounds?.[0]?.categories?.[0]?.clues?.[0]?.onRight === null, { timeout: 10_000, every: 100 });
  assert(true, 'None (ignore the row’s) saves null on the tile');
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  assert((await tileReward.innerText()).trim() === '🎁 None', 'the chip says None');
  await page.keyboard.press('Escape');
  await clueDlg.waitFor({ state: 'detached' });

  section('The editor: 🎁 a category’s “＋ also gives” under its header; its tiles say “As the category’s”, a tile’s own wins');
  const catChip = page.locator('[data-cat-reward="1"]');
  assert((await catChip.innerText()).trim() === '＋ also gives', `each category has its “＋ also gives” chip (${await catChip.innerText()})`);
  await page.getByRole('button', { name: /^More for category 2/ }).click();
  const catGivesItem = openMenu(page).getByRole('menuitem', { name: '🎁 Also gives…' });
  await catGivesItem.waitFor();
  await catGivesItem.click();
  await rewardDlg.waitFor();
  assert(
    (await rewardDlg.locator('[data-reward-note]').innerText()).includes('instead of its row’s'),
    'its window (from the ⋯ menu too) says it goes over the row’s',
  );
  await rewardDlg.getByRole('button', { name: '＋ Tokens' }).click();
  const catReward = async () => (await saved()).rounds?.[0]?.categories?.[1]?.onRight;
  await until(async () => (await catReward())?.[0]?.field === tixId, { timeout: 10_000, every: 100 });
  assert(true, 'category 2 gives Tickets +1, saved on the category');
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  assert((await catChip.innerText()).trim().startsWith('🎁'), `the header’s chip says what it gives (${(await catChip.innerText()).trim()})`);
  await catChip.click();
  await rewardDlg.waitFor();
  assert((await rewardDlg.locator('#reward-heading').innerText()).includes('also gives'), 'the chip opens the same window');
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  assert((await page.locator('.grid .tile[data-tile="1,2"] [data-tile-gives]').count()) === 1, 'a tile of it with no row reward shows 🎁 on the board');
  await page.locator('.grid .tile[data-tile="1,0"]').click();
  await clueDlg.waitFor();
  const asCat = (await tileReward.innerText()).trim();
  assert(
    /^🎁 As the category’s: .*1$/.test(asCat) && !!(await tileReward.getAttribute('class'))?.includes('inherited'),
    `its tile’s 🎁 chip names the category’s, greyed, over the row’s (${asCat})`,
  );
  assert(!(await tileReward.evaluate((el) => el.scrollWidth > el.clientWidth + 1)), 'the words fit the chip, not cut off');
  await tileReward.click();
  await rewardDlg.waitFor();
  assert(await rewardDlg.getByLabel(/As the category’s/).isChecked(), 'its window has “As the category’s” picked');
  await rewardDlg.getByLabel('Its own…').check();
  await rewardDlg.getByRole('button', { name: '＋ Tokens' }).click();
  await until(async () => (await saved()).rounds?.[0]?.categories?.[1]?.clues?.[0]?.onRight?.length === 1, { timeout: 10_000, every: 100 });
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  const own = (await tileReward.innerText()).trim();
  assert(!own.includes('category') && !(await tileReward.getAttribute('class'))?.includes('inherited'), `a tile’s own wins: its chip shows its own (${own})`);
  await page.keyboard.press('Escape');
  await clueDlg.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: /💠 Tokens & stats/ }).click();

  section('Starting values: each player’s own under their row on ▶ Play (± Starting values), kept with the game, undone in one step');
  assert(
    (await page.locator('[data-starts-pointer]').innerText()).includes('± Starting values'),
    'Tokens & stats points to ▶ Play › 👥 Players › ± Starting values for each player’s own',
  );
  // (A host-only token: its name never shows on the pre-game screen in one window, which is on stream.)
  // (＋ New token…: its name typed in the New token box first.)
  await page.getByRole('button', { name: '＋ New token…' }).click();
  await page.getByRole('dialog', { name: 'New token', exact: true }).getByRole('textbox', { name: 'Name', exact: true }).fill('Doom');
  await page.keyboard.press('Enter');
  const doom = page.locator('[data-place^="stat:"]').nth(2);
  await doom.locator('input.name').fill('Doom');
  await doom.getByLabel('Doom: who sees it').selectOption('hidden');
  await until(async () => (await saved()).statFields?.[2]?.audience === 'hidden', { timeout: 10_000, every: 100 });
  await page.getByRole('button', { name: '▶ Play', exact: true }).click();
  await page.getByRole('button', { name: /Add 3 sample players/ }).click();
  await page.getByLabel('Player 1 name').fill('Ann');
  const startsBtn = page.locator('main.pregame [data-start-scores]');
  assert(
    (await startsBtn.innerText()).trim() === '± Starting values',
    `with tokens of players’ own the button says ± Starting values (${await startsBtn.innerText()})`,
  );
  await startsBtn.click();
  const annRow = page.locator('main.pregame [data-place^="player:"]').first();
  const annTix = annRow.getByLabel('Ann starting Tickets');
  await annTix.waitFor();
  assert((await annTix.getAttribute('placeholder')) === '0', 'blank: the stat’s Start, its grey hint');
  assert((await annRow.getByLabel(/starting Boss HP/).count()) === 0, 'an opponent’s token has one value: no player starts with their own');
  assert(
    !(await page.locator('main.pregame').innerText()).includes('Doom') &&
      (await annRow.locator('[data-starts-secret]').count()) === 0 &&
      (await page.locator('main.pregame [data-starts-secret]').count()) === 1,
    'in one window (on stream) a host-only token is left out, by name too, and one line under the list (not under every row) says one is',
  );
  const sampleRow = page.locator('main.pregame [data-place^="player:"]').nth(1);
  assert((await sampleRow.innerText()).includes('A sample player'), 'a sample player nobody renamed says to rename them first (the game doesn’t keep them)');
  await annTix.fill('5');
  await until(async () => (await saved()).players?.[0]?.stats?.[tixId] === 5, { timeout: 10_000, every: 100 });
  assert(await startsBtn.isDisabled(), 'a starting value set keeps them in sight, as a start score that isn’t 0 does');
  await annTix.fill('');
  await until(async () => (await saved()).players?.[0]?.stats === undefined, { timeout: 10_000, every: 100 });
  await annTix.fill('7');
  await until(async () => (await saved()).players?.[0]?.stats?.[tixId] === 7, { timeout: 10_000, every: 100 });
  await page.locator('main.pregame h2', { hasText: '👥 Players' }).click();
  await page.keyboard.press('Control+z');
  await until(async () => (await saved()).players?.[0]?.stats?.[tixId] !== 7, { timeout: 10_000, every: 100 });
  assert((await annTix.inputValue()) !== '7', `Ctrl+Z takes the starting value back, in the box too (${await annTix.inputValue()})`);
  assert(
    (await page.locator('main.pregame [data-starts-secret]').innerText()).includes('💠 Tokens & stats'),
    'the line for the host-only token says where its starting values are set',
  );

  section('A 🔒 host-only token’s own starting values: in 💠 Tokens & stats (the one-window pre-game screen leaves them out)');
  await page.getByRole('button', { name: '◀ Back to editor', exact: true }).click();
  await page.getByRole('button', { name: /💠 Tokens & stats/ }).click();
  const hostStarts = page.locator('[data-host-starts]');
  await hostStarts.locator('summary').click();
  assert((await hostStarts.getByLabel(/starting Tickets/).count()) === 0, 'only the host-only tokens and stats are there (Tickets is set on ▶ Play)');
  const doomId = (await saved()).statFields?.[2]?.id;
  await hostStarts.getByLabel('Ann starting Doom').fill('3');
  await until(async () => (await saved()).players?.[0]?.stats?.[doomId] === 3, { timeout: 10_000, every: 100 });
  assert(true, 'Ann’s own Doom start is set there, kept with the game');

  section('🎁 Question rewards: a row gives 🎟 1, a tile its own, a 0-point tile the reward alone, a host-only one never drawn');
  /** What questions gave player `id` of token `field` so far, as the game in progress was saved. */
  const gained = async (/** @type {string} */ id, field = 'f_tix') => {
    const s = (await stored(page))?.session;
    let n = 0;
    for (const e of s?.scoreLog ?? []) if (!e.undone && e.playerId === id) for (const g of e.gain?.stats ?? []) if (g.field === field) n += g.amount;
    return n;
  };
  /** Wait until the saved game says Ann has `n` 🎟 from questions. */
  const annGained = async (/** @type {number} */ n, /** @type {string} */ what) => {
    await until(async () => (await gained('p1')) === n, { timeout: 10_000, every: 100 });
    assert(true, what);
  };
  let last = 0;
  await play((game) => {
    counters(game);
    const r = game.rounds[0];
    last = r.values.length - 1;
    r.dailyDoubleCount = 0;
    r.partnerCount = 0;
    for (const c of r.categories) for (const cl of c.clues) cl.type = 'standard';
    const tix = (/** @type {string} */ id, amount = 1) => ({ id, do: 'stat', field: 'f_tix', op: 'add', amount });
    r.rowOnRight = r.values.map((/** @type {number} */ _, /** @type {number} */ i) => (i === last ? [tix('rw1')] : null));
    r.categories[1].clues[last].onRight = [tix('rw2', 3)];
    r.categories[2].clues[0].value = 0;
    r.categories[2].clues[0].onRight = [{ id: 'rw3', do: 'item', item: 'i_mario', op: 'give', qty: 1 }];
    r.categories[3].clues[last].onRight = [
      { id: 'rw4', do: 'stat', field: 'f_doom', op: 'add', amount: 5 },
      { id: 'rw5', do: 'item', item: 'i_ring', op: 'give', qty: 1 },
    ];
    r.categories[4].clues[last].onRight = null;
    r.categories[4].clues[0].type = 'dailyDouble';
    r.categories[4].clues[0].onRight = [tix('rw6', 2)];
    // 🎁 A category's, over its rows' (the last row's 🎟 1 too), and a tile of it with its own.
    if (r.categories.length < 6) throw new Error('the classic board has 6 categories');
    r.categories[5].onRight = [tix('rc1', 4)];
    r.categories[5].clues[0].onRight = [tix('rc2', 2)];
  });
  const tile = (/** @type {number} */ cat, /** @type {number} */ row) => boardIn(stageBoxIn(page)).locator(`.tile[data-cat="${cat}"][data-row="${row}"]`);
  const badge = async (/** @type {number} */ cat, /** @type {number} */ row) => {
    const b = tile(cat, row).locator('[data-tile-reward]');
    return (await b.count()) ? (await b.innerText()).replace(/\s+/g, ' ').trim() : '';
  };
  assert((await badge(0, last)) === '🎁 🎟 1', `the row’s reward is a badge in the corner of its tiles (${await badge(0, last)})`);
  assert((await badge(1, last)) === '🎁 🎟 3', `a tile’s own reward is its badge (${await badge(1, last)})`);
  assert((await badge(4, last)) === '', 'a tile with none (the row’s ignored) has no badge');
  assert((await badge(5, 1)) === '🎁 🎟 4', `a category’s reward is the badge of its tiles (${await badge(5, 1)})`);
  assert((await badge(5, last)) === '🎁 🎟 4', `a category’s goes over its row’s (${await badge(5, last)})`);
  assert((await badge(5, 0)) === '🎁 🎟 2', `a tile’s own goes over its category’s (${await badge(5, 0)})`);
  const doomTile = (await tile(3, last).innerText()) + (await tile(3, last).getAttribute('aria-label'));
  assert((await badge(3, last)) === '' && !/Doom|ring/.test(doomTile), `a host-only token and a 🔒 secret former item are never drawn (${doomTile})`);
  const zeroTile = (await tile(2, 0).innerText()).replace(/\s+/g, ' ').trim();
  assert(zeroTile === '🎁 Mario' && (await badge(2, 0)) === '', `a 0-point tile shows its reward as its face, led by 🎁, no “$0” (${zeroTile})`);
  const value = await tile(0, last).locator('.v').innerText();
  assert(value === '$1,000', `the value keeps its place and its words (${value})`);
  // (The badge sits over its tile: a tile with one is the size of one without, and the board the stage's.)
  const [withBadge, without, zeroBox] = await Promise.all([tile(0, last).boundingBox(), tile(4, last).boundingBox(), tile(2, 0).boundingBox()]);
  assert(
    !!withBadge &&
      !!without &&
      !!zeroBox &&
      [without, zeroBox].every((b) => Math.abs(b.width - withBadge.width) < 1 && Math.abs(b.height - withBadge.height) < 1),
    `tiles keep their size with a badge or a reward face (${JSON.stringify([withBadge, without, zeroBox])})`,
  );

  await tile(0, last).click();
  await stageBoxIn(page).locator('.slide-area').first().waitFor();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  const awardButton = giveButtonIn(page);
  await until(async () => /· 🎟 1$/.test((await awardButton.getAttribute('aria-label')) ?? ''));
  assert(true, `✔ Right names the reward: “${await awardButton.getAttribute('aria-label')}”`);
  await awardButton.click();
  const verdictPop = stageBoxIn(page).locator('.pops .pop', { hasText: 'Ann' }).last();
  await verdictPop.locator('[data-plate-blip]').waitFor();
  const popText = (await verdictPop.innerText()).replace(/\s+/g, ' ').trim();
  assert(/^✔ Ann \+\$1,000 · 🎟 \+1$/.test(popText), `one pop: “${popText}”`);
  // The ▭ scores window opened while that pop is up (it never saw Ann's 🎟 change): its pop says the reward all the same,
  // as the host put it on the pop.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  const [sc] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Shift+A')]);
  sc.on('pageerror', (e) => errors.push(`scores window: ${e.message}`));
  const scPop = sc.locator('[data-plate-pop]').first();
  await scPop.locator('[data-plate-blip]').waitFor({ timeout: 2000 });
  const scText = (await scPop.innerText()).replace(/\s+/g, ' ').trim();
  assert(/^✔ Ann \+\$1,000 · 🎟 \+1$/.test(scText), `the ▭ scores window opened after the award says the same: “${scText}”`);
  await annGained(1, '✔ gives Ann 🎟 1');
  await page.keyboard.press('Control+z');
  await annGained(0, 'Ctrl+Z takes it back with the points');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await awardButton.click();
  await annGained(1, '✔ Right again gives it again');
  await page.getByRole('button', { name: /^Wrong: Ann( |$)/ }).click();
  await annGained(0, 'switching to ✘ takes it back');
  await page.keyboard.press('Control+z');
  await annGained(1, 'Ctrl+Z of the switch gives it back');
  await page.keyboard.press('Escape');
  await plates().first().waitFor();
  await until(async () => (await rows().first().locator('[data-plate-chip]').first().innerText()).includes('3'));
  assert((await badge(0, last)) === '', 'Ann’s plate reads 🎟 3, and the played tile’s badge is gone');

  await tile(2, 0).click();
  await stageBoxIn(page).locator('.slide-area').first().waitFor();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('2');
  await awardButton.click();
  await page.keyboard.press('Escape');
  await plates().first().waitFor();
  await rows().nth(1).locator('[data-plate-chip="token"][data-token="i_mario"]', { hasText: 'Mario 1' }).waitFor();
  assert(true, 'the 0-point tile gives Bob a Mario, on his plate');

  await tile(3, last).click();
  await stageBoxIn(page).locator('.slide-area').first().waitFor();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('3');
  const hushed = (await awardButton.getAttribute('aria-label')) ?? '';
  assert(/a token · a token$/.test(hushed) && !/Doom|ring/.test(hushed), `in one window ✔ Right says “a token · a token”, never their names (${hushed})`);
  await awardButton.click();
  await until(async () => (await gained('p3', 'f_doom')) === 5, { timeout: 10_000, every: 100 });
  const onStream = (await stageBoxIn(page).innerText()) + (await hostPanelIn(page).innerText());
  const onScores = await sc.locator('body').innerText();
  assert(
    !/Doom|Cursed ring/.test(onStream + onScores),
    'Cy gets the host-only Doom and the secret ring, and neither is named on stream (nor in the ▭ scores window)',
  );
  // (Its undo step's toast and its Redo leave them out: whether a 🔒 part was given, a player at its max or not, never
  // shows in one window.)
  await page.keyboard.press('Control+z');
  await until(async () => (await gained('p3', 'f_doom')) === 0, { timeout: 10_000, every: 100 });
  const undoWords = await toastsIn(page).last().innerText();
  assert(/^Undid /.test(undoWords) && !/a token|🎁|Doom|ring/.test(undoWords), `the undo toast keeps them quiet (${undoWords})`);
  await page.keyboard.press('Control+y');
  await until(async () => (await gained('p3', 'f_doom')) === 5, { timeout: 10_000, every: 100 });
  const pageWords = await page.locator('body').innerText();
  assert(!/Doom|Cursed ring/.test(pageWords), 'Ctrl+Y gives them back, still unnamed anywhere in the window');
  await page.keyboard.press('Escape');
  await plates().first().waitFor();

  // A Daily Double's right answer: the wager, and the reward with it.
  await tile(4, 0).click();
  const dd = hostPanelIn(page).locator('[data-dd]');
  await dd.waitFor();
  await dd.locator('[data-dd-names] button.chip', { hasText: 'Ann' }).click();
  await dd.locator('input[type=number]').fill('300');
  await hostPanelIn(page).getByRole('button', { name: 'Show question ▶' }).click();
  await stageBoxIn(page).locator('.slide-area').first().waitFor();
  await page.getByRole('button', { name: /^Right: Ann( |$)/ }).click();
  await annGained(3, 'a Daily Double’s ✔ gives Ann its 🎟 2 with the wager');
  await page.keyboard.press('Escape');
  await plates().first().waitFor();

  /** Player `i`'s plate chip for token `id`, as it reads ('' when it isn't there). */
  const plateChip = async (/** @type {number} */ i, /** @type {string} */ id) => {
    const c = rows().nth(i).locator(`[data-plate-chip="token"][data-token="${id}"]`);
    return (await c.count()) ? (await c.innerText()).replace(/\s+/g, ' ').trim() : '';
  };
  /** 👥 Players (I), from the board. */
  const openPlayers = async () => {
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('i');
    const dlg = page.getByRole('dialog', { name: 'Players' });
    await dlg.waitFor();
    return dlg;
  };
  /**
   * Answer an inline question in `where` (its answers count once it's ready: a double-click never answers it). One with
   * no text box (Move…) has the keys on its Cancel, so Enter there never answers it.
   */
  const answerAsk = async (/** @type {import('playwright-core').Locator} */ where, /** @type {string} */ ok) => {
    await where.locator('[data-ask][data-ready]').waitFor();
    if (!(await where.locator('[data-ask] input').count())) {
      const on = await where.locator('[data-ask]').evaluate((a) => (a.contains(document.activeElement) ? document.activeElement?.textContent?.trim() : null));
      assert(on === 'Cancel', `the question “${ok}” has no text box: the keys are on its Cancel (${on})`);
    }
    await where.locator('[data-ask]').getByRole('button', { name: ok, exact: true }).click();
  };

  section('A former item spent: a 🧪 Potion saved as an item is a token, ▶ Spend 1 in its chip’s menu does what it did, never asking; one Ctrl+Z');
  await play((game) => {
    counters(game);
    game.items.push({ id: 'i_potion', name: 'Potion', stackable: true, onUse: [{ id: 'use1', do: 'stat', field: 'f_tix', op: 'add', amount: 2 }] });
  });
  {
    const players = await openPlayers();
    const annCard = players.getByRole('group', { name: "Ann's card" });
    await players.getByLabel('Give Ann a token').selectOption({ label: 'Potion' });
    await until(async () => (await plateChip(0, 'i_potion')) === 'Potion 1', { what: 'a Potion on Ann’s plate' });
    assert(true, 'given one from ＋ Give a token…: “Potion 1” on Ann’s plate (a former item on the plates, as before)');
    // (Her Potion is a line on her card, “Potion ×1” then ▶ Spend: the line opens its token menu. HOST-UX-SPEC 4.4.)
    await annCard.locator('[data-token="i_potion"] .ln:not(.spend)').click();
    const potMenu = await menuLines(page);
    assert(
      potMenu.slice(0, 4).join('|') === '# Potion · Ann|− 1|＋ 1|✎ Set…' && potMenu.includes('▶ Spend 1') && potMenu.includes('Give to Bob'),
      `its chip’s menu is the one token menu: − 1 · ＋ 1 · ✎ Set… first, then ▶ Spend 1, Give to… (${potMenu})`,
    );
    await openMenu(page).getByRole('menuitem', { name: '▶ Spend 1' }).click();
    const spent = await until(async () => (await plateChip(0, 'i_potion')) === '' && (await plateChip(0, 'f_tix')) === '🎟 4', 5000);
    assert(
      spent && !(await annCard.locator('[data-ask]').count()),
      `spent at once, never asking: no Potion on her plate, and its button gave her 🎟 2 more: 🎟 4 (${await chipsOf(0)})`,
    );
    await closePlayers();
    await page.keyboard.press('Control+z');
    const unspent = await until(async () => (await plateChip(0, 'i_potion')) === 'Potion 1' && (await plateChip(0, 'f_tix')) === '🎟 2', 5000);
    assert(unspent, `one Ctrl+Z takes the spend back whole: Potion 1 and 🎟 2 (${await chipsOf(0)})`);
    // Her own menu (HOST-UX-SPEC 3.4): a token whose spending does something has ▶ Spend first on its line.
    await plates().first().click({ button: 'right' });
    const annLines = await menuLines(page);
    assert(
      annLines.includes('Potion ×1: ▶ Spend') && annLines.includes('🎟 Tickets ×2'),
      `her own menu: the Potion's line has its ▶ Spend (🎟 Tickets, which does nothing spent, has none) (${annLines})`,
    );
    await openMenu(page).getByRole('menuitem', { name: 'Potion ×1: ▶ Spend', exact: true }).click();
    const spentHere = await until(async () => (await plateChip(0, 'i_potion')) === '' && (await plateChip(0, 'f_tix')) === '🎟 4', 5000);
    assert(spentHere, `▶ Spend there spends it: 🎟 4 (${await chipsOf(0)})`);
    await page.keyboard.press('Control+z');
    await until(async () => (await plateChip(0, 'i_potion')) === 'Potion 1' && (await plateChip(0, 'f_tix')) === '🎟 2', 5000);
    // ✎ Set… from its chip's menu: asked on her card, then it's that many.
    const again = await openPlayers();
    const card = again.getByRole('group', { name: "Ann's card" });
    await card.locator('[data-token="i_potion"] .ln:not(.spend)').click();
    await openMenu(page).getByRole('menuitem', { name: '✎ Set…', exact: true }).click();
    await card.locator('[data-ask] input').fill('3');
    const errorsBefore = errors.length;
    await answerAsk(card, '✎ Set');
    const setTo = await until(async () => (await plateChip(0, 'i_potion')) === 'Potion 3', 5000);
    // (The card's box is answered before it closes: closing clears the ask its question is worked out from.)
    assert(
      setTo && errors.length === errorsBefore && !(await card.locator('[data-ask]').count()),
      `✎ Set… 3 from the chip’s menu: “Potion 3” on her plate, the box gone, no page error (${await chipsOf(0)}; page errors: ${errors.join('; ') || 'none'})`,
    );
    // (Its menu's ＋ 1 is the chip's ＋: one more, as one step.)
    await card.locator('[data-token="i_potion"] .ln:not(.spend)').click();
    await openMenu(page).getByRole('menuitem', { name: '＋ 1', exact: true }).click();
    assert(await until(async () => (await plateChip(0, 'i_potion')) === 'Potion 4', 5000), `＋ 1 from the chip’s menu: “Potion 4” (${await chipsOf(0)})`);
    await closePlayers();
  }

  section('👁 Show on the plates mid-show: a 🔒 host-only token appears (no “+1”), Hide takes it off; in one window nothing names it while it’s hidden');
  /** Whether anything in the window names the ring: its words, its tooltips and labels, its lists, its toasts. */
  const named = async () =>
    page.evaluate(() => {
      const words = [document.body.innerText];
      for (const el of document.querySelectorAll('[title], [aria-label]')) words.push(el.getAttribute('title') ?? '', el.getAttribute('aria-label') ?? '');
      for (const o of document.querySelectorAll('option')) words.push(o.textContent ?? '');
      return words.join('\n').includes('Cursed');
    });
  /** The ↶ Undo and ↷ Redo buttons' tooltips. */
  const undoRedo = async () =>
    hostPanelIn(page)
      .locator('button[title^="Undo:"], button[title^="Redo:"]')
      .evaluateAll((bs) => bs.map((b) => b.getAttribute('title') ?? ''));
  await play(counters);
  {
    /** Any pop or coin blip on the stage. */
    const pops = () => stageBoxIn(page).locator('[data-plate-pop], [data-plate-blip]');
    /** No pop on the stage for a moment (as long as a "+1" would take to show). */
    const noPop = async () => {
      for (const end = Date.now() + 1500; Date.now() < end; await page.waitForTimeout(100)) if (await pops().count()) return false;
      return true;
    };
    let players = await openPlayers();
    const annCard = players.getByRole('group', { name: "Ann's card" });
    await players.getByLabel('Give Ann a token').selectOption({ label: '🔒 Token 2' });
    const ringCard = annCard.locator('[data-token="i_ring"]');
    await ringCard.waitFor();
    assert(
      (await ringCard.innerText()).replace(/\s+/g, ' ').includes('🔒 Token 2 − ••• ＋'),
      `Ann’s card: “🔒 Token 2” with its count as ••• (${await ringCard.innerText()})`,
    );
    assert(!(await named()), 'one window: nothing names the ring (the panel, ＋ Give a token…, the tooltips, the toasts)');
    // 🫣 Peek, held on her card: the ring's name and count show, and its own ⚠ Viewers see this beside it (👥 Players
    // covers the status line's chip); let go, masked again.
    const annPeek = annCard.getByRole('button', { name: /🫣 Peek/ });
    const peekWarn = annCard.locator('[data-peek-warn]');
    await annPeek.hover();
    await page.mouse.down();
    // (Held a while with the pointer still: the ⚠ and the names coming in move the Peek, and it stays held.)
    await page.waitForTimeout(400);
    const peeked = (await ringCard.innerText()).replace(/\s+/g, ' ');
    assert(
      /Cursed ring/.test(peeked) && !peeked.includes('•••') && (await peekWarn.isVisible()) && (await annPeek.getAttribute('aria-pressed')) === 'true',
      `🫣 Peek held: the ring and its count show on Ann’s card, ⚠ Viewers see this beside it in sight, still held after a while (${peeked})`,
    );
    await page.mouse.up();
    assert(
      (await ringCard.innerText()).replace(/\s+/g, ' ').includes('🔒 Token 2 − ••• ＋') && !(await peekWarn.count()),
      'let go: “🔒 Token 2” and ••• again, and no ⚠ beside it',
    );
    await ringCard.getByRole('button', { name: '🔒 Token 2: more' }).click();
    const ringMenu = await menuLines(page);
    assert(ringMenu[0] === '# 🔒 Token 2' && ringMenu.includes('👁 Show on the plates'), `its chip’s menu: 👁 Show on the plates (${ringMenu})`);
    // (Masked: nothing in it goes by her count. At 1 an unmasked one says “Give to Bob”; masked, always “Give to Bob…”.)
    assert(ringMenu.includes('Give to Bob…'), `masked, its Give to… asks how many whatever she has: never a hint of 0, 1 or more (${ringMenu})`);
    assert(!(await pops().count()), 'no pop on the stage before it');
    await openMenu(page).getByRole('menuitem', { name: '👁 Show on the plates' }).click();
    await until(async () => (await plateChip(0, 'i_ring')) !== '', { what: 'the ring on Ann’s plate' });
    assert(/^Cursed rin.* 1$/.test(await plateChip(0, 'i_ring')), `shown: Ann’s plate has the ring and its count (${await plateChip(0, 'i_ring')})`);
    assert(await noPop(), 'it simply appears: no “+1” pop for it');
    assert((await plateChip(1, 'i_ring')) === '', 'Bob holds none: none on his plate');
    const shownTips = (await undoRedo()).join(' | ');
    assert(
      shownTips.includes('Undo: Showed 🔒 Token 2 on the plates') && !shownTips.includes('Cursed'),
      `↶ Undo’s tooltip says the step masked all the same (${shownTips})`,
    );
    await closePlayers();
    await page.keyboard.press('Control+z');
    await until(async () => (await plateChip(0, 'i_ring')) === '', { what: 'the ring off Ann’s plate again' });
    const undidRing = (await toastsIn(page).allInnerTexts()).join(' | ');
    assert(undidRing.includes('Undid Showed 🔒 Token 2 on the plates'), `Ctrl+Z hides it again: “Undid Showed 🔒 Token 2 on the plates” (${undidRing})`);
    const undoneTips = (await undoRedo()).join(' | ');
    assert(undoneTips.includes('Redo: Showed 🔒 Token 2 on the plates'), `↷ Redo says it masked (${undoneTips})`);
    assert(!(await named()), 'undone: nothing names the ring again, the toast and ↶ Undo ↷ Redo’s tooltips too');
    await page.keyboard.press('Control+y');
    await until(async () => (await plateChip(0, 'i_ring')) !== '', { what: 'the ring back on Ann’s plate' });
    assert(await noPop(), 'Ctrl+Y shows it again, with no pop either');
    // (A change to it now does pop: the plates watch it, only the reveal itself was quiet.)
    await plates().first().click({ button: 'right' });
    // (Her menu's line for it opens its token menu, with ＋ 1: HOST-UX-SPEC 4.4.)
    await openMenu(page).locator('.mrow', { hasText: 'Cursed ring' }).locator('.rname').click();
    await openMenu(page).getByRole('menuitem', { name: '＋ 1', exact: true }).click();
    await plates().first().locator('[data-plate-blip]').waitFor({ timeout: 3000 });
    assert(/ 2$/.test(await plateChip(0, 'i_ring')), `shown, ＋ 1 on it pops on her plate as any token does (${await plateChip(0, 'i_ring')})`);
    await page.keyboard.press('Control+z');
    await until(async () => / 1$/.test(await plateChip(0, 'i_ring')), { what: 'the ring back to 1' });
    // Hide from the plates, in the menu its line opens (shown, it's a line: HOST-UX-SPEC 4.4): off them, masked again.
    players = await openPlayers();
    await players.getByRole('group', { name: "Ann's card" }).locator('[data-token="i_ring"] .ln:not(.spend)').click();
    await openMenu(page).getByRole('menuitem', { name: 'Hide from the plates' }).click();
    await until(async () => (await plateChip(0, 'i_ring')) === '', { what: 'the ring off Ann’s plate' });
    assert(true, 'Hide from the plates: it’s off her plate');
    // (The plate's pop of the ＋ 1's Undo, made while it was shown, named it: gone in a few seconds. Its toast never did:
    // the step's quiet words go by the token as the game has it.)
    await until(async () => !(await toastsIn(page).allInnerTexts()).join(' ').includes('Cursed'), { timeout: 10_000, what: 'the earlier toasts gone' });
    await until(async () => !(await named()), { timeout: 10_000, what: 'the earlier pops gone' });
    const hidTips = (await undoRedo()).join(' | ');
    assert(hidTips.includes('Undo: Hid 🔒 Token 2 from the plates'), `↶ Undo’s tooltip: “Hid 🔒 Token 2 from the plates” (${hidTips})`);
    assert(
      !(await named()) &&
        (await players.getByRole('group', { name: "Ann's card" }).locator('[data-token="i_ring"]').innerText()).replace(/\s+/g, ' ').includes('🔒 Token 2'),
      'hidden: her card says “🔒 Token 2” again, and nothing names it',
    );
    await closePlayers();
    await page.keyboard.press('Control+z');
    await until(async () => (await plateChip(0, 'i_ring')) !== '', { what: 'the ring shown again' });
    assert(await noPop(), 'Ctrl+Z of the hide shows it again, with no pop');
    // ⚖ Rules mid-game in one window: Only these offers what everyone sees as the game has it, never a 🔒 token, not
    // even the ring shown mid-show.
    await hostPanelIn(page).getByRole('button', { name: '⚖ Rules', exact: true }).click();
    const platesShow = page.locator('[data-round-plates]').first();
    await platesShow.selectOption('pick');
    const picks = page.locator('[data-round-plates-pick]');
    await picks.first().waitFor();
    const offered = await picks.evaluateAll((els) => els.map((el) => el.getAttribute('data-round-plates-pick')));
    assert(offered.includes('f_tix') && !offered.includes('i_ring') && !offered.includes('f_doom'), `no 🔒 token in the list (${offered})`);
    const pickWords = await page.locator('[data-round-plates-picks]').innerText();
    assert(!/Cursed|Doom|🔒/.test(pickWords), `nothing there names a 🔒 token (${pickWords})`);
    await page.keyboard.press('Escape');
    await platesShow.waitFor({ state: 'detached' });
  }

  section('👥 Players: a 🔒 token’s 🔒 asks “Reveal 🔒 Token 2 to viewers?”; Not yet changes nothing, 👁 Reveal shows it, Ctrl+Z hides it');
  await play(counters);
  {
    let players = await openPlayers();
    const annCard = players.getByRole('group', { name: "Ann's card" });
    await players.getByLabel('Give Ann a token').selectOption({ label: '🔒 Token 2' });
    const ringCard = annCard.locator('[data-token="i_ring"]');
    await ringCard.waitFor();
    const lock = ringCard.getByRole('button', { name: '🔒 Token 2: reveal to viewers…', exact: true });
    assert(
      (await lock.count()) === 1 &&
        (await lock.getAttribute('title')) === 'Reveal to viewers…' &&
        (await ringCard.innerText()).replace(/\s+/g, ' ').includes('🔒 Token 2 − ••• ＋'),
      `one window: the ring’s chip reads “🔒 Token 2 − ••• ＋”, its 🔒 a button “Reveal to viewers…” (${await ringCard.innerText()})`,
    );
    // (A button the keys reach: Tab stops on it.)
    await lock.focus();
    assert(await lock.evaluate((b) => b === document.activeElement && b.tabIndex >= 0), 'its 🔒 takes the keys');
    // Tickets, which viewers see, has no 🔒 at all.
    assert(
      !(await annCard
        .locator('[data-token="f_tix"]')
        .getByRole('button', { name: /reveal to viewers/ })
        .count()),
      '🎟 Tickets has no 🔒 to click',
    );
    const stepsBefore = (await undoRedo()).join(' | ');
    await lock.click();
    const ask = annCard.locator('[data-ask]');
    await annCard.locator('[data-ask][data-ready]').waitFor();
    const asked = (await ask.innerText()).replace(/\s+/g, ' ');
    assert(
      asked.includes('Reveal 🔒 Token 2 to viewers?') &&
        asked.includes('the plates and sheets for every player holding it') &&
        asked.includes('tonight only') &&
        asked.includes('Ctrl+Z') &&
        (await ask.getByRole('button', { name: '👁 Reveal', exact: true }).count()) === 1,
      `it asks under her card: “Reveal 🔒 Token 2 to viewers?”, on the plates and sheets for tonight, Ctrl+Z takes it back, 👁 Reveal (${asked})`,
    );
    const keysOn = await ask.evaluate((a) => (a.contains(document.activeElement) ? document.activeElement?.textContent?.trim() : null));
    assert(keysOn === 'Not yet', `the keys are on Not yet (${keysOn})`);
    assert(!(await named()), 'one window: with the ask open, nothing names the ring (its words, tooltips, labels)');
    await ask.getByRole('button', { name: 'Not yet', exact: true }).click();
    await ask.waitFor({ state: 'detached' });
    assert(
      (await plateChip(0, 'i_ring')) === '' && (await undoRedo()).join(' | ') === stepsBefore && !(await named()),
      'Not yet: nothing changed (not on her plate, no step taken), and nothing names it',
    );
    // (With the keys this time: Enter on the 🔒, Tab from Not yet to 👁 Reveal, Enter.)
    await lock.focus();
    await page.keyboard.press('Enter');
    await annCard.locator('[data-ask][data-ready]').waitFor();
    await page.keyboard.press('Tab');
    const onReveal = await page.evaluate(() => document.activeElement?.textContent?.trim());
    assert(onReveal === '👁 Reveal', `Tab from Not yet reaches 👁 Reveal (${onReveal})`);
    await page.keyboard.press('Enter');
    await until(async () => (await plateChip(0, 'i_ring')) !== '', { what: 'the ring on Ann’s plate' });
    // The 🔒 went with the ask: the keys stay on her ring, now a line (shown, viewers see it: HOST-UX-SPEC 4.4), on its
    // words that open its menu, never falling to the page.
    const keysAfter = await until(async () =>
      ringCard.evaluate((c) => {
        const a = document.activeElement;
        return a && c.contains(a) ? (a.classList.contains('ln') ? `line: ${a.textContent?.trim()}` : (a.getAttribute('aria-label') ?? '')) : null;
      }),
    );
    assert(
      typeof keysAfter === 'string' && /^line: Cursed ring ×1/.test(keysAfter),
      `👁 Reveal with the keys: they stay on the ring, on its line's words (${keysAfter})`,
    );
    assert(/^Cursed rin.* 1$/.test(await plateChip(0, 'i_ring')), `👁 Reveal: Ann’s plate has the ring and its count (${await plateChip(0, 'i_ring')})`);
    assert(
      !(await ringCard.getByRole('button', { name: /reveal to viewers/ }).count()) && !(await ask.count()),
      'shown on the plates: its 🔒 is gone from her card, and so is the ask',
    );
    const shownTips = (await undoRedo()).join(' | ');
    assert(shownTips.includes('Undo: Showed 🔒 Token 2 on the plates'), `one step, its quiet words masked (${shownTips})`);
    await closePlayers();
    await page.keyboard.press('Control+z');
    await until(async () => (await plateChip(0, 'i_ring')) === '', { what: 'the ring off Ann’s plate again' });
    assert(true, 'Ctrl+Z hides it again');
    await until(async () => !(await named()), { timeout: 10_000, what: 'nothing naming the ring once it’s hidden again' });
    players = await openPlayers();
    assert(
      (await players
        .getByRole('group', { name: "Ann's card" })
        .locator('[data-token="i_ring"]')
        .getByRole('button', { name: '🔒 Token 2: reveal to viewers…' })
        .count()) === 1,
      'hidden again: her card has “🔒 Token 2” and its 🔒 to click once more',
    );
    await closePlayers();
  }

  section('One of a kind: Bob has Mario; ＋ for Ann offers “move him to Ann?”, one step');
  await play((game) => {
    game.statFields = [
      {
        id: 't_mario',
        name: 'Mario',
        type: 'number',
        start: 0,
        min: 0,
        max: 1,
        symbol: '🍄',
        unique: true,
        audience: 'sheet',
        display: 'counter',
        onPlates: true,
      },
    ];
  });
  {
    const players = await openPlayers();
    await players.getByLabel('Give Bob a token').selectOption({ label: '🍄 Mario' });
    await until(async () => (await plateChip(1, 't_mario')) !== '', { what: 'Mario on Bob’s plate' });
    assert((await plateChip(1, 't_mario')) === 'Mario', `Bob’s plate: “Mario”, by name, no number (${await plateChip(1, 't_mario')})`);
    const annCard = players.getByRole('group', { name: "Ann's card" });
    await players.getByLabel('Give Ann a token').selectOption({ label: '🍄 Mario' });
    const offer = annCard.locator('[data-ask]');
    await offer.waitFor();
    const offerText = (await offer.innerText()).replace(/\s+/g, ' ');
    // (The spec's words: "Bob has Mario: move him to Ann?". The app can't know Mario is a him, so "move to Ann?" passes.)
    assert(/Bob has Mario: move (him )?to Ann\?/.test(offerText), `＋ Mario for Ann, Bob has him: it offers to move him, never a second one (${offerText})`);
    assert((await plateChip(0, 't_mario')) === '', 'not given yet');
    const errorsBeforeMove = errors.length;
    await answerAsk(annCard, 'Move');
    const movedMario = await until(async () => (await plateChip(0, 't_mario')) === 'Mario' && (await plateChip(1, 't_mario')) === '', 5000);
    assert(
      movedMario && errors.length === errorsBeforeMove,
      `Move: Ann has Mario, Bob hasn’t (${await chipsOf(0)} | ${await chipsOf(1)}; page errors: ${errors.join('; ') || 'none'})`,
    );
    await closePlayers();
    await page.keyboard.press('Control+z');
    const movedBack = await until(async () => (await plateChip(0, 't_mario')) === '' && (await plateChip(1, 't_mario')) === 'Mario', 5000);
    assert(movedBack, 'one Ctrl+Z gives him back to Bob');
  }

  section('One window: a 🔒 text, tags or Yes/no stat, masked, has ✎ Set…: its new value asked, never the one it has');
  await play((game) => {
    game.statFields = [
      { id: 's_side', name: 'Allegiance', type: 'text', start: 'Loyal', audience: 'hidden' },
      { id: 's_omens', name: 'Omens', type: 'tags', audience: 'hidden' },
      { id: 's_hexed', name: 'Hexed', type: 'checkbox', audience: 'hidden' },
    ];
  });
  {
    /** Whether anything in the window names the stats or their values: its words, tooltips and labels. */
    const named = async () =>
      page.evaluate(() => {
        const words = [document.body.innerText];
        for (const el of document.querySelectorAll('[title], [aria-label]')) words.push(el.getAttribute('title') ?? '', el.getAttribute('aria-label') ?? '');
        return /Allegiance|Loyal|Traitor|Omens|comet|Hexed/.test(words.join('\n'));
      });
    const players = await openPlayers();
    const annCard = players.getByRole('group', { name: "Ann's card" });
    const stat = (/** @type {string} */ id) => annCard.locator(`[data-stat="${id}"]`);
    await stat('s_side').waitFor();
    const setOf = (/** @type {string} */ id) => stat(id).getByRole('button', { name: /: set$/ });
    assert(
      (await stat('s_side').innerText()).includes('•••') && (await setOf('s_side').isVisible()) && !(await named()),
      `masked, a 🔒 stat is ••• with a ✎ Set… beside it, nothing naming it (${(await stat('s_side').innerText()).replace(/\s+/g, ' ')})`,
    );
    await setOf('s_side').click();
    const asked = (await annCard.locator('[data-ask]').innerText()).replace(/\s+/g, ' ');
    assert(
      !(await named()) && (await annCard.locator('[data-ask] input').inputValue()) === '',
      `its ✎ Set… asks the new value, never showing the one it has (${asked})`,
    );
    await annCard.locator('[data-ask] input').fill('Traitor');
    await answerAsk(annCard, '✎ Set');
    await setOf('s_omens').click();
    await annCard.locator('[data-ask] input').fill('comet, eclipse, comet');
    await answerAsk(annCard, '✎ Set');
    await setOf('s_hexed').click();
    await answerAsk(annCard, '✔ On');
    await annCard.locator('[data-ask]').waitFor({ state: 'detached' });
    const undoTip = (await hostPanelIn(page).locator('button[title^="Undo:"]').getAttribute('title')) ?? '';
    assert(!(await named()) && undoTip !== '', `set, still nothing names them, the step’s words neither (${undoTip})`);
    // (🫣 Peek, held: the values set.)
    const annPeek = annCard.getByRole('button', { name: /🫣 Peek/ });
    await annPeek.hover();
    await page.mouse.down();
    await page.waitForTimeout(300);
    const side = await annCard.getByLabel('Ann Allegiance', { exact: true }).inputValue();
    const omens = await annCard.getByLabel('Ann Omens', { exact: true }).inputValue();
    const hexed = await annCard.getByLabel('Ann Hexed', { exact: true }).isChecked();
    await page.mouse.up();
    assert(
      side === 'Traitor' && omens === 'comet, eclipse' && hexed,
      `🫣 Peek held shows what ✎ Set… set: a text, the tags each once, Yes (${side} / ${omens} / ${hexed}; page errors: ${errors.join('; ') || 'none'})`,
    );
    await closePlayers();
  }

  assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
} catch (e) {
  await failureShots('counters', [page]);
  throw e;
} finally {
  await browser.close();
}
