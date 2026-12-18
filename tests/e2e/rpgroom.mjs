// @ts-check
// An adventure's host box at five window sizes (1024×768 to 1920×1080), in one window and with the audience window, with
// 2 and with 8 players (and a second pass of the 8-player shows with long names): docs/SEVEN-CHANGES-SPEC.md section 2.
// 1. Nothing scrolls sideways: under the host panel and the boxes opened from it, no element that clips or scrolls
//    across is narrower than what it holds, in every state walked (the base; all players selected; a screen picked on
//    the minimap; ✎ Improvise open; the character's card open with all players selected; a player's menu; the
//    character's menu; the 🏦 Bank with ＋ New token… open; 📝 Notes' box in one window).
// 2. No words cut: in the same states, nothing is cut to "…" but a chip's name past 14em and a minimap cell's name.
// 3. The basic controls in sight (the base state): the box doesn't scroll, and the pad, the map, every chip in sight (the
//    rest behind "＋N more ▾", whole too), the Objects line's lead, its first object and ✎ Improvise are whole in it. With
//    long names, in one window the box doesn't scroll, and in both the pad and the map are whole in it.
// 4. The folds work (one window, 1024×768, 8 players): "＋N more ▾" opens the folded chips inside the panel, a click on
//    one selects them (the button ringed), Esc closes it and keeps the selection; at 1920×1080 none is folded. The
//    objects' list (long names) opens a card from it and closes.
// 5. The stage keeps its size: its rectangle is the same in every state as at the round's start, at each size. With the
//    audience window, while the panel is beside the stage copy (under it, at 1024×768, the copy gives the panel room as
//    it always has: it isn't what viewers see, the audience window is).
// 6. The card (8 players, default names, all selected): in one window it lies inside the panel from the top of the
//    round's part (.act), as wide as it, at every size; at 1280×720 its buttons, its stats and ✕ are whole in it without
//    scrolling, and a button reads "→ Player 1, Player 2 +6" with all eight in its tooltip. With the audience window at
//    1280×720, it lies over the host notes under the stage copy, and the box holds what it held before it opened.
// 7. Menus, one window: a player's menu and the character's menu never scroll, lie inside the panel and never over the
//    stage, at every size; at 1280×720 one too tall for the panel in one column is in two or three columns (how tall
//    goes by the fonts: the character's menu just fits in one with CI's), ↓ from the first line reaches the second and
//    → reaches a line further right. With the audience window they never scroll either (the window holds them).
// 8. One window keeps its secrets: the two hidden objects' names are nowhere in the panel, the objects' list, or a hidden
//    one's card before 🫣 Peek (and the notes' box holds the notes).
// 9. New token, one window at 1280×720: 🏦 Bank, ＋ New token…: the box's ＋ Make token and Cancel are whole in the
//    Bank's menu, the menu doesn't scroll and no token of the list is drawn; Cancel brings them back.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  awardRowIn,
  editorReady,
  failureShots,
  hostPanelIn,
  launchChromium,
  openGameFile,
  openMenu,
  rpgBoxIn,
  section,
  stageBoxIn,
  until,
} from './helpers.mjs';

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
  '[role="dialog"][aria-label="Bank"]',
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
 * Check 2's helper: every element in sight under `roots` cut to "…" (`text-overflow: ellipsis` and holding more than
 * its width), but the two caps kept (a chip's name past 14em, a minimap cell's name: each whole in its tooltip).
 * @param {import('playwright-core').Page} page
 * @param {string} [roots]
 */
const cutShort = (page, roots = ROOTS) =>
  page.evaluate((roots) => {
    /** @type {string[]} */
    const out = [];
    const seen = new Set();
    for (const root of document.querySelectorAll(roots))
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (el.closest('[inert], [data-player-row] .who, .mapbox .nm')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.textOverflow !== 'ellipsis') continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || el.clientWidth <= 1) continue;
        if (el.scrollWidth > el.clientWidth) out.push(`${el.className} ${el.clientWidth}/${el.scrollWidth} «${(el.textContent || '').trim().slice(0, 40)}»`);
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
  const cut = await cutShort(page);
  assert(cut.length === 0, `${label}: no words cut to “…”${cut.length ? ` (${cut.join(' | ')})` : ''}`);
  const now = await stageNow(page);
  assert(now === stage, `${label}: the stage keeps its size and place (${now} at the start ${stage})`);
}

