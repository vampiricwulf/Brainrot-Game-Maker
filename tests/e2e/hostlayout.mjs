// The host panel's layout holds in every state: the fixed bar (↶ Undo, 📜 Log, 🚪 Exit) stays put from the board to a
// clue, a Daily Double, the Final, an RPG and a board-game round and the end screen; there's never more than one main
// (.primary) button, and one where the moment has a next step; a confirmation is one strip above the fixed bar (in one
// window over the tools row: the panel and the stage keep their size, nothing overlaps the fixed bar, its answers the
// panel's own size and the action row above it in sight); and beside the stage (RPG and board-game rounds on a wide window, with an audience window) the
// fixed bar is a grid with 🚪 Exit in its bottom-right cell, ↶ Undo and ↷ Redo in words and each group on one line (🔊
// Sound with 📺 Audience and ▭ Scores window ●, at 1280×720 and 1093×526). A Daily Double with three question slides keeps Next slide ▶
// the main button until its last slide (viewers see where it is: ● ● ○) and its flow row keeps its places (↩ Put back
// (keep tile) first, ▦ Done ▶ board last, 🙈 Hide answer in Done's place once the answer is up), a board game's own
// roll makes its turn box's slot ▶ Move, and the blue button ▶ Move Ann: 3 (the turn first in the box under the
// stage; beside it the slot within 96 px of it, where the dice's box goes under the turn box; what the move owes is
// listed in the blue button's cell), a box
// drawn on the RPG stage in one window leaves the stage its size, a confirmation leaves one main button (its own), ✔ / ✘
// hand the focus to the main button, and
// on a narrow window the fixed bar stays on one line (🚪 Exit at the right; ❔ Help as its sign up to 1040px, its word
// above, which opens the keys on During the game, where 💡 Show all tips again brings ⛶ Stage only's note back). With six
// players in a single window (at
// 1366×768, 1200×720, 1024×768 and 960×900, and a long Final name) the stage keeps one size from the board to a clue and
// with a player picked (the chips where they were on the board, each one's ✔ / ✘ at least 36×32 px and 6–8 px apart) (on a $1,000 clue too: a long name is cut short on ＋ Award and − Deduct, never the amount), and
// through a 🤝 partner clue from PARTNER UP! (the wheel, 📤 Hand out the cards) to ✔ Got it, its ✔ / ✘ in sight (the wheel's own
// bar too, and the players' chips where they fit), up to 1240px wide 🤫 Cards and 🎭 Deal… show as 🤫 and 🎭
// (named in full), 🔊 Sound opens in the host panel, and every Final wager box is in sight (the Final's own 🤫 cards
// under them: below the panel's foot, 🤫 1 card ↓ in the step's sticky row goes to them). A three-round game keeps the
// stage one size from the board to a clue with 🔇 Stop sounds (the round intro's music), a card out (🤫 Cards · 1 out, never a button more), both or neither on
// the board's tools row, in both its board rounds (the second's ▶ is a long Final name, cut short and named in full),
// from 960 to 1366px wide; at 1920 they keep their words. At 1366 and 1024px wide the crowded game's stage keeps the
// board's size through a Daily Double's splash and slides, a clue with two sounds on its slide and one with two slides,
// and at 1110 and 1184px through the two-slide clue (◀ Slide and ▦ Done ▶ board in words, its hint cut short). With 4
// and 8 players at 1280×720 and 1366×768, a 🤝 partner clue's box holds its actions once each, in sight (🎡 Spin for a
// partner, ⏱️ Start the countdown, ✔ Got it, its foot), the blue button (Show question ▶, then 👁 Reveal answer) in sight and
// within reach of the foot, nothing above it, the stage one size from PARTNER UP! to ✔ Got it; at 1280×720 a Daily
// Double's box opens at its top, its Wager row one line ending with True Daily Double, the blue Show question ▶ never
// greyed (a double-click on it shows the question once); with 8, a 🎯 Pick a player wheel's bar is one row and in sight,
// Spin! first and no Close (the blue button is Next ▶), landed too, and a wheel tile's bar the same with the blue Show
// question ▶ within 96 px of its Spin! (↩ Put back in sight, as on PARTNER UP! and a Daily Double's splash, where it
// leads the Wager row). At 1280×720 with long team names, the Final's reveal rows keep straight columns, one line each,
// Finish now… at the left of their box's foot, and the tools row folds behind ⋯ Tools,
// giving three rows or more their ✔ Right and ✘ Wrong in sight; at 1920×1080, where the rows fit, it stays out. From
// 360 to 1920px wide (big scores, ½ Halve and 0 Nullify, typed answers or none, one window or two) no control in a reveal
// row is drawn over another or past its row, the stage its size, and a panel scrolled down stays so as a row changes.
// A board-game round's box keeps one width from its title card to play, clear of the main button's cell; an RPG round's
// is clear of it on its title card and takes the whole row walking, with no blue button.
// Beside the stage at 1280×720, a zone's buttons in the turn box (the turn of a player in it) are each in sight.
// Four players' chips in a board game and an adventure (1280×800, 1920×1080, one window and two): the stage the board's
// size, every chip whole, the pad whole, and a number pressed moves neither the chips, the turn box (or the pad) nor the
// blue button; at 1280×720 they're whole.
// One window at 1280×720: Playing now's rows (the intro's music, a clue's sounds, an RPG round's music and a button's
// long sound) leave the stage its size and place, and the fixed bar in sight.
// On a phone (430 to 320px wide), in one window and with
// an audience window, the leave-round question's "Go to <a long round name> ▶" is cut short (its ▶ kept, named in full
// and in its tooltip), nothing in it past the window's edge and no sideways scroll; in one window the stage keeps its
// size.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  openMenu,
  appFile,
  cardsTool,
  boxHasAction,
  confirmStrip,
  flowIs,
  goOnCheck,
  mainButton,
  mainLabel,
  noSelection,
  notYet,
  openGameFile,
  openStartScores,
  packGame,
  quickInSight,
  selectedWords,
  stepButton,
  leaveAnswer,
  returningHost,
  revealAnyway,
  startNewGame,
  failureShots,
  assert,
  launchChromium,
  section,
  awardRowIn,
  boardIn,
  boardTilesIn,
  finalControlsIn,
  hostPanelIn,
  playerRowsIn,
  roundNavIn,
  stageBoxIn,
  statusLineIn,
  stored,
  until,
  toastsIn,
  toolsRowIn,
  resultsPath,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];

// A game with every kind of round: a board (a Daily Double on its first Speedruns tile), an RPG round, a board game and
// a Final (with a 🤫 card of its own).
const text = (id, t) => ({
  id,
  kind: 'text',
  text: t,
  x: 160,
  y: 340,
  w: 1600,
  h: 400,
  rotation: 0,
  opacity: 1,
  zIndex: 1,
  font: 'Arial',
  size: 72,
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
const slide = (id, t) => ({ background: { color: '#0a1a6b' }, elements: [text(id, t)] });
let n = 0;
const clue = (q, a, more = {}) => ({ id: `c${++n}`, value: null, type: 'standard', questionSlide: slide(`q${n}`, q), answerSlide: slide(`a${n}`, a), ...more });
const cats = ['Memes', 'Skibidi Lore', 'Minecraft', 'Rizz', 'Speedruns'];
const board = {
  id: 'r_board',
  name: 'Jeopardy!',
  mode: 'board',
  values: [200, 400, 600, 800, 1000],
  dailyDoubleCount: 1,
  categories: cats.map((c, ci) => ({
    id: `cat${ci}`,
    title: c,
    clues: [0, 1, 2, 3, 4].map((ri) =>
      ci === 4 && ri === 0
        ? clue('A Daily Double', 'Its answer', {
            type: 'dailyDouble',
            extraSlides: [2, 3].map((k) => ({ id: `dx${k}`, ...slide(`dxs${k}`, `Daily Double slide ${k}`) })),
          })
        : clue(`${c} ${ri}`, `Answer ${ci}.${ri}`),
    ),
  })),
};
const screens = [0, 1].map((c) => ({ id: `sc_${c}`, name: `Field ${c}`, col: c, row: 0, slide: { background: { color: '#553322' }, elements: [] } }));
const sp = (id, name, x, y, next) => ({ id, name, x, y, color: '#4363d8', next });
const game = {
  id: 'g_layout',
  version: 2,
  title: 'Layout Night',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: 15,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
    maxPlayers: 8,
    stream: { clueCaption: true },
  },
  players: ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i], startScore: 500 })),
  rounds: [
    board,
    { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' },
    {
      id: 'r_bg',
      name: 'Board game',
      mode: 'boardgame',
      slide: { background: { color: '#1d5e3a' }, elements: [] },
      // (Middle steals as a card: its card waits under the landing box, MERGES-3-SPEC §S.5.)
      spaces: [
        sp('b0', 'Start', 300, 300, ['b1']),
        { ...sp('b1', 'Middle', 900, 300, ['b2']), onLand: [{ id: 'mst', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } }] },
        sp('b2', 'Finish', 1500, 300, []),
      ],
      mover: { kind: 'dice', dice: 'dp1' },
      // (A zone with buttons of its own: on the turn of a player in it they show in the turn box, MERGES-3-SPEC §Z.5.)
      zones: [
        {
          id: 'z_shadow',
          name: 'Shadow Realm',
          slide: { background: { color: '#2a0845' }, elements: [] },
          actions: [
            { id: 'zd', do: 'dice', dice: 'd6' },
            { id: 'zp', do: 'score', amount: 100, who: 'ask' },
            { id: 'zg', do: 'goto', space: 'b0', who: 'party' },
            { id: 'zx', do: 'skip', turns: 1, who: 'party' },
          ],
        },
      ],
    },
    {
      id: 'r_final',
      name: 'Final Jeopardy!',
      mode: 'final',
      category: 'Internet History',
      questionSlide: slide('fq', 'The first video'),
      extraSlides: [{ id: 'fx2', ...slide('fq2', 'Uploaded in 2005') }],
      answerSlide: slide('fa', 'Me at the zoo'),
      timerSeconds: 30,
      allowNonPositive: true,
      cards: [{ id: 'fcard', name: 'Leader hint', to: 'playing', ...slide('fc', 'A hint') }],
    },
  ],
  media: [],
  audio: {},
  theme: {},
  wheels: [],
  dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
  statFields: [],
  items: [],
  // A tiebreaker with two question slides (a lead-in, then the question).
  tiebreaker: {
    questionSlide: slide('tq1', 'Tiebreaker lead-in'),
    extraSlides: [{ id: 'tx2', ...slide('tq2', 'Tiebreaker question') }],
    answerSlide: slide('ta', 'Tiebreaker answer'),
  },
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
          screens,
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
const gameFile = resultsPath('hostlayout.json');
writeFileSync(gameFile, JSON.stringify(game));

// A fake buzzer room (as in remotebuzz.mjs and popups.mjs): ▶ Start the room works, and the test says which phones joined.
function fakeRoom() {
  try {
    const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
    if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: 'https://buzz.test' }));
  } catch {}
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, init) => {
    if (String(url) === 'https://buzz.test/api/rooms' && init?.method === 'POST')
      return new Response(JSON.stringify({ code: 'BCDF', hostToken: 'secret' }), { status: 200, headers: { 'content-type': 'application/json' } });
    return realFetch(url, init);
  };
  const sockets = [];
  class FakeSocket {
    static OPEN = 1;
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      sockets.push(this);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        /** @type {any} */ (this).onopen?.({});
        /** @type {any} */ (this).onmessage?.({ data: JSON.stringify({ t: 'welcome', code: 'BCDF', protocol: 1, serverNow: Date.now() }) });
      }, 20);
    }
    send() {}
    close() {
      this.readyState = 3;
    }
  }
  window.WebSocket = /** @type {any} */ (FakeSocket);
  /** @type {any} */ (window).__say = (m) => sockets.at(-1)?.onmessage?.({ data: JSON.stringify(m) });
}

