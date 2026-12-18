// RPG rounds: build a tiny world (two screens, a pile of a token, stats), then play it: move with the pad and the keys,
// pick the token up, change a stat, undo and redo, show the map, and check viewers never see secret objects. The editor
// shows a screen with its background reset in the color viewers see. A box drawn on the stage selects players and
// the things that move in play, in two windows, one, and on a touch screen. Objects under a numbered card or blurred show
// viewers neither their names nor their stats, and a dice face can show the next one. With Players take turns, the
// stage says whose turn it is, N is Next turn ▶, and a “Host picks who” button goes to them.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  failureShots,
  addClassicRounds,
  answerAsk,
  dragBy,
  editorReady,
  exportHtml,
  flowIs,
  mainLabel,
  menuLines,
  openGameFile,
  openMenu,
  playWithPlayers,
  stepButton,
  leaveAnswer,
  assert,
  assertEq,
  launchChromium,
  section,
  hostPanelIn,
  roundTabsIn,
  stageBoxIn,
  toastsIn,
  resultsPath,
  keepAndLeave,
  until,
  giveButtonIn,
  takeButtonIn,
  logIn,
  toolsRowIn,
} from './helpers.mjs';

/**
 * 👥 Their sheet on a player's chip's menu (the players' chips are the first thing in the RPG box's right half:
 * HOST-UX-SPEC 4.2), which opens 👥 Players at their card.
 * @param {import('playwright-core').Page} page
 * @param {string} name
 */
async function openSheet(page, name) {
  await page.locator('.rh [data-host-players]').getByRole('group', { name, exact: true }).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
}

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// Nothing asks with a browser dialog once the game is on (it would show on stream): the host panel asks instead.
let playing = false;
const dialogs = [];
page.on('dialog', (d) => {
  if (playing) dialogs.push(d.message());
  return d.accept();
});
const where = () => page.locator('.rh .where').innerText();
const toast = () => toastsIn(page).innerText();

/**
 * An object's button in the RPG box: on the Objects here line, or, folded there (the box fits its height: "＋N more ▾"),
 * in the list that button opens.
 * @param {import('playwright-core').Page} page
 * @param {string | RegExp} name
 * @param {boolean} [exact]
 */
async function objIn(page, name, exact = false) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const find = () => page.locator('.rh [data-objects-line]').getByRole('button', { name, exact });
  if (await find().count()) return find().first();
  const more = page.locator('.rh [data-objects-more]');
  if (await more.isVisible()) {
    await more.click();
    await page.locator('[data-objects-more-list]').waitFor();
  }
  return find().first();
}

/**
 * One window (viewers see the host panel): a player's card keeps 🔒 host-only tokens' names and counts off it (they are
 * "🔒 Token N", numbered in the game's order, and "•••"), and off the steps' words, until 🫣 Peek; with the audience
 * window, the card shows them as before.
 */
async function secretCard() {
  section('Host-only tokens on the players’ cards, one window');
  const game = {
    id: 'g_secret_card',
    version: 2,
    title: 'Secret card',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    statFields: [
      { id: 'f_hp', name: 'HP', type: 'number', start: 10, min: 0, max: 10, display: 'hearts', audience: 'hud' },
      // (🔒 Token 1, host only: converting it gives no amount of it in one window.)
      { id: 'f_doom', name: 'Doom', type: 'number', start: 7, min: 0, max: 99, audience: 'hidden', display: 'counter' },
      // (Held like a thing: on the card only while held.)
      { id: 'i_sword', name: 'Sword', type: 'number', start: 0, min: 0, audience: 'sheet', onPlates: true, spendCost: 1 },
      // (🔒 Token 2. Spending it scores and gives 🔒 Token 3: none of its steps name either in one window.)
      {
        id: 'i_ring',
        name: 'Cursed ring',
        type: 'number',
        start: 0,
        min: 0,
        audience: 'hidden',
        spendCost: 1,
        onUse: [
          { id: 'u1', do: 'score', amount: 100, who: 'ask' },
          { id: 'u2', do: 'stat', field: 'i_gem', op: 'add', amount: 1, who: 'ask' },
        ],
      },
      { id: 'i_gem', name: 'Dragon gem', type: 'number', start: 0, min: 0, audience: 'hidden', spendCost: 1 },
    ],
    shops: [
      {
        id: 'sh_market',
        name: 'Market',
        currency: 'score',
        stock: [
          { item: 'i_sword', price: 10, qty: null },
          { item: 'i_gem', qty: 3 },
        ],
      },
    ],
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
            screens: [{ id: 's_start', name: 'Start', col: 0, row: 0, slide: { background: { color: '#2f6b3a' }, elements: [] } }],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: true,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-secret-card.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[secret card] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await stageBoxIn(p).locator('.rpg .avatar[data-player-id="p2"]').waitFor();
    // Ann's tokens and stats: under her row in 👥 Players, opened by 👥 Their sheet on her chip's menu (Esc closes it).
    const cardsWin = p.getByRole('dialog', { name: 'Players' });
    const ann = cardsWin.getByRole('group', { name: "Ann's card" });
    const openAnn = async () => {
      await openSheet(p, 'Ann');
      await ann.waitFor();
    };
    const closeCards = async () => {
      for (let i = 0; i < 3 && (await cardsWin.count()); i++) await p.keyboard.press('Escape');
      await cardsWin.waitFor({ state: 'detached' });
    };
    await openAnn();
    // (The ＋ Give a token… list doesn't name a 🔒 token either while it's open: it numbers them in the game's order, Doom
    // "🔒 Token 1", the ring 2, the gem 3.)
    const choices = async () => (await ann.getByLabel('Give Ann a token').locator('option').allTextContents()).join(' | ');
    const listed = await choices();
    assert(
      !['Doom', 'Cursed ring', 'Dragon gem'].some((n) => listed.includes(n)) &&
        ['🔒 Token 1', '🔒 Token 2', '🔒 Token 3', 'Sword'].every((n) => listed.includes(n)),
      `one window: the ＋ Give a token… list numbers the 🔒 tokens, never naming them (${listed})`,
    );
    await ann.getByLabel('Give Ann a token').selectOption('i_ring');
    await ann.getByLabel('Give Ann a token').selectOption('i_sword');
    await ann.getByRole('button', { name: 'Ann 🔒 Token 1 plus 1' }).click();
    await p.waitForTimeout(200);
    // (What viewers can read on the card: its words, its tooltips and its boxes' values. Not its lists' choices, unseen
    // until one is opened: the ＋ Give a token… list names every token there is.)
    const shown = () =>
      ann.evaluate((el) => {
        const copy = /** @type {HTMLElement} */ (el.cloneNode(true));
        for (const s of copy.querySelectorAll('select')) s.remove();
        return [
          copy.textContent,
          ...[...el.querySelectorAll('[title]')].map((e) => e.getAttribute('title')),
          ...[...el.querySelectorAll('input:not([type=checkbox])')].map((e) => /** @type {HTMLInputElement} */ (e).value),
        ].join(' | ');
      });
    const masked = await shown();
    const last = ((await hostPanelIn(p).locator('[data-last]').textContent()) ?? '').trim();
    assert(
      !masked.includes('Cursed ring') &&
        !masked.includes('Doom') &&
        masked.includes('🔒 Token 1') &&
        masked.includes('🔒 Token 2') &&
        !/\b8\b/.test(masked) &&
        !(await ann.getByLabel('Ann Doom', { exact: true }).count()) &&
        masked.includes('Sword') &&
        !last.includes('Doom') &&
        last.includes('Ann’s tokens changed'),
      `one window: Ann's card shows her Sword, and her 🔒 ring and Doom as "🔒 Token 2" and "🔒 Token 1" with no count, Doom's ± step saying "Ann’s tokens changed" (${masked.replace(/\s+/g, ' ')}; ${last})`,
    );
    // The stage never names them (it asks visibility.ts): the stats strip, and Ann's sheet on screen, with her Sword
    // but neither the 🔒 ring (not even as "🔒 Token 2") nor her host-only Doom.
    await ann.getByRole('button', { name: '📺 Show sheet' }).click();
    await stageBoxIn(p).locator('[data-sheet-tokens]').waitFor();
    const stage = await stageBoxIn(p).innerText();
    assert(
      !stage.includes('Cursed ring') && !stage.includes('Doom') && !/🔒|Token \d/.test(stage) && stage.includes('Sword') && stage.includes('HP'),
      `one window: the stage shows Ann's Sword and HP, never the 🔒 ring nor Doom (${stage.replace(/\s+/g, ' ')})`,
    );
    await closeCards();
    await p.keyboard.press('Escape');
    await stageBoxIn(p).locator('[data-sheet-tokens]').waitFor({ state: 'detached' });
    // The steps' words in one window don't name it either (📜 Log, Undo's tooltip).
    await p.keyboard.press('Control+z');
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(200);
    const undone = ((await hostPanelIn(p).locator('[data-last]').textContent()) ?? '').trim();
    assert(
      !undone.includes('Cursed ring') && undone.includes('Ann’s tokens changed'),
      `one window: the step giving the ring says “Ann’s tokens changed” (${undone})`,
    );
    await p.keyboard.press('Control+Shift+z');
    await p.keyboard.press('Control+Shift+z');
    await p.waitForTimeout(200);
    await openAnn();
    // 🫣 Peek held: the card shows them (viewers see them then too); let go, they're hidden again.
    const peek = ann.getByRole('button', { name: /🫣 Peek/ });
    await peek.hover();
    await p.mouse.down();
    const open = await shown();
    assert(
      open.includes('Cursed ring') && open.includes('Doom ×8') && (await choices()).includes('Dragon gem'),
      `🫣 Peek held shows them on the card (lines: HOST-UX-SPEC 4.4) and in its ＋ Give a token… list (${open.replace(/\s+/g, ' ')})`,
    );
    await p.mouse.up();
    assert(!(await shown()).includes('Cursed ring'), 'let go, they’re hidden again');
    await closeCards();
    // A shop (🛒 Shop… on the tools row, in an RPG round too): the stage and the panel's shop box show the 🔒 ware as "🔒
    // Token 3" (numbered as on the cards), never by name, and buying it steps as "Ann buys a token".
    await p.getByRole('button', { name: '🛒 Shop… ▾' }).click();
    await openMenu(p).getByRole('menuitem', { name: 'Market' }).click();
    await stageBoxIn(p).locator('.shop').waitFor();
    // (Nobody selected, no turns: the shop's box asks who's buying first, HOST-UX-SPEC 4.3. Ann is.)
    await p.locator('[data-buyer-ask]').waitFor();
    await p.locator('[data-tool-controls] .chip[data-player-id]').first().click();
    const shopTc = p.locator('.tc', { hasText: 'Buyer:' });
    const shopStage = await stageBoxIn(p).locator('.shop').innerText();
    const shopBox = await shopTc.innerText();
    assert(
      ![shopStage, shopBox].some((t) => t.includes('Dragon gem')) &&
        shopStage.includes('🔒 Token 3') &&
        shopStage.includes('Sword') &&
        shopBox.includes('🔒 Token 3'),
      `one window: the shop shows a 🔒 ware as "🔒 Token 3" on the stage and in its box (${shopStage.replace(/\s+/g, ' ')}; ${shopBox.replace(/\s+/g, ' ')})`,
    );
    await shopTc.getByRole('button', { name: /^🔒 Token 3 ·/ }).click();
    await p.waitForTimeout(200);
    const boughtStep = ((await hostPanelIn(p).locator('[data-last]').textContent()) ?? '').trim();
    const boughtToast = await toastsIn(p).innerText();
    assert(
      ![boughtStep, boughtToast].some((t) => t.includes('Dragon gem')) && boughtStep.includes('Ann buys a token'),
      `one window: buying the 🔒 ware says "a token" (${boughtStep}; ${boughtToast})`,
    );
    await shopTc.getByRole('button', { name: /Close shop/ }).click();
    await stageBoxIn(p).locator('.shop').waitFor({ state: 'detached' });
    // Converting the host-only Doom to score (Convert, at the top of 👥 Players, for Ann; it offers every token the
    // players hold, Doom as "🔒 Token 1"): its step says "a token changed", no amount of it (the 📜 Log's points are
    // checked below).
    await openAnn();
    const conv = cardsWin.getByRole('group', { name: 'Convert score' });
    if ((await conv.getByRole('button', { name: 'Ann', exact: true }).getAttribute('aria-pressed')) !== 'true')
      await conv.getByRole('button', { name: 'Ann', exact: true }).click();
    await conv.getByLabel('Token to convert').selectOption('f_doom');
    await conv.getByLabel('Amount to convert').fill('5');
    await conv.getByRole('button', { name: '🔒 Token 1 → Score' }).click();
    await p.waitForTimeout(200);
    const converted = ((await hostPanelIn(p).locator('[data-last]').textContent()) ?? '').trim();
    assert(
      !converted.includes('Doom') && converted.includes('a token changed') && !/\b3\b/.test((await shown()).replace(/🔒\s*Token \d+/g, '')),
      `one window: converting a host-only token says "a token changed", not it nor how much is left (${converted})`,
    );
    // Spending the ring (▶ Spend or use in its chip's menu, masked: never what kind it is; it scores and gives the gem):
    // it never asks (Ctrl+Z is the way back), and its step, its toast and the 📜 Log's points say “a token”, never its
    // name nor the one it gives.
    await ann.getByRole('button', { name: '🔒 Token 2: more' }).click();
    await p.getByRole('menu').getByRole('menuitem', { name: '▶ Spend or use' }).click();
    await p.waitForTimeout(300);
    assert(!(await ann.locator('.ia').count()), 'one window: ▶ Spend or use spends at once, with no question in the card');
    const used = ((await hostPanelIn(p).locator('[data-last]').textContent()) ?? '').trim();
    const said = await toastsIn(p).innerText();
    await closeCards();
    await p.keyboard.press('l');
    // (Only scores: the step's row stays, its points after its words.)
    const log = logIn(p);
    await log.getByRole('checkbox', { name: 'Only scores' }).check();
    const logText = await log.innerText();
    assert(
      ![used, said, logText].some((t) => t.includes('Cursed ring') || t.includes('Dragon gem') || t.includes('Doom')) &&
        used.includes('spends or uses a token') &&
        /spends or uses a token: \+\$100/.test(logText),
      `one window: spending a 🔒 token names neither it nor what it gives, Only scores keeping its points (${used}; ${said}; ${logText.replace(/\s+/g, ' ')})`,
    );
    await p.close();
  } finally {
    await ctx.close();
  }
}

/**
 * A 💯 Change the score button's card on an RPG object (MERGES-3-SPEC §S), one window: pressed, Old chest's "Halve score"
 * waits under its card for the host to confirm; a hidden object's is headed "A hidden object", never its name.
 */
async function scoreCards() {
  section('A Score button’s card under an object’s card');
  const shape = (id, name, x, y, role, more = {}) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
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
    ...more,
  });
  const halve = (id) => ({ id, do: 'score', amount: 0, card: true, effect: { kind: 'multiplyScore', factor: 0.5 } });
  const game = {
    id: 'g_rpg_score_cards',
    version: 2,
    title: 'RPG score cards',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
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
                id: 's_start',
                name: 'Start',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#2f6b3a' },
                  elements: [
                    shape('el_chest', 'Old chest', 300, 300, {
                      class: 'interactable',
                      actions: [{ id: 'a_give', do: 'score', amount: 400, who: 'ask' }, halve('a_chest')],
                    }),
                    shape('el_trap', 'Trap', 1300, 300, { class: 'hazard', actions: [halve('a_trap')] }, { secret: true }),
                  ],
                },
              },
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: false,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-score-cards.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[score cards] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.rh').waitFor();
    // Old chest's “Halve score”: pressed, its card waits under the object's card (for whoever is here), nothing given yet.
    // (Its +$400 first, so there's a score to halve.)
    await (await objIn(p, 'Old chest')).click();
    const chest = p.getByRole('dialog', { name: 'Object: Old chest' });
    await chest.waitFor();
    // (Its +$400 "Host picks who", nobody picked or selected: it reads → ? and asks; 0 is Everyone here, HOST-UX-SPEC 4.3.)
    await chest.getByRole('button', { name: '+$400 → ?', exact: true }).click();
    await until(async () => (await chest.locator('[data-who-row]').innerText()).startsWith('Who is it for?'), 'the +$400 asks who');
    await p.keyboard.press('0');
    await chest.getByRole('button', { name: '+$400 → Ann, Bob', exact: true }).waitFor();
    await chest.getByRole('button', { name: 'Halve score', exact: true }).click();
    const chestCard = chest.locator('xpath=..').locator('[data-score-card^="wait-"]');
    await chestCard.waitFor({ timeout: 5000 });
    const chestWords = (await chestCard.innerText()).replace(/\s+/g, ' ');
    assert(
      chestWords.includes('Old chest: Halve score') && chestWords.includes('Ann: −$200') && chestWords.includes('Bob: −$200'),
      `an object's “Halve score” card waits under its card, for whoever is here, its change shown before it's given (${chestWords})`,
    );
    await chestCard.getByRole('button', { name: 'Confirm', exact: true }).click();
    await chestCard.waitFor({ state: 'detached' });
    assert(true, 'Confirm gives it, and the card goes');
    await chest.getByRole('button', { name: 'Close', exact: true }).click();
    await chest.waitFor({ state: 'detached' });
    // One window: the hidden Trap's card is headed “A hidden object”, never its name. (Its object card keeps its name
    // and buttons behind 🫣 Peek; the score card stays headed “A hidden object” with Peek on.)
    await (await objIn(p, 'Hidden object')).click();
    const trap = p.getByRole('dialog', { name: /^Object: / });
    await trap.waitFor();
    await trap.getByRole('button', { name: '🫣 Peek', exact: true }).click();
    await trap.getByRole('button', { name: 'Halve score', exact: true }).click();
    const trapCard = trap.locator('xpath=..').locator('[data-score-card^="wait-"]');
    await trapCard.waitFor({ timeout: 5000 });
    const trapWords = (await trapCard.innerText()).replace(/\s+/g, ' ');
    assert(
      trapWords.includes('A hidden object: Halve score') && !trapWords.includes('Trap'),
      `one window: a hidden object's card is headed “A hidden object”, never its name (${trapWords})`,
    );
    await p.close();
  } finally {
    await ctx.close();
  }
}

/**
 * An adventure with the round's rule Players take turns (HOST-UX-SPEC 3.4), one window: the stage says “Ann’s turn” at
 * its top and her chip wears ★; the blue button is Next turn ▶ (N), Shift+N the turn before; a “Host picks who” button
 * on an object's card goes to whose turn it is.
 */
async function turnsTaken() {
  section('Players take turns in an adventure: the banner, N, and a “Host picks who” button');
  const game = {
    id: 'g_rpg_turns',
    version: 2,
    title: 'RPG turns',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1', turns: true }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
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
                id: 's_start',
                name: 'Start',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#2f6b3a' },
                  elements: [
                    {
                      id: 'el_chest',
                      name: 'Old chest',
                      kind: 'shape',
                      shape: 'rect',
                      x: 300,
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
                      role: { class: 'interactable', actions: [{ id: 'a_give', do: 'score', amount: 400, who: 'ask' }] },
                    },
                  ],
                },
              },
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: false,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-turns.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[turns] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await roundTabsIn(p, { hasText: 'Adventure' }).click();
    const tick = p.locator('[data-rpg-turns]');
    await tick.waitFor();
    assert(
      (await tick.isChecked()) && /Next turn ▶/.test((await tick.locator('xpath=..').getAttribute('title')) ?? ''),
      'the editor: the round’s tick “Players take turns” is on, its hint naming Next turn ▶',
    );
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.rh').waitFor();
    const banner = stageBoxIn(p).locator('[data-rpg-turn]');
    const star = () => p.locator('.rh [data-host-players] [data-turn]').innerText();
    await banner.waitFor();
    assert(
      (await banner.innerText()).trim() === 'Ann’s turn' && (await flowIs(p, 'Next turn ▶')) && (await star()).includes('Ann'),
      `the stage says “Ann’s turn” at its top, her chip wears ★, the blue button is Next turn ▶ (${await banner.innerText()}, ${await mainLabel(p)})`,
    );
    await p.locator('body').click({ position: { x: 5, y: 5 } });
    await p.keyboard.press('n');
    await until(async () => (await banner.innerText()).trim() === 'Bob’s turn', { what: 'Bob’s turn after N' });
    assert((await star()).includes('Bob'), 'N: Bob’s turn, on the stage and his chip’s ★');
    await p.keyboard.press('Shift+N');
    await until(async () => (await banner.innerText()).trim() === 'Ann’s turn', { what: 'Ann’s turn after Shift+N' });
    assert(true, 'Shift+N: back to Ann’s turn');
    await p.keyboard.press('n');
    await until(async () => (await banner.innerText()).trim() === 'Bob’s turn');
    // The chest's +$400 (Host picks who), nobody picked: Bob's, whose turn it is.
    await (await objIn(p, 'Old chest')).click();
    const chest = p.getByRole('dialog', { name: 'Object: Old chest' });
    await chest.waitFor();
    const forWords = await chest.locator('.row.who').innerText();
    // (Its name says who, HOST-UX-SPEC 4.3.)
    await chest.getByRole('button', { name: '+$400 → Bob', exact: true }).click();
    const plate = (name) => stageBoxIn(p).locator('.strip .card', { hasText: name }).locator('.score');
    await until(async () => (await plate('Bob').innerText()).includes('400'), { what: 'Bob’s $400' });
    assert(
      forWords.includes('For whose turn it is') && !(await plate('Ann').innerText()).includes('400') && !(await plate('Cat').innerText()).includes('400'),
      `a “Host picks who” button, nobody picked: for whose turn it is, Bob only (${forWords.replace(/\s+/g, ' ')})`,
    );
    await p.close();
  } finally {
    await ctx.close();
  }
}

/**
 * Host-side repairs to an adventure's tokens (docs/HOST-UX-SPEC.md, Package 1), one window: a Chest whose “Host picks
 * who” button gives the one-of-a-kind Crown asks who first, with nobody picked, and 1 gives it to Ann (1.10); Mario, one
 * of a kind, given by hand from the 🏦 Bank takes his pile off the map (Ctrl+Z puts it back), a pile of Gold staying (1.9).
 */
async function handGives() {
  section('A one of a kind: a Chest’s button asks who gets it; given by hand, it takes its pile off the map');
  const shape = (id, name, x, y, role) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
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
  const game = {
    id: 'g_rpg_hand_gives',
    version: 2,
    title: 'RPG hand gives',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    statFields: [
      { id: 'f_gold', name: 'Gold', type: 'number', start: 0, min: 0, symbol: '🪙', audience: 'sheet', display: 'counter' },
      { id: 'f_mario', name: 'Mario', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'sheet', display: 'counter' },
      { id: 'f_crown', name: 'Crown', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'sheet', display: 'counter' },
    ],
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
                id: 's_start',
                name: 'Start',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#2f6b3a' },
                  elements: [
                    shape('el_mario', 'Mario', 300, 300, { class: 'item', item: 'f_mario', qty: 1 }),
                    shape('el_gold', 'Gold pile', 900, 300, { class: 'item', item: 'f_gold', qty: 5 }),
                    shape('el_chest', 'Chest', 1300, 300, {
                      class: 'interactable',
                      actions: [{ id: 'a_crown', do: 'stat', field: 'f_crown', op: 'add', amount: 1, who: 'ask' }],
                    }),
                  ],
                },
              },
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: false,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-hand-gives.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[hand gives] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.rh').waitFor();
    const objs = () => p.locator('.rh .objs').innerText();
    assert((await objs()).includes('Mario') && (await objs()).includes('Gold pile'), `Mario's pile and the Gold lie on the screen (${await objs()})`);
    // The Chest's Crown +1, nobody picked (Ann and Bob both here): it reads → ?, asks on its card, and gives nobody
    // the Crown (HOST-UX-SPEC 4.3: nobody to go to, it asks who; no longer everyone here, then the one-of-a-kind ask).
    await (await objIn(p, 'Chest')).click();
    const chest = p.getByRole('dialog', { name: 'Object: Chest' });
    await chest.waitFor();
    const crownBtn = chest.getByRole('button', { name: 'Crown +1 → ?', exact: true });
    await crownBtn.click();
    await toastsIn(p, { hasText: 'Pick who it’s for first' }).waitFor();
    await until(async () => (await chest.locator('[data-who-row]').innerText()).startsWith('Who is it for?'), 'its card asks “Who is it for?”');
    assert(true, 'a “Host picks who” Crown +1 with nobody picked asks: “Pick who it’s for first”');
    // 1 picks Ann: the button runs for her, giving her the Crown.
    await p.keyboard.press('1');
    await toastsIn(p, { hasText: 'Chest: Crown +1: Ann' }).waitFor();
    await chest.locator('.who button[aria-pressed="true"]', { hasText: 'Ann' }).waitFor();
    assert(true, '1 picks Ann, and the button gives her the Crown');
    await p.keyboard.press('Escape');
    await chest.waitFor({ state: 'detached' });
    // 🏦 Bank: Ann, then Mario. His pile goes with the give; the Gold stays.
    await p.locator('body').click({ position: { x: 5, y: 5 } });
    await p.keyboard.press('Shift+B');
    const bankBox = toolsRowIn(p).getByRole('dialog', { name: 'Bank' });
    await bankBox.waitFor();
    // (Ann, picked above with 1, is who gets it already.)
    const annName = bankBox.locator('[data-bank-name="p1"]');
    if ((await annName.getAttribute('aria-pressed')) !== 'true') await annName.click();
    await bankBox.locator('[data-bank-token="f_mario"] button').first().click();
    await toastsIn(p, { hasText: 'Ann: Mario +1' }).waitFor();
    await p.keyboard.press('Escape');
    await bankBox.waitFor({ state: 'detached' });
    await until(async () => !(await objs()).includes('Mario'), { what: 'Mario’s pile gone' });
    assert((await objs()).includes('Gold pile'), 'Mario given from the Bank: his pile is off the map, the Gold pile stays');
    await p.keyboard.press('Control+z');
    await until(async () => (await objs()).includes('Mario'), { what: 'Mario’s pile back' });
    assert(true, 'Ctrl+Z takes Mario back and puts his pile back');
    await p.close();
  } finally {
    await ctx.close();
  }
}