/**
 * An object's button: on the Objects here line, or (folded) in the list "＋N more ▾" opens.
 * @param {import('playwright-core').Page} page
 * @param {import('playwright-core').Locator} box
 * @param {string} name
 */
async function objectIn(page, box, name) {
  // (After the frames a fold takes: the box fits itself in the frame after a change.)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const onLine = box.locator('[data-objects-line] > [data-fold-item]:not([data-folded]) .obj', { hasText: name });
  if (await onLine.count()) return onLine.first();
  await box.locator('[data-objects-more]').click();
  const list = page.locator('[data-objects-more-list]');
  await list.waitFor();
  const inList = list.locator('.obj', { hasText: name });
  // (The list is the one way to it, unless the box has fitted itself again meanwhile.)
  await until(async () => (await inList.count()) > 0 || (await onLine.count()) > 0, { what: `${name} on the line or in its list` });
  return (await inList.count()) ? inList.first() : onLine.first();
}

/** Closes a "＋N more ▾" list left open (Esc closes it and nothing else). @param {import('playwright-core').Page} page */
async function closeLists(page) {
  const lists = page.locator('[data-chips-more-list], [data-objects-more-list]');
  if (await lists.count()) {
    await page.keyboard.press('Escape');
    await lists.first().waitFor({ state: 'detached' });
  }
}

/**
 * Check 3: the basic controls in sight in the base state. Returns what it found; `strict`: the box mustn't scroll
 * either (else only the pad and the map, whole with the box scrolled to its top).
 * @param {import('playwright-core').Page} page
 * @param {number} n
 */
const basics = (page, n) =>
  page.evaluate((n) => {
    const box = /** @type {HTMLElement} */ (document.querySelector('[data-rpg-box]'));
    box.scrollTop = 0;
    const b = box.getBoundingClientRect();
    /** @param {Element | null} e */
    const whole = (e) => {
      if (!e) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
    };
    const chips = [...box.querySelectorAll('.side > [data-host-players] > [data-player-row]')];
    const more = box.querySelector('[data-chips-more]');
    const moreShown = !!more && !(/** @type {HTMLElement} */ (more).hidden);
    const count = moreShown ? Number((more?.textContent ?? '').match(/\d+/)?.[0] ?? 0) : 0;
    const shown = chips.filter((c) => !c.hasAttribute('data-folded'));
    const line = box.querySelector('[data-objects-line]');
    return {
      scrolls: box.scrollHeight > box.clientHeight + 1,
      pad: whole(box.querySelector('[role="group"][aria-label="Move the party"]')),
      map: whole(box.querySelector('[data-minimap]')),
      chips: shown.every(whole) && (!moreShown || whole(more)) && shown.length + count === n,
      chipsSaid: `${shown.length} in sight (${shown.filter(whole).length} whole) + ${count}`,
      line:
        whole(line?.querySelector('.lead') ?? null) &&
        whole(line?.querySelector('[data-fold-item]:not([data-folded]) .obj') ?? null) &&
        whole(box.querySelector('[data-improvise-fold]')),
    };
  }, n);

/**
 * Check 4, the chips: "＋N more ▾" opens N chips inside the panel; a click on one selects that player (the button
 * ringed, the count one more); Esc closes the list and keeps the selection. Then nothing selected again.
 * @param {import('playwright-core').Page} page
 * @param {import('playwright-core').Locator} box
 * @param {string} at
 * @param {string} stage
 */
