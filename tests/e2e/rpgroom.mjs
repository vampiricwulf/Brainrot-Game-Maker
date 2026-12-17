// @ts-check
// An adventure's host box at five window sizes (1024×768 to 1920×1080), in one window and with the audience window, with
// 2 and with 8 players (and a second pass of the 8-player shows with long names): docs/SEVEN-CHANGES-SPEC.md section 2.
// 1. Nothing scrolls sideways: under the host panel and the boxes opened from it, no element that clips or scrolls
//    across is narrower than what it holds, in every state walked (the base; all players selected; a screen picked on
//    the minimap; ✎ Improvise open).
// 5. The stage keeps its size: its rectangle is the same in every state as at the round's start, at each size. With the
//    audience window, while the panel is beside the stage copy (under it, at 1024×768, the copy gives the panel room as
//    it always has: it isn't what viewers see, the audience window is).
import { pathToFileURL } from 'node:url';
import { appFile, assert, editorReady, failureShots, hostPanelIn, launchChromium, openGameFile, rpgBoxIn, section, stageBoxIn, until } from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
/** @type {string[]} */
const errors = [];

const SIZES = [
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1600, 900],
  [1920, 1080],
];
const COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c'];
const LONG_NAMES = ['Alexandria', 'Bob', 'Christopher the Bold', 'Dee', 'Evangeline', 'Fitzwilliam', 'Gwendolyn Marie', 'Hieronymus'];

/**
 * A plain shape on a screen, given an adventure's role.
 * @param {string} id
 * @param {string} name
 * @param {number} x
 * @param {number} y
 * @param {object | undefined} role
 * @param {object} [more]
 */
const shape = (id, name, x, y, role, more = {}) => ({
  id,
  name,
  kind: 'shape',
  shape: 'rect',
  x,
  y,
  w: 140,
  h: 140,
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

/**
 * The test game: a 3×3 world, 8 objects on the middle screen (a character with 3 stats and 5 buttons; two hidden ones,
 * the Assassin and the Chest), host notes on that screen and on the round, `n` players. `long`: long names for the
 * players, the screens and the objects; else the default ones ("Player 1"…).
 * @param {number} n
 * @param {boolean} long
 */
function makeGame(n, long) {
  /** @type {<T>(a: T, b: T) => T} */
  const L = (a, b) => (long ? a : b);
  const names = [
    L('The Whispering Northwestern Marshlands', 'NW'),
    L('Northern Gate of the Old Kingdom', 'N'),
    L('Northeast Cliffs', 'NE'),
    L('Western Road to Nowhere in Particular', 'W'),
    L('The Grand Bazaar of Ten Thousand Lanterns', 'Bazaar'),
    L('Eastern Docks and Fishmarket', 'E'),
    'SW',
    L('Southern Catacombs Entrance', 'S'),
    'SE',
  ];
  /** @type {any[]} */
  const screens = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      screens.push({
        id: `s_${c}_${r}`,
        name: names[r * 3 + c],
        col: c,
        row: r,
        slide: { background: { color: `hsl(${c * 60 + r * 30},40%,30%)` }, elements: [] },
      });
  const mid = screens[4];
  mid.hostNotes = L('Remember: the merchant lies about the price of the lantern, and the guard only lets people through who have the pass.', 'Note');
  mid.slide.elements.push(
    shape('el_spawn', 'Arrival point', 860, 760, { class: 'spawn' }),
    shape(
      'el_merchant',
      L('Bartholomew the Travelling Lantern Merchant', 'Merchant'),
      1500,
      600,
      {
        class: 'npc',
        stats: [
          { name: 'Health points', value: 12 },
          { name: 'Strength', value: 7 },
          { name: 'Cunning', value: 5 },
        ],
        statsShown: true,
        actions: [
          { id: 'a_talk', do: 'popup', slide: { background: { color: '#334422' }, elements: [] }, talk: true },
          { id: 'a_shop', do: 'shop', shop: 'sh_market' },
          { id: 'a_hp', do: 'stat', field: 'f_hp', op: 'add', amount: -1, who: 'ask' },
          { id: 'a_pts', do: 'score', amount: 500, who: 'ask' },
          { id: 'a_gold', do: 'stat', field: 'f_gold', op: 'add', amount: 5, who: 'ask' },
        ],
      },
      { hostNotes: L('He sells lanterns for 10 gold but will accept 7 if somebody rolls over 12 on the persuasion die.', '') },
    ),
    shape('el_gold', L('Enormous glittering pile of gold coins', 'Gold pile'), 300, 250, { class: 'item', item: 'f_gold', qty: 12 }),
    shape('el_trap', L('Pressure-plate arrow trap', 'Trap'), 700, 250, {
      class: 'hazard',
      actions: [{ id: 'a_trap', do: 'stat', field: 'f_hp', op: 'add', amount: -3, who: 'party' }],
    }),
    shape(
      'el_assassin',
      L('Secret Assassin of the Guild', 'Assassin'),
      1100,
      250,
      { class: 'npc', stats: [{ name: 'Poison', value: 7 }], statsShown: true },
      { secret: true },
    ),
    shape(
      'el_chest',
      L('Mysterious locked treasure chest', 'Chest'),
      300,
      600,
      { class: 'interactable', actions: [{ id: 'a_c', do: 'score', amount: 100, who: 'ask' }] },
      { secret: true },
    ),
    shape('el_door', L('Door to the Southern Catacombs', 'Door'), 1100, 800, { class: 'doorway', to: { map: 'm1', screen: 's_1_2' } }),
    shape('el_statue', L('Statue of the Founder', 'Statue'), 600, 800, undefined),
  );
  return {
    id: 'g_rpgroom',
    version: 2,
    title: 'Room',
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
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: long ? LONG_NAMES[i] : `Player ${i + 1}`, color: COLORS[i] })),
    rounds: [
      {
        id: 'r_rpg',
        name: 'Adventure',
        mode: 'rpg',
        world: 'w1',
        start: { map: 'm1', screen: 's_1_1' },
        hostNotes: L('Round note: keep it under twenty minutes and end at the catacombs.', ''),
      },
    ],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    statFields: [
      { id: 'f_hp', name: 'HP', type: 'number', start: 10, min: 0, max: 10, display: 'hearts', audience: 'hud' },
      { id: 'f_gold', name: 'Gold', type: 'number', start: 5, min: 0, symbol: '🪙', audience: 'hud', display: 'counter' },
      { id: 'f_doom', name: 'Doom', type: 'number', start: 7, min: 0, max: 99, audience: 'hidden', display: 'counter' },
      {
        id: 'i_sword',
        name: L('Legendary Sword of a Thousand Truths', 'Sword'),
        type: 'number',
        start: 1,
        min: 0,
        audience: 'sheet',
        onPlates: true,
        spendCost: 1,
      },
      { id: 'i_lantern', name: 'Lantern', type: 'number', start: 0, min: 0, audience: 'sheet', spendCost: 1 },
    ],
    shops: [
      {
        id: 'sh_market',
        name: 'Market',
        currency: 'score',
        stock: [
          { item: 'i_sword', price: 10, qty: null },
          { item: 'i_lantern', price: 5, qty: 3 },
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
            name: L('The Overworld of Eldermere', 'Overworld'),
            cols: 3,
            rows: 3,
            start: { screen: 's_1_1' },
            screens,
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: true,
            diagonals: true,
            wrap: false,
            transition: 'cut',
          },
        ],
        start: { map: 'm1', screen: 's_1_1' },
      },
    ],
  };
}