/** The big world's checklist lines, read as it opens in the editor (checked at the end). */
let bigWorldChecklist = '';

/** A big world (20×20 screens) from a file, with four players and an audience window. */
async function bigWorld() {
  section('A 20×20 world');
  const text = (id, t, x, y) => ({
    id,
    kind: 'text',
    text: t,
    x,
    y,
    w: 520,
    h: 100,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    font: 'Arial',
    size: 48,
    weight: 700,
    italic: false,
    underline: false,
    uppercase: false,
    color: '#fff',
    align: 'center',
    vAlign: 'middle',
    lineHeight: 1.2,
    letterSpacing: 0,
    autoFit: true,
  });
  const shape = (id, name, x, y, role) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
    w: 150,
    h: 150,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    fill: '#aa5500',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    role,
  });
  const screens = [];
  for (let r = 0; r < 20; r++)
    for (let c = 0; c < 20; c++)
      screens.push({
        id: `sc_${c}_${r}`,
        name: `Field ${c},${r}`,
        col: c,
        row: r,
        slide: { background: { color: `hsl(${(c * 17 + r * 7) % 360},40%,30%)` }, elements: [text(`t_${c}_${r}`, `Field ${c},${r}`, 700, 40)] },
      });
  screens[0].name = 'Village';
  screens[0].slide.elements.push(
    shape('el_door', 'Dungeon door', 200, 300, { class: 'doorway', to: { map: 'm_dun', screen: 'd_1' } }),
    shape('el_gold', 'Gold pile', 900, 300, { class: 'item', item: 'f_gold', qty: 12 }),
    shape('el_trap', 'Trap', 1400, 300, { class: 'hazard', actions: [{ id: 'a_trap', do: 'stat', field: 'f_hp', op: 'add', amount: -3, who: 'party' }] }),
    shape('el_heap', 'Coin heap', 200, 650, { class: 'item', item: 'f_gold', qty: 10 }),
    // (A pile of the game's own token, as an old gold pile that went into the Pot: allowed, nothing is lost.)
    shape('el_pot', 'Pot pile', 600, 800, { class: 'item', item: 'f_pot', qty: 50 }),
    shape('el_cat', 'Riddle cat', 1550, 650, {
      class: 'npc',
      actions: [
        {
          id: 'a_ask',
          do: 'question',
          value: 100,
          question: { background: { color: '#123' }, elements: [text('t_q', 'What has keys but no locks?', 700, 400)] },
          // (A second question slide: N shows it before 👁 Reveal answer.)
          extraSlides: [{ id: 'x_hint', background: { color: '#123' }, elements: [text('t_q2', 'Hint: it plays music', 700, 400)] }],
          answer: { background: { color: '#123' }, elements: [text('t_a', 'A piano', 700, 400)] },
        },
      ],
    }),
  );
  screens[1].exits = { e: { kind: 'blocked', note: 'A wall of fire' } };
  const map = (id, name, cols, rows, list, visibility) => ({
    id,
    name,
    cols,
    rows,
    screens: list,
    visibility,
    showExits: true,
    revealNeighbors: true,
    diagonals: true,
    wrap: false,
    transition: 'cut',
  });
  const game = {
    id: 'g_big_world',
    version: 2,
    title: 'Big world',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob', 'Cy', 'Dee'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    statFields: [
      { id: 'f_hp', name: 'HP', type: 'number', start: 10, min: 0, max: 10, display: 'hearts', audience: 'hud' },
      { id: 'f_gold', name: 'Gold', type: 'number', start: 5, min: 0, max: 15, symbol: '🪙', audience: 'hud', display: 'counter' },
      { id: 'f_gems', name: 'Gems', type: 'number', start: 0, min: 0, symbol: '💎', audience: 'hidden', display: 'counter' },
      // (Worn gear: kept when used, held like a thing.)
      { id: 'i_helmet', name: 'Helmet', type: 'number', start: 0, min: 0, symbol: '⛑', audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } },
      { id: 'f_pot', name: 'Pot', type: 'number', owner: 'game', start: 0, min: 0, symbol: '🏦', audience: 'sheet', display: 'counter' },
    ],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          map('m_main', 'Overworld', 20, 20, screens, 'discovered'),
          map('m_dun', 'Dungeon', 1, 1, [{ id: 'd_1', name: 'Dungeon 1', col: 0, row: 0, slide: { background: { color: '#222' }, elements: [] } }], 'hidden'),
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-big-world.json');
  writeFileSync(gameFile, JSON.stringify(game));

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // Every sound a window starts (a built-in cue's link ends in #its-name).
  await ctx.addInitScript(() => {
    window.__plays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__plays.push(this.src);
      return play.call(this);
    };
  });
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[big world] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  // The checklist has nothing to say about the Pot's pile (a pile of the game's token works: picking it up adds to it).
  const checkFold = host.locator('nav .problems .fold');
  if ((await checkFold.count()) && (await checkFold.getAttribute('aria-expanded')) === 'false') await checkFold.click();
  // (Checked at the very end, so the rest still runs if it fails.)
  bigWorldChecklist = (await host.locator('nav .problem').allInnerTexts()).join(' | ');
  // Exported, ✎ Edit screen says its changes last for this game only (the file has no 💾 Keep for next time).
  const fileHtml = await exportHtml(host);
  const fileCopy = resultsPath('rpg-big-world.html');
  await fileHtml.saveAs(fileCopy);
  const filePage = await ctx.newPage();
  filePage.on('pageerror', (e) => errors.push(`[big world file] ${e.message}`));
  await filePage.goto(pathToFileURL(fileCopy).href);
  await filePage.getByRole('button', { name: '▶ Play' }).click({ timeout: 20000 });
  await filePage.getByRole('button', { name: 'Start game ▶' }).click();
  await filePage.getByRole('button', { name: '✎ Edit screen' }).click();
  const fileEditor = await filePage
    .getByRole('dialog', { name: / live$/ })
    .locator('.row')
    .first()
    .innerText();
  assert(
    fileEditor.includes('They last for this game only.') && !fileEditor.includes('Keep for next time'),
    `in an exported file, ✎ Edit screen says the changes last for this game only (${fileEditor.replace(/\s+/g, ' ')})`,
  );
  await filePage.close();
  await host.getByRole('button', { name: '▶ Play' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud.on('pageerror', (e) => errors.push(`[big world audience] ${e.message}`));
  await aud.setViewportSize({ width: 1280, height: 720 });
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.locator('.rh').waitFor();
  await host.waitForTimeout(500);
  // No question in an RPG round: the Amount row's hint, and ＋ Award's tooltip while nobody's picked, say who gets the
  // points, not who answered.
  const award = hostPanelIn(host).locator('[data-award-row]');
  const pickHint = await award.locator('.pick-hint').innerText();
  const awardWhy = await giveButtonIn(award).getAttribute('title');
  assert(
    /^Pick who gets them \(1–\d, 0 for everyone\)$/.test(pickHint) && /^Pick who gets them first/.test(awardWhy ?? ''),
    `an RPG round's Amount row says “Pick who gets them”, not “who answered” (${pickHint} | ${awardWhy})`,
  );
  // The stats strip never covers the screen: the screen is scaled into the room above it.
  const strip = await aud.locator('.rpg > .strip').boundingBox();
  const area = await aud.locator('.rpg .play-area').boundingBox();
  assert(
    strip && area && area.y + area.height <= strip.y + 1 && area.height > 500,
    `the stats strip doesn’t cover the screen (screen ends at ${Math.round(area.y + area.height)}, strip starts at ${Math.round(strip.y)})`,
  );
  const cues = (p) => p.evaluate(() => window.__plays.filter((s) => s.includes('#')).map((s) => s.split('#').pop()));
  const said = () => toastsIn(host).innerText();
  const there = () => host.locator('.rh .where').innerText();

  // The minimap: the cells around the party, big enough to read, and one Tab stop (the arrow keys go between screens).
  const mini = host.locator('.rh .mapbox .cell');
  const cell = await mini.first().boundingBox();
  assert(
    (await mini.count()) === 35 && cell.height >= 12 && cell.width >= 20,
    `the minimap shows the 7×5 screens around the party (${await mini.count()}, ${Math.round(cell.width)}×${Math.round(cell.height)})`,
  );
  const stops = host.locator('.rh .mapbox .cell:not([tabindex="-1"])');
  assert((await stops.count()) === 1, 'the minimap is one Tab stop');
  await stops.focus();
  await host.keyboard.press('ArrowRight');
  assert(
    (await host.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Overworld · Field 1,0',
    'the arrow keys go to the next screen on it',
  );
  // The full map (J) stays in the window.
  await host.getByRole('button', { name: '⤢ Full map' }).click();
  const jump = host.getByRole('dialog', { name: 'Full map' });
  const jb = await jump.boundingBox();
  const close = await jump.getByRole('button', { name: 'Close' }).boundingBox();
  assert(
    jb.x >= 0 && jb.x + jb.width <= 1280 && jb.y + jb.height <= 720 && close.x + close.width <= 1280,
    `the full map fits the window, ✕ included (${JSON.stringify(jb)})`,
  );
  assert(await jump.locator('.cell[aria-label="Overworld · Field 19,0"]').isVisible(), 'all 20 columns are in it');
  await host.keyboard.press('Escape');
  await jump.waitFor({ state: 'detached' });

  // The map on stream: just the part viewers know (and a cell around it), with big cells.
  await host.getByRole('button', { name: '🗺️ Map on stream' }).click();
  await aud.locator('.map-ov .cell').first().waitFor();
  const ov = await aud.locator('.map-ov').evaluate((e) => getComputedStyle(e).backgroundColor);
  assert(/^rgb\(/.test(ov), `the map on stream is solid, the screen behind doesn’t show through (${ov})`);
  const mapStrip = await aud.locator('.rpg > .strip').boundingBox();
  const mapBox = await aud.locator('.map-ov').boundingBox();
  assert(mapBox.y + mapBox.height <= mapStrip.y, 'and it stays clear of the stats strip');
  const shown = await aud.locator('.map-ov .cell').count();
  const ac = await aud.locator('.map-ov .cell').first().boundingBox();
  assert(shown === 9 && ac.width > 100, `viewers’ map shows the known screens and one cell around them (${shown} cells, ${Math.round(ac.width)}px wide)`);
  // Moving with it on stream stays quick.
  const cdp = await aud.context().newCDPSession(aud);
  await cdp.send('Performance.enable');
  const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value;
  const before = await busy();
  for (let i = 0; i < 10; i++) {
    await host.keyboard.press(i % 2 ? 'Numpad4' : 'Numpad6');
    await host.waitForTimeout(40);
  }
  await host.waitForTimeout(500);
  const spent = (await busy()) - before;
  assert(spent < 1.5, `ten moves with the map on stream keep the audience window quick (${spent.toFixed(2)}s of script)`);
  // 👁 Show on map (a screen's right-click on the minimap): viewers' map draws it, dimmed and unnamed; Ctrl+Z takes it off.
  {
    const audCell = (id) => aud.locator(`.map-ov .cell[data-screen="${id}"]`);
    const onMapLine = (name) => host.getByRole('menu').getByRole('menuitem', { name });
    await host.locator('.rh .mapbox .cell[aria-label="Overworld · Field 3,3"]').click({ button: 'right' });
    await onMapLine('👁 Show on map').click();
    await audCell('sc_3_3').waitFor();
    assert(
      (await audCell('sc_3_3').getAttribute('class'))?.includes('discovered') && !(await audCell('sc_3_3').locator('.nm').count()),
      '👁 Show on map puts a screen nobody has found on viewers’ map, dimmed and unnamed',
    );
    await host.keyboard.press('Control+z');
    await audCell('sc_3_3').waitFor({ state: 'detached' });
    assert(true, 'Ctrl+Z takes it off viewers’ map again');
    // 🙈 Hide from map on a screen they've visited: gone from their map; walking back onto it shows it again, named.
    await host.locator('.rh .mapbox .cell[aria-label="Overworld · Field 1,0"]').click({ button: 'right' });
    await onMapLine('🙈 Hide from map').click();
    await audCell('sc_1_0').waitFor({ state: 'detached' });
    assert(true, '🙈 Hide from map takes a visited screen off viewers’ map');
    await host.keyboard.press('Numpad6');
    await audCell('sc_1_0').locator('.nm', { hasText: 'Field 1,0' }).waitFor();
    assert(true, 'walking back onto it shows it again, named');
    await host.keyboard.press('Numpad4');
    await host.waitForTimeout(400);
  }
  await host.getByRole('button', { name: '🗺️ Map on stream' }).click();

  // Walking in from the south edge, the avatars stand clear of the stats strip.
  await host.keyboard.press('Numpad2');
  await host.waitForTimeout(400);
  await host.keyboard.press('Numpad8');
  await host.waitForTimeout(800);
  const stripTop = Math.min(...(await host.locator('.rpg .strip .card').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))));
  const lowest = Math.max(...(await host.locator('.rpg .avatar[data-player-id]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().bottom))));
  assert(
    (await there()).includes('Village') && lowest <= stripTop,
    `arriving from the south they stand above the stats strip (${Math.round(lowest)} ≤ ${Math.round(stripTop)})`,
  );
  assert((await cues(aud)).includes('step'), 'a step plays the Step sound on stream');
  // The plain arrow keys move the party too (no video or sound on screen for them to seek).
  await host.keyboard.press('ArrowDown');
  await host.waitForTimeout(400);
  const southOf = await there();
  await host.keyboard.press('ArrowUp');
  await host.waitForTimeout(800);
  assert(!southOf.includes('Village') && (await there()).includes('Village'), `the arrow keys move the party (↓ to ${southOf}, ↑ back)`);
  // The RPG box, the pad first: the pad and the minimap (first in the markup, so first in Tab's order), then the rest
  // (the selection line among it), the players' chips, then the Objects here line with ✎ Improvise's button at its end,
  // then its tools (open until the host folds them, so ✎ Edit screen is in sight) (HOST-UX-SPEC 4.2).
  const rhParts = await host
    .locator('.rh > .lay')
    .evaluate((r) =>
      [...r.children].flatMap((c) =>
        c.classList.contains('nav') ? ['pad'] : c.classList.contains('rest') ? (c.querySelector('[data-rpg-sel]') ? ['rest+sel'] : ['rest']) : [],
      ),
    );
  const sideParts = await host
    .locator('.rh .side')
    .evaluate((r) =>
      [...r.children].flatMap((c) =>
        'hostPlayers' in c.dataset
          ? ['chips']
          : c.classList.contains('things')
            ? [...c.children].flatMap((t) => ('objectsLine' in t.dataset ? ['objects'] : 'improvise' in t.dataset ? ['improvise'] : []))
            : [],
      ),
    );
  const improvToggle = host.locator('.rh [data-objects-line]').getByRole('button', { name: /✎ Improvise/ });
  assert(
    rhParts.join() === 'pad,rest+sel' && sideParts.join() === 'chips,objects,improvise' && (await improvToggle.getAttribute('aria-expanded')) === 'true',
    `the RPG box: the pad first, the chips, Objects here with ✎ Improvise at its end, its tools open (${rhParts.join()} · ${sideParts.join()})`,
  );
  // Folded, one line (its ✎ Edit screen gone); a click opens it again, in the same place.
  const toggleAt = await improvToggle.boundingBox();
  await improvToggle.click();
  assert(
    !(await host.getByRole('button', { name: '✎ Edit screen' }).count()) &&
      (await improvToggle.innerText()).startsWith('▸ ✎ Improvise') &&
      (await improvToggle.boundingBox()).x === toggleAt.x,
    '▾ ✎ Improvise folds the improvising tools into one line, its button where it was',
  );
  await improvToggle.click();
  // ✎ Edit screen with the four standing here: a character added starts clear of them (avatars are drawn over objects).
  await host.getByRole('button', { name: '✎ Edit screen' }).click();
  const liveEd = host.getByRole('dialog', { name: / live$/ });
  await liveEd.getByRole('button', { name: '🧙 Character' }).click();
  await liveEd.getByRole('button', { name: 'Done' }).click();
  await liveEd.waitFor({ state: 'detached' });
  const wizard = aud.locator('.rpg .el', { hasText: '🧙' });
  await wizard.waitFor();
  const onSomeone = await aud
    .locator('.rpg .avatar[data-player-id]')
    .evaluateAll(
      (els, w) =>
        els.some((e) =>
          (({ left, right, top, bottom }) => left < w.x + w.width && w.x < right && top < w.y + w.height && w.y < bottom)(e.getBoundingClientRect()),
        ),
      await wizard.boundingBox(),
    );
  assert(!onSomeone, 'a character added in ✎ Edit screen starts clear of the players standing there');
  await host.keyboard.press('Control+z');
  await wizard.waitFor({ state: 'detached' });
  // The ? list says so, among the RPG keys.
  await host.keyboard.press('?');
  const keyList = host.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await keyList.waitFor();
  const rpgKeys = await keyList
    .locator('section')
    .filter({ has: host.getByRole('heading', { name: 'RPG', exact: true }) })
    .innerText();
  assert(rpgKeys.includes('← ↑ → ↓'), 'the ? list has the arrow keys among the RPG keys');
  assert(
    rpgKeys.includes('Drag on an empty spot') && rpgKeys.includes('Alt+drag') && rpgKeys.includes('▭ Select in a box instead'),
    'and the box: drag on an empty spot, Alt+drag, and the stage menu’s way for Linux desktops',
  );
  const firstGroup = await keyList.locator('.groups h3').first().innerText();
  assert(firstGroup === 'RPG', `in an RPG round the ? list starts with the RPG keys (${firstGroup})`);
  await host.keyboard.press('Escape');
  await keyList.waitFor({ state: 'detached' });
  // Under ⬛ Cover, viewers hear nothing new: a step there and back makes no sound on stream.
  await host.keyboard.press('b');
  await aud.locator('.cover').waitFor();
  const heard = (await cues(aud)).length;
  await host.keyboard.press('Numpad2');
  await host.waitForTimeout(400);
  await host.keyboard.press('Numpad8');
  await host.waitForTimeout(800);
  assert((await cues(aud)).length === heard, `under the cover the party’s steps make no sound on stream (${(await cues(aud)).slice(heard).join(', ')})`);
  await host.keyboard.press('b');
  await aud.locator('.cover').waitFor({ state: 'detached' });
  await host.keyboard.press('Numpad6');
  await host.waitForTimeout(300);
  await host.keyboard.press('Numpad6');
  assert((await said()) === 'Blocked: A wall of fire', 'a blocked way says so');
  await host.waitForTimeout(300);
  assert((await cues(aud)).includes('blocked'), '…with the Blocked sound');
  await host.keyboard.press('Numpad4');
  await host.waitForTimeout(400);
  // NumLock on: the pad's digits pick players, as the row's do, and the party stays where it is. (Playwright's pad keys
  // report NumLock off: this is the key event a keyboard sends with it on.)
  {
    const whereNow = await there();
    const padDigit = () =>
      host.evaluate(() =>
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Numpad2', bubbles: true, cancelable: true, modifierNumLock: true })),
      );
    await padDigit();
    await stageBoxIn(host).locator('.rpg .avatar.picked').first().waitFor({ timeout: 3000 });
    await host.waitForTimeout(400);
    assert(
      (await there()) === whereNow && (await stageBoxIn(host).locator('.rpg .avatar.picked').count()) === 1,
      `NumLock on: numpad 2 picks player 2, and the party doesn’t move (${await there()})`,
    );
    await padDigit();
    await stageBoxIn(host).locator('.rpg .avatar.picked').first().waitFor({ state: 'detached', timeout: 3000 });
  }

  // Four players with 10 hearts each: a count, so the gold stays on its card.
  const cards = await host.locator('.rpg .strip .card').evaluateAll((els) =>
    els.map((c) => ({
      text: c.innerText,
      right: c.getBoundingClientRect().right,
      last: c.querySelector('.stats > :last-child')?.getBoundingClientRect().right ?? 0,
    })),
  );
  assert(
    cards.every((c) => c.text.includes('♥ 10/10') && c.text.includes('🪙5') && c.last <= c.right),
    'many hearts show as “♥ 10/10”, and the gold stays on each card',
  );

  // Picking up with two players picked: the first one picks it up, and the button says so.
  await host.keyboard.press('1');
  await host.keyboard.press('2');
  await (await objIn(host, 'Gold pile')).click();
  const pick = host.getByRole('dialog', { name: 'Object: Gold pile' }).getByRole('button', { name: /picks up/ });
  assert(
    (await pick.innerText()) === '✋ Ann picks up 10 of 12 🪙 Gold',
    `the pick-up button names the one who picks it up, and what fits under her max (${await pick.innerText()})`,
  );
  await pick.click();
  await host.waitForTimeout(300);
  assert(
    (await host.locator('.rpg .strip .card').first().innerText()).includes('🪙15') && (await cues(aud)).includes('pickUp'),
    'Ann gets it, with the Pick up sound',
  );
  // Ann is at her most (🪙15) now: with nobody picked, the next pile goes to the first one here with room. Picking her
  // anyway says she can't carry more, and the card stays open to pick someone else.
  await host.keyboard.press('Escape');
  await (await objIn(host, 'Coin heap')).click();
  const heap = host.getByRole('dialog', { name: 'Object: Coin heap' });
  const heapPick = heap.getByRole('button', { name: /picks up/ });
  assert(
    (await heapPick.innerText()) === '✋ Bob picks up 10 🪙 Gold',
    `with nobody picked, a pile goes to the first one here with room (${await heapPick.innerText()})`,
  );
  await heap.locator('.who').getByRole('button', { name: 'Ann' }).click();
  await heapPick.click();
  await toastsIn(host, { hasText: 'Ann can’t carry any more Gold' }).waitFor();
  assert(await heap.isVisible(), 'picking up with a full purse says so and keeps the card open');
  await host.keyboard.press('Escape');
  await heap.waitFor({ state: 'detached' });

  // Its menu (a right-click in the list, or on the stage) starts with its card's buttons, in the card's words: then 🗂 Open
  // its card, ✎ Edit, Hide or Reveal, and 🗑 Remove last (with no key: Delete takes off only the object whose card is open).
  await (await objIn(host, 'Riddle cat')).click({ button: 'right' });
  const catMenu = await menuLines(host);
  assert(
    catMenu[0] === '# Riddle cat' &&
      catMenu[1] === 'Ask the question' &&
      catMenu.includes('🗂 Open its card') &&
      catMenu.includes('✎ Edit') &&
      catMenu.at(-1) === '🗑 Remove',
    `an object's menu starts with its card's buttons (${catMenu.join(' | ')})`,
  );
  await host.keyboard.press('Escape');
  await openMenu(host).waitFor({ state: 'detached' });
  // A question pop-up (the Riddle cat's): the host sees its answer before it's revealed, viewers don't.
  await (await objIn(host, 'Riddle cat')).click();
  // With its card open, its menu (here from the stage: the list gives way to the card) shows the Delete key on 🗑 Remove
  // (the key takes off the object whose card is open).
  await stageBoxIn(host).locator('.rpg .hit[data-object="el_cat"]').click({ button: 'right' });
  const catOpenMenu = await menuLines(host);
  await host.keyboard.press('Escape');
  await openMenu(host).waitFor({ state: 'detached' });
  assert(catOpenMenu.at(-1) === '🗑 Remove · Delete', `with its card open, 🗑 Remove shows Delete (${catOpenMenu.at(-1)})`);
  await host.getByRole('dialog', { name: 'Object: Riddle cat' }).getByRole('button', { name: 'Ask the question' }).click();
  await aud.waitForFunction(() => document.body.innerText.includes('What has keys but no locks?'));
  const hostInfo = host.locator('.stage-area > .info');
  await hostInfo.locator('.a', { hasText: 'A piano' }).waitFor();
  assert(
    /answer \(hidden from viewers\)/i.test(await hostInfo.innerText()) && !(await aud.locator('body').innerText()).includes('A piano'),
    'a question pop-up shows the host its answer before it’s revealed, and not viewers',
  );
  // Its blue button is 👁 Reveal answer (no copy in its box), and its box keeps ✕ Close to put it away unseen. The box is
  // beside the pad, right over the card of the object it came from.
  const popBox = hostPanelIn(host).locator('[data-tool-controls]');
  assert(
    (await host.locator('.rh .side > [data-tool-controls] + div [role="dialog"][aria-label="Object: Riddle cat"]').count()) === 1,
    'the pop-up’s box is beside the pad, over the Riddle cat’s card',
  );
  // Its second question slide first: N shows it (the blue button Next slide ▶), then 👁 Reveal answer.
  assert(await flowIs(host, 'Next slide ▶'), `a question pop-up with two slides: the blue button is Next slide ▶ (${await mainLabel(host)})`);
  await host.keyboard.press('n');
  await aud.waitForFunction(() => document.body.innerText.includes('Hint: it plays music'));
  await until(() => flowIs(host, '👁 Reveal answer'), { what: 'the blue button on 👁 Reveal answer after the last slide' });
  assert(
    (await flowIs(host, '👁 Reveal answer')) &&
      (await popBox.getByRole('button', { name: '✕ Close', exact: true }).count()) === 1 &&
      (await popBox.getByRole('button', { name: '👁 Reveal answer' }).count()) === 0,
    'a question pop-up: the blue button is 👁 Reveal answer, and its box has ✕ Close but no copy of the reveal',
  );
  // Its box says what asked it (it said 🖼️ Question), and what it's worth.
  const popHead = await popBox.locator('b').first().innerText();
  assert(popHead === '❓ Riddle cat: question', `the pop-up's box head says what asked it (${popHead})`);
  await host.keyboard.press('r');
  await aud.waitForFunction(() => document.body.innerText.includes('A piano'));
  assert(/answer \(on screen\)/i.test(await hostInfo.innerText()), 'revealed, the host’s column says the answer is on screen');
  await host.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.trim().startsWith('Next ▶'));
  assert(
    (await popBox.getByRole('button', { name: '✕ Close', exact: true }).count()) === 0,
    'its answer up: the blue button is Next ▶, and the box has no ✕ Close any more',
  );
  // Bob got it wrong: his pop says so with ✘ on red, not on his own green (where −$100 would read as a win). (Undone
  // after: the rest goes on from the scores as they were.)
  await host.keyboard.press('2');
  await hostPanelIn(host).locator('[data-award-row] input').fill('100');
  // (One player at its worth: judged as on a clue, ✘ Wrong.)
  // (Its whole label is its aria-label; its job, data-job.)
  const takeBtn = takeButtonIn(hostPanelIn(host));
  await until(async () => (await takeBtn.getAttribute('data-job')) === 'verdict', { what: 'the red button judging at its worth' });
  const takeWords = (await takeBtn.getAttribute('aria-label')) ?? '';
  assert(
    takeWords.startsWith('✘ Wrong') && takeWords.includes('Bob') && takeWords.includes('100'),
    `at its worth the red button judges: ✘ Wrong Bob −$100 (${takeWords})`,
  );
  await takeButtonIn(hostPanelIn(host)).click();
  const qPop = aud.locator('.pop', { hasText: 'Bob' }).last();
  await qPop.waitFor();
  const qPopIs = await qPop.evaluate((p) => ({ text: p.innerText, bg: getComputedStyle(p).backgroundColor }));
  assert(
    /^✘ Bob −/.test(qPopIs.text) && qPopIs.bg === 'rgb(197, 48, 48)',
    `a wrong answer to a question pop-up pops with ✘ on red, as a clue's does (${JSON.stringify(qPopIs)})`,
  );
  await host.keyboard.press('Control+z');
  await host.keyboard.press('Escape');
  await host.keyboard.press('Escape');
  await host.getByRole('dialog', { name: 'Object: Riddle cat' }).waitFor({ state: 'detached' });

  // Two Helmets make one chip, "⛑ Helmet" with 2 and "(1 worn)" once one is worn: one helmet on Ann's avatar, and the
  // panel keeps up. (Her tokens and stats are in 👥 Players: 👥 Their sheet on her chip's menu opens it at hers; Esc closes
  // it.)
  const cardsWin = host.getByRole('dialog', { name: 'Players' });
  await openSheet(host, 'Ann');
  const annCard = cardsWin.getByRole('group', { name: "Ann's card" });
  await annCard.waitFor();
  // Convert offers every token the players hold, its list showing the one its buttons convert (not a blank).
  const conv = cardsWin.getByRole('group', { name: 'Convert score' });
  const convList = conv.getByLabel('Token to convert');
  const convOffers = (await convList.locator('option').allTextContents()).join('|');
  const convertsTo = await convList.evaluate((s) => s.options[s.selectedIndex]?.text ?? '');
  assert(
    convOffers === 'HP|Gold|Gems|Helmet' && convertsTo === 'HP' && (await conv.getByRole('button', { name: 'Score → HP' }).count()) === 1,
    `Convert offers every token the players hold, its list showing the one its buttons use (${convOffers}; ${convertsTo})`,
  );
  await convList.selectOption('f_gold');
  assert((await conv.getByRole('button', { name: 'Score → Gold' }).count()) === 1, '…and its buttons follow the token picked');
  for (let i = 0; i < 2; i++) await annCard.getByLabel('Give Ann a token').selectOption('i_helmet');
  const helmet = annCard.locator('[data-token="i_helmet"]');
  const wear = async () => {
    // (Her Helmets are one line on her card, opening its token menu: HOST-UX-SPEC 4.4.)
    await helmet.locator('.ln:not(.spend)').click();
    await host.getByRole('menu').getByRole('menuitem', { name: 'Wear', exact: true }).click();
  };
  await wear();
  await helmet.getByText('(1 worn)').waitFor();
  await aud.locator('.avatar[data-player-id="p1"] .gear').first().waitFor();
  assert(
    (await helmet.count()) === 1 &&
      (await helmet.innerText()).includes('⛑ Helmet ×2 (1 worn)') &&
      (await aud.locator('.avatar[data-player-id="p1"] .gear').count()) === 1,
    `two Helmets are one line, “⛑ Helmet ×2 (1 worn)”, and one helmet on the avatar (${(await helmet.innerText()).replace(/\s+/g, ' ')})`,
  );
  // On her sheet on screen: "⛑ Helmet ×2 (1 worn)".
  await annCard.getByRole('button', { name: '📺 Show sheet' }).click();
  const audSheet = aud.locator('.sheet [data-sheet-tokens]');
  await audSheet.waitFor();
  assert(
    (await audSheet.innerText()).includes('⛑ Helmet ×2 (1 worn)'),
    `her sheet says “⛑ Helmet ×2 (1 worn)” (${(await audSheet.innerText()).replace(/\s+/g, ' ')})`,
  );
  await wear();
  await helmet.getByText('(2 worn)').waitFor();
  await audSheet.getByText('⛑ Helmet ×2 (2 worn)').waitFor();
  assert(
    (await aud.locator('.avatar[data-player-id="p1"] .gear').count()) === 1 && !errors.length,
    'both worn, "(2 worn)": still one helmet on the avatar, with no page error',
  );
  for (let i = 0; i < 3 && (await cardsWin.count()); i++) await host.keyboard.press('Escape');
  await cardsWin.waitFor({ state: 'detached' });
  if (await aud.locator('.sheet').count()) await host.keyboard.press('Escape');
  await aud.locator('.sheet').waitFor({ state: 'detached' });

  // Ann (🪙15) drops all her Gold (her chip's ⬇ Drop here, asking how many): a pile by her that anyone can pick up. Bob
  // (🪙5, at most 15) picks up only what fits, and the rest stays there; one Ctrl+Z takes back each step.
  const goldOf = async (i) => /🪙(\d+)/.exec(await host.locator('.rpg .strip .card').nth(i).innerText())?.[1];
  await openSheet(host, 'Ann');
  await annCard.locator('[data-token-line]', { hasText: '🪙 Gold' }).locator('.ln:not(.spend)').click();
  await host
    .getByRole('menu')
    .getByRole('menuitem', { name: /^⬇ Drop here/ })
    .click();
  await annCard.locator('.ia').getByRole('spinbutton', { name: 'How many' }).fill('12');
  await host.waitForTimeout(450);
  await annCard.locator('.ia').getByRole('button', { name: '⬇ Drop' }).click();
  await toastsIn(host, { hasText: 'Ann drops 12 🪙 Gold' }).waitFor();
  for (let i = 0; i < 3 && (await cardsWin.count()); i++) await host.keyboard.press('Escape');
  await cardsWin.waitFor({ state: 'detached' });
  // (On the line, or folded behind its “＋N more ▾”: there all the same.)
  const dropped = host.locator('.rh .objs > [data-fold-item] button.obj', { hasText: '12 🪙 Gold' });
  await dropped.waitFor({ state: 'attached' });
  await aud.locator('.rpg', { hasText: '12 🪙 Gold' }).waitFor();
  assert((await goldOf(0)) === '3', `⬇ Drop here takes the Gold off Ann (🪙${await goldOf(0)}) and puts a pile by her that viewers see`);
  await (await objIn(host, '12 🪙 Gold')).click();
  const pile = host.getByRole('dialog', { name: 'Object: 12 🪙 Gold' });
  await pile.locator('.who').getByRole('button', { name: 'Bob' }).click();
  const pilePick = pile.getByRole('button', { name: /picks up/ });
  assert(
    (await pilePick.innerText()) === '✋ Bob picks up 10 of 12 🪙 Gold',
    `the dropped pile's pick-up names what fits under Bob's max (${await pilePick.innerText()})`,
  );
  await pilePick.click();
  const partly = await toastsIn(host, { hasText: 'Bob picks up' }).innerText();
  assert(
    partly.endsWith(': 2 left') && (await goldOf(1)) === '15' && (await dropped.count()) === 1,
    `Bob picks up 10, and 2 stay in the pile (${partly}; Bob 🪙${await goldOf(1)})`,
  );
  await host.keyboard.press('Control+z');
  assert((await until(async () => (await goldOf(1)) === '5')) && (await dropped.count()) === 1, `Ctrl+Z gives the pile back whole (Bob 🪙${await goldOf(1)})`);
  await host.keyboard.press('Control+z');
  await dropped.waitFor({ state: 'detached' });
  assert((await goldOf(0)) === '15', 'and Ctrl+Z again takes the pile away, Ann’s Gold back in her purse');

  // The Pot's pile: whoever picks it up, it goes into the game's Pot.
  await (await objIn(host, 'Pot pile')).click();
  const potPick = host.getByRole('dialog', { name: 'Object: Pot pile' }).getByRole('button', { name: /picks up/ });
  assert((await potPick.innerText()).endsWith(' picks up 50 🏦 Pot'), `a pile of the game's token can be picked up (${await potPick.innerText()})`);
  await potPick.click();
  await host.locator('.rh .objs button', { hasText: 'Pot pile' }).waitFor({ state: 'detached' });
  await openSheet(host, 'Ann');
  const potNow = await cardsWin.locator('[data-game-counter="f_pot"] input').inputValue();
  assert(potNow === '50', `…and it goes into the Pot (🏦 ${potNow})`);
  // A game token on the plates gets a card of its own on the stats strip, after the players' (none while it's off
  // them): 👁 Show on the plates from 👥 Players' 🏦 The game puts the Pot there, its right-click has its verbs, and
  // Hide from the plates takes it off again.
  const potCard = (p) => p.locator('.rpg .strip [data-counter-card="f_pot"]');
  assert((await potCard(host).count()) === 0 && (await potCard(aud).count()) === 0, 'the Pot isn’t on the plates: no card for it on the strip');
  await cardsWin.locator('[data-game-counter="f_pot"]').click({ button: 'right' });
  await openMenu(host).getByRole('menuitem', { name: '👁 Show on the plates' }).click();
  for (let i = 0; i < 3 && (await cardsWin.count()); i++) await host.keyboard.press('Escape');
  await cardsWin.waitFor({ state: 'detached' });
  await potCard(aud).waitFor();
  const potCardText = (await potCard(aud).innerText()).replace(/\s+/g, ' ').trim();
  const stripOrder = await aud
    .locator('.rpg .strip[role="list"] > *')
    .evaluateAll((els) => els.map((e) => (e.matches('[data-counter-card]') ? 'pot' : 'player')).join());
  assert(
    potCardText === 'Pot 🏦50' && stripOrder === 'player,player,player,player,pot' && (await aud.locator('.rpg .strip .card').count()) === 4,
    `shown on the plates, the Pot has a card on the strip after the players’ (not one of theirs), named and counted (${potCardText}; ${stripOrder})`,
  );
  await potCard(host).click({ button: 'right' });
  const potCardMenu = await menuLines(host);
  assert(
    potCardMenu.includes('− 1') && potCardMenu.includes('＋ 1') && potCardMenu.includes('✎ Set…') && potCardMenu.includes('Hide from the plates'),
    `its card's right-click: − 1, ＋ 1, ✎ Set…, Hide from the plates (${potCardMenu})`,
  );
  await openMenu(host).getByRole('menuitem', { name: '＋ 1' }).click();
  await until(async () => (await potCard(aud).innerText()).includes('51'));
  assert(true, '＋ 1 from its card: 🏦51');
  await host.keyboard.press('Control+z');
  await until(async () => (await potCard(aud).innerText()).includes('50'));
  await potCard(host).click({ button: 'right' });
  await openMenu(host).getByRole('menuitem', { name: 'Hide from the plates' }).click();
  await potCard(aud).waitFor({ state: 'detached' });
  assert((await potCard(host).count()) === 0, 'Hide from the plates takes its card off the strip');
  // A player's token on their card on the strip, right-clicked: its token menu (not the player's), as in 👥 Players.
  await host.locator('.rpg .strip .card').first().locator('[data-token="f_gold"]').click({ button: 'right' });
  const goldMenu = await menuLines(host);
  assert(
    /Gold · Ann$/.test(goldMenu[0]) && goldMenu.slice(1, 4).join('|') === '− 1|＋ 1|✎ Set…' && goldMenu.includes('⬇ Drop here') && !goldMenu.includes('Select'),
    `a player's 🪙 on the strip opens its token menu, headed by it and whose it is, not the player's (${goldMenu})`,
  );
  await host.keyboard.press('Escape');
  await openMenu(host).waitFor({ state: 'detached' });
  await openSheet(host, 'Ann');
  await cardsWin.waitFor();
  // A player's 🔒 token shown on the plates mid-show (👁) is on every player's card on the strip too; Ctrl+Z takes it
  // off again.
  const gemsOnCards = async () => (await aud.locator('.rpg .strip .card').allInnerTexts()).filter((t) => t.includes('💎')).length;
  assert((await gemsOnCards()) === 0, 'the host-only Gems aren’t on the cards');
  await annCard.locator('[data-token="f_gems"]').click({ button: 'right' });
  await openMenu(host).getByRole('menuitem', { name: '👁 Show on the plates' }).click();
  // (👥 Players closed first: Ctrl+Z then goes to the game.)
  for (let i = 0; i < 3 && (await cardsWin.count()); i++) await host.keyboard.press('Escape');
  await cardsWin.waitFor({ state: 'detached' });
  assert(
    await until(async () => (await gemsOnCards()) === 4),
    `👁 Show on the plates puts the Gems on every player’s card on the strip (${await gemsOnCards()})`,
  );
  await host.keyboard.press('Control+z');
  assert(await until(async () => (await gemsOnCards()) === 0), `Ctrl+Z takes them off the cards again (${await gemsOnCards()})`);
  for (let i = 0; i < 3 && (await cardsWin.count()); i++) await host.keyboard.press('Escape');
  await cardsWin.waitFor({ state: 'detached' });

  // Cy & Dee split off and walk south (viewers follow them); the Trap at the Village hurts the party standing there.
  await host.keyboard.press('Escape');
  await host.keyboard.press('3');
  await host.keyboard.press('4');
  await host.getByRole('button', { name: '✂ Split off selected' }).click();
  assert((await said()) === 'Cy & Dee are Party 2 now: the pad moves them', `splitting off says who the pad moves now (${await said()})`);
  // Split view while they still stand together says why it shows one screen.
  await host.getByRole('button', { name: '▦ Split view' }).click();
  assert((await said()).startsWith('Everyone is on this screen'), `split view with everyone in one place says so (${await said()})`);
  await host.keyboard.press('Numpad2');
  await host.waitForTimeout(800);
  await host.locator('.rpg .hit[data-object="el_trap"]').click();
  // At 1280×720 (the audience window) the card opens over the host notes under the stage copy: the pad and the minimap
  // stay in sight in the box, which nothing moves.
  const padSeen = () =>
    host.locator('.rh .pad').evaluate((p) => {
      let b = p.parentElement;
      while (b && !(b.scrollHeight > b.clientHeight && /auto|scroll/.test(getComputedStyle(b).overflowY))) b = b.parentElement;
      const v = b ? b.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      const r = p.getBoundingClientRect();
      const m = document.querySelector('.rh .mapbox').getBoundingClientRect();
      // (The selection line too, above them.)
      const sel = document.querySelector('.rh [data-rpg-sel]').getBoundingClientRect();
      return r.top >= v.top - 1 && r.bottom <= v.bottom + 1 && m.top >= v.top - 1 && sel.top >= v.top - 1 && sel.bottom <= r.top + 1;
    });
  assert(await padSeen(), 'an object’s card opens with the pad and the minimap in sight, the selection line above them');
  const overInfo = await host.locator('[data-over-tools]').evaluate((c) => {
    const r = c.getBoundingClientRect();
    const i = document.querySelector('[data-host-info]').getBoundingClientRect();
    return r.left >= i.left && r.top >= i.top && r.right <= i.right && r.bottom <= i.bottom;
  });
  assert(overInfo, 'the card lies over the host notes under the stage copy');
  await host.getByRole('dialog', { name: 'Object: Trap' }).getByRole('button', { name: 'HP −3' }).click();
  assert((await said()) === 'Trap: HP −3: Ann & Bob', `the Trap’s party button hurts the party at the Trap, not the one viewers follow (${await said()})`);
  await host.waitForTimeout(300);
  assert((await cues(aud)).includes('hurt'), '…with the Damage sound');
  await host.keyboard.press('Escape');
  // In split view, everyone selected: dragging one avatar moves the ones on the other pane too, by as much.
  {
    const av = host.locator('.rpg .avatar[data-player-id]');
    const boxes = () => Promise.all(['p1', 'p2', 'p3', 'p4'].map((id) => host.locator(`.rpg .avatar[data-player-id="${id}"]`).boundingBox()));
    for (const k of ['1', '2', '3', '4']) await host.keyboard.press(k);
    const start = await boxes();
    assert(new Set(await av.evaluateAll((els) => els.map((e) => e.closest('.pane')?.dataset.screen))).size === 2, 'split view shows both parties’ screens');
    await dragBy(host, host.locator('.rpg .avatar[data-player-id="p1"]'), {
      x: start[0].x + start[0].width / 2 - 50,
      y: start[0].y + start[0].height / 2 - 30,
    });
    await host.waitForTimeout(350);
    const end = await boxes();
    const d = start.map((r, i) => [Math.round(end[i].x - r.x), Math.round(end[i].y - r.y)]);
    const same = d.every(([x, y]) => Math.abs(x - d[0][0]) <= 2 && Math.abs(y - d[0][1]) <= 2);
    assert(same && Math.abs(d[0][0]) > 10, `in split view the selected players on both screens move together (${JSON.stringify(d)})`);
    await host.keyboard.press('Control+z');
    assert((await said()).includes('Undid Move Ann, Bob, Cy & Dee'), `…as one step (${await said()})`);
    await host.keyboard.press('Escape');
  }

  // Everyone back together at the Village (with Ann & Bob's party), through the door to a map viewers aren't shown:
  // their map says so.
  await host.locator('.rh .party', { hasText: 'Party 1' }).click();
  await host.keyboard.press('g');
  await host.waitForTimeout(300);
  await (await objIn(host, 'Dungeon door')).click();
  await host.getByRole('button', { name: '🚪 Go through (party)' }).click();
  await host.waitForTimeout(500);
  assert((await there()).includes('Dungeon 1') && (await cues(aud)).includes('doorway'), 'through the door, with the Doorway sound');
  await host.waitForFunction(() => (document.getElementById('live-region')?.dataset.said ?? '').includes('Party went through Dungeon door to Dungeon 1'));
  assert(true, 'and screen readers hear where it led');
  await host.getByRole('button', { name: '🗺️ Map on stream' }).click();
  await aud.locator('.map-ov').waitFor();
  assert(
    (await aud.locator('.map-ov').innerText()).includes('This map is hidden from viewers') && !(await aud.locator('.map-ov .cell').count()),
    'on a hidden map, the viewers’ map says it’s hidden',
  );
  if (process.env.SHOTS) await aud.screenshot({ path: `${process.env.SHOTS}/rpg-big-hidden.png` });
  await ctx.close();
}

/**
 * A box drawn on the stage (a world from a file: Ann and Bob on a 🔒 locked rug on the Lava, the Sword, a door and the
 * arrival point beside them, a pile of gold, a secret Chest, and a screen-sized picture on the Meadow next door): two
 * windows, then one, then a touch screen.
 */
async function boxSelect() {
  section('A box on the RPG stage');
  const shape = (id, name, x, y, w, h, role, more = {}) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
    w,
    h,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    fill: '#887755',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    ...(role ? { role } : {}),
    ...more,
  });
  const start = {
    id: 's_start',
    name: 'Start',
    col: 0,
    row: 0,
    slide: {
      background: { color: '#2f6b3a' },
      elements: [
        shape('el_lava', 'Lava', 60, 520, 1100, 500, { class: 'hazard' }),
        shape('el_rug', 'Rug', 560, 620, 400, 200, null, { locked: true }),
        shape('el_sword', 'Sword', 900, 300, 140, 140, { class: 'item', item: 'i_sword', qty: 1 }),
        shape('el_door', 'Door', 1200, 600, 160, 260, { class: 'doorway', to: { map: 'm1', screen: 's_meadow' } }),
        shape('el_spawn', 'Arrival point', 700, 560, 120, 120, { class: 'spawn' }),
        shape('el_gold', 'Gold pile', 1500, 250, 140, 140, { class: 'item', item: 'f_gold', qty: 5 }),
        shape('el_chest', 'Chest', 1600, 700, 140, 100, { class: 'item', item: 'i_sword', qty: 1 }, { secret: true }),
        // (Out of every box drawn: its button reveals the secret Chest.)
        shape('el_lever', 'Lever', 1780, 0, 100, 80, { class: 'interactable', actions: [{ id: 'a_peek', do: 'reveal', object: 'el_chest' }] }),
      ],
    },
  };
  const meadow = {
    id: 's_meadow',
    name: 'Meadow',
    col: 1,
    row: 0,
    slide: { background: { color: '#3a6b2f' }, elements: [shape('el_bg', 'Meadow picture', 0, 0, 1920, 1080, null)] },
  };
  const game = {
    id: 'g_box_select',
    version: 2,
    title: 'Box select',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    statFields: [
      { id: 'f_gold', name: 'Gold', type: 'number', start: 0, min: 0, symbol: '🪙', audience: 'hud', display: 'counter' },
      { id: 'i_sword', name: 'Sword', type: 'number', start: 0, min: 0, audience: 'sheet', onPlates: true, spendCost: 1 },
    ],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Overworld',
            cols: 2,
            rows: 1,
            screens: [start, meadow],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: true,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-box-select.json');
  writeFileSync(gameFile, JSON.stringify(game));

  /** A game screen on the round, from the file (`aud`: with the audience window open). */
  async function playIt(ctx, two) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[box select] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    let aud = null;
    if (two) {
      [aud] = await Promise.all([p.waitForEvent('popup'), p.locator('.mode', { hasText: 'Separate audience window' }).click()]);
      await aud.waitForLoadState('domcontentloaded');
    }
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await stageBoxIn(p).locator('.rpg .avatar[data-player-id="p2"]').waitFor();
    return { p, aud };
  }
  /** A point of the screen on the stage (1920×1080) in the window. */
  const at = async (p, x, y) => {
    const r = await stageBoxIn(p).locator('.rpg .pane').first().boundingBox();
    return { x: r.x + (x * r.width) / 1920, y: r.y + (y * r.height) / 1080 };
  };
  /** Press at one point of the screen, move to another, and (unless `hold`) let go. */
  async function box(p, a, b, { hold = false } = {}) {
    const [from, to] = [await at(p, ...a), await at(p, ...b)];
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move(to.x, to.y, { steps: 8 });
    if (!hold) await p.mouse.up();
  }
  const line = (p) => p.locator('.rh [data-rpg-sel]');
  /** The selection line says a count; who and what are its tooltip ("Ann, Bob · Sword · drag one…"): `words` is that. */
  const selTip = async (p) =>
    (await line(p)
      .locator('.words')
      .first()
      .getAttribute('title')
      .catch(() => null)) ?? '';
  const says = (p, words) => until(async () => (await selTip(p)).startsWith(`${words} · `), { what: `the selection line says ${words}` });
  const again = (p) => line(p).getByRole('button', { name: '↩ Select them again' });
  const av = (p, id) => stageBoxIn(p).locator(`.rpg .avatar[data-player-id="${id}"]`);
  const hitBox = (p, id) => stageBoxIn(p).locator(`.rpg .hit[data-object="${id}"]`).boundingBox();
  const undoSays = (p) => hostPanelIn(p).locator('.fixed').getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  /** Ann (p1) and Bob (p2) stand on the rug, side by side, done gliding there. */
  const RUG = [
    ['p1', 680],
    ['p2', 840],
  ];
  async function settled(p) {
    for (const [id, x] of RUG) {
      const to = await at(p, x, 720);
      // (There, and done gliding: a position measured mid-glide would differ from the same one a moment later.)
      await p.waitForFunction(
        ([sel, tx, ty]) => {
          const el = document.querySelector(sel);
          const r = el?.getBoundingClientRect();
          return !!r && Math.abs(r.x + r.width / 2 - tx) < 3 && Math.abs(r.y + r.height / 2 - ty) < 3 && !el.getAnimations().length;
        },
        [`.stage-box .rpg .avatar[data-player-id="${id}"]`, to.x, to.y],
      );
    }
  }
  /** Ann and Bob dragged onto the rug (where they arrive depends on the room there), nothing selected after. */
  async function standOnRug(p) {
    for (const [id, x] of RUG) await dragBy(p, av(p, id), await at(p, x, 720));
    await settled(p);
    await p.keyboard.press('Escape');
    await again(p).waitFor();
  }

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    // ---- Two windows ----
    const { p: host, aud } = await playIt(ctx, true);
    await standOnRug(host);
    assert(
      (await stageBoxIn(host).locator('.rpg .hit[data-object="el_spawn"]').count()) === 1,
      'two windows: the host’s copy draws the arrival point (viewers never see it)',
    );
    await box(host, [560, 280], [1420, 900], { hold: true });
    // Live: the rings light up as it's drawn, on the host's copy only.
    await stageBoxIn(host).locator('.rpg .hit.picked[data-object="el_sword"]').waitFor();
    const mid = {
      band: await stageBoxIn(host).locator('.rpg .band.mirror').count(),
      rings: await stageBoxIn(host).locator('.rpg .avatar.picked').count(),
      viewers: await aud.locator('.band, .picked, .outlined').count(),
    };
    await host.mouse.up();
    await says(host, 'Ann, Bob · Sword');
    const ringed = await stageBoxIn(host)
      .locator('.rpg .hit.picked')
      .evaluateAll((l) => l.map((e) => e.dataset.object));
    assert(
      mid.band === 1 && mid.rings === 2 && !mid.viewers && ringed.join() === 'el_sword',
      `two windows: a box picks Ann, Bob and the Sword, not the Lava under them, the door beside them or the arrival point; a yellow box and live rings on the host’s copy, nothing for viewers (${JSON.stringify(mid)}, ${ringed})`,
    );
    // Shift+drag from an empty spot adds (the Gold pile); Shift+click adds what a box never catches (the door).
    await host.keyboard.down('Shift');
    await box(host, [1450, 200], [1700, 450]);
    await stageBoxIn(host).locator('.rpg .hit[data-object="el_door"]').click();
    await host.keyboard.up('Shift');
    await says(host, 'Ann, Bob · Sword, Gold pile, Door');
    assert(true, 'Shift+drag from an empty spot adds to what’s selected, and Shift+click adds the door a box leaves out');
    // A click on an empty spot clears it all; ↩ Select them again brings it back.
    const empty = await at(host, 1750, 120);
    await host.mouse.click(empty.x, empty.y);
    await again(host).waitFor();
    assert(!(await line(host).innerText()).includes('Selected:'), 'a click on an empty spot clears the selection');
    await again(host).click();
    await says(host, 'Ann, Bob · Sword, Gold pile, Door');
    assert(true, '↩ Select them again brings it all back');
    // Esc while drawing: the box replaced the selection as it went; the selection is as it was.
    await box(host, [1450, 150], [1800, 450], { hold: true });
    // (Only the Gold pile.)
    await says(host, 'Gold pile');
    await host.keyboard.press('Escape');
    await host.mouse.up();
    await says(host, 'Ann, Bob · Sword, Gold pile, Door');
    assert((await stageBoxIn(host).locator('.rpg .band').count()) === 0, 'Esc while drawing a box puts back what was selected (the box had replaced it live)');

    // ---- One window ----
    await aud.close();
    await host.locator('.play:not(.dual)').waitFor();
    await host.keyboard.press('Escape');
    await again(host).waitFor();
    await box(host, [560, 280], [1420, 900], { hold: true });
    await stageBoxIn(host).locator('.rpg .hit.outlined[data-object="el_sword"]').waitFor();
    const held = {
      band: await stageBoxIn(host).locator('.rpg .band:not(.mirror)').count(),
      outlined: await stageBoxIn(host).locator('.rpg .outlined').count(),
      rings: await stageBoxIn(host).locator('.rpg .picked').count(),
    };
    // (From the moment it's let go: how long the outlines stay.)
    await host.evaluate(() => {
      const t0 = performance.now();
      window.__outlinesGone = new Promise((done) => {
        const tick = () => (document.querySelector('.stage-box .rpg .outlined') ? requestAnimationFrame(tick) : done(performance.now() - t0));
        requestAnimationFrame(tick);
      });
    });
    await host.mouse.up();
    await says(host, 'Ann, Bob · Sword');
    const stayed = await host.evaluate(() => window.__outlinesGone);
    assert(
      held.band === 1 && held.outlined === 3 && !held.rings && stayed >= 1200,
      `one window: the same box picks Ann, Bob and the Sword; a thin dashed box and outlines while held, kept ${Math.round(stayed)} ms after (about 1.5 s), then nothing (${JSON.stringify(held)})`,
    );
    // A press on the 🔒 locked rug under them draws a box (the rug doesn't move, no card opens).
    const rug = await hitBox(host, 'el_rug');
    await box(host, [570, 800], [900, 640]);
    await says(host, 'Ann, Bob');
    assert(
      JSON.stringify(await hitBox(host, 'el_rug')) === JSON.stringify(rug) && !(await host.getByRole('dialog', { name: 'Object: Rug' }).count()),
      'a press on the 🔒 locked rug under the players draws a box: Ann and Bob, the rug left where it is',
    );
    // A box over the secret Chest catches nothing (it isn't on the stage), and Objects here numbers it.
    await box(host, [1550, 650], [1800, 850]);
    await again(host).waitFor();
    // (Its text, the folded objects too: the box may have folded some behind “＋N more ▾”.)
    const objs = (await host.locator('.rh .objs').textContent()) ?? '';
    assert(
      !(await line(host).innerText()).includes('Selected:') && !objs.includes('Chest') && objs.includes('🙈 Hidden object 1'),
      `one window: a box over the secret Chest catches nothing, and Objects here doesn’t name it (${objs.replace(/\s+/g, ' ')})`,
    );
    // Its menu there offers no ✎ Edit (the live editor would list the Chest by name, on stream), as its card keeps it behind 🫣 Peek.
    await (await objIn(host, '🙈 Hidden object 1', true)).click({ button: 'right' });
    const hiddenMenu = (await host.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
    await host.keyboard.press('Escape');
    assert(
      hiddenMenu.includes('🗂 Open its card') && !hiddenMenu.includes('✎ Edit'),
      `one window: the secret object's menu has no ✎ Edit (${hiddenMenu.join(' | ')})`,
    );
    // A visible Lever whose button reveals it: its menu calls it what Objects here does, never the Chest.
    await host
      .locator('.rh .objs')
      .getByRole('button', { name: /^Lever/ })
      .click({ button: 'right' });
    const leverMenu = await host.getByRole('menu').innerText();
    await host.keyboard.press('Escape');
    assert(
      leverMenu.includes('Show 🙈 Hidden object 1 (Start)') && !leverMenu.includes('Chest'),
      `one window: the Lever's Reveal names no secret object (${leverMenu.replace(/\s+/g, ' ')})`,
    );
    // Pressing one of a selected group outlines it all before it moves; one Ctrl+Z puts the whole move back.
    await again(host).click();
    await says(host, 'Ann, Bob');
    await stageBoxIn(host)
      .locator('.rpg .hit[data-object="el_sword"]')
      .click({ modifiers: ['Shift'] });
    await says(host, 'Ann, Bob · Sword');
    const sword = await hitBox(host, 'el_sword');
    const ann = await av(host, 'p1').boundingBox();
    await host.mouse.move(ann.x + ann.width / 2, ann.y + ann.height / 2);
    await host.mouse.down();
    await stageBoxIn(host).locator('.rpg .outlined').nth(2).waitFor();
    const pressed = await stageBoxIn(host).locator('.rpg .outlined').count();
    await host.mouse.move(ann.x + ann.width / 2 + 60, ann.y + ann.height / 2 - 40, { steps: 6 });
    await host.mouse.up();
    await host.waitForFunction(() => document.querySelector('.panel .fixed button[title^="Undo: Move Ann, Bob & Sword"]'));
    assert(
      pressed === 3 && JSON.stringify(await hitBox(host, 'el_sword')) !== JSON.stringify(sword),
      `one window: pressing Ann outlines the whole group (${pressed}), and they move together`,
    );
    await host.keyboard.press('Control+z');
    await host.waitForFunction(
      ([sx, sy]) => {
        const r = document.querySelector('.stage-box .rpg .hit[data-object="el_sword"]')?.getBoundingClientRect();
        return !!r && Math.abs(r.x - sx) < 2 && Math.abs(r.y - sy) < 2;
      },
      [sword.x, sword.y],
    );
    await settled(host);
    assert(true, 'one Ctrl+Z puts the group move back');
    // Alt+drag from a player draws a box (Bob stays put), and Alt's keyup stays in the page (Firefox's menu bar).
    await host.keyboard.press('Escape');
    await host.evaluate(() => addEventListener('keyup', (e) => e.key === 'Alt' && (window.__altKept = e.defaultPrevented)));
    const bob = await av(host, 'p2').boundingBox();
    await host.keyboard.down('Alt');
    await box(host, [875, 680], [600, 780]);
    await host.keyboard.up('Alt');
    await says(host, 'Ann, Bob');
    assert(
      JSON.stringify(await av(host, 'p2').boundingBox()) === JSON.stringify(bob) && (await host.evaluate(() => window.__altKept)) === true,
      'Alt+drag from a player draws a box (Bob isn’t dragged), and Alt’s keyup stays in the page',
    );
    // The stage menu's ▭ Select in a box: the next drag draws one even from a player, with no key held.
    await host.keyboard.press('Escape');
    const menuAt = await at(host, 1750, 120);
    await host.mouse.click(menuAt.x, menuAt.y, { button: 'right' });
    const items = await menuLines(host);
    assert(
      items.includes('▭ Select in a box · Alt+drag') && items.includes('Select everything here'),
      `the stage’s menu has ▭ Select in a box and Select everything here (${items.join(' | ')})`,
    );
    await openMenu(host).getByRole('menuitem', { name: '▭ Select in a box' }).click();
    const annNow = await av(host, 'p1').boundingBox();
    await box(host, [650, 680], [900, 780]);
    await says(host, 'Ann, Bob');
    assert(
      JSON.stringify(await av(host, 'p1').boundingBox()) === JSON.stringify(annNow),
      '▭ Select in a box: the next drag from Ann draws a box instead of moving her',
    );
    // A big object dragged alone says, once a game, how to lock it or box over it.
    await host.keyboard.press('Escape');
    await box(host, [200, 900], [260, 900]);
    await toastsIn(host, { hasText: 'Moved Lava · 🔒 Lock it in the editor, or Alt+drag to draw a box over it' }).waitFor();
    await host.keyboard.press('Control+z');
    await toastsIn(host, { hasText: 'Undid Move Lava' }).waitFor();
    await box(host, [200, 900], [260, 900]);
    await host.waitForFunction(() => document.querySelector('.panel .fixed button[title^="Undo: Move Lava"]'));
    assert(!(await toastsIn(host, { hasText: 'Lock it' }).count()), 'the big-object hint shows the first time only');
    await host.keyboard.press('Control+z');
    // On the Meadow, a drag on its screen-sized picture draws a box, moves nothing and leaves no step.
    await host.getByRole('button', { name: 'Go East', exact: true }).click();
    await host.locator('.rh .where', { hasText: 'Meadow' }).waitFor();
    const step = await undoSays(host);
    const pic = await hitBox(host, 'el_bg');
    await box(host, [1200, 300], [1600, 600], { hold: true });
    const drawn = await stageBoxIn(host).locator('.rpg .band').count();
    await host.mouse.up();
    assert(
      drawn === 1 &&
        (await undoSays(host)) === step &&
        JSON.stringify(await hitBox(host, 'el_bg')) === JSON.stringify(pic) &&
        !(await host.getByRole('dialog', { name: 'Object: Meadow picture' }).count()),
      `a drag on a picture as big as its screen draws a box and records no step (${step})`,
    );
    // Kept to resume: an RPG game's progress is its steps (the party went east; no points, tiles or rolls), and Start
    // game ▶ asks before throwing it away.
    await host.getByRole('button', { name: /Exit/ }).first().click();
    await host.waitForTimeout(450);
    await keepAndLeave(host);
    await host.getByRole('button', { name: '▶ Play' }).click();
    // (One window this time: the audience window was picked for the last game.)
    await host.locator('.mode', { hasText: 'Single window' }).click();
    await host.getByRole('button', { name: 'Start game ▶' }).click();
    const keptAsk = host.locator('.actions [data-start-ask]');
    await keptAsk.waitFor();
    assert(
      (await keptAsk.innerText()).includes('Start a new game? The game in progress (Adventure) is discarded.'),
      `Start asks before throwing away an RPG game kept with its party moved (${await keptAsk.innerText()})`,
    );
    await host.close();
  } finally {
    await ctx.close();
  }

  // ---- A touch screen: a box adds to what's selected; a tap on an empty spot clears it ----
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  try {
    const { p: tp } = await playIt(tctx, false);
    const cdp = await tctx.newCDPSession(tp);
    const touch = async (pts) => {
      const [a, ...rest] = await Promise.all(pts.map(([x, y]) => at(tp, x, y)));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      for (const b of rest) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await tp.keyboard.press('1');
    await says(tp, 'Ann');
    // (From well clear of the Sword: a finger pressed just beside a thing is taken as on it, as the browser adjusts a touch.)
    await touch([
      [800, 220],
      [880, 300],
      [960, 380],
      [1060, 460],
    ]);
    await says(tp, 'Ann · Sword');
    assert(true, 'a touch screen: a box adds to what’s selected (Ann, then the Sword)');
    await touch([[1750, 120]]);
    await again(tp).waitFor();
    assert(!(await line(tp).innerText()).includes('Selected:'), 'a tap on an empty spot clears the selection, with ↩ Select them again');
  } finally {
    await tctx.close();
  }
}

/**
 * Objects hidden under a numbered card or blurred (🙈 Hidden in play): viewers see the card or the blur, never the name
 * or an NPC's stats bubble; in one window a click on the card opens its card and a right-click its menu, both by its
 * number; a dice face's 👁 Show the next hidden thing shows the first. Two windows: the host's copy keeps the stats.
 */
async function hiddenLooks() {
  section('Objects under a numbered card or blurred, and a dice face that shows the next one');
  const shape = (id, name, x, y, role, more = {}) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
    w: 200,
    h: 200,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    fill: '#887755',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    role,
    ...more,
  });
  const face = (label, id) => ({ label, actions: [{ id, do: 'reveal', next: true }] });
  const game = {
    id: 'g_hidden_looks',
    version: 2,
    title: 'Hidden looks',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    // (Either face shows the next hidden thing.)
    dice: [
      {
        id: 'dp_show',
        name: 'Show die',
        dice: [{ id: 'd1', sides: 2, count: 1, customFaces: [face('Heads', 'a1'), face('Tails', 'a2')] }],
        showTotal: false,
      },
    ],
    theme: {},
    statFields: [{ id: 'f_hp', name: 'HP', type: 'number', start: 10, min: 0, max: 10, display: 'hearts', audience: 'hud' }],
    shops: [{ id: 'sh_market', name: 'Market', currency: 'score', stock: [] }],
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
                id: 's_start',
                name: 'Start',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#2f6b3a' },
                  elements: [
                    shape(
                      'el_assassin',
                      'Secret Assassin',
                      300,
                      200,
                      { class: 'npc', stats: [{ name: 'Poison', value: 7 }], statsShown: true },
                      { secret: true, cover: { look: 'card' } },
                    ),
                    // (Its 💬 Talk: the pop-up's title in the host panel, which one window puts on stream.)
                    shape(
                      'el_mist',
                      'Mist chest',
                      1300,
                      200,
                      {
                        class: 'interactable',
                        actions: [{ id: 'a_mist_talk', do: 'popup', slide: { background: { color: '#223344' }, elements: [] }, talk: true }],
                      },
                      { secret: true, cover: { look: 'blur' } },
                    ),
                    // (Ann and Bob arrive well clear of both, so neither is under a click on them.)
                    shape('el_spawn', 'Arrival point', 860, 760, { class: 'spawn' }),
                    // (▶ Run all on its card: HP −1 and +$500, never its 💬 Talk or 🛒 Shop.)
                    shape('el_merchant', 'Merchant', 1500, 700, {
                      class: 'npc',
                      actions: [
                        { id: 'a_m_talk', do: 'popup', slide: { background: { color: '#334422' }, elements: [] }, talk: true },
                        { id: 'a_m_shop', do: 'shop', shop: 'sh_market' },
                        { id: 'a_m_hp', do: 'stat', field: 'f_hp', op: 'add', amount: -1, who: 'ask' },
                        { id: 'a_m_pts', do: 'score', amount: 500, who: 'ask' },
                      ],
                    }),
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
    ],
  };
  const gameFile = resultsPath('rpg-hidden-looks.json');
  writeFileSync(gameFile, JSON.stringify(game));
  /** The game on its round (`two`: with the audience window open). */
  async function playIt(ctx, two) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[hidden looks] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    let aud = null;
    if (two) {
      [aud] = await Promise.all([p.waitForEvent('popup'), p.locator('.mode', { hasText: 'Separate audience window' }).click()]);
      aud.on('pageerror', (e) => errors.push(`[hidden looks audience] ${e.message}`));
      await aud.waitForLoadState('domcontentloaded');
    } else await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await stageBoxIn(p).locator('.rpg .avatar[data-player-id="p2"]').waitFor();
    return { p, aud };
  }
  /** What viewers can read on a stage (not its stats strip, where the players' cards are). */
  const viewersRead = (/** @type {import('playwright-core').Locator} */ rpg) =>
    rpg.evaluate((el) => {
      const copy = /** @type {HTMLElement} */ (el.cloneNode(true));
      for (const s of copy.querySelectorAll('.strip')) s.remove();
      return (copy.textContent ?? '').toLowerCase();
    });

  // ---- One window: the stage is what viewers see ----
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const { p } = await playIt(ctx, false);
    const rpg = stageBoxIn(p).locator('.rpg').first();
    await rpg.locator('.cover-card').first().waitFor();
    const read = await viewersRead(rpg);
    assert(
      (await rpg.locator('.cover-card').count()) === 1 &&
        (await rpg.locator('.cover-card').innerText()).trim() === '1' &&
        (await rpg.locator('.blurred').count()) === 1 &&
        (await rpg.locator('.npc-stats').count()) === 0 &&
        !/assassin|poison|mist/.test(read),
      `one window: viewers see card 1 and a blur, no name and no stats bubble (${read.trim().slice(0, 120)})`,
    );
    // A click on the card opens its card, by its number.
    await rpg.locator('.hit[data-object="el_assassin"]').click();
    const card = p.getByRole('dialog', { name: 'Object: 🙈 Hidden object 1' });
    await card.waitFor();
    assert(!(await card.innerText()).includes('Assassin'), 'a click on the card opens its card, “🙈 Hidden object 1”, never its name');
    for (let i = 0; i < 2 && (await card.count()); i++) await p.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    // Its right-click menu: by its number, with no ✎ Edit (the live editor lists it by name).
    await rpg.locator('.hit[data-object="el_assassin"]').click({ button: 'right' });
    const lines = await menuLines(p);
    assert(
      lines[0] === '# 🙈 Hidden object 1' && !lines.some((l) => l.includes('Assassin') || l.startsWith('✎ Edit')),
      `one window: its right-click menu on the stage says “🙈 Hidden object 1”, with no ✎ Edit (${lines.join(' | ')})`,
    );
    await p.keyboard.press('Escape');
    await openMenu(p).waitFor({ state: 'detached' });
    // The Objects here line lists both by number, each with its own 👁 (🙈 Hidden here's, HOST-UX-SPEC 4.2); a dice face's
    // 👁 Show the next hidden thing shows the first, as Q does.
    const hereRow = hostPanelIn(p).locator('.rh [data-objects-line]');
    const hereSays = async () => (await hereRow.innerText()).replace(/\s+/g, ' ');
    const eyes = async () => (await hereRow.locator('[data-hidden-object]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).join(' | ');
    await hereRow.waitFor();
    assert(
      (await hereSays()).includes('🙈 Hidden object 1') &&
        (await hereSays()).includes('🙈 Hidden object 2') &&
        !/assassin|mist/i.test(await hereSays()) &&
        (await eyes()) === 'Show 🙈 Hidden object 1 to viewers | Show 🙈 Hidden object 2 to viewers',
      `the line lists both by number, each with its 👁 (${await hereSays()} · ${await eyes()})`,
    );
    await toolsRowIn(p).getByRole('button', { name: '🎲 Dice', exact: true }).click();
    await p.getByRole('dialog', { name: 'Dice' }).getByRole('button', { name: 'Show die', exact: true }).click();
    const diceBox = p.locator('[data-tool-controls]');
    const showNext = diceBox.getByRole('button', { name: 'Show the next hidden thing', exact: true });
    await showNext.waitFor({ timeout: 10000 });
    await showNext.click();
    await p.keyboard.press('Escape');
    await diceBox.waitFor({ state: 'detached' });
    await until(
      async () => (await eyes()).includes('Hide Secret Assassin again'),
      'a dice face’s Show the next hidden thing showed card 1: its 🙈 hides it again',
    );
    assert((await eyes()).includes('Show 🙈 Hidden object 2 to viewers'), `and only card 1 (${await eyes()})`);
    await until(async () => (await rpg.locator('.cover-card').count()) === 0, 'viewers see it, not its card');
    // 💬 Talk on the hidden Mist chest (🫣 Peek on its card): the pop-up's box and the moment's heading (the stage's
    // menu) call it “🙈 Hidden object 2”, never its name; 👁 Shown, both name it.
    await (await objIn(p, '🙈 Hidden object 2', true)).click();
    // (Its card's name is its title: the alias, its name while 🫣 Peek is on or once it's shown. One card is open.)
    const mist = p.getByRole('dialog', { name: /^Object: / });
    await mist.waitFor();
    assert((await mist.getAttribute('aria-label')) === 'Object: 🙈 Hidden object 2', 'the Mist chest’s card is “🙈 Hidden object 2”');
    await mist.getByRole('button', { name: '🫣 Peek', exact: true }).click();
    await mist.getByRole('button', { name: '💬 Talk', exact: true }).click();
    const popBox = p.locator('[data-tool-controls]');
    await popBox.waitFor();
    // (Peek off again: the card's own title and buttons go back behind the mask.)
    await mist.getByRole('button', { name: '🫣 Peek', exact: true }).click();
    const panelSays = async () => (await hostPanelIn(p).innerText()).replace(/\s+/g, ' ');
    await stageBoxIn(p).click({ button: 'right', position: { x: 12, y: 12 } });
    const momentLines = await menuLines(p);
    await p.keyboard.press('Escape');
    await openMenu(p).waitFor({ state: 'detached' });
    assert(
      (await popBox.innerText()).includes('🖼️ 🙈 Hidden object 2') &&
        momentLines.includes('# 🖼️ 🙈 Hidden object 2') &&
        !/mist/i.test(await panelSays()) &&
        !momentLines.some((l) => /mist/i.test(l)),
      `one window: 💬 Talk on a hidden object titles its pop-up “🙈 Hidden object 2”, in its box and the stage's menu, never its name (${(await popBox.innerText()).replace(/\s+/g, ' ')}; ${momentLines.join(' | ')})`,
    );
    // (While its own 💬 Talk is on the stage its card is folded to its title, HOST-UX-SPEC 4.4, over the Objects here line:
    // Q shows it, the next hidden thing, as the moment's menu says.)
    assert(
      (await mist.getByRole('button', { name: '👁 Show to viewers' }).count()) === 0,
      'its 💬 Talk up: its card is folded to its title, 👁 Show to viewers not on it',
    );
    await p.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
    await p.keyboard.press('q');
    await until(async () => (await popBox.innerText()).includes('🖼️ Mist chest'), '👁 Shown: the pop-up’s box names it');
    await stageBoxIn(p).click({ button: 'right', position: { x: 12, y: 12 } });
    const shownLines = await menuLines(p);
    await p.keyboard.press('Escape');
    await openMenu(p).waitFor({ state: 'detached' });
    assert(shownLines.includes('# 🖼️ Mist chest'), `👁 Shown: the moment's heading names it (${shownLines.join(' | ')})`);
    // ▶ Run all on a card whose buttons are 💬 Talk, 🛒 Shop, HP −1 and +$500: one step, the points and HP only, with
    // no pop-up and no shop up after it.
    await mist.getByRole('button', { name: 'Close', exact: true }).click();
    await mist.waitFor({ state: 'detached' });
    await p.keyboard.press('Escape');
    await popBox.waitFor({ state: 'detached' });
    await (await objIn(p, 'Merchant')).click();
    const merchant = p.getByRole('dialog', { name: 'Object: Merchant' });
    await merchant.waitFor();
    const merchantButtons = await merchant.getByRole('button').allInnerTexts();
    assert(
      ['💬 Talk', '🛒 Shop', 'HP −1 → ?', '+$500 → ?', '▶ Run all'].every((b) => merchantButtons.some((t) => t.trim() === b)),
      `the Merchant's card has 💬 Talk, 🛒 Shop, its buttons (nobody picked: → ?, HOST-UX-SPEC 4.3) and ▶ Run all (${merchantButtons.join(' | ')})`,
    );
    // (Nobody picked or selected: ▶ Run all asks who on the card first; 0 is Everyone here.)
    await merchant.getByRole('button', { name: '▶ Run all', exact: true }).click();
    await until(async () => (await merchant.locator('[data-who-row]').innerText()).startsWith('Who is it for?'), '▶ Run all with nobody picked asks who');
    await p.keyboard.press('0');
    // (The last step's line is under the objects list, once the card is closed.)
    await merchant.getByRole('button', { name: 'Close', exact: true }).click();
    await merchant.waitFor({ state: 'detached' });
    // (Read by its hook, its text: the box may have folded the line away, the 📜 Log having it.)
    const last = hostPanelIn(p).locator('[data-last]');
    await until(async () => /Merchant: HP −1, \+\$500/.test((await last.textContent()) ?? ''), 'the Merchant’s ▶ Run all ran as one step');
    await p.waitForTimeout(300);
    assert(
      !(await popBox.count()) && !/Talk|Shop|Market/.test((await last.textContent()) ?? ''),
      `▶ Run all gave HP −1 and +$500 with no pop-up or shop up, its step leaving out 💬 Talk and 🛒 Shop (${await last.textContent()})`,
    );
  } finally {
    await ctx.close();
  }

  // ---- Two windows: viewers see the card and no stats; the host's copy shows the hidden one faded, with its stats ----
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const { p, aud } = await playIt(ctx2, true);
    const audRpg = aud.locator('.rpg').first();
    await audRpg.locator('.cover-card').first().waitFor();
    const read = await viewersRead(audRpg);
    assert(
      (await audRpg.locator('.npc-stats').count()) === 0 && !/assassin|poison|mist/.test(read),
      `two windows: the audience window has no name and no stats bubble (${read.trim().slice(0, 120)})`,
    );
    const hostStats = stageBoxIn(p).locator('.rpg .npc-stats');
    await hostStats.first().waitFor();
    assert((await hostStats.innerText()).includes('Poison'), 'two windows: the host’s copy shows the hidden character’s stats bubble');
  } finally {
    await ctx2.close();
  }
}