async function chipFolds(page, box, at, stage) {
  const more = box.locator('[data-chips-more]');
  assert(await more.isVisible(), `${at}: some chips are folded behind ＋N more ▾`);
  const count = Number(((await more.innerText()).match(/\d+/) ?? ['0'])[0]);
  await more.click();
  const list = page.locator('[data-chips-more-list]');
  await list.waitFor();
  await checkState(page, `${at}, the chips' list`, stage);
  const inList = list.locator('[data-player-row]');
  const where = await list.evaluate((l) => {
    const r = l.getBoundingClientRect();
    const p = /** @type {Element} */ (document.querySelector('[data-host-panel]')).getBoundingClientRect();
    return r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1;
  });
  assert(where && (await inList.count()) === count, `${at}: the list holds the ${count} folded chips, inside the panel`);
  const id = await inList.first().getAttribute('data-player-id');
  await inList.first().locator('.sel').click();
  assert(
    await until(
      async () => (await box.locator('[data-rpg-sel] .words').innerText()).includes('1 player') && (await more.evaluate((b) => b.classList.contains('has-on'))),
    ),
    `${at}: a click on one in the list selects them (the line counts 1 player, ＋N more ringed)`,
  );
  await page.keyboard.press('Escape');
  await list.waitFor({ state: 'detached' });
  assert(
    (await box.locator(`.side > [data-host-players] > [data-player-row][data-player-id="${id}"] .sel`).getAttribute('aria-pressed')) === 'true',
    `${at}: Esc closes the list and keeps the selection`,
  );
  // From the keys: Tab reaches it from the last chip in sight, Enter opens the list, and it keeps the keys (the list
  // coming makes the box fit itself again, which mustn't put the button away, even for a moment).
  await box.locator('.side > [data-host-players] > [data-player-row]:not([data-folded]) .score').last().focus();
  await page.keyboard.press('Tab');
  const has = () => more.evaluate((b) => b === document.activeElement);
  assert(await has(), `${at}: Tab reaches ＋N more ▾`);
  await page.keyboard.press('Enter');
  await list.waitFor();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert(await has(), `${at}: opened with Enter, ＋N more ▾ keeps the keys`);
  await page.keyboard.press('Escape');
  await list.waitFor({ state: 'detached' });
  await page.keyboard.press(String(Number(id?.replace(/\D/g, '')) || 1));
}

/**
 * Check 4, the objects (one window, 1024×768, long names): their "＋N more ▾" is shown; a click on an object in its
 * list opens that object's card and closes the list.
 * @param {import('playwright-core').Page} page
 * @param {import('playwright-core').Locator} box
 * @param {string} at
 * @param {string} stage
 */
async function objectFolds(page, box, at, stage) {
  const more = box.locator('[data-objects-more]');
  assert(await more.isVisible(), `${at}: some objects are folded behind ＋N more ▾`);
  await more.click();
  const list = page.locator('[data-objects-more-list]');
  await list.waitFor();
  await checkState(page, `${at}, the objects' list`, stage);
  const first = list.locator('.obj').first();
  const name = ((await first.innerText()).split(' · ')[0] ?? '').trim();
  await first.click();
  const card = page.locator('[data-over-tools]');
  await card.waitFor();
  assert((await list.count()) === 0, `${at}: a click on one in the list opens its card (${name}) and closes the list`);
  await page.keyboard.press('Escape');
  await card.waitFor({ state: 'detached' });
}

/**
 * Check 8: in one window the hidden objects' names are nowhere in the panel's text, the objects' list, or a hidden
 * one's card before 🫣 Peek.
 * @param {import('playwright-core').Page} page
 * @param {import('playwright-core').Locator} box
 * @param {string} at
 * @param {boolean} long
 */
async function secrets(page, box, at, long) {
  const names = long ? ['Secret Assassin of the Guild', 'Mysterious locked treasure chest'] : ['Assassin', 'Chest'];
  const said = async () => (await page.locator('[data-host-panel], [data-objects-more-list], [data-over-tools]').allInnerTexts()).join(' ');
  const leak = (t) => names.filter((x) => t.includes(x));
  assert(leak(await said()).length === 0, `${at}: the hidden objects' names aren't in the panel (${leak(await said())})`);
  const more = box.locator('[data-objects-more]');
  if (await more.isVisible()) {
    await more.click();
    await page.locator('[data-objects-more-list]').waitFor();
    assert(leak(await said()).length === 0, `${at}: nor in the objects' list`);
  }
  // (One in the list if it's open: it lies over the line.)
  const inList = page.locator('[data-objects-more-list] .obj.secret');
  const hidden = (await inList.count()) ? inList.first() : box.locator('[data-objects-line] > [data-fold-item]:not([data-folded]) .obj.secret').first();
  await hidden.click();
  await page.locator('[data-over-tools]').waitFor();
  assert(leak(await said()).length === 0, `${at}: nor on a hidden one's card before 🫣 Peek`);
  await page.keyboard.press('Escape');
  await page.locator('[data-over-tools]').waitFor({ state: 'detached' });
  await closeLists(page);
}