try {
  // 1280×900: not wide for its height, so the panel stays under the stage in every round.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // (A host who used it before: ❔ Help's dot for what moved shows.)
  await returningHost(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => (errors.push('dialog: ' + d.message()), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameFile);
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await hostPanelIn(page).waitFor();
  // (Its categories are revealed with a click: the status line says where that's at, not "Pick a tile". Skip it.)
  await page.getByRole('button', { name: 'Skip intro' }).waitFor();
  const introStatus = await statusLineIn(page).innerText();
  assert(
    /Revealing the categories: \d+ of \d+/.test(introStatus) && !introStatus.includes('Pick a tile'),
    `during the category reveal the status line says so (${introStatus.replace(/\s+/g, ' ')})`,
  );
  await page.getByRole('button', { name: 'Skip intro' }).click();
  // ⛶ Stage only in one window: the first time, a note says how to get the controls back.
  // (A fake clock from here, which still runs as time goes, so the note's 3.5 s, set by this click, can be run past at
  // once below instead of waited out.)
  await page.clock.install();
  await page.getByRole('button', { name: '⛶ Stage only', exact: true }).click();
  await toastsIn(page, { hasText: 'Press H to bring the controls back' }).waitFor();
  await page.keyboard.press('h');
  await page.getByRole('button', { name: '⛶ Stage only', exact: true }).waitFor();
  assert(true, '⛶ Stage only says “Press H to bring the controls back” the first time, and H does');
  // ❔ Help at the bar's end: the keys window, on During the game, its foot with the guide and 💡 Show all tips again
  // (⛶ Stage only's note shows again: its once-only mark is gone, and set again by the next ⛶ Stage only).
  // (Its dot: what moved lately, not shown on this computer yet. The keys window opens on it, and it goes.)
  const movedDot = hostPanelIn(page).locator('.fixed [data-moved-dot]');
  assert((await movedDot.count()) === 1, '❔ Help has a dot while what moved lately is new here');
  await hostPanelIn(page).locator('.fixed').getByRole('button', { name: '❔ Help' }).click();
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await help.waitFor();
  assert(
    (await help.getByRole('button', { name: 'During the game', exact: true }).getAttribute('aria-pressed')) === 'true' &&
      (await help.getByRole('button', { name: '📖 How to host ↗' }).count()) === 1,
    '❔ Help opens the keys window on During the game, 📖 How to host ↗ at its foot',
  );
  const moved = help.locator('[data-what-moved]');
  assert(
    (await moved.evaluate((d) => d.open)) &&
      (await moved.innerText()).includes('↩ Put back (keep tile)') &&
      (await moved.innerText()).includes('📊 Scores → 📊 Scoreboard') &&
      (await movedDot.count()) === 0,
    '“What moved lately” is open at the top (↩ Put back, the renames), and ❔ Help’s dot is gone',
  );
  // (Its blue button's group says N and the check's keys; nothing is turned off yet, so no "Not asked about" list.)
  assert(
    (await help.locator('section', { hasText: 'The blue button and the check' }).locator('tr td:first-child').first().innerText()) === 'N' &&
      (await help.locator('[data-quiet]').count()) === 0,
    '❔ Help: the blue button’s keys (N first), and no list of kinds not asked about while none is',
  );
  await help.getByRole('button', { name: '💡 Show all tips again' }).click();
  await help.getByRole('button', { name: '✓ Tips will show again' }).waitFor();
  await help.getByRole('button', { name: 'Done' }).click();
  await help.waitFor({ state: 'detached' });
  // (Past the first note's 3.5 seconds, so a note now is the new one.)
  await page.clock.runFor(3600);
  await page.getByRole('button', { name: '⛶ Stage only', exact: true }).click();
  assert(
    await toastsIn(page, { hasText: 'Press H to bring the controls back' })
      .waitFor({ timeout: 2000 })
      .then(
        () => true,
        () => false,
      ),
    '💡 Show all tips again: the next ⛶ Stage only says how to get the controls back again',
  );
  await page.keyboard.press('h');
  await page.getByRole('button', { name: '⛶ Stage only', exact: true }).waitFor();

  const btn = (name) => hostPanelIn(page).locator('.fixed').getByRole('button', { name, exact: true });
  const box = async (l) => {
    const b = await l.boundingBox();
    return b && { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  };
  /** Where the fixed bar's buttons are, and how many main buttons the panel shows. */
  async function look() {
    await page.waitForTimeout(450);
    return {
      exit: await box(btn('🚪 Exit')),
      undo: await box(btn('↶ Undo')),
      log: await box(btn('📜 Log')),
      primaries: await hostPanelIn(page).locator('button.primary:visible').count(),
    };
  }
  const states = {};
  const nextRound = async () => {
    await page.waitForTimeout(450);
    await roundNavIn(page).locator('button', { hasText: '▶' }).click();
    await confirmStrip(page).waitFor();
    await page.waitForTimeout(450);
    await leaveAnswer(page).click();
  };

  section('The fixed bar stays put, one main button at most');
  states.board = await look();
  // A right-click on a gap in the host panel shows nothing: never the browser's menu (on stream, with its Reload). A box
  // to type in keeps it (cut, copy, paste).
  const rightClick = async (x, y) => {
    await page.evaluate(() => window.addEventListener('contextmenu', (e) => (window.__menuTaken = e.defaultPrevented), { once: true }));
    await page.mouse.click(x, y, { button: 'right' });
    return page.evaluate(() => window.__menuTaken);
  };
  const gap = await page.evaluate(() => {
    const r = document.querySelector('.panel .fixed').getBoundingClientRect();
    for (let x = r.left + 2; x < r.right; x += 3) {
      const hit = document.elementFromPoint(x, r.top + r.height / 2);
      if (hit?.closest('.panel') && !hit.closest('button, a, input, select, textarea, [data-player-id]')) return { x, y: r.top + r.height / 2 };
    }
  });
  assert(gap && (await rightClick(gap.x, gap.y)) === true, 'a right-click on a gap in the host panel gets no browser menu');
  /**
   * On a laptop (1280×720) a right-click on `target` opens its own lines first, then the moment's (↶ Undo, ⬛ Be right
   * back), and the whole menu is in the window without scrolling. The window goes back to 1280×900 after.
   */
  const menuFitsAt720 = async (target, own, what) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    await target.click({ button: 'right' });
    const menu = page.locator('.cm[role="menu"]');
    await menu.waitFor();
    await page.waitForTimeout(100);
    const said = await menu.evaluate((m) => ({
      lines: [...m.querySelectorAll('.heading, [role="menuitem"]')].map((n) => n.textContent.trim()),
      scrolls: m.scrollHeight > m.clientHeight + 1,
      box: m.getBoundingClientRect().toJSON(),
    }));
    const b = said.box;
    assert(
      said.lines[1]?.startsWith(own) &&
        said.lines.some((l) => l.startsWith('↶ Undo')) &&
        said.lines.some((l) => l.startsWith('⬛ Be right back')) &&
        !said.scrolls &&
        b.y >= 0 &&
        b.bottom <= 720 &&
        b.x >= 0 &&
        b.right <= 1280,
      `1280×720: ${what}’s right-click leads with its own lines, then the moment’s (↶ Undo, ⬛ Be right back), all in the window without scrolling (${said.lines.length} lines, ${[b.x, b.y, b.width, b.height].map(Math.round).join()}${said.scrolls ? ', scrolls' : ''}; its first two “${said.lines.slice(0, 2).join(' | ')}”)`,
    );
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(300);
  };
  await menuFitsAt720(boardTilesIn(page).first(), '▶ Open', 'a tile');
  // ⏱️ Start and its seconds box only where a clock fits: not on the board (T and the stage's menu still start one, and
  // the status line keeps its height).
  const statusH = async () => Math.round((await statusLineIn(page).boundingBox()).height);
  const boardStatusH = await statusH();
  assert(
    (await page.getByLabel('Countdown seconds').count()) === 0 && (await statusLineIn(page).locator('.tc').count()) === 0,
    'on the board the status line has no ⏱️ Start or seconds box',
  );
  await page.keyboard.press('t');
  await statusLineIn(page).locator('.tc .left').waitFor();
  assert(
    (await statusH()) === boardStatusH,
    'T starts a countdown on the board all the same, and its ⏱️ shows in the status line to pause or put away (the line one height)',
  );
  await statusLineIn(page).getByRole('button', { name: 'Hide countdown' }).click();
  await statusLineIn(page).locator('.tc').waitFor({ state: 'detached' });
  assert((await statusH()) === boardStatusH, 'put away (✕), it goes from the board’s status line, the line one height');
  await stageBoxIn(page)
    .locator('.stage')
    .click({ button: 'right', position: { x: 5, y: 5 } });
  const clockMenu = page.getByRole('menuitem', { name: /⏱️ Start the countdown/ });
  await clockMenu.waitFor();
  await clockMenu.click();
  await statusLineIn(page).locator('.tc .left').waitFor();
  await statusLineIn(page).getByRole('button', { name: 'Hide countdown' }).click();
  await statusLineIn(page).locator('.tc').waitFor({ state: 'detached' });
  assert(true, 'the stage’s menu on the board has ⏱️ Start the countdown (T), which starts one');
  // A double-click on the tile in the stage's middle: it opens, and its second click, on the question's words now, turns
  // nothing blue on stream (nor does Ctrl+A).
  const stageMid = await stageBoxIn(page)
    .locator('.stage')
    .boundingBox()
    .then((s) => ({ x: s.x + s.width / 2, y: s.y + s.height / 2 }));
  await page.mouse.dblclick(stageMid.x, stageMid.y);
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await page.keyboard.press('Control+a');
  assert(await noSelection(page), `a double-click on a tile, the second click on the question, and Ctrl+A select nothing (${await selectedWords(page)})`);
  states.clue = await look();
  // (A clue: ⏱️ Start and its seconds box are back, the status line one height.)
  const timerBox = await page.getByLabel('Countdown seconds').boundingBox();
  assert(
    (await statusH()) === boardStatusH &&
      (await statusLineIn(page)
        .getByRole('button', { name: /^Start \d+s$/ })
        .count()) === 1,
    'in a clue the status line has ⏱️ Start and its seconds box, and keeps its height',
  );
  assert((await rightClick(timerBox.x + 8, timerBox.y + timerBox.height / 2)) === false, 'a box to type in keeps the browser’s menu (cut, copy, paste)');
  assert((await mainLabel(page)) === '👁 Reveal answer', 'in a clue the main button is 👁 Reveal answer');
  // ✔ greys out once pressed: the focus goes on to the main button, not lost to the page.
  await page.getByRole('button', { name: /^Right: Ann/ }).click();
  await page.waitForTimeout(100);
  assert(await mainButton(page).evaluate((b) => b === document.activeElement), '✔ pressed (it greys out): the focus goes to the main button');
  await page.keyboard.press('Control+z');
  // (Undone: the scores are tied again, as the end of this test wants.)
  await page.waitForFunction(() => document.querySelector('.panel .fixed button')?.title === 'Nothing to undo');
  await page.keyboard.press('1');
  states.answering = await look();
  // (＋ Award names who: on the button the player's name is apart, to be cut short on a crowded row. Green, never blue.)
  assert(
    (await awardRowIn(page).locator('button.good', { hasText: 'Ann' }).count()) === 1 &&
      (await awardRowIn(page).locator('button.primary').count()) === 0 &&
      (await flowIs(page, '👁 Reveal answer')),
    'someone answering: ＋ Award Ann is green, never blue; the blue button is still 👁 Reveal answer',
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  // The Daily Double: its wager, then its question.
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(4)
    .click();
  await page.locator('.dd input[type=number]').waitFor();
  states.ddWager = await look();
  assert(
    (await statusLineIn(page).innerText()).includes('Daily Double: who picked it, and their wager'),
    'the status line says what the Daily Double screen wants (no lone “·”)',
  );
  assert(
    (await flowIs(page, 'Show question ▶')) && (await mainButton(page).isEnabled()),
    'the Daily Double’s blue button is Show question ▶, never greyed (with no wager it keeps the keys in the box)',
  );
  await page.locator('.dd .chip', { hasText: 'Bob' }).click();
  // (The picked chip is filled with the player's color: their score on it reads like their name.)
  const ddScore = await page.locator('.dd .chip[aria-pressed="true"] .score').evaluate((el) => {
    const rgb = (c) =>
      c
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    const lum = (c) => {
      const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [x, y] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el.closest('.chip')).backgroundColor)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  });
  assert(ddScore >= 4.5, `the Daily Double's picked player chip shows their score at ${ddScore.toFixed(2)}:1`);
  await page.locator('.dd input[type=number]').fill('100');
  // A double-click on Show question ▶: its second click doesn't land on what the button turns into (Next slide ▶ here,
  // 👁 Reveal answer on a one-slide clue).
  await mainButton(page).dblclick();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('DD'));
  await page.waitForTimeout(200);
  assert(
    /Next slide/.test(await mainLabel(page)) && (await statusLineIn(page).innerText()).includes('Answer hidden'),
    `a double-click on Show question ▶ only shows the question: no slide skipped, no answer shown (main button: ${await mainLabel(page)})`,
  );
  assert((await page.getByRole('button', { name: /^✘ Wrong Bob/ }).count()) === 1, '✘ Wrong names the player, like ✔ Right (✘ Wrong Bob)');
  states.ddQuestion = await look();
  // Its player is picked (＋ Award Bob is ready), but there are slides still to show: Next slide ▶ is the main button.
  assert(
    (await mainLabel(page)) === 'Next slide ▶' && (await mainButton(page).evaluate((b) => b.classList.contains('primary'))),
    'a Daily Double with three slides: Next slide ▶ is the main button, its player picked or not',
  );
  const pips = stageBoxIn(page).locator('[data-slide-pips]');
  assert((await pips.getAttribute('aria-label')) === 'Slide 1 of 3', 'viewers see where the clue is (Slide 1 of 3, as dots)');
  // A clue's buttons keep their places: ↩ Put back (keep tile) at the far left of the flow row (not in the status line),
  // the row's other places at its right end, ▦ Done ▶ board last and quiet, the row's width away from Put back. As the
  // clue goes on (its last slide, then its answer) nothing in the row moves: 👁 Reveal answer leaves its place empty once
  // it's the blue button's, and 🙈 Hide answer takes ▦ Done ▶ board's.
  const flowAt = () =>
    page.evaluate(() => {
      const r = (el) => el?.getBoundingClientRect();
      const row = document.querySelector('.panel [data-flowrow]');
      const pb = r(row?.querySelector('[data-flow="putback"]'));
      const places = [...(row?.querySelectorAll('[data-flow-slots] [data-flow]') ?? [])];
      const end = places.at(-1);
      return {
        pbFirst: !!row && row.querySelector('button') === row.querySelector('[data-flow="putback"]'),
        inStatus: !!document.querySelector('.panel .status [data-flow="putback"]'),
        pbX: Math.round(pb?.x ?? -1),
        pbRight: Math.round(pb ? pb.x + pb.width : -1),
        amountX: Math.round(r(row?.querySelector('input[type=number]'))?.x ?? -1),
        pagerX: Math.round(r(row?.querySelector('[data-flow="pager"]'))?.x ?? -1),
        endLeft: Math.round(r(end)?.x ?? -1),
        endRight: Math.round(end ? r(end).x + r(end).width : -1),
        endGhost: !!end?.classList.contains('ghost'),
        rowH: Math.round(r(row)?.height ?? 0),
        nextLeft: Math.round(r(document.querySelector('.panel [data-next]')).x),
        places: places.map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
      };
    });
  const f1 = await flowAt();
  assert(
    f1.pbFirst &&
      !f1.inStatus &&
      f1.pbRight <= f1.amountX &&
      f1.places.join() === '◀ Slide,👁 Reveal answer,▦ Done ▶ board' &&
      f1.endGhost &&
      f1.endRight <= f1.nextLeft &&
      f1.endLeft - f1.pbRight > 200,
    `a clue's flow row: ↩ Put back (keep tile) first, before the Amount box, none in the status line; ◀ Slide, 👁 Reveal answer and a quiet ▦ Done ▶ board at its right end, before the blue button, far from Put back (${JSON.stringify(f1)})`,
  );
  // A long clue caption stops short of the dots instead of running under them.
  const capGap = await page.evaluate(() => {
    const cap = document.querySelector('.stage-box .caption');
    if (!cap) return null;
    cap.textContent = 'A VERY LONG CATEGORY NAME FOR THE CAPTION · '.repeat(4);
    return document.querySelector('.stage-box [data-slide-pips]').getBoundingClientRect().left - cap.getBoundingClientRect().right;
  });
  assert(capGap !== null && capGap > 0, `a long clue caption ends before the slide dots (gap ${capGap}px)`);
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Slide 3 of 3'));
  assert((await pips.getAttribute('aria-label')) === 'Slide 3 of 3', 'the dots follow the slides');
  assert(
    (await awardRowIn(page).locator('button.primary').count()) === 0 && (await flowIs(page, '👁 Reveal answer')),
    'on its last slide the blue button is 👁 Reveal answer (＋ Award Bob is green)',
  );
  const f2 = await flowAt();
  assert(
    f2.places.join() === '◀ Slide,▦ Done ▶ board' && f2.pbX === f1.pbX && f2.pagerX === f1.pagerX && f2.endRight === f1.endRight && f2.rowH === f1.rowH,
    `on its last slide 👁 Reveal answer's place in the row stays empty (the blue button reveals) and nothing else moves (${JSON.stringify(f2)})`,
  );
  await page.keyboard.press('r');
  await pips.waitFor({ state: 'detached' });
  assert(true, 'the dots go when the answer shows');
  await hostPanelIn(page).locator('[data-flowrow] [data-flow="reveal"]', { hasText: 'Hide answer' }).waitFor();
  const f3 = await flowAt();
  assert(
    f3.places.join() === '🙈 Hide answer' && (await flowIs(page, '▦ Done ▶ board')) && f3.pbX === f1.pbX && f3.endRight === f1.endRight && f3.rowH === f1.rowH,
    `the answer up: 🙈 Hide answer in ▦ Done ▶ board's place (the blue button is ▦ Done ▶ board), ◀ Slide's place kept, ↩ Put back where it was (${JSON.stringify(f3)})`,
  );
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();

  // A confirmation is one strip above the fixed bar: in one window it lies over the tools row, so the panel and the stage
  // viewers see keep their size, and nothing overlaps the fixed bar.
  await page.waitForTimeout(450);
  const panelH = (await box(hostPanelIn(page))).h;
  const stageAt = await box(stageBoxIn(page));
  await btn('🚪 Exit').click();
  await confirmStrip(page).waitFor();
  const strip = await box(confirmStrip(page));
  const grown = (await box(hostPanelIn(page))).h - panelH;
  const stageAsked = await box(stageBoxIn(page));
  assert(
    grown === 0 && stageAsked.h === stageAt.h && stageAsked.w === stageAt.w,
    `one window: Exit asks in one strip, and the panel and the stage keep their size (${grown}px, stage ${stageAt.w}×${stageAt.h} → ${stageAsked.w}×${stageAsked.h}, the strip ${strip.h}px)`,
  );
  const tools = await box(toolsRowIn(page));
  assert(
    strip.y + strip.h >= tools.y + tools.h - 1 && strip.y <= tools.y + 1,
    `the strip lies over the tools row (strip ${strip.y}+${strip.h}, tools ${tools.y}+${tools.h})`,
  );
  const fixedBar = await box(hostPanelIn(page).locator('.fixed'));
  assert(strip.y + strip.h <= fixedBar.y && strip.w > fixedBar.w * 0.9, 'the strip spans the panel, right above the fixed bar (no button under it)');
  // Its answers are the panel's own size (as tall as the tools row's buttons, not small), and still the strip covers no
  // more than the tools row and the gap above it: the main button's row stays in sight.
  const askH = await confirmStrip(page)
    .getByRole('button', { name: 'Stay' })
    .evaluate((b) => b.getBoundingClientRect().height);
  const toolH = await toolsRowIn(page)
    .locator('button')
    .first()
    .evaluate((b) => b.getBoundingClientRect().height);
  const actFoot = await hostPanelIn(page)
    .locator('.act')
    .evaluate((a) => a.getBoundingClientRect().bottom);
  assert(
    Math.abs(askH - toolH) <= 1 && strip.y >= actFoot - 1,
    `the strip's answers are as tall as the tools row's buttons (${askH} / ${toolH}px), and it starts below the action row (${strip.y} / ${Math.round(actFoot)})`,
  );
  // (What it lies over is out of the keys' reach: Shift+Tab from its Stay never lands on a hidden tool or ▶.)
  await page.waitForFunction(() => document.activeElement?.closest('.confirm') && document.activeElement.textContent?.includes('Stay'));
  await page.keyboard.press('Shift+Tab');
  const behind = await page.evaluate(() => ({
    inTools: !!document.activeElement?.closest('.toolsrow'),
    text: document.activeElement?.textContent?.trim() ?? '',
  }));
  assert(!behind.inTools, `one window: Shift+Tab from the strip doesn't reach the tools row under it (${behind.text})`);
  await confirmStrip(page).getByRole('button', { name: 'Stay' }).focus();
  const exitAsked = await box(btn('🚪 Exit'));
  assert(exitAsked.x === states.board.exit.x, '🚪 Exit keeps its place while it asks');
  await confirmStrip(page).getByRole('button', { name: 'Stay' }).click();
  await confirmStrip(page).waitFor({ state: 'detached' });
  // The keys go back to what asked, not to the panel's first button (↶ Reopen …, which would change the game).
  await page.waitForFunction(() => document.activeElement?.matches('.panel .fixed button') && document.activeElement.textContent?.includes('🚪 Exit'));
  assert(true, 'Stay gives the keys back to 🚪 Exit');

  await nextRound();
  await statusLineIn(page, { hasText: 'Adventure' }).waitFor();
  // A round with no tile to pick (nor a title card here): the keys go on from its own controls, not the timer's Start.
  await page.waitForFunction(() => document.activeElement?.matches('.panel .mode-host button'));
  assert(true, `Yes into an Adventure round puts the keys on its own controls (${await page.evaluate(() => document.activeElement?.textContent?.trim())})`);
  states.rpg = await look();
  // One window: the stage keeps its size while a box is drawn on the RPG stage, when it's let go (the RPG box's one
  // selection line says who) and after a click on an empty spot clears it (↩ Select them again in that line).
  {
    const stageH = async () => Math.round((await stageBoxIn(page).boundingBox()).height);
    const before = await stageH();
    const pane = await stageBoxIn(page).locator('.rpg .pane').first().boundingBox();
    const [a, b] = [
      [0.04, 0.05],
      [0.96, 0.9],
    ].map(([fx, fy]) => ({ x: pane.x + pane.width * fx, y: pane.y + pane.height * fy }));
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await stageBoxIn(page).locator('.rpg .band').waitFor();
    const held = await stageH();
    await page.mouse.up();
    await page.locator('.rh [data-rpg-sel]', { hasText: 'Selected: 3 players' }).waitFor();
    assert(
      ((await page.locator('.rh [data-rpg-sel] .words').getAttribute('title')) ?? '').includes('Ann, Bob, Cy'),
      'the selection line counts them, its tooltip names them',
    );
    const letGo = await stageH();
    await page.mouse.click(a.x, a.y);
    await page.locator('.rh [data-rpg-sel]').getByRole('button', { name: '↩ Select them again' }).waitFor();
    const cleared = await stageH();
    assert(
      held === before && letGo === before && cleared === before,
      `one window: the RPG stage keeps its size while a box is drawn, let go and cleared (${before}, ${held}, ${letGo}, ${cleared})`,
    );
  }
  await nextRound();
  await statusLineIn(page, { hasText: 'Board game' }).waitFor();
  states.boardgame = await look();
  await menuFitsAt720(stageBoxIn(page).locator('[data-space="b2"]'), '🗂 Open its card', 'a board-game space');
  const turnSlot = page.locator('.bh [data-step]');
  const slotSays = () =>
    turnSlot.evaluate((b) =>
      [...b.childNodes]
        .filter((n) => n.nodeName !== 'KBD')
        .map((n) => n.textContent)
        .join('')
        .trim(),
    );
  // (HOST-UX-SPEC 3.2: the blue button walks the turn, 🎲 Roll ▶ first; the turn box's slot says the same, for a click.)
  assert(
    (await mainLabel(page)) === '🎲 Roll ▶' && (await slotSays()).startsWith('🎲 Roll'),
    `a board-game turn: the blue button is 🎲 Roll ▶, the turn box's one slot 🎲 Roll (${await mainLabel(page)} · ${await slotSays()})`,
  );
  // The turn first in the round's box, its slot within reach of the blue button (from the slot's foot to the blue
  // button's top: 96 px at most), as the 🤝 foot's and a wheel tile's are: beside the stage, where the turn's part sits at
  // the column's foot (at 1280×720, below). Under the stage the box starts with the turn (the turn order, ✎ Edit board's
  // line and, on a window 900 px tall or more, the players' names after it), its slot in sight where a click reaches it;
  // its distance to the blue button is logged.
  const turnReach = (p) =>
    p.evaluate(() => {
      const slot = document.querySelector('.bh [data-step]').getBoundingClientRect();
      const main = document.querySelector('.panel [data-next]').getBoundingClientRect();
      return Math.round(main.top - slot.bottom);
    });
  const reachUnder = await turnReach(page);
  console.log(`    (under the stage at 1280×900: the turn box's slot is ${reachUnder} px above the blue button)`);
  const underParts = await page.locator('.bh').evaluate((b) =>
    // (The turn order and ✎ Edit board's line share one row, HOST-UX-SPEC 4.2: its parts count as the box's.)
    [...b.children]
      .flatMap((c) => ('boardRow' in c.dataset ? [...c.children] : [c]))
      .flatMap((c) => ('turnPart' in c.dataset ? ['turn'] : 'turnOrder' in c.dataset ? ['order'] : c.classList.contains('more') ? ['more'] : [])),
  );
  // The players' names are the panel's chips now, right above the box (the Players line is gone).
  const chipsAbove = await page.evaluate(() => {
    const chips = document.querySelector('[data-host-players]')?.getBoundingClientRect();
    const box = document.querySelector('.bh')?.getBoundingClientRect();
    return !!chips && !!box && !document.querySelector('[data-board-players]') && chips.bottom <= box.top + 1;
  });
  const slotInSight = await turnSlot.evaluate((b) => {
    const r = b.getBoundingClientRect();
    return r.bottom <= innerHeight && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  assert(
    underParts.join() === 'turn,order,more' && slotInSight && chipsAbove,
    `under the stage the round's box starts with the turn, its slot in sight, the players' chips above it (${underParts.join()}, ${chipsAbove})`,
  );
  // Its own roll (D) is the round's: the slot reads ▶ Move (Enter) in its place, and the blue button ▶ Move Ann: 3.
  await page.keyboard.press('d');
  await hostPanelIn(page).locator('[data-tool-controls]').waitFor();
  await page.waitForFunction(() => document.querySelector('.bh [data-step]')?.textContent?.trim().startsWith('▶ Move'), null, { timeout: 8000 });
  assert(
    /^▶ Move .+: \d+$/.test(await slotSays()) && /^▶ Move .+: \d+$/.test(await mainLabel(page)),
    `the round’s own roll makes the slot ▶ Move, and the blue button too (${await slotSays()} · ${await mainLabel(page)})`,
  );
  // N moves (the dice put away, the count kept): what the move owes is listed above the blue button, in its cell, off the
  // stage and the fixed bar, nothing of it on the blue button, the cell its width, the stage its size.
  await page.keyboard.press('Escape');
  await hostPanelIn(page).locator('[data-tool-controls]').waitFor({ state: 'detached' });
  // (At 1280×800, the size HOST-UX-SPEC 3.7 names for it.)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  const bgStage = Math.round((await stageBoxIn(page).boundingBox()).height);
  const cellWas = Math.round((await hostPanelIn(page).locator('.act > .next').boundingBox()).width);
  await page.waitForTimeout(1100);
  await page.keyboard.press('n');
  const owed = hostPanelIn(page).locator('[data-landing]');
  await owed.waitFor();
  await mainButton(page, 'Next turn ▶')
    .or(mainButton(page).filter({ hasText: /^▶ / }))
    .waitFor();
  const bgOwed = await page.evaluate(() => {
    const rect = (el) => el.getBoundingClientRect();
    const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const list = document.querySelector('.panel [data-landing]');
    return {
      inCell: !!list.closest('.act > .next'),
      offStage: !meets(rect(list), rect(document.querySelector('.stage-box'))),
      offBar: !meets(rect(list), rect(document.querySelector('.panel .fixed'))),
      onMain: meets(rect(list), rect(document.querySelector('.panel [data-next]'))),
      cell: Math.round(rect(document.querySelector('.panel .act > .next')).width),
    };
  });
  assert(
    bgOwed.inCell &&
      bgOwed.offStage &&
      bgOwed.offBar &&
      !bgOwed.onMain &&
      bgOwed.cell === cellWas &&
      Math.round((await stageBoxIn(page).boundingBox()).height) === bgStage,
    `at 1280×800, a board-game move's owed list: above the blue button in its cell (${cellWas} px wide before), off the stage and the fixed bar, the stage its size (${JSON.stringify(bgOwed)})`,
  );
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/hostlayout-owed.png` });
  // (Ctrl+Z takes the move back: a roll that reached Finish would have won the race, and the way out goes at once then.)
  await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  await page.keyboard.press('Control+z');
  await owed.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 1280, height: 900 });
  // Leaving an RPG or board-game round always asks (nothing to count there), quietly.
  await page.waitForTimeout(450);
  const leave = roundNavIn(page).locator('button', { hasText: '▶' });
  assert(!(await leave.evaluate((b) => b.classList.contains('primary'))), 'its Next: <round> ▶ is a quiet button');
  // By keys: Enter on ▶ asks, Enter on the strip's Cancel gives the keys back to ▶ (the tools row out of reach meanwhile).
  await leave.focus();
  await page.keyboard.press('Enter');
  await confirmStrip(page).waitFor();
  await page.waitForFunction(() => !!document.activeElement?.closest('.confirm'));
  await page.keyboard.press('Enter');
  await confirmStrip(page).waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.closest('.rn') && document.activeElement.textContent?.includes('▶'));
  assert(true, 'Cancel on the leave question gives the keys back to Next: <round> ▶');
  await page.waitForTimeout(450);
  await leave.click();
  assert(
    (await confirmStrip(page).innerText()).includes('Leave Board game for Final Jeopardy!?'),
    'and leaving it asks first (“Leave Board game for Final Jeopardy!?”)',
  );
  assert(
    (await hostPanelIn(page).locator('button.primary:visible').count()) === 1 && (await confirmStrip(page).locator('button.primary').count()) === 1,
    'while it asks, its answer is the one main button (the round’s goes quiet)',
  );
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  await finalControlsIn(page).waitFor();
  await finalControlsIn(page).locator('.wagers input[data-wager]').first().waitFor();
  states.wagers = await look();
  assert((await mainLabel(page)) === 'Show question ▶', `the Final opens on its wager screen, Show question its main button (${await mainLabel(page)})`);
  const wagers = finalControlsIn(page).locator('.wagers input[data-wager]');
  for (let i = 0; i < (await wagers.count()); i++) await wagers.nth(i).fill('0');
  // (Its question has two slides: Next slide ▶ first, viewers see where it is.)
  for (const label of ['Show question ▶', 'Next slide ▶', '👁 Reveal answer', 'Start player reveals ▶']) {
    await page.waitForFunction((l) => document.querySelector('.panel [data-next]')?.textContent?.startsWith(l), label);
    if (label === 'Next slide ▶')
      assert(
        (await stageBoxIn(page).locator('[data-slide-pips]').getAttribute('aria-label')) === 'Slide 1 of 2' &&
          (await stageBoxIn(page).innerText()).includes('The first video'),
        'a Final with two question slides shows its first, Next slide ▶ the main button (● ○ on stream)',
      );
    if (label === '👁 Reveal answer') assert((await stageBoxIn(page).innerText()).includes('Uploaded in 2005'), 'then its second slide, then 👁 Reveal answer');
    await mainButton(page).click();
    // (Its think clock still running: it asks first.)
    if (label === '👁 Reveal answer') await revealAnyway(page);
  }
  await finalControlsIn(page).locator('.pl').first().waitFor();
  states.reveals = await look();
  // Finished early with nobody judged, Ctrl+Z on the results goes back into the Final: its answer, then its question.
  await finalControlsIn(page).locator('button.ghost', { hasText: 'Finish now…' }).click();
  await page.waitForTimeout(450);
  await confirmStrip(page).getByRole('button', { name: 'Finish', exact: true }).click();
  await statusLineIn(page, { hasText: 'Game over' }).waitFor();
  await statusLineIn(page).click();
  await page.keyboard.press('Control+z');
  await statusLineIn(page, { hasText: 'Answer on screen' }).waitFor();
  await page.keyboard.press('Control+z');
  await statusLineIn(page, { hasText: 'Question on screen' }).waitFor();
  assert(true, 'finished early with nobody judged, Ctrl+Z on the results goes back to the Final’s answer, then its question');
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('Control+Shift+z');
  await statusLineIn(page, { hasText: 'Player reveals' }).waitFor();
  // The first one's wager up (N): their verdict is due, in their row only (✔ Right then ✘ Wrong); the blue button is
  // Next player ▶, the one blue, nothing in the main cell ✔ or ✘.
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Next player ▶'));
  states.verdict = await look();
  assert(
    !/[✔✘]/.test(await mainLabel(page)) &&
      (await hostPanelIn(page).locator('[data-next-pair]').count()) === 0 &&
      (await finalControlsIn(page)
        .locator('.pl.cur')
        .getByRole('button', { name: /^✔ Right/ })
        .isVisible()),
    'the Final’s verdict due: ✔ Right / ✘ Wrong in the spotlit row only, the blue button Next player ▶',
  );
  for (let i = 0; i < 3; i++) await finalControlsIn(page).locator('.pl').nth(i).getByRole('button', { name: '✔ Right' }).click();
  await mainButton(page).click();
  await statusLineIn(page, { hasText: 'Game over' }).waitFor();
  states.end = await look();
  const tbClue = hostPanelIn(page).locator('[data-tie]').getByRole('button', { name: '❓ Tiebreaker clue' });
  assert((await mainButton(page).count()) === 0 && (await tbClue.isEnabled()), 'a tie for first: no blue button, ❓ Tiebreaker clue in the tie box');
  // The keys on the tie box's first way; N there (mashed after the Final) starts nothing on stream: it says to settle
  // the tie in the box (or O), which flashes.
  await page.waitForFunction(() => document.activeElement?.closest('.panel [data-tie]'));
  await page.keyboard.press('n');
  await toastsIn(page, { hasText: 'Tie for first: settle it in the tie box (O: a roll-off)' }).waitFor();
  assert(
    (await statusLineIn(page).innerText()).includes('Game over'),
    'the keys go on from the tie box, and N says to settle the tie there (or O for a roll-off) without starting anything',
  );
  // The tiebreaker's question slides come one at a time (N), as on a clue, then the answer.
  await tbClue.click();
  const tbPips = stageBoxIn(page).locator('[data-slide-pips]');
  await tbPips.waitFor();
  assert(
    (await tbPips.getAttribute('aria-label')) === 'Slide 1 of 2' &&
      (await stageBoxIn(page).innerText()).includes('Tiebreaker lead-in') &&
      (await mainLabel(page)) === 'Next slide ▶',
    'a tiebreaker with two question slides opens on its first, Next slide ▶ the main button (viewers see ● ○)',
  );
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.stage-box [data-slide-pips]')?.getAttribute('aria-label') === 'Slide 2 of 2');
  assert(
    (await stageBoxIn(page).innerText()).includes('Tiebreaker question') && (await mainLabel(page)) === '👁 Reveal answer',
    'N shows its second slide, then 👁 Reveal answer is the main button',
  );
  await page.keyboard.press('Shift+N');
  await page.waitForFunction(() => document.querySelector('.stage-box [data-slide-pips]')?.getAttribute('aria-label') === 'Slide 1 of 2');
  assert(true, 'Shift+N goes back a slide');
  await page.keyboard.press('n');
  await page.keyboard.press('r');
  await tbPips.waitFor({ state: 'detached' });
  assert((await stageBoxIn(page).innerText()).includes('Tiebreaker answer'), 'R reveals its answer (the dots go)');
  // The winner selected and Enter (＋ Award at Amount 0, its Amount row folded): the panel says who won. The other tied
  // player's 🏆 in the Who won? row changes it.
  const pts = (await playerRowsIn(page).locator('.score').allInnerTexts()).map((t) => Number(t.replace('−', '-').replace(/[^\d-]/g, '')));
  const tiedAt = pts.flatMap((v, i) => (v === Math.max(...pts) ? [i] : []));
  const chipName = async (i) => (await playerRowsIn(page).locator('.sel').nth(i).innerText()).replace(/^\d+\s*/, '').trim();
  const [first, other] = [await chipName(tiedAt[0]), await chipName(tiedAt[1])];
  await statusLineIn(page).click();
  await page.keyboard.press(String(tiedAt[0] + 1));
  await page.keyboard.press('Enter');
  await statusLineIn(page, { hasText: `🏆 ${first} won · ↩ Back to results (N)` }).waitFor();
  assert(true, `once ${first} is picked (a number, then Enter), the panel says so and to go back to the results`);
  // A tied player who answered wrong: their number, then Shift+Enter, a 0 mark (tb:<tbAt>) on their chip, its ✘ greyed.
  const otherChip = playerRowsIn(page).nth(tiedAt[1]);
  await page.keyboard.press(String(tiedAt[1] + 1));
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await otherChip.locator('.mark').innerText()).trim() === '✘', `${other}'s chip shows ✘`);
  assert(
    await otherChip.getByRole('button', { name: `Wrong: ${other} (no points)` }).isDisabled(),
    `Shift+Enter on ${other} in the tiebreaker marks them ✘ on their chip (no points), its ✘ greyed`,
  );
  const tbWho = hostPanelIn(page).locator('[data-tb-who]');
  await tbWho.getByRole('button', { name: `🏆 ${other}` }).click();
  await statusLineIn(page, { hasText: `🏆 ${other} won` }).waitFor();
  assert(
    !(await toastsIn(page).allInnerTexts()).some((t) => t.includes('isn’t tied for first')) &&
      (await tbWho.locator('button[aria-pressed="true"]').innerText()) === `🏆 ${other}`,
    `${other}'s 🏆 (tied too) changes the winner, pressed in the Who won? row (not "isn’t tied for first")`,
  );
  // Ctrl+Z on the tiebreaker clue: its picks undo there, one at a time. Then the last Final judgment goes back to the
  // reveals (not out of sight), that player unjudged, the tiebreaker's countdown stopped.
  await page.keyboard.press('t');
  await stageBoxIn(page).locator('.timer').waitFor();
  await page.keyboard.press('Control+z');
  await statusLineIn(page, { hasText: `🏆 ${first} won` }).waitFor();
  // (Then the ✘, a step of its own.)
  await page.keyboard.press('Control+z');
  await until(async () => (await otherChip.locator('.mark').innerText()).trim() === '', `${other}'s ✘ taken back`);
  await page.keyboard.press('Control+z');
  await statusLineIn(page, { hasText: 'Who won the tiebreaker?' }).waitFor();
  assert((await statusLineIn(page).innerText()).includes('Tiebreaker'), 'Ctrl+Z on the tiebreaker clue takes its picks back there, one at a time');
  await page.keyboard.press('Control+z');
  await statusLineIn(page, { hasText: 'Player reveals' }).waitFor();
  assert(
    (await finalControlsIn(page).locator('.pl').nth(2).getByRole('button', { name: '✔ Right' }).getAttribute('aria-pressed')) === 'false' &&
      (await stageBoxIn(page).locator('.timer').count()) === 0,
    'then Ctrl+Z goes back to the Final’s reveals, the last player unjudged there (the countdown stopped)',
  );

  for (const what of ['exit', 'undo', 'log']) {
    const at = Object.entries(states).map(([k, v]) => `${k} ${v[what].x},${v[what].y}`);
    const same = Object.values(states).every((v) => v[what].x === states.board[what].x && v[what].y === states.board[what].y);
    assert(same, `${what === 'exit' ? '🚪 Exit' : what === 'undo' ? '↶ Undo' : '📜 Log'} is in the same place in every state (${at.join(' · ')})`);
  }
  const counts = Object.fromEntries(Object.entries(states).map(([k, v]) => [k, v.primaries]));
  assert(
    Object.values(counts).every((c) => c <= 1),
    `never more than one main button (${JSON.stringify(counts)})`,
  );
  assert(
    ['clue', 'answering', 'ddWager', 'ddQuestion', 'boardgame', 'wagers', 'reveals', 'verdict'].every((k) => counts[k] === 1),
    'and exactly one where there’s a next step (a verdict due too: the Final’s blue button is Next player ▶, its ✔ / ✘ in the row)',
  );
  // (The moment with none: the end screen, a tie settled in its tie box.)
  assert(
    ['end'].every((k) => counts[k] === 0),
    'and none on the end screen (a tie for first is settled in its box)',
  );

  // Beside the stage (a wide window with an audience window, RPG and board-game rounds; in one window the panel stays
  // under the stage, see onestage.mjs): 🚪 Exit in the fixed bar's bottom-right cell, in both.
  section('Beside the stage');
  const wide = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p2 = await wide.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(pathToFileURL(file).href);
  await openGameFile(p2, gameFile);
  await p2.getByText(/^Opened “/).waitFor();
  await p2.getByRole('button', { name: '▶ Play' }).click();
  assert((await p2.getByRole('button', { name: 'Start game ▶' }).locator('kbd').innerText()) === 'Ctrl+⏎', 'Start game ▶ shows its key (Ctrl+⏎) on it');
  const [aud2] = await Promise.all([p2.waitForEvent('popup'), p2.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  await aud2.waitForLoadState('domcontentloaded');
  // A double-click on Start game ▶ with the audience window open (one window: see onestage.mjs): nothing more opens.
  await p2.getByRole('button', { name: 'Start game ▶' }).dblclick();
  await hostPanelIn(p2).waitFor();
  await p2.waitForTimeout(500);
  assert(wide.pages().length === 2 && (await confirmStrip(p2).count()) === 0, 'a double-click on Start game ▶ opens no other window and asks nothing');
  const exitIn = async () => {
    await p2.waitForTimeout(450);
    const e = await hostPanelIn(p2).locator('.fixed').getByRole('button', { name: '🚪 Exit' }).boundingBox();
    const f = await hostPanelIn(p2).locator('.fixed').boundingBox();
    return { x: Math.round(e.x + e.width), y: Math.round(e.y + e.height), right: Math.round(f.x + f.width), bottom: Math.round(f.y + f.height) };
  };
  const p2Next = async (name) => {
    await p2.waitForTimeout(450);
    await roundNavIn(p2).locator('button', { hasText: '▶' }).click();
    await p2.waitForTimeout(450);
    await leaveAnswer(p2).click();
    await statusLineIn(p2, { hasText: name }).waitFor();
  };
  await p2Next('Adventure');
  assert(await p2.locator('.play.side').count(), 'an RPG round on a wide window with an audience window puts the panel beside the stage');
  const inRpg = await exitIn();
  await p2Next('Board game');
  const inBg = await exitIn();
  // Beside the stage the turn's part sits at the column's foot, by the blue button.
  const reachSide = await turnReach(p2);
  console.log(`    (beside the stage at 1280×720: the turn box's slot is ${reachSide} px above the blue button)`);
  assert(
    reachSide <= 96 && reachSide >= -40,
    `beside the stage at 1280×720, the turn box's slot is within 96 px of the blue button, above it (${reachSide} px)`,
  );
  // Move by's typing box open (✎ Type your own dice…): it adds a line before the slot, so the slot stays where it was.
  await p2.locator('.bh [data-move-by] select').selectOption('type');
  await p2.getByLabel('Your own dice').waitFor();
  const reachTyping = await turnReach(p2);
  assert(
    reachTyping <= 96 && reachTyping >= -40,
    `beside the stage, with Move by's typing box open, the slot is still within 96 px of the blue button (${reachTyping} px)`,
  );
  await p2.locator('.bh [data-move-by]').getByRole('button', { name: 'Cancel' }).click();
  assert(inRpg.x === inBg.x && inRpg.y === inBg.y, `🚪 Exit is in the same place in RPG and board-game rounds (${inRpg.x},${inRpg.y})`);
  assert(inBg.right - inBg.x < 4 && inBg.bottom - inBg.y < 4, 'in the fixed bar’s bottom-right cell');
  // The bar beside the stage, the scores window open (its ●), at 1280×720 and 1093×526: ↶ Undo and ↷ Redo keep their
  // words, each group is one line, and the stream's (🔊 Sound, 📺 Audience, ▭ Scores window ●) go together.
  const [scoresWin] = await Promise.all([p2.waitForEvent('popup'), p2.keyboard.press('Shift+A')]);
  await scoresWin.waitForLoadState('domcontentloaded');
  await hostPanelIn(p2).locator('.fixed .sw', { hasText: '●' }).waitFor();
  for (const [w, h] of [
    [1280, 720],
    [1093, 526],
  ]) {
    await p2.setViewportSize({ width: w, height: h });
    await p2.waitForTimeout(100);
    const bar = await hostPanelIn(p2)
      .locator('.fixed')
      .evaluate((f) => {
        const words = (b) => b.textContent.replace(/\s+/g, ' ').trim();
        const groups = [...f.querySelectorAll(':scope > .group')].map((g) => {
          const tops = [...g.querySelectorAll(':scope > button')].map((b) => Math.round(b.getBoundingClientRect().top));
          return Math.max(...tops) - Math.min(...tops) <= 2;
        });
        return {
          oneLine: groups.every(Boolean),
          undoWords: [...f.querySelectorAll('.g-edit .word')].every((x) => x.getBoundingClientRect().width > 15),
          stream: [...f.querySelectorAll('.g-windows > button')].map(words),
        };
      });
    assert(
      bar.oneLine && bar.undoWords && bar.stream.join() === '🔊 Sound,📺 Audience ●,▭ Scores window ●',
      `${w}×${h} beside the stage: ↶ Undo and ↷ Redo in words, each of the bar's groups on one line, 🔊 Sound with 📺 Audience ● and ▭ Scores window ● (${JSON.stringify(bar)})`,
    );
  }
  await p2.setViewportSize({ width: 1280, height: 720 });
  await Promise.all([scoresWin.waitForEvent('close'), hostPanelIn(p2).locator('button[aria-label="Close the scores window"]').click()]);
  // A toast beside the stage shows under the status line (its 📱 chip and ⏱️ countdown stay in sight), over the panel.
  // (Shift+P on a turn not played says so: Enter would press the blue button, 🎲 Roll ▶, HOST-UX-SPEC 3.2.)
  await p2.keyboard.press('Shift+P');
  const bgToast = toastsIn(p2, { hasText: 'The turn isn’t played yet' });
  await bgToast.waitFor();
  const tb = await bgToast.boundingBox();
  const sideStatus = await p2.locator('.play > .panel > .status').boundingBox();
  const sidePanel = await p2.locator('.play > .panel').boundingBox();
  assert(
    tb.y >= sideStatus.y + sideStatus.height - 1 && tb.x >= sidePanel.x - 1,
    `beside the stage a toast shows under the status line, over the panel (it starts at ${Math.round(tb.y)}, the status line ends at ${Math.round(sideStatus.y + sideStatus.height)})`,
  );
  // The turn of a player in a zone (MERGES-3-SPEC §Z.5): at 1280×720 beside the stage, the zone's buttons show in the
  // turn box under its line, each in sight, and the stage keeps its size. Ctrl+Z sends Ann back.
  {
    const stageWas = await stageBoxIn(p2).boundingBox();
    await p2.getByLabel('Send to').selectOption({ label: '🌀 Shadow Realm' });
    const zoneRow = hostPanelIn(p2).locator('.bh [data-turn-part] [data-zone-turn]');
    await zoneRow.waitFor();
    await p2.waitForTimeout(300);
    const rowSeen = await zoneRow.evaluate((row) =>
      [...row.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect();
        // (In the window, and not clipped by the panel's scrolling parts nor covered.)
        return (
          r.width > 0 &&
          r.top >= 0 &&
          r.bottom <= innerHeight + 0.5 &&
          r.left >= 0 &&
          r.right <= innerWidth + 0.5 &&
          b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      }),
    );
    const stageNow = await stageBoxIn(p2).boundingBox();
    assert(
      rowSeen.length === 4 && rowSeen.every(Boolean) && Math.abs(stageNow.width - stageWas.width) < 1 && Math.abs(stageNow.height - stageWas.height) < 1,
      `beside the stage at 1280×720, a zone's 4 buttons show in the turn box on the turn of the player in it, each in sight, the stage its size (${rowSeen.join()})`,
    );
    if (process.env.SHOTS) await p2.screenshot({ path: `${process.env.SHOTS}/hostlayout-zone-turn.png` });
    await p2.keyboard.press('Control+z');
    await zoneRow.waitFor({ state: 'detached' });
  }
  // A landing's 💯 score card (MERGES-3-SPEC §S.5): at 1280×720 beside the stage, Middle's “Steal $200” pressed puts its
  // card in the turn box (the owed list, its button, is by the blue button now: HOST-UX-SPEC 3.2), its Confirm in sight where
  // a click reaches it, the stage its size. Skip, then Ctrl+Z.
  {
    const stageWas = await stageBoxIn(p2).boundingBox();
    await p2.getByLabel('Steps').fill('1');
    await p2.getByLabel('Steps').press('Enter');
    const landing = hostPanelIn(p2).locator('[data-landing]');
    await landing.getByRole('button', { name: 'Steal $200', exact: true }).click();
    const card = hostPanelIn(p2).locator('.bh [data-score-card^="wait-"]');
    await card.waitFor();
    await p2.waitForTimeout(300);
    const confirmSeen = await card.getByRole('button', { name: 'Confirm', exact: true }).evaluate((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 0.5 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    const stageNow = await stageBoxIn(p2).boundingBox();
    assert(
      confirmSeen && Math.abs(stageNow.width - stageWas.width) < 1 && Math.abs(stageNow.height - stageWas.height) < 1,
      `beside the stage at 1280×720, a landing's score card waits in the turn box, its Confirm in sight, the stage its size (${confirmSeen})`,
    );
    if (process.env.SHOTS) await p2.screenshot({ path: `${process.env.SHOTS}/hostlayout-score-card.png` });
    await card.getByRole('button', { name: 'Skip', exact: true }).click();
    await card.waitFor({ state: 'detached' });
    await p2.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
    await p2.keyboard.press('Control+z');
    await until(async () => !(await landing.count()) || !(await landing.innerText()).includes('Middle'), 'Ctrl+Z takes Ann back off Middle');
  }
  // A double-click on ◀ Previous round goes back one round, not two (its second click lands on the new one).
  await p2.waitForTimeout(450);
  await p2.getByRole('button', { name: '◀ Previous round' }).dblclick();
  await statusLineIn(p2, { hasText: 'Adventure' }).waitFor();
  await p2.waitForTimeout(500);
  assert((await statusLineIn(p2, { hasText: 'Adventure' }).count()) === 1, 'a double-click on ◀ Previous round goes back one round (Adventure), not two');
  await p2Next('Board game');
  // A roll on a short window (1366×768 at 125% zoom: the panel still beside the stage): the dice's box goes under the
  // turn box, at the column's foot, and the slot (▶ Move) stays in sight, where a click reaches it (the rest scrolls).
  await p2.setViewportSize({ width: 1093, height: 526 });
  await p2.keyboard.press('d');
  await hostPanelIn(p2).locator('.bh [data-turn-part] [data-tool-controls] .result').waitFor();
  const slotSeen = await p2.locator('.bh [data-step]').evaluate((b) => {
    const r = b.getBoundingClientRect();
    return r.bottom <= innerHeight && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  assert(slotSeen, 'at 1093×526 a roll puts the dice’s box under the turn box, the slot still in sight where a click reaches it');
  await p2.keyboard.press('Escape');
  await p2.setViewportSize({ width: 1280, height: 720 });
  await p2Next('Final');
  assert((await p2.locator('.play.side').count()) === 0, 'the Final uses the panel under the stage');
  // A narrow, short window (1024×600): the fixed bar on one line, 🚪 Exit at its right, on the board and in a clue.
  section('A narrow window');
  const narrow = await browser.newContext({ viewport: { width: 1024, height: 600 } });
  const p3 = await narrow.newPage();
  p3.on('pageerror', (e) => errors.push(e.message));
  await p3.goto(pathToFileURL(file).href);
  await openGameFile(p3, gameFile);
  await p3.getByText(/^Opened “/).waitFor();
  await p3.getByRole('button', { name: '▶ Play' }).click();
  await p3.getByRole('button', { name: 'Start game ▶' }).click();
  await hostPanelIn(p3).waitFor();
  if (await p3.getByRole('button', { name: 'Skip intro' }).count()) await p3.getByRole('button', { name: 'Skip intro' }).click();
  // (Three players' chips, ✔ / ✘'s room and all, on one row at 1024px wide.)
  const chipRows = await hostPanelIn(p3)
    .locator('.players .p')
    .evaluateAll((ps) => new Set(ps.map((p) => Math.round(p.getBoundingClientRect().top))).size);
  assert(chipRows === 1, `1024 px wide: three players' chips, with ✔ / ✘'s room, are one row (${chipRows})`);
  const oneLine = async (where) => {
    const bar = hostPanelIn(p3).locator('.fixed');
    const u = await bar.getByRole('button', { name: '↶ Undo' }).boundingBox();
    const e = await bar.getByRole('button', { name: '🚪 Exit' }).boundingBox();
    const f = await bar.boundingBox();
    assert(Math.abs(u.y - e.y) < 2 && f.x + f.width - (e.x + e.width) < 2, `${where}: ↶ Undo and 🚪 Exit on one line, Exit at the right`);
  };
  await oneLine('on the board');
  // ❔ Help has its word above 1040px wide, and is its sign only up to there, so the bar keeps one line where it had one.
  const helpW = async () => Math.round((await hostPanelIn(p3).locator('.fixed').getByRole('button', { name: '❔ Help' }).boundingBox()).width);
  const at1024 = await helpW();
  await p3.setViewportSize({ width: 1041, height: 600 });
  await oneLine('at 1041px wide, on the board');
  const at1041 = await helpW();
  assert(at1024 < 45 && at1041 > 55, `❔ Help is its sign only at 1024px wide (${at1024}px), with its word at 1041px (${at1041}px)`);
  await p3.setViewportSize({ width: 1024, height: 600 });
  // Narrower (a 1366×768 laptop at 140% zoom, or 1366×768 or 1280×720 at 150%): the bar's buttons as their signs,
  // still one line (⬛ Be right back's words take room enough to wrap it at 941–980px, were they there).
  for (const width of [985, 961, 911, 853]) {
    await p3.setViewportSize({ width, height: 600 });
    await oneLine(`at ${width}px wide, on the board`);
  }
  await p3.setViewportSize({ width: 1024, height: 600 });
  // Several wheels, edited: one edit box at a time, and a tall one scrolls in the panel, never up over the stage.
  await p3.getByRole('button', { name: '🎡 Wheel' }).click();
  await p3.getByRole('button', { name: '🎯 Pick a player', exact: true }).click();
  for (let i = 0; i < 2; i++) {
    await p3.getByRole('button', { name: '＋ Spin another wheel too… ▾' }).click();
    await openMenu(p3).getByRole('menuitem', { name: '🎯 Pick a player' }).click();
  }
  await p3.getByRole('button', { name: /✎ Edit wheel/ }).click();
  await p3.getByRole('button', { name: 'Edit Pick a player for this spin' }).first().click();
  assert((await p3.getByRole('button', { name: 'Even chances' }).count()) === 1, 'one wheel’s edit box open at a time');
  // A short window: the panel has less room than the edit box needs.
  await p3.setViewportSize({ width: 1024, height: 480 });
  await p3.waitForTimeout(300);
  const stage = await p3.locator('.stage-area').boundingBox();
  const action = await hostPanelIn(p3).locator('.act > .action').boundingBox();
  assert(
    action.y >= stage.y + stage.height - 1,
    `the edit box stays under the stage (it starts at ${Math.round(action.y)}, the stage ends at ${Math.round(stage.y + stage.height)})`,
  );
  assert(
    await hostPanelIn(p3)
      .locator('.act > .action')
      .evaluate((a) => [a, ...a.querySelectorAll('.mode-host')].some((e) => e.scrollHeight > e.clientHeight + 4)),
    'and scrolls inside the panel',
  );
  const exitBox = await p3.getByRole('button', { name: '🚪 Exit' }).boundingBox();
  assert(exitBox.y + exitBox.height <= 480, 'the fixed bar stays in the window');
  await p3.setViewportSize({ width: 1024, height: 600 });
  // (No Close in its box: the blue button, Next ▶, puts it away.)
  await mainButton(p3, 'Next ▶').click();
  await p3.locator('[data-tool-controls]').waitFor({ state: 'detached' });
  await boardTilesIn(boardIn(stageBoxIn(p3)))
    .first()
    .click();
  await p3.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await oneLine('in a clue');
  // 200% zoom on a laptop (683×384), a player picked: ＋ Award and the main button keep their row, clear of the
  // players' chips (what's at the middle of each is it). The rest of the row (− Deduct, in a wider font) scrolls under.
  await p3.setViewportSize({ width: 683, height: 384 });
  await p3.keyboard.press('1');
  await awardRowIn(p3).locator('button.good').waitFor();
  const covered = await p3.evaluate(async () => {
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const out = [...document.querySelectorAll('.panel .award button.named.good, .panel [data-next]')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })
      .map((el) => el.textContent.trim().slice(0, 20));
    const chips = document.querySelector('.panel > .players').getBoundingClientRect();
    if (document.querySelector('.panel [data-next]').getBoundingClientRect().top < chips.bottom - 1) out.push('the main button is over the chips');
    return out;
  });
  assert(
    covered.length === 0,
    `at 683×384 (200% zoom) ＋ Award and the main button are each in sight, under the chips${covered.length ? ` (not: ${covered.join(', ')})` : ''}`,
  );

  // A crowded single window (six players, longer names): the stage keeps one size from the board to a clue and with a
  // player picked (a $200 clue, then a $1,000 one), and through a 🤝 partner clue from PARTNER UP! (the wheel, the
  // question and its 📤 Hand out the cards list) to ✔ Got it, with the wheel's bar (✎ Edit wheel…), ✔ Got it / ✘ Missed, the
  // main button and the players' chips in sight; 🔊 Sound opens in the host panel (not over the stage), and every Final
  // wager box is in sight. (A long Final name, so the board's tools row holds a wide ▶ beside 🤫 Cards and 🎭 Deal…: it
  // still fits on one line, as in a clue.)
  section('A crowded single window');
  /** A second of tone (or `seconds` of it), as a WAV file. */
  const tone = (seconds = 1) => {
    const n = 8000 * seconds;
    const w = Buffer.alloc(44 + n, 128);
    w.write('RIFF', 0);
    w.writeUInt32LE(36 + n, 4);
    w.write('WAVE', 8);
    w.write('fmt ', 12);
    w.writeUInt32LE(16, 16);
    w.writeUInt16LE(1, 20);
    w.writeUInt16LE(1, 22);
    w.writeUInt32LE(8000, 24);
    w.writeUInt32LE(8000, 28);
    w.writeUInt16LE(1, 32);
    w.writeUInt16LE(8, 34);
    w.write('data', 36);
    w.writeUInt32LE(n, 40);
    for (let i = 0; i < n; i++) w[44 + i] = 128 + Math.round(40 * Math.sin((i / 8000) * 2 * Math.PI * 440));
    return w;
  };
  const crowdFile = resultsPath('hostlayout-crowd.brainrot');
  const crowd = ['Annabelle', 'Bobby Tables', 'Cyrus', 'Deedee', 'Eleanor', 'Frankie'];
  const crowdColors = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#42d4f4'];
  // (Its Memes $400 is a partner clue, with a card for each part.)
  const partnerRules = {
    game: 'describe',
    giver: 'partner',
    got: { giver: 100, guesser: 50 },
    missed: { giver: 0, guesser: -50 },
    partnerSafe: true,
    points: 'game',
  };
  const partnerCards = ['giver', 'guesser'].map((to, k) => ({ id: `pc${k}`, to, ...slide(`pcs${k}`, `Card ${k + 1}`) }));
  // (And its Minecraft $200 has two sounds on its question slide, a media row each; its Rizz $200, two question slides.)
  const sound = {
    id: 'snd',
    kind: 'audio',
    media: 'm_tone',
    visible: true,
    x: 860,
    y: 800,
    w: 200,
    h: 200,
    rotation: 0,
    opacity: 1,
    zIndex: 2,
    autoplay: false,
    loop: false,
    muted: false,
    volume: 1,
  };
  const sound2 = { ...sound, id: 'snd2', x: 1160 };
  const crowdBoard = {
    ...board,
    categories: board.categories.map((c, ci) => ({
      ...c,
      clues: c.clues.map((q, ri) =>
        ri
          ? ci
            ? q
            : ri === 1
              ? { ...q, id: 'c_partner', type: 'partner', partner: partnerRules, timerSeconds: 45, cards: partnerCards }
              : q
          : ci === 2
            ? { ...q, id: 'c_sound', questionSlide: { ...q.questionSlide, elements: [...q.questionSlide.elements, sound, sound2] } }
            : ci === 3
              ? { ...q, id: 'c_two', extraSlides: [{ id: 'c_two2', ...slide('c_two2s', 'Rizz, the question') }] }
              : q,
      ),
    })),
  };
  const toneWav = tone();
  writeFileSync(
    crowdFile,
    await packGame(
      {
        ...game,
        id: 'g_layout_crowd',
        players: crowd.map((name, i) => ({ id: `p${i + 1}`, name, color: crowdColors[i], startScore: 500 })),
        rounds: [crowdBoard, { ...game.rounds[3], name: 'Final Jeopardy: Internet Legends' }],
        media: [{ id: 'm_tone', name: 'tone.wav', mime: 'audio/wav', size: toneWav.length, kind: 'audio' }],
      },
      { m_tone: toneWav },
    ),
  );
  for (const [w, h] of [
    [1366, 768],
    [1200, 720],
    [1024, 768],
    [960, 900],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p4 = await ctx.newPage();
    p4.on('pageerror', (e) => errors.push(e.message));
    await p4.goto(pathToFileURL(file).href);
    await openGameFile(p4, crowdFile);
    await p4.getByText(/^Opened “/).waitFor();
    await p4.getByRole('button', { name: '▶ Play' }).click();
    await p4.getByRole('button', { name: 'Start game ▶' }).click();
    await p4.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(p4)).locator('.tile:not([disabled])').first().waitFor();
    const stageH = async () => Math.round((await stageBoxIn(p4).boundingBox()).height);
    const onBoard = await stageH();
    const boardStatus = Math.round((await statusLineIn(p4).boundingBox()).height);
    assert((await playerRowsIn(p4).locator('button.quick:visible').count()) === 0, `${w}×${h}: on the board the chips keep ✔ / ✘'s place, unseen`);
    /** Each chip's place and size (the rows they make), from the board to a clue. */
    const chipRects = () =>
      hostPanelIn(p4)
        .locator('.players .p')
        .evaluateAll((ps) =>
          ps
            .map((p) => {
              const r = p.getBoundingClientRect();
              return [r.x, r.y, r.width, r.height].map(Math.round).join(' ');
            })
            .join(', '),
        );
    const chipsOnBoard = await chipRects();
    if (w <= 1240) {
      const widths = await Promise.all(
        ['🤫 Cards', '🎭 Deal…'].map(async (name) => Math.round((await hostPanelIn(p4).getByRole('button', { name, exact: true }).boundingBox()).width)),
      );
      assert(
        widths.every((x) => x < 60),
        `${w}×${h}: 🤫 Cards and 🎭 Deal… show as 🤫 and 🎭, still named in full (${widths.join(' / ')}px wide)`,
      );
    }
    for (const value of ['$200', '$1,000']) {
      await boardIn(stageBoxIn(p4)).locator('.tile:not([disabled])', { hasText: value }).first().click();
      await p4.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
      const inClue = await stageH();
      await p4.keyboard.press('2');
      const award = awardRowIn(p4).locator('button.good', { hasText: 'Bobby Tables' });
      await award.waitFor();
      const picked = await stageH();
      assert(
        onBoard === inClue && inClue === picked,
        `${w}×${h}, a ${value} clue: the stage keeps one size from the board to a clue and with a player picked (${onBoard} / ${inClue} / ${picked})`,
      );
      if (value === '$200') {
        // ✔ / ✘ big enough to hit and apart (32px tall, 36 wide, 6–8px between), and the chips just as they were on the
        // board: no row wraps anew.
        const pair = await hostPanelIn(p4)
          .locator('.players .p')
          .first()
          .locator('button.quick')
          .evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => ({ x: r.x, w: r.width, h: r.height })));
        const apart = pair[1].x - pair[0].x - pair[0].w;
        // (As many rows as the chips had before ✔ / ✘ grew: three a row from 1200px wide, two a row narrower.)
        const rows = new Set(chipsOnBoard.split(', ').map((r) => r.split(' ')[1])).size;
        assert(
          pair.length === 2 &&
            pair.every((b) => b.h >= 32 && b.w >= 36) &&
            apart >= 6 &&
            apart <= 8 &&
            (await chipRects()) === chipsOnBoard &&
            rows === (w >= 1200 ? 2 : 3),
          `${w}×${h}: a chip's ✔ / ✘ are ${pair.map((b) => `${Math.round(b.w)}×${Math.round(b.h)}`).join(' and ')}, ${apart}px apart, and every chip keeps its place and size from the board, in ${rows} rows`,
        );
      }
      // (Only the name may be cut short: nothing runs past ＋ Award's or − Deduct's edge, so the amount shows whole.)
      const whole = await awardRowIn(p4)
        .locator('button.named')
        .evaluateAll((bs) => bs.length === 2 && bs.every((b) => b.scrollWidth <= b.clientWidth));
      assert(whole && (await award.textContent()).includes(`+${value}`), `${w}×${h}, a ${value} clue: ＋ Award and − Deduct show the whole amount`);
      if (value === '$1,000') {
        // Three marked ✘ and one ✔ (the ★ goes to them): each chip keeps its width, mark and score, so the row never
        // wraps anew and the stage keeps its size. (Eleanor at $8,500 first: her ✔ takes her score to five digits.)
        const widths = () =>
          hostPanelIn(p4)
            .locator('.players .p')
            .evaluateAll((ps) => ps.map((p) => Math.round(p.getBoundingClientRect().width)).join());
        const scores = () =>
          hostPanelIn(p4)
            .locator('.players .p .score')
            .evaluateAll((bs) => bs.map((b) => b.textContent.trim()).join());
        const scoresWere = await scores();
        const eleanor = hostPanelIn(p4).locator('.players .p', { hasText: 'Eleanor' });
        await eleanor.locator('button.score').click();
        await eleanor.locator('input.score-edit').fill('8500');
        await eleanor.locator('input.score-edit').press('Enter');
        await eleanor.locator('button.score', { hasText: '$8,500' }).waitFor();
        const before = await widths();
        for (const name of ['Annabelle', 'Cyrus', 'Deedee']) await p4.getByRole('button', { name: new RegExp(`^Wrong: ${name}`) }).click();
        await p4.getByRole('button', { name: /^Right: Eleanor/ }).click();
        await hostPanelIn(p4).locator('.p.picker', { hasText: 'Eleanor' }).waitFor();
        const after = await widths();
        assert(
          before === after && (await stageH()) === onBoard,
          `${w}×${h}, a $1,000 clue: marking three ✘ and one ✔ keeps every chip's width and the stage's size (${before} / ${after}; ${onBoard} / ${await stageH()})`,
        );
        // (The marks, the pick and Eleanor's score taken back, for what follows: the scores as they were.)
        for (let i = 0; i < 5; i++) await p4.keyboard.press('Control+z');
        await p4.waitForFunction(
          (was) => [...document.querySelectorAll('.panel .players .p .score')].map((b) => b.textContent.trim()).join() === was,
          scoresWere,
        );
        await hostPanelIn(p4).locator('.p.picker', { hasText: 'Eleanor' }).waitFor({ state: 'detached' });
      }
      await p4.keyboard.press('Escape');
      await p4.keyboard.press('Escape');
      await boardIn(stageBoxIn(p4)).waitFor();
    }
    // The partner clue: one stage size from PARTNER UP! to ✔ Got it (its rows scroll in the panel instead).
    const partner = hostPanelIn(p4).locator('[data-partner-panel]');
    // (In sight: what's at the middle of each is it, not clipped by the panel's scrolling parts.)
    const outOfSight = (sel) =>
      p4.evaluate(
        (sel) =>
          [...document.querySelectorAll(sel)]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })
            .map((el) => el.textContent.trim()),
        sel,
      );
    await stageBoxIn(p4).locator('.tile[data-clue="c_partner"]').click();
    await stageBoxIn(p4).locator('[data-partner-up]').waitFor();
    const partnerSizes = [await stageH()];
    await p4.keyboard.press('1');
    await partner.getByText('Annabelle picked it.').waitFor();
    await p4.keyboard.press('w');
    await stageBoxIn(p4).locator('.wheel').waitFor();
    partnerSizes.push(await stageH());
    await partner.locator('button.chip[aria-pressed="true"]').waitFor({ timeout: 10000 });
    partnerSizes.push(await stageH());
    // (The wheel's own bar keeps its height above the partner box: ✎ Edit wheel and ＋ Spin another wheel too…; the blue
    // button's Next ▶ closes it.)
    const wheelOut = await outOfSight('.panel .mode-host.tools :is(button, select)');
    assert(
      wheelOut.length === 0,
      `${w}×${h}, a partner clue's wheel landed: its bar's buttons are in sight${wheelOut.length ? ` (not: ${wheelOut.join(', ')})` : ''}`,
    );
    await p4.keyboard.press('Escape');
    await stageBoxIn(p4).locator('.wheel').waitFor({ state: 'detached' });
    partnerSizes.push(await stageH());
    await p4.keyboard.press('Enter');
    await stageBoxIn(p4).locator('[data-partner-badge]').waitFor();
    await partner.locator('[data-card="2"]').waitFor();
    partnerSizes.push(await stageH());
    // (The clue row's quiet ▦ Done ▶ board, a skip, may scroll out of sight here: Esc and the stage's menu do it.)
    const judgeOut = await outOfSight('.panel [data-partner-judge] button, .panel [data-next]');
    assert(
      judgeOut.length === 0 &&
        (await hostPanelIn(p4).locator('[data-flow="reveal"]').count()) === 1 &&
        (await hostPanelIn(p4).locator('[data-flow="done"]').count()) === 1 &&
        (await hostPanelIn(p4).locator('.flowbeside').count()) === 0,
      `${w}×${h}, a partner clue's 📤 Hand out the cards: ✔ Got it, ✘ Missed and the blue 👁 Reveal answer are in sight (one 👁 Reveal answer, one ▦ Done ▶ board, nothing above the blue button)${judgeOut.length ? ` (not: ${judgeOut.join(', ')})` : ''}`,
    );
    // (The status line's ⚠ Viewers see this chip keeps it one line: as tall as on the board.)
    const statusH = Math.round((await statusLineIn(p4).boundingBox()).height);
    assert(
      (await statusLineIn(p4).locator('[data-viewers]').count()) === 1 && statusH === boardStatus,
      `${w}×${h}, a partner clue: the status line's ⚠ Viewers see this chip keeps it one line (${boardStatus} / ${statusH}px)`,
    );
    // (The players' chips above it keep their rows, scores and quick buttons and all; at 1024×768 their three rows don't
    // fit with it, and the last scrolls.)
    if (w !== 1024) {
      const chipsOut = await outOfSight('.panel .players .p');
      assert(
        chipsOut.length === 0,
        `${w}×${h}, a partner clue's 📤 Hand out the cards: every player's chip is in sight above it${chipsOut.length ? ` (not: ${chipsOut.join(', ')})` : ''}`,
      );
      // A player's right-click menu, opened on their chip, stays in the host panel (scrolling there), off the stage.
      await hostPanelIn(p4).locator('.players .p').last().click({ button: 'right' });
      const menu = p4.locator('.cm[role="menu"]');
      await menu.waitFor();
      await p4.waitForTimeout(100);
      const [mb, pb] = [await menu.boundingBox(), await hostPanelIn(p4).boundingBox()];
      assert(
        mb.y >= pb.y - 1 && mb.y + mb.height <= pb.y + pb.height + 1 && mb.x >= pb.x - 1 && mb.x + mb.width <= pb.x + pb.width + 1,
        `${w}×${h}: a player's right-click menu in the host panel stays in it, off the stage (menu ${[mb.x, mb.y, mb.width, mb.height].map(Math.round).join()}, panel ${[pb.x, pb.y, pb.width, pb.height].map(Math.round).join()})`,
      );
      await p4.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
    }
    await partner.getByRole('button', { name: /✔ Got it/ }).click();
    await partner.locator('[data-judged]').waitFor();
    partnerSizes.push(await stageH());
    assert(
      partnerSizes.every((x) => x === partnerSizes[0]),
      `${w}×${h}, a partner clue: the stage keeps one size from PARTNER UP! (the wheel spinning, landed and closed, the question) to ✔ Got it (${partnerSizes.join(' / ')})`,
    );
    await p4.keyboard.press('r');
    await stageBoxIn(p4).locator('[data-slide="answer"]').waitFor();
    await p4.keyboard.press('Escape');
    await boardIn(stageBoxIn(p4)).waitFor();
    // One stage size on through the round: a Daily Double's splash (its chips and Wager box in sight) and question
    // slides, a clue with two sounds on its slide (the media controls' room for both is kept from the board on), and a
    // clue with two question slides (◀ Slide on its row: up to 1100px wide, ◀ and ▦ alone, and no "Pick who answered"
    // hint).
    if (w === 1366 || w === 1024) {
      const tileAt = (cat) => boardIn(stageBoxIn(p4)).locator(`.tile[data-cat="${cat}"][data-row="0"]`);
      const sizes = [];
      await tileAt(4).click();
      await stageBoxIn(p4).locator('.dd-text').waitFor();
      sizes.push(await stageH());
      const ddOut = await outOfSight('.panel .dd .chip, .panel .dd input[type=number]');
      assert(
        ddOut.length === 0,
        `${w}×${h}, a Daily Double's splash: its chips and Wager box are in sight${ddOut.length ? ` (not: ${ddOut.join(', ')})` : ''}`,
      );
      await hostPanelIn(p4).locator('.dd .chip', { hasText: 'Bobby Tables' }).click();
      await hostPanelIn(p4).locator('.dd input[type=number]').fill('100');
      await p4.keyboard.press('Enter');
      await p4.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('DD'));
      sizes.push(await stageH());
      await p4.keyboard.press('n');
      await hostPanelIn(p4).locator('[data-slidepos]', { hasText: 'Slide 2 of 3' }).waitFor();
      sizes.push(await stageH());
      await p4.keyboard.press('Escape');
      await boardIn(stageBoxIn(p4)).waitFor();
      await tileAt(2).click();
      await hostPanelIn(p4).locator('.mc:not(.held) .item').nth(1).waitFor();
      sizes.push(await stageH());
      await p4.keyboard.press('r');
      await stageBoxIn(p4).locator('[data-slide="answer"]').waitFor();
      sizes.push(await stageH());
      await p4.keyboard.press('Escape');
      await boardIn(stageBoxIn(p4)).waitFor();
      await tileAt(3).click();
      await hostPanelIn(p4).locator('[data-slidepos]', { hasText: 'Slide 1 of 2' }).waitFor();
      sizes.push(await stageH());
      await p4.keyboard.press('n');
      await hostPanelIn(p4).locator('[data-slidepos]', { hasText: 'Slide 2 of 2' }).waitFor();
      sizes.push(await stageH());
      // A player picked there (Cyrus): ＋ Award Cyrus takes its room from ↩ Put back's words, and ▦ Done ▶ board and
      // ◀ Slide stay where they were, under the pointer.
      if (w === 1366) {
        const places = () =>
          p4.evaluate(() =>
            ['done', 'pager'].map((f) =>
              (({ left, right }) => `${Math.round(left)}–${Math.round(right)}`)(document.querySelector(`.panel [data-flow="${f}"]`).getBoundingClientRect()),
            ),
          );
        const was = await places();
        await p4.keyboard.press('3');
        await awardRowIn(p4).locator('.named', { hasText: 'Cyrus' }).first().waitFor();
        const now = await places();
        sizes.push(await stageH());
        assert(
          now.join() === was.join(),
          `${w}×${h}, a clue with two slides: a player picked leaves ▦ Done ▶ board and ◀ Slide where they were (${was.join(', ')} → ${now.join(', ')})`,
        );
        await p4.keyboard.press('3');
      }
      await p4.keyboard.press('Escape');
      await boardIn(stageBoxIn(p4)).waitFor();
      sizes.push(await stageH());
      assert(
        sizes.every((x) => x === onBoard),
        `${w}×${h}: the stage keeps the board's size through a Daily Double (splash, question, slide 2), a clue with two sounds (question, answer) and one with two slides (${onBoard} / ${sizes.join(' / ')})`,
      );
    }
    if (w === 1366) {
      await hostPanelIn(p4).getByRole('button', { name: '🔊 Sound' }).click();
      const help = p4.getByRole('dialog', { name: 'Sound', exact: true });
      await help.waitFor();
      const hb = await help.boundingBox();
      const sb = await stageBoxIn(p4).boundingBox();
      assert(
        hb.y >= sb.y + sb.height - 1,
        `🔊 Sound mid-game opens its help in the host panel, not over the stage (it starts at ${Math.round(hb.y)}, the stage ends at ${Math.round(sb.y + sb.height)})`,
      );
      // (A window only for reading: Enter closes it, as its Done does.)
      await p4.keyboard.press('Enter');
      await help.waitFor({ state: 'detached' });
    } else if (w === 1200) {
      // At 1280×720, RoundNav's Next: <round> ▶ (the round's name cut short if it must be) stays on one line.
      await p4.setViewportSize({ width: 1280, height: 720 });
      await p4.waitForTimeout(200);
      const navNext = await roundNavIn(p4)
        .locator('button')
        .last()
        .evaluate((b) => {
          const r = document.createRange();
          r.selectNodeContents(b);
          const mids = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.top + x.height / 2);
          // (One line: every piece's middle within a few pixels of the others'.)
          return { text: (b.textContent ?? '').replace(/\s+/g, ' ').trim(), lines: Math.max(...mids) - Math.min(...mids) < 6 ? 1 : 2 };
        });
      assert(/^Next: .+ ▶$/.test(navNext.text) && navNext.lines === 1, `1280×720: RoundNav's ${navNext.text} stays on one line (${navNext.lines})`);
      await p4.setViewportSize({ width: w, height: h });
      await p4.waitForTimeout(200);
      // ⚖ Rules mid-game (This round, Every round, 📺 On stream at its foot) opens in the host panel: the stage keeps its
      // size and place, the window off it, its foot reached by scrolling in it.
      const stageWas = JSON.stringify(await stageBoxIn(p4).boundingBox());
      await hostPanelIn(p4).getByRole('button', { name: '⚖ Rules', exact: true }).click();
      const rulesWin = p4.getByRole('dialog', { name: 'Rules', exact: true });
      await rulesWin.waitFor();
      await p4.locator('.in-panel [aria-modal="true"]').first().waitFor();
      const rulesFoot = rulesWin.locator('[data-rules-stream]');
      await rulesFoot.scrollIntoViewIfNeeded();
      const rb = await rulesWin.boundingBox();
      const rsb = await stageBoxIn(p4).boundingBox();
      const fb = await rulesFoot.boundingBox();
      assert(
        JSON.stringify(rsb) === stageWas && rb.y >= rsb.y + rsb.height - 1 && fb.y >= rb.y - 1 && fb.y < rb.y + rb.height,
        `${w}×${h}: ⚖ Rules mid-game opens in the host panel, off the stage, which keeps its size and place, 📺 On stream at its foot in reach (the window starts at ${Math.round(rb.y)}, the stage ends at ${Math.round(rsb.y + rsb.height)})`,
      );
      // (It takes the panel's width, one column that scrolls: never .modal's 760 px, nor its parts wrapped into columns.)
      const rulesFit = await rulesWin.evaluate((e) => ({
        wrap: getComputedStyle(e).flexWrap,
        w: Math.round(e.getBoundingClientRect().width),
        room: Math.round(Math.min(1180, /** @type {HTMLElement} */ (e.parentElement).clientWidth - 16)),
      }));
      assert(
        rulesFit.wrap === 'nowrap' && rulesFit.w >= rulesFit.room - 2,
        `${w}×${h}: ⚖ Rules in the host panel is as wide as the panel lets it be, in one column (${JSON.stringify(rulesFit)})`,
      );
      // The round's "The plates show" › Only these: its ticks scroll past a few lines, so the window keeps its height and
      // the stage its size and place (then back to as 💠 Tokens & stats says, which changes nothing on screen).
      const rulesH = Math.round(rb.height);
      const platesShow = rulesWin.locator('[data-round-plates]');
      await platesShow.selectOption('pick');
      const picks = rulesWin.locator('[data-round-plates-picks]');
      await picks.waitFor();
      const picksBox = await picks.boundingBox();
      const rb2 = await rulesWin.boundingBox();
      assert(
        JSON.stringify(await stageBoxIn(p4).boundingBox()) === stageWas && Math.abs(Math.round(rb2.height) - rulesH) <= 2 && picksBox.height <= 80,
        `${w}×${h}: ⚖ Rules › The plates show › Only these: the window keeps its height (${rulesH} → ${Math.round(rb2.height)}), its ticks ${Math.round(picksBox.height)} px tall at most, the stage as it was`,
      );
      await platesShow.selectOption('');
      await picks.waitFor({ state: 'detached' });
      await p4.keyboard.press('Escape');
      await rulesWin.waitFor({ state: 'detached' });
      // 👥 Players opens in the host panel: a toast said meanwhile stays off the stage too (at the panel's foot).
      await hostPanelIn(p4).getByRole('button', { name: '👥 Players' }).click();
      const roster = p4.getByRole('dialog', { name: 'Players' });
      await roster.waitFor();
      // (It moves into the panel once the panel is measured, a frame later: a slow machine is still before that.)
      await p4.locator('.in-panel [aria-modal="true"]').first().waitFor();
      // A player's color picker stays in the host panel too, off the stage.
      const colorPicker = p4.locator('[data-color-picker]');
      await roster.getByLabel('Color for Cyrus').click();
      await colorPicker.waitFor();
      const pb = await colorPicker.boundingBox();
      const stageAt = await stageBoxIn(p4).boundingBox();
      assert(
        pb.y >= stageAt.y + stageAt.height - 1,
        `${w}×${h}: a player's color picker in 👥 Players stays in the host panel, not over the stage (it starts at ${Math.round(pb.y)}, the stage ends at ${Math.round(stageAt.y + stageAt.height)})`,
      );
      await p4.keyboard.press('Escape');
      await colorPicker.waitFor({ state: 'detached' });
      await roster.getByLabel('Color for Cyrus').fill(crowdColors[1]);
      const clash = toastsIn(p4, { hasText: 'Another player already has that color' });
      await clash.waitFor();
      const cb = await clash.boundingBox();
      const sb = await stageBoxIn(p4).boundingBox();
      assert(
        cb.y >= sb.y + sb.height - 1,
        `${w}×${h}: with 👥 Players open in the host panel, a toast shows under the stage, not over it (it starts at ${Math.round(cb.y)}, the stage ends at ${Math.round(sb.y + sb.height)})`,
      );
      await roster.getByRole('button', { name: 'Close', exact: true }).click();
      await roster.waitFor({ state: 'detached' });
    } else if (w === 1024) {
      await p4.waitForTimeout(450);
      await roundNavIn(p4).locator('button', { hasText: '▶' }).click();
      await confirmStrip(p4).waitFor();
      await p4.waitForTimeout(450);
      await leaveAnswer(p4).click();
      await finalControlsIn(p4).locator('.wagers input[data-wager]').first().waitFor();
      // (In sight: what's at the middle of each box is the box, not clipped by the panel's scrolling part.)
      const hidden = await p4.evaluate(() =>
        [...document.querySelectorAll('.fj input[data-wager], .fj input[data-limits]')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== el;
          })
          .map((el) => el.getAttribute('aria-label') ?? 'Ignore the limit'),
      );
      assert(
        hidden.length === 0,
        `${w}×${h}: every wager box and “Ignore the limit” are in sight on the Final's wager screen${hidden.length ? ` (not: ${hidden.join(', ')})` : ''}`,
      );
      assert(
        (await finalControlsIn(p4).locator('input[data-wager]').first().getAttribute('title')).startsWith('Max $'),
        'with the limits on (the default), a wager box says its max in its tooltip',
      );
      // The Final's own 🤫 cards come after every wager row; gone to, they're in sight, the step's sticky row too.
      const finalCards = p4.locator('[data-final-cards]');
      const lastRow = await finalControlsIn(p4).locator('.wagers .wrow').last().boundingBox();
      const cardsAt = await finalCards.boundingBox();
      assert(
        cardsAt && cardsAt.y >= lastRow.y + lastRow.height - 1,
        `${w}×${h}: the Final's 🤫 cards are under the last wager row (they start at ${Math.round(cardsAt?.y)}, the row ends at ${Math.round(lastRow.y + lastRow.height)})`,
      );
      // (Six players: the box's heading is behind the step's sticky row or below it, and that row says the box is there.)
      const head = await p4.locator('[data-final-cards] > .row').first().boundingBox();
      const sticky = await p4.locator('.fj > .row:last-child').boundingBox();
      assert(
        head.y + head.height > sticky.y,
        `${w}×${h}: with six players the box's heading isn't all in sight (it ends at ${Math.round(head.y + head.height)}, the step's row starts at ${Math.round(sticky.y)})`,
      );
      const down = p4.locator('.fj > .row:last-child [data-cards-down]');
      await down.waitFor();
      assert((await down.innerText()).trim() === '🤫 1 card ↓', `the step's row offers 🤫 1 card ↓ (${(await down.innerText()).trim()})`);
      const wagersOut = await outOfSight('.fj input[data-wager], .fj input[data-limits]');
      assert(wagersOut.length === 0, `${w}×${h}: with it there, every wager box is still in sight${wagersOut.length ? ` (not: ${wagersOut.join(', ')})` : ''}`);
      await down.click();
      await p4.waitForFunction(() => !!document.activeElement?.closest('[data-final-cards]'));
      await down.waitFor({ state: 'detached' });
      assert(true, 'pressed: the keys are on the box’s first button, and the chip goes once the box is in sight');
      const notInSight = await outOfSight('[data-final-cards] > .row, .fj > .row:last-child');
      assert(
        notInSight.length === 0,
        `${w}×${h}: gone to, the Final's 🤫 cards and the step's sticky row are in sight${notInSight.length ? ` (not: ${notInSight.join(', ')})` : ''}`,
      );
    }
    await ctx.close();
  }
  // The 🤝 box on a laptop, one window, with 4 and 8 players, at 1280×720 and 1366×768: each of its actions is in the box,
  // once on the page and in sight there (🎡 Spin for a partner in front of the names, ⏱️ Start the countdown, ✔ Got it), the
  // box's foot (✔ Got it / ✘ Missed, each card's 📋) and the blue button (Show question ▶, then 👁 Reveal answer) stay in
  // sight, the foot's action within 96 px of the blue button at 1280×720, nothing above the blue button, and the stage
  // keeps one size from PARTNER UP! to ✔ Got it. (With 8 at 1280×720, the wheel spun from the box's own button and put
  // away by the blue Next ▶.)
  // The 4 have short names and no − Deduct on their scores (one row of them), the 8 long names.
  section('The 🤝 box on a laptop, 4 and 8 players');
  for (const count of [4, 8]) {
    const boxFile = resultsPath(`hostlayout-box${count}.json`);
    const names = count === 4 ? ['Ann', 'Bob', 'Cat', 'Dan'] : [...crowd, 'Gwendolyn', 'Hal'];
    // (Its Memes and Skibidi Lore $400 are partner clues, a card for each part.)
    const boxClue = (q, k) => ({
      ...q,
      id: `c_box${k}`,
      type: 'partner',
      partner: partnerRules,
      timerSeconds: 45,
      cards: ['giver', 'guesser'].map((to, j) => ({ id: `pb${k}${j}`, to, ...slide(`pbs${k}${j}`, `Card ${j + 1}`) })),
    });
    // (And its last Speedruns tile a wheel tile, with a question after the wheel.)
    const boxBoard = {
      ...board,
      id: 'r_box',
      categories: board.categories.map((c, ci) => ({
        ...c,
        clues: c.clues.map((q, ri) => (ri === 1 && ci < 2 ? boxClue(q, ci) : ci === 4 && ri === 4 ? { ...q, type: 'wheel', wheelId: 'w_box' } : q)),
      })),
    };
    const settings = count === 4 ? { ...game.settings, deductOnWrong: false } : game.settings;
    const wheels = [
      {
        id: 'w_box',
        name: 'Bonus wheel',
        spinDurationMs: 300,
        removeAfterLanding: false,
        segments: ['Red', 'Blue'].map((label, i) => ({ id: `ws${i}`, label, color: ['#cc0000', '#0000cc'][i], weight: 1 })),
      },
    ];
    writeFileSync(
      boxFile,
      JSON.stringify({
        ...game,
        id: `g_layout_box${count}`,
        settings,
        wheels,
        players: names.map((name, i) => ({ id: `p${i + 1}`, name, color: [...crowdColors, '#bfef45', '#f032e6'][i], startScore: 0 })),
        rounds: [boxBoard],
      }),
    );
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pb = await ctx.newPage();
    pb.on('pageerror', (e) => errors.push(e.message));
    await pb.goto(pathToFileURL(file).href);
    await openGameFile(pb, boxFile);
    await pb.getByText(/^Opened “/).waitFor();
    await pb.getByRole('button', { name: '▶ Play' }).click();
    await pb.getByRole('button', { name: 'Start game ▶' }).click();
    await pb.getByRole('button', { name: 'Skip intro' }).click();
    const box = hostPanelIn(pb).locator('[data-partner-panel]');
    const stageH = async () => Math.round((await stageBoxIn(pb).boundingBox()).height);
    const hidden = (sel) =>
      pb.evaluate(
        (sel) =>
          [...document.querySelectorAll(sel)]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })
            .map((el) => el.textContent.trim()),
        sel,
      );
    // At 1280×720 the Daily Double's box opens at its top, the keys in its Wager box: its heading and names in sight (with
    // 4, its Wager row too), the Wager row on one line ending with True Daily Double, the blue Show question ▶ in sight and
    // never greyed, and the stage the board's size. A double-click on the blue Show question ▶ shows the question once: its
    // second click, on what the button became, does nothing (no slide skipped, no answer, the tile still open).
    {
      const at = `${count} players at 1280×720`;
      const onBoard = await stageH();
      await boardIn(stageBoxIn(pb)).locator('.tile[data-cat="4"][data-row="0"]').click();
      await stageBoxIn(pb).locator('.dd-text').waitFor();
      const dd = hostPanelIn(pb).locator('.dd');
      const ddOut = await hidden(
        `.panel .dd > .row:first-child > span:first-child, .panel .dd .chip${count === 4 ? ', .panel .dd .wager > :not(.spacer), .panel .dd .wager [data-flow="putback"]' : ''}`,
      );
      const wagerRow = await dd.locator('.wager').evaluate((r) => {
        const mids = [...r.children].map((c) => c.getBoundingClientRect()).map((b) => b.top + b.height / 2);
        return {
          line: Math.max(...mids) - Math.min(...mids) <= 4,
          last: [...r.querySelectorAll('button')].at(-1)?.textContent.trim() ?? '',
          steps: r.querySelectorAll('[data-step]').length,
          // (↩ Put back (keep tile) leads it: the box is the whole flow row while it's up.)
          putBack: r.querySelector('button')?.matches('[data-flow="putback"]') && document.querySelectorAll('.panel [data-flow="putback"]').length === 1,
        };
      });
      const ddSeen = await mainButton(pb, 'Show question ▶').evaluate((b) => {
        const r = b.getBoundingClientRect();
        return !b.disabled && b.classList.contains('primary') && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      const keys = await pb.evaluate(() => document.activeElement?.matches('.panel .dd input[type=number]'));
      const ddH = await stageH();
      assert(
        ddOut.length === 0 &&
          wagerRow.line &&
          wagerRow.last.startsWith('True Daily Double') &&
          wagerRow.putBack &&
          !wagerRow.steps &&
          ddSeen &&
          keys &&
          ddH === onBoard,
        `${at}: a Daily Double's box opens at its top (heading, names${count === 4 ? ', Wager row' : ''} in sight), the keys in its Wager box, its Wager row one line from ↩ Put back (keep tile) to True Daily Double, the blue Show question ▶ in sight and not greyed, the stage the board's size (${JSON.stringify({ ddOut, wagerRow, ddSeen, keys, ddH, onBoard })})`,
      );
      // A click on the splash with no wager typed: the status line says so over its own start (nothing in the line moves),
      // the stage keeps its size, and the keys stay in the Wager box. (Past the double-click guard of the tile's click.)
      const lineH = async () => Math.round((await statusLineIn(pb).boundingBox()).height);
      const lineWas = await lineH();
      await pb.waitForTimeout(500);
      await stageBoxIn(pb).locator('.dd-text').click();
      const note = statusLineIn(pb).locator('[data-click-note]');
      await note.waitFor();
      const noteIn = await note.evaluate((n) => {
        const [r, s] = [n.getBoundingClientRect(), n.parentElement.getBoundingClientRect()];
        return r.top >= s.top - 1 && r.bottom <= s.bottom + 1 && r.left >= s.left - 1 && r.right <= s.right + 1;
      });
      assert(
        (await stageH()) === onBoard &&
          (await lineH()) === lineWas &&
          noteIn &&
          (await pb.evaluate(() => document.activeElement?.matches('.panel .dd input[type=number]'))),
        `${at}: a click on the Daily Double's splash says what's missing in the status line, inside it, its height and the stage's size kept, the keys still in the Wager box (${await note.innerText()})`,
      );
      await pb.keyboard.type('100');
      await mainButton(pb, 'Show question ▶').dblclick();
      await pb.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('DD'));
      await pb.waitForTimeout(700);
      assert(
        (await hostPanelIn(pb).locator('[data-slidepos]').innerText()) === 'Slide 1 of 3' &&
          (await stageBoxIn(pb).locator('[data-slide="answer"]').count()) === 0 &&
          (await boardIn(stageBoxIn(pb)).count()) === 0,
        `${at}: a double-click on the blue Show question ▶ shows the question once (slide 1 of 3, no answer, the tile still open)`,
      );
      await pb.keyboard.press('Escape');
      await boardIn(stageBoxIn(pb)).waitFor();
    }
    // The check before going on (one window): ▦ Done ▶ board with a player picked and no points (with 8, a second one
    // picked too: two lines) opens it inside the panel, over its buttons: never over the stage, the status line or the
    // fixed bar, no button of it where the blue button was (what's there is its text), the stage its size, one blue, at
    // most one ring, its foot in view (it scrolls inside). At 1280×720 and, with 4, at 1920×1080 too.
    for (const [w, h] of count === 4
      ? [
          [1280, 720],
          [1920, 1080],
        ]
      : [[1280, 720]]) {
      const at = `${count} players at ${w}×${h}, the check`;
      await pb.setViewportSize({ width: w, height: h });
      // (A played tile isn't disabled while it has a menu: it's marked .used.)
      await boardIn(stageBoxIn(pb)).locator('.tile[data-cat="2"]:not(.used)').first().click();
      await statusLineIn(pb, { hasText: 'Answer hidden' }).waitFor();
      await pb.keyboard.press('1');
      if (count === 8) await pb.keyboard.press('2');
      await pb.keyboard.press('r');
      await stageBoxIn(pb).locator('[data-slide="answer"]').waitFor();
      const stageWas = await stageH();
      const mainWas = await mainButton(pb).evaluate((b) => {
        const r = b.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      });
      await pb.keyboard.press('n');
      await goOnCheck(pb).waitFor();
      const c = await pb.evaluate((m) => {
        const rect = (el) => el.getBoundingClientRect();
        const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const card = rect(document.querySelector('.panel [data-goon]'));
        const panel = rect(document.querySelector('.play > .panel'));
        const foot = rect(document.querySelector('.panel [data-goon] .foot'));
        const mid = document.elementFromPoint((m.left + m.right) / 2, (m.top + m.bottom) / 2);
        return {
          inside: card.left >= panel.left - 1 && card.right <= panel.right + 1 && card.top >= panel.top - 1 && card.bottom <= panel.bottom + 1,
          offStage: !meets(card, rect(document.querySelector('.stage-box'))),
          offBar: !meets(card, rect(document.querySelector('.panel .fixed'))),
          offStatus: !meets(card, rect(document.querySelector('.panel .status'))),
          onMain: [...document.querySelectorAll('.panel [data-goon] :is(button, input, label)')]
            .filter((b) => meets(rect(b), m))
            .map((b) => b.textContent.trim()),
          midText: !!mid?.closest('[data-goon]') && !mid.closest('button, input, label'),
          footSeen: foot.top >= card.top - 1 && foot.bottom <= card.bottom + 1,
          lines: document.querySelectorAll('.panel [data-goon] [data-quick]').length,
          checkBlue: document.querySelectorAll('.panel [data-goon] button.primary').length,
          blue: [...document.querySelectorAll('.panel button.primary')].length,
          rings: [...document.querySelectorAll('.play button.ring')].filter((b) => b.offsetParent).length,
        };
      }, mainWas);
      assert(
        c.inside &&
          c.offStage &&
          c.offBar &&
          c.offStatus &&
          !c.onMain.length &&
          c.midText &&
          c.footSeen &&
          c.checkBlue === 0 &&
          c.blue === 1 &&
          c.rings <= 1 &&
          (await stageH()) === stageWas,
        `${at}: inside the panel, off the stage, the status line and the fixed bar, nothing of it on the blue button's spot, its foot in view, one blue, at most one ring, the stage its size (${JSON.stringify({ ...c, stageWas, stage: await stageH() })})`,
      );
      if (count === 8) assert(c.lines === 4, `${at}: two picked, a line each (＋ / − for each: ${c.lines} buttons)`);
      // (The first fix, its main one, is in sight as it opens, not scrolled under its pinned foot.)
      const hid = await quickInSight(pb, count === 8 ? '＋ Give' : '✔ Right');
      assert(!hid, `${at}: its first fix (✔ Right, or ＋ Give with two picked) is in sight as it opens, nothing scrolled (${hid})`);
      await notYet(pb).click();
      await goOnCheck(pb).waitFor({ state: 'detached' });
      // (Esc closes at once, as before: the expert's way.)
      await pb.waitForTimeout(700); // past Not yet's bounce guard: an Esc right after it does nothing
      await pb.keyboard.press('Escape');
      await boardIn(stageBoxIn(pb)).waitFor();
    }
    await pb.setViewportSize({ width: 1280, height: 720 });
    // With the controls hidden in one window (kept apart from the above): N at ▦ Done ▶ board with points not given goes on,
    // as a click on the stage does (↶ Reopen brings it back), the stage its size, the panel still hidden.
    if (count === 4) {
      await boardIn(stageBoxIn(pb)).locator('.tile[data-cat="3"]:not([disabled])').first().click();
      await statusLineIn(pb, { hasText: 'Answer hidden' }).waitFor();
      await pb.keyboard.press('1');
      await pb.keyboard.press('r');
      await stageBoxIn(pb).locator('[data-slide="answer"]').waitFor();
      await pb.keyboard.press('h');
      await pb.locator('.play > .panel').waitFor({ state: 'detached' });
      const hiddenH = await stageH();
      await pb.keyboard.press('n');
      await boardIn(stageBoxIn(pb)).waitFor();
      assert(
        (await pb.locator('.play > .panel').count()) === 0 && (await stageH()) === hiddenH,
        `${count} players, the controls hidden: N with no points given goes on to the board, the panel still hidden, the stage its size`,
      );
      await pb.keyboard.press('h');
      await pb.locator('.play > .panel').waitFor();
    }
    // With 8 at 1280×720, a 🎯 Pick a player wheel from the board's 🎡 Wheel: its bar is one row and in sight, Spin! first
    // and no Close in it (the blue button is Next ▶, which only puts it away), then landed (★ Make … the picker under it)
    // Spin again in its place. Then a wheel tile's: the same bar, Spin! ringed, the blue Show question ▶ within 96 px.
    if (count === 8) {
      const tools = hostPanelIn(pb).locator('[data-tool-controls]');
      const bar = () =>
        tools
          .locator('> .row')
          .first()
          .evaluate((r) => {
            const kids = [...r.children].filter((c) => c.getBoundingClientRect().width);
            const mids = kids.map((c) => c.getBoundingClientRect()).map((b) => b.top + b.height / 2);
            const words = [...r.querySelectorAll('button')].map((b) =>
              [...b.childNodes]
                .filter((n) => n.nodeName !== 'KBD')
                .map((n) => n.textContent)
                .join('')
                .trim(),
            );
            return { line: Math.max(...mids) - Math.min(...mids) <= 4, first: words[0], close: words.filter((w) => w.includes('Close')) };
          });
      const blueInSight = (label) =>
        mainButton(pb, label).evaluate((b) => {
          const r = b.getBoundingClientRect();
          return b.classList.contains('primary') && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
      await pb.getByRole('button', { name: '🎡 Wheel' }).click();
      await pb.getByRole('button', { name: '🎯 Pick a player', exact: true }).click();
      await stepButton(tools, '🎡 Spin!').waitFor();
      let b = await bar();
      assert(
        b.line && b.first === '🎡 Spin!' && !b.close.length && (await blueInSight('Next ▶')) && (await boxHasAction(tools, '🎡 Spin!')) === '',
        `8 players at 1280×720: a tools-row wheel's bar is one row, 🎡 Spin! first (in sight, once), no Close; the blue button is Next ▶ (${JSON.stringify(b)})`,
      );
      await stepButton(tools, '🎡 Spin!').click();
      await tools.getByRole('button', { name: /^★ Make .+ the picker$/ }).waitFor({ timeout: 10000 });
      b = await bar();
      const out = await hidden('.panel [data-tool-controls] > .row:first-child :is(button, select)');
      assert(
        b.line && b.first === '↻ Spin again' && !b.close.length && out.length === 0 && (await blueInSight('Next ▶')),
        `8 players at 1280×720: landed, the bar is still one row and in sight, ↻ Spin again first, no Close, ★ Make … the picker under it, the blue Next ▶ in sight (${JSON.stringify(b)}${out.length ? `; not in sight: ${out.join(', ')}` : ''})`,
      );
      await mainButton(pb, 'Next ▶').click();
      await tools.waitFor({ state: 'detached' });
      // A wheel tile: Spin! first and ringed, no Close; the blue button is Show question ▶, within reach of Spin!.
      await boardIn(stageBoxIn(pb)).locator('.tile[data-cat="4"][data-row="4"]').click();
      await stepButton(tools, '🎡 Spin!').waitFor();
      b = await bar();
      const reach = await pb.evaluate(() => {
        const slot = document.querySelector('.panel [data-tool-controls] [data-step]').getBoundingClientRect();
        return Math.round(document.querySelector('.panel [data-next]').getBoundingClientRect().top - slot.bottom);
      });
      console.log(`    (8 players at 1280×720: a wheel tile's Spin! is ${reach} px above the blue button)`);
      const putBackOut = await hidden('.panel [data-flow="putback"]');
      assert(
        b.line &&
          b.first === '🎡 Spin!' &&
          !b.close.length &&
          (await stepButton(tools, '🎡 Spin!').evaluate((x) => x.classList.contains('ring'))) &&
          (await blueInSight('Show question ▶')) &&
          reach <= 96 &&
          !putBackOut.length,
        `8 players at 1280×720: a wheel tile's bar is one row, 🎡 Spin! first and ringed, no Close; the blue Show question ▶ in sight, within 96 px of 🎡 Spin!; ↩ Put back (keep tile) in sight at the flow row's start (${JSON.stringify({ ...b, reach, putBackOut })})`,
      );
      await pb.keyboard.press('w');
      await stepButton(tools, '↻ Spin again').waitFor({ timeout: 10000 });
      await hostPanelIn(pb).locator('[data-next]:not(:disabled)').waitFor();
      await pb.keyboard.press('n');
      await tools.waitFor({ state: 'detached' });
      await statusLineIn(pb, { hasText: 'Answer hidden' }).waitFor();
      assert(await flowIs(pb, '👁 Reveal answer'), '8 players: landed, N (the blue Show question ▶) puts the wheel away and its question is up');
      await pb.keyboard.press('Escape');
      await boardIn(stageBoxIn(pb)).waitFor();
    }
    for (const [w, h, id] of [
      [1280, 720, 'c_box0'],
      [1366, 768, 'c_box1'],
    ]) {
      const at = `${count} players at ${w}×${h}`;
      await pb.setViewportSize({ width: w, height: h });
      await stageBoxIn(pb).locator(`.tile[data-clue="${id}"]`).click();
      await stageBoxIn(pb).locator('[data-partner-up]').waitFor();
      await pb.keyboard.press('1');
      await box.getByText(`${names[0]} picked it.`).waitFor();
      const sizes = [await stageH()];
      const blueSeen = async () => (await hidden('.panel [data-next]')).length === 0;
      assert(
        (await boxHasAction(box, '🎡 Spin for a partner')) === '' &&
          (await flowIs(pb, 'Show question ▶')) &&
          (await blueSeen()) &&
          !(await hidden('.panel [data-flowrow] [data-flow="putback"]')).length,
        `${at}: PARTNER UP!'s 🎡 Spin for a partner is in the box, once and in sight, the blue Show question ▶ in sight, ↩ Put back (keep tile) in sight in the flow row under the box (${await boxHasAction(box, '🎡 Spin for a partner')})`,
      );
      if (count === 8 && w === 1280) {
        await stepButton(box, '🎡 Spin for a partner').click();
        await box.locator('button.chip[aria-pressed="true"]').waitFor({ timeout: 10000 });
        assert((await flowIs(pb, 'Next ▶')) && (await blueSeen()), `${at}: the wheel landed, the blue button is Next ▶, in sight`);
        await mainButton(pb).click();
        await stageBoxIn(pb).locator('.wheel').waitFor({ state: 'detached' });
      } else await pb.keyboard.press('2');
      await box.locator('[data-partner-next]', { hasText: 'Pair set' }).waitFor();
      sizes.push(await stageH());
      assert(
        (await flowIs(pb, 'Show question ▶')) && (await blueSeen()) && (await box.getByRole('button', { name: /Show question/ }).count()) === 0,
        `${at}: paired, Show question ▶ is the blue button only, in sight`,
      );
      await pb.keyboard.press('Enter');
      await stageBoxIn(pb).locator('[data-partner-badge]').waitFor();
      await box.locator('[data-card="2"]').waitFor();
      sizes.push(await stageH());
      const out = await hidden('.panel [data-partner-foot] button, .panel [data-next], .panel [data-partner-next]');
      const has = [await boxHasAction(box, '⏱️ Start the countdown (45 s)'), await boxHasAction(box, '✔ Got it')].filter(Boolean);
      assert(
        !has.length &&
          (await flowIs(pb, '👁 Reveal answer')) &&
          out.length === 0 &&
          (await box
            .locator('[data-partner-foot]')
            .getByRole('button', { name: /^Copy Card \d’s words$/ })
            .count()) === 2,
        `${at}: handing out the cards, ⏱️ Start the countdown and each card's 📋 Copy words, ✔ Got it and ✘ Missed (the box's foot, once each), its first line and the blue 👁 Reveal answer are in sight${out.length || has.length ? ` (not: ${[...out, ...has].join(', ')})` : ''}`,
      );
      // The foot's action is within reach of the blue button (from its bottom to the blue button's top).
      const reach = await pb.evaluate(() => {
        const slot = document.querySelector('.panel [data-partner-foot] [data-step]').getBoundingClientRect();
        return Math.round(document.querySelector('.panel [data-next]').getBoundingClientRect().top - slot.bottom);
      });
      console.log(`    (${at}: the 🤝 foot's ⏱️ Start the countdown is ${reach} px above the blue button)`);
      if (w === 1280) assert(reach <= 96, `${at}: the 🤝 foot's ⏱️ Start the countdown is within 96 px of the blue button (${reach} px)`);
      // (On a laptop with 4 players, Card 1's row too, as before the box had its foot: its first line stays one line.)
      if (count === 4 && w === 1280) {
        const row = await hidden('.panel [data-card="1"] button, .panel [data-partner-panel] [aria-haspopup="menu"]');
        assert(
          row.length === 0,
          `${at}: Card 1's row (who gets it; its 📋 is the foot's while the cards are handed out) and Another partner ▾ are in sight too${row.length ? ` (not: ${row.join(', ')})` : ''}`,
        );
      }
      // No copies above the blue button: it is 👁 Reveal answer itself (the clue row's quiet ▦ Done ▶ board may scroll away).
      assert(
        (await hostPanelIn(pb).locator('.flowbeside').count()) === 0 && (await hostPanelIn(pb).locator('[data-flow="reveal"]').count()) === 1,
        `${at}: one 👁 Reveal answer (the blue button), no pair above it`,
      );
      const startAt = await stepButton(box, '⏱️ Start the countdown (45 s)').boundingBox();
      const gotAt = async () => (await box.getByRole('button', { name: /✔ Got it/ }).boundingBox()).x;
      const got0 = await gotAt();
      await pb.waitForTimeout(1100);
      await pb.keyboard.press('Enter');
      await stageBoxIn(pb).locator('.timer').waitFor();
      sizes.push(await stageH());
      const live = await hidden('.panel [data-partner-foot] button, .panel [data-next]');
      assert(
        live.length === 0,
        `${at}: the clock running, ✔ Got it, ✘ Missed and the blue 👁 Reveal answer are in sight${live.length ? ` (not: ${live.join(', ')})` : ''}`,
      );
      // (A verdict due in the box: ✔ / ✘ an equal pair, the one blue button 👁 Reveal answer, which asks first.)
      assert(
        (await hostPanelIn(pb).locator('button.primary:visible').count()) === 1 && (await flowIs(pb, '👁 Reveal answer')),
        `${at}: the clock running, a verdict is due: one blue button, 👁 Reveal answer`,
      );
      const there = await pb.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent.trim() ?? '',
        [startAt.x + startAt.width / 2, startAt.y + startAt.height / 2],
      );
      assert(
        (await gotAt()) === got0 && there === '',
        `${at}: the clock running, ✔ Got it keeps its place, and no button took the box's ⏱️ Start the countdown's (${there})`,
      );
      await box.getByRole('button', { name: /✔ Got it/ }).click();
      await box.locator('[data-judged]').waitFor();
      sizes.push(await stageH());
      assert(
        sizes.every((x) => x === sizes[0]),
        `${at}: the stage keeps one size from PARTNER UP! to ✔ Got it (${sizes.join(' / ')})`,
      );
      await pb.keyboard.press('r');
      await stageBoxIn(pb).locator('[data-slide="answer"]').waitFor();
      await pb.keyboard.press('Escape');
      await boardIn(stageBoxIn(pb)).waitFor();
    }
    await ctx.close();
  }
  // Seven players tied at the end (one window, 1024×768): the results and the tiebreaker clue keep the Final's panel
  // height, and every chip's score stays in sight there (the part under them gives up its room first).
  section('Seven tied at the end');
  const tieFile = resultsPath('hostlayout-tie.json');
  const seven = ['Annabelle', 'Bob', 'Cyrus', 'Deedee', 'Eleanor', 'Fay', 'Gus'];
  const tieBoard = {
    ...board,
    id: 'r_tie',
    values: [200],
    dailyDoubleCount: 0,
    categories: [{ ...board.categories[0], clues: [board.categories[0].clues[0]] }],
  };
  writeFileSync(
    tieFile,
    JSON.stringify({
      ...game,
      id: 'g_layout_tie',
      players: seven.map((name, i) => ({ id: `t${i + 1}`, name, color: crowdColors[i % 6], startScore: 0 })),
      rounds: [tieBoard],
    }),
  );
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
    const p7 = await ctx.newPage();
    p7.on('pageerror', (e) => errors.push(e.message));
    await p7.goto(pathToFileURL(file).href);
    await openGameFile(p7, tieFile);
    await p7.getByText(/^Opened “/).waitFor();
    await p7.getByRole('button', { name: '▶ Play' }).click();
    await p7.getByRole('button', { name: 'Start game ▶' }).click();
    await p7.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(p7)).locator('.tile:not([disabled])').first().click();
    await p7.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
    // (Its answer shown first: Esc then uses the tile up, as ▦ Done does.)
    await p7.keyboard.press('r');
    await p7.keyboard.press('Escape');
    await p7.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.includes('🏆 Results'));
    // (A click in its first 400 ms is taken for the end of a double-click, and ignored.)
    await p7.waitForTimeout(450);
    await mainButton(p7).click();
    await statusLineIn(p7, { hasText: 'Game over' }).waitFor();
    /** The players whose score isn't all in sight in the chips' box. */
    const scoresOut = () =>
      p7.locator('.panel > .players').evaluate((box) => {
        const b = box.getBoundingClientRect();
        return [...box.querySelectorAll('.p')]
          .filter((p) => {
            const r = p.querySelector('.score').getBoundingClientRect();
            return r.top < b.top - 1 || r.bottom > b.bottom + 1;
          })
          .map((p) => p.getAttribute('aria-label'));
      });
    const endOut = await scoresOut();
    assert(endOut.length === 0, `1024×768, seven tied: every score is in sight on the results${endOut.length ? ` (not: ${endOut.join(', ')})` : ''}`);
    // (No blue button on the results: the tiebreaker clue is the tie box's.)
    await hostPanelIn(p7).locator('[data-tie]').getByRole('button', { name: '❓ Tiebreaker clue' }).click();
    await statusLineIn(p7, { hasText: 'Tiebreaker' }).waitFor();
    const clueOut = await scoresOut();
    const whoWon = await hostPanelIn(p7).locator('[data-tb-who] button').count();
    assert(
      clueOut.length === 0 && whoWon === 7,
      `and in the tiebreaker clue, where the winner is picked from them (a 🏆 each: ${whoWon})${clueOut.length ? ` (not: ${clueOut.join(', ')})` : ''}`,
    );
    await ctx.close();
  }
  // The Final's reveal rows at 1280×720 in one window, long team names: straight columns (✔ Right, ✘ Wrong and Show
  // wager at one place on every row, its wager shown or still in a box), each row one line, a long name cut short (whole
  // in its tooltip), and Finish now… at the left of the box's foot, beside how many are still to judge.
  section('The Final’s reveal rows, long names');
  const longFile = resultsPath('hostlayout-long.json');
  const longNames = ['The Unbelievably Long-Named Team of Champions', 'Bo', 'Cyrus Who Never Stops Talking About Speedruns', 'Dee'];
  writeFileSync(
    longFile,
    JSON.stringify({
      ...game,
      id: 'g_layout_long',
      players: longNames.map((name, i) => ({ id: `l${i + 1}`, name, color: crowdColors[i], startScore: 0 })),
      rounds: [{ ...game.rounds[3], extraSlides: [], cards: [] }],
    }),
  );
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pl = await ctx.newPage();
    pl.on('pageerror', (e) => errors.push(e.message));
    await pl.goto(pathToFileURL(file).href);
    await openGameFile(pl, longFile);
    await pl.getByText(/^Opened “/).waitFor();
    await pl.getByRole('button', { name: '▶ Play' }).click();
    await pl.getByRole('button', { name: 'Start game ▶' }).click();
    await finalControlsIn(pl).locator('.wagers').waitFor();
    // (Everyone on $0 plays and could wager up to $2,000; each wagers $0 here: N shows the question, R the answer (N
    // would ask first: the think clock still runs), N the reveals, then the first one's wager.)
    const zeroBoxes = finalControlsIn(pl).locator('.wagers input[data-wager]');
    for (let i = 0; i < (await zeroBoxes.count()); i++) await zeroBoxes.nth(i).fill('0');
    for (const step of ['Question on screen', 'Answer on screen', 'Player reveals']) {
      await pl.keyboard.press(step === 'Answer on screen' ? 'r' : 'n');
      await statusLineIn(pl, { hasText: step }).waitFor();
    }
    await pl.keyboard.press('n');
    await finalControlsIn(pl).locator('.pl.cur', { hasText: 'wager $0' }).waitFor();
    const rows = await finalControlsIn(pl)
      .locator('.pl')
      .evaluateAll((els) =>
        els.map((r) => {
          const box = (sel) => r.querySelector(sel).getBoundingClientRect();
          const [name, right] = [box('.name'), box('button.good')];
          const n = r.querySelector('.name');
          return {
            at: [box('button.good').left, box('button.bad').left, box('button[aria-label^="Show wager"]').left].map(Math.round).join(),
            h: Math.round(r.getBoundingClientRect().height),
            oneLine: Math.abs(name.top + name.height / 2 - (right.top + right.height / 2)) <= 3,
            cut: n.scrollWidth > n.clientWidth,
            title: n.title,
          };
        }),
      );
    const one = (k) => new Set(rows.map((r) => r[k])).size === 1;
    const long = rows.filter((r) => longNames.slice(0, 3).some((x) => x.length > 20 && r.title.startsWith(x)));
    assert(
      rows.length === 4 && one('at') && one('h') && rows.every((r) => r.oneLine) && long.length === 2 && long.every((r) => r.cut),
      `1280×720, long team names: the reveal rows' ✔ Right, ✘ Wrong and Show wager line up on every row (the first one's wager shown, the others' in a box), each row one line, a long name cut short and whole in its tooltip (${JSON.stringify(rows.map(({ at, h, cut }) => ({ at, h, cut })))})`,
    );
    const spotRight = await finalControlsIn(pl)
      .locator('.pl.cur button.good')
      .evaluate((b) => {
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    const foot = await pl.locator('.fj > .row:last-child > *').evaluateAll((els) =>
      els
        .map((e) => e.textContent.trim())
        .filter(Boolean)
        .slice(0, 2),
    );
    const [early, verdict] = await Promise.all([
      finalControlsIn(pl).locator('[data-finish-early]').boundingBox(),
      finalControlsIn(pl).locator('.pl button.good').first().boundingBox(),
    ]);
    assert(
      spotRight && foot.join() === 'Finish now…,4 still to judge' && early.x + early.width < verdict.x,
      `and the spotlit row's ✔ Right in sight; Finish now… at the left of the box's foot beside “4 still to judge”, away from the verdicts (${foot.join(' | ')})`,
    );
    // The reveals in one window: the tools row folds behind the status line's ⋯ Tools (nothing in it is for this moment),
    // and the reveal rows get its room: all four with ✔ Right and ✘ Wrong whole in sight. ⋯ Tools brings it back.
    /** The rows whose ✔ Right and ✘ Wrong are wholly in sight (not under the box's foot nor out of the panel's room). */
    const rowsInSight = () =>
      finalControlsIn(pl)
        .locator('.pl')
        .evaluateAll((els) => {
          const foot = document.querySelector('.fj > .row:last-child').getBoundingClientRect();
          const room = document.querySelector('.panel > .act > .action').getBoundingClientRect();
          return els.filter((r) =>
            [...r.querySelectorAll('button.good, button.bad')].every((b) => {
              const x = b.getBoundingClientRect();
              return (
                x.top >= room.top - 1 &&
                x.bottom <= Math.min(room.bottom, foot.top) + 1 &&
                b.contains(document.elementFromPoint(x.x + x.width / 2, x.y + x.height / 2))
              );
            }),
          ).length;
        });
    const folded = statusLineIn(pl).getByRole('button', { name: '⋯ Tools' });
    const shownRows = await rowsInSight();
    assert(
      (await toolsRowIn(pl).isHidden()) && (await folded.getAttribute('aria-expanded')) === 'false' && shownRows === 4,
      `1280×720, the Final's reveals in one window: the tools row folds behind ⋯ Tools, and ${shownRows} of the 4 reveal rows have ✔ Right and ✘ Wrong whole in sight`,
    );
    await folded.click();
    await toolsRowIn(pl).getByRole('button', { name: '🎲 Dice' }).waitFor();
    assert((await folded.getAttribute('aria-expanded')) === 'true', '⋯ Tools brings the tools row back (🎲 Dice …)');
    await folded.click();
    await toolsRowIn(pl).waitFor({ state: 'hidden' });
    // Each next player in turn (C judges, N spotlights the next): their row stops above the box's sticky foot, not
    // under it, so its ✔ Right / ✘ Wrong are in sight.
    const clear = [];
    for (let i = 1; i < 4; i++) {
      await pl.keyboard.press('c');
      await pl.keyboard.press('n');
      await finalControlsIn(pl).locator('.pl').nth(i).and(pl.locator('.cur')).waitFor();
      await pl.waitForTimeout(150);
      await pl.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      clear.push(
        await finalControlsIn(pl)
          .locator('.pl.cur')
          .evaluate((r) => {
            const foot = document.querySelector('.fj > .row:last-child').getBoundingClientRect();
            return Math.round(foot.top - r.getBoundingClientRect().bottom);
          }),
      );
    }
    assert(
      clear.every((d) => d >= 0),
      `1280×720: each spotlit row in turn stops above the sticky Finish now… row (${clear.join(', ')}px clear)`,
    );
    await ctx.close();
  }
  // At 1920×1080 the four reveal rows fit with the tools row out: it stays (no ⋯ Tools), the stage its size.
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const pw = await ctx.newPage();
    pw.on('pageerror', (e) => errors.push(e.message));
    await pw.goto(pathToFileURL(file).href);
    await openGameFile(pw, longFile);
    await pw.getByText(/^Opened “/).waitFor();
    await pw.getByRole('button', { name: '▶ Play' }).click();
    await pw.getByRole('button', { name: 'Start game ▶' }).click();
    await finalControlsIn(pw).locator('.wagers').waitFor();
    const zeroBoxes = finalControlsIn(pw).locator('.wagers input[data-wager]');
    for (let i = 0; i < (await zeroBoxes.count()); i++) await zeroBoxes.nth(i).fill('0');
    const stageAt = () => stageBoxIn(pw).evaluate((s) => JSON.stringify(s.getBoundingClientRect()));
    const before = await stageAt();
    for (const step of ['Question on screen', 'Answer on screen', 'Player reveals']) {
      await pw.keyboard.press(step === 'Answer on screen' ? 'r' : 'n');
      await statusLineIn(pw, { hasText: step }).waitFor();
    }
    await pw.keyboard.press('n');
    await finalControlsIn(pw).locator('.pl.cur', { hasText: 'wager $0' }).waitFor();
    await pw.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const box = await finalControlsIn(pw).evaluate((f) => {
      const m = f.closest('.mode-host');
      return [m.scrollHeight, m.clientHeight];
    });
    assert(
      (await toolsRowIn(pw).getByRole('button', { name: '🎲 Dice' }).isVisible()) &&
        (await pw.locator('.toolsfold').count()) === 0 &&
        box[0] <= box[1] + 1 &&
        (await stageAt()) === before,
      `1920×1080, the Final's reveals in one window: the four rows fit (${box.join(' of ')}px), so the tools row stays out, no ⋯ Tools, the stage its size`,
    );
    await ctx.close();
  }

  // The reveal rows at every width from 360 to 1920px, at their fullest (big scores and their max, a wager box with ½
  // Halve and 0 Nullify, the spotlit row's wager shown and its Show wager's place kept empty), without typed answers in
  // one window, and with them in one window (the spotlit one's on screen, the rest ✍ hidden) then two: no control is
  // drawn over another or past its row (the columns where they fit, else the rows wrap), and the stage keeps its size
  // whatever the rows do.
  section('The Final’s reveal rows at every width');
  const fullFile = resultsPath('hostlayout-full.json');
  writeFileSync(
    fullFile,
    JSON.stringify({
      ...game,
      id: 'g_layout_full',
      players: longNames.map((name, i) => ({ id: `l${i + 1}`, name, color: crowdColors[i], startScore: 0 })),
      rounds: [{ ...game.rounds[3], extraSlides: [], cards: [] }],
    }),
  );
  /** Every control in each reveal row drawn over another, or past its row; the list's own overflow. */
  const rowClashes = (pg) =>
    finalControlsIn(pg)
      .locator('.order')
      .evaluate((order) => {
        const bad = [];
        if (order.scrollWidth > order.clientWidth + 1) bad.push(`the list ${order.scrollWidth}px in ${order.clientWidth}`);
        const sel = 'button, input, .typed, .pscore, .pick-right, .pick-wrong, .cell.sw > span, label > .muted';
        for (const r of order.querySelectorAll('.pl')) {
          const row = r.getBoundingClientRect();
          // (The spotlit row's Show wager or Show answer, kept empty, counts: its place mustn't be under another.)
          const els = [...r.querySelectorAll(sel)].filter((e) => e.getClientRects().length);
          const say = (e) => `${r.dataset.row}:${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 16)}`;
          for (const e of els) {
            const b = e.getBoundingClientRect();
            if (b.left < row.left - 1 || b.right > row.right + 1) bad.push(`${say(e)} past its row`);
          }
          for (let i = 0; i < els.length; i++)
            for (let j = i + 1; j < els.length; j++) {
              if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
              const [a, b] = [els[i].getBoundingClientRect(), els[j].getBoundingClientRect()];
              const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (x > 0.5 && y > 0.5) bad.push(`${say(els[i])} × ${say(els[j])} (${Math.round(x)}px)`);
            }
        }
        return bad;
      });
  // (Every 40px, and every 8px where the columns come and go, with the window's own step at 900px.)
  const sweep = [
    ...new Set([...Array.from({ length: 40 }, (_, i) => 360 + i * 40), ...Array.from({ length: 56 }, (_, i) => 880 + i * 8), 390, 899, 900, 901, 1050, 1100]),
  ].sort((a, b) => a - b);
  /** Each width's stage in one window with the wagers in. */
  const stageOf = new Map();
  for (const typedRun of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let pf = await ctx.newPage();
    pf.on('pageerror', (e) => errors.push(e.message));
    await pf.goto(pathToFileURL(file).href);
    await openGameFile(pf, fullFile);
    await pf.getByText(/^Opened “/).waitFor();
    await pf.getByRole('button', { name: '▶ Play' }).click();
    await openStartScores(pf);
    const starts = pf.locator('.pregame .player input.score');
    for (let i = 0; i < (await starts.count()); i++) await starts.nth(i).fill(String(12000 + 1111 * i));
    await pf.getByRole('button', { name: 'Start game ▶' }).click();
    await finalControlsIn(pf).locator('.wagers').waitFor();
    const boxes = finalControlsIn(pf).locator('.wagers input[data-wager]');
    for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).fill('10000');
    // (The stage at each width with the wagers in, before the reveals.)
    if (!typedRun)
      for (const w of sweep) {
        await pf.setViewportSize({ width: w, height: 720 });
        await pf.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const s = await stageBoxIn(pf).boundingBox();
        stageOf.set(w, `${Math.round(s.width)}×${Math.round(s.height)}`);
      }
    await pf.setViewportSize({ width: 1280, height: 720 });
    for (const step of ['Question on screen', 'Answer on screen', 'Player reveals']) {
      await pf.keyboard.press(step === 'Answer on screen' ? 'r' : 'n');
      await statusLineIn(pf, { hasText: step }).waitFor();
    }
    await pf.keyboard.press('n');
    await finalControlsIn(pf).locator('.pl.cur', { hasText: 'wager $10,000' }).waitFor();
    if (typedRun) {
      // Typed answers come from phones (a room): here the saved game is given some and resumed, in two windows.
      await until(async () => (await stored(pf))?.session?.final?.shown?.l1 === true);
      const saved = await stored(pf);
      saved.session.final.answers = { l1: { text: 'What is the answer that goes on and on', n: 1 }, l2: { text: 'Paris', n: 1 }, l3: { text: 'Rome', n: 2 } };
      // (In one window the spotlit one's is on screen, so in words here; the rest stay ✍ hidden.)
      saved.session.final.answerShown = { l1: true };
      saved.savedAt = Date.now() + 60_000;
      await pf.close();
      pf = await ctx.newPage();
      pf.on('pageerror', (e) => errors.push(e.message));
      await pf.goto(pathToFileURL(file).href);
      await pf.evaluate(
        (saved) =>
          new Promise((ok) => {
            const r = indexedDB.open('keyval-store');
            r.onsuccess = () => {
              const tx = r.result.transaction('keyval', 'readwrite');
              tx.objectStore('keyval').put(saved, 'playSession');
              tx.oncomplete = () => (r.result.close(), ok());
            };
          }),
        saved,
      );
      await pf.reload();
      await pf.getByRole('button', { name: 'Resume game' }).click();
      await pf.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
      await finalControlsIn(pf).locator('.order.typedcol').waitFor();
    }
    /** Every width of the sweep: what's drawn over what (and, without typed answers, whether the stage moved). */
    const sweepRows = async (label) => {
      const clashes = [];
      const moved = [];
      for (const w of sweep) {
        await pf.setViewportSize({ width: w, height: 720 });
        await pf.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const bad = await rowClashes(pf);
        if (bad.length) clashes.push(`${w}px: ${bad.slice(0, 4).join(', ')}`);
        if (!typedRun) {
          const s = await stageBoxIn(pf).boundingBox();
          if (`${Math.round(s.width)}×${Math.round(s.height)}` !== stageOf.get(w))
            moved.push(`${w}px: the stage ${stageOf.get(w)}, then ${Math.round(s.width)}×${Math.round(s.height)}`);
        }
      }
      assert(
        clashes.length === 0 && moved.length === 0,
        `${label}, 360–1920px wide: no control in a reveal row over another or past its row${typedRun ? '' : ', the stage its size'}${clashes.length || moved.length ? ` (not: ${[...clashes, ...moved].join(' | ')})` : ''}`,
      );
    };
    await sweepRows(typedRun ? 'typed answers, one window (one shown, the rest ✍ hidden)' : 'one window');
    if (typedRun) {
      // (Two windows: every typed answer in words.)
      await pf.setViewportSize({ width: 1280, height: 720 });
      // (A, from the panel, not a wager box: the audience window.)
      await statusLineIn(pf).click();
      const [aud] = await Promise.all([pf.waitForEvent('popup'), pf.keyboard.press('a')]);
      aud.on('pageerror', (e) => errors.push(e.message));
      await finalControlsIn(pf).locator('[data-typed="l2"]', { hasText: 'Paris' }).waitFor();
      await sweepRows('typed answers, two windows');
    }
    if (!typedRun) {
      // At one width the rows' words change (0 Nullify takes ½ Halve and itself away; Ctrl+Z brings them back): the
      // rows go back to columns where they now fit, and wrap again where they don't.
      await pf.setViewportSize({ width: 960, height: 720 });
      await pf.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const wrapped = async () => (await finalControlsIn(pf).locator('.order').getAttribute('class')).split(' ').includes('wrap');
      const before = await wrapped();
      const nullify = finalControlsIn(pf).getByRole('button', { name: /^Nullify wager: / });
      const n = await nullify.count();
      for (let i = 0; i < n; i++) await nullify.first().click();
      await finalControlsIn(pf)
        .getByRole('button', { name: /^Halve wager: / })
        .first()
        .waitFor({ state: 'detached' });
      await pf.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const less = [await wrapped(), await rowClashes(pf)];
      // (The panel, not a wager box, has the keys.)
      await statusLineIn(pf).click();
      for (let i = 0; i < n; i++) await pf.keyboard.press('Control+z');
      await finalControlsIn(pf)
        .getByRole('button', { name: /^Nullify wager: / })
        .nth(n - 1)
        .waitFor();
      await pf.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const back = [await wrapped(), await rowClashes(pf)];
      assert(
        n === 4 && before && !less[0] && !less[1].length && back[0] && !back[1].length,
        `960px wide, the rows' words changing: wrapped with ½ Halve / 0 Nullify (${before}), in columns once every wager is nullified (${!less[0]}), wrapped again on Ctrl+Z (${back[0]}), nothing drawn over anything${[...less[1], ...back[1]].length ? ` (not: ${[...less[1], ...back[1]].join(', ')})` : ''}`,
      );
      // Scrolled down to the last row, wrapped, the host nullifies its wager: the rows are measured again (in columns,
      // shorter), and the panel stays scrolled where it was. (A click from the page itself: Playwright's would scroll.)
      const kept = await finalControlsIn(pf)
        .locator('.order')
        .evaluate(async (order) => {
          const boxes = [];
          for (let e = order; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1) boxes.push(e);
          for (const e of boxes) e.scrollTop = e.scrollHeight;
          const at = boxes.map((e) => Math.round(e.scrollTop));
          const rows = order.querySelectorAll('.pl');
          rows[rows.length - 1].querySelector('[aria-label^="Nullify wager"]').click();
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          // (Where the row is now shorter, as far down as the box still goes.)
          const want = boxes.map((e, i) => Math.min(at[i], e.scrollHeight - e.clientHeight));
          return { wrap: order.classList.contains('wrap'), at, want, then: boxes.map((e) => Math.round(e.scrollTop)) };
        });
      assert(
        kept.wrap && kept.want.some((t) => t > 0) && kept.want.join() === kept.then.join(),
        `960px wide, scrolled to the last row: its 0 Nullify leaves the panel scrolled down (${kept.at.join('/')}, then ${kept.then.join('/')}, as far as it goes: ${kept.want.join('/')}; wrapped: ${kept.wrap})`,
      );
    }
    await ctx.close();
  }

  // Just over 1100px and just over 1180px wide (◀ Slide and ▦ Done ▶ board in words, the buttons a size bigger): the
  // "Pick who answered" hint takes only the room left, so a two-slide clue's row stays one line, in either font.
  for (const w of [1110, 1184]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 768 } });
    const p5 = await ctx.newPage();
    p5.on('pageerror', (e) => errors.push(e.message));
    await p5.goto(pathToFileURL(file).href);
    await openGameFile(p5, crowdFile);
    await p5.getByText(/^Opened “/).waitFor();
    await p5.getByRole('button', { name: '▶ Play' }).click();
    await p5.getByRole('button', { name: 'Start game ▶' }).click();
    await p5.getByRole('button', { name: 'Skip intro' }).click();
    const two = boardIn(stageBoxIn(p5)).locator('.tile[data-clue="c_two"]');
    await two.waitFor();
    const stageH = async () => Math.round((await stageBoxIn(p5).boundingBox()).height);
    const sizes = [await stageH()];
    await two.click();
    await hostPanelIn(p5).locator('[data-slidepos]', { hasText: 'Slide 1 of 2' }).waitFor();
    sizes.push(await stageH());
    await p5.keyboard.press('n');
    await hostPanelIn(p5).locator('[data-slidepos]', { hasText: 'Slide 2 of 2' }).waitFor();
    sizes.push(await stageH());
    // (Its words in sight, not only read out: the flow row's places show their signs only when the row runs out of room.)
    const words = await awardRowIn(p5)
      .locator('.done-board .word')
      .evaluate((w) => Math.round(w.getBoundingClientRect().width));
    const putBack = await awardRowIn(p5)
      .locator('[data-flow="putback"]')
      .evaluate((b) => [...b.querySelectorAll('.w1, .w2')].every((w) => w.getBoundingClientRect().width > 8));
    assert(
      sizes.every((x) => x === sizes[0]) && words > 40 && putBack,
      `${w}×768, a clue with two slides: the stage keeps the board's size, ▦ Done ▶ board and ↩ Put back (keep tile) in words (${sizes.join(' / ')}; Done's ${words}px)`,
    );
    await ctx.close();
  }

  // 🔇 Stop sounds (the round intro's music goes on over the board until a tile opens) comes and goes on the board's tools
  // row, and a card out makes 🤫 Cards read 🤫 Cards · 1 out (never a button more): with either, both or neither, a
  // three-round game (Go to round, a long Final name in its list and on the second round's ▶) keeps the stage one size
  // from the board to a clue, all still named in full.
  section('🔇 Stop sounds and 🤫 Cards on the board');
  // (Two minutes of tone: the intro's own file, so it has a 🎵 Intro music row in Playing now and 🔇 Stop sounds shows
  // while it plays, longer than each round's steps here.)
  const intro = tone(120);
  const board2 = {
    id: 'r_board2',
    name: 'Double Jeopardy!',
    mode: 'board',
    values: [400, 800, 1200, 1600, 2000],
    dailyDoubleCount: 0,
    categories: cats.map((c, ci) => ({ id: `cat2${ci}`, title: c, clues: [0, 1, 2, 3, 4].map((ri) => clue(`${c} again ${ri}`, `Answer 2.${ci}.${ri}`)) })),
  };
  const introFile = resultsPath('hostlayout-intro.brainrot');
  writeFileSync(
    introFile,
    await packGame(
      {
        ...game,
        id: 'g_layout_intro',
        settings: { ...game.settings, roundIntro: { titleCard: true, tileFill: false, categoryReveal: 'off' } },
        players: crowd.map((name, i) => ({ id: `p${i + 1}`, name, color: crowdColors[i], startScore: 500 })),
        rounds: [board, board2, { ...game.rounds[3], name: 'Final Jeopardy: Internet Legends' }],
        media: [{ id: 'm_intro', name: 'intro.wav', mime: 'audio/wav', size: intro.length, kind: 'audio' }],
        audio: { roundIntro: 'm_intro' },
      },
      { m_intro: intro },
    ),
  );
  let cardMenuSeen = false;
  for (const [w, h] of [
    [1920, 1080],
    [1366, 768],
    [1340, 768],
    [1320, 768],
    [1290, 768],
    [1260, 768],
    [1024, 768],
    [960, 900],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p5 = await ctx.newPage();
    p5.on('pageerror', (e) => errors.push(e.message));
    await p5.goto(pathToFileURL(file).href);
    await openGameFile(p5, introFile);
    await p5.getByText(/^Opened “/).waitFor();
    await p5.getByRole('button', { name: '▶ Play' }).click();
    await p5.getByRole('button', { name: 'Start game ▶' }).click();
    await p5.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(p5)).locator('.tile:not([disabled])').first().waitFor();
    const tools = toolsRowIn(p5);
    const stop = tools.getByRole('button', { name: '🔇 Stop sounds', exact: true });
    const ct = cardsTool(p5);
    const buttons = () => tools.getByRole('button').count();
    const stageH = async () => Math.round((await stageBoxIn(p5).boundingBox()).height);
    // Jeopardy!, then Double Jeopardy!, whose ▶ is the Final's long name (cut short on the button, in full in its
    // tooltip and read out in full).
    for (const [round, next] of [
      ['Jeopardy!', 'Next: Double Jeopardy! ▶'],
      ['Double Jeopardy!', 'Next: Final Jeopardy: Internet Legends ▶'],
    ]) {
      const at = `${w}×${h}, ${round}`;
      await stop.waitFor();
      const onBoard = { '🔇': await stageH() };
      const nNone = await buttons();
      // A card out: no phones here, so to Annabelle's 🪟 card window (from 🤫 Cards), then that window closed.
      const send = await ct.openSend();
      const [cardWin] = await Promise.all([p5.waitForEvent('popup'), send.getByRole('button', { name: 'Card window for Annabelle' }).click()]);
      await send.getByRole('button', { name: 'Annabelle', exact: true }).click();
      await send.getByRole('textbox', { name: 'The card’s words' }).fill('A secret');
      await send.getByRole('button', { name: '🪟 Show Annabelle' }).click();
      if (!cardMenuSeen) {
        // The card window gets no browser menu either.
        await cardWin.waitForLoadState('domcontentloaded');
        const words = cardWin.getByText('A secret');
        await words.waitFor();
        await cardWin.evaluate(() => window.addEventListener('contextmenu', (e) => (window.__menuTaken = e.defaultPrevented), { once: true }));
        await words.click({ button: 'right' });
        assert((await cardWin.evaluate(() => window.__menuTaken)) === true, 'a right-click in the 🪟 card window gets no browser menu');
        cardMenuSeen = true;
      }
      await tools.locator('[data-cards-out-count="1"]').waitFor();
      await p5.keyboard.press('Escape');
      await send.waitFor({ state: 'detached' });
      await tools.getByRole('button', { name: '🪟 Card window: Annabelle' }).click();
      await p5.getByRole('dialog', { name: 'Card window' }).getByRole('button', { name: '✕ Close the card window' }).click();
      await tools.locator('[data-card-window-warn]').waitFor({ state: 'detached' });
      onBoard['🔇 and 🤫 1'] = await stageH();
      const nOut = await buttons();
      assert(nOut === nNone, `${at}: a card out adds no button to the tools row (${nNone} buttons, then ${nOut})`);
      const named = await Promise.all(
        ['🔇 Stop sounds', '🤫 Cards · 1 out', '◀ Previous round', next].map((name) => tools.getByRole('button', { name, exact: true }).count()),
      );
      assert(
        named.every((c) => c === 1),
        `${at}: with both there, 🔇 Stop sounds, 🤫 Cards · 1 out, ◀ Previous round and ${next} are still named in full`,
      );
      if (round === 'Double Jeopardy!') {
        const tip = await tools.getByRole('button', { name: next, exact: true }).getAttribute('title');
        assert(tip.startsWith('Next: Final Jeopardy: Internet Legends ▶ · '), `${at}: ${next}'s tooltip names the Final in full (${tip})`);
      }
      if (w > 1520) {
        // A wide window has room for their words, both there or not.
        const widths = await Promise.all(
          ['🔇 Stop sounds', '🤫 Cards · 1 out', '◀ Previous round'].map(async (name) =>
            Math.round((await tools.getByRole('button', { name, exact: true }).boundingBox()).width),
          ),
        );
        assert(
          widths.every((x) => x > 80),
          `${at}: with both there, 🔇 Stop sounds, 🤫 Cards · 1 out and ◀ Previous round keep their words (${widths.join(' / ')}px wide)`,
        );
      }
      await stop.click();
      await stop.waitFor({ state: 'detached' });
      onBoard['🤫 1'] = await stageH();
      // The card taken back: 🤫 Cards with no count, and no 🔇.
      await (await ct.openOutNow()).getByRole('button', { name: /^Take .+ back$/ }).click();
      await tools.locator('[data-cards-out-count="0"]').waitFor();
      await p5.keyboard.press('Escape');
      await ct.dialog.waitFor({ state: 'detached' });
      assert((await tools.getByRole('button', { name: '🤫 Cards', exact: true }).count()) === 1, `${at}: the card taken back, 🤫 Cards stays, with no count`);
      onBoard['neither'] = await stageH();
      await boardIn(stageBoxIn(p5)).locator('.tile:not([disabled])').first().click();
      await p5.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
      const inClue = await stageH();
      assert(
        Object.values(onBoard).every((x) => x === inClue),
        `${at}: the stage keeps one size from the board, with ${Object.keys(onBoard).join(' / ')} on its tools row, to a clue (${Object.values(onBoard).join(' / ')} / ${inClue})`,
      );
      if (round === 'Jeopardy!') {
        // Back to the board, then Go to round → Double Jeopardy!: its intro's music again, so 🔇 Stop sounds is back.
        await p5.keyboard.press('Escape');
        const picker = p5.getByRole('combobox', { name: 'Go to round' });
        await picker.waitFor();
        await picker.selectOption({ label: 'Double Jeopardy! 🟦' });
        const ask = confirmStrip(p5);
        await ask.waitFor();
        // (Its answer ignores a click in its first moment: the second half of a double-click.)
        for (let i = 0; await ask.count(); i++) {
          if (i === 10) throw new Error('Assertion failed: Next: Double Jeopardy! ▶ on “… Go on to Double Jeopardy!?” goes there');
          await ask.getByRole('button', { name: 'Next: Double Jeopardy! ▶', exact: true }).click();
          await ask.waitFor({ state: 'detached', timeout: 1000 }).catch(() => {});
        }
        await p5.getByRole('button', { name: 'Skip intro' }).click();
        await boardIn(stageBoxIn(p5)).locator('.tile:not([disabled])').first().waitFor();
      }
    }
    await ctx.close();
  }
  // An RPG and a board-game round with title cards, one window at 1280×720: the round's box keeps one width from its
  // title card (Start the round ▶) to play (an RPG round's walking, no blue button; a board game's ◀ Previous turn, Skip
  // the turn and 🎲 Roll ▶), its right edge never under the main button's cell, which keeps its place at the right.
  // Playing now's rows in one window at 1280×720 (MERGES-2 §P.7): the round intro's music on the board, a clue's two
  // sounds, then an RPG round's screen music and an object's 10 s sound. The rows are in the host panel, never over the
  // stage: its box keeps its size and place with them and without, and where they'd push the fixed bar out of sight the
  // tools row folds behind ⋯ Tools by its rule (🚪 Exit stays in sight).
  section('Playing now in one window, 1280×720');
  {
    const radio = {
      id: 'el_radio',
      name: 'Radio',
      kind: 'shape',
      shape: 'rect',
      x: 900,
      y: 300,
      w: 200,
      h: 200,
      rotation: 0,
      opacity: 1,
      zIndex: 1,
      fill: '#aa5500',
      stroke: '#000',
      strokeWidth: 0,
      radius: 0,
      role: { class: 'npc', actions: [{ id: 'a_long', do: 'sound', media: 'm_long' }] },
    };
    const clipEl = (id, x) => ({
      id,
      kind: 'audio',
      media: 'm_clip',
      visible: true,
      x,
      y: 800,
      w: 200,
      h: 200,
      rotation: 0,
      opacity: 1,
      zIndex: 2,
      autoplay: true,
      loop: false,
      muted: false,
      volume: 1,
    });
    const sounds = { m_intro: tone(120), m_music: tone(120), m_long: tone(10), m_clip: tone(30) };
    const ref = (id) => ({ id, name: `${id}.wav`, mime: 'audio/wav', size: sounds[id].length, kind: 'audio' });
    const playBoard = {
      ...board,
      id: 'r_pn_board',
      dailyDoubleCount: 0,
      categories: board.categories.map((c, ci) => ({
        ...c,
        clues: c.clues.map((cl, ri) =>
          ci === 0 && ri === 0
            ? {
                ...cl,
                id: 'c_pn',
                type: 'standard',
                questionSlide: { ...cl.questionSlide, elements: [...cl.questionSlide.elements, clipEl('pn1', 600), clipEl('pn2', 1100)] },
              }
            : { ...cl, type: 'standard' },
        ),
      })),
    };
    const playFile = resultsPath('hostlayout-playing-now.brainrot');
    writeFileSync(
      playFile,
      await packGame(
        {
          ...game,
          id: 'g_layout_playing',
          settings: { ...game.settings, roundIntro: { titleCard: true, tileFill: false, categoryReveal: 'off' } },
          rounds: [playBoard, { id: 'r_pn_rpg', name: 'Adventure', mode: 'rpg', world: 'w_pn' }],
          worlds: [
            {
              id: 'w_pn',
              name: 'World',
              maps: [
                {
                  id: 'm_pn',
                  name: 'Overworld',
                  cols: 1,
                  rows: 1,
                  screens: [{ id: 'sc_pn', name: 'Field', col: 0, row: 0, music: 'm_music', slide: { background: { color: '#553322' }, elements: [radio] } }],
                  visibility: 'full',
                  showExits: true,
                  revealNeighbors: true,
                  diagonals: false,
                  wrap: false,
                  transition: 'cut',
                },
              ],
            },
          ],
          media: Object.keys(sounds).map(ref),
          audio: { roundIntro: 'm_intro' },
        },
        sounds,
      ),
    );
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    await openGameFile(pp, playFile);
    await pp.getByText(/^Opened “/).waitFor();
    await pp.getByRole('button', { name: '▶ Play' }).click();
    await pp.getByRole('button', { name: 'Start game ▶' }).click();
    const rowsNow = hostPanelIn(pp).getByRole('group', { name: 'Playing now', exact: true });
    const row = (name) => rowsNow.getByRole('group', { name, exact: true });
    const boxAt = async () => {
      const b = await stageBoxIn(pp).boundingBox();
      return [b.x, b.y, b.width, b.height].map(Math.round).join(',');
    };
    /** 🚪 Exit, on the fixed bar, is in sight. */
    const barInSight = () =>
      pp.evaluate(() => {
        const exit = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Exit'));
        return !!exit && Math.round(exit.getBoundingClientRect().bottom) <= innerHeight;
      });
    /** @type {Record<string, string>} */
    const sizes = {};
    const fits = [];
    await row('🎵 Intro music').waitFor();
    await pp.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(pp)).locator('.tile:not([disabled])').first().waitFor();
    await row('🎵 Intro music').waitFor();
    sizes['the board, 🎵 Intro music'] = await boxAt();
    fits.push(await barInSight());
    await boardIn(stageBoxIn(pp)).locator('.tile[data-clue="c_pn"]').click();
    await rowsNow.locator('.item').nth(1).waitFor();
    await row('🎵 Intro music').waitFor({ state: 'detached' });
    await pp.waitForTimeout(400);
    sizes['a clue, its two sounds'] = await boxAt();
    fits.push(await barInSight());
    // (Esc: back to the board, the tile put back: no rows.)
    await pp.keyboard.press('Escape');
    await rowsNow.waitFor({ state: 'detached' });
    await boardIn(stageBoxIn(pp)).locator('.tile:not([disabled])').first().waitFor();
    sizes['the board, no rows'] = await boxAt();
    await pp.waitForTimeout(450); // (the round buttons ignore clicks right after they appear)
    await toolsRowIn(pp).getByRole('button', { name: 'Next: Adventure ▶', exact: true }).click();
    const ask = confirmStrip(pp);
    await ask.waitFor();
    // (Its answer ignores a click in its first moment: the second half of a double-click.)
    for (let i = 0; await ask.count(); i++) {
      if (i === 10) throw new Error('Assertion failed: Next: Adventure ▶ on the board goes there');
      await ask.getByRole('button', { name: 'Next: Adventure ▶', exact: true }).click();
      await ask.waitFor({ state: 'detached', timeout: 1000 }).catch(() => {});
    }
    await statusLineIn(pp, { hasText: 'Title card' }).waitFor();
    await pp.waitForTimeout(450);
    await mainButton(pp).click();
    await statusLineIn(pp, { hasText: 'Title card' }).waitFor({ state: 'detached' });
    await row('🎵 Screen music').waitFor();
    // (The round intro's music, which plays on in an RPG round: ■ on its row ends it.)
    if (await row('🎵 Intro music').count()) {
      await row('🎵 Intro music').getByRole('button', { name: 'Stop' }).click();
      await row('🎵 Intro music').waitFor({ state: 'detached' });
    }
    await stageBoxIn(pp).locator('.rpg .hit[data-object="el_radio"]').click();
    await pp
      .getByRole('dialog', { name: 'Object: Radio' })
      .getByRole('button', { name: /^Play (a sound|m_long\.wav)$/ })
      .click();
    await row('🔊 Sound').waitFor();
    sizes['an RPG round, 🎵 Screen music and 🔊 Sound'] = await boxAt();
    fits.push(await barInSight());
    const all = Object.values(sizes);
    assert(
      all.every((x) => x === all[0]),
      `1280×720, one window: the stage keeps its size and place with Playing now's rows and without (${Object.entries(sizes)
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ')})`,
    );
    assert(
      fits.every(Boolean),
      `and with rows up, the fixed bar (🚪 Exit) stays in sight, the tools row folding behind ⋯ Tools where they'd push it out (${fits.join(' / ')})`,
    );
    await ctx.close();
  }
  // A 🤝 partner clue whose guessers buzz in (a race), someone answering, one window at 1280×720
  // (docs/SEVEN-CHANGES-SPEC.md 3.10): the stage keeps its size, and the parts badge and the answering plate are both in
  // sight, neither over the other.
  section('A partner clue that buzzes, someone answering, one window 1280×720');
  {
    const raceFile = resultsPath('hostlayout-partner-race.brainrot');
    const raceRules = {
      game: 'describe',
      giver: 'partner',
      got: { giver: 0, guesser: 100 },
      missed: { giver: 0, guesser: 0 },
      points: 'custom',
      sides: 'everyone',
      race: true,
    };
    const raceBoard = {
      ...board,
      id: 'r_race_board',
      dailyDoubleCount: 0,
      categories: board.categories.map((c, ci) => ({
        ...c,
        clues: c.clues.map((cl, ri) => (ci === 0 && ri === 1 ? { ...cl, id: 'c_race', type: 'partner', partner: raceRules } : { ...cl, type: 'standard' })),
      })),
    };
    writeFileSync(raceFile, await packGame({ ...game, id: 'g_layout_race', rounds: [raceBoard] }, {}));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pr = await ctx.newPage();
    pr.on('pageerror', (e) => errors.push(e.message));
    await pr.goto(pathToFileURL(file).href);
    await openGameFile(pr, raceFile);
    await pr.getByText(/^Opened “/).waitFor();
    await pr.getByRole('button', { name: '▶ Play' }).click();
    await pr.getByRole('button', { name: 'Start game ▶' }).click();
    await pr.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(pr)).locator('.tile:not([disabled])').first().waitFor();
    const boxAt = async () => {
      const b = await stageBoxIn(pr).boundingBox();
      return [b.x, b.y, b.width, b.height].map(Math.round).join(',');
    };
    const onBoard = await boxAt();
    await boardIn(stageBoxIn(pr)).locator('.tile[data-clue="c_race"]').click();
    await stageBoxIn(pr).locator('[data-partner-up]').waitFor();
    const partnerBox = hostPanelIn(pr).locator('[data-partner-panel]');
    const annPicked = partnerBox.getByRole('button', { name: 'Ann picked it' });
    if (await annPicked.count()) await annPicked.click();
    await pr.keyboard.press('n');
    const badge = stageBoxIn(pr).locator('[data-partner-badge]');
    await badge.waitFor();
    // (A moment after the question went up: a key right behind it is held back.)
    await pr.waitForTimeout(1100);
    await pr.keyboard.press('2');
    await hostPanelIn(pr).locator('[data-partner-answering]').waitFor();
    const plate = stageBoxIn(pr).locator('.plate', { hasText: 'Bob' });
    await plate.waitFor();
    await pr.waitForTimeout(400);
    const answering = await boxAt();
    const [pb, bb, sb] = [await plate.boundingBox(), await badge.boundingBox(), await stageBoxIn(pr).boundingBox()];
    const inStage = (/** @type {{ x: number; y: number; width: number; height: number } | null} */ r) =>
      !!r && !!sb && r.width > 0 && r.x >= sb.x - 1 && r.y >= sb.y - 1 && r.x + r.width <= sb.x + sb.width + 1 && r.y + r.height <= sb.y + sb.height + 1;
    assert(answering === onBoard, `1280×720, a partner race with Bob answering: the stage keeps its size and place (${onBoard} / ${answering})`);
    assert(
      inStage(pb) && inStage(bb) && (bb.x + bb.width <= pb.x || pb.x + pb.width <= bb.x || bb.y + bb.height <= pb.y || pb.y + pb.height <= bb.y),
      `and the parts badge and Bob's answering plate are both in sight, neither over the other (${JSON.stringify([bb, pb])})`,
    );
    await ctx.close();
  }

  section('RPG and board-game rounds, title card to play');
  {
    const modesFile = resultsPath('hostlayout-modes.json');
    writeFileSync(
      modesFile,
      JSON.stringify({
        ...game,
        id: 'g_layout_modes',
        settings: { ...game.settings, roundIntro: { titleCard: true, tileFill: false, categoryReveal: 'off' } },
        rounds: [game.rounds[1], game.rounds[2]],
      }),
    );
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pm = await ctx.newPage();
    pm.on('pageerror', (e) => errors.push(e.message));
    await pm.goto(pathToFileURL(file).href);
    await openGameFile(pm, modesFile);
    await pm.getByText(/^Opened “/).waitFor();
    await pm.getByRole('button', { name: '▶ Play' }).click();
    await pm.getByRole('button', { name: 'Start game ▶' }).click();
    /** The round's box's edges and the main button's, rounded. */
    const edges = () =>
      pm.evaluate(() => {
        const box = document.querySelector('.panel .act .mode-host').getBoundingClientRect();
        const main = document.querySelector('.panel [data-next]')?.getBoundingClientRect();
        return {
          left: Math.round(box.left),
          right: Math.round(box.right),
          main: main ? Math.round(main.right) : null,
          mainLeft: main ? Math.round(main.left) : null,
        };
      });
    for (const [round, play] of [
      ['Adventure', 'walking'],
      ['Board game', '🎲 Roll ▶'],
    ]) {
      await statusLineIn(pm, { hasText: 'Title card' }).waitFor();
      await pm.waitForTimeout(450);
      const title = await edges();
      await mainButton(pm).click();
      await statusLineIn(pm, { hasText: 'Title card' }).waitFor({ state: 'detached' });
      if (play !== 'walking') await hostPanelIn(pm).locator('[data-next]', { hasText: play }).waitFor();
      await pm.waitForTimeout(450);
      const playing = await edges();
      // (An adventure, walking, has no blue button: its box widens once, to the whole row, when Start the round ▶ goes.)
      if (play === 'walking')
        assert(
          title.left === playing.left && title.right < title.mainLeft && playing.main === null && playing.right > title.mainLeft,
          `1280×720, ${round}: the round's box clear of the main button on its title card, then, walking (no blue button), the whole row (${JSON.stringify({ title, playing })})`,
        );
      else
        assert(
          title.left === playing.left &&
            title.right === playing.right &&
            title.right < title.mainLeft &&
            (playing.mainLeft === null || playing.right < playing.mainLeft) &&
            (playing.main === null || playing.main === title.main),
          `1280×720, ${round}: the round's box keeps one width from its title card to play (${play}), clear of the main button, which keeps its place (${JSON.stringify({ title, playing })})`,
        );
      if (round === 'Adventure') {
        await roundNavIn(pm).locator('button', { hasText: '▶' }).click();
        await confirmStrip(pm).waitFor();
        await pm.waitForTimeout(450);
        await leaveAnswer(pm).click();
      }
    }
    await ctx.close();
  }

  // On a phone, the leave-round question with a long round name: its answers stay inside the window ("Go to <the long
  // name> ▶" cut short, its ▶ kept, named in full and in its tooltip), the page never scrolls sideways, and in one
  // window the stage keeps its size; in one window and with an audience window, at 430, 390, 360 and 320px wide.
  section('The leave-round question on a phone, a long round name');
  const longName = 'The Extraordinarily Long Second Round of Brainrot Trivia';
  const phoneBoard = (id, name) => ({
    id,
    name,
    mode: 'board',
    values: [200, 400],
    dailyDoubleCount: 0,
    categories: ['Memes', 'Rizz'].map((c, ci) => ({ id: `${id}_${ci}`, title: c, clues: [0, 1].map((ri) => clue(`${c} ${ri}`, `Answer ${ri}`)) })),
  });
  const phoneGame = {
    ...game,
    id: 'g_phone_leave',
    settings: { ...game.settings, roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'all' } },
    rounds: [phoneBoard('r_p1', 'Jeopardy!'), phoneBoard('r_p2', longName)],
  };
  const phoneFile = resultsPath('hostlayout-phone.json');
  writeFileSync(phoneFile, JSON.stringify(phoneGame));
  const goLong = `Next: ${longName} ▶`;
  for (const dual of [false, true]) {
    const where = dual ? 'with an audience window' : 'in one window';
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 844 } });
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    await openGameFile(pp, phoneFile);
    await pp.getByText(/^Opened “/).waitFor();
    await pp.getByRole('button', { name: '▶ Play' }).click();
    if (dual) await Promise.all([pp.waitForEvent('popup'), pp.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    await pp.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(pp).waitFor();
    if (await pp.getByRole('button', { name: 'Skip intro' }).count()) await pp.getByRole('button', { name: 'Skip intro' }).click();
    await pp.waitForTimeout(450);
    // (Asked on a wide window, then narrowed: the focus on Keep playing keeps it up.)
    await roundNavIn(pp).locator('button', { hasText: '▶' }).click();
    await confirmStrip(pp).getByRole('button', { name: goLong, exact: true }).waitFor();
    for (const width of [430, 390, 360, 320]) {
      await pp.setViewportSize({ width, height: 844 });
      await pp.waitForTimeout(150);
      const fit = await pp.evaluate(async () => {
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const strip = document.querySelector('[data-confirm-strip]');
        const out = [strip, ...strip.querySelectorAll('*')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.left < -0.5 || r.right > innerWidth + 0.5;
          })
          .map((e) => `${e.tagName.toLowerCase()} “${e.textContent.trim().slice(0, 24)}” to ${Math.round(e.getBoundingClientRect().right)}`);
        const go = [...strip.querySelectorAll('button')].at(-1);
        const words = go.querySelector('.words');
        return {
          out,
          sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
          cut: !!words && words.scrollWidth > words.clientWidth,
          arrow: go.getBoundingClientRect().right - (words?.getBoundingClientRect().right ?? 0) > 8,
          title: go.title,
        };
      });
      assert(
        fit.out.length === 0 && fit.sideways <= 0,
        `${width}px wide ${where}: the leave-round question stays inside the window, nothing scrolls sideways${fit.out.length ? ` (past its edge: ${fit.out.join(', ')})` : ''}${fit.sideways > 0 ? ` (the page scrolls ${fit.sideways}px sideways)` : ''}`,
      );
      assert(
        fit.cut && fit.arrow && fit.title === goLong && (await confirmStrip(pp).getByRole('button', { name: goLong, exact: true }).count()) === 1,
        `${width}px wide ${where}: “${goLong}” is cut short, its ▶ kept, named in full and in its tooltip (${JSON.stringify({ cut: fit.cut, arrow: fit.arrow, title: fit.title })})`,
      );
    }
    // Asked at 390px wide too (not only narrowed into): it stays inside the window, and in one window the strip lies
    // over the tools row, so the stage keeps its size.
    await confirmStrip(pp).getByRole('button', { name: 'Keep playing', exact: true }).click();
    await confirmStrip(pp).waitFor({ state: 'detached' });
    await pp.setViewportSize({ width: 390, height: 844 });
    await pp.waitForTimeout(450);
    const stageAt = async () => JSON.stringify(await pp.locator('.stage-area').boundingBox());
    const before = await stageAt();
    await roundNavIn(pp).locator('button', { hasText: '▶' }).click();
    await confirmStrip(pp).getByRole('button', { name: goLong, exact: true }).waitFor();
    await pp.waitForTimeout(300);
    const asked = await pp.evaluate(() => {
      const strip = document.querySelector('[data-confirm-strip]');
      return {
        out: [strip, ...strip.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).length,
        sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
      };
    });
    assert(asked.out === 0 && asked.sideways <= 0, `asked at 390px wide ${where}: the leave-round question stays inside the window (${JSON.stringify(asked)})`);
    if (!dual) {
      const asking = await stageAt();
      assert(before === asking, `390px wide in one window: the stage keeps its size while the question is up (${before} → ${asking})`);
    }
    await ctx.close();
  }
  // The 🏦 chip lists every game token, plated or not: on the board at 1280×720 in one window, with a plated Pot and a
  // Boss's HP, it's on the tools row beside the tools, the row stays inside the panel, and the stage is the size it is
  // without them.
  section('The 🏦 chip on the board, a plated Pot');
  const potSettings = { ...game.settings, roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'all' } };
  const potGame = {
    ...game,
    id: 'g_layout_pot',
    settings: potSettings,
    statFields: [
      { id: 'f_pot', name: 'Pot', type: 'number', start: 500, symbol: '🏦', audience: 'sheet', display: 'counter', owner: 'game', onPlates: true },
      {
        id: 'f_boss',
        name: 'HP',
        type: 'number',
        start: 20,
        min: 0,
        audience: 'sheet',
        display: 'counter',
        owner: 'opponent',
        opponent: 'Boss',
        onPlates: true,
      },
    ],
  };
  const stageWith = {};
  const toolsH = {};
  for (const [label, g] of [
    ['without', { ...game, id: 'g_layout_nopot', settings: potSettings }],
    ['with', potGame],
  ]) {
    const potFile = resultsPath(`hostlayout-pot-${label}.json`);
    writeFileSync(potFile, JSON.stringify(g));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    await openGameFile(pp, potFile);
    await pp.getByText(/^Opened “/).waitFor();
    await pp.getByRole('button', { name: '▶ Play' }).click();
    await pp.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(pp).waitFor();
    if (await pp.getByRole('button', { name: 'Skip intro' }).count()) await pp.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(pp)).waitFor();
    await pp.waitForTimeout(450);
    stageWith[label] = JSON.stringify(await stageBoxIn(pp).boundingBox());
    toolsH[label] = Math.round((await toolsRowIn(pp).boundingBox()).height);
    if (label === 'with') {
      const chip = toolsRowIn(pp).locator('[data-counter-chip]');
      await chip.waitFor();
      const fit = await toolsRowIn(pp).evaluate((row) => {
        const r = row.getBoundingClientRect();
        return {
          out: [...row.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > r.right + 0.5).length,
          sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
        };
      });
      assert(
        (await chip.isVisible()) && (await stageBoxIn(pp).locator('[data-counter-plate]').count()) === 2 && fit.out === 0 && fit.sideways <= 0,
        `1280×720, one window: Pot and Boss have plates and the 🏦 chip too, on a tools row that stays inside the panel (${JSON.stringify(fit)})`,
      );
    }
    await ctx.close();
  }
  assert(
    stageWith.with === stageWith.without && toolsH.with === toolsH.without,
    `1280×720: the 🏦 chip leaves the stage its size and the tools row its height (${stageWith.without} → ${stageWith.with}; ${toolsH.without} → ${toolsH.with}px)`,
  );
  // 👥 Players with the room up, mid-game in one window at 1280×720: under each row its score chip, and on it the phone
  // group (📱 in or 📵 lost, 📱 Free seat, ⛔ Kick) on one line; the window in the panel's band under the stage, nothing
  // in it sideways, the stage its size.
  section('👥 Players with phones, one window');
  {
    const phonesGame = { ...game, id: 'g_layout_phones', settings: potSettings };
    const phonesFile = resultsPath('hostlayout-phones.json');
    writeFileSync(phonesFile, JSON.stringify(phonesGame));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(fakeRoom);
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    await openGameFile(pp, phonesFile);
    await pp.getByText(/^Opened “/).waitFor();
    await pp.getByRole('button', { name: '▶ Play' }).click();
    const card = pp.getByRole('region', { name: 'Phone buzzers' });
    await card.waitFor();
    if (!(await card.getByLabel(/Buzzer mode/).isChecked())) await card.getByLabel(/Buzzer mode/).check();
    await card.getByRole('button', { name: '▶ Start the room' }).click();
    await card.getByLabel('Room code BCDF').waitFor();
    // (Ann's phone in, Bob's lost, Cy with none yet.)
    await pp.evaluate(() =>
      /** @type {any} */ (window).__say({
        t: 'phones',
        phones: [
          { conn: 'c1', seatId: 'p1', connected: true },
          { conn: 'c2', seatId: 'p2', connected: false },
        ],
      }),
    );
    await startNewGame(pp);
    await hostPanelIn(pp).waitFor();
    if (await pp.getByRole('button', { name: 'Skip intro' }).count()) await pp.getByRole('button', { name: 'Skip intro' }).click();
    await boardIn(stageBoxIn(pp)).waitFor();
    await pp.waitForTimeout(450);
    const stageWas = JSON.stringify(await stageBoxIn(pp).boundingBox());
    await hostPanelIn(pp).getByRole('button', { name: '👥 Players' }).click();
    const roster = pp.getByRole('dialog', { name: 'Players' });
    await roster.waitFor();
    await pp.locator('.in-panel [aria-modal="true"]').first().waitFor();
    await roster.locator('[data-phone-group="p2"]').waitFor();
    await pp.waitForTimeout(300);
    const rows = await roster.evaluate((d) => {
      const seen = (e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const oneLine = (g) => {
        const mids = [...g.children].filter(seen).flatMap((c) =>
          (c.matches('.acts') ? [...c.children] : [c]).filter(seen).map((k) => {
            const r = k.getBoundingClientRect();
            return r.top + r.height / 2;
          }),
        );
        return mids.length > 0 && Math.max(...mids) - Math.min(...mids) < 6;
      };
      const groups = [...d.querySelectorAll('[data-phone-group]')];
      const chips = [...d.querySelectorAll('.score-chip')];
      return {
        groups: groups.length,
        groupsSeen: groups.filter(seen).length,
        oneLine: groups.filter(oneLine).length,
        chips: chips.length,
        chipsSeen: chips.filter(seen).length,
        sideways: d.scrollWidth - d.clientWidth,
        top: Math.round(d.getBoundingClientRect().top),
      };
    });
    const stageNow = await stageBoxIn(pp).boundingBox();
    assert(
      rows.groups === 3 && rows.groupsSeen === 3 && rows.oneLine === 3 && rows.chips === 3 && rows.chipsSeen === 3 && rows.sideways <= 1,
      `1280×720, one window: 👥 Players mid-game with the room up shows each row's phone group, each on one line, and its score chip, nothing sideways (${JSON.stringify(rows)})`,
    );
    assert(
      JSON.stringify(stageNow) === stageWas && rows.top >= stageNow.y + stageNow.height - 1,
      `and the window stays in the panel's band under the stage, which keeps its size (it starts at ${rows.top}, the stage ends at ${Math.round(stageNow.y + stageNow.height)})`,
    );
    await roster.getByRole('button', { name: 'Close', exact: true }).click();
    await roster.waitFor({ state: 'detached' });
    await ctx.close();
  }
  // The players' chips in a board game and an adventure (HOST-UX-SPEC 4.2, 4.8), four players: at 1280×800 and 1920×1080,
  // one window and with the audience window, the stage's box is the Jeopardy board's, every chip whole and in sight, the
  // adventure's pad whole; a player's number pressed (the Amount row opens) moves neither the chips, the turn box (or the
  // pad) nor the blue button, and covers none of them. At 1280×720 in one window the chips, the pad and the blue button
  // are whole.
  section('The players’ chips in a board game and an adventure, four players');
  {
    const four = JSON.parse(JSON.stringify(game));
    four.players = ['Ann', 'Bob', 'Cy', 'Dee'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] }));
    // (A Chest on the adventure's first screen, for its card.)
    four.worlds[0].maps[0].screens[0].slide.elements.push({
      id: 'o_chest',
      name: 'Chest',
      kind: 'shape',
      shape: 'rect',
      x: 100,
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
      role: { class: 'interactable', actions: [{ id: 'a_c', do: 'score', amount: 50, who: 'all' }] },
    });
    const fourFile = resultsPath('hostlayout-four.json');
    writeFileSync(fourFile, JSON.stringify(four));
    /** Where a part is, and whether a click at its middle reaches it (nothing over it). @param {import('playwright-core').Page} pg @param {string} sel */
    const spot = (pg, sel) =>
      pg.evaluate((sel) => {
        const e = document.querySelector(sel);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(r.height / 2, 12));
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          w: Math.round(r.width),
          h: Math.round(r.height),
          whole: r.top >= 0 && r.bottom <= innerHeight + 0.5,
          free: !!hit && e.contains(hit),
          // (What covers it, when something does.)
          ...(hit && !e.contains(hit) ? { by: `${hit.tagName} ${hit.className}`.trim() } : {}),
        };
      }, sel);
    /**
     * Every chip whole, inside its box and the window, or (an adventure's box fits its height) folded behind its
     * "＋N more ▾", which is then whole there too and counts the folded ones: how many fold goes by the fonts' widths.
     * @param {import('playwright-core').Page} pg
     */
    const chipsCut = (pg) =>
      pg.evaluate(() => {
        const box = document.querySelector('[data-host-panel] [data-host-players]');
        const b = box?.getBoundingClientRect();
        if (!box || !b) return 'no chips';
        const out = (/** @type {Element} */ c) => {
          const r = c.getBoundingClientRect();
          return r.top < b.top - 3 || r.bottom > b.bottom + 3 || r.bottom > innerHeight;
        };
        const rows = [...box.querySelectorAll('[data-player-row]')];
        const folded = rows.filter((c) => c.hasAttribute('data-folded'));
        const bad = rows.filter((c) => !c.hasAttribute('data-folded') && out(c)).map((c) => c.getAttribute('aria-label') ?? '?');
        if (folded.length) {
          const more = box.querySelector('[data-chips-more]');
          const said = more?.textContent?.match(/\d+/)?.[0];
          if (!more || /** @type {HTMLElement} */ (more).hidden || out(more) || Number(said) !== folded.length)
            bad.push(`＋N more ▾ for ${folded.map((c) => c.getAttribute('aria-label')).join(' & ')}: ${more ? `“${more.textContent}”` : 'none'}`);
        }
        return bad.join(', ');
      });
    for (const [w, h, dual] of /** @type {[number, number, boolean][]} */ ([
      [1280, 800, false],
      [1280, 800, true],
      [1920, 1080, false],
      [1920, 1080, true],
      [1280, 720, false],
    ])) {
      const at = `${w}×${h}${dual ? ', audience window' : ', one window'}`;
      const c4 = await browser.newContext({ viewport: { width: w, height: h } });
      const pg = await c4.newPage();
      pg.on('pageerror', (e) => errors.push(e.message));
      await pg.goto(pathToFileURL(file).href);
      await openGameFile(pg, fourFile);
      await pg.getByText(/^Opened “/).waitFor();
      await pg.getByRole('button', { name: '▶ Play' }).click();
      if (dual) await Promise.all([pg.waitForEvent('popup'), pg.locator('.mode', { hasText: 'Separate audience window' }).click()]);
      else await pg.locator('.mode', { hasText: 'Single window' }).click();
      await pg.getByRole('button', { name: 'Start game ▶' }).click();
      await hostPanelIn(pg).waitFor();
      await pg.waitForTimeout(500);
      const stageOnBoard = JSON.stringify(await stageBoxIn(pg).boundingBox());
      let stageRef = '';
      for (const name of ['Adventure', 'Board game']) {
        await pg.waitForTimeout(450);
        await roundNavIn(pg).locator('button', { hasText: '▶' }).click();
        await pg.waitForTimeout(450);
        await leaveAnswer(pg).click();
        await statusLineIn(pg, { hasText: name }).waitFor();
        await pg.waitForTimeout(500);
        const rpg = name === 'Adventure';
        const chips = await spot(pg, '[data-host-panel] [data-host-players]');
        const part = await spot(pg, rpg ? '.rh .pad' : '.bh [data-turn-part]');
        const main = rpg ? null : await spot(pg, '[data-host-panel] [data-next]');
        if (w === 1280 && h === 720) {
          assert(
            (await chipsCut(pg)) === '' && !!part?.whole && (rpg || !!main?.whole),
            `${at}, ${name}: the chips, ${rpg ? 'the pad' : 'the turn box and the blue button'} whole (${JSON.stringify({ chips: await chipsCut(pg), part, main })})`,
          );
          continue;
        }
        // (With the audience window the stage's preview is beside the panel in both rounds: one size in both.)
        if (dual && !stageRef) stageRef = JSON.stringify(await stageBoxIn(pg).boundingBox());
        assert(
          JSON.stringify(await stageBoxIn(pg).boundingBox()) === (dual ? stageRef : stageOnBoard),
          `${at}, ${name}: the stage's box is ${dual ? 'one size in both rounds' : 'the board’s'}`,
        );
        assert((await chipsCut(pg)) === '', `${at}, ${name}: every chip whole and in sight, or folded behind a whole ＋N more ▾ (${await chipsCut(pg)})`);
        if (rpg) assert(!!part?.whole && part.h >= 110, `${at}, ${name}: the pad whole (${JSON.stringify(part)})`);
        await pg.locator('body').press('2');
        await pg.waitForTimeout(400);
        const chips2 = await spot(pg, '[data-host-panel] [data-host-players]');
        const part2 = await spot(pg, rpg ? '.rh .pad' : '.bh [data-turn-part]');
        const main2 = rpg ? null : await spot(pg, '[data-host-panel] [data-next]');
        const same = (/** @type {any} */ a, /** @type {any} */ b) => !!a && !!b && a.x === b.x && a.y === b.y && a.h === b.h && b.free;
        assert(
          (await awardRowIn(pg).count()) === 1 &&
            JSON.stringify(await stageBoxIn(pg).boundingBox()) === (dual ? stageRef : stageOnBoard) &&
            same(chips, chips2) &&
            same(part, part2) &&
            (rpg || same(main, main2)),
          `${at}, ${name}: 2 pressed (the Amount row open), the chips, ${rpg ? 'the pad' : 'the turn box and the blue button'} haven't moved and nothing covers them (${JSON.stringify({ chips, chips2, part, part2, main, main2 })})`,
        );
        await pg.keyboard.press('Escape');
        await pg.keyboard.press('Escape');
        // One window at 1280×800: an object's card covers the round's box and the tools row (from the top of the round's
        // part, as wide as it, no lower than the tools row's foot: as tall as it needs), the pad under it, back where it
        // was once the card closes; a zone's card above the blue button (in its column), under the chips. Neither moves
        // the box's parts, nor goes over the stage, nor past the window's foot.
        if (w === 1280 && h === 800 && !dual && rpg) {
          await pg.waitForTimeout(300);
          await hostPanelIn(pg).locator('[data-objects-line] button', { hasText: 'Chest' }).click();
          await pg.waitForTimeout(400);
          const card = await spot(pg, '[data-over-tools]');
          const act = await spot(pg, '.act:has([data-rpg-box])');
          const tools3 = await spot(pg, '[data-tools-row]');
          // (Down to the Amount row's top while it's open: points can still be given.)
          const award = await spot(pg, '[data-award-row]');
          const foot = award ? award.y : tools3 ? tools3.y + tools3.h : 0;
          const stageAt = await stageBoxIn(pg).boundingBox();
          assert(
            !!card &&
              !!act &&
              !!stageAt &&
              card.whole &&
              card.y >= stageAt.y + stageAt.height - 0.5 &&
              Math.abs(card.y - act.y) <= 8 &&
              card.y + card.h <= foot + 1 &&
              Math.abs(card.w - act.w) <= 8,
            `${at}, ${name}: an object’s card covers the round's box and the tools row${award ? ' down to the Amount row' : ''} (${JSON.stringify({ card, act, tools3, award })})`,
          );
          await pg.keyboard.press('Escape');
          await pg.locator('[data-over-tools]').waitFor({ state: 'detached' });
          const part3 = await spot(pg, '.rh .pad');
          assert(
            !!part3 && part3.y === part?.y && part3.free,
            `${at}, ${name}: the pad back where it was once the card closes (${JSON.stringify({ part, part3 })})`,
          );
        } else if (w === 1280 && h === 800 && !dual) {
          await pg.waitForTimeout(300);
          if (rpg) await hostPanelIn(pg).locator('[data-objects-line] button', { hasText: 'Chest' }).click();
          else await hostPanelIn(pg).getByRole('combobox', { name: "Open a space's card" }).selectOption({ label: '🌀 Shadow Realm' });
          await pg.waitForTimeout(400);
          const card = await spot(pg, rpg ? '[data-over-tools]' : '[data-over-cell]');
          const main3 = await spot(pg, '[data-host-panel] [data-next]');
          const tools3 = await spot(pg, '[data-tools-row]');
          const stageAt = await stageBoxIn(pg).boundingBox();
          const chips3 = await spot(pg, '[data-host-panel] [data-host-players]');
          const part3 = await spot(pg, rpg ? '.rh .pad' : '.bh [data-turn-part]');
          assert(
            !!card &&
              !!stageAt &&
              !!chips3 &&
              !!part3 &&
              card.whole &&
              card.y >= stageAt.y + stageAt.height - 0.5 &&
              card.y >= chips3.y + chips3.h - 0.5 &&
              (rpg ? !!tools3 && card.y < tools3.y && card.y + card.h > tools3.y : !!main3 && card.y + card.h <= main3.y + 0.5) &&
              chips3.y === chips?.y &&
              chips3.free &&
              part3.y === part?.y &&
              part3.free,
            `${at}, ${name}: ${rpg ? 'an object’s card opens under the chips, over the tools row' : 'a zone’s card opens above the blue button, under the chips'}, the chips and ${rpg ? 'the pad' : 'the turn box'} where they were and in reach (${JSON.stringify({ card, tools3, main3, chips3, part3 })})`,
          );
          await pg.keyboard.press('Escape');
        }
      }
      await c4.close();
    }
  }
  assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Host layout e2e passed');
} catch (e) {
  await failureShots('hostlayout', browser);
  throw e;
} finally {
  await browser.close();
}