/**
 * An object's 👁 Show button aimed at a map screen (merges spec round 2, M3): with the audience window, it puts the Cave
 * on viewers' map; in one window its label, what it tells the host and its 📜 Log step say “? (not visited)”, never
 * “Cave”, until the party has been there.
 */
async function screenButton() {
  section('A button that shows a map screen');
  const screen = (id, name, col, elements = []) => ({ id, name, col, row: 0, slide: { background: { color: '#2f6b3a' }, elements } });
  const oldMap = {
    id: 'el_oldmap',
    name: 'Old map',
    kind: 'shape',
    shape: 'rect',
    x: 1300,
    y: 200,
    w: 200,
    h: 200,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    fill: '#887755',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    role: { class: 'interactable', actions: [{ id: 'a_cave', do: 'reveal', screen: { map: 'm1', screen: 's_cave' } }] },
  };
  const game = {
    id: 'g_screen_button',
    version: 2,
    title: 'Screen button',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Overworld',
            cols: 3,
            rows: 1,
            screens: [screen('s_start', 'Start', 0, [oldMap]), screen('s_field', 'Field', 1), screen('s_cave', 'Cave', 2)],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: false,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-screen-button.json');
  writeFileSync(gameFile, JSON.stringify(game));
  /** The game on its round (`two`: with the audience window open). */
  async function playIt(ctx, two) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[screen button] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    let aud = null;
    if (two) {
      [aud] = await Promise.all([p.waitForEvent('popup'), p.locator('.mode', { hasText: 'Separate audience window' }).click()]);
      aud.on('pageerror', (e) => errors.push(`[screen button audience] ${e.message}`));
      await aud.waitForLoadState('domcontentloaded');
    } else await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.rh').waitFor();
    return { p, aud };
  }

  // ---- Two windows: the button puts the Cave on viewers' map ----
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const { p, aud } = await playIt(ctx2, true);
    await p.getByRole('button', { name: '🗺️ Map on stream' }).click();
    const caveCell = aud.locator('.map-ov .cell[data-screen="s_cave"]');
    await aud.locator('.map-ov .cell[data-screen="s_start"]').waitFor();
    assert((await caveCell.count()) === 0, 'two windows: the Cave isn’t on viewers’ map before the button');
    await (await objIn(p, 'Old map')).click();
    const card = p.getByRole('dialog', { name: 'Object: Old map' });
    await card.getByRole('button', { name: 'Show Cave on the map' }).click();
    await caveCell.waitFor();
    assert(!(await caveCell.locator('.nm').count()), 'an object’s “Show Cave on the map” puts it on viewers’ map, dimmed and unnamed');
  } finally {
    await ctx2.close();
  }

  // ---- One window: the panel is on stream, and nobody has been to the Cave ----
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  try {
    const { p } = await playIt(ctx, false);
    await (await objIn(p, 'Old map')).click();
    const card = p.getByRole('dialog', { name: 'Object: Old map' });
    const button = card.getByRole('button', { name: 'Show ? (not visited) on the map' });
    await button.waitFor();
    assert(!(await card.innerText()).includes('Cave'), 'one window: the button reads “Show ? (not visited) on the map”, never “Cave”');
    await button.click();
    const said = await toastsIn(p, { hasText: 'on the map' }).innerText();
    assert(said.includes('? (not visited)') && !said.includes('Cave'), `what it tells the host doesn’t name it (${said})`);
    await p.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    await p.keyboard.press('l');
    const log = logIn(p);
    await log.waitFor();
    const logText = await log.innerText();
    assert(
      logText.includes('Show ? (not visited) on the map') && !logText.includes('Cave'),
      `its 📜 Log step doesn’t name it (${logText.replace(/\s+/g, ' ').slice(0, 200)})`,
    );
    await p.close();
  } finally {
    await ctx.close();
  }
}