/**
 * The 🏦 Bank with ＋ New token… open: checks 1, 2 and 5; `nine`, check 9 (one window, 1280×720): the box's buttons
 * whole in the Bank's menu, which doesn't scroll, the list put away while it's open, back on Cancel.
 * @param {import('playwright-core').Page} page
 * @param {string} at
 * @param {string} stage
 * @param {boolean} nine
 */
async function bank(page, at, stage, nine) {
  const tools = hostPanelIn(page);
  await tools.locator('[data-bank-chip]').click();
  const menu = page.getByRole('dialog', { name: 'Bank' });
  await menu.waitFor();
  assert(await until(async () => (await menu.locator('[data-bank-token]').count()) > 0), `${at}: the Bank lists the game's tokens`);
  await menu.getByRole('button', { name: '＋ New token…' }).click();
  const tb = menu.locator('[data-token-box]');
  await tb.waitFor();
  await checkState(page, `${at}, the Bank with ＋ New token… open`, stage);
  if (nine) {
    const got = await menu.evaluate((m) => {
      const r = m.getBoundingClientRect();
      const whole = [...m.querySelectorAll('[data-token-box] .row button')].map((b) => {
        const q = b.getBoundingClientRect();
        return q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5 && q.left >= r.left - 0.5 && q.right <= r.right + 0.5;
      });
      // (The menu or the scroller in it.)
      const scrolls = [m, ...m.querySelectorAll('*')]
        .filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))
        .map((e) => `${e.className} ${e.clientHeight}/${e.scrollHeight}`)
        .join(' ');
      return { whole, scrolls, tokens: m.querySelectorAll('[data-bank-token]').length };
    });
    assert(
      got.whole.length >= 2 && got.whole.every(Boolean) && !got.scrolls && got.tokens === 0,
      `${at}: ＋ Make token and Cancel whole in the Bank's menu, which doesn't scroll, the list put away (${JSON.stringify(got)})`,
    );
  }
  await tb.getByRole('button', { name: 'Cancel' }).click();
  await tb.waitFor({ state: 'detached' });
  if (nine) assert((await menu.locator('[data-bank-token]').count()) > 0, `${at}: Cancel brings the list back`);
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
}

/** The menus found in columns in one window at 1280×720 (check 7's keys were tried in each): never none, by any fonts. */
let inColumns = 0;

/**
 * A right-click menu opened from `from`: checks 1 and 5, and in one window check 7 (`cols`: it's in columns there).
 * @param {import('playwright-core').Page} page
 * @param {string} label
 * @param {string} stage
 * @param {import('playwright-core').Locator} from
 * @param {boolean} cols
 */
async function menu(page, label, stage, from, cols) {
  await from.click({ button: 'right' });
  const m = openMenu(page);
  await m.waitFor();
  // (Placed in the frame after it's drawn, and a second time once in columns.)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await checkState(page, label, stage);
  if (audience) {
    // (With the audience window it goes by the pointer, as before, but a menu the window can hold never scrolls: too
    // tall for either side of the pointer, it goes over it.)
    const scrolls = await m.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
    assert(!scrolls, `${label}: it doesn't scroll, the window has room for it`);
  } else {
    const at = await m.evaluate((el, panelSel) => {
      const r = el.getBoundingClientRect();
      const p = /** @type {Element} */ (document.querySelector(panelSel)).getBoundingClientRect();
      const s = /** @type {Element} */ (document.querySelector('[data-stage-box]')).getBoundingClientRect();
      const c = /** @type {Element} */ (el.querySelector('.cols'));
      return {
        scrolls: el.scrollHeight > el.clientHeight + 1,
        inside: r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1,
        overStage: r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top,
        cols: Number(getComputedStyle(c).columnCount) || 1,
        rect: [r.left, r.top, r.width, r.height].map(Math.round).join(','),
        // (How tall it is in one column: its lines one under another, and its frame. And its room, the panel's height
        // 4 px in at each edge: a menu taller in one column goes into columns.)
        one: Math.round(
          [...c.children].reduce((t, k) => {
            const st = getComputedStyle(k);
            return t + k.getBoundingClientRect().height + parseFloat(st.marginTop) + parseFloat(st.marginBottom);
          }, 0) +
            r.height -
            c.getBoundingClientRect().height,
        ),
        room: Math.round(p.height - 8),
      };
    }, '[data-host-panel]');
    assert(!at.scrolls && at.inside && !at.overStage, `${label}: whole, inside the panel, never over the stage (${JSON.stringify(at)})`);
    // (Whether it needs columns goes by the fonts: lines a little shorter, and a menu that just fits stays in one. Its
    // column count is what its height in one column asks of its room, either way within a few px of it.)
    const want = at.one > at.room + 8 ? 'columns' : at.one < at.room - 8 ? 'one' : 'either';
    if (cols)
      assert(
        want === 'either' || (want === 'columns') === at.cols > 1,
        `${label}: ${at.one}px in one column, its room ${at.room}px: in ${at.cols} column${at.cols > 1 ? 's' : ''}`,
      );
    if (cols && at.cols > 1) {
      inColumns++;
      assert(at.cols === 2 || at.cols === 3, `${label}: in ${at.cols} columns (${at.one}px in one, its room ${at.room}px)`);
      const focused = () => m.evaluate((el) => [...el.querySelectorAll('button:not(:disabled)')].indexOf(/** @type {Element} */ (document.activeElement)));
      assert(await until(async () => (await focused()) === 0), `${label}: its first line has the keys`);
      await page.keyboard.press('ArrowDown');
      assert((await focused()) === 1, `${label}: ↓ from the first line reaches the second`);
      const left = async () => m.evaluate(() => /** @type {Element} */ (document.activeElement).getBoundingClientRect().left);
      const before = await left();
      await page.keyboard.press('ArrowRight');
      const after = await left();
      assert(after > before + 20, `${label}: → reaches a line further right (${Math.round(before)} → ${Math.round(after)})`);
    }
  }
  await page.keyboard.press('Escape');
  await m.waitFor({ state: 'detached' });
}

