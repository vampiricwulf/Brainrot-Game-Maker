// @ts-check
// The players in one place (docs/HOST-UX-SPEC.md Package 4), in the built app:
// 1. Chips (4.2): a board game and an adventure have Jeopardy's player chips (no "Players:" line): one window at
//    1280×800, the board game's under the status line with its box right under them, the adventure's first in its
//    box's right half; a click selects, a right-click opens the player's menu, whose turn it is wears the ★ (read out as
//    their turn). The stage keeps the Jeopardy board's size. With the audience window the column has them two to a row.
//    Over the blue button's column at 1280×800, the shop's Buy row is whole, and a side die's box leaves the Amount row's
//    ＋ and − whole. With a headline token (❤ HP 100), eight chips show each name whole and nothing past a chip, in one
//    window and the audience window, at 1280×800 and 1920×1080 (four at 1280: all in sight; a long name cut short).
//    Eight chips of the default names (Player 1 to 8), each as wide as its name: every name whole, three to a row at
//    1280×800 in one window (two rows in sight, the rest scroll in their own box), every chip in sight at 1536×864 and
//    1920×1080 (four or more in a row in one window) and in the audience window's column at 1920; with a headline token
//    at 1920×1080, one line each and every row in sight. With the audience window at 1280×800 and 1100×700, a board
//    game, the Amount row open (it has no ± Points… there) and Player 2 picked: the row is one line, ＋ Give and − Take
//    show the name whole, and the turn box hasn't moved.
// 2. One rule for "who" (4.3): an adventure that doesn't take turns, nobody selected: the Chest's "Host picks who"
//    button reads → ? and asks on its card (2: Bob alone; 0: everyone here); with Bob selected it reads → Bob; a board
//    game's space card reads whose turn it is; 🛒 Shop… with nobody selected and no turn asks who's buying.
// 3. A player's tokens, one list (4.4): a Potion Bob doesn't hold given in three clicks from his chip (its menu's
//    ＋ Give a token…, the 🏦 Bank with him picked, the Potion), with no window over the panel; his menu then has the line
//    “🧪 Potion ×1 · ▶ Spend”, and the Bank “What Bob holds” the same; spent in two clicks from his chip.
// 4. Tokens first (4.4): 👥 Players opens on each card's tokens, its roster's tools (the name boxes, colours, ＋ Add
//    player) folded behind ✎ Edit players, which opens them and is remembered; ✎ Rename… opens them for that time. An
//    object's card leads with its buttons: its name and class wait behind ✎ at its title's end, and while its own
//    🛒 Shop is on the stage the card is its title alone.
// 5. Needs a token (4.5): a Gate that needs an 🗝 Old key (used up) says so on its button and opens for its one holder in
//    two clicks (its card, 🚪 Go through), taking the key in the same step; in one window an Altar's button that needs a
//    🔒 Seal says "needs a token" and asks whom it's for, "Cy uses a token" when it runs, "Nobody here holds it" (with
//    Run it anyway) for one who doesn't: never the Seal's name. A Vault the party goes through that needs a 🔒 Seal, with
//    nobody picked, asks whom it's for and moves nobody until Cy is picked.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  awardRowIn,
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
  toastsIn,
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

/**
 * A Jeopardy board, an adventure that takes turns (a Chest; `turns` false: one that doesn't) and a board game (its
 * Middle gives "Host picks who" +$20), for `n` players, with a Market selling Potions for points.
 */