/** The audience window of the show being walked, if it has one. @type {import('playwright-core').Page | null} */
let audience = null;

/**
 * The test game opened and its adventure started, in one window or with the audience window.
 * @param {number} n
 * @param {boolean} two
 * @param {boolean} long
 */
async function host(n, two, long) {
  const tag = `${two ? 'audience window' : 'one window'}, ${n} players${long ? ', long names' : ''}`;
  audience = null;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (The update check: never the real GitHub.)
  await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await page.goto(pathToFileURL(file).href);
  await editorReady(page);
  await openGameFile(page, { name: 'room.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(makeGame(n, long))) });
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  if (two) {
    const [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    aud.on('pageerror', (e) => errors.push(`[${tag}, audience] ${e.message}`));
    await aud.waitForLoadState('domcontentloaded');
    audience = aud;
  } else await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await rpgBoxIn(page).locator('.rh').waitFor();
  // ✎ Improvise starts open on a new computer: the base state has it folded (the walk opens it).
  const fold = rpgBoxIn(page).locator('[data-improvise-fold]');
  if ((await fold.getAttribute('aria-expanded')) === 'true') await fold.click();
  await rpgBoxIn(page).locator('[data-improvise]').waitFor({ state: 'detached' });
  return { ctx, page, tag };
}

/** What the sideways check looks under: the host panel and every box opened from it (fixed boxes are outside it). */
const ROOTS = [
  '[data-host-panel]',
  '[data-over-tools]',
  '[role="menu"]',
  '[data-chips-more-list]',
  '[data-objects-more-list]',
  '[data-screen-notes-box]',
  '[data-host-info]',
].join(', ');

/**
 * Check 1's helper: every element in sight under `roots` that clips or scrolls across (`overflow-x` auto, scroll or
 * hidden) and holds more than its width. Inputs, selects and text areas are left out, and so is an element cut to "…"
 * (`text-overflow: ellipsis`: check 2's), and so are words kept for screen readers (1px wide) and the minimap's player
 * dots. Returns the offenders, each as its path, both widths and its first words.
 * @param {import('playwright-core').Page} page
 * @param {string} [roots]
 */
const sideways = (page, roots = ROOTS) =>
  page.evaluate((roots) => {
    /** @param {Element} el */
    const desc = (el) => {
      let s = el.tagName.toLowerCase();
      const cls = [...el.classList].filter((c) => !c.startsWith('svelte-') && !c.startsWith('s-')).join('.');
      if (cls) s += '.' + cls;
      for (const a of el.attributes) if (a.name.startsWith('data-') && !a.name.startsWith('data-svelte')) s += `[${a.name}]`;
      return s;
    };
    /** @param {Element} el */
    const path = (el) => {
      const a = [];
      for (let e = /** @type {Element | null} */ (el), i = 0; e && i < 4 && e !== document.body; e = e.parentElement, i++) a.unshift(desc(e));
      return a.join(' > ');
    };
    /** @type {string[]} */
    const out = [];
    const seen = new Set();
    for (const root of document.querySelectorAll(roots))
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (seen.has(el)) continue;
        seen.add(el);
        // (A minimap's player dots: initials on a picture, squeezed together by a crowd, each name in its tooltip, as the
        // cell's name is a label on it.)
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.closest('[inert], .mapbox .dots')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.textOverflow === 'ellipsis') continue;
        if (!/^(auto|scroll|hidden)$/.test(cs.overflowX)) continue;
        const r = el.getBoundingClientRect();
        // (1px or less: words kept for screen readers only, a tool button's put-away label.)
        if (!r.width || !r.height || el.clientWidth <= 1) continue;
        if (el.scrollWidth > el.clientWidth) {
          const words = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
          out.push(`${path(el)} ${el.clientWidth}/${el.scrollWidth} «${words}»`);
        }
      }
    return out;
  }, roots);

/**
 * A rectangle, rounded to the pixel.
 * @param {import('playwright-core').Locator} loc
 */
const rectOf = async (loc) => {
  const b = await loc.boundingBox();
  return b && [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
};

/**
 * The stage, for check 5: the host's in one window; with the audience window, the host's copy while the panel is beside
 * it ('under' while it's under it: the copy isn't what viewers see, and gives that panel room).
 * @param {import('playwright-core').Page} page
 */
const stageNow = async (page) =>
  JSON.stringify(audience && !(await hostPanelIn(page).evaluate((p) => p.matches('.side'))) ? 'under' : await rectOf(stageBoxIn(page)));

/**
 * Checks 1 and 5 in the state drawn now.
 * @param {import('playwright-core').Page} page
 * @param {string} label
 * @param {string} stage the stage's rectangle at the round's start, at this size (stageNow)
 */
async function checkState(page, label, stage) {
  const off = await sideways(page);
  assert(off.length === 0, `${label}: nothing scrolls sideways${off.length ? ` (${off.join(' | ')})` : ''}`);
  const now = await stageNow(page);
  assert(now === stage, `${label}: the stage keeps its size and place (${now} at the start ${stage})`);
}

/**
 * Walks the states at each size.
 * @param {import('playwright-core').Page} page
 * @param {string} tag
 * @param {number} n
 */
async function walk(page, tag, n) {
  const box = rpgBoxIn(page);
  for (const size of SIZES) {
    const [w, h] = size;
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const at = `${tag}, ${w}×${h}`;
    const stage = await stageNow(page);
    await checkState(page, `${at}, the base`, stage);

    // All players selected (by their number keys: Play's keys, whatever is in sight).
    for (let i = 1; i <= n; i++) await page.keyboard.press(String(i));
    const chips = box.locator('[data-host-players] > [data-player-row] .sel');
    assert(
      await until(async () => (await chips.evaluateAll((b) => b.filter((x) => x.getAttribute('aria-pressed') === 'true').length)) === n),
      `${at}: all ${n} selected`,
    );
    await checkState(page, `${at}, all selected`, stage);

    // A screen picked on the minimap (another one at the next size: the same one twice within 400ms would be a
    // double-click, which moves the party there).
    await box.locator(`.mapbox .cell[data-screen="${SIZES.indexOf(size) % 2 ? 's_2_0' : 's_0_0'}"]`).click();
    const cancel = box.getByRole('button', { name: 'Cancel', exact: true });
    await cancel.waitFor();
    await checkState(page, `${at}, a screen picked`, stage);
    await cancel.click();

    // ✎ Improvise open.
    await box.locator('[data-improvise-fold]').click();
    await box.locator('[data-improvise]').waitFor();
    await checkState(page, `${at}, ✎ Improvise open`, stage);
    await box.locator('[data-improvise-fold]').click();
    await box.locator('[data-improvise]').waitFor({ state: 'detached' });

    // Back to nothing selected, by the keys again (Esc would offer “↩ Select them again” for 5 s, at the next size).
    for (let i = 1; i <= n; i++) await page.keyboard.press(String(i));
    assert(
      await until(async () => (await chips.evaluateAll((b) => b.filter((x) => x.getAttribute('aria-pressed') === 'true').length)) === 0),
      `${at}: nothing selected`,
    );
  }
}

try {
  for (const [n, two, long] of /** @type {[number, boolean, boolean][]} */ ([
    [2, false, false],
    [8, false, false],
    [2, true, false],
    [8, true, false],
    [8, false, true],
    [8, true, true],
  ])) {
    const { ctx, page, tag } = await host(n, two, long);
    section(tag);
    await walk(page, tag, n);
    await ctx.close();
  }
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('rpgroom: all passed');
} catch (e) {
  await failureShots('rpgroom', browser);
  throw e;
} finally {
  await browser.close();
}