/**
 * A doorway's ways through and a lever's 🚪 Go to a screen (MERGES-3-SPEC §D), in one window. A game file with the old
 * fields: a locked Gate whose Leads to (the Cave, arriving at its Rock) becomes its first entry, beside a Go to the Lake
 * added by hand; a Lever's Go to the Lake arrives at its Tree. Nobody has been to the Cave or the Lake.
 */
async function doorWays() {
  section('A doorway’s ways through, and a lever’s Go to a screen');
  const shape = (id, name, x, y, role) => ({
    id,
    name,
    kind: 'shape',
    shape: 'rect',
    x,
    y,
    w: 160,
    h: 160,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    fill: '#887755',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    ...(role ? { role } : {}),
  });
  const screen = (id, name, col, elements = []) => ({ id, name, col, row: 0, slide: { background: { color: '#2f6b3a' }, elements } });
  const game = {
    id: 'g_door_ways',
    version: 2,
    title: 'Door ways',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Overworld',
            cols: 3,
            rows: 1,
            screens: [
              screen('s_start', 'Start', 0, [
                // (As an older version saved it: `to` and `arrive` on the door itself.)
                shape('el_gate', 'Gate', 300, 300, {
                  class: 'doorway',
                  to: { map: 'm1', screen: 's_cave' },
                  arrive: 'el_rock',
                  locked: true,
                  actions: [{ id: 'a_lake', do: 'move', to: { map: 'm1', screen: 's_lake' } }],
                }),
                shape('el_lever', 'Lever', 1300, 300, {
                  class: 'interactable',
                  actions: [{ id: 'a_lever', do: 'move', to: { map: 'm1', screen: 's_lake' }, arrive: 'el_tree', who: 'party' }],
                }),
              ]),
              screen('s_cave', 'Cave', 1, [shape('el_rock', 'Rock', 1600, 150)]),
              // (Far from where a party lands without Arrive at, as the Rock is, so landing by it says Arrive at was used.)
              screen('s_lake', 'Lake', 2, [shape('el_tree', 'Tree', 1600, 150)]),
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: false,
            diagonals: false,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  };
  const gameFile = resultsPath('rpg-door-ways.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  // Every sound the window starts (a built-in cue's link ends in #its-name).
  await ctx.addInitScript(() => {
    window.__plays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__plays.push(this.src);
      return play.call(this);
    };
  });
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[door ways] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await openGameFile(p, gameFile);
    await p.getByText(/^Opened “/).waitFor();
    await editorReady(p);
    await p.getByRole('button', { name: '▶ Play' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).waitFor();
    await p.locator('.mode', { hasText: 'Single window' }).click();
    await p.getByRole('button', { name: 'Start game ▶' }).click();
    await p.locator('.rh').waitFor();
    const here = () => p.locator('.rh .where').innerText();
    const cues = () => p.evaluate(() => window.__plays.filter((s) => s.includes('#')).map((s) => s.split('#').pop()));
    /** Its card, open. */
    const cardOf = async (name) => {
      await (await objIn(p, name)).click();
      const card = p.getByRole('dialog', { name: `Object: ${name}` });
      await card.waitFor();
      return card;
    };
    const closeCard = async (card) => {
      await p.keyboard.press('Escape');
      await card.waitFor({ state: 'detached' });
    };
    const centre = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    /**
     * Whether Ann's avatar stands by the object: within one and a half of its widths of its middle (a party of two lands
     * 85 slide px from it; the spot it lands on without Arrive at is 650 or more away).
     */
    const nextTo = async (id) => {
      const ann = centre(await stageBoxIn(p).locator('.rpg .avatar[data-player-id="p1"]').boundingBox());
      const box = await stageBoxIn(p).locator(`.rpg .hit[data-object="${id}"]`).boundingBox();
      const it = centre(box);
      return Math.hypot(ann.x - it.x, ann.y - it.y) < 1.5 * box.width;
    };
    const walkWest = async () => {
      await p.keyboard.press('Numpad4');
      await p.waitForTimeout(400);
    };

    // The Gate's two ways through: neither screen is named while nobody has been there ("way 1", "way 2").
    let gate = await cardOf('Gate');
    const ways = (await gate.getByRole('button').allInnerTexts()).filter((t) => t.startsWith('🚪'));
    assert(
      JSON.stringify(ways) === JSON.stringify(['🚪 Go through, way 1 (party)', '🚪 Go through, way 2 (party)']) && !/Cave|Lake/.test(await gate.innerText()),
      `one window: a door's two ways to screens nobody has been to read “way 1” and “way 2” (${ways.join(' · ')})`,
    );
    await closeCard(gate);

    // The Lever's Go to the Lake: "Go to ? (not visited)", and it lands the party at its Arrive at, the Tree.
    const lever = await cardOf('Lever');
    const go = lever.getByRole('button', { name: 'Go to ? (not visited)' });
    await go.waitFor();
    assert(!(await lever.innerText()).includes('Lake'), 'one window: a lever’s Go to a screen reads “Go to ? (not visited)”, never “Lake”');
    await go.click();
    const said = await toastsIn(p, { hasText: 'Lever' }).innerText();
    assert(said.includes('? (not visited)') && !said.includes('Lake'), `what it tells the host doesn’t name it (${said})`);
    await until(async () => (await here()).includes('Lake'), 'the lever takes the party to the Lake');
    // (Moving on closes the card of an object left behind.)
    await lever.waitFor({ state: 'detached' });
    assert(await nextTo('el_tree'), 'a lever’s Go to a screen with Arrive at lands the party by that object (the Tree)');
    assert(!(await cues()).includes('doorway'), 'a plain Go to a screen plays no door sound');

    // Back to the Start, through the Cave: now both are named on the Gate's card, the old Leads to first.
    await walkWest();
    await walkWest();
    await until(async () => (await here()).includes('Start'), 'walked back to the Start');
    gate = await cardOf('Gate');
    const named = (await gate.getByRole('button').allInnerTexts()).filter((t) => t.startsWith('🚪'));
    assert(
      JSON.stringify(named) === JSON.stringify(['🚪 Go through to Cave (party)', '🚪 Go through to Lake (party)']),
      `once the party has been there, each way names its screen; the old file's Leads to is the first (${named.join(' · ')})`,
    );
    // The way added by hand asks too, the door being locked, and plays the door sound.
    await gate.getByRole('button', { name: '🚪 Go through to Lake (party)' }).click();
    await gate.getByText('Gate is locked. Go through anyway?').waitFor();
    // (The ask takes no clicks in its first moment.)
    await answerAsk(gate.getByRole('button', { name: '🚪 Go through', exact: true }));
    await until(async () => (await here()).includes('Lake'), 'through the locked door to the Lake');
    await until(async () => (await cues()).includes('doorway'), 'a way through added by hand plays the door sound');

    // The old file's own way: through to the Cave, arriving at the Rock, as before.
    await walkWest();
    await walkWest();
    await until(async () => (await here()).includes('Start'), 'walked back to the Start again');
    gate = await cardOf('Gate');
    await gate.getByRole('button', { name: '🚪 Go through to Cave (party)' }).click();
    await gate.getByText('Gate is locked. Go through anyway?').waitFor();
    await answerAsk(gate.getByRole('button', { name: '🚪 Go through', exact: true }));
    await until(async () => (await here()).includes('Cave'), 'an old file’s door goes through to where it led');
    assert(await nextTo('el_rock'), 'and arrives at its old Arrive at (the Rock)');
    await p.close();
  } finally {
    await ctx.close();
  }
}

try {
  // (First: in its own window, before the layout checks, which measure fonts that differ from machine to machine.)
  await secretCard();
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // 💠 Tokens & stats: in the sidebar, muted "(optional)" until there's an RPG (or board game) round to use them.
  const tokensTab = page.getByRole('button', { name: /^💠 Tokens & stats/ });
  assert((await tokensTab.innerText()).includes('(optional)'), 'a game of Jeopardy rounds lists 💠 Tokens & stats as optional');
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /RPG/ }).click();
  await tokensTab.click();
  await page.getByRole('button', { name: /HP \(bar/ }).click();
  await page.getByRole('button', { name: '＋ 🪙 Gold', exact: true }).click();
  // Gold starts at 10, enough to try a shop; this game starts everyone broke (the shop below asks when they're short).
  const goldStart = page.getByLabel('Gold start', { exact: true });
  assert((await goldStart.inputValue()) === '10', `the Gold preset starts at 10 (${await goldStart.inputValue()})`);
  await goldStart.fill('0');
  // ＋ New token…: named in the New token box, a row at the end of the Tokens list, then its ▸ More opened.
  const tokenRows = page.getByRole('list', { name: 'Tokens' }).locator('[data-token]');
  const addToken = async (name) => {
    const rows = await tokenRows.count();
    await page.getByRole('button', { name: '＋ New token…', exact: true }).click();
    await page.getByRole('dialog', { name: 'New token', exact: true }).getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    await page.keyboard.press('Enter');
    await until(async () => (await tokenRows.count()) === rows + 1, { what: `the ${name} row` });
    const row = tokenRows.last();
    await row.locator('[data-more]').click();
    return row;
  };
  // A Potion: spending one takes 1 HP. A new button gives 1 of the first token (HP); Take makes it −1.
  const potionRow = await addToken('Potion');
  await potionRow.getByRole('button', { name: '＋ Add button' }).click();
  await page.getByRole('menuitem', { name: '💠 Give or take tokens' }).click();
  const potionButton = potionRow.locator('[data-action]').first();
  assert(
    (await potionButton.getByLabel('Give, take or set').inputValue()) === 'give' &&
      (await potionButton.getByLabel('Amount').inputValue()) === '1' &&
      (await potionButton.getByLabel('Token', { exact: true }).locator('option:checked').innerText()).includes('HP'),
    'a new 💠 Give or take tokens button gives 1 of the first token',
  );
  await potionButton.getByLabel('Give, take or set').selectOption('take');
  // A ❓ Ask a question button's ✎ Question… (it was Edit slides…) opens its dialog: ＋ Add slide adds a second question slide,
  // its tab beside the first. (Taken off again: the Potion only takes HP.)
  await potionRow.getByRole('button', { name: '＋ Add button' }).click();
  await page.getByRole('menuitem', { name: '❓ Ask a question' }).click();
  await potionRow.locator('[data-action]').last().getByRole('button', { name: '✎ Question…' }).click();
  const qDialog = page.locator('[data-question-dialog]');
  await qDialog.waitFor();
  await qDialog.getByRole('button', { name: '＋ Add slide' }).click();
  await qDialog.getByRole('tab', { name: 'Question 2' }).waitFor();
  assert(
    (await qDialog.getByRole('tab').count()) === 3 && (await qDialog.getByLabel('Who answers').count()) === 1,
    '✎ Question… opens the question’s dialog: ＋ Add slide makes Question 1, Question 2 and Answer tabs, with Who answers',
  );
  // ＋ 🤫 Card: a card tab after the question slides, its bar's Goes to starting with whoever set it off.
  await qDialog.getByRole('button', { name: '＋ 🤫 Card' }).click();
  await qDialog.getByRole('tab', { name: '🤫 Card 1' }).waitFor();
  assert(
    (await qDialog.getByRole('tab').count()) === 4 && (await qDialog.locator('.cardbar select').inputValue()) === 'picker',
    '＋ 🤫 Card adds a 🤫 Card 1 tab, going to whoever set it off',
  );
  // Its tabs have a tile's tools, keys and menus.
  {
    const qTab = (name) => qDialog.getByRole('tab', { name, exact: true });
    const openTab = () => qDialog.getByRole('tab', { selected: true }).innerText();
    const tabNames = async () => (await qDialog.getByRole('tab').allInnerTexts()).join('|');
    const field = (which) => qDialog.locator(`textarea[data-field="${which}"]`);
    /** Each question slide's words, in order. */
    const words = async () => {
      const said = [];
      const n = await qDialog.getByRole('tab', { name: /^Question/ }).count();
      for (let i = 0; i < n; i++) {
        await qDialog
          .getByRole('tab', { name: /^Question/ })
          .nth(i)
          .click();
        said.push(await field('q').inputValue());
      }
      return said.join('|');
    };
    await field('card').fill('A hint');
    await qTab('Question 1').click();
    await field('q').fill('One');
    await qTab('Question 2').click();
    await field('q').fill('Two');
    await qDialog.getByRole('button', { name: '⧉ Duplicate slide' }).click();
    await qTab('Question 3').waitFor();
    assert(
      (await openTab()) === 'Question 3' && (await words()) === 'One|Two|Two',
      `✎ Question…: ⧉ Duplicate slide copies the open one right after it (${await words()})`,
    );
    // Copied from one tab, pasted after another.
    await qTab('Question 1').click();
    await qDialog.getByRole('button', { name: '📋 Copy slide' }).click();
    await qTab('Question 3').click();
    const paste = qDialog.getByRole('button', { name: '📋 Paste slide', exact: true });
    await until(() => paste.isEnabled(), 'a copied slide can be pasted');
    await paste.click();
    await qTab('Question 4').waitFor();
    assert((await words()) === 'One|Two|Two|One', `✎ Question…: 📋 Copy slide, then 📋 Paste slide puts it after the open one (${await words()})`);
    // The keys on a tab: Alt+← moves it, ← → Home End go along all of them, Delete deletes it.
    await qTab('Question 4').focus();
    await page.keyboard.press('Alt+ArrowLeft');
    await until(async () => (await openTab()) === 'Question 3', 'Alt+← on its tab moves the slide earlier');
    assert((await words()) === 'One|Two|One|Two', `✎ Question…: Alt+← moves the slide, its tab still open (${await words()})`);
    await qTab('Question 1').click();
    await qTab('Question 1').focus();
    const went = [];
    for (const k of ['End', 'ArrowLeft', 'Home', 'ArrowRight']) {
      await page.keyboard.press(k);
      went.push(await openTab());
    }
    assertEq(went, ['Answer', '🤫 Card 1', 'Question 1', 'Question 2'], '✎ Question…: End, ←, Home and → go along the tabs, the card’s and the answer’s too');
    await page.keyboard.press('Delete');
    await qTab('Question 4').waitFor({ state: 'detached' });
    // A tab's menu: the slide's lines, and one deletes it.
    await qTab('Question 3').click({ button: 'right' });
    const lines = await menuLines(page);
    assert(
      (await openTab()) === 'Question 3' &&
        ['⧉ Duplicate slide', '📋 Copy slide', '◀ Move earlier', '🗑 Delete slide'].every((w) => lines.some((l) => l.includes(w))),
      `✎ Question…: a right-click on a tab opens it with its menu (${lines.join(' | ')})`,
    );
    await openMenu(page).getByRole('menuitem', { name: '🗑 Delete slide' }).click();
    await qTab('Question 3').waitFor({ state: 'detached' });
    assert((await words()) === 'One|One', `✎ Question…: Delete on a tab and its menu’s 🗑 Delete slide take slides away (${await words()})`);
    // A card is duplicated and moved too.
    await qTab('🤫 Card 1').click();
    await qDialog.getByRole('button', { name: '⧉ Duplicate card' }).click();
    await qTab('🤫 Card 2').waitFor();
    assert(
      (await openTab()) === '🤫 Card 2' && (await field('card').inputValue()) === 'A hint',
      '✎ Question…: ⧉ Duplicate card opens the copy, with its words',
    );
    await field('card').fill('Another hint');
    await qTab('🤫 Card 2').focus();
    await page.keyboard.press('Alt+ArrowLeft');
    await until(
      async () => (await openTab()) === '🤫 Card 1' && (await field('card').inputValue()) === 'Another hint',
      'Alt+← moves the card earlier, its tab still open',
    );
    // An undo shows the tab it changed: the card's move, from the answer's tab.
    await qTab('Answer').click();
    await qTab('Answer').focus();
    await page.keyboard.press('Control+z');
    await until(
      async () => (await openTab()) === '🤫 Card 2' && (await field('card').inputValue()) === 'Another hint',
      'Ctrl+Z from the Answer tab shows the card it put back',
    );
    assert((await tabNames()) === 'Question 1|Question 2|🤫 Card 1|🤫 Card 2|Answer', `✎ Question…: the tabs after it all (${await tabNames()})`);
    // The answer's ▶ Preview has the question above it, as on stream (📺 On stream's setting, on in a new game): the last
    // question slide's words. Esc stops the preview, not the window.
    const note = qDialog.locator('[data-recap-note]');
    assert((await note.count()) === 0, '✎ Question…: no note about the question above the answer on a card’s tab');
    await qTab('Question 2').click();
    await field('q').fill('Which door?');
    await qTab('Answer').click();
    await note.waitFor();
    await qDialog.getByRole('button', { name: '▶ Preview' }).click();
    const band = qDialog.locator('.canvas [data-question-recap]');
    await band.waitFor();
    assert((await band.innerText()).includes('Which door?'), '✎ Question…: the answer’s ▶ Preview draws the question in a band above it');
    await page.keyboard.press('Escape');
    await band.waitFor({ state: 'detached' });
    assert(await qDialog.isVisible(), 'Esc stops the preview, the window still open');
  }
  await qDialog.getByRole('button', { name: 'Done' }).click();
  await qDialog.waitFor({ state: 'detached' });
  await potionRow.getByRole('button', { name: /^Delete button 2/ }).click();
  assert((await potionRow.locator('[data-action]').count()) === 1, 'the question button taken off the Potion again');
  // (It costs 1 in a shop: a new token's price is blank, so a shop gives it away.)
  await potionRow.getByLabel('Potion price', { exact: true }).fill('1');
  // A hat, drawn right on an avatar: it goes where it was drawn, and the preview shows it.
  await addToken('Hat');
  await page.getByLabel('Hat worn on').selectOption('head');
  await page.getByRole('button', { name: '🖌 Draw it…' }).click();
  const hatPad = page.getByRole('dialog', { name: 'Draw Hat on the avatar' });
  const hb = await hatPad.getByLabel('Drawing area').boundingBox();
  await hatPad.getByRole('button', { name: '⬟ Filled shape' }).click();
  await page.mouse.move(hb.x + hb.width * 0.42, hb.y + hb.height * 0.2);
  await page.mouse.down();
  for (const [fx, fy] of [
    [0.58, 0.2],
    [0.55, 0.05],
    [0.45, 0.05],
  ])
    await page.mouse.move(hb.x + hb.width * fx, hb.y + hb.height * fy, { steps: 4 });
  await page.mouse.up();
  await hatPad.getByRole('button', { name: 'Insert drawing' }).click();
  await page.locator('.worn .preview .gear img').waitFor();
  const hatY = +(await page.getByLabel('Up or down').inputValue());
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-hat-editor.png` });
  assert(hatY < -0.3, `the drawn hat sits on top of the avatar (${hatY})`);
  await page.getByRole('button', { name: '＋ Add shop' }).click();
  // A new shop charges the first token the players hold (HP here); it's to charge Gold.
  const charges = page.getByLabel('Shop 1: what it charges', { exact: true });
  assert(
    (await charges.locator('option:checked').innerText()).includes('HP'),
    `a new shop charges the first token the players hold (${await charges.locator('option:checked').innerText()})`,
  );
  await charges.selectOption({ label: '🪙 Gold' });
  // It lists the tokens it doesn't sell yet (never the one it charges).
  await page.getByRole('button', { name: '＋ Add token to sell ▾' }).click();
  const toSell = (await page.getByRole('menu').getByRole('menuitem').allTextContents()).map((t) => t.trim()).join('|');
  assert(/^HP\|Potion\|Hat\|＋ Add everything/.test(toSell), `Something to sell lists the tokens but Gold, and Everything (${toSell})`);

  await page.getByRole('menu').getByRole('menuitem', { name: 'Potion' }).click();
  await page.locator('label', { hasText: 'Buys back at' }).locator('input').fill('50');
  // A second shop, deleted below.
  await page.getByRole('button', { name: '＋ Add shop' }).click();

  // The RPG round: its world starts with one screen; add one to the east.
  await roundTabsIn(page, { hasText: 'Adventure' }).click();
  {
    // SLIDES-2: past the right and bottom edges, a ＋ column and row; a click (or the arrows past the edge and Enter)
    // grows the map with a screen there, one step.
    const size = async () =>
      /\((\d+)×(\d+)\)/
        .exec(await page.locator('summary', { hasText: 'Map settings' }).innerText())
        ?.slice(1)
        .map(Number);
    const [cols, rows] = await size();
    const grow = page.locator('.grid-map [data-grow]');
    assert((await grow.count()) === cols + rows + 1, `a ＋ column and row past the edges (${await grow.count()} for ${cols}×${rows})`);
    const undoTitle = () => page.locator('.editor > header button[aria-label="Undo (Ctrl+Z)"]').getAttribute('title');
    await page.getByRole('button', { name: `Add a screen at column ${cols + 1}, row 1 (the map grows)` }).click();
    assert(
      (await size()).join() === `${cols + 1},${rows}` &&
        (await page.locator(`.grid-map [data-cell="${cols},0"]`).getAttribute('aria-label')).startsWith('Screen ') &&
        (await undoTitle()).startsWith(`Undo: Added a screen to map “Overworld” (the map grew to ${cols + 1}×${rows})`),
      `a click on the ＋ past the right edge adds a column with a screen in it, one step (${await undoTitle()})`,
    );
    await page.keyboard.press('Control+z');
    await page.waitForFunction((n) => document.querySelectorAll('.grid-map [data-grow]').length === n, cols + rows + 1);
    assert((await size()).join() === `${cols},${rows}`, 'Ctrl+Z takes the column and its screen back');
    await page.locator('.grid-map [data-cell="0,0"]').focus();
    for (let i = 0; i < rows; i++) await page.keyboard.press('ArrowDown');
    const focusedLabel = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    assert(
      (await focusedLabel()) === `Add a screen at column 1, row ${rows + 1} (the map grows)`,
      `the arrows go past the bottom edge to the ＋ row (${await focusedLabel()})`,
    );
    await page.keyboard.press('Enter');
    assert(
      (await size()).join() === `${cols},${rows + 1}` && (await focusedLabel())?.startsWith('Screen '),
      `Enter there adds a row with a screen, the keys on it (${await focusedLabel()})`,
    );
    await page.keyboard.press('Control+z');
    await page.waitForFunction((n) => document.querySelectorAll('.grid-map [data-grow]').length === n, cols + rows + 1);
    assert((await size()).join() === `${cols},${rows}`, 'and Ctrl+Z takes that back');
  }
  await page.getByRole('button', { name: 'Add a screen at column 2, row 1' }).click();
  assert(await page.getByRole('button', { name: 'Screen Screen B1' }).isVisible(), 'a screen can be added to the map grid');
  const b1Name = await page.getByRole('button', { name: 'Screen Screen B1' }).locator('.nm').innerText();
  assert(b1Name === 'Screen B1', `its name on the map has its space (${b1Name})`);
  const focusedLabel = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  assert((await focusedLabel()) === 'Screen Screen B1', `the new screen has the focus (not the page) (${await focusedLabel()})`);
  // Ctrl+C on it copies the screen, though the round's name is still selected from when the round was added.
  await page.keyboard.press('Control+c');
  assert((await toast()).startsWith('Copied Screen B1'), `Ctrl+C right after adding the round copies the screen (${await toast()})`);
  {
    // Its menu, in the editors' one order: ✎ Edit, ✎ Rename, the moves, its column's and row's own groups, 🗑 Delete last.
    await page.getByRole('button', { name: 'Screen Screen B1' }).click({ button: 'right' });
    const menu = page.getByRole('menu');
    const items = (await menu.getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
    const heads = await menu.locator('.heading').allInnerTexts();
    const at = (x) => items.findIndex((t) => t.startsWith(x));
    const want = [
      '✎ Edit screen',
      '✎ Rename',
      '⧉ Duplicate',
      '📋 Copy screen',
      '◀ Move left',
      '＋ Insert left',
      '🗑 Delete column B',
      '＋ Insert above',
      '🗑 Delete row 1',
      '🗑 Delete screen',
    ].map(at);
    assert(
      want.every((n, i) => n >= 0 && (i === 0 || n > want[i - 1])) &&
        items.at(-1).startsWith('🗑 Delete screen') &&
        heads.includes('Column B') &&
        heads.includes('Row 1'),
      `a screen's menu: its column's and row's own groups, its own delete last (${items.join(' | ')})`,
    );
    await page.keyboard.press('Escape');
  }
  // Enter on an empty cell adds a screen there, and the focus stays on the map.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert((await focusedLabel()) === 'Screen Screen B2', `Enter on an empty cell adds a screen with the focus on it (${await focusedLabel()})`);
  await page.keyboard.press('Delete');
  assert(!(await page.getByRole('button', { name: 'Screen Screen B2' }).count()), 'Delete takes it away again');
  // Enter on a screen edits it with the focus on its canvas (not lost to the page), and Tab goes through its items
  // and then on, out of the canvas: no keyboard trap.
  await page.getByRole('button', { name: 'Screen Screen B1' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '◀ Back to the map' }).waitFor();
  await page.waitForTimeout(100);
  const onCanvas = () => page.evaluate(() => !!document.activeElement?.closest('.canvas'));
  assert(await onCanvas(), 'Enter on a screen opens its editor with the focus on the canvas');
  let tabs = 0;
  while ((await onCanvas()) && tabs < 10) {
    await page.keyboard.press('Tab');
    tabs++;
  }
  assert(
    !(await onCanvas()) && (await page.evaluate(() => document.activeElement !== document.body)),
    `Tab goes through the screen's items and on to the next control (${tabs} tabs)`,
  );
  // An RPG screen's Shape ▾ has ⬚ Hotspot (a clue's doesn't), in a section of its own.
  await page.getByRole('button', { name: /◼ Shape/ }).click();
  assert((await page.locator('.shape-menu').getByRole('button', { name: '⬚ Hotspot' }).count()) === 1, 'an RPG screen’s Shape ▾ offers ⬚ Hotspot');
  await page.keyboard.press('Escape');
  // ↺ Reset background: the editor shows the screen's green, as viewers will see it, not the theme's tile color.
  await page.getByRole('button', { name: /Background ▾/ }).click();
  await page.getByRole('button', { name: '↺ Reset background' }).click();
  const bgs = await page.evaluate(() =>
    [document.querySelector('.canvas .slide'), document.querySelector('.swatch')].map((e) => getComputedStyle(e).backgroundColor),
  );
  assert(
    bgs.every((c) => c === 'rgb(47, 107, 58)'),
    `a screen with its background reset shows green in the editor, as on stage (${bgs.join(', ')})`,
  );
  await page.getByRole('button', { name: /Background ▾/ }).click();
  assert(
    (await page.getByRole('button', { name: '↺ Reset background' }).getAttribute('title')) === 'Back to the default background',
    "and its Reset doesn't say it's the theme's",
  );
  await page.getByLabel('Screen background color').press('Escape');
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  // Clearing Columns (to type another number) deletes nothing: the box shows the size again.
  await page.locator('summary', { hasText: 'Map settings' }).click();
  const cols = page.locator('label.field', { hasText: 'Columns' }).locator('input');
  const colsWas = await cols.inputValue();
  await cols.fill('');
  await cols.press('Tab');
  assert(
    (await cols.inputValue()) === colsWas && (await page.getByRole('button', { name: 'Screen Screen B1' }).count()) === 1,
    `clearing Columns keeps the map as it is (${await cols.inputValue()})`,
  );
  await page.locator('summary', { hasText: 'Map settings' }).click();
  // Alt+drag from a screen (the map full where it starts) draws a box: both screens selected, nothing moved.
  const startBox = await page.getByRole('button', { name: 'Screen Start' }).boundingBox();
  const b1Box = await page.getByRole('button', { name: 'Screen Screen B1' }).boundingBox();
  await page.keyboard.down('Alt');
  await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(b1Box.x + b1Box.width / 2, b1Box.y + b1Box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await page.waitForTimeout(150);
  const boxed = await page.locator('.grid-map .cell.screen.sel').count();
  const startAt = await page.getByRole('button', { name: 'Screen Start' }).getAttribute('data-cell');
  assert(
    boxed === 2 && startAt === '0,0' && (await page.locator('.side h4').first().innerText()) === '2 screens selected',
    `Alt+drag from a screen draws a box (${boxed} selected, Start at ${startAt})`,
  );
  // The several-selected bar: ⧉ Duplicate, then Clear selection and 🗑 Delete 2 screens together at the right end,
  // 🗑 last, red and apart, never alone on a line under ⧉ Duplicate.
  {
    const dup = await page.locator('.side').getByRole('button', { name: '⧉ Duplicate' }).boundingBox();
    const del = page.locator('.side').getByRole('button', { name: '🗑 Delete 2 screens' });
    const box = await del.boundingBox();
    const [color, gap, last] = await del.evaluate((b) => [
      getComputedStyle(b).color,
      b.getBoundingClientRect().left - b.previousElementSibling.getBoundingClientRect().right,
      [...b.closest('.row:not(.end)').querySelectorAll('button')].at(-1) === b,
    ]);
    assert(
      color === 'rgb(255, 107, 107)' && gap >= 12 && last && box.x > dup.x + dup.width + 12,
      `several screens: 🗑 last in red, apart (${gap}px), not under ⧉ Duplicate (🗑 at ${Math.round(box.x)}, ⧉ ends at ${Math.round(dup.x + dup.width)})`,
    );
  }
  await page.keyboard.press('Escape');
  // Ctrl+A on the map picks every screen (as in the slide and board editors), not the page's text.
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.keyboard.press('Control+a');
  const allScreens = await page.locator('.grid-map .cell.screen').count();
  await page.locator('.side h4', { hasText: `${allScreens} screens selected` }).waitFor();
  assert(
    allScreens > 1 &&
      (await page.locator('.grid-map .cell.screen.sel').count()) === allScreens &&
      (await page.evaluate(() => String(window.getSelection()))) === '',
    `Ctrl+A selects all ${allScreens} screens`,
  );
  await page.keyboard.press('Escape');
  // A screen's Ways out is one line, folded (where each side leads); ▸ Change… opens a box for each side.
  await page.getByRole('button', { name: 'Screen Start' }).click();
  const ways = page.locator('.side [data-ways-out]');
  const waysText = (await ways.innerText()).replace(/\s+/g, ' ').trim();
  assert(
    waysText.startsWith('Ways out:') &&
      waysText.includes('nothing there') &&
      waysText.endsWith('▸ Change…') &&
      (await page.getByLabel('East exit', { exact: true }).count()) === 0,
    `a screen's Ways out is one line, folded (${waysText})`,
  );
  await ways.getByRole('button', { name: '▸ Change…' }).click();
  assert((await page.getByLabel('East exit', { exact: true }).count()) === 1, '▸ Change… opens a box for each side');
  await ways.getByRole('button', { name: '▾ Done' }).click();
  await page.keyboard.press('Escape');
  // Put a secret Potion on the start screen.
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  // A screen has no slide tabs: 📋 Copy screen's note says where it pastes (not “by the slide tabs”), in a screen's words.
  await page.getByRole('button', { name: 'More for this screen' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: '📋 Copy screen' }).click();
  const slideCopied = (await toastsIn(page, { hasText: 'Screen copied' }).last().innerText()).trim();
  assert(
    slideCopied === 'Screen copied: on another one, right-click an empty spot › 📋 Paste over this screen',
    `on a screen, 📋 Copy screen says where to paste it (${slideCopied})`,
  );
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  assert((await page.getByRole('menu').count()) === 0, '💠 Tokens ▾ closes on a second click');
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: 'Potion' }).click();
  await page.locator('[data-hidden-in-play]').selectOption('gone');
  // And a locked gate to Screen B1 (secret too: viewers see nothing on this screen).
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: 'Potion' }).click();

  await page.getByPlaceholder('e.g. Old Man, Cave door').fill('Gate');
  await page.getByLabel('Object class').selectOption('doorway');
  // (Where it leads is a 🚪 Go to a screen in its buttons: ＋ Add where it leads makes it. By keyboard, the keys go on to
  // the picker it opens in its place.)
  await page.getByRole('button', { name: '＋ Add where it leads' }).focus();
  await page.keyboard.press('Enter');
  await until(
    () => page.getByLabel('Leads to: screen').evaluate((s) => s === document.activeElement),
    '＋ Add where it leads, pressed by keyboard, puts the focus on the screen list it opens',
  );
  // Esc puts it away, nothing picked: the button is back, with the keys (and the door still selected).
  await page.keyboard.press('Escape');
  await until(
    () => page.getByRole('button', { name: '＋ Add where it leads' }).evaluate((b) => b === document.activeElement),
    'Esc on the screen list it opened brings ＋ Add where it leads back, focused',
  );
  assert(
    (await page.getByLabel('Leads to: screen').count()) === 0 && (await page.getByPlaceholder('e.g. Old Man, Cave door').inputValue()) === 'Gate',
    'Esc put the picker away, the door still selected',
  );
  // Left open, it's put away by selecting another object: back on the door, the button again.
  await page.getByRole('button', { name: '＋ Add where it leads' }).click();
  await page.locator('.layers .row', { hasText: 'Potion' }).locator('.txt').click();
  await page.locator('.layers .row', { hasText: 'Gate' }).locator('.txt').click();
  assert(
    (await page.getByRole('button', { name: '＋ Add where it leads' }).count()) === 1 && (await page.getByLabel('Leads to: screen').count()) === 0,
    'selecting another object and the door again shows ＋ Add where it leads, not the picker left open',
  );
  // So is changing its Class away from Doorway and back.
  await page.getByRole('button', { name: '＋ Add where it leads' }).click();
  await page.getByLabel('Object class').selectOption('npc');
  await page.getByLabel('Object class').selectOption('doorway');
  assert(
    (await page.getByRole('button', { name: '＋ Add where it leads' }).count()) === 1 && (await page.getByLabel('Leads to: screen').count()) === 0,
    'its Class changed to Character and back to Doorway shows ＋ Add where it leads, not the picker left open',
  );
  await page.getByRole('button', { name: '＋ Add where it leads' }).click();
  await page.getByLabel('Leads to: screen').selectOption({ label: 'Screen B1' });
  await page.getByText('Locked (you can still open it in play)').click();
  await page.locator('[data-hidden-in-play]').selectOption('gone');
  await page.getByRole('button', { name: '🚩 Arrival' }).click();
  // A character whose 🛒 Open a shop button opens Shop 2: once that shop is deleted, the button's Shop box says so (not
  // a blank box).
  await page.getByRole('button', { name: '◼ Shape ▾' }).click();
  await page.getByRole('button', { name: '▭ Rectangle' }).click();
  await page.getByLabel('Object class').selectOption('npc');
  const objButtons = page.getByRole('list', { name: 'Buttons' });
  await objButtons.locator('[data-add-action]').click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /🛒 Open a shop/ })
    .click();
  await objButtons.getByLabel('Shop', { exact: true }).selectOption({ label: 'Shop 2' });
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  await tokensTab.click();
  await page.getByRole('button', { name: 'Delete shop' }).nth(1).click();
  await roundTabsIn(page, { hasText: 'Adventure' }).click();
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  const canvasBox = await page.locator('.canvas').boundingBox();
  await page.mouse.click(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  const shopShown = await objButtons.getByLabel('Shop', { exact: true }).locator('option:checked').innerText();
  assert(shopShown === '⚠ Deleted shop — pick another', `a character's 🛒 Open a shop button says its shop was deleted (${shopShown})`);
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: '◀ Back to the map' }).click();

  // The round's top: where players start, in plain words; the world (for carrying the adventure on) under Advanced.
  assert(await page.getByText('Players start on').isVisible(), 'the round says where players start on');
  assert((await page.getByText('Party starts at').count()) === 0, 'not “Party starts at”');
  assert(
    !(await page.getByLabel('World', { exact: true }).isVisible()) &&
      (await page.locator('summary', { hasText: '▸ Advanced: carry this adventure into another round' }).isVisible()),
    'the world picker waits under ▸ Advanced',
  );
  // A second adventure (the Mini quest template) has its own world: one line says so, and ▸ Advanced stays shut.
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Mini quest/ }).click();
  await page.locator('[data-world-own]').waitFor();
  assert(
    (await page.locator('[data-world-own]').innerText()) === 'Its own world (separate from Adventure).' &&
      !(await page.locator('details.adv').evaluate((d) => d.open)) &&
      !(await page.getByLabel('World', { exact: true }).isVisible()),
    'adding the Mini quest to a game with an adventure keeps ▸ Advanced shut: “Its own world (separate from Adventure)”',
  );
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await roundTabsIn(page, { hasText: 'Adventure' }).click();
  // A character's 🛒 Open a shop button: its Shop box makes a shop right there, named after the character, and says where
  // shops are set up.
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  await page.getByRole('button', { name: '🧙 Character' }).click();
  await page.getByPlaceholder('e.g. Old Man, Cave door').fill('Old Man');
  await objButtons.locator('[data-add-action]').click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /🛒 Open a shop/ })
    .click();
  const shopHint = objButtons.locator('[data-shop-hint]');
  assert((await shopHint.innerText()).includes('💠 Tokens & stats'), 'the Shop box says shops are set up in 💠 Tokens & stats');
  await objButtons.getByLabel('Shop', { exact: true }).selectOption({ label: '＋ New shop…' });
  const madeShop = await objButtons.getByLabel('Shop', { exact: true }).locator('option:checked').innerText();
  assert(
    madeShop === 'Old Man’s shop' && (await shopHint.innerText()).includes('Made “Old Man’s shop”, selling all 2 tokens'),
    `＋ New shop… makes one selling the tokens held like things (the Potion and the Hat), and picks it (${madeShop})`,
  );
  // The Layers list shows what an object is by its icon.
  const oldManIcon = await page.locator('.layers .row', { hasText: 'Old Man' }).locator('.ic').innerText();
  assert(oldManIcon === '🧙', `Layers shows a character with 🧙, not 🅣 (${oldManIcon})`);
  // 👹 Enemy: a character with HP and Power that viewers see, and buttons for the fight.
  await page.getByRole('button', { name: '👹 Enemy' }).click();
  assert(
    (await page.getByLabel('Object class').inputValue()) === 'npc' &&
      (await page.getByLabel('Stat name').evaluateAll((els) => els.map((e) => e.value))).join(',') === 'HP,Power',
    '👹 Enemy places a character with its own HP and Power',
  );
  assert((await page.locator('[data-action]').count()) === 2, 'with a roll and an HP −1 button for the fight');
  // Leaving for 💠 Tokens & stats and coming back opens the same screen again.
  await tokensTab.click();

  await roundTabsIn(page, { hasText: 'Adventure' }).click();
  assert(await page.getByRole('button', { name: '◀ Back to the map' }).isVisible(), 'coming back to the round opens the screen being edited');
  // (The game below has neither of them.)
  for (const name of ['Enemy', 'Old Man']) {
    await page.locator('.layers .row', { hasText: name }).locator('.txt').click();
    await page.keyboard.press('Delete');
  }
  assert((await page.locator('.layers .row', { hasText: /Enemy|Old Man/ }).count()) === 0, 'they delete again');
  await page.getByRole('button', { name: '◀ Back to the map' }).click();

  // Play it: two players, straight to the adventure.
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  playing = true;
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await page.waitForTimeout(450);
  const yes = leaveAnswer(page);
  if (await yes.isVisible()) await yes.click();
  // The round opens on its title card. The pad and the minimap don't move the party under it (nobody would see it).
  await stageBoxIn(page).locator('.title-card').waitFor();
  await page.getByRole('button', { name: 'Go East', exact: true }).click();
  await toastsIn(page, { hasText: 'Start the round first' }).waitFor();
  // One window (viewers see the panel): the minimap names only the screens viewers have been to, as their map does.
  const miniMap = page.locator('.rh .mapbox');
  const startCell0 = miniMap.locator('.cell[aria-label="Overworld · Start"]');
  const b1Cell = miniMap.locator(
    `.cell[data-col="${Number(await startCell0.getAttribute('data-col')) + 1}"][data-row="${await startCell0.getAttribute('data-row')}"]`,
  );
  const b1Label = await b1Cell.getAttribute('aria-label');
  assert(
    !(await miniMap.innerText()).includes('Screen B1') &&
      b1Label?.startsWith('Overworld · ? (not visited)') &&
      !(await b1Cell.getAttribute('title'))?.includes('B1'),
    `one window: the minimap doesn’t name Screen B1 before viewers have been there, in its words, tooltip or label (${b1Label})`,
  );
  await b1Cell.dblclick();
  assert(
    (await where()).includes('Start') && (await stageBoxIn(page).locator('.title-card').count()) === 1,
    `under the title card the pad and a double-click on the minimap don’t move the party (${await where()})`,
  );
  await page.getByRole('button', { name: 'Go East', exact: true }).click();
  await toastsIn(page, { hasText: 'Start the round first' }).waitFor();
  // Clicking it goes on (and puts the pad's hint away).
  await stageBoxIn(page).locator('.title-card').click();
  await page.locator('.rh').waitFor();
  assert((await toastsIn(page, { hasText: 'Start the round first' }).count()) === 0, 'starting the round puts the pad’s “Start the round first” away');
  assert((await where()).includes('Start'), `the party starts on the start screen (${await where()})`);
  assert((await page.locator('.rpg .avatar').count()) === 2, 'both avatars are on the stage');
  assert((await page.locator('.rpg .strip .card').count()) === 2, 'the stats strip shows every player');

  // Right-click on the stage: an avatar's menu, and the empty stage's.
  await page.locator('.rpg .avatar[data-player-id]').first().click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '📺 Show their sheet' }).click();
  await page.locator('.sheet').waitFor();
  assert(true, 'right-click an avatar: show their sheet');
  await page.keyboard.press('Escape');
  const stageBox = await page.locator('.rpg').boundingBox();
  await page.mouse.click(stageBox.x + 30, stageBox.y + 30, { button: 'right' });
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /Full map/ })
    .click();
  const fullMap = page.getByRole('dialog', { name: 'Full map' });
  await fullMap.waitFor();
  assert(true, 'right-click the stage: the full map');
  // One window: the full map names only the screens viewers have been to; a picked one they haven't keeps its name, its
  // look and its notes behind 🫣 Peek.
  const unseenCell = fullMap.locator('.cell[data-unnamed]');
  assert(
    !(await fullMap.innerText()).includes('Screen B1') && (await unseenCell.count()) >= 1,
    'one window: the full map doesn’t name Screen B1 before viewers have been there',
  );
  await unseenCell.first().click();
  const fullSide = fullMap.locator('aside');
  await fullSide.locator('[data-unseen-screen]').waitFor();
  assert(
    !(await fullSide.innerText()).includes('Screen B1') && (await fullSide.innerText()).includes('? (not visited)'),
    `picked, its card shows neither its name nor its look (${(await fullSide.innerText()).replace(/\s+/g, ' ')})`,
  );
  // A screen viewers have been to shows its look as they see it: Start's hidden Potion and Gate (and its arrival point)
  // aren't drawn, not even faded, till 🫣 Peek.
  const startCellFull = fullMap.locator('.cell[aria-label="Overworld · Start"]');
  await startCellFull.click();
  // (Its look, not an object: every object on Start is hidden, so none is drawn. `> .slide`: SlideView has its own.)
  await fullSide.locator('.preview > .slide').waitFor();
  assert(
    (await fullSide.locator('.preview .el.secret').count()) === 0 && !(await fullSide.innerText()).includes('? (not visited)'),
    `one window: a picked screen viewers have been to shows none of its hidden objects (${await fullSide.locator('.preview .el.secret').count()} drawn)`,
  );
  await unseenCell.first().click();
  await fullSide.locator('[data-unseen-screen]').waitFor();
  await fullMap.getByRole('button', { name: '🫣 Peek', exact: true }).click();
  assert(
    (await fullSide.innerText()).includes('Screen B1') && !(await fullSide.locator('[data-unseen-screen]').count()) && !(await unseenCell.count()),
    '🫣 Peek shows the names, and the picked screen’s look',
  );
  await startCellFull.click();
  assert(
    await until(async () => (await fullSide.locator('.preview .el.secret').count()) >= 1, 5000),
    '🫣 Peek shows a picked screen’s hidden objects too, faded',
  );
  await page.keyboard.press('Escape');
  await fullMap.waitFor({ state: 'detached' });
  // One window: 👁 Show on map's heading, toast and step never name a screen nobody has visited.
  await b1Cell.click({ button: 'right' });
  const b1Menu = await menuLines(page);
  assert(
    b1Menu[0] === '# ? (not visited)' && b1Menu.includes('👁 Show on map') && !b1Menu.join().includes('B1'),
    `one window: an unvisited screen’s menu is headed “? (not visited)”, with 👁 Show on map (${b1Menu.join(' | ')})`,
  );
  await page.getByRole('menu').getByRole('menuitem', { name: '👁 Show on map' }).click();
  await toastsIn(page, { hasText: 'Show ? (not visited) on the map' }).waitFor();
  assert((await b1Cell.getAttribute('class'))?.includes('discovered'), 'the minimap shades it as on viewers’ map');
  // The ⤢ Full map's side: its button works without 🫣 Peek, and never shows the name.
  await page.keyboard.press('j');
  await fullMap.waitFor();
  await fullMap.locator(`.cell[data-screen="${await b1Cell.getAttribute('data-screen')}"]`).click();
  await fullSide.locator('[data-unseen-screen]').waitFor();
  assert(
    (await fullSide.innerText()).includes('On the viewers’ map, not visited'),
    `the full map’s side says it’s on viewers’ map, not visited (${(await fullSide.innerText()).replace(/\s+/g, ' ')})`,
  );
  await fullSide.getByRole('button', { name: '🙈 Hide from map' }).click();
  await toastsIn(page, { hasText: 'Hide ? (not visited) from the map' }).waitFor();
  assert(
    (await fullSide.innerText()).includes('Not on the viewers’ map') && !(await fullMap.innerText()).includes('Screen B1'),
    'its 🙈 Hide from map takes it off again, still without its name',
  );
  await page.keyboard.press('Escape');
  await fullMap.waitFor({ state: 'detached' });
  // Text right there: the host panel asks for it, and it lands where the stage was clicked (its card opens).
  await page.mouse.click(stageBox.x + stageBox.width * 0.75, stageBox.y + stageBox.height * 0.25, { button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🔤 Text here…' }).click();
  await page.locator('.rh .ask', { hasText: 'Text to put here' }).waitFor();
  await page.locator('.rh').getByRole('textbox', { name: 'Text', exact: true }).fill('X marks the spot');
  await page.keyboard.press('Enter');
  const spot = page.getByRole('dialog', { name: 'Object: X marks the spot' });
  await spot.waitFor();
  assert(true, 'right-click 🔤 Text here… asks in the host panel, then adds the text and opens its card');
  await spot.getByRole('button', { name: '🗑 Remove' }).click();
  // The stage is a Tab stop: Shift+F10 there opens the round's own menu, or the selected player's.
  await stageBoxIn(page).locator('.rpg[tabindex="0"]').focus();
  await page.keyboard.press('Shift+F10');
  const rpgMenu = await menuLines(page);
  assert(
    rpgMenu.includes('🗺️ Full map (jump anywhere) · J') && rpgMenu.includes('🚩 Regroup · G'),
    `Shift+F10 on the stage: the round’s menu (${rpgMenu.join(' | ')})`,
  );
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+F10');
  assert((await menuLines(page))[0] === '# Player 1', 'with Player 1 selected, theirs');
  await page.keyboard.press('Escape');
  await page.keyboard.press('1');

  // Viewers (single window) never get the secret Potion or the arrival point drawn, nor a click target for them.
  assert((await page.locator('.rpg .hit').count()) === 0, 'secret objects and arrival points get no click target on the viewers’ stage');
  assert(!(await page.locator('.rpg').innerText()).toLowerCase().includes('potion'), 'the secret Potion is not drawn for viewers');
  // The arrival point is never shown to viewers: its card says so, with no Reveal button that would do nothing.
  await page
    .locator('.rh .objs')
    .getByRole('button', { name: /^Arrival point/ })
    .click();
  const arrival = page.getByRole('dialog', { name: 'Object: Arrival point' });
  await arrival.getByText('Never shown to viewers').waitFor();
  assert(
    (await arrival.getByRole('button', { name: /Show to viewers/ }).count()) === 0,
    'an arrival point’s card says it’s never shown to viewers, with no Reveal button',
  );
  await page.keyboard.press('Escape');
  await arrival.waitFor({ state: 'detached' });

  // One window (viewers see the panel): the secret Potion and Gate aren't named in Objects here, only numbered; a card
  // keeps the name and buttons behind 🫣 Peek.
  const listed = await page.locator('.rh .objs').innerText();
  assert(
    !/Potion|Gate/.test(listed) && (await page.locator('.rh .objs').getByRole('button', { name: '🙈 Hidden object 2', exact: true }).count()) === 1,
    `one window: Objects here doesn’t name the secret Potion or Gate (${listed.replace(/\s+/g, ' ')})`,
  );
  await (await objIn(page, '🙈 Hidden object 2', true)).click();
  const masked = page.getByRole('dialog', { name: 'Object: 🙈 Hidden object 2' });
  await masked.waitFor();
  assert(!(await masked.innerText()).includes('Gate') && !(await masked.innerText()).includes('Doorway'), 'its card doesn’t say what it is either');
  // Its 🫣 Peek (a toggle: its buttons are what's behind it) shows the name and buttons till the card closes.
  await masked.getByRole('button', { name: '🫣 Peek', exact: true }).click();
  // The locked gate asks first (in its card), and only goes through on the answer.
  const gate = page.getByRole('dialog', { name: 'Object: Gate' });
  const gateKind = await gate.locator('.cls').innerText();
  assert(gateKind === 'Doorway', `the card says what it is in words (${gateKind}), never a code like “npc”`);
  await gate.getByRole('button', { name: '🚪 Go through (party)' }).click();
  await gate.getByText('Gate is locked. Go through anyway?').waitFor();
  await gate.locator('[data-ask][data-ready]').waitFor();
  assert(
    await gate.locator('[data-ask]').evaluate((a) => a.contains(document.activeElement) && document.activeElement?.textContent?.trim() === 'Cancel'),
    'the locked door asks with the keys on its Cancel (no text box: Enter never goes through)',
  );
  await gate.getByRole('button', { name: 'Cancel' }).click();
  assert((await where()).includes('Start') && (await gate.locator('.ask').count()) === 0, 'a locked door asks inline; Cancel stays put');
  await gate.getByRole('button', { name: '🚪 Go through (party)' }).click();
  await page.waitForTimeout(450);
  await gate.getByRole('button', { name: '🚪 Go through', exact: true }).click();
  await page.waitForTimeout(200);
  assert((await where()).includes('Screen B1'), 'answering Go through takes the party through the locked door');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);

  // Move: the pad, then numpad and Alt keys.
  await page.getByRole('button', { name: 'Go East', exact: true }).click();
  await page.waitForTimeout(200);
  assert((await where()).includes('Screen B1'), 'the pad moves the party east');
  await page.keyboard.press('Numpad4');
  await page.waitForTimeout(200);
  assert((await where()).includes('Start'), 'numpad 4 moves west');
  await page.keyboard.press('Alt+d');
  await page.waitForTimeout(200);
  assert((await where()).includes('Screen B1'), 'Alt+D moves east');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  assert((await where()).includes('Start'), 'Ctrl+Z undoes a move');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(200);
  assert((await where()).includes('Screen B1'), 'Ctrl+Shift+Z redoes it');
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForTimeout(200);
  assert((await where()).includes('Start'), 'Alt+← moves west');

  // The full map (J): pick a screen, then move the party there; a double-click moves at once.
  await page.keyboard.press('j');
  const full = page.getByRole('dialog', { name: 'Full map' });
  await full.waitFor();
  // (One window: over the host panel under the stage, never the stage: the host's map names screens not found yet.)
  const [fb, sb] = [await full.boundingBox(), await stageBoxIn(page).boundingBox()];
  assert(
    fb.y >= sb.y + sb.height - 1,
    `one window: the full map opens over the host panel, not the stage (map at y ${Math.round(fb.y)}, the stage ends at ${Math.round(sb.y + sb.height)})`,
  );
  const [tb, xb] = [await full.locator('.modal-title').boundingBox(), await full.getByRole('button', { name: 'Close' }).boundingBox()];
  assert(
    xb.y < tb.y + tb.height && xb.x + xb.width > fb.x + fb.width - 40,
    `its ✕ stays at the top right, on the title's line (✕ at ${Math.round(xb.x)},${Math.round(xb.y)}; title at y ${Math.round(tb.y)})`,
  );
  await full.getByRole('button', { name: 'Overworld · Screen B1' }).click();
  await full.getByRole('button', { name: /^📍 Move Party here$/ }).click();
  await page.waitForTimeout(200);
  assert((await where()).includes('Screen B1'), 'the full map jumps the party to the picked screen');
  await page.getByRole('button', { name: '⤢ Full map' }).click();
  await full.getByRole('button', { name: 'Overworld · Start' }).dblclick();
  await page.waitForTimeout(200);
  assert((await where()).includes('Start') && !(await full.isVisible()), 'double-clicking a screen jumps straight there and closes the map');
  await page.keyboard.press('j');
  await full.waitFor();
  await page.keyboard.press('Escape');
  assert(!(await full.isVisible()), 'Esc closes the full map');
  // Over the panel under the stage (a 4:3 window): a picked screen's card sits beside the map, its Move in sight.
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.keyboard.press('j');
  await full.waitFor();
  await full.getByRole('button', { name: 'Overworld · Screen B1' }).click();
  const moveHere = full.getByRole('button', { name: /^📍 Move Party here$/ });
  await moveHere.waitFor();
  const moveInSight = await moveHere.evaluate((b) => {
    const r = b.getBoundingClientRect();
    return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  assert(moveInSight, 'one window at 1024×768 (the map over the panel under the stage): a picked screen’s 📍 Move Party here is in sight');
  await page.keyboard.press('Escape');
  await full.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 1500, height: 1000 });

  // Several wheels at once: the player wheel twice, spun together.
  await page.getByRole('button', { name: '🎡 Wheel' }).click();
  await page.getByRole('button', { name: '🎯 Pick a player', exact: true }).click();
  await page.getByRole('button', { name: '＋ Spin another wheel too… ▾' }).click();
  await openMenu(page).getByRole('menuitem', { name: '🎯 Pick a player' }).click();
  assert((await page.locator('.stage .many .cell').count()) === 2, 'a second wheel appears next to the first');
  if (process.env.SHOTS)
    await page.keyboard.press('j').then(async () => {
      await page.getByRole('dialog', { name: 'Full map' }).getByRole('button', { name: 'Overworld · Screen B1' }).click();
      await page.screenshot({ path: `${process.env.SHOTS}/rpg-fullmap.png` });
      await page.keyboard.press('Escape');
    });
  // The added wheel can be edited for this spin too.
  await page.getByRole('button', { name: 'Edit Pick a player for this spin' }).click();
  assert((await page.locator('.tc', { hasText: 'Spin another wheel' }).innerText()).includes('Editing Pick a player'), 'an added wheel has its own edit box');
  await page.getByRole('button', { name: 'Edit Pick a player for this spin' }).click();
  // (From the tools row: its box's Spin!; the blue button over it is Next ▶, which only puts it away.)
  assert(await flowIs(page, 'Next ▶'), 'a wheel from the tools row in an RPG round: the blue button is Next ▶');
  await stepButton(hostPanelIn(page).locator('[data-tool-controls]'), '🎡 Spin!').click();
  await page.waitForFunction(() => document.querySelectorAll('.stage .many .chip').length === 2, null, { timeout: 12000 });
  assert(true, 'both wheels land, each showing its result');
  assert((await page.locator('.tc .result').innerText()).includes(' · '), 'the host sees both results');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-wheels.png` });
  await page.keyboard.press('Escape');

  // The drawpad: draw a whole object (several strokes, a filled shape, undo), then insert it as one object.
  await page.getByRole('button', { name: '✏️ Draw' }).click();
  const pad = page.getByRole('dialog', { name: 'Draw on Start' });
  await pad.waitFor();
  const padBox = await pad.getByLabel('Drawing area').boundingBox();
  assert((await pad.locator('.pad-token').count()) === 2, 'the drawpad shows the players where they stand');
  const stroke = async (pts) => {
    await page.mouse.move(padBox.x + padBox.width * pts[0][0], padBox.y + padBox.height * pts[0][1]);
    await page.mouse.down();
    for (const [fx, fy] of pts.slice(1)) await page.mouse.move(padBox.x + padBox.width * fx, padBox.y + padBox.height * fy, { steps: 4 });
    await page.mouse.up();
  };
  await pad.getByRole('button', { name: '⬟ Filled shape' }).click();
  await stroke([
    [0.3, 0.3],
    [0.45, 0.3],
    [0.45, 0.5],
    [0.3, 0.5],
  ]);
  await pad.getByRole('button', { name: '✏️ Pen' }).click();
  await stroke([
    [0.32, 0.55],
    [0.5, 0.6],
  ]);
  await stroke([
    [0.1, 0.1],
    [0.12, 0.12],
  ]);
  await pad.getByRole('button', { name: '↶ Undo' }).click();
  // Esc asks right in the pad before throwing the drawing away (a browser dialog would show on stream); Esc again keeps it.
  await page.keyboard.press('Escape');
  const discard = pad.getByRole('group', { name: 'Discard this drawing?' });
  await discard.waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-drawpad-discard.png` });
  await page.keyboard.press('Escape');
  assert(
    (await discard.count()) === 0 && (await pad.isVisible()) && !dialogs.length,
    'Esc asks in the drawpad (no browser dialog), and Esc again goes back to drawing',
  );
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-drawpad.png` });
  await pad.getByRole('button', { name: 'Insert drawing' }).click();
  const drawn = page.getByRole('dialog', { name: 'Object: Drawing' });
  await drawn.waitFor();
  assert(!(await pad.isVisible()), 'the drawing (several strokes) is inserted as one object and its card opens');
  const img = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.rpg img')];
    return els.length;
  });
  assert(img === 0, 'it starts hidden from viewers');
  // (Its card leads with its buttons: its name and class are behind ✎ at its title's end, HOST-UX-SPEC 4.4.)
  assert((await drawn.getByLabel('Object name').count()) === 0, 'its card opens on its buttons: its name box is folded behind ✎');
  await drawn.locator('[data-object-setup-fold]').click();
  await drawn.getByLabel('Object name').fill('Lava');
  await drawn.getByLabel('Object name').press('Enter');
  await page.getByRole('dialog', { name: 'Object: Lava' }).getByLabel('Object class').selectOption('zone');
  const lava = page.getByRole('dialog', { name: 'Object: Lava' });
  // The step is named in words (Ctrl+Z says it), and Ctrl+Shift+Z makes it a zone again.
  await lava.locator('.cls', { hasText: 'Zone' }).waitFor();
  await page.keyboard.press('Control+z');
  await toastsIn(page, { hasText: /^Undid Lava: Zone$/ }).waitFor();
  await page.keyboard.press('Control+Shift+z');
  await lava.locator('.cls', { hasText: 'Zone' }).waitFor();
  await lava.getByRole('button', { name: '👁 Show to viewers' }).click();
  assert((await lava.locator('.cls').innerText()) === 'Zone', 'it can be named and made a zone (a step named in words: “Undid Lava: Zone”)');
  // Without a name, the stage calls it what it is in words, never a code like “zone”.
  await lava.getByLabel('Object name').fill('');
  await lava.getByLabel('Object name').press('Enter');
  await page.getByRole('button', { name: 'Object: Zone', exact: true }).waitFor();
  await page.getByRole('dialog', { name: 'Object: Zone' }).getByLabel('Object name').fill('Lava');
  await page.getByRole('dialog', { name: 'Object: Zone' }).getByLabel('Object name').press('Enter');
  await lava.waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-drawn.png` });
  // Drag it on the stage: it stays where it's dropped.
  const hit = page.getByRole('button', { name: 'Object: Lava' });
  const before = await hit.boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 60, before.y + before.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const after = await hit.boundingBox();
  assert(Math.abs(after.x - before.x - 60) < 6 && Math.abs(after.y - before.y - 30) < 6, 'an object can be dragged on the stage');
  // ✎ Edit opens its screen in the live editor, with the object there to move or restyle.
  await lava.getByRole('button', { name: '✎ Edit' }).click();
  const liveEd = page.getByRole('dialog', { name: /Edit Start.* live/ });
  await liveEd.waitFor();
  assert(
    (await liveEd.getByRole('button', { name: /Lava/ }).count()) > 0 || (await liveEd.innerText()).includes('Lava'),
    'the live editor has the drawn object',
  );
  assert(
    (await liveEd.innerText()).includes('One window: viewers see this editor, hidden things too.'),
    'one window: the live editor says viewers see it (not “viewers see changes as you make them”)',
  );
  // Esc is Done, after the editor's own Esc (the object it opened with is selected: that comes off first).
  for (let i = 0; i < 3 && (await liveEd.count()); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  assert(!(await liveEd.count()), 'Esc closes the live screen editor (after its own Esc steps)');
  assert(await page.getByRole('button', { name: 'Object: Lava' }).isVisible(), 'after editing it is still on the stage');
  await page.keyboard.press('Escape');

  // Both players and Lava selected (a click on an avatar, Shift+click on an object): dragging one drags them all.
  {
    const av = page.locator('.rpg .avatar[data-player-id]');
    const boxes = async () => Promise.all([av.nth(0).boundingBox(), av.nth(1).boundingBox(), hit.boundingBox()]);
    const moved = (a, b) => a.map((r, i) => [Math.round(b[i].x - r.x), Math.round(b[i].y - r.y)]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await av.nth(0).click();
    await av.nth(1).click();
    await hit.click({ modifiers: ['Shift'] });
    assert(!(await page.getByRole('dialog', { name: 'Object: Lava' }).count()), 'Shift+click on an object selects it (no card)');
    // (Lava's button: on the Objects here line, or in the list “＋N more ▾” opens when it's folded there.)
    const inList = () => objIn(page, /^Lava/);
    const selLine = page.locator('.rh [data-rpg-sel]');
    assert(
      (await (await inList()).getAttribute('aria-pressed')) === 'true' &&
        (await selLine.innerText()).includes('Selected: 2 players · 1 object') &&
        ((await selLine.locator('.words').getAttribute('title')) ?? '').startsWith('Player 1, Player 2 · Lava'),
      `the host panel’s list shows it selected, and the RPG box’s one line counts what is, its tooltip naming them (${await selLine.innerText()})`,
    );
    // Hovering it on the stage only outlines it: no button colour over it (viewers see this stage in one window).
    await hit.hover();
    assert((await hit.evaluate((e) => getComputedStyle(e).backgroundColor)) === 'rgba(0, 0, 0, 0)', 'hovering an object doesn’t cover it');
    // Shift+click in the list takes it out of the selection, and puts it back (no card either).
    await (await inList()).click({ modifiers: ['Shift'] });
    assert((await (await inList()).getAttribute('aria-pressed')) === 'false', 'Shift+click in the list takes it out of the selection');
    await (await inList()).click({ modifiers: ['Shift'] });
    assert(
      (await (await inList()).getAttribute('aria-pressed')) === 'true' && !(await page.getByRole('dialog', { name: 'Object: Lava' }).count()),
      '…and back in, without opening its card',
    );
    const start = await boxes();
    await dragBy(page, av.nth(0), { x: start[0].x + start[0].width / 2 - 70, y: start[0].y + start[0].height / 2 - 40 });
    await page.waitForTimeout(350);
    const d = moved(start, await boxes());
    const same = d.every(([x, y]) => Math.abs(x - d[0][0]) <= 2 && Math.abs(y - d[0][1]) <= 2);
    assert(same && Math.abs(d[0][0]) > 10 && Math.abs(d[0][1]) > 10, `the selected players and object move together by the same amount (${JSON.stringify(d)})`);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(350);
    assert((await toast()).includes('Undid Move Player 1, Player 2 & Lava'), `one step moved them all (${await toast()})`);
    const back = moved(start, await boxes());
    assert(
      back.every(([x, y]) => Math.abs(x) <= 2 && Math.abs(y) <= 2),
      `one Ctrl+Z puts them all back (${JSON.stringify(back)})`,
    );
    // One Esc clears the players and the object selected at once (↩ Select them again in the line instead). An avatar
    // that isn't selected drags on its own, even with other things selected.
    await page.keyboard.press('Escape');
    await selLine.getByRole('button', { name: '↩ Select them again' }).waitFor();
    assert(
      !(await selLine.innerText()).includes('Selected:') && (await (await inList()).getAttribute('aria-pressed')) === 'false',
      'one Esc clears the players and the objects selected',
    );
    await av.nth(0).click();
    await hit.click({ modifiers: ['Shift'] });
    const start2 = await boxes();
    await dragBy(page, av.nth(1), { x: start2[1].x + start2[1].width / 2 - 70, y: start2[1].y + start2[1].height / 2 - 40 });
    await page.waitForTimeout(350);
    const d2 = moved(start2, await boxes());
    assert(
      Math.abs(d2[1][0]) > 10 && d2[0].every((v) => Math.abs(v) <= 2) && d2[2].every((v) => Math.abs(v) <= 2),
      `an unselected avatar dragged moves on its own (${JSON.stringify(d2)})`,
    );
    await page.keyboard.press('Control+z');
    // Nothing selected again for what follows.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }

  // The players' tokens and stats are in 👥 Players, under their rows: 👥 by a name in the RPG box opens it at theirs,
  // and Esc closes it (the round's keys wait while it's open).
  const cardsDlg = page.getByRole('dialog', { name: 'Players' });
  const firstCard = cardsDlg.getByRole('group', { name: "Player 1's card" });
  const secondCard = cardsDlg.getByRole('group', { name: "Player 2's card" });
  const openCards = async () => {
    if (!(await cardsDlg.count())) await openSheet(page, 'Player 1');
    await firstCard.waitFor();
  };
  const closeCards = async () => {
    for (let i = 0; i < 3 && (await cardsDlg.count()); i++) await page.keyboard.press('Escape');
    await cardsDlg.waitFor({ state: 'detached' });
  };
  /** A card's token chips' words (👥 Players opened for them, then closed). */
  const tokensOf = async (/** @type {import('playwright-core').Locator} */ card) => {
    await openCards();
    const t = (await card.locator('[data-token]').allInnerTexts()).join();
    await closeCards();
    return t;
  };
  /** The menu a token's line opens (HOST-UX-SPEC 4.4), then one of its items. */
  const chipMenu = async (/** @type {import('playwright-core').Locator} */ card, token, item) => {
    await card.locator('[data-token-line]', { hasText: token }).locator('.ln:not(.spend)').click();
    await page.getByRole('menu').getByRole('menuitem', { name: item }).click();
  };
  // Give Player 1 the hat and wear it (its chip's ▾ › Wear): it shows on their avatar.
  await openCards();
  await firstCard.getByLabel('Give Player 1 a token').selectOption({ label: 'Hat' });
  await chipMenu(firstCard, 'Hat', 'Wear');
  await page.locator('.rpg .avatar .gear img').first().waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-hat-stage.png` });
  assert(true, 'a worn hat shows on the avatar on stage');
  // A token made up on the spot, for this show: the card asks for its name.
  await firstCard.getByLabel('Give Player 1 a token').selectOption({ label: '＋ New token…' });
  await firstCard.getByRole('textbox', { name: 'Name', exact: true }).fill('Rubber duck');
  await page.keyboard.press('Enter');
  assert(
    await until(async () => (await firstCard.locator('[data-token]').allInnerTexts()).join().includes('Rubber duck')),
    '＋ New token… opens the New token box in the card, then gives one',
  );
  await closeCards();

  // The Objects here line lists it by its number in one window (never its name), with its own 👁 (🙈 Hidden here's,
  // HOST-UX-SPEC 4.2); Q (👁 Show next) shows it, Ctrl+Z hides it again.
  const hereRow = hostPanelIn(page).locator('.rh [data-objects-line]');
  await hereRow.waitFor();
  const hereSays = async () => (await hereRow.innerText()).replace(/\s+/g, ' ');
  const eyes = async () => (await hereRow.locator('[data-hidden-object]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).join(' | ');
  assert(
    (await hereSays()).includes('🙈 Hidden object 1') && !/potion/i.test(await hereSays()) && (await eyes()).includes('Show 🙈 Hidden object 1 to viewers'),
    `the line lists the screen's hidden object by its number, with its 👁 (${await hereSays()} · ${await eyes()})`,
  );
  await page.locator('body').press('q');
  await until(async () => (await eyes()).includes('Hide Potion again'), 'Q showed it: the line names it now, its 🙈 hides it again');
  await page.keyboard.press('Control+z');
  await until(async () => (await eyes()).includes('Show 🙈 Hidden object 1 to viewers') && !(await eyes()).includes('Potion'), 'Ctrl+Z hid it again');
  // The secret Potion is in the host's list (numbered, in one window): reveal it, then pick it up.
  await (await objIn(page, '🙈 Hidden object 1', true)).click();
  await page.getByRole('dialog', { name: 'Object: 🙈 Hidden object 1' }).getByRole('button', { name: '👁 Show to viewers' }).click();
  const card = page.getByRole('dialog', { name: 'Object: Potion' });
  await card.waitFor();
  await page.locator('.rpg .hit').first().waitFor();
  // (The screen's words, not the stats strip's: a new token shows there, so Player 1's Potion will too.)
  const onScreen = () =>
    page.locator('.rpg').evaluate((el) => {
      const copy = /** @type {HTMLElement} */ (el.cloneNode(true));
      for (const s of copy.querySelectorAll('.strip')) s.remove();
      return (copy.textContent ?? '').toLowerCase();
    });
  assert((await onScreen()).includes('potion'), 'revealed, viewers see the Potion');
  await card.locator('.who').getByRole('button').first().click();
  await card.getByRole('button', { name: /picks up Potion$/ }).click();
  assert(!(await onScreen()).includes('potion'), 'and it is gone from the screen');
  assert((await tokensOf(firstCard)).includes('Potion'), 'picking it up gives the player the token');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  assert(!(await tokensOf(firstCard)).includes('Potion'), 'undo gives it back to the screen');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(200);
  assert((await tokensOf(firstCard)).includes('Potion'), 'redo picks it up again');

  // Stats: HP down one.
  await openCards();
  await chipMenu(firstCard, 'HP', '− 1');
  assert(await until(async () => (await firstCard.locator('[data-token-line]', { hasText: 'HP' }).innerText()).includes('HP ×9')), 'HP − takes one off');
  assert((await page.locator('.rpg .strip').first().innerText()).includes('HP 9'), 'the stats strip shows the new HP');
  // Score and actions share Ctrl+Z, newest first: an award, then undo takes the award back, then the HP.
  await closeCards();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await openCards();
  assert((await firstCard.locator('[data-token-line]', { hasText: 'HP' }).innerText()).includes('HP ×10'), 'undo puts the HP back');
  await closeCards();

  // Map and cover.
  const saidNow = (re) => page.waitForFunction((src) => new RegExp(src).test(document.getElementById('live-region')?.dataset.said ?? ''), re.source);
  await page.keyboard.press('v');
  await page.locator('.rpg .map-ov').waitFor();
  await saidNow(/Map on stream/);
  assert(true, 'V shows the map to viewers, and says so');
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  assert(!(await page.locator('.rpg .map-ov').count()), 'V again takes the map off the screen');
  await saidNow(/Map off stream/);
  assert(true, 'and says so');
  await page.keyboard.press('b');
  await page.locator('.cover').waitFor();
  assert(true, 'B covers the screen');
  await page.keyboard.press('b');

  // Improvising: typed text starts hidden; a new look; a new screen to the south; keep it in the game.
  await page.getByRole('button', { name: '＋ Text' }).click();
  await page.locator('.rh').getByRole('textbox', { name: 'Text', exact: true }).fill('Beware of the goose');
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '＋ Add text' }).click();
  await page.getByRole('dialog', { name: 'Object: Beware of the goose' }).waitFor();
  assert(!(await page.locator('.rpg').innerText()).toLowerCase().includes('goose'), 'typed text is added hidden from viewers, and its card opens');
  await page.keyboard.press('Escape');
  await page
    .locator('.rh .objs')
    .getByRole('button', { name: /^Beware of the goose/ })
    .waitFor();
  await page.getByLabel('Look').selectOption('+');
  assert((await page.getByRole('textbox', { name: 'Look name' }).inputValue()) === 'New look', 'a new look asks for its name (New look to start with)');
  await page.getByRole('textbox', { name: 'Look name' }).press('Enter');
  await page.getByRole('dialog', { name: /Edit Start \(New look\) live/ }).waitFor();
  assert(true, 'a new look opens in the live editor');
  await page.getByRole('button', { name: 'Done' }).click();
  assert((await page.getByLabel('Look').locator('option:checked').innerText()).includes('New look'), 'the screen now shows the new look');
  // (Its text by its hook: the box may have folded the line away.)
  const lastStep = async () => ((await page.locator('.rh [data-last]').textContent()) ?? '').trim();
  await page.getByLabel('Look').selectOption('');
  assert((await lastStep()) === 'Last: Start: original look', `going back to the original look is a step named so (${await lastStep()})`);
  await page.keyboard.press('Control+z');
  assert((await page.getByLabel('Look').locator('option:checked').innerText()).includes('New look'), 'Ctrl+Z puts the new look back on');
  await page.getByLabel('Add a screen').selectOption('s');
  await page.locator('.rh .ask', { hasText: 'Name of the new screen' }).waitFor();
  assert((await page.getByRole('textbox', { name: 'Screen name' }).inputValue()) === 'New south of Start', 'a new screen asks for its name');
  await page.getByRole('textbox', { name: 'Screen name' }).press('Enter');
  await page.getByRole('dialog', { name: /Edit New south of Start live/ }).waitFor();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.keyboard.press('Control+z');
  assert(await page.getByRole('button', { name: 'Go South', exact: true }).isDisabled(), 'Ctrl+Z takes a screen added live away again');
  await page.keyboard.press('Control+Shift+z');
  await page.getByRole('button', { name: 'Go South', exact: true }).click();
  await page.waitForTimeout(200);
  assert((await where()).includes('New south of Start'), 'a screen added live can be walked to');
  await page.getByRole('button', { name: '💾 Keep for next time' }).click();
  await page.getByText('Kept “New south of Start” in the game').waitFor();
  assert(true, 'Keep for next time copies it to the editor');

  // A shop from the Shop menu: buy, then sell back.
  await page.getByRole('button', { name: '🛒 Shop… ▾' }).click();
  await openMenu(page).getByRole('menuitem').first().click();
  await page.locator('.shop').waitFor();
  // (Nobody selected, no turns: the shop's box asks who's buying first, HOST-UX-SPEC 4.3. Player 1 is.)
  await page.locator('[data-buyer-ask]').waitFor();
  await page.locator('[data-tool-controls] .chip[data-player-id]').first().click();
  const shopTc = page.locator('.tc', { hasText: 'Buyer:' });
  // A right-click on a ware on the stage: 🛒 Buy for each player, then 📦 Change the stock… (asked in the shop's box).
  await page.locator('.shop [data-ware]').first().click({ button: 'right' });
  const wareLines = await menuLines(page);
  assert(
    wareLines[0].startsWith('# ') &&
      wareLines.filter((l) => l.startsWith('🛒 Buy for ')).length === (await page.locator('.rpg .strip .card').count()) &&
      wareLines.at(-1) === '📦 Change the stock…',
    `a ware's menu in the shop on the stage: 🛒 Buy for each player, then 📦 Change the stock… (${wareLines.join(' | ')})`,
  );
  await openMenu(page).getByRole('menuitem', { name: '📦 Change the stock…' }).click();
  await shopTc.getByRole('spinbutton', { name: 'Stock left' }).waitFor();
  await answerAsk(shopTc.getByRole('group', { name: /How many .+ left\?/ }).getByRole('button', { name: 'Cancel' }));
  await shopTc.getByRole('spinbutton', { name: 'Stock left' }).waitFor({ state: 'detached' });
  /** How many Potions Player 1 holds (its line's count, "Potion ×2"; no line: none). */
  const potions = async () => {
    const open = !!(await cardsDlg.count());
    await openCards();
    const line = firstCard.locator('[data-token-line]', { hasText: 'Potion' });
    const n = (await line.count()) ? Number(/×(\d+)/.exec(await line.innerText())?.[1] ?? 0) : 0;
    if (!open) await closeCards();
    return n;
  };
  await shopTc.getByRole('button', { name: /^Potion ·/ }).click();
  await shopTc.getByText('Short by 🪙1 for Potion.').waitFor();
  assert(true, 'short of gold, the host is asked');
  // The row follows the buyer's gold: with enough it goes, and Ctrl+Z (taking the gold back) brings it back.
  await openCards();
  await chipMenu(firstCard, 'Gold', '＋ 1');
  await closeCards();
  await shopTc.getByText(/^Short by/).waitFor({ state: 'detached' });
  assert(true, 'with the gold to pay, the host is no longer told they are short');
  await page.keyboard.press('Control+z');
  await shopTc.getByText('Short by 🪙1 for Potion.').waitFor();
  assert(true, 'Ctrl+Z takes the gold back and the row says so again');
  // Asked in the panel's way: Cancel first, Sell anyway (the buyer below zero) last.
  const shortAsk = shopTc.getByRole('group', { name: 'Short by 🪙1 for Potion.' });
  const answers = (await shortAsk.getByRole('button').allInnerTexts()).map((t) => t.trim()).join(' | ');
  assert(answers === 'Cancel | Give it free | Other price… | Sell anyway', `short of gold: Cancel first, Sell anyway last (${answers})`);
  // Other price… at a price still too much: the row says the gap at that price, and Sell anyway charges that price.
  const priceBox = shopTc.getByRole('spinbutton', { name: 'Price' });
  await answerAsk(shopTc.getByRole('button', { name: 'Other price…' }));
  await priceBox.fill('2');
  await priceBox.press('Enter');
  await shopTc.getByText('Short by 🪙2 for Potion.').waitFor();
  await answerAsk(shopTc.getByRole('button', { name: 'Other price…' }));
  assert((await priceBox.inputValue()) === '2', `Other price… again starts at the price typed (${await priceBox.inputValue()})`);
  await shopTc.getByRole('button', { name: 'Cancel' }).click();
  await answerAsk(shopTc.getByRole('button', { name: 'Sell anyway' }));
  assert((await potions()) === 2, 'selling anyway gives the buyer one');
  assert((await shopTc.innerText()).includes('Player 1 🪙-2'), `and their gold goes below zero, by the price typed (${await shopTc.innerText()})`);
  await shopTc
    .getByRole('button', { name: /^Potion( ×\d+)? →/ })
    .first()
    .click();
  assert((await potions()) === 1, 'selling back takes one away');
  // Click a ware on the stage to buy it; short of gold, the host picks what happens.
  assert((await page.locator('.stage .shop .who').innerText()).includes('Player 1'), 'the stage shows who is shopping');
  await page.locator('.stage').getByRole('button', { name: 'Buy Potion' }).click();
  await shopTc.getByText(/Short by .* for Potion/).waitFor();
  await answerAsk(shopTc.getByRole('button', { name: 'Give it free' }));
  assert((await potions()) === 2, 'clicking a ware on the stage buys it');
  assert(await page.locator('.stage .shop').isVisible(), 'clicking the shop keeps it open');
  await shopTc.getByRole('button', { name: '✕ Close shop' }).click();
  await page.locator('.stage .shop').waitFor({ state: 'detached' });
  assert(true, '✕ Close shop closes it');
  // Moving the party on closes a shop left up on stream (Ctrl+Z takes the step back).
  await page.getByRole('button', { name: '🛒 Shop… ▾' }).click();
  await openMenu(page).getByRole('menuitem').first().click();
  await page.locator('.stage .shop').waitFor();
  await page.getByRole('button', { name: 'Go North', exact: true }).click();
  await page.locator('.rh .where', { hasText: / · Start$/ }).waitFor();
  await page.locator('.stage .shop').waitFor({ state: 'detached' });
  assert(true, 'moving the party on closes the shop on stream');
  await page.keyboard.press('Control+z');
  await page.locator('.rh .where', { hasText: 'New south of Start' }).waitFor();
  // Give one of the two Potions (its chip's ▾ › Give to Player 2…, asking how many: 1 to start with).
  await openCards();
  await chipMenu(firstCard, 'Potion', 'Give to Player 2…');
  await page.waitForTimeout(450);
  await firstCard.locator('.ia').getByRole('button', { name: 'Give', exact: true }).click();
  const p2Potion = secondCard.locator('[data-token]', { hasText: 'Potion' });
  assert((await potions()) === 1 && (await p2Potion.count()) === 1, 'Give to… gives one');
  // − on their only Potion: its line goes from their card, and the keys aren't left on "＋ Give a token…" (an arrow key there
  // would give them a token); Ctrl+Z (👥 Players closed) brings it back.
  await chipMenu(secondCard, 'Potion', '− 1');
  await p2Potion.waitFor({ state: 'detached' });
  assert(!(await page.evaluate(() => !!document.activeElement?.matches('select'))), 'after − on a player’s last Potion, no list has the keys');
  const p2Chips = await secondCard.locator('[data-token]').count();
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  assert((await secondCard.locator('[data-token]').count()) === p2Chips, '…so ↑ gives them nothing from ＋ Give a token…');
  await closeCards();
  await page.keyboard.press('Control+z');
  assert((await tokensOf(secondCard)).includes('Potion'), '− on a player’s only Potion takes it, and Ctrl+Z gives it back');

  // The player sheet: Shift+I (I opens 👥 Players).
  await page.keyboard.press('Shift+I');
  await page.locator('.sheet').waitFor();
  assert((await page.locator('.sheet').innerText()).includes('Potion'), 'Shift+I shows a player sheet with their tokens');
  await saidNow(/’s sheet on screen/);
  assert(true, `and says whose (“${await page.evaluate(() => document.getElementById('live-region').dataset.said)}”)`);
  await page.keyboard.press('Escape');

  // ▶ Spend 1 (its chip's ▾): it does what spending one does at once, never asking (Ctrl+Z is the way back).
  await openCards();
  const hpOf = async () => /HP ×(-?\d+)/.exec(await firstCard.locator('[data-token-line]', { hasText: 'HP' }).innerText())?.[1];
  const hp = await hpOf();
  await chipMenu(firstCard, 'Potion', '▶ Spend 1');
  await until(async () => (await hpOf()) === String(Number(hp) - 1) && (await potions()) === 0, { what: 'the Potion spent' });
  assert(!(await firstCard.locator('.ia').count()), '▶ Spend never asks: it does what spending one does and takes the Potion');
  await closeCards();

  // Dragging things where they go. An avatar dropped on another screen of the minimap goes there on its own.
  const avatars = page.locator('.rpg .avatar[data-player-id]');
  const parties = () => page.locator('.rh .party').allInnerTexts();
  await dragBy(page, avatars.first(), page.locator('.rh .mapbox .cell[aria-label="Overworld · Start"]'));
  assert((await where()).includes('Start') && (await parties()).length === 2, 'an avatar dropped on a screen of the minimap goes there, a party of their own');
  // Its party's menu renames it; Player 2's card on the stats strip dropped on it joins it.
  await page.locator('.rh .party.on').click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '✎ Rename' }).click();
  await page.getByRole('textbox', { name: 'Party name' }).fill('Heroes');
  await page.keyboard.press('Enter');
  await dragBy(page, page.locator('.rpg .strip .card').nth(1), page.locator('.rh .party', { hasText: 'Heroes' }));
  assert((await parties()).join() === 'Heroes (2)', `a party can be renamed, and a player's card dropped on it joins it (${await parties()})`);
  // The player menu, on their card on the stats strip: hide their avatar, then bring it back.
  await page.locator('.rpg .strip .card').first().click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🫥 Hide their avatar' }).click();
  assert((await avatars.count()) === 1, 'the stats strip gives the player’s menu: hide their avatar');
  await page.locator('.rpg .strip .card').first().click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🫥 Show their avatar' }).click();
  assert((await avatars.count()) === 2, '…and show it again');
  // A token's chip dragged onto another player's card (in 👥 Players) gives them one (scrolled into view: the window
  // scrolls).
  await openCards();
  await secondCard.scrollIntoViewIfNeeded();
  await dragBy(page, firstCard.locator('[data-token]', { hasText: 'Rubber duck' }).locator('.ln:not(.spend)'), secondCard.locator('.line .end'));
  // (A token made up for the show has a line only while held: Player 1's goes once their one is given away, and Player
  // 2's comes. No line: 0.)
  /** A card's Rubber duck count, as its line says it ("Rubber duck ×1"; no line: none). */
  const duck = async (/** @type {import('playwright-core').Locator} */ card) => {
    const line = card.locator('[data-token-line]', { hasText: 'Rubber duck' });
    return (await line.count()) ? (/×(\d+)/.exec(await line.innerText())?.[1] ?? '?') : '0';
  };
  const ducks = async () => [await duck(firstCard), await duck(secondCard)];
  assert(
    await until(async () => (await ducks()).join() === '0,1'),
    `a token’s line dragged onto another player’s card gives them one (${(await ducks()).join(' → ')})`,
  );

  await closeCards();
  // Delete takes off the object whose card is open (Ctrl+Z brings it back); the host panel's list has their menu too.
  await (await objIn(page, /^Lava/)).click();
  await page.getByRole('dialog', { name: 'Object: Lava' }).waitFor();
  await page.keyboard.press('Delete');
  assert(
    !(await page.getByRole('dialog', { name: 'Object: Lava' }).count()) && (await toastsIn(page).innerText()) === 'Removed Lava · Ctrl+Z brings it back',
    'Delete takes the object whose card is open off the screen',
  );
  await page.keyboard.press('Control+z');
  await (await objIn(page, /^Lava/)).click({ button: 'right' });
  await page.getByRole('menu').getByRole('menuitem', { name: '🗂 Open its card' }).click();
  await page.getByRole('dialog', { name: 'Object: Lava' }).waitFor();
  assert(true, 'Ctrl+Z brings it back, and its right-click menu in the list opens its card');
  await page.keyboard.press('Escape');
  // Dragged off the east edge, an avatar walks through to the screen that way; a double-click on the minimap moves the party.
  const stageNow = await page.locator('.rpg').boundingBox();
  await dragBy(page, avatars.first(), { x: stageNow.x + stageNow.width + 40, y: stageNow.y + stageNow.height / 2 });
  assert((await where()).includes('Screen B1'), 'an avatar dragged off the east edge walks through to the screen there');
  // Picking a screen on the minimap leaves the map as it was, so both clicks of a double-click land on the same screen.
  const startCell = page.locator('.rh .mapbox .cell[aria-label="Overworld · Start"]');
  const cellBefore = JSON.stringify(await startCell.boundingBox());
  await startCell.click();
  assert(JSON.stringify(await startCell.boundingBox()) === cellBefore, 'picking a screen on the minimap leaves the map where it was');
  await page.waitForTimeout(450);
  await startCell.dblclick();
  await page.waitForTimeout(250);
  assert((await where()).includes('Start'), 'a double-click on the minimap moves the party there');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg-direct.png` });
  assert(!dialogs.length, 'no browser dialog showed during the game' + (dialogs.length ? `: ${dialogs.join('; ')}` : ''));

  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rpg.png` });

  // SLIDES-10: on a 1280-wide laptop, a screen opened with the page scrolled down to the map never shows the round's
  // title cut in half (back to the top when the screen fits, else its toolbar just under the header), and Background ▾
  // sits with ▶ Preview at the right (the add buttons wrap instead).
  for (const height of [720, 600]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[1280 screen] ${e.message}`));
    await p.goto(pathToFileURL(file).href);
    await p
      .getByRole('button', { name: /Try a sample game/ })
      .first()
      .click();
    await roundTabsIn(p, { hasText: 'Adventure' }).click();
    // (Map settings unfolded, so the map is further down the page.)
    await p.locator('summary', { hasText: 'Map settings' }).click();
    const scrolled = await p.locator('main').evaluate((m) => ((m.scrollTop = 220), m.scrollTop));
    assert(scrolled > 50, `the page scrolled down to the map (${scrolled}px)`);
    await p.getByRole('button', { name: 'Screen Village' }).dblclick();
    await p.locator('.screen-edit .toolbar').waitFor();
    await p.waitForTimeout(300);
    const at = await p.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const tb = document.querySelector('.screen-edit .toolbar');
      const top = box(document.querySelector('main')).top;
      const btn = (t) => [...tb.querySelectorAll('button')].find((b) => b.textContent.includes(t));
      return {
        title: Math.round(box(document.querySelector('main h2')).top - top),
        toolbar: Math.round(box(tb).top - top),
        bgRight: !!btn('Background')?.closest('.right'),
        bgY: Math.round(box(btn('Background')).top),
        previewY: Math.round(box(btn('Preview')).top),
        textY: Math.round(box(btn('Text')).top),
      };
    });
    assert(
      at.title >= 0 || (at.toolbar >= 0 && at.toolbar <= 4),
      `1280×${height}: the round's title is whole, or the toolbar is just under the header (${JSON.stringify(at)})`,
    );
    assert(at.bgRight && at.bgY === at.previewY && at.bgY === at.textY, `1280×${height}: Background ▾ sits beside ▶ Preview on the toolbar's first line`);
    await ctx.close();
  }
  assert(!errors.length, 'no page errors' + (errors.length ? `: ${errors.join('; ')}` : ''));

  await bigWorld();
  await boxSelect();
  await hiddenLooks();
  await screenButton();
  await doorWays();
  await scoreCards();
  await turnsTaken();
  await handGives();
  assert(!errors.length, 'no page errors with hidden objects' + (errors.length ? `: ${errors.join('; ')}` : ''));
  assert(!/Pot pile|points nowhere/.test(bigWorldChecklist), `the big world's checklist doesn't flag the pile of the game's own token (${bigWorldChecklist})`);
  console.log('rpg: all passed');
} catch (e) {
  await failureShots('rpg', page);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