function game(n, turns = true, keyed = false) {
  /** @type {any} */
  const g = {
    id: 'g_chips',
    version: 2,
    title: 'Chips',
    settings: { currencySymbol: '$', roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' }, maxPlayers: 8 },
    players: NAMES.slice(0, n).map((name, i) => ({ id: `p${i + 1}`, name, color: COLORS[i] })),
    rounds: [
      { id: 'r_board', name: 'Round 1', mode: 'board', values: [100], categories: [{ id: 'cat1', name: 'Things', clues: [clue('Q1', 'A1')] }] },
      { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1', turns },
      {
        id: 'r_bg',
        name: 'Board game',
        mode: 'boardgame',
        slide: { background: { color: '#1d5e3a' }, elements: [] },
        spaces: [
          space('b0', 'Start', 300, 300, ['b1']),
          space('b1', 'Middle', 900, 300, ['b2'], { onLand: [{ id: 'a_mid', do: 'score', amount: 20, who: 'ask' }] }),
          space('b2', 'Finish', 1500, 300, []),
        ],
        mover: { kind: 'dice', dice: 'dp1' },
      },
    ],
    media: [],
    audio: {},
    theme: {},
    wheels: [],
    dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
    statFields: [
      {
        id: 'potion',
        name: 'Potion',
        type: 'number',
        start: 0,
        min: 0,
        audience: 'sheet',
        symbol: '🧪',
        spendCost: 1,
        onUse: [{ id: 'u_pot', do: 'score', amount: 5 }],
      },
    ],
    shops: [{ id: 'sh_market', name: 'Market', currency: 'score', stock: [{ item: 'potion', price: 10, qty: null }] }],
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
                  elements: [
                    thing('o_chest', 'Chest', 100, { class: 'interactable', actions: [{ id: 'a_pot', do: 'score', amount: 50, who: 'ask' }] }),
                    thing('o_stall', 'Stall', 400, { class: 'npc', actions: [{ id: 'a_stall', do: 'shop', shop: 'sh_market' }] }),
                  ],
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
  if (keyed) {
    // A Cave east of the Field, through a Gate that needs Bob's 🗝 Old key, and a Vault that needs a 🔒 Seal; an Altar
    // whose +$5 needs one too. Cy holds two Seals.
    g.statFields.push(
      { id: 'key', name: 'Old key', type: 'number', start: 0, min: 0, audience: 'sheet', symbol: '🗝' },
      { id: 'seal', name: 'Seal', type: 'number', start: 0, min: 0, audience: 'hidden' },
    );
    g.players[1].stats = { key: 1 };
    g.players[2].stats = { seal: 2 };
    const map = g.worlds[0].maps[0];
    map.cols = 2;
    map.screens.push({ id: 'sc1', name: 'Cave', col: 1, row: 0, slide: { background: { color: '#222' }, elements: [] } });
    map.screens[0].slide.elements.push(
      thing('o_gate', 'Gate', 400, {
        class: 'doorway',
        actions: [{ id: 'a_gate', do: 'move', to: { map: 'm1', screen: 'sc1' }, who: 'party', needs: { token: 'key', uses: true } }],
      }),
      thing('o_altar', 'Altar', 700, { class: 'interactable', actions: [{ id: 'a_altar', do: 'score', amount: 5, needs: { token: 'seal', uses: true } }] }),
      thing('o_vault', 'Vault', 1000, {
        class: 'doorway',
        actions: [{ id: 'a_vault', do: 'move', to: { map: 'm1', screen: 'sc1' }, who: 'party', needs: { token: 'seal', uses: true } }],
      }),
    );
  }
  return g;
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
 * @param {boolean} [turns]
 * @param {boolean} [keyed]
 * @param {{ tag: string, change: (g: any) => void }} [tweak] a change to the game, named in its file's name
 */
async function start(n, w, h, dual, turns = true, keyed = false, tweak) {
  const gameFile = resultsPath(`hostchips-${n}${turns ? '' : '-noturns'}${keyed ? '-keyed' : ''}${tweak ? `-${tweak.tag}` : ''}.json`);
  const g = game(n, turns, keyed);
  tweak?.change(g);
  writeFileSync(gameFile, JSON.stringify(g));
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
    // (Folded behind an adventure's "＋N more ▾" is fine: whole or folded.)
    for (const c of boxEl.querySelectorAll('[data-player-row]:not([data-folded])')) {
      const r = c.getBoundingClientRect();
      if (r.top < b.top - 3 || r.bottom > b.bottom + 3 || r.left < b.left - 3 || r.right > b.right + 3 || r.bottom > innerHeight)
        bad.push(c.getAttribute('aria-label'));
    }
    return bad.join(', ');
  }, where);
}

/** The players named as a new game names them: Player 1, Player 2… */
const defaultNames = {
  tag: 'default-names',
  /** @param {any} g */
  change: (/** @type {any} */ g) => g.players.forEach((/** @type {any} */ p, /** @type {number} */ i) => (p.name = `Player ${i + 1}`)),
};

/**
 * An adventure's chips, each against its edge and its name: what runs past the chip, and a name not shown whole (or
 * squeezed to nothing). And the chips' box never scrolls sideways. '' when all is well.
 * @param {import('playwright-core').Page} page
 */
const chipFit = (page) =>
  hostPanelIn(page)
    .locator('.rh .side > [data-host-players]')
    .evaluate((b) => {
      const bad = [];
      for (const c of b.querySelectorAll('[data-player-row]:not([data-folded])')) {
        const r = c.getBoundingClientRect();
        const who = /** @type {HTMLElement} */ (c.querySelector('.who'));
        const past = [...c.children].some((k) => k.getBoundingClientRect().right > r.right + 1 || k.getBoundingClientRect().left < r.left - 1);
        if (past || who.scrollWidth > who.clientWidth + 1 || who.clientWidth < 8)
          bad.push(`${c.getAttribute('aria-label')}${past ? ' past its chip' : ` ${who.clientWidth} of ${who.scrollWidth} px`}`);
      }
      if (b.scrollWidth > b.clientWidth + 1) bad.push(`the box scrolls sideways (${b.scrollWidth} of ${b.clientWidth})`);
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(`the page scrolls sideways`);
      return bad.join(', ');
    });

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
    // The shop's box over the blue button's column (HOST-UX-SPEC 4.2 item 4): its Buy row first there, whole in the box
    // and nothing over it (the narrow box wraps the buyer row, under it).
    await page.getByRole('button', { name: '🛒 Shop… ▾' }).click();
    await openMenu(page).getByRole('menuitem', { name: 'Market' }).click();
    const overCell = hostPanelIn(page).locator('[data-over-cell]');
    const ware = overCell.getByRole('button', { name: /^🧪 Potion · / });
    await ware.waitFor();
    /** Each of these buttons whole inside `within` (and the window), and a click at its middle reaches it. @param {import('playwright-core').Locator} l @param {string} within */
    const cutOf = (l, within) =>
      l.evaluateAll(
        (bs, within) =>
          bs
            .filter((b) => {
              const r = b.getBoundingClientRect();
              const w = b.closest(within)?.getBoundingClientRect();
              const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              return !w || r.top < w.top - 0.5 || r.bottom > w.bottom + 0.5 || r.bottom > innerHeight || !hit || !b.contains(hit);
            })
            .map((b) => b.textContent?.trim()),
        within,
      );
    const wareCut = await cutOf(overCell.getByRole('button', { name: /Potion/ }), '[data-over-cell]');
    assert(
      wareCut.length === 0,
      `1280×800: the shop's Buy row (🧪 Potion and its 📦) is whole in its box over the blue button's column (cut: ${wareCut.join(', ')})`,
    );
    await page.keyboard.press('Escape');
    await overCell.waitFor({ state: 'detached' });
    // A box over that column (a side die: 🎲 Dice, d6) leaves the round's box its height: the Amount row opened (2), its
    // ＋ and − are whole in the action part and the window, nothing over them (HOST-UX-SPEC 4.2 item 3).
    await page.getByRole('button', { name: '🎲 Dice', exact: true }).click();
    await page.getByRole('dialog', { name: 'Dice' }).getByRole('button', { name: 'd6', exact: true }).click();
    await overCell.waitFor();
    await page.locator('body').press('2');
    await awardRowIn(page).waitFor();
    const amountCut = await cutOf(awardRowIn(page).locator('[data-award-give], [data-award-take]'), '[data-host-action]');
    assert(amountCut.length === 0, `1280×800, a side die's box up: the Amount row's ＋ and − are whole and in reach (cut: ${amountCut.join(', ')})`);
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

  section('1c. Eight players named Player 1 to 8, one window, walking (no turns, so no blue button): three to a row, never a scrolling box of their own');
  {
    const { ctx, page } = await start(8, 1280, 800, false, false, false, defaultNames);
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    const m = await rpgChips.evaluate((b) => {
      const tops = [...b.querySelectorAll('[data-player-row]')].map((c) => Math.round(c.getBoundingClientRect().top));
      const r = b.getBoundingClientRect();
      const whole = [...b.querySelectorAll('[data-player-row]')].filter((c) => c.getBoundingClientRect().bottom <= r.bottom + 1).length;
      return { rows: new Set(tops).size, first: tops.filter((t) => t === tops[0]).length, scrolls: b.scrollHeight > b.clientHeight, whole };
    });
    // (No box of their own to scroll: the round's box folds what doesn't fit behind “＋N more ▾”.)
    assert(
      m.rows === 3 && m.first === 3 && !m.scrolls && m.whole === 8,
      `the adventure’s eight chips: three to a row, all whole in their block, which doesn't scroll (${JSON.stringify(m)})`,
    );
    const bad = await chipFit(page);
    assert(bad === '', `1280×800: every “Player N” whole, nothing past its chip (${bad})`);
    await ctx.close();
  }

  section('1d. The adventure with a headline token (❤ HP 100): every name whole, nothing past its chip');
  {
    const hp = {
      tag: 'hp',
      /** @param {any} g */
      change: (g) => {
        g.statFields.push({ id: 'hp', name: 'HP', type: 'number', start: 100, min: 0, audience: 'sheet', symbol: '❤' });
        g.rounds[1].headline = 'hp';
      },
    };
    for (const [w, h, dual] of /** @type {[number, number, boolean][]} */ ([
      [1280, 800, false],
      [1920, 1080, false],
      [1280, 800, true],
      [1920, 1080, true],
    ])) {
      const where = `${w}×${h}${dual ? ', audience window' : ''}`;
      const { ctx, page } = await start(8, w, h, dual, true, false, hp);
      await nextRound(page, 'Adventure');
      await hostPanelIn(page).locator('.rh .side > [data-host-players] [data-headline]').first().waitFor();
      const bad = await chipFit(page);
      assert(bad === '', `${where}: each of the eight chips shows its name whole and its ❤ 100 inside it (${bad})`);
      await ctx.close();
    }
    // Four players at 1280×800, one window: all in sight, one line each (two to a row).
    const { ctx, page } = await start(4, 1280, 800, false, true, false, hp);
    await nextRound(page, 'Adventure');
    await hostPanelIn(page).locator('.rh .side > [data-host-players] [data-headline]').first().waitFor();
    assert((await chipsWhole(page, '.rh')) === '', `1280×800, four players: every chip is whole and in sight (${await chipsWhole(page, '.rh')})`);
    // A long name: cut short (…), never past its chip.
    await ctx.close();
    const long = {
      tag: 'hp-long',
      /** @param {any} g */
      change: (g) => {
        hp.change(g);
        g.players[0].name = 'Maximiliana Featherstonehaugh';
      },
    };
    for (const dual of [false, true]) {
      const { ctx, page } = await start(4, 1280, 800, dual, true, false, long);
      await nextRound(page, 'Adventure');
      await hostPanelIn(page).locator('.rh .side > [data-host-players] [data-headline]').first().waitFor();
      const bad = (await chipFit(page))
        .split(', ')
        .filter((b) => b && !/^Maximiliana Featherstonehaugh \d+ of/.test(b))
        .join(', ');
      assert(bad === '', `1280×800${dual ? ', audience window' : ''}: a long name is cut short, nothing past its chip (${bad})`);
      await ctx.close();
    }
  }

  section('1e. Eight players named Player 1 to 8, from 1536 px wide: each name whole, every chip in sight');
  {
    /** The chips' rows: how many, how many chips in the first, how many chips whole in the box and the window, and the
     *  tallest chip against the shortest (a chip folded in two is taller). @param {import('playwright-core').Page} page */
    const rowsOf = (page) =>
      hostPanelIn(page)
        .locator('.rh .side > [data-host-players]')
        .evaluate((b) => {
          const r = b.getBoundingClientRect();
          const cs = [...b.querySelectorAll('[data-player-row]')].map((c) => c.getBoundingClientRect());
          const tops = cs.map((c) => Math.round(c.top));
          return {
            rows: new Set(tops).size,
            first: tops.filter((t) => t === tops[0]).length,
            whole: cs.filter((c) => c.top >= r.top - 1 && c.bottom <= r.bottom + 1 && c.bottom <= innerHeight).length,
            heights: [Math.round(Math.min(...cs.map((c) => c.height))), Math.round(Math.max(...cs.map((c) => c.height)))],
          };
        });
    for (const [w, h, dual] of /** @type {[number, number, boolean][]} */ ([
      [1536, 864, false],
      [1920, 1080, false],
      [1920, 1080, true],
    ])) {
      const where = `${w}×${h}${dual ? ', audience window' : ', one window'}`;
      const { ctx, page } = await start(8, w, h, dual, true, false, defaultNames);
      await nextRound(page, 'Adventure');
      await hostPanelIn(page).locator('.rh .side > [data-host-players] [data-player-row]').first().waitFor();
      const bad = await chipFit(page);
      assert(bad === '', `${where}: every “Player N” whole, nothing past its chip (${bad})`);
      const m = await rowsOf(page);
      assert((await chipsWhole(page, '.rh')) === '', `${where}: every chip whole and in sight (${JSON.stringify(m)}; ${await chipsWhole(page, '.rh')})`);
      if (w === 1920 && !dual) assert(m.first >= 4, `${where}: four chips or more in a row (${JSON.stringify(m)})`);
      await ctx.close();
    }
    // With a headline token (❤ HP 100) at 1920×1080, one window: each chip one line, every row in sight.
    const { ctx, page } = await start(8, 1920, 1080, false, true, false, {
      tag: 'default-names-hp',
      change: (g) => {
        defaultNames.change(g);
        g.statFields.push({ id: 'hp', name: 'HP', type: 'number', start: 100, min: 0, audience: 'sheet', symbol: '❤' });
        g.rounds[1].headline = 'hp';
      },
    });
    await nextRound(page, 'Adventure');
    await hostPanelIn(page).locator('.rh .side > [data-host-players] [data-headline]').first().waitFor();
    const bad = await chipFit(page);
    const m = await rowsOf(page);
    assert(
      bad === '' && m.heights[1] - m.heights[0] <= 1 && m.heights[1] <= 46,
      `1920×1080, a headline token: every “Player N” whole and on one line (${bad}; ${JSON.stringify(m)})`,
    );
    assert(
      (await chipsWhole(page, '.rh')) === '',
      `1920×1080, a headline token: every row of chips in sight (${JSON.stringify(m)}; ${await chipsWhole(page, '.rh')})`,
    );
    await ctx.close();
  }

  section('1f. With the audience window, a board game: Player 2 picked, the Amount row one line, the name whole');
  {
    for (const [w, h] of [
      [1280, 800],
      [1100, 700],
    ]) {
      const where = `${w}×${h}, audience window`;
      const { ctx, page } = await start(4, w, h, true, true, false, defaultNames);
      await nextRound(page, 'Adventure');
      await nextRound(page, 'Board game');
      /** The turn box's place and size. */
      const turnBox = () => box(hostPanelIn(page).locator('.bh [data-turn-part]'));
      // (In the audience window's column the Amount row is open from the start: no ± Points… to open it.)
      await awardRowIn(page).waitFor();
      assert(
        (await hostPanelIn(page).getByRole('button', { name: '± Points…' }).count()) === 0,
        `${where}: the Amount row is open, nobody picked (no ± Points…)`,
      );
      const before = await turnBox();
      const chip = hostPanelIn(page).locator(':scope > [data-host-players] [data-player-row]').nth(1);
      await chip.locator('.sel').click();
      await until(async () => (await chip.locator('.sel').getAttribute('aria-pressed')) === 'true', `${where}: Player 2 picked`);
      await sleep(300);
      const row = await awardRowIn(page).evaluate((r) => {
        const kids = [...r.children].filter((k) => k.getBoundingClientRect().width > 0);
        const tops = kids.map((k) => Math.round(k.getBoundingClientRect().top));
        return { h: Math.round(r.getBoundingClientRect().height), spread: Math.max(...tops) - Math.min(...tops), tops };
      });
      assert(row.spread <= 4 && row.h <= 40, `${where}: the Amount row is one line (${JSON.stringify(row)})`);
      const names = await awardRowIn(page)
        .locator('[data-award-give], [data-award-take]')
        .evaluateAll((bs) =>
          bs.map((b) => {
            const who = /** @type {HTMLElement | null} */ (b.querySelector('.who'));
            return { text: who?.textContent ?? '', shown: who?.clientWidth ?? 0, full: who?.scrollWidth ?? 0, past: b.scrollWidth > b.clientWidth + 1 };
          }),
        );
      assert(
        names.length === 2 && names.every((n) => n.text === 'Player 2' && n.full <= n.shown + 1 && !n.past),
        `${where}: ＋ Give and − Take show “Player 2” whole (${JSON.stringify(names)})`,
      );
      const after = await turnBox();
      assert(JSON.stringify(before) === JSON.stringify(after), `${where}: the turn box hasn't moved (${JSON.stringify({ before, after })})`);
      await ctx.close();
    }
  }

  section('2. "Host picks who": the selected player, else whose turn it is, else it asks; the shop’s buyer too');
  {
    const { ctx, page } = await start(4, 1280, 800, false, false);
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    /** Each player's score on their chip, in seat order. */
    const scores = () => rpgChips.locator('[data-player-row]').evaluateAll((cs) => cs.map((c) => (c.textContent?.match(/\$-?\d+/) ?? [''])[0]).join(' '));
    const panelSelected = () => rpgChips.locator('[data-player-row] .sel[aria-pressed="true"]').count();
    assert((await panelSelected()) === 0, 'nobody is selected to start');

    // 🛒 Shop… with nobody selected, in an adventure that doesn't take turns: its box asks who's buying.
    await page.getByRole('button', { name: '🛒 Shop… ▾' }).click();
    await openMenu(page).getByRole('menuitem', { name: 'Market' }).click();
    const buyerAsk = hostPanelIn(page).locator('[data-buyer-ask]');
    await buyerAsk.waitFor();
    assert((await buyerAsk.innerText()).trim() === 'Who’s buying? (1–9)', `the shop's box asks who's buying (${await buyerAsk.innerText()})`);
    await page.getByRole('button', { name: /^🧪 Potion · / }).click();
    assert((await scores()) === '$0 $0 $0 $0', `a ware pressed while it asks sells nothing (${await scores()})`);
    await page.locator('body').press('2');
    await buyerAsk.waitFor({ state: 'detached' });
    const buyer = hostPanelIn(page).locator('[data-tool-controls] .chip[aria-pressed="true"]');
    assert((await buyer.innerText()).includes('Bob'), `2: Bob is buying (${await buyer.innerText()})`);
    // The answer sticks: the stage's shop names Bob, and letting go of him (2 again) doesn't bring the question back.
    const stageBuyer = stageBoxIn(page).locator('.shop .who .nm-chip');
    await until(async () => (await stageBuyer.count()) > 0 && (await stageBuyer.innerText()).trim() === 'Bob', { what: 'the stage’s shop names Bob' });
    await page.locator('body').press('2');
    await until(async () => (await panelSelected()) === 0, { what: '2 again lets Bob go' });
    assert(
      (await buyerAsk.count()) === 0 && (await buyer.innerText()).includes('Bob') && (await stageBuyer.innerText()).trim() === 'Bob',
      `let go of, Bob is still buying: the box doesn't ask again (${await buyer.innerText()})`,
    );
    await hostPanelIn(page).getByRole('button', { name: '✕ Close shop' }).click();

    // The Chest's +$50, "Host picks who": nobody selected and no turns, it reads → ? and asks on its card.
    const openChest = async () => {
      await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Chest' }).click();
      await page.locator('[data-over-tools]').waitFor();
    };
    const card = page.locator('[data-over-tools]');
    const pot = card.getByRole('button', { name: /^\+\$50/ });
    await openChest();
    assert((await pot.innerText()).trim() === '+$50 → ?', `nobody to go to: the button reads “+$50 → ?” (${await pot.innerText()})`);
    await pot.click();
    const whoRow = card.locator('[data-who-row]');
    await until(async () => (await whoRow.innerText()).startsWith('Who is it for?'), { what: 'pressed, its card asks “Who is it for?”' });
    const everyone = card.locator('[data-everyone-here]');
    assert((await everyone.getAttribute('title')) === 'All 4 on this screen', `Everyone here is among the choices (${await everyone.getAttribute('title')})`);
    assert((await scores()) === '$0 $0 $0 $0', `asking gives nobody anything yet (${await scores()})`);
    await page.locator('body').press('2');
    await until(async () => (await scores()) === '$0 $50 $0 $0', { what: '2: Bob alone gets +$50' });
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    await openChest();
    await pot.click();
    await until(async () => (await whoRow.innerText()).startsWith('Who is it for?'), { what: 'opened again, nobody picked: it asks again' });
    await page.locator('body').press('0');
    await until(async () => (await scores()) === '$50 $100 $50 $50', { what: '0: everyone here gets +$50' });
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });

    // With Bob selected it reads → Bob, and goes to him without asking.
    await rpgChips.getByRole('group', { name: 'Bob', exact: true }).locator('.sel').click();
    await openChest();
    assert((await pot.innerText()).trim() === '+$50 → Bob', `Bob selected: the button reads “+$50 → Bob” (${await pot.innerText()})`);
    await pot.click();
    await until(async () => (await scores()) === '$50 $150 $50 $50', { what: 'pressed, it goes to Bob' });
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    await rpgChips.getByRole('group', { name: 'Bob', exact: true }).locator('.sel').click();
    await until(async () => (await panelSelected()) === 0, { what: 'Bob let go' });

    // A board game: nobody selected, a space's "Host picks who" button reads whose turn it is.
    await nextRound(page, 'Board game');
    const spaces = hostPanelIn(page).getByRole('combobox', { name: "Open a space's card" });
    await spaces.selectOption({ value: 'b1' });
    const mid = page.getByRole('button', { name: /^\+\$20/ }).first();
    await mid.waitFor();
    assert((await mid.innerText()).trim() === '+$20 → Ann', `a board game: the space's button reads whose turn it is, “+$20 → Ann” (${await mid.innerText()})`);
    await ctx.close();
  }

  section('3. A player’s tokens: one list on the chip’s menu, in the Bank too; given in three clicks, spent in two');
  {
    const { ctx, page } = await start(4, 1280, 800, false, false);
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    const bob = rpgChips.getByRole('group', { name: 'Bob', exact: true });
    const bobScore = async () => ((await bob.textContent())?.match(/\$-?\d+/) ?? [''])[0];
    // Given in three: his chip's menu, ＋ Give a token…, the Potion in the Bank (opened with him picked).
    await bob.click({ button: 'right' });
    await openMenu(page).getByRole('menuitem', { name: '＋ Give a token…', exact: true }).click();
    const bank = page.locator('[data-bank="tools"]');
    await bank.waitFor();
    assert(
      (await bank.locator('[data-bank-name="p2"]').getAttribute('aria-pressed')) === 'true' &&
        (await page.getByRole('dialog', { name: 'Players' }).count()) === 0,
      'his menu’s ＋ Give a token… opens the 🏦 Bank’s box on the tools row with Bob picked, no window (👥 Players) over the panel',
    );
    await bank.locator('[data-bank-token="potion"] .tok').first().click();
    const holds = bank.locator('[data-bank-holds]');
    await until(async () => (await holds.innerText()).replace(/\s+/g, ' ').includes('What Bob holds: 🧪 Potion ×1 ▶ Spend'), {
      what: 'the Bank’s “What Bob holds” has his Potion line, with its ▶ Spend',
    });
    await page.keyboard.press('Escape');
    await bank.waitFor({ state: 'detached' });
    // His menu: one line a token, “🧪 Potion ×1” with its ▶ Spend, then ＋ Give a token….
    await bob.click({ button: 'right' });
    const lines = await menuLines(page);
    const at = lines.indexOf('🧪 Potion ×1: ▶ Spend');
    assert(at > 0 && lines[at + 1] === '＋ Give a token…', `Bob’s menu: “🧪 Potion ×1: ▶ Spend”, then ＋ Give a token… (${lines.join(' | ')})`);
    // Spent in two: the right-click above, then ▶ Spend on its line (+$5, the Potion gone from his menu).
    const before = await bobScore();
    await openMenu(page).getByRole('menuitem', { name: '🧪 Potion ×1: ▶ Spend', exact: true }).click();
    await until(async () => (await bobScore()) === '$5', { what: `▶ Spend on his line: Bob +$5 (was ${before})` });
    await bob.click({ button: 'right' });
    assert(!(await menuLines(page)).some((l) => l.startsWith('🧪 Potion')), 'spent, Bob holds no Potion: no line for it');
    await page.keyboard.press('Escape');
    await ctx.close();
  }

  section('4. Tokens first: 👥 Players opens on the cards, ✎ Edit players opens the roster; an object’s card leads with its buttons');
  {
    const { ctx, page } = await start(4, 1280, 800, false, false);
    await nextRound(page, 'Adventure');
    await page.locator('body').press('i');
    const players = page.getByRole('dialog', { name: 'Players' });
    await players.waitFor();
    const edit = players.locator('[data-edit-players]');
    const nameBoxes = () => players.locator('input.name').count();
    assert(
      (await edit.getAttribute('aria-expanded')) === 'false' &&
        (await nameBoxes()) === 0 &&
        (await players.getByRole('button', { name: '＋ Add player' }).count()) === 0 &&
        (await players.locator('[data-roster-name]').allInnerTexts()).join() === 'Ann,Bob,Cy,Dee' &&
        (await players.getByRole('group', { name: "Bob's card" }).count()) === 1,
      `👥 Players opens on their cards: each row their name, then their card; the name boxes and ＋ Add player folded (${await edit.innerText()})`,
    );
    await edit.click();
    await until(async () => (await nameBoxes()) === 4, { what: '✎ Edit players opens the roster: the name boxes' });
    assert(
      (await edit.getAttribute('aria-expanded')) === 'true' && (await players.getByRole('button', { name: '＋ Add player' }).count()) === 1,
      '✎ Edit players opens the roster’s tools (the name boxes, ＋ Add player)',
    );
    await page.keyboard.press('Escape');
    await players.waitFor({ state: 'detached' });
    await page.locator('body').press('i');
    await players.waitFor();
    assert((await nameBoxes()) === 4, 'opened again, the roster stays open (remembered)');
    await edit.click();
    await until(async () => (await nameBoxes()) === 0, { what: '✎ Edit players again folds it' });
    await page.keyboard.press('Escape');
    await players.waitFor({ state: 'detached' });
    // ✎ Rename… on a chip's menu: the roster opens at their name, ready to type over, for this time.
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.getByRole('group', { name: 'Cy', exact: true }).click({ button: 'right' });
    await openMenu(page).getByRole('menuitem', { name: '✎ Rename…' }).click();
    await players.waitFor();
    await page.waitForFunction(() => document.activeElement?.matches('[role="dialog"] [data-place^="player:"] input.name'));
    assert(
      (await page.evaluate(() => (document.activeElement instanceof HTMLInputElement ? document.activeElement.value : ''))) === 'Cy' &&
        (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Player 3 name',
      '✎ Rename… opens the folded roster with Cy’s name ready to type over',
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await players.waitFor({ state: 'detached' });
    await page.locator('body').press('i');
    await players.waitFor();
    assert((await nameBoxes()) === 0, 'that was for this time: opened again, it’s folded as it was left');
    await page.keyboard.press('Escape');
    await players.waitFor({ state: 'detached' });

    // An object's card: its title, who it's for, its buttons; its name and class behind ✎.
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Stall' }).click();
    const card = page.getByRole('dialog', { name: 'Object: Stall' });
    await card.waitFor();
    const fold = card.locator('[data-object-setup-fold]');
    assert(
      (await card.getByLabel('Object name').count()) === 0 &&
        (await card.getByLabel('Object class').count()) === 0 &&
        (await card.getByRole('button', { name: '🛒 Shop' }).count()) === 1 &&
        (await fold.getAttribute('title')) === 'Its name, kind and ✎ Edit',
      'an object’s card leads with its buttons: its name box and class wait behind ✎ at its title’s end',
    );
    await fold.click();
    assert(
      (await card.getByLabel('Object name').inputValue()) === 'Stall' && (await card.getByRole('button', { name: '✎ Edit', exact: true }).count()) === 1,
      '✎ shows its name, its class and ✎ Edit',
    );
    await fold.click();
    await card.getByRole('button', { name: '🛒 Shop' }).click();
    await stageBoxIn(page).locator('.shop').waitFor();
    await until(async () => (await card.getByRole('button').count()) <= 2, { what: 'its own shop on the stage: the card folds to its title' });
    assert(
      (await card.getByRole('button', { name: '🛒 Shop' }).count()) === 0 && (await card.locator('[data-who-row]').count()) === 0,
      `while its own 🛒 Shop is on the stage, its card is its title alone (${(await card.innerText()).replace(/\s+/g, ' ')})`,
    );
    await hostPanelIn(page).getByRole('button', { name: '✕ Close shop' }).click();
    await card.getByRole('button', { name: '🛒 Shop' }).waitFor();
    assert(true, 'the shop closed, its card has its buttons again');
    await page.keyboard.press('Escape');
    await ctx.close();
  }

  section('5. Needs a token: a Gate opens for the key’s holder and takes it; one window never names a 🔒 token');
  {
    // (1000px tall: every object on the line, none folded behind “＋N more ▾”.)
    const { ctx, page } = await start(4, 1280, 1000, false, false, true);
    await nextRound(page, 'Adventure');
    const rpgChips = hostPanelIn(page).locator('.rh .side > [data-host-players]');
    await rpgChips.waitFor();
    const undoTip = () => hostPanelIn(page).locator('button[title^="Undo:"]').first().getAttribute('title');
    const panelText = async () => (await hostPanelIn(page).innerText()) + (await toastsIn(page).allInnerTexts()).join(' ');
    // The Gate: its button says what it needs, and opens for Bob (the one holder) in two clicks.
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Gate' }).click();
    const gate = page.getByRole('dialog', { name: 'Object: Gate' });
    const through = gate.getByRole('button', { name: '🚪 Go through (party): needs 🗝 Old key', exact: true });
    await through.waitFor();
    assert(true, 'the Gate’s button says what it needs: “🚪 Go through (party): needs 🗝 Old key”');
    await through.click();
    await gate.waitFor({ state: 'detached' });
    await until(async () => (await undoTip())?.startsWith('Undo: Bob uses 🗝 Old key: Party through Gate'), { what: 'the step: Bob uses his key' });
    await rpgChips.getByRole('group', { name: 'Bob', exact: true }).click({ button: 'right' });
    const bobLines = await menuLines(page);
    await page.keyboard.press('Escape');
    assert(
      bobLines.includes('🗝 Old key ×0') && !(await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Gate' }).count()),
      `two clicks: the party is through (no Gate here now), and Bob’s key is used up: “🗝 Old key ×0” on his menu (${bobLines.join(' | ')})`,
    );
    await page.keyboard.press('Control+z');
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Altar' }).waitFor();
    assert(true, 'Ctrl+Z: back at the Gate, in one step');

    // The Altar, one window: its 🔒 Seal is “a token”, and nothing says who holds one.
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Altar' }).click();
    const altar = page.getByRole('dialog', { name: 'Object: Altar' });
    const pray = altar.getByRole('button', { name: /^\+\$5: needs a token/ });
    await pray.waitFor();
    assert((await pray.innerText()).trim() === '+$5: needs a token → ?', `its button: “+$5: needs a token → ?” (${await pray.innerText()})`);
    await pray.click();
    const whoRow = altar.locator('[data-who-row]');
    await until(async () => (await whoRow.innerText()).startsWith('Who is it for?'), { what: 'it asks whom it’s for, as any button does' });
    assert((await altar.locator('[data-everyone-here]').count()) === 1, 'asked as any button is (every name, Everyone here): not only who holds it');
    await page.locator('body').press('3');
    await until(async () => (await undoTip())?.startsWith('Undo: Cy uses a token: Altar: +$5'), { what: '3: Cy uses a token' });
    assert(!(await panelText()).includes('Seal'), 'Cy uses a token: the step, its toast and the panel never name the Seal');
    await page.keyboard.press('Escape');
    await altar.waitFor({ state: 'detached' });
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Altar' }).click();
    await pray.click();
    await page.locator('body').press('1');
    const nobody = altar.getByText('Nobody here holds it', { exact: true });
    await nobody.waitFor();
    assert(
      (await altar.getByRole('button', { name: 'Run it anyway' }).count()) === 1 && !(await panelText()).includes('Seal'),
      'Ann holds none: “Nobody here holds it”, with Run it anyway, and still no name',
    );
    // (An inline ask's answers count once it's ready: a click a moment after it opens.)
    await altar.locator('[data-ready]').waitFor();
    await altar.getByRole('button', { name: 'Run it anyway' }).click();
    await until(async () => (await rpgChips.innerText()).replace(/\s+/g, ' ').includes('1 Ann $5'), { what: 'Run it anyway: +$5 for Ann without it' });
    assert(!(await panelText()).includes('Seal'), 'Run it anyway: +$5 for Ann, without a token, and never the name');
    await page.keyboard.press('Escape');
    await altar.waitFor({ state: 'detached' });

    // The Vault, one window: the party's way through that needs a 🔒 Seal, nobody picked, asks whom it's for and moves
    // nobody until a name is picked.
    await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Vault' }).click();
    const vault = page.getByRole('dialog', { name: 'Object: Vault' });
    const vaultGo = vault.getByRole('button', { name: '🚪 Go through (party): needs a token', exact: true });
    await vaultGo.waitFor();
    const before = await undoTip();
    await vaultGo.click();
    const vaultWho = vault.locator('[data-who-row]');
    await until(async () => (await vaultWho.innerText()).startsWith('Who is it for?'), { what: 'the Vault asks whom it’s for' });
    await sleep(300);
    assert(
      (await undoTip()) === before && (await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Gate' }).count()) === 1,
      'asking, it moved nobody: still by the Gate, and no new step',
    );
    await page.locator('body').press('3');
    await until(async () => (await undoTip())?.startsWith('Undo: Cy uses a token: Party through'), { what: '3: Cy uses a token, the party goes through' });
    assert(
      !(await hostPanelIn(page).locator('[data-objects-line] button', { hasText: 'Gate' }).count()) && !(await panelText()).includes('Seal'),
      'Cy picked: the party is through, in one step, and never the Seal’s name',
    );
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
