// Phone buzzers, the host's side, against a fake buzzer room (a WebSocket and fetch put in the page before it loads):
// Buzzer mode and its options on the pre-game card, starting the room (a refusal in the server's words, then the code,
// link, QR), the room’s needs-attention line and the 👥 rows’ phones, a new player joining from their phone, opening the buzzers with U, a phone's buzz picking
// the player (and the audience plate), the queue of buzzes, a wrong answer locking them out, → Next in line, ↺ Reset
// buzzers, a tie and 🏁 Roll-off: who answers, a kick, a reconnect, the room ending mid-game (the panel says so, Start a new
// room), the audience window closed by accident (the host is told), Exit › Keep & leave keeping the room for Resume,
// another game keeping the room and its players, its Final with a room too old for answers (then back with them after
// the question: no answers block), and ⏹ Close the room….
import { mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  addPlayers,
  answerReplace,
  appFile,
  assert,
  assertEq,
  awardRowIn,
  boardIn,
  boardTilesIn,
  checkItem,
  exportHtml,
  failureShots,
  finalControlsIn,
  flowIs,
  goOnCheck,
  hostPanelIn,
  keepAndLeave,
  launchChromium,
  leaveAnswer,
  mainButton,
  openBuzzerOptions,
  openOnStream,
  openRules,
  playerRowsIn,
  playWithPlayers,
  quick,
  resultsPath,
  revealAnyway,
  stageBoxIn,
  startNewGame,
  statusBarIn,
  statusLineIn,
  stored,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });

// The fake buzzer room: POST /api/rooms makes room BCDF; a socket says welcome; everything the host sends is kept.
// `offline`: new sockets drop at once (the network is down); `gone`: they're turned away with that code (4004: it ended).
// `ended`: rooms GET /api/rooms/:code says aren't there (404).
await context.addInitScript(() => {
  try {
    const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
    if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: 'https://buzz.test' }));
  } catch {}
  const room = (window.__room = { sockets: [], sent: [], posts: 0, health: 0, refuse: '', offline: false, gone: 0, code: 'BCDF', ended: [], lookups: 0 });
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, init) => {
    const u = String(url);
    // (An address where nothing answers: Settings' Test fails.)
    if (u.startsWith('https://nowhere.invalid/')) throw new TypeError('Failed to fetch');
    if (u === 'https://buzz.test/api/rooms' && init?.method === 'POST') {
      room.posts++;
      if (room.refuse) return new Response(JSON.stringify({ error: room.refuse }), { status: 429, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify({ code: room.code, hostToken: 'secret-token' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const look = u.match(/^https:\/\/buzz\.test\/api\/rooms\/(\w+)$/);
    if (look && !init?.method) {
      room.lookups++;
      const open = !room.ended.includes(look[1]);
      return new Response(JSON.stringify({ code: look[1], open }), { status: open ? 200 : 404, headers: { 'content-type': 'application/json' } });
    }
    if (u === 'https://buzz.test/api/health') {
      room.health++;
      return new Response('{"ok":true}', { status: 200 });
    }
    return realFetch(url, init);
  };
  class FakeSocket {
    static OPEN = 1;
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      this.onopen = this.onmessage = this.onclose = this.onerror = null;
      room.sockets.push(this);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        if (room.offline || room.gone) {
          this.readyState = 3;
          return this.onclose?.(room.gone ? { code: room.gone, reason: 'no such room' } : { code: 1006 });
        }
        this.readyState = 1;
        this.onopen?.({});
        this.onmessage?.({
          data: JSON.stringify({
            t: 'welcome',
            code: url.match(/\/ws\/(\w+)/)?.[1] ?? 'BCDF',
            protocol: 1,
            serverNow: Date.now(),
            ...(room.features ? { features: room.features } : {}),
          }),
        });
      }, 20);
    }
    send(d) {
      room.sent.push(JSON.parse(d));
      this.sent.push(JSON.parse(d));
    }
    close() {
      this.readyState = 3;
    }
  }
  window.WebSocket = FakeSocket;
  window.__say = (m) => room.sockets.at(-1).onmessage?.({ data: JSON.stringify(m) });
  window.__drop = () => {
    const ws = room.sockets.at(-1);
    ws.readyState = 3;
    ws.onclose?.({ code: 1006 });
  };
  window.__state = () => [...room.sent].reverse().find((m) => m.t === 'state')?.state;
});

const page = await context.newPage();
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
watch(page, 'host');
const shot = async (name, p = page) => shots && (await p.screenshot({ path: `${shots}/${name}.png` }));
const state = () => page.evaluate(() => window.__state());
const sent = () => page.evaluate(() => window.__room.sent);
const say = (m) => page.evaluate((m) => window.__say(m), m);
/** Wait until the last state sent to the room matches. */
const stateIs = (fn, arg) =>
  page.waitForFunction(([src, arg]) => new Function('s', 'arg', `return (${src})(s, arg)`)(window.__state(), arg), [fn.toString(), arg]);