/**
 * The character's card, opened from the Objects here line with all players selected: checks 1 and 5, and check 6 when
 * `six` (8 players, default names; `big`: 1280×720, where its rows are checked too).
 * @param {import('playwright-core').Page} page
 * @param {string} at
 * @param {string} stage
 * @param {import('playwright-core').Locator} box
 * @param {boolean} six
 * @param {boolean} big
 */
async function card(page, at, stage, box, six, big) {
  const boxHeight = () => box.evaluate((b) => b.scrollHeight);
  const before = await boxHeight();
  await (await objectIn(page, box, 'Merchant')).click();
  const c = page.locator('[data-over-tools]');
  await c.locator('[data-who-row]').waitFor();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const label = `${at}, the character's card`;
  await checkState(page, label, stage);
  if (six) {
    const measure = () =>
      c.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const act = /** @type {Element} */ (document.querySelector('[data-rpg-box]')?.closest('.act')).getBoundingClientRect();
        const p = /** @type {Element} */ (document.querySelector('[data-host-panel]')).getBoundingClientRect();
        const info = document.querySelector('[data-host-info]')?.getBoundingClientRect();
        const within = (/** @type {DOMRect} */ a, /** @type {DOMRect | undefined} */ b) =>
          !!b && a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
        /** @param {Element | null} x */
        const whole = (x) => !!x && within(x.getBoundingClientRect(), r);
        const btns = [...el.querySelectorAll('.btns > button')];
        return {
          inPanel: within(r, p),
          inInfo: within(r, info),
          top: Math.round(r.top - act.top),
          width: Math.round(act.width - r.width),
          scrolls: el.scrollHeight > el.clientHeight + 1,
          whole: btns.every(whole) && [...el.querySelectorAll('.stat')].every(whole) && whole(el.querySelector('[aria-label="Close"]')),
          words: btns.map((b) => /** @type {HTMLElement} */ (b).innerText),
          titles: btns.map((b) => b.getAttribute('title') ?? ''),
          award: document.querySelector('[data-award-row]')?.getBoundingClientRect().top ?? null,
          bottom: r.bottom,
        };
      });
    let m = await measure();
    if (!audience) {
      assert(
        m.inPanel && m.top >= 0 && m.top <= 8 && m.width >= 0 && m.width <= 8,
        `${label}: inside the panel, from the round's part's top, as wide as it (${JSON.stringify(m).slice(0, 200)})`,
      );
      if (big) {
        // (A selection opens the Amount row: the card gives way to it, so points can still be given. Closed, the card
        // has the whole box and the tools row.)
        if (m.award !== null) {
          assert(m.bottom <= m.award, `${label}: it ends over the Amount row, which stays in sight (${m.bottom} ≤ ${m.award})`);
          await awardRowIn(page).getByRole('button', { name: '✕ Close' }).click();
          await awardRowIn(page).waitFor({ state: 'detached' });
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          m = await measure();
        }
        assert(!m.scrolls && m.whole, `${label}: its buttons, its stats and ✕ are whole in it, nothing scrolled (${JSON.stringify(m).slice(0, 200)})`);
        const i = m.words.findIndex((x) => x.endsWith('→ Player 1, Player 2 +6'));
        assert(i >= 0, `${label}: a button names two and a count (${m.words.join(' | ')})`);
        assert(
          m.titles[i].endsWith('For Player 1, Player 2, Player 3, Player 4, Player 5, Player 6, Player 7 & Player 8'),
          `${label}: its tooltip names all eight (${m.titles[i]})`,
        );
      }
    } else if (big) {
      assert(m.inInfo, `${label}: over the host notes under the stage copy (${JSON.stringify(m).slice(0, 120)})`);
      assert((await boxHeight()) === before, `${label}: the box holds what it held before (${await boxHeight()} vs ${before})`);
    }
  }
  await c.locator('[aria-label="Close"]').click();
  await c.waitFor({ state: 'detached' });
}

