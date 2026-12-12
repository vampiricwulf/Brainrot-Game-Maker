// @ts-check
// The players in one place (docs/HOST-UX-SPEC.md Package 4), in the built app:
// 1. Chips (4.2): a board game and an adventure have Jeopardy's player chips (no "Players:" line): one window at
//    1280×800, the board game's under the status line with its box right under them, the adventure's first in its
//    box's right half; a click selects, a right-click opens the player's menu, whose turn it is wears the ★ (read out as
//    their turn). The stage keeps the Jeopardy board's size. With the audience window the column has them two to a row;
//    eight players in one window: two rows in sight, the rest scroll in their own box.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  confirmStrip,
  failureShots,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  menuLines,
  openGameFile,
  openMenu,
  resultsPath,
  roundNavIn,
  section,
  sleep,
  stageBoxIn,
  statusLineIn,
  until,
} from './helpers.mjs';

const file = appFile();

const NAMES = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'];
const COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c'];
const space = (id, name, x, y, next, more = {}) => ({ id, name, x, y, color: '#4363d8', next, ...more });
/** An object on the adventure's screen: a box with a name, of a kind (and a button list when it has one). */
const thing = (id, name, x, role) => ({
  id,
  name,
  kind: 'shape',
  shape: 'rect',
  x,
  y: 500,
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
const clue = (q, a) => ({
  id: `c_${q}`,
  value: null,
  type: 'standard',
  questionSlide: { background: { color: '#123' }, elements: [] },
  answerSlide: { background: { color: '#123' }, elements: [] },
  hostNotes: `${q} / ${a}`,
});

/** A Jeopardy board, an adventure that takes turns (a Chest) and a board game, for `n` players. */
function game(n) {
  return {
    id: 'g_chips',
    version: 2,
    title: 'Chips',
    settings: { currencySymbol: '$', roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' }, maxPlayers: 8 },
    players: NAMES.slice(0, n).map((name, i) => ({ id: `p${i + 1}`, name, color: COLORS[i] })),
    rounds: [
      { id: 'r_board', name: 'Round 1', mode: 'board', values: [100], categories: [{ id: 'cat1', name: 'Things', clues: [clue('Q1', 'A1')] }] },
      { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1', turns: true },
      {
        id: 'r_bg',
        name: 'Board game',
        mode: 'boardgame',
        slide: { background: { color: '#1d5e3a' }, elements: [] },
        spaces: [space('b0', 'Start', 300, 300, ['b1']), space('b1', 'Middle', 900, 300, ['b2']), space('b2', 'Finish', 1500, 300, [])],
        mover: { kind: 'dice', dice: 'dp1' },
      },
    ],
    media: [],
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
                id: 'sc0',
                name: 'Field',
                col: 0,
                row: 0,
                slide: {
                  background: { color: '#553322' },
                  elements: [thing('o_chest', 'Chest', 100, { class: 'interactable', actions: [{ id: 'a_pot', do: 'score', amount: 50, who: 'ask' }] })],
                },
              },
            ],
            visibility: 'discovered',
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
}

const browser = await launchChromium();
const errors = [];
/** @param {import('playwright-core').Locator} l */
const box = async (l) => {
  const b = await l.boundingBox();
  return b && { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
};

/**
 * The game for `n` players, opened and started at `w`×`h`, in one window or with the audience window.
 * @param {number} n
 * @param {number} w
 * @param {number} h
 * @param {boolean} dual
 */
async function start(n, w, h, dual) {
  const gameFile = resultsPath(`hostchips-${n}.json`);
  writeFileSync(gameFile, JSON.stringify(game(n)));
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${n} ${w}×${h}] ${e.message}`));
  page.on('dialog', (d) => (errors.push(`dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameFile);
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  if (dual) await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  else await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await hostPanelIn(page).waitFor();
  return { ctx, page };
}

/**
 * The next round, through the leave-round question.
 * @param {import('playwright-core').Page} page
 * @param {string} name
 */
async function nextRound(page, name) {
  await sleep(450);
  await roundNavIn(page).locator('button', { hasText: '▶' }).click();
  await confirmStrip(page).waitFor();
  await sleep(450);
  await leaveAnswer(page).click();
  await statusLineIn(page, { hasText: name }).waitFor();
  await sleep(400);
}

/**
 * Every chip whole and inside the panel's chips box (and the window), and the chips box itself in the window.
 * @param {import('playwright-core').Page} page
 * @param {string} where
 */
async function chipsWhole(page, where) {
  return page.evaluate((where) => {
    const boxEl = document.querySelector(`${where} [data-host-players]`);
    if (!boxEl) return 'no chips box';
    const b = boxEl.getBoundingClientRect();
    const bad = [];
    for (const c of boxEl.querySelectorAll('[data-player-row]')) {
      const r = c.getBoundingClientRect();
      if (r.top < b.top - 3 || r.bottom > b.bottom + 3 || r.left < b.left - 3 || r.right > b.right + 3 || r.bottom > innerHeight)
        bad.push(c.getAttribute('aria-label'));
    }
    return bad.join(', ');
  }, where);
}

try {
  section('1. A board game and an adventure have the player chips (one window, 1280×800)');
  {
    const { ctx, page } = await start(4, 1280, 800, false);
    const stageOnBoard = await box(stageBoxIn(page));
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    assert(
      (await hostPanelIn(page).locator('[data-rpg-players], [data-board-players]').count()) === 0 &&
        (await hostPanelIn(page).locator('[data-host-players]').count()) === 1 &&
        (await rpgChips.evaluate((c) => c.parentElement?.firstElementChild === c)),
      'the adventure: no Players line; the chips are the first thing in its box’s right half',
    );
    assert((await chipsWhole(page, '.rh')) === '', `the adventure’s chips are whole and in sight (${await chipsWhole(page, '.rh')})`);
    const pad = await box(hostPanelIn(page).locator('.rh .pad'));
    assert(pad && pad.y + pad.h <= (await box(hostPanelIn(page).locator('[data-tools-row]')))?.y, 'its pad is whole, above the tools row');
    assert(JSON.stringify(await box(stageBoxIn(page))) === JSON.stringify(stageOnBoard), 'the stage keeps the board’s size and place');
    // Whose turn it is wears the ★, read out as theirs; N passes it on.
    const turnChip = rpgChips.locator('[data-turn]');
    const starSays = () => turnChip.locator('.sel').evaluate((s) => getComputedStyle(s, '::after').content);
    assert(
      (await turnChip.getAttribute('aria-label')) === 'Ann' && (await starSays()).includes('their turn'),
      `Ann’s chip wears the ★, read out as “their turn” (${await starSays()})`,
    );
    await page.locator('body').press('n');
    await until(async () => (await turnChip.getAttribute('aria-label')) === 'Bob', { what: 'N: Bob’s chip wears the ★' });
    // A click selects, another lets go; a right-click opens the player's menu.
    const bob = rpgChips.getByRole('group', { name: 'Bob', exact: true });
    await bob.locator('.sel').click();
    await until(async () => (await bob.locator('.sel').getAttribute('aria-pressed')) === 'true', { what: 'a click on Bob’s chip selects him' });
    await bob.locator('.sel').click();
    await until(async () => (await bob.locator('.sel').getAttribute('aria-pressed')) === 'false', { what: 'another lets him go' });
    await bob.click({ button: 'right' });
    const lines = await menuLines(page);
    assert(lines[0]?.includes('Bob') && lines.some((l) => l.startsWith('👥 Their sheet')), `a right-click opens Bob’s menu (${lines.slice(0, 4).join(' | ')})`);
    await page.keyboard.press('Escape');
    await openMenu(page).waitFor({ state: 'detached' });

    await nextRound(page, 'Board game');
    const chips = hostPanelIn(page).locator(':scope > [data-host-players]');
    await chips.waitFor();
    const status = await box(hostPanelIn(page).locator('[data-host-status]'));
    const chipsAt = await box(chips);
    const boxAt = await box(hostPanelIn(page).locator('.mode-host.bgame'));
    assert(
      (await hostPanelIn(page).locator('[data-board-players]').count()) === 0 &&
        !!status &&
        !!chipsAt &&
        !!boxAt &&
        chipsAt.y >= status.y + status.h &&
        chipsAt.y - (status.y + status.h) <= 16 &&
        boxAt.y >= chipsAt.y + chipsAt.h &&
        boxAt.y - (chipsAt.y + chipsAt.h) <= 16,
      `the board game: the chips under the status line, its box right under them (${JSON.stringify({ status, chipsAt, boxAt })})`,
    );
    assert((await chipsWhole(page, '[data-host-panel]')) === '', `every chip is whole and in sight (${await chipsWhole(page, '[data-host-panel]')})`);
    assert(JSON.stringify(await box(stageBoxIn(page))) === JSON.stringify(stageOnBoard), 'the stage keeps the board’s size and place');
    const bgTurn = chips.locator('[data-turn]');
    assert((await bgTurn.getAttribute('aria-label')) === 'Ann', 'Ann’s chip wears the ★ on her turn');
    const bgRow = hostPanelIn(page).locator('.bh [data-board-row]');
    const rowParts = await bgRow.evaluate((r) => ({
      h: Math.round(r.getBoundingClientRect().height),
      has: ['✎ Change', '✎ Edit board'].every((t) => r.textContent?.includes(t)) && !!r.querySelector('select[aria-label="On screen"]'),
    }));
    assert(
      rowParts.has && rowParts.h <= 40,
      `the box's small rows are one: the turn order, ✎ Change, ✎ Edit board, 📍 Spaces…, 📺 The board (${JSON.stringify(rowParts)})`,
    );
    await ctx.close();
  }

  section('1b. With the audience window: two chips to a row in the column');
  {
    const { ctx, page } = await start(4, 1280, 800, true);
    await nextRound(page, 'Adventure');
    await nextRound(page, 'Board game');
    const rows = await hostPanelIn(page)
      .locator(':scope > [data-host-players] [data-player-row]')
      .evaluateAll((cs) => [...new Set(cs.map((c) => Math.round(c.getBoundingClientRect().top)))].length);
    assert(rows === 2, `four chips sit two to a row in the 461 px column (${rows} rows)`);
    assert((await chipsWhole(page, '[data-host-panel]')) === '', `every chip is whole and in sight (${await chipsWhole(page, '[data-host-panel]')})`);
    await ctx.close();
  }

  section('1c. Eight players, one window: two rows in sight, the rest scroll in their own box');
  {
    const { ctx, page } = await start(8, 1280, 800, false);
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    const m = await rpgChips.evaluate((b) => {
      const tops = [...new Set([...b.querySelectorAll('[data-player-row]')].map((c) => Math.round(c.getBoundingClientRect().top)))].sort((x, y) => x - y);
      const r = b.getBoundingClientRect();
      const whole = [...b.querySelectorAll('[data-player-row]')].filter((c) => c.getBoundingClientRect().bottom <= r.bottom + 1).length;
      return { rows: tops.length, scrolls: b.scrollHeight > b.clientHeight, whole };
    });
    assert(m.rows === 3 && m.scrolls && m.whole === 6, `the adventure’s eight chips: three to a row, two rows whole, the third scrolls (${JSON.stringify(m)})`);
    await ctx.close();
  }

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('hostchips: all passed');
} catch (e) {
  await failureShots('hostchips', browser);
  throw e;
} finally {
  await browser.close();
}