const pressed = () => playerRowsIn(page).locator('.sel[aria-pressed="true"]').allInnerTexts();

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // ---------- Settings: the buzzer server and its Test ----------
  await page.getByRole('button', { name: /^More:/ }).click();
  await page.getByRole('menuitem', { name: '⚙ Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.waitFor();
  assert((await settings.getByLabel('Buzzer server').inputValue()) === 'https://buzz.test', 'Settings shows the buzzer server');
  // An address typed without its https:// (as Cloudflare's dashboard shows it) is kept with it.
  await settings.getByLabel('Buzzer server').fill('buzz.test');
  await settings.getByLabel('Buzzer server').press('Tab');
  await page.waitForFunction(() => document.querySelector('input[aria-label="Buzzer server"]').value === 'https://buzz.test');
  assert(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('jb.prefs')).buzzerServer)) === 'https://buzz.test',
    'an address typed without https:// is saved with it, and the box shows it',
  );
  await settings.getByRole('button', { name: 'Test' }).click();
  await settings.getByText('✔ The buzzer server is answering').waitFor();
  assert((await page.evaluate(() => window.__room.health)) === 1, 'Test asks the server’s /api/health');
  // With an address typed, the hint no longer says this copy has none.
  assert(!(await settings.innerText()).includes('no buzzer server set'), 'with an address, the hint doesn’t say there is none');
  // On a 1280×720 laptop the window is taller than the screen: its foot stays in sight, whole, after a failed Test.
  await page.setViewportSize({ width: 1280, height: 720 });
  await settings.getByLabel('Buzzer server').fill('https://nowhere.invalid');
  await settings.getByLabel('Buzzer server').press('Tab');
  await settings.getByRole('button', { name: 'Test' }).click();
  const failed = settings.getByText(/^✘ Nothing answered at/);
  await failed.waitFor();
  assert(
    (await failed.innerText()) ===
      '✘ Nothing answered at https://nowhere.invalid. Check the address (the one Cloudflare shows for your buzzer server) and that you’re online.',
    `a failed Test says where it asked and what to check (${await failed.innerText()})`,
  );
  for (const at of ['top', 'end']) {
    await settings.evaluate((d, at) => (d.scrollTop = at === 'top' ? 0 : d.scrollHeight), at);
    const fits = await settings.evaluate((d) => {
      const box = d.getBoundingClientRect();
      return [...d.querySelectorAll(':scope > .modal-foot button')].every((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.height > 0 &&
          r.top >= box.top &&
          r.bottom <= box.bottom &&
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') === b
        );
      });
    });
    const scrolls = await settings.evaluate((d) => d.scrollHeight > d.clientHeight);
    assert(fits && scrolls, `1280×720, scrolled to the ${at}: Settings scrolls under its foot, and Done and Back to the defaults… show whole`);
  }
  // Back to the defaults… asks first, in words for this copy: this build has no buzzer server of its own to go back
  // to, so the address is cleared. The question has the foot's room up to Done.
  {
    await settings.getByRole('button', { name: 'Back to the defaults…' }).click();
    const q = settings.locator('.reset-ask');
    const text = await q.innerText();
    const [qw, fw] = await settings.evaluate((d) => [
      d.querySelector('.reset-ask').getBoundingClientRect().width,
      d.querySelector('.modal-foot').getBoundingClientRect().width,
    ]);
    assert(
      text.includes('Put every setting here back? The buzzer server address is cleared.') && !text.includes('built-in') && qw > fw * 0.6,
      `Back to the defaults… says the buzzer server address is cleared (no built-in one here), across the foot (${Math.round(qw)} of ${Math.round(fw)}px)`,
    );
    await q.getByRole('button', { name: 'Cancel' }).click();
    await settings.getByRole('button', { name: 'Back to the defaults…' }).waitFor();
  }
  await settings.getByLabel('Buzzer server').fill('https://buzz.test');
  await settings.getByLabel('Buzzer server').press('Tab');
  await page.setViewportSize({ width: 1400, height: 900 });
  await settings.getByRole('button', { name: 'Done' }).click();

  // ---------- Export HTML takes the buzzer server along (another computer has no Settings for it) ----------
  {
    const download = await exportHtml(page, 'Buzz Night');
    const saved = resultsPath('buzz-export.html');
    await download.saveAs(saved);
    const html = readFileSync(saved, 'utf8');
    assert(/id="jb-pack"[^>]*data-buzzer="https:\/\/buzz\.test"/.test(html), 'the exported file carries the buzzer server');
    const other = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const p2 = watch(await other.newPage(), 'export');
    await p2.goto(pathToFileURL(saved).href);
    await p2.getByRole('button', { name: '▶ Play' }).click();
    const card2 = p2.getByRole('region', { name: 'Phone buzzers' });
    await card2.getByLabel(/Buzzer mode/).waitFor();
    assert((await card2.getByText(/aren't set up/).count()) === 0, 'and phone buzzers work in it on a browser without that setting');
    await other.close();
  }

  // ---------- Pre-game: players; ⚖ Rules has no buzzer options (they're on the 📱 Phone buzzers card), and with phone
  // buzzers off not when they open either ----------
  await playWithPlayers(page, 3);
  const rules = await openRules(page);
  assert(
    (await rules.getByLabel(/Buzzer mode/).count()) === 0 && (await rules.getByLabel('Open the buzzers').count()) === 0,
    '⚖ Rules has no buzzer options, and with phone buzzers off no “Open the buzzers”',
  );

  // ---------- Pre-game: Buzzer mode, its options, start the room ----------
  const card = page.getByRole('region', { name: 'Phone buzzers' });
  await card.waitFor();
  assert(
    (await card.getByLabel('Open the buzzers').count()) === 0 && (await card.getByRole('button', { name: '▶ Start the room' }).count()) === 0,
    'with Buzzer mode off the card only offers to turn it on',
  );
  await card.getByLabel(/Buzzer mode/).check();
  // In the order it's used: the tick box, ▶ Start the room right under it, then the options folded, what's set on its line.
  const optionsFold = card.locator('[data-buzzer-options]');
  await optionsFold.waitFor();
  assert(
    (await optionsFold.evaluate((d) => !d.open)) &&
      (await optionsFold.locator('summary').innerText()).includes('· new players can ask: no · colors on phones · 1 s early wait') &&
      !(await optionsFold.locator('summary').innerText()).includes('Buzzers open') &&
      (await card.getByRole('button', { name: '▶ Start the room' }).boundingBox()).y < (await optionsFold.boundingBox()).y,
    'the 📱 card in the order it’s used: ▶ Start the room under the tick box, then ▸ Buzzer options folded, each option as set on its line (not when the buzzers open: ⚖ Rules has it)',
  );
  await openBuzzerOptions(card);
  assert(
    (await card.getByLabel('Open the buzzers').count()) === 0 &&
      (await optionsFold.locator('[data-buzz-arm-where]').innerText()) === 'When the buzzers open: ⚖ Rules › Countdown',
    'the options say where when the buzzers open is set: “When the buzzers open: ⚖ Rules › Countdown”',
  );
  // With phone buzzers on, ⚖ Rules › Countdown has it, after the auto-start tick; its gist says "Buzzers open on U".
  const arm = rules.getByLabel('Open the buzzers');
  await arm.waitFor();
  assert(
    (await arm.inputValue()) === 'open' &&
      (await arm.evaluate((e) => /** @type {HTMLElement} */ (e.closest('label')).title)) === 'From the next clue: a clue already open keeps how it opened',
    'with phone buzzers on, ⚖ Rules › Countdown has “Open the buzzers” (When the clue opens), its tooltip saying it counts from the next clue',
  );
  await arm.selectOption('host');
  await card.getByLabel(/New players can ask to join/).check();
  await optionsFold.locator('summary', { hasText: 'new players can ask: yes' }).waitFor();
  await rules.locator('summary', { hasText: 'Buzzers open on U' }).waitFor();
  assert(true, 'the fold’s line follows what’s set, and ⚖ Rules’ line says “Buzzers open on U”');
  await shot('rb-0-setup');
  // A laptop's window: what the room shows once it's started must be in sight, not under the Start bar.
  await page.setViewportSize({ width: 1280, height: 720 });
  // Start game with Buzzer mode on and no room asks first; 📱 Start the room starts it (the server turns the
  // first room down: its words show).
  await page.evaluate(() => (window.__room.refuse = 'Too many new rooms — wait a minute'));
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.waitForTimeout(450);
  await page.locator('.actions .ia').getByRole('button', { name: '📱 Start the room' }).click();
  await card.getByRole('alert').getByText('Too many new rooms — wait a minute').waitFor();
  assert(true, '📱 Start the room (from Start game) starts it; a refused room shows the server’s reason (Too many new rooms — wait a minute)');
  await page.evaluate(() => (window.__room.refuse = ''));
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code BCDF').waitFor();
  await page.waitForTimeout(600);
  {
    const code = await card.getByLabel('Room code BCDF').boundingBox();
    const bar = await page.locator('.pregame .actions').boundingBox();
    assert(
      code.y >= 0 && code.y + code.height <= bar.y,
      `at 1280×720 the room code scrolls into sight above the Start bar (${Math.round(code.y)}–${Math.round(code.y + code.height)}, the bar at ${Math.round(bar.y)})`,
    );
    assert(
      (await page.locator('.actions .room-note').innerText()).includes('Room BCDF · 0 of 3 joined'),
      'and the Start bar shows the code and who has joined',
    );
    // Each 👥 row says how its phone is, in its name chip's place: the row keeps its one line at 1280.
    const words = await page.locator('.pregame [data-phone-word]').allInnerTexts();
    const nameBox = await page.getByLabel('Player 1 name').boundingBox();
    const del = await page.getByRole('button', { name: 'Delete Player 1' }).boundingBox();
    assert(
      words.join('|') === '📱 waiting|📱 waiting|📱 waiting' && del.y < nameBox.y + nameBox.height,
      `with the room up each 👥 row says how its phone is (${words.join(', ')}), on its one line at 1280`,
    );
  }
  await page.setViewportSize({ width: 1400, height: 900 });
  assert((await page.evaluate(() => window.__room.posts)) === 2, 'Start the room asks the server for a room');
  assert((await page.evaluate(() => window.__room.sockets[0].url)) === 'wss://buzz.test/ws/BCDF?host=secret-token', 'and connects to it as the host');
  assert((await card.getByRole('link').innerText()) === 'https://buzz.test/BCDF', 'the card shows the join link');
  assert((await card.getByRole('img', { name: /QR code/ }).count()) === 1, 'and a QR code for it');
  assert(await card.getByRole('button', { name: '📋 Copy link' }).isVisible(), 'with a Copy link button for the Discord chat');
  await stateIs((s) => s?.seats.length === 3 && s.phase === 'lobby' && s.allowNew === true);
  const seats = (await state()).seats;
  assert(seats.map((s) => s.name).join() === 'Player 1,Player 2,Player 3', 'the room is told the players');

  // Phones: Player 1 joins, someone new asks to.
  await say({
    t: 'phones',
    phones: [
      { conn: 'c1', seatId: seats[0].id, connected: true },
      { conn: 'c9', seatId: null, pendingName: 'Zed', connected: true },
    ],
  });
  await card.getByText('1 of 3 players joined').waitFor();
  // The Start bar says it too, with the card's ✔ Add and ✕ No (the lookups below keep to the card: there are two now).
  const barLine = page.locator('.actions [data-room-line]');
  await barLine.getByText('Zed wants to join').waitFor();
  assert(
    (await barLine.getByRole('button', { name: '✔ Add', exact: true }).count()) === 1 &&
      (await barLine.getByRole('button', { name: 'Turn Zed away' }).innerText()) === '✕ No',
    'the Start bar says “📱 Zed wants to join [✔ Add] [✕ No]”',
  );
  assert(
    (await card.getByRole('button', { name: '✔ Add as a new player', exact: true }).count()) === 1 && (await card.locator('[data-give-seat]').count()) === 0,
    'the 📱 card’s ask says ✔ Add as a new player (a room that can’t free a seat offers no “Give them …”)',
  );
  // Two asking: the bar says how many, and Show ↓ takes the keys to the card's list of them.
  const c1 = { conn: 'c1', seatId: seats[0].id, connected: true };
  const zedAsks = { conn: 'c9', seatId: null, pendingName: 'Zed', connected: true };
  await say({ t: 'phones', phones: [c1, zedAsks, { conn: 'c8', seatId: null, pendingName: 'Yan', connected: true }] });
  await barLine.getByText('2 want to join').waitFor();
  await barLine.getByRole('button', { name: 'Show ↓' }).click();
  await page.waitForFunction(() => document.activeElement?.matches('[data-join-asks]'));
  assert(true, 'two asking: the bar says “📱 2 want to join [Show ↓]”, and Show ↓ takes the keys to the card’s list');
  await say({ t: 'phones', phones: [c1, zedAsks] });
  await barLine.getByText('Zed wants to join').waitFor();
  assert(
    (await page.locator('.live-check li.done', { hasText: 'Room BCDF open: 1 of 3 joined' }).count()) === 1,
    '✅ Before you start ticks the room off once a phone has joined',
  );
  assert((await page.locator('.pregame [data-phone-word]').allInnerTexts()).join('|') === '📱 in|📱 waiting|📱 waiting', 'a joined player’s 👥 row says 📱 in');
  // The 📱 card lists no players: a line of who needs you, in the rows' words.
  const attention = card.locator('[data-room-attention]');
  assert(
    (await card.locator('[data-phone-word]').count()) === 0 && (await attention.innerText()).replace(/\s+/g, ' ').trim() === '📱 waiting: Player 2, Player 3',
    `the 📱 card lists no players, only who it’s waiting for (${(await attention.innerText()).replace(/\s+/g, ' ')})`,
  );
  // The 👥 row has the phone's buttons too, right after its word: ⛔ Kick where a phone holds the seat.
  const rowsPlace = page.locator('[data-place="play:players"]');
  assert(
    (await rowsPlace.getByRole('button', { name: 'Kick Player 1: take their seat back from their phone' }).count()) === 1 &&
      (await rowsPlace.getByRole('button', { name: /^Kick Player 2/ }).count()) === 0,
    'Player 1’s 👥 row has ⛔ Kick by its 📱 in (the others have no phone to kick)',
  );
  // A 👥 row's menu has its phone's lines after the moves, then 🗑 Delete.
  await rowsPlace.locator('[data-place^="player:"] .num').nth(1).click({ button: 'right' });
  const rowMenu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  // (The 👥 row's menu, in the editors' one order: what they're set to, ✎ Rename, the moves, the phone, then 🗑 Delete.)
  const rowOrder = [
    '🎨 Color…',
    '🖼️ Picture…',
    '± Start score…',
    '✎ Rename',
    '▲ Move up',
    '▼ Move down',
    '📱 Free seat (new phone)',
    '↩ Let back',
    '⛔ Kick from phone (2 min)…',
    '🗑 Delete player',
  ];
  assert(
    rowMenu.length === rowOrder.length && rowOrder.every((x, i) => rowMenu[i].startsWith(x)),
    `right-click a player's 👥 row: their menu, with their phone's lines (${rowMenu.join(', ')})`,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached' });
  // A name in the needs-attention line: their 👥 row, the keys on their name.
  await attention.getByRole('button', { name: 'Player 2' }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Player 2 name');
  assert(true, 'a name in the 📱 card’s line (“📱 waiting: Player 2…”) takes the keys to their 👥 row');
  // The room out of reach for a moment: its last list of phones is stale (no count, no 📱 in), and what would tell it
  // something is greyed out (it wouldn't get there: Zed would wait to be let in for good).
  await page.evaluate(() => {
    window.__room.offline = true;
    window.__drop();
  });
  await card.getByText('⚠ Reconnecting to the buzzer room…').waitFor();
  assert(
    (await page.locator('.actions .room-note').innerText()).includes('Room BCDF · ⚠ reconnecting'),
    'reconnecting: the Start bar says so instead of “1 of 3 joined”',
  );
  assert((await page.locator('.live-check li.done', { hasText: 'Room BCDF' }).count()) === 0, '✅ Before you start no longer ticks the room off');
  assert(
    (await page.locator('.pregame [data-phone-word]').allInnerTexts()).every((w) => w === '📱 out of reach'),
    'and the 👥 rows say 📱 out of reach (Player 1 isn’t shown as 📱 in from the stale list)',
  );
  assert(
    (await attention.innerText()).trim() === '📱 out of reach',
    'and the 📱 card’s line says 📱 out of reach, nobody as waiting for a phone: the room is out of reach',
  );
  assert(
    (await card.getByRole('button', { name: '✔ Add' }).isDisabled()) &&
      (await card.getByRole('button', { name: 'Turn Zed away' }).isDisabled()) &&
      (await rowsPlace.getByRole('button', { name: 'Kick Player 1: take their seat back from their phone' }).isDisabled()),
    '✔ Add, ✕ (turn away) and the 👥 row’s ⛔ Kick are greyed out while the room can’t be reached',
  );
  await page.evaluate(() => (window.__room.offline = false));
  await card.getByText('1 of 3 players joined').waitFor({ timeout: 20_000 });
  assert(await card.getByRole('button', { name: '✔ Add' }).isEnabled(), 'back in the room, they work again');
  // 📺 Show the Starting soon card (one window, before Start): its host line has the Start bar's ask, so someone asking
  // to join is answered there and the set-up page stays off stream. Two asking: the first one's, "(+1 more)".
  await say({ t: 'phones', phones: [c1, zedAsks, { conn: 'c8', seatId: null, pendingName: 'Yan', connected: true }] });
  await barLine.getByText('2 want to join').waitFor();
  await openOnStream(page);
  await page.getByRole('button', { name: '📺 Show the Starting soon card' }).click();
  const joinLine = page.locator('[data-join-screen] [data-join-host-line]');
  await joinLine.getByText('Zed wants to join').waitFor();
  assert(
    (await joinLine.innerText()).includes('(+1 more)') &&
      (await joinLine.getByRole('button', { name: '✔ Add', exact: true }).count()) === 1 &&
      (await joinLine.getByRole('button', { name: 'Turn Zed away' }).innerText()) === '✕ No',
    `two asking: the Starting soon card's host line says the first one's ask, “📱 Zed wants to join [✔ Add] [✕ No] (+1 more)” (${(await joinLine.innerText()).replace(/\s+/g, ' ')})`,
  );
  await say({ t: 'phones', phones: [c1, zedAsks] });
  await until(async () => !(await joinLine.innerText()).includes('more'), { what: 'the host line’s “(+1 more)” gone' });
  // Its ✔ Add adds Zed (checked below, as the room is told), and the line goes back to the room's.
  await joinLine.getByRole('button', { name: '✔ Add', exact: true }).click();
  await joinLine.getByText('Room BCDF').waitFor();
  assert(true, 'the Starting soon card’s host line ✔ Add answers the ask there, and the line is the room’s again');
  await page
    .locator('[data-join-screen]')
    .getByRole('button', { name: /^◀ Back to setup/ })
    .click();
  await page.locator('[data-join-screen]').waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'accept'));
  const all = await sent();
  const accept = all.find((m) => m.t === 'accept');
  const before = all
    .slice(0, all.indexOf(accept))
    .reverse()
    .find((m) => m.t === 'state').state;
  const zed = before.seats.find((s) => s.name === 'Zed');
  assert(zed && accept.conn === 'c9' && accept.seatId === zed.id, 'Add makes Zed a player, tells the room the seat, then accepts the phone');
  assert((await page.locator('.pregame input.name').count()) === 4, 'Zed is in the player list');
  await barLine.getByText('Room BCDF').waitFor();
  const lineNow = (await barLine.innerText()).replace(/\s+/g, ' ');
  assert(
    lineNow.includes('Room BCDF · 1 of 4 joined · waiting for Player 2, Player 3, Zed') && !(await barLine.evaluate((e) => e.classList.contains('ok'))),
    `answered, the bar is the room's line again, plain until everyone's in (${lineNow})`,
  );
  await shot('rb-1-pregame');

  // The audience window's Starting soon card shows the code and the QR code.
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  watch(aud, 'audience');
  await aud.locator('.join-code').waitFor();
  assert((await aud.locator('.join-code').innerText()) === 'BCDF', 'viewers see the room code on the Starting soon card');
  assert((await aud.locator('.join-link').innerText()) === 'buzz.test/BCDF', 'and the link');
  assert((await aud.getByRole('img', { name: /QR code/ }).count()) === 1, 'and the QR code');
  // Who's playing too (4 players), and all of it on the stage.
  await aud.locator('.lineup li').nth(3).waitFor();
  const soonBox = await aud.locator('.soon').boundingBox();
  const stageBox = await aud.locator('.title-card').boundingBox();
  assert(
    soonBox.y >= stageBox.y - 1 && soonBox.y + soonBox.height <= stageBox.y + stageBox.height + 1,
    `the card's lineup, code and QR code all fit on the stage (${Math.round(soonBox.height)} of ${Math.round(stageBox.height)} px)`,
  );
  await shot('rb-2-soon', aud);

  // ---------- A clue: the host opens the buzzers, a phone buzzes ----------
  await startNewGame(page);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await stateIs((s) => s.phase === 'lobby');
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .first()
    .click();
  await stateIs((s) => s.phase === 'closed' && !!s.clue);
  const closed = await state();
  assert(closed.clue.caption.includes('$200'), `the room gets the clue's caption (${closed.clue.caption})`);
  assert(
    (await hostPanelIn(page).locator('[data-buzzrow] button.ring[data-box="buzzers"]', { hasText: '🔔 Open the buzzers' }).isVisible()) &&
      (await flowIs(page, '👁 Reveal answer')),
    'the buzzers start closed: 🔔 Open the buzzers (U) is in the buzzers’ row, ringed, and the blue button is 👁 Reveal answer',
  );
  // The buzzers' things are on a row of their own, one height whatever it says: the panel (and the stage over it) keeps
  // its height as people buzz, miss and tie.
  const panelH = () => hostPanelIn(page).evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const heights = { closed: await panelH() };
  // N (👁 Reveal answer) with the buzzers never opened asks first: "First:", 🔔 Open the buzzers U ⏎ in it; Enter opens
  // them and closes it (U alone does it at once, never asking).
  await page.keyboard.press('n');
  await checkItem(page, 'buzzers').waitFor();
  assert(
    (await goOnCheck(page).getAttribute('data-goon')) === 'first' &&
      (await quick(page, '🔔 Open the buzzers').innerText()).includes('⏎') &&
      (await panelH()) === heights.closed,
    'N with the buzzers never opened asks first (“First:”, 🔔 Open the buzzers U ⏎), over the panel: its height the same',
  );
  await goOnCheck(page, { ready: true }).waitFor();
  await page.keyboard.press('Enter');
  await goOnCheck(page).waitFor({ state: 'detached' });
  await stateIs((s, a) => s.phase === 'armed' && s.armId > a, closed.armId);
  const armed = await state();
  assert(true, `Enter in the check (🔔 Open the buzzers) opens the buzzers and closes it (a new armId ${armed.armId})`);
  await aud.locator('[data-buzz-now]').getByText('🔔 Buzz now!').waitFor();
  assert(true, 'viewers see the buzzers open: “🔔 Buzz now!” and a light around the stage');
  assert((await aud.locator('.join-badge .jb-link').innerText()) === 'buzz.test', 'the corner’s join badge says where to go too (buzz.test), with the code');
  // Its heading invites everyone watching, and the badge keeps inside the corner joinspot.ts keeps free for it (440×140).
  const corner = await aud.evaluate(() => {
    const s = document.querySelector('.stage')?.getBoundingClientRect();
    const b = document.querySelector('.join-badge')?.getBoundingClientRect();
    const k = s ? s.width / 1920 : 1;
    return { how: document.querySelector('.join-badge .jb-how')?.textContent, w: b ? Math.round(b.width / k) : 0, h: b ? Math.round(b.height / k) : 0 };
  });
  assert(
    corner.how === '📱 Join on your phone' && corner.w > 0 && corner.w <= 440 && corner.h <= 140,
    `the corner’s badge reads “📱 Join on your phone” and fits the 440×140 its corner is kept for (${JSON.stringify(corner)})`,
  );
  // In a wide board font (Press Start 2P) the badge is wider than 440: the corner kept for it is as wide (or it's small).
  await aud.evaluate(() => {
    const st = document.createElement('style');
    st.id = 'wide-font';
    st.textContent = `.theme { --board-font: 'Press Start 2P', monospace !important; }`;
    document.head.append(st);
  });
  const measureWide = () =>
    aud.evaluate(() => {
      const s = document.querySelector('.stage')?.getBoundingClientRect();
      const b = /** @type {HTMLElement | null} */ (document.querySelector('.join-badge'));
      const k = s ? s.width / 1920 : 1;
      return {
        font: b ? getComputedStyle(b).fontFamily : '',
        loaded: document.fonts.check("32px 'Press Start 2P'"),
        small: !!b?.classList.contains('small'),
        w: b ? Math.round(b.getBoundingClientRect().width / k) : 0,
        kept: Number(b?.dataset.keptW ?? 440),
      };
    });
  /** @param {Awaited<ReturnType<typeof measureWide>>} m */
  const keptFor = (m) => /Press Start 2P/.test(m.font) && m.loaded && (m.small || (m.w > 440 && m.w <= m.kept));
  // (The font loads, the badge measures wider, then the corner follows: a moment.)
  const wideFont =
    (await until(async () => {
      const m = await measureWide();
      return keptFor(m) && m;
    }, 5000)) || (await measureWide());
  assert(keptFor(wideFont), `in Press Start 2P the corner’s badge is no wider than the corner kept for it (${JSON.stringify(wideFont)})`);
  await aud.evaluate(() => document.getElementById('wide-font')?.remove());
  await say({ t: 'buzz', armId: armed.armId, seatId: seats[1].id, rank: 1, afterMs: 0 });
  await say({ t: 'queue', armId: armed.armId, queue: [{ seatId: seats[1].id, afterMs: 0 }] });
  await aud.locator('.plate').waitFor();
  assert((await aud.locator('.plate').innerText()).includes('Player 2'), 'a phone’s buzz picks the player: viewers see Player 2 is answering');
  await aud.locator('[data-buzz-now]').waitFor({ state: 'detached' });
  assert(true, 'and the “Buzz now!” cue goes once someone answers');
  assert((await pressed()).join() === '2Player 2' || (await pressed())[0].includes('Player 2'), 'Player 2 is selected in the host panel');
  // A later buzz joins the queue.
  await say({ t: 'buzz', armId: armed.armId, seatId: seats[2].id, rank: 2, afterMs: 120 });
  await say({
    t: 'queue',
    armId: armed.armId,
    queue: [
      { seatId: seats[1].id, afterMs: 0 },
      { seatId: seats[2].id, afterMs: 120 },
    ],
  });
  const queue = page.getByRole('list', { name: 'Buzz order' });
  await queue.locator('li', { hasText: 'Player 3' }).waitFor();
  const rows = (await queue.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  assert(rows.join(' | ') === '1. Player 2 | 2. Player 3 +0.12 s', `the host panel lists the buzzes fastest first (${rows.join(' | ')})`);
  await stateIs((s, id) => s.phase === 'answering' && s.answering === id, seats[1].id);
  await shot('rb-3-answering');
  heights.answering = await panelH();
  assert(
    await hostPanelIn(page)
      .locator('[data-buzzrow]')
      .evaluate((row) => {
        const award = document.querySelector('.panel .award');
        return !!row.querySelector('[aria-label="Buzz order"]') && !!award && row.getBoundingClientRect().bottom <= award.getBoundingClientRect().top;
      }),
    'the buzz order, who buzzed and ⏭ … passes are on the buzzers’ row, above the Amount row',
  );

  // Wrong: Player 2 is locked out, and Player 3, next in the buzz order, answers at once (the same opening: there's no
  // new one for a later buzz to jump the queue with).
  const scoresBefore = await playerRowsIn(page).locator('.score').allInnerTexts();
  await page.keyboard.press('Shift+Enter');
  await stateIs((s, a) => s.phase === 'answering' && s.answering === a.next && s.armId === a.armId && s.lockedOut.join() === a.id, {
    armId: armed.armId,
    id: seats[1].id,
    next: seats[2].id,
  });
  assert((await pressed())[0].includes('Player 3'), 'a wrong answer locks Player 2 out, and Player 3, next in the buzz order, answers (no re-opening)');
  await queue.locator('li.out', { hasText: 'Player 2' }).waitFor();
  heights.missed = await panelH();
  assert(
    (await hostPanelIn(page).locator('[data-buzzrow]', { hasText: 'Missed:' }).count()) === 0,
    'the queue stays, Player 2 struck out (and not named again as “Missed: Player 2”)',
  );
  // The ? list says so too (not that the buzzers open for the others).
  await page.keyboard.press('?');
  const wrongKey = page.getByRole('dialog', { name: 'Keyboard shortcuts' }).locator('tr', { hasText: 'Shift+Enter on the one answering' });
  await wrongKey.waitFor();
  assert((await wrongKey.innerText()).includes('the next one who buzzed answers at once'), 'the ? list says a wrong answer goes to the next one who buzzed');
  await page.keyboard.press('Escape');
  await wrongKey.waitFor({ state: 'detached' });
  // A buzz from a phone meanwhile doesn't take the turn.
  await say({ t: 'buzz', armId: armed.armId, seatId: seats[0].id, rank: 3, afterMs: 200 });
  await page.waitForTimeout(150);
  assert((await pressed())[0].includes('Player 3') && (await pressed()).length === 1, 'a phone buzzing meanwhile doesn’t take Player 3’s turn');
  // ⏭ Skip: Player 3 passes with no points taken; nobody's left in the order, so the buzzers open for the rest.
  const p3Before = (await playerRowsIn(page).locator('.score').allInnerTexts())[2];
  await page.getByRole('button', { name: '⏭ Player 3 passes' }).click();
  await stateIs((s, a) => s.phase === 'armed' && s.armId === a.armId + 1 && [...s.lockedOut].sort().join() === a.out, {
    armId: armed.armId,
    out: [seats[1].id, seats[2].id].sort().join(),
  });
  assert(
    (await playerRowsIn(page).locator('.score').allInnerTexts())[2] === p3Before && scoresBefore[2] === p3Before,
    '⏭ Skip passes Player 3 with no points taken, then opens the buzzers for the rest',
  );
  await aud.locator('.plate').waitFor({ state: 'detached' });
  assert(true, 'the plate goes');
  // Viewers see the buzzers are open again, and who missed it: "🔔 Buzzers open" with each player, Players 2 and 3 struck
  // through (and no "Buzz now!" pill over it).
  const reopened = aud.locator('[data-buzzers-open]');
  await reopened.waitFor();
  const chips = await reopened.locator('.who').evaluateAll((els) => els.map((e) => `${e.textContent}${e.matches('s.out') ? ' (out)' : ''}`));
  assert(
    (await reopened.innerText()).startsWith('🔔 Buzzers open') &&
      chips.join(' | ') === 'Player 1 | Player 2 (out) | Player 3 (out) | Zed' &&
      (await aud.locator('[data-buzz-now] .bn-pill').count()) === 0,
    `after the misses, viewers see "🔔 Buzzers open", the players who missed struck through (${chips.join(' | ')})`,
  );
  // A late buzz for the old opening doesn't count.
  const n = (await sent()).length;
  await say({ t: 'buzz', armId: armed.armId, seatId: seats[0].id, rank: 1, afterMs: 0 });
  await page.waitForTimeout(150);
  assert((await pressed()).length === 0, 'a buzz from an earlier opening is ignored');
  assert(
    (await sent()).slice(n).some((m) => m.t === 'state'),
    'and the room hears the host’s state again',
  );
  // The host picks by hand with a number key too.
  await page.keyboard.press('4');
  await stateIs((s, id) => s.answering === id, (await state()).seats[3].id);
  assert(true, 'number keys pick who answers by hand (Zed, 4)');
  await reopened.waitFor({ state: 'detached' });
  assert(true, 'someone answering: “Buzzers open” goes (“Zed is answering” instead)');
  // ↺ Reset buzzers: nobody locked out, open for everyone.
  await page.getByRole('button', { name: '↺ Reset buzzers' }).click();
  await stateIs((s) => s.phase === 'armed' && s.lockedOut.length === 0 && !s.answering);
  assert((await pressed()).length === 0 && (await queue.count()) === 0, '↺ Reset buzzers opens them for everyone again (Player 2 too) and clears the queue');

  // A tie: the room picks nobody; 🏁 Roll-off: who answers sets the answering order.
  const tieArm = (await state()).armId;
  await say({
    t: 'queue',
    armId: tieArm,
    queue: [
      { seatId: seats[0].id, afterMs: 0 },
      { seatId: seats[1].id, afterMs: 4 },
    ],
    tie: [seats[0].id, seats[1].id],
  });
  await page.getByText('Tie: Player 1 & Player 2').waitFor();
  assert((await pressed()).length === 0, 'a tie: nobody is picked, the host panel says "Tie: Player 1 & Player 2"');
  heights.tie = await panelH();
  assert(new Set(Object.values(heights)).size === 1, `the host panel keeps its height through the buzzes (${JSON.stringify(heights)})`);
  await shot('rb-3b-tie');
  assert(
    (await hostPanelIn(page).locator('[data-buzzrow] button.ring[data-box="rolltie"]').isVisible()) && (await flowIs(page, '👁 Reveal answer')),
    'a tie: 🏁 Roll-off: who answers (O) is in the buzzers’ row, ringed; the blue button stays 👁 Reveal answer',
  );
  await page.keyboard.press('o');
  await aud.getByText('Tie! Roll for it').waitFor();
  assert(true, 'Roll for it rolls on stream for the tied players');
  await stateIs((s, a) => s.phase === 'answering' && s.armId === a && s.rollOrder?.length === 2 && s.rollOrder[0] === s.answering, tieArm);
  const rolled = (await state()).rollOrder;
  assert(
    rolled.slice().sort().join() === [seats[0].id, seats[1].id].sort().join(),
    'the roll sets the answering order of the tied players (sent to the room as rollOrder)',
  );
  await say({ t: 'queue', armId: tieArm, queue: rolled.map((id, i) => ({ seatId: id, afterMs: 0, rolled: i + 1 })) });
  await queue.getByText('🎲 2nd').waitFor();
  assert((await pressed())[0].includes(rolled[0] === seats[0].id ? 'Player 1' : 'Player 2'), 'the first in the roll answers; the queue shows 🎲 1st, 🎲 2nd');
  // (Its title says “Re-roll!” once a tied roll was rolled again.)
  const rollTitle = aud.getByText(/Tie! Roll for it|Re-roll!/);
  assert(await rollTitle.isVisible(), 'the roll stays up while the host announces it');
  // Wrong (Shift+Enter): the roll goes off the stage, and the second in it answers.
  await page.keyboard.press('Shift+Enter');
  await rollTitle.waitFor({ state: 'detached' });
  await stateIs((s, id) => s.answering === id, rolled[1]);
  assert(true, 'judged wrong: the roll goes off the stage (it would cover the question and who answers now), and the second in it answers');

  // ---------- The 📱 chip: kick, a new player mid-game ----------
  const chip = hostPanelIn(page).locator('.chip');
  assert((await chip.innerText()).startsWith('📱 1/4'), `the host panel shows how many phones joined (${await chip.innerText()})`);
  await chip.click();
  const pop = page.getByRole('region', { name: 'Phone buzzers' });
  assert(
    (await pop.locator('[data-room-attention]').count()) === 1 && (await pop.locator('[data-phone-word], [data-phone-group]').count()) === 0,
    'the 📱 pop-up is the room: a line of who needs you, no list of players',
  );
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  // Each player's phone is on their row in 👥 Players (I), with its buttons.
  const playersWin = page.getByRole('dialog', { name: 'Players' });
  const openPlayersWin = async () => {
    await page.keyboard.press('i');
    await playersWin.waitFor();
  };
  const closePlayersWin = async () => {
    await page.keyboard.press('Escape');
    await playersWin.waitFor({ state: 'detached' });
  };
  await openPlayersWin();
  assert((await playersWin.getByRole('button', { name: /^Free seat/ }).count()) === 0, 'a room from before Free seat offers only ⛔ Kick');
  await playersWin.getByRole('button', { name: 'Kick Player 1: take their seat back from their phone' }).click();
  await page.waitForFunction((id) => window.__room.sent.some((m) => m.t === 'kick' && m.seatId === id && m.block === undefined), seats[0].id);
  assert(true, '⛔ Kick on Player 1’s 👥 row takes their seat back, at once');
  await closePlayersWin();
  await chip.click();
  await say({ t: 'phones', phones: [{ conn: 'c5', seatId: null, pendingName: 'Amy', connected: true }] });
  await pop.getByText('Amy wants to join').waitFor();
  assert((await chip.innerText()).includes('1 asking'), 'the chip says someone is asking to join');
  await pop.getByRole('button', { name: '✔ Add' }).click();
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'accept' && m.conn === 'c5'));
  assert((await playerRowsIn(page).count()) === 5, 'Amy joins mid-game');
  assert((await page.getByRole('button', { name: '↶ Undo' }).getAttribute('title')).includes('Added Amy'), 'as one undoable step');
  // A phone drops: its player's chip shows 📵, and the 📱 pop-up’s line says how long it’s been gone.
  await say({
    t: 'phones',
    phones: [
      { conn: 'c2', seatId: seats[1].id, connected: false },
      { conn: 'c3', seatId: seats[2].id, connected: true },
    ],
  });
  await playerRowsIn(page).locator(`[data-phone-away="${seats[1].id}"]`).waitFor();
  assert((await playerRowsIn(page).locator('[data-phone-away]').count()) === 1, 'a dropped phone: 📵 on that player’s chip (only theirs)');
  // (Small, with a gap after the name, as the host panel's rule draws it inside PlayerChips' chips.)
  const awayStyle = await playerRowsIn(page)
    .locator('[data-phone-away]')
    .evaluate((e) => ({ size: getComputedStyle(e).fontSize, gap: getComputedStyle(e).marginLeft }));
  assertEq(awayStyle, { size: '12px', gap: '4px' }, 'the 📵 is small, 4px after the name');
  const lostLine = pop.locator('[data-room-attention]');
  await lostLine.getByRole('button', { name: 'Player 2' }).waitFor();
  assert(
    /Player 2 📵 lost \d+:\d\d/.test((await lostLine.innerText()).replace(/\s+/g, ' ')),
    `and the 📱 pop-up’s line says “Player 2 📵 lost 0:01”, the 👥 rows’ word (${(await lostLine.innerText()).replace(/\s+/g, ' ')})`,
  );
  // Its name opens their row in 👥 Players, which says it too.
  await lostLine.getByRole('button', { name: 'Player 2' }).click();
  await playersWin.waitFor();
  assert(
    /^📵 lost \d+:\d\d$/.test(await playersWin.locator(`[data-phone-offline="${seats[1].id}"]`).innerText()),
    'a name in the line closes the pop-up and opens 👥 Players, where their row says 📵 lost',
  );
  await closePlayersWin();
  await chip.click();
  await say({
    t: 'phones',
    phones: [
      { conn: 'c2', seatId: seats[1].id, connected: true },
      { conn: 'c3', seatId: seats[2].id, connected: true },
    ],
  });
  await playerRowsIn(page).locator('[data-phone-away]').waitFor({ state: 'detached' });
  assert(true, 'back online, the 📵 goes');
  // Seats locked (nobody new can join): the stage stops inviting everyone to buzz in.
  await aud.locator('.join-badge', { hasText: '📱 Join on your phone' }).waitFor();
  await pop.getByLabel(/Lock seats/).check();
  await aud.locator('.join-badge', { hasText: '📱 Players’ buzzers' }).waitFor();
  assert(
    (await aud.locator('.join-badge .jb-link').count()) === 0,
    'with the seats locked, the stage’s badge says “📱 Players’ buzzers” (no “Join on your phone” for everyone watching)',
  );
  await pop.getByLabel(/Lock seats/).uncheck();
  await aud.locator('.join-badge', { hasText: '📱 Join on your phone' }).waitFor();
  await page.keyboard.press('Escape');
  assert((await pop.count()) === 0, 'Esc closes the 📱 pop-up (and nothing else)');
  assert((await boardIn(stageBoxIn(page)).count()) === 0, 'the clue is still open');

  // Wrong (the first in the roll, above), then right: the main button is 👁 Reveal answer (not the buzzers again), and
  // nobody is "next in line".
  const r2 = rolled[1];
  await stateIs((st, a) => st.phase === 'answering' && st.answering === a, r2);
  await page.keyboard.press('Enter');
  await stateIs((st) => st.phase === 'closed' && !!st.done);
  const mainNow = await hostPanelIn(page).locator('[data-next]').innerText();
  assert(mainNow.startsWith('👁 Reveal answer'), `after a right answer the main button is 👁 Reveal answer (${mainNow})`);
  assert(
    (await hostPanelIn(page).locator('[data-buzzrow] button[data-box="buzzers"]:not(.ring)', { hasText: '🔔 Open the buzzers' }).count()) === 1 &&
      (await page.getByText(/Next in line/).count()) === 0,
    '🔔 Open the buzzers stays in the buzzers’ row (to open them again for the rest), no ring, and nobody is “→ Next in line”',
  );
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  assert(true, 'N does it: the answer is showing');
  // The answer on screen: the buzzers stay closed, and their row says so (no 🔔 Open the buzzers or ↺ Reset that refuse).
  await hostPanelIn(page).locator('[data-buzzrow]', { hasText: 'Answer on screen: the buzzers stay closed' }).waitFor();
  assert(
    (await hostPanelIn(page).locator('button', { hasText: '🔔 Open the buzzers' }).count()) === 0 &&
      (await hostPanelIn(page).locator('button', { hasText: '↺ Reset buzzers' }).count()) === 0,
    'with the answer on screen the buzzers’ row says they stay closed, with no 🔔 Open the buzzers or ↺ Reset buzzers',
  );

  // ---------- A dropped connection: reconnect with the same code ----------
  // (The room it comes back to can free a seat without blocking anyone.)
  await page.evaluate(() => (window.__room.features = ['teams', 'wagers', 'free']));
  const socketsBefore = await page.evaluate(() => window.__room.sockets.length);
  await page.evaluate(() => window.__drop());
  await page.waitForFunction(() => document.querySelector('.panel .chip')?.textContent.includes('⚠'));
  assert(true, 'a dropped connection shows ⚠ on the chip');
  await page.waitForFunction(
    (n) => window.__room.sockets.length === n + 1 && !document.querySelector('.panel .chip')?.textContent.includes('⚠'),
    socketsBefore,
  );
  assert((await page.evaluate(() => window.__room.sockets.at(-1).url)) === 'wss://buzz.test/ws/BCDF?host=secret-token', 'it reconnects to the same room');
  assert((await page.evaluate(() => window.__room.posts)) === 2, 'without making a new one');

  // ---------- Free seat: a player back on a new phone (no block, unlike ✕ Kick) ----------
  await say({ t: 'phones', phones: [{ conn: 'c9', seatId: seats[1].id, connected: false }] });
  /** 🔒 Lock seats from the 📱 pop-up (the room's own), which closes again. */
  const lockSeatsTo = async (/** @type {boolean} */ on) => {
    await chip.click();
    await pop.getByLabel(/Lock seats/).setChecked(on);
    await page.keyboard.press('Escape');
    await pop.waitFor({ state: 'detached' });
  };
  await openPlayersWin();
  const free = playersWin.getByRole('button', { name: 'Free seat: Player 2’s (moved phone)' });
  await free.waitFor();
  assert(
    (await playersWin.getByRole('button', { name: 'Kick Player 2: take their seat back from their phone' }).innerText()).trim() === '⛔ Kick' &&
      (await free.innerText()).trim().startsWith('📱 Free seat'),
    'a seat whose phone is gone offers 📱 Free seat (solid: it was lost) before ⛔ Kick, on their 👥 row',
  );
  await free.click();
  await page.waitForFunction((id) => window.__room.sent.some((m) => m.t === 'kick' && m.seatId === id && m.block === false), seats[1].id);
  await toastsIn(page, { hasText: 'seat is free' }).waitFor();
  assert(true, 'Free seat tells the room to free it without a block, and says they can tap their name on the new phone');
  await closePlayersWin();
  // With 🔒 seats locked a freed seat takes no tap either: the toast says to untick the lock (not that they can tap now).
  await lockSeatsTo(true);
  await openPlayersWin();
  // (A player with no phone can't get one in while locked: the row says so, not “waiting”.)
  await playersWin.locator(`[data-phone-word="${seats[2].id}"]`, { hasText: '🔒 locked out' }).waitFor();
  assert(true, 'with the seats locked, a player with no phone reads “🔒 locked out” on their 👥 row');
  await free.click();
  const untickToast = toastsIn(page, { hasText: 'untick Lock seats' });
  await untickToast.waitFor();
  assert(
    (await chip.innerText()).endsWith(' · Player 2 waiting, seats 🔒'),
    `Free seat with the seats locked says to untick Lock seats so they can tap their name, and the 📱 chip says so (${await chip.innerText()})`,
  );
  // (The toast goes after its 6 s; the chip keeps saying it until the seats open.)
  await untickToast.waitFor({ state: 'detached', timeout: 15_000 });
  assert(
    (await chip.innerText()).endsWith(' · Player 2 waiting, seats 🔒'),
    `the toast gone, the 📱 chip still says whose freed seat waits on the lock (${await chip.innerText()})`,
  );
  await closePlayersWin();
  await lockSeatsTo(false);
  assert(!(await chip.innerText()).includes('seats 🔒'), 'the seats open again: the chip stops saying so');
  await openPlayersWin();
  // ⛔ Kick by mistake: for its 2 minutes the row offers ↩ Let back, which lets that phone take the seat again.
  await playersWin.getByRole('button', { name: 'Kick Player 2: take their seat back from their phone' }).click();
  await page.waitForFunction((id) => window.__room.sent.some((m) => m.t === 'kick' && m.seatId === id && m.block === undefined), seats[1].id);
  await toastsIn(page, { hasText: "Took Player 2's seat back from their phone (it can't take it again for 2 minutes)" }).waitFor();
  await say({ t: 'phones', phones: [] });
  const letBack = playersWin.getByRole('button', { name: 'Let back: Player 2’s phone' });
  const frees = () => page.evaluate((id) => window.__room.sent.filter((m) => m.t === 'kick' && m.seatId === id && m.block === false).length, seats[1].id);
  const freed = await frees();
  await letBack.click();
  await toastsIn(page, { hasText: "Player 2's phone can take the seat again" }).waitFor();
  assert((await frees()) === freed + 1 && (await letBack.count()) === 0, '↩ Let back frees the seat for the kicked phone (no block), and goes');
  await closePlayersWin();

  // ---------- Give them a seat: someone asking to join takes a lost player's seat, or one no phone has ----------
  await say({
    t: 'phones',
    phones: [
      { conn: 'c2', seatId: seats[1].id, connected: false },
      { conn: 'c3', seatId: seats[2].id, connected: true },
      { conn: 'c7', seatId: null, pendingName: 'Dee', connected: true },
    ],
  });
  await chip.click();
  const deeAsk = pop.locator('[data-join-asks]');
  await deeAsk.getByText('Dee wants to join').waitFor();
  const deeSays = (await deeAsk.locator(':scope button').allInnerTexts()).map((t) => t.trim());
  assert(
    deeSays[0] === '✔ Add as a new player' &&
      deeSays[1] === 'Give them Player 2’s seat (lost)' &&
      /^Give them .*’s seat$/.test(deeSays[2]) &&
      deeSays.at(-1) === '✕ No' &&
      (await deeAsk.locator('details > summary', { hasText: '▾' }).count()) === 1,
    `a join ask in the 📱 pop-up: ✔ Add as a new player, then the lost seat first, then one no phone has, the rest under ▾ (${deeSays.join(' | ')})`,
  );
  const sentBefore = (await sent()).length;
  await deeAsk.getByRole('button', { name: 'Give them Player 2’s seat (lost)' }).click();
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'accept' && m.conn === 'c7'));
  const gave = (await sent()).slice(sentBefore);
  const freeAt = gave.findIndex((m) => m.t === 'kick' && m.seatId === seats[1].id && m.block === false);
  const acceptAt = gave.findIndex((m) => m.t === 'accept' && m.conn === 'c7' && m.seatId === seats[1].id);
  assert(freeAt >= 0 && acceptAt > freeAt, 'Give them Player 2’s seat frees it from the lost phone (no block), then lets Dee’s phone in on it');
  await toastsIn(page, { hasText: 'Dee’s phone has Player 2’s seat now' }).waitFor();
  assert((await playerRowsIn(page).count()) === 5, 'and says so, with no new player');
  await pop.getByRole('button', { name: 'Close Phone buzzers' }).click();
  await pop.waitFor({ state: 'detached' });

  // ---------- Colors on phones, mid-show, from the 📱 pop-up (▸ Buzzer options' own tick) ----------
  await chip.click();
  const colorsTick = pop.getByLabel('Players can pick their color on their phone');
  assert(await colorsTick.isChecked(), 'the 📱 pop-up has ▸ Buzzer options’ “Players can pick their color on their phone”, ticked');
  await colorsTick.uncheck();
  await stateIs((s) => !s.colorPick);
  await colorsTick.check();
  await stateIs((s) => s.colorPick === true);
  assert(true, 'unticked and ticked mid-show, it tells the room at once');
  await pop.getByRole('button', { name: 'Close Phone buzzers' }).click();
  await pop.waitFor({ state: 'detached' });

  // Back to the board: the lobby, nobody locked out.
  await page.keyboard.press('Escape');
  await stateIs((s) => s.phase === 'lobby' && !s.clue && s.lockedOut.length === 0);
  assert(true, 'back to the board: the phones go back to the lobby');
  // Seats locked on the board: the code at the end of the score bar says “📱 Players’ buzzers” (narrower than “📱 Join on your
  // phone”), and the plates still keep clear of it.
  await chip.click();
  await pop.getByLabel(/Lock seats/).check();
  await aud.locator('.join-badge.on-bar', { hasText: '📱 Players’ buzzers' }).waitFor();
  const barClear = await aud
    .waitForFunction(() => {
      const b = document.querySelector('.join-badge.on-bar')?.getBoundingClientRect();
      const plates = [...document.querySelectorAll('.plate')].map((el) => el.getBoundingClientRect());
      return !!b && plates.length === 5 && !plates.some((r) => r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom);
    })
    .then(
      () => true,
      () => false,
    );
  assert(barClear, 'with the seats locked, the code on the board’s score bar reads “📱 Players’ buzzers”, and no score plate runs under it');
  await pop.getByLabel(/Lock seats/).uncheck();
  await aud.locator('.join-badge', { hasText: '📱 Join on your phone' }).waitFor();
  await page.keyboard.press('Escape');
  // The answer shown before anyone opened the buzzers: ▦ Done ▶ board is next, not a 🔔 Open the buzzers that refuses.
  await boardIn(stageBoxIn(page)).locator('.tile:not(.used)').first().click();
  await stateIs((s) => s.phase === 'closed' && !!s.clue);
  await page.keyboard.press('r');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  await hostPanelIn(page).locator('[data-next]', { hasText: '▦ Done ▶ board' }).waitFor();
  assert(
    (await hostPanelIn(page).locator('button', { hasText: '🔔 Open the buzzers' }).count()) === 0,
    'R before the buzzers were opened: the main button is ▦ Done ▶ board, with no 🔔 Open the buzzers',
  );
  await page.keyboard.press('Escape');
  await stateIs((s) => s.phase === 'lobby' && !s.clue);
  await shot('rb-4-host');

  // ---------- When the buzzers open, mid-game: the 📱 pop-up says it, and its ⚖ Rules › opens ⚖ Rules with it ringed ----------
  const armRules = async () => {
    await chip.click();
    const line = pop.locator('[data-buzz-arm-gist]');
    const said = (await line.innerText()).replace(/\s+/g, ' ').trim();
    await line.getByRole('button', { name: '⚖ Rules ›' }).click();
    const win = page.getByRole('dialog', { name: 'Rules', exact: true });
    const sel = win.getByLabel('Open the buzzers');
    await sel.waitFor();
    await page.waitForFunction(() => !!document.activeElement?.closest('[data-buzz-arm]'));
    return { said, win, sel };
  };
  {
    const { said, win, sel } = await armRules();
    assert(
      said === 'Buzzers open on U · ⚖ Rules ›' &&
        (await pop.count()) === 0 &&
        (await sel.inputValue()) === 'host' &&
        (await sel.evaluate((e) => e.classList.contains('ring'))),
      `the 📱 pop-up says when the buzzers open (${said}); its ⚖ Rules › closes the pop-up and opens ⚖ Rules, “Open the buzzers” ringed with the keys in it`,
    );
    await sel.selectOption('open');
    await win.getByRole('button', { name: 'Done' }).click();
    await win.waitFor({ state: 'detached' });
  }
  // A 🔔 Test the buzzers on the board first (Player 3's phone in its seat), its race decided by the room: the next clue
  // opens on an opening after the test's, so the room doesn't keep the test's winner and the host takes its buzzes.
  await say({
    t: 'phones',
    phones: [
      { conn: 'c2', seatId: seats[1].id, connected: false },
      { conn: 'c3', seatId: seats[2].id, connected: true },
    ],
  });
  await chip.click();
  await pop.locator('[data-buzz-test]').getByRole('button', { name: '🔔 Test the buzzers' }).click();
  await stateIs((s) => s.practice === true && s.phase === 'armed');
  const testArm = (await state()).armId;
  await say({ t: 'buzz', armId: testArm, seatId: seats[2].id, rank: 1, afterMs: 0 });
  await say({ t: 'queue', armId: testArm, queue: [{ seatId: seats[2].id, afterMs: 180 }] });
  await pop.locator('[data-buzz-test]').getByRole('button', { name: '■ Done' }).click();
  await stateIs((s) => !s.practice && s.phase === 'lobby');
  await pop.getByRole('button', { name: 'Close Phone buzzers' }).click();
  await pop.waitFor({ state: 'detached' });
  // Set mid-game, it counts from the next clue: that one opens with the buzzers open.
  await boardIn(stageBoxIn(page)).locator('.tile:not(.used)').first().click();
  await stateIs((s) => s.phase === 'armed' && !!s.clue);
  assert(true, 'set to “When the clue opens” mid-game, the next clue opens with the buzzers open');
  const clueArm = await state();
  assert(
    clueArm.armId > testArm && !clueArm.practice && !clueArm.answering,
    `after a 🔔 Test the buzzers on the board, the clue opens on a new opening (${clueArm.armId}, the test's ${testArm}): nobody answering yet`,
  );
  await say({ t: 'buzz', armId: clueArm.armId, seatId: seats[2].id, rank: 1, afterMs: 0 });
  await stateIs((s, id) => s.phase === 'answering' && s.answering === id, seats[2].id);
  assert(true, 'and a phone’s buzz on it picks that player');
  await page.getByRole('button', { name: '↺ Reset buzzers' }).click();
  await stateIs((s) => s.phase === 'armed' && !s.answering && s.lockedOut.length === 0);
  {
    // Set back while a clue is open: that clue keeps how it opened.
    const { said, win, sel } = await armRules();
    assert(said === 'Buzzers open with the clue · ⚖ Rules ›', `the 📱 pop-up follows it (${said})`);
    await sel.selectOption('host');
    await win.getByRole('button', { name: 'Done' }).click();
    await win.waitFor({ state: 'detached' });
    assert((await state()).phase === 'armed', 'set back to “When I press U” with a clue open: that clue keeps its buzzers open (from the next clue)');
  }
  await page.keyboard.press('Escape');
  await stateIs((s) => s.phase === 'lobby' && !s.clue);

  // ---------- The room ends mid-game (4004): the panel says so, with no code or link of the dead room ----------
  // (Two phones in it as it ends: Player 1's and Player 2's.)
  await say({
    t: 'phones',
    phones: [
      { conn: 'c1', seatId: seats[0].id, connected: true },
      { conn: 'c2', seatId: seats[1].id, connected: true },
    ],
  });
  await boardIn(stageBoxIn(page)).locator('.tile:not(.used)').first().click();
  await stateIs((s) => s.phase === 'closed' && !!s.clue);
  // (Every toast is said to screen readers too, even the same words again: the live region's host keeps the last words
  // said, in data-said. Counted here, as a toast said again while it shows looks the same.)
  await page.evaluate(() => {
    window.__lostSaid = 0;
    new MutationObserver((ms) => {
      for (const m of ms) if (m.target.dataset?.said?.includes('📱 This buzzer room has ended')) window.__lostSaid++;
    }).observe(document.body, { attributes: true, attributeFilter: ['data-said'], subtree: true });
    window.__room.gone = 4004;
    window.__drop();
  });
  const down = hostPanelIn(page).locator('.phones-down');
  await down.getByText('This buzzer room has ended').waitFor();
  assert(
    !(await down.innerText()).includes('right now'),
    `the panel says the room has ended, not that it can’t be reached “right now” (${await down.innerText()})`,
  );
  await toastsIn(page, { hasText: '📱 This buzzer room has ended' }).waitFor();
  await page.waitForFunction(() => window.__lostSaid === 1);
  // The game goes on meanwhile: back to the board, another tile, the answer.
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await boardIn(stageBoxIn(page)).locator('.tile:not(.used)').first().click();
  await boardIn(stageBoxIn(page)).waitFor({ state: 'detached' });
  await page.keyboard.press('r');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  // (Nothing to wait for, as nothing should be said: past the time the live region takes to say a toast.)
  await page.waitForTimeout(1000);
  assert((await page.evaluate(() => window.__lostSaid)) === 1, 'and the host is told so once (a toast), not again as the game goes on');
  assert(
    (await chip.innerText()) === '📱 ⚠ Room lost' && (await chip.getAttribute('title')).startsWith('This buzzer room has ended'),
    `the 📱 chip says Room lost, and why (${await chip.getAttribute('title')})`,
  );
  await chip.click();
  await pop.getByRole('button', { name: 'Start a new room' }).waitFor();
  assert(
    (await pop.getByRole('button', { name: '📋 Copy link' }).count()) === 0 && (await pop.locator('.code').count()) === 0,
    'its list offers Start a new room, and no 📋 Copy link or code of the dead room',
  );
  await page.evaluate(() => (window.__room.gone = 0));
  await pop.getByRole('button', { name: 'Start a new room' }).click();
  await page.waitForFunction(() => /^📱 \d/.test(document.querySelector('.panel .chip')?.textContent ?? ''));
  assert(
    (await page.evaluate(() => window.__room.posts)) === 3 && (await pop.getByRole('button', { name: '📋 Copy link' }).count()) === 1,
    'Start a new room makes one, and 📋 Copy link is back',
  );
  // The phones that were in the dead room aren't in this one yet (they ask for the new code): the chip says so, and
  // offers 📺 Show the new code, the cover with the code on it (the game waits under it). Esc takes it down.
  const notBack = pop.locator('[data-not-back]');
  await notBack.waitFor();
  const showCode = notBack.getByRole('button', { name: '📺 Show the new code' });
  assert(
    (await chip.innerText()).endsWith(' · 2 not back') && (await notBack.innerText()).includes('Player 1, Player 2 aren’t back yet'),
    `a room made again mid-game: the 📱 chip says who isn’t back yet (${await chip.innerText()} · ${(await notBack.innerText()).replace(/\s+/g, ' ')})`,
  );
  await showCode.click();
  const coverJoin = aud.locator('.cover [data-cover-join]');
  await coverJoin.waitFor();
  assert(
    /^📱 New buzzer code\s+BCDF\s/.test(await coverJoin.innerText()) &&
      (await coverJoin.getByRole('img', { name: 'QR code to join on your phone' }).count()) === 1 &&
      (await showCode.getAttribute('aria-pressed')) === 'true',
    `📺 Show the new code covers the stream with the join screen's card: a QR code, the new code big, the link (${await coverJoin.innerText()})`,
  );
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await aud.locator('.cover').waitFor({ state: 'detached' });
  assert((await boardIn(stageBoxIn(page)).count()) === 0, 'Esc takes it down (the clue stays open)');
  // Over a cover the host put up first (K): Esc takes the code off, and the host's cover stays.
  await page.keyboard.press('k');
  await aud.locator('.cover').waitFor();
  await chip.click();
  await showCode.click();
  await coverJoin.getByText('📱 New buzzer code').waitFor();
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await until(async () => !(await aud.locator('.cover').innerText()).includes('New buzzer code'), { timeout: 3000, what: 'the code off the cover' });
  assert((await aud.locator('.cover').count()) === 1, 'over a cover put up with K, Esc takes only the new code off: the cover stays');
  await page.keyboard.press('k');
  await aud.locator('.cover').waitFor({ state: 'detached' });
  // Up again, it comes down by itself once every phone is back (one back: still up).
  await chip.click();
  await showCode.click();
  await coverJoin.waitFor();
  await say({ t: 'phones', phones: [{ conn: 'c3', seatId: seats[0].id, connected: true }] });
  await until(async () => (await chip.innerText()).endsWith(' · 1 not back'), { timeout: 3000, what: 'one phone back' });
  assert(
    (await coverJoin.count()) === 1 && (await notBack.innerText()).includes('Player 2 isn’t back yet'),
    'one phone back: the code stays up, Player 2 not back',
  );
  await say({
    t: 'phones',
    phones: [
      { conn: 'c3', seatId: seats[0].id, connected: true },
      { conn: 'c4', seatId: seats[1].id, connected: true },
    ],
  });
  await aud.locator('.cover').waitFor({ state: 'detached' });
  await toastsIn(page, { hasText: 'Every phone is back in the new room' }).waitFor();
  assert(
    !(await chip.innerText()).includes('not back') && (await notBack.count()) === 0,
    'every phone back: the cover comes down by itself, and the chip stops asking',
  );
  // (Gone again later, they're phones offline as any, 📵: not "not back".)
  await say({ t: 'phones', phones: [] });
  await page.waitForTimeout(300);
  assert(!(await chip.innerText()).includes('not back'), 'once all were back, a phone gone later isn’t “not back” again');

  // ---------- 📺 Show the join code: a latecomer mid-game, from the 📱 chip; the corner tick; joining closed ----------
  const showJoin = pop.getByRole('button', { name: '📺 Show the join code' });
  assert(
    (await pop.getByRole('button', { name: '📺 Show the new code' }).count()) === 0,
    'every phone back: the pop-up’s button is 📺 Show the join code, not the new code',
  );
  await showJoin.click();
  await coverJoin.waitFor();
  assert(
    /^📱 Join on your phone\s+BCDF\s/.test(await coverJoin.innerText()) &&
      (await coverJoin.getByRole('img', { name: 'QR code to join on your phone' }).count()) === 1 &&
      (await showJoin.getAttribute('aria-pressed')) === 'true',
    `📺 Show the join code covers the stream with “📱 Join on your phone”, a QR code, the code and the link (${(await coverJoin.innerText()).replace(/\s+/g, ' ')})`,
  );
  // (The corner's tick is 📺 On stream's own setting: the same one in ⚖ Rules.)
  const cornerTick = pop.getByLabel('Join code on stream: in a corner');
  assert(await cornerTick.isChecked(), 'the pop-up has “Join code on stream: ☐ in a corner”, ticked as 📺 On stream has it');
  await cornerTick.uncheck();
  assert(!(await cornerTick.isChecked()) && (await coverJoin.count()) === 1, 'untick it: the code the host asked for stays on the cover');
  await cornerTick.check();
  // Seats locked while it's up: nobody new can join, so the code comes off (the cover stays).
  await pop.getByLabel(/Lock seats/).check();
  await toastsIn(page, { hasText: 'Joining closed: the code is off the cover' }).waitFor();
  // (The audience window gets the new cover a moment after the toast.)
  await aud.locator('.cover [data-cover-code]').waitFor({ state: 'detached' });
  // (The cover's own join card stays, in its closed words, “📱 Players’ buzzers”: the one the host asked for is what goes.)
  assert(
    (await aud.locator('.cover [data-cover-code]').count()) === 0 && (await aud.locator('.cover').count()) === 1,
    'seats locked while it’s up: the code’s card comes off, the cover stays, and a toast says so',
  );
  assert((await showJoin.count()) === 0, 'and 📺 Show the join code isn’t offered while nobody can join');
  await pop.getByLabel(/Lock seats/).uncheck();
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  await page.keyboard.press('k');
  await aud.locator('.cover').waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await stateIs((s) => s.phase === 'lobby' && !s.clue);

  // ---------- The audience window closed by accident: the host panel says so, and Reopen brings it back ----------
  const lost = hostPanelIn(page).locator('[data-audience-lost]');
  assert((await lost.count()) === 0, 'no "Audience window closed" strip while it is open');
  await aud.close();
  await lost.waitFor();
  assert(
    (await lost.innerText()).includes('Audience window closed: viewers see nothing'),
    'closing the audience window by accident: the host panel says viewers see nothing',
  );
  await page.waitForTimeout(1000);
  assert((await lost.count()) === 1, 'and the strip stays');
  const [aud2] = await Promise.all([page.waitForEvent('popup'), lost.getByRole('button', { name: 'Reopen (A)' }).click()]);
  watch(aud2, 'audience 2');
  await boardIn(aud2).waitFor();
  await lost.waitFor({ state: 'detached' });
  assert(true, 'Reopen (A) opens it again, the board on it, and the strip goes');
  // A reopened window that still needs a click asks with a small chip in its top left corner (the join code has the
  // bottom right): the stage isn't dimmed (it's on stream). (Whether this browser still needs that click for a window
  // opened by a click varies, so it's checked when it shows.)
  await aud2.waitForTimeout(300);
  const chip2 = aud2.locator('.activate');
  if (await chip2.count()) {
    const chipBox = await chip2.boundingBox();
    const vpAud = aud2.viewportSize();
    assert(
      chipBox.width < vpAud.width / 3 && chipBox.height < 60 && chipBox.x < vpAud.width / 2 && chipBox.y < vpAud.height / 2,
      `"Click to enable sound" is a small chip in the top left corner (${Math.round(chipBox.width)}×${Math.round(chipBox.height)}), no dimming layer over the stage`,
    );
  } else console.log('  - (this window may already play sound: no chip to check)');

  // ---------- One window: the 📱 pop-up opens over the host panel, never the stage viewers see ----------
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '📺 Audience ●' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Close it' }).click();
  if (!aud2.isClosed()) await aud2.waitForEvent('close', { timeout: 3000 });
  await page.waitForTimeout(900);
  assert((await lost.count()) === 0, 'closed by the host (📺 Audience › Close it): no "closed" strip');
  await chip.click();
  await pop.waitFor();
  await page.waitForTimeout(300);
  const popAt = await pop.boundingBox();
  const stageAt = await stageBoxIn(page).boundingBox();
  const vp = page.viewportSize();
  assert(
    popAt.y >= stageAt.y + stageAt.height - 1 && popAt.y + popAt.height <= vp.height + 1,
    `single window: the 📱 pop-up shows in the host panel, all of it in sight (${Math.round(popAt.y)}–${Math.round(popAt.y + popAt.height)}, the stage ends at ${Math.round(stageAt.y + stageAt.height)})`,
  );
  assert(
    /^[A-Z]{4}$/.test(await pop.locator('.code').innerText()) && (await pop.locator('[data-code-masked]').count()) === 0,
    'with the join code on stream (the default), the pop-up shows it',
  );
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });

  // ---------- Exit › Keep & leave keeps the room: the phones wait, Resume goes back into it ----------
  const closes = () => page.evaluate(() => window.__room.sent.filter((m) => m.t === 'close').length);
  const exitKeep = async () => {
    await page.getByRole('button', { name: 'Exit' }).click();
    await page.waitForTimeout(450);
    await keepAndLeave(page);
  };
  await exitKeep();
  const roomBar = statusBarIn(page).locator('.room-bar');
  await roomBar.getByText('BCDF').waitFor();
  await stateIs((s) => s.status?.text === 'The host is setting up — hang on');
  await page.waitForTimeout(300);
  assert((await closes()) === 0, 'Keep & leave keeps the buzzer room: phones are told the host is setting up, not that the game is over');
  assert(
    (await roomBar.innerText()).includes('Resume game goes back into it'),
    'the bar over the editor says the room is still open, and that Resume game (not ▶ Play) goes back into it',
  );
  assert(
    (await statusBarIn(page).count()) === 1 && (await statusBarIn(page).locator('.kept').count()) === 1,
    'one status bar over the editor: the room and the kept game on it',
  );
  assert(await page.evaluate(() => document.scrollingElement.scrollHeight <= window.innerHeight), 'the page itself doesn’t scroll (the bar stays in sight)');
  assert((await page.getByRole('button', { name: 'Resume with my edits' }).count()) === 0, 'nothing was edited: no "Resume with my edits"');
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await hostPanelIn(page).locator('.chip').waitFor();
  await page.waitForTimeout(300);
  assert((await page.evaluate(() => window.__room.posts)) === 3 && (await closes()) === 0, 'Resume goes back into the same room BCDF (no new room)');
  assert((await hostPanelIn(page).locator('.chip').innerText()).startsWith('📱'), 'the 📱 chip is back in the host panel');

  // ---------- Another game: the room and its players carry over ----------
  await exitKeep();
  await roomBar.waitFor();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await roomBar.getByText('▶ Play asks to keep it for this game').waitFor();
  assert(true, 'with another game open, the bar says ▶ Play asks to keep the room for it');
  await addClassicRounds(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  const keepAsk = page.getByRole('alertdialog', { name: 'Keep buzzer room BCDF and its 5 players?' });
  await keepAsk.waitFor();
  assert(
    (await page.evaluate(() => document.activeElement?.textContent.trim())) === 'Keep room & players',
    '▶ Play asks: keep buzzer room BCDF and its 5 players? (Keep room & players focused)',
  );
  await page.keyboard.press('Enter');
  await card.getByLabel('Room code BCDF').waitFor();
  assert((await page.locator('.pregame input.name').count()) === 5, 'the 5 players come along');
  assert(await card.getByLabel(/Buzzer mode/).isChecked(), 'Buzzer mode stays on');
  await stateIs((s) => s.seats.length === 5);
  assert((await page.evaluate(() => window.__room.posts)) === 3 && (await closes()) === 0, 'same room, same seats: nobody joins again');
  // This game keeps the join code off the stream (📺 On stream): in one window the 📱 pop-up, on stream there, doesn't
  // print it either.
  await (await openOnStream(page)).getByLabel(/Show the phone buzzers' join code/).uncheck();

  // ---------- ▶ Next game… from the results: the phones wait for the next game (not the last one's places) ----------
  // (Buzz Night is still kept to resume, with Player 1's $200: Start asks before replacing it.)
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const replaceAsk = page.locator('.actions [data-start-ask]');
  await replaceAsk.waitFor();
  assert(
    (await replaceAsk.innerText()).includes('The game in progress (Jeopardy!, round 1 of 2) is discarded'),
    'Start with Buzz Night kept to resume asks first: the game in progress is discarded',
  );
  await page.waitForTimeout(450);
  await replaceAsk.getByRole('button', { name: 'Start new game' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  {
    await chip.click();
    await pop.waitFor();
    const said = await pop.innerText();
    assert(
      (await pop.locator('[data-code-masked]').innerText()) === '••••' &&
        !said.includes('BCDF') &&
        (await pop.getByRole('button', { name: '📋 Copy link' }).isVisible()),
      `single window, the join code hidden from the stream: the 📱 pop-up (on stream) says •••• in place of BCDF, and keeps 📋 Copy link (${said.split('\n')[0]})`,
    );
    await page.keyboard.press('Escape');
    await pop.waitFor({ state: 'detached' });
  }
  await page.waitForTimeout(450);
  await page.locator('.rn > button').last().click();
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await statusLineIn(page).innerText()).includes('Title card')) await page.keyboard.press('n');
  const plays = finalControlsIn(page).locator('.wagers input[data-plays]');
  await plays.first().waitFor();
  // One player plays it, with a phone in a room too old for answers: the panel says they answer out loud.
  for (let i = 1; i < (await plays.count()); i++) await plays.nth(i).uncheck();
  // (On $0 they could wager up to $2,000: the host types their $0.)
  await finalControlsIn(page).locator('.wagers input[data-wager]').first().fill('0');
  await say({ t: 'phones', phones: [{ conn: 'c1', seatId: (await state()).seats[0].id, connected: true }] });
  const outLoud = finalControlsIn(page).getByText('This buzzer server can’t take answers from phones (it’s an older one): players answer out loud.');
  await mainButton(page, 'Show question ▶').click();
  await outLoud.waitFor();
  await mainButton(page, '👁 Reveal answer').click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(page);
  await statusLineIn(page, { hasText: 'Answer on screen' }).waitFor();
  assert(await outLoud.isVisible(), 'a Final with a room too old for answers: the panel says players answer out loud');
  // The room back after the question, saying now it takes them (as one started then would): the answers never began,
  // so no ✍ block says none came in. (A new socket's welcome is heard as it opens: once open, the room is back.)
  const socketsNow = await page.evaluate(() => {
    const r = window.__room;
    r.older = r.features;
    r.features = [...(r.features ?? []), 'answers'];
    window.__drop();
    return r.sockets.length;
  });
  await page.waitForFunction((n) => window.__room.sockets.length === n + 1 && window.__room.sockets.at(-1).readyState === 1, socketsNow);
  assert(
    !(await outLoud.count()) && !(await finalControlsIn(page).locator('[aria-label="Answers from phones"]').count()),
    'the room back with answers after the question: no answers block for a Final whose phones were never asked',
  );
  await page.evaluate(() => (window.__room.features = window.__room.older));
  await mainButton(page, 'Start player reveals ▶').click();
  await finalControlsIn(page).locator('.pl.cur').waitFor();
  await page.keyboard.press('c');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('🏆 Results'));
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await stateIs((s) => s.over === true);
  const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
  await page.getByRole('button', { name: '▶ Next game…' }).click();
  const openList = page.getByRole('dialog', { name: 'Open a game' });
  if ((await Promise.race([chooser.then(() => 'picker'), openList.waitFor().then(() => 'list')])) === 'list') await page.keyboard.press('Escape');
  await stateIs((s) => s.status?.text === 'The host is setting up — hang on' && !s.over);
  assert(true, 'game over › ▶ Next game…: the phones are told the host is setting up (no longer where they came)');

  // ---------- ⏹ Close the room… (a phone is in it: asked first) ----------
  await roomBar.getByRole('button', { name: '⏹ Close the room…' }).click();
  await statusBarIn(page).getByRole('alertdialog', { name: 'Close the room?' }).getByRole('button', { name: 'Close the room' }).click();
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'close'));
  await roomBar.waitFor({ state: 'detached' });
  assert(true, '⏹ Close the room… closes it (phones are told the game is over)');

  // ---------- A room kept in the editor that ended meanwhile is forgotten (not "still open", no dead code to share) ----------
  await page.getByRole('button', { name: '▶ Play' }).click();
  const buzzerMode = card.getByLabel(/Buzzer mode/);
  await buzzerMode.waitFor();
  await page.locator('.pregame input.name').nth(4).waitFor();
  assert(
    (await page.locator('.pregame input.name').count()) === 5,
    'the 5 players kept with the room are this game’s own now: still listed once the room is closed',
  );
  if (!(await buzzerMode.isChecked())) await buzzerMode.check();
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code BCDF').waitFor();
  await page.getByRole('button', { name: '◀ Back to editor' }).click();
  await roomBar.getByText('BCDF').waitFor();
  await page.evaluate(() => {
    window.__room.gone = 4004;
    window.__drop();
  });
  await roomBar.waitFor({ state: 'detached' });
  await toastsIn(page, { hasText: 'Buzzer room BCDF has ended' }).waitFor();
  assert(true, 'a room kept in the editor that has ended is forgotten: the bar stops saying it’s open, and the host is told');
  await page.getByRole('button', { name: '▶ Play' }).click();
  await card
    .getByRole('alert')
    .getByText(/This buzzer room has ended/)
    .waitFor();
  assert(
    (await card.getByRole('button', { name: '▶ Start the room' }).isVisible()) &&
      (await card.getByLabel('Room code BCDF').count()) === 0 &&
      (await card.getByRole('img', { name: /QR code/ }).count()) === 0,
    '▶ Play then says it ended and offers a new room: no code, link or QR code of the dead one',
  );

  // ---------- A game kept to resume after a reload: Discard, or a fresh game started, closes its room too ----------
  /** Start the room and a game, wait until the game is saved with it, then reload: the editor keeps it to resume. */
  const playThenReload = async () => {
    await page.evaluate(() => (window.__room.gone = 0));
    // (A game with no players needs some to start.)
    if (!(await page.locator('.pregame input.name').count())) await addPlayers(page, 2);
    await card.getByRole('button', { name: '▶ Start the room' }).click();
    await card.getByLabel('Room code BCDF').waitFor();
    const since = await page.evaluate(() => Date.now());
    await startNewGame(page);
    await page.getByRole('button', { name: 'Skip intro' }).click();
    const saved = () =>
      page.evaluate(
        (since) =>
          new Promise((ok) => {
            const q = indexedDB.open('keyval-store');
            q.onerror = () => ok(false);
            q.onsuccess = () => {
              const g = q.result.transaction('keyval').objectStore('keyval').get('playSession');
              g.onerror = () => ok(false);
              g.onsuccess = () => {
                q.result.close();
                ok(!!g.result && g.result.savedAt >= since && g.result.session.remote?.code === 'BCDF');
              };
            };
          }),
        since,
      );
    await until(saved, { timeout: 10_000, every: 100 });
    assert(await saved(), 'the game in progress is saved with its buzzer room');
    await page.reload();
    // (One window: it reopens on the game's cover; Go to the editor shows what's kept.)
    await page.locator('.boot-cover').getByRole('button', { name: 'Go to the editor' }).click();
    await statusBarIn(page).locator('.kept').getByText('⏸ Kept to resume:').waitFor();
  };
  await playThenReload();
  assert(
    (await statusBarIn(page).locator('.room-bar').count()) === 0,
    'after a reload mid-game the editor keeps the game to resume (its room isn’t kept on its own)',
  );
  await statusBarIn(page).locator('.kept').getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard', exact: true }).click();
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'close'));
  assert(true, 'Discard closes the kept game’s buzzer room: its phones are told the game is over (not "hang on" for hours)');
  await page.getByRole('button', { name: '▶ Play' }).click();
  await playThenReload();
  await page.getByRole('button', { name: '▶ Play' }).click();
  const resumeCard = page.locator('.resume-card');
  await resumeCard.getByText('Its phones wait in room BCDF').waitFor();
  // A room started here that no phone joined doesn't take the game from its own: ▶ Resume it goes back to the phones
  // waiting there (not told the game is over), and the empty one closes.
  await page.evaluate(() => (window.__room.code = 'GHJK'));
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code GHJK').waitFor();
  assert(
    await resumeCard.getByText('Its phones wait in room BCDF').isVisible(),
    'after a reload mid-game the pre-game screen says ▶ Resume it goes back to the game’s room, a room started here or not',
  );
  const from = await page.evaluate(() => window.__room.sockets.length);
  await resumeCard.getByRole('button', { name: '▶ Resume it' }).click();
  await page.waitForFunction((from) => window.__room.sockets.slice(from).some((s) => s.url.includes('/ws/BCDF') && s.sent.some((m) => m.t === 'state')), from);
  await page.waitForFunction(() => window.__room.sockets.some((s) => s.url.includes('/ws/GHJK') && s.sent.some((m) => m.t === 'close')));
  assert(
    await page.evaluate(
      (from) =>
        !window.__room.sockets.slice(from).some((s) => s.url.includes('/ws/BCDF') && s.sent.some((m) => m.t === 'close' || (m.t === 'state' && m.state.over))),
      from,
    ),
    'and it does: the game plays on in room BCDF (its phones aren’t told it’s over), and the empty room GHJK is closed',
  );
  // So does ◀ Back to editor: the editor's Resume game then goes back to room BCDF too.
  const overToBCDF = () =>
    page.evaluate(
      () =>
        window.__room.sockets
          .filter((s) => s.url.includes('/ws/BCDF'))
          .flatMap((s) => s.sent)
          .filter((m) => m.t === 'close' || (m.t === 'state' && m.state.over)).length,
    );
  await page.reload();
  await page.locator('.boot-cover').getByRole('button', { name: 'Go to the editor' }).click();
  await statusBarIn(page).locator('.kept').getByText('⏸ Kept to resume:').waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await resumeCard.getByText('Its phones wait in room BCDF').waitFor();
  await page.evaluate(() => (window.__room.code = 'KLMN'));
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code KLMN').waitFor();
  await page.getByRole('button', { name: '◀ Back to editor' }).click();
  await page.waitForFunction(() => window.__room.sockets.some((s) => s.url.includes('/ws/KLMN') && s.sent.some((m) => m.t === 'close')));
  await toastsIn(page, { hasText: 'Room KLMN closed (no phone had joined it): Resume game goes back to room BCDF' }).waitFor();
  assert(
    (await statusBarIn(page).locator('.room-bar').count()) === 0,
    '◀ Back to editor closes a room started there that no phone joined, while the kept game’s phones wait in theirs (and says so)',
  );
  await statusBarIn(page).locator('.kept').getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await page.waitForFunction(() => window.__room.sockets.some((s) => s.url.includes('/ws/BCDF') && s.sent.some((m) => m.t === 'state')));
  await page.waitForTimeout(300);
  assert((await overToBCDF()) === 0, 'and the editor’s Resume game goes back to room BCDF, its phones not told the game is over');
  // A kept game's room that has ended isn't waited for: ▶ Resume it keeps the room started here.
  await page.reload();
  await page.locator('.boot-cover').getByRole('button', { name: 'Go to the editor' }).click();
  await statusBarIn(page).locator('.kept').getByText('⏸ Kept to resume:').waitFor();
  await page.evaluate(() => (window.__room.ended = ['BCDF']));
  await page.getByRole('button', { name: '▶ Play' }).click();
  await resumeCard.waitFor();
  await page.waitForFunction(() => window.__room.lookups > 0);
  await page.locator('.live-check li', { hasText: 'start the room' }).waitFor();
  assert(
    (await resumeCard.getByText('Its phones wait in room').count()) === 0 &&
      (await page.locator('.live-check li', { hasText: 'wait in room BCDF' }).count()) === 0,
    'a kept game whose room has ended: the pre-game screen doesn’t say its phones wait there, and ✅ Before you start says to start the room',
  );
  await page.evaluate(() => (window.__room.code = 'PQRS'));
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code PQRS').waitFor();
  const atPQRS = await page.evaluate(
    () =>
      window.__room.sockets
        .filter((s) => s.url.includes('/ws/PQRS'))
        .flatMap((s) => s.sent)
        .filter((m) => m.t === 'state').length,
  );
  await resumeCard.getByRole('button', { name: '▶ Resume it' }).click();
  await hostPanelIn(page).locator('.chip').waitFor();
  await page.waitForFunction(
    (n) =>
      window.__room.sockets
        .filter((s) => s.url.includes('/ws/PQRS'))
        .flatMap((s) => s.sent)
        .filter((m) => m.t === 'state').length > n,
    atPQRS,
  );
  await page.waitForTimeout(300);
  assert(
    await page.evaluate(() => !window.__room.sockets.some((s) => s.url.includes('/ws/PQRS') && s.sent.some((m) => m.t === 'close'))),
    'and ▶ Resume it plays on in the room started there (PQRS), not in the one that ended',
  );
  // 100 points for the first player on the board: the kept game now has something Start would throw away (saved first).
  await page.keyboard.press('1');
  await awardRowIn(page).getByLabel('Amount').fill('100');
  await awardRowIn(page).getByLabel('Amount').press('Enter');
  await until(async () => (await stored(page))?.session?.scoreLog?.some((e) => e.delta === 100), { timeout: 10_000, every: 100 });
  assert(
    (await stored(page))?.session?.scoreLog?.some((e) => e.delta === 100),
    'the points are saved with the game in progress',
  );
  await page.reload();
  await page.locator('.boot-cover').getByRole('button', { name: 'Go to the editor' }).click();
  await statusBarIn(page).locator('.kept').getByText('⏸ Kept to resume:').waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await resumeCard.waitFor();
  const keptSays = (await resumeCard.innerText()).replace(/\s+/g, ' ');
  assert(
    /⏸ Game in progress: .+ · .+ \$100.* · saved /.test(keptSays),
    `the card says what the kept game is: its round, its scores, when it was saved (${keptSays})`,
  );
  await card.getByLabel(/Buzzer mode/).uncheck();
  // (The players added before the reload are the game's own only once the game itself is saved, which a slow machine
  // may not have done by then: a fresh game needs some to start.)
  if (!(await page.locator('.pregame input.name').count())) await addPlayers(page, 2);
  await page.locator('.pregame-top h1').click();
  // Ctrl+Enter twice at once (a habit): the first asks, the second (that soon after it) doesn't answer. Twice in one go,
  // then once more as the question shows, its Not yet with the keys (as a real double press lands): they stay there.
  const keysAfter = await page.evaluate(async () => {
    const press = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
    for (let i = 0; i < 2; i++) press();
    for (let i = 0; i < 60 && !document.querySelector('.actions [data-start-ask] .ia'); i++) await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    press();
    return document.activeElement?.textContent.trim();
  });
  assert(keysAfter === 'Not yet', `a second Ctrl+Enter as the question shows leaves the keys on Not yet (${keysAfter})`);
  const discard = page.locator('.actions [data-start-ask] .ia');
  await discard.getByText(/^Start a new game\? The game in progress \(.+\) is discarded\.$/).waitFor();
  const discardButtons = await discard.getByRole('button').allInnerTexts();
  assert(
    (await page.locator('.pregame').count()) === 1 &&
      discardButtons.join(' | ') === 'Not yet | ▶ Resume it instead | Start new game' &&
      (await discard.getByRole('button', { name: 'Not yet' }).evaluate((b) => b === document.activeElement)) &&
      (await discard.getByRole('button', { name: 'Start new game' }).evaluate((b) => b.classList.contains('bad'))),
    `Start asks before throwing away a game with points, Not yet first with the keys, Start new game red; a quick second Ctrl+Enter doesn't answer it (${discardButtons.join(' | ')})`,
  );
  // A click on the blue Start game ▶ beside it, later (as if the first didn't take), doesn't answer it: the keys go back
  // to Not yet. A later Ctrl+Enter (the keys on Not yet) answers Start new game.
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.waitForTimeout(300);
  assert(
    (await page.locator('.pregame').count()) === 1 &&
      (await discard.count()) === 1 &&
      (await discard.getByRole('button', { name: 'Not yet' }).evaluate((b) => b === document.activeElement)),
    'a click on Start game ▶ while it asks doesn’t answer the question (its red Start new game does): the keys go to Not yet',
  );
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => window.__room.sent.some((m) => m.t === 'close'));
  await page.locator('.pregame').waitFor({ state: 'detached' });
  assert(true, 'so does starting a fresh game instead of resuming it (a later Ctrl+Enter answers Start new game: it replaces the kept game, its room too)');

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('remotebuzz e2e passed');
} catch (e) {
  await failureShots('remotebuzz', browser);
  throw e;
} finally {
  await browser.close();
}