/**
 * An object's card is under a window opened while it's open (✎ Edit from it: the live screen editor; 👥 Players by I):
 * nothing of the card painted over the window.
 * @param {import('playwright-core').Page} page
 * @param {string} at
 * @param {import('playwright-core').Locator} box
 */
async function cardUnderWindows(page, at, box) {
  const c = page.locator('[data-over-tools]');
  /** @param {import('playwright-core').Locator} win */
  const over = async (win) =>
    c.evaluate(
      (el, w) => {
        const r = el.getBoundingClientRect();
        const wr = /** @type {Element} */ (w).getBoundingClientRect();
        // (Points of the card that the window's box covers too.)
        const pts = [];
        for (const fx of [0.2, 0.5, 0.8])
          for (const fy of [0.2, 0.5, 0.8]) {
            const x = r.left + r.width * fx;
            const y = r.top + r.height * fy;
            if (x > wr.left && x < wr.right && y > wr.top && y < wr.bottom) pts.push([x, y]);
          }
        // (What the window makes inert isn't hit by elementFromPoint, painted or not: let it be hit while this looks.)
        const inert = [...document.querySelectorAll('[inert]')];
        for (const x of inert) x.removeAttribute('inert');
        const onTop = pts.filter(([x, y]) => el.contains(document.elementFromPoint(x, y))).length;
        for (const x of inert) x.setAttribute('inert', '');
        return { checked: pts.length, onTop };
      },
      await win.elementHandle(),
    );
  const open = async () => {
    await (await objectIn(page, box, 'Merchant')).click();
    await c.locator('[data-who-row]').waitFor();
  };

  await open();
  await c.locator('[data-object-setup-fold]').click();
  await c.getByRole('button', { name: '✎ Edit', exact: true }).click();
  const editor = page.getByRole('dialog', { name: /^Edit .* live$/ });
  await editor.waitFor();
  if (await c.count()) {
    const m = await over(editor);
    assert(m.checked > 0 && m.onTop === 0, `${at}: the card isn't painted over the live screen editor opened from it (${JSON.stringify(m)})`);
  }
  await editor.getByRole('button', { name: 'Done' }).click();
  await editor.waitFor({ state: 'detached' });

  if (!(await c.count())) await open();
  await page.keyboard.press('i');
  const players = page.locator('.modal[role="dialog"]').filter({ hasText: 'Players' }).first();
  await players.waitFor();
  if (await c.count()) {
    const m = await over(players);
    assert(m.checked > 0 && m.onTop === 0, `${at}: the card isn't painted over 👥 Players opened while it's open (${JSON.stringify(m)})`);
  }
  await page.keyboard.press('Escape');
  await players.waitFor({ state: 'detached' });
  if (await c.count()) {
    await c.locator('[aria-label="Close"]').click();
    await c.waitFor({ state: 'detached' });
  }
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

    // 3. The basic controls in sight. (The Amount row a selection opened at the last size closed first: it takes the
    // box's room, and isn't the base state.)
    const closeAward = awardRowIn(page).getByRole('button', { name: '✕ Close' });
    if (await closeAward.count()) {
      await closeAward.click();
      await closeAward.waitFor({ state: 'detached' });
    }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const long = tag.includes('long');
    const got = await basics(page, n);
    // (With the audience window at 1280×720 the column's 353px are 13px short of the top row's two lines, the selection
    // line, the pad and the map, one chip and one object's line: the last-resort scroll, with what folding doesn't help
    // given back.)
    const short = audience && w === 1280 && h === 720;
    if (!long && short)
      assert(
        got.pad && got.map && (got.scrolls || (got.chips && got.line)),
        `${at}: the pad and the map whole in the box (it may scroll, its last resort) (${JSON.stringify(got)})`,
      );
    else if (!long)
      assert(
        !got.scrolls && got.pad && got.map && got.chips && got.line,
        `${at}: the box doesn't scroll, the pad, the map, the chips (or ＋N more), the Objects line's lead, first object and ✎ Improvise whole in it (${JSON.stringify(got)})`,
      );
    else
      assert(
        (audience || !got.scrolls) && got.pad && got.map,
        `${at}: ${audience ? '' : "the box doesn't scroll, "}the pad and the map whole in it (${JSON.stringify(got)})`,
      );

    // 4. The folds work (one window, 1024×768, 8 players; none folded at 1920×1080).
    if (!audience && n === 8 && !long && w === 1024) await chipFolds(page, box, at, stage);
    if (!audience && n === 8 && w === 1920 && !long) {
      const none = await box.evaluate((b) => ({
        folded: b.querySelectorAll('.side > [data-host-players] > [data-player-row][data-folded]').length,
        hidden: /** @type {HTMLElement} */ (b.querySelector('[data-chips-more]')).hidden,
      }));
      assert(none.folded === 0 && none.hidden, `${at}: no chip folded, ＋N more hidden (${JSON.stringify(none)})`);
    }
    if (!audience && long && w === 1024) await objectFolds(page, box, at, stage);

    // 8. One window keeps its secrets: the hidden objects' names nowhere in the panel (nor in the objects' list).
    if (!audience) await secrets(page, box, at, long);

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

    // One window: 📝 Notes' box, the notes whole (what its slot's tooltip holds, a line each).
    if (!audience) {
      const slot = box.locator('[data-screen-notes]');
      await slot.getByRole('button', { name: '📝 Notes' }).click();
      const notes = page.locator('[data-screen-notes-box]');
      await notes.waitFor();
      await checkState(page, `${at}, the notes' box`, stage);
      const tip = (await slot.getAttribute('title')) ?? '';
      const lines = await notes.evaluate((b) => [...b.children].map((c) => (c.textContent ?? '').replace(/^📝 /, '').trim()));
      assert(lines.join('\n') === tip, `${at}: the notes' box holds the notes whole, what its button's tooltip holds (${lines.join(' / ')})`);
      await page.keyboard.press('Escape');
      await notes.waitFor({ state: 'detached' });
    }

    // ✎ Improvise open.
    await box.locator('[data-improvise-fold]').click();
    await box.locator('[data-improvise]').waitFor();
    await checkState(page, `${at}, ✎ Improvise open`, stage);
    await box.locator('[data-improvise-fold]').click();
    await box.locator('[data-improvise]').waitFor({ state: 'detached' });

    // The character's card under a window opened while it's open (at the first size).
    if (SIZES.indexOf(size) === 0) await cardUnderWindows(page, at, box);

    // The character's card, all selected.
    await card(page, at, stage, box, n === 8 && !tag.includes('long'), w === 1280 && h === 720);

    // A player's menu and the character's menu (check 7 in one window).
    await menu(page, `${at}, a player's menu`, stage, box.locator('[data-host-players] > [data-player-row]').first(), w === 1280 && h === 720);
    await menu(page, `${at}, the character's menu`, stage, await objectIn(page, box, 'Merchant'), w === 1280 && h === 720);
    await closeLists(page);

    // 🏦 Bank, ＋ New token… open (check 9 in one window at 1280×720).
    await bank(page, at, stage, !audience && w === 1280 && h === 720);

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
  assert(inColumns > 0, `one window at 1280×720: ${inColumns} menus were in columns, and ↓ and → tried in each`);
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('rpgroom: all passed');
} catch (e) {
  await failureShots('rpgroom', browser);
  throw e;
} finally {
  await browser.close();
}
