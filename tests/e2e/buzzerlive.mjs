// @ts-check
// Phone buzzers, both halves together: the built app hosts a game against the real buzzer room (buzzer/ under
// `wrangler dev`, local, no Cloudflare account) and two phones play on the real phone page: the queue, a wrong answer,
// → Next in line, ↺ Reset buzzers, and a tie settled with 🏁 Roll-off: who answers. Needs `npm ci` in buzzer/.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  anyway,
  checkItem,
  goOnCheck,
  openOnStream,
  openRules,
  playWithPlayers,
  quick,
  startRoomOn,
  tap,
  tieThem,
  failureShots,
  assert,
  sleep,
  launchChromium,
  startBuzzer,
  boardIn,
  boardTilesIn,
  hostPanelIn,
  playerRowsIn,
  stageBoxIn,
  statusBarIn,
  keepAndLeave,
} from './helpers.mjs';

const file = appFile();
const buzzer = await startBuzzer('buzzer-live-');
const { base } = buzzer;

let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
try {
  browser = await launchChromium();

  // ---------- The host: buzzer mode (on the pre-game card), opened by the host ----------
  const hostCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await hostCtx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const host = watch(await hostCtx.newPage(), 'host');
  // The host's line to the room, passed through Playwright so the test can cut it.
  const hostTap = await tap(host);
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);
  await playWithPlayers(host, 2);
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  // (When the buzzers open is in ⚖ Rules › Countdown, with phone buzzers on.)
  await (await openRules(host)).getByLabel('Open the buzzers').selectOption('host');
  // No negative scores: a wrong answer from a player on $0 takes nothing, but still locks them out (below).
  const neg = (await openRules(host)).getByLabel('Allow negative scores');
  await neg.uncheck();
  const code = await startRoomOn(card, { keys: true });
  assert(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(code), `the app made a real room (${code})`);
  await host.waitForFunction(() => document.activeElement?.textContent === '📋 Copy link');
  assert(true, '▶ Start the room pressed with the keys: they go on to 📋 Copy link beside the code (not the page)');
  assert((await card.getByRole('link').innerText()) === `${base}/${code}`, 'the join link points at the room server');
  // Ctrl+Enter on the join screen, no phone in yet: Start's question shows on the set-up page, never unseen under it.
  await openOnStream(host);
  await host.getByRole('button', { name: '📺 Show the Starting soon card' }).click();
  await host.locator('[data-join-screen]').waitFor();
  await host.keyboard.press('Control+Enter');
  const notInAsk = host.locator('.actions [data-start-ask]');
  await notInAsk.waitFor();
  assert(
    (await host.locator('[data-join-screen]').count()) === 0 && (await notInAsk.innerText()).includes('Start anyway?'),
    `Ctrl+Enter on the join screen goes back to the set-up page, where Start's question shows (${(await notInAsk.innerText()).replace(/\s+/g, ' ')})`,
  );
  await notInAsk.getByRole('button', { name: 'Not yet' }).click();
  await notInAsk.waitFor({ state: 'detached' });

  // ---------- Two phones join ----------
  const taps = new Map();
  const phone = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const p = watch(await ctx.newPage(), name);
    taps.set(p, await tap(p));
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name }).click();
    await p.locator('#me').getByText(name).waitFor();
    return p;
  };
  const p1 = await phone('Player 1');
  const p2 = await phone('Player 2');
  await card.getByText('2 of 2 players joined').waitFor();
  assert(true, 'both phones took their seats and the host sees them joined');

  const big = (p) => p.locator('#buzz-big');
  const small = (p) => p.locator('#buzz-small');
  const press = (p) => p.locator('#buzz').dispatchEvent('pointerdown');
  const selected = () => playerRowsIn(host).locator('.sel[aria-pressed="true"]').allInnerTexts();

  // ---------- The pre-game screen's room survives a reload, and going back to the editor ----------
  await small(p1).getByText('The game starts soon').waitFor();
  await host.reload();
  await host.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await card.locator(`[aria-label="Room code ${code}"]`).waitFor();
  await card.getByText('2 of 2 players joined').waitFor();
  assert(true, 'a reload on the pre-game screen comes back to it, in the same room, the phones still joined');
  assert(
    (await (await openRules(host)).getByLabel('Open the buzzers').inputValue()) === 'host' &&
      !(await (await openRules(host)).getByLabel('Allow negative scores').isChecked()),
    'with the settings changed just before it (the buzzers open when the host says, no negative scores)',
  );
  await host.getByRole('button', { name: '◀ Back to editor' }).click();
  const bar = host.locator('.room-bar');
  await bar.waitFor();
  assert((await bar.innerText()).includes(code), `◀ Back to editor keeps the room open (the editor says "The buzzer room ${code} is still open")`);
  await small(p1).getByText('The host is setting up — hang on').waitFor();
  assert((await big(p1).innerText()) === 'Player 1', 'the phones stay in their seats: "The host is setting up — hang on"');
  // (Meanwhile the stage gets a magenta background for OBS's chroma key: a phone can't pick a colour it would take out.)
  await host.getByRole('button', { name: '🎨 Theme' }).click();
  await host.getByLabel('Stage background (OBS)').selectOption('magenta');
  await host.getByRole('button', { name: '▶ Play' }).click();
  await card.locator(`[aria-label="Room code ${code}"]`).waitFor();
  await card.getByText('2 of 2 players joined').waitFor();
  await small(p2).getByText('The game starts soon').waitFor();
  assert(true, '▶ Play goes back into the same room: same code, both phones still joined');

  // ---------- 📺 Show the Starting soon card (one window): the room's QR code, code and lineup on the stage ----------
  // (With a countdown running: it's on the card too.)
  await openOnStream(host);
  await host.getByRole('button', { name: '▶ Start countdown' }).click();
  await host.getByRole('button', { name: '📺 Show the Starting soon card' }).click();
  const joinScreen = host.locator('[data-join-screen]');
  await joinScreen
    .locator('.soon-count')
    .getByText(/^\d+:\d\d$/)
    .waitFor();
  await joinScreen.locator('.join-code').getByText(code).waitFor();
  const lineupSaid = await joinScreen.locator('.lineup').innerText();
  assert(
    (await joinScreen.getByRole('img', { name: 'QR code to join on your phone' }).count()) === 1 &&
      /📱\s*Player 1/.test(lineupSaid) &&
      /📱\s*Player 2/.test(lineupSaid) &&
      (await joinScreen.getByRole('status').innerText()).includes(code) &&
      /^Starting in \d+:\d\d/.test(await joinScreen.locator('[data-join-soon]').innerText()),
    `📺 Show the Starting soon card puts the card on the stage: the QR code, the room code, who's in (📱), its countdown in the host line too (${lineupSaid.replace(/\s+/g, ' ')})`,
  );
  await host.keyboard.press('Escape');
  await joinScreen.waitFor({ state: 'detached' });
  await host.getByRole('button', { name: 'Stop countdown' }).click();
  await card.getByText('2 of 2 players joined').waitFor();
  assert(true, 'Esc goes back to the set-up page');

  // ---------- 🔔 Test the buzzers: a practice race before the game (no points, nothing in the log) ----------
  const buzzTest = host.locator('[data-buzz-test]');
  await buzzTest.getByRole('button', { name: '🔔 Test the buzzers' }).click();
  await big(p1).getByText('Get ready…').waitFor();
  // Player 2 jumps the gun: too early, locked out as in the game.
  await press(p2);
  await big(p2).getByText('Too early').waitFor();
  await big(p1).getByText('BUZZ!').waitFor();
  await buzzTest.getByText('🔔 Buzzers open: buzz now!').waitFor();
  await press(p1);
  await buzzTest.getByText(/^1\. Player 1 · \d\.\d\d s$/).waitFor();
  // The phones say it's a test, not that someone is answering (the game hasn't started).
  await big(p1).getByText('You were first!').waitFor();
  await small(p2)
    .getByText(/Player 1 was first/)
    .waitFor();
  const p1Small = await small(p1).innerText();
  const p2Says = `${await big(p2).innerText()} | ${await small(p2).innerText()}`;
  assert(
    /practice/i.test(p1Small) && !/answering/i.test(p2Says),
    `the phones say it's a practice: "You were first!" on the fastest (${p1Small}), "Player 1 was first" on the other, not "is answering" (${p2Says})`,
  );
  const testRows = await buzzTest.getByRole('list', { name: 'Buzzer test' }).locator('li').allInnerTexts();
  assert(
    testRows.length === 2 && testRows[1] === '⚠ Player 2: no buzz in time',
    `🔔 Test the buzzers: the phones light up after "Get ready…", and the host sees who buzzed with their reaction time, and the phone that was too early and never buzzed again: no buzz in time (${testRows.join(' | ')})`,
  );
  await buzzTest.getByRole('button', { name: '■ Done' }).click();
  await small(p1).getByText('The game starts soon').waitFor();
  await small(p2).getByText('The game starts soon').waitFor();
  assert(
    (await buzzTest.getByRole('button', { name: '🔔 Test again' }).isEnabled()) && (await buzzTest.locator('li').count()) === 2,
    '■ Done sends the phones back to "The game starts soon"; the results stay, with 🔔 Test again',
  );

  // ---------- A phone picks its own colour (another player's is struck through) ----------
  await p1.getByRole('button', { name: '🎨 Change your color' }).click();
  const colours = p1.getByRole('group', { name: 'Pick your color' });
  const takenSwatch = colours.getByRole('button', { name: 'sky blue (another player has it)' });
  const takenLook = await takenSwatch.evaluate((e) => ({
    opacity: getComputedStyle(e).opacity,
    border: getComputedStyle(e).borderTopStyle,
    strike: getComputedStyle(e, '::after').backgroundImage.includes('gradient'),
  }));
  assert(
    (await takenSwatch.isDisabled()) &&
      takenLook.opacity === '1' &&
      takenLook.border === 'dashed' &&
      takenLook.strike &&
      (await colours.locator('[aria-pressed="true"]').count()) === 1,
    `the phone shows the colours: its own ticked, Player 2’s in its own colour, struck through with a dashed edge (not a darker colour to pick) (${JSON.stringify(takenLook)})`,
  );
  // A tap on it says why nothing happens; the colours stay open.
  await takenSwatch.click({ force: true });
  await p1.locator('#colors-note').getByText('Another player has that color: pick another.', { exact: true }).waitFor();
  assert(await colours.isVisible(), 'a tap on a taken colour says another player has it, and the colours stay open');
  await colours.getByRole('button', { name: 'yellow', exact: true }).click();
  await p1.waitForFunction(() => getComputedStyle(document.getElementById('buzz')).getPropertyValue('--seat').trim() === '#f0e442');
  assert(await colours.isHidden(), 'picking one shuts the picker, and the phone’s buzzer turns that colour');

  // ---------- A clue: closed, then opened with U ----------
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  // (The buzzer test counted for nothing: no step of its own to undo, every score 0.)
  await stageBoxIn(host).locator('.plate').nth(1).waitFor();
  const undoSays = (await hostPanelIn(host).getByRole('button', { name: /Undo/ }).getAttribute('title')) ?? '';
  const platesSay = await stageBoxIn(host).locator('.plate').allInnerTexts();
  assert(
    !/buzz|test/i.test(undoSays) && platesSay.length === 2 && platesSay.every((t) => /\$0/.test(t)),
    `after 🔔 Test the buzzers the game starts with no step of it to undo and every score at $0 (${undoSays} | ${platesSay.join(' | ').replace(/\s+/g, ' ')})`,
  );
  // …and nothing of it in the 📜 Log: no buzz, no score, no pick.
  const logBtn = hostPanelIn(host).getByRole('button', { name: '📜 Log' });
  await logBtn.click();
  const log = host.locator('aside[aria-label="Log"]');
  await log.waitFor();
  const logSays = (await log.innerText()).replace(/\s+/g, ' ');
  assert(
    (await log.getByText('Nothing yet. Scores, moves, tokens and rolls show up here').count()) === 1 && !/Player [12]|buzz/i.test(logSays),
    `…and the 📜 Log has nothing of it: no entry at all (${logSays})`,
  );
  await log.getByRole('button', { name: 'Close' }).click();
  await log.waitFor({ state: 'detached' });
  // The join code, small, in a corner of the stream: on the board, at the end of the score bar, never over a tile.
  const badge = stageBoxIn(host).locator('.join-badge');
  await badge.waitFor();
  const clash = await host.evaluate(() => {
    const b = document.querySelector('.stage-box .join-badge').getBoundingClientRect();
    const hit = (el) => {
      const r = el.getBoundingClientRect();
      return r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom;
    };
    return [...document.querySelectorAll('.stage-box .board .tile, .stage-box .plate')].filter(hit).length;
  });
  if (process.env.SCREENSHOTS) await host.screenshot({ path: `${process.env.SCREENSHOTS}/buzzer-live-board.png` });
  assert((await badge.innerText()).includes(code) && clash === 0, 'the join code shows in a corner of the stream during the game, over no tile or score plate');
  const plate1 = stageBoxIn(host).locator('.plate', { hasText: 'Player 1' });

  // ---------- Any other colour, from the page's own picker: on the phone's buzzer as it moves, to the host with OK ----------
  const plateColour = () => plate1.locator('.name').evaluate((e) => getComputedStyle(e).backgroundColor);
  const seatOf = (p) => p.evaluate(() => getComputedStyle(document.getElementById('buzz')).getPropertyValue('--seat').trim());
  const plateIs = (rgb) =>
    host.waitForFunction(
      (rgb) =>
        [...document.querySelectorAll('.stage-box .plate')].some(
          (p) => p.textContent.includes('Player 1') && getComputedStyle(p.querySelector('.name')).backgroundColor === rgb,
        ),
      rgb,
    );
  const picker = p1.getByRole('dialog', { name: 'Pick any color' });
  const hexBox = picker.getByLabel('Hex');
  const okBtn = picker.getByRole('button', { name: 'OK' });
  const openAny = async () => {
    await p1.getByRole('button', { name: '🎨 Change your color' }).click();
    await colours.getByRole('button', { name: /^Pick any color/ }).click();
    await picker.waitFor();
  };
  assert((await plateColour()) === 'rgb(240, 228, 66)', 'Player 1’s plate on the stream is the yellow the phone picked');
  await openAny();
  assert(
    (await hexBox.inputValue()) === '#f0e442' && (await p1.evaluate(() => document.activeElement?.id)) === 'any-sq',
    '＋ Pick any color opens the page’s own picker on the player’s colour, the keys on its square',
  );
  // A drag on the square (a finger or the mouse): the buzzer follows as it moves, nothing sent.
  const sq = picker.getByRole('slider', { name: 'Color and brightness' });
  const box = await sq.boundingBox();
  await p1.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1);
  await p1.mouse.down();
  await p1.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 4 });
  const midDrag = await seatOf(p1);
  await p1.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.7, { steps: 4 });
  await p1.mouse.up();
  const afterDrag = await seatOf(p1);
  assert(
    midDrag !== '#f0e442' &&
      afterDrag !== midDrag &&
      (await hexBox.inputValue()) === afterDrag &&
      Math.abs(Number(/^Color (\d+)%/.exec(await sq.getAttribute('aria-valuetext'))?.[1]) - 80) <= 1,
    `dragging the square shows on the phone’s buzzer as it moves (${midDrag}, then ${afterDrag}), and in the Hex box`,
  );
  // A small phone held upright: the sheet leaves the top of the buzzer in sight, so the colour shows there as it moves.
  for (const [width, height] of [
    [320, 568],
    [360, 640],
  ]) {
    await p1.setViewportSize({ width, height });
    const seen = await p1.evaluate(
      () => document.getElementById('any').getBoundingClientRect().top - Math.max(0, document.getElementById('buzz').getBoundingClientRect().top),
    );
    if (process.env.SCREENSHOTS) await p1.screenshot({ path: `${process.env.SCREENSHOTS}/buzzer-any-color-${width}x${height}.png` });
    assert(seen >= 60, `at ${width}x${height} the picker leaves ${Math.round(seen)}px of the buzzer in sight above it`);
  }
  await p1.setViewportSize({ width: 390, height: 760 });
  if (process.env.SCREENSHOTS) {
    // A phone's size, then on its side.
    await p1.setViewportSize({ width: 390, height: 844 });
    await p1.screenshot({ path: `${process.env.SCREENSHOTS}/buzzer-any-color.png` });
    await p1.setViewportSize({ width: 844, height: 390 });
    await p1.screenshot({ path: `${process.env.SCREENSHOTS}/buzzer-any-color-landscape.png` });
    await p1.setViewportSize({ width: 390, height: 760 });
  }
  // The arrow keys on the hue strip.
  const hue = picker.getByRole('slider', { name: 'Hue' });
  const h0 = Number(await hue.getAttribute('aria-valuenow'));
  await hue.focus();
  await p1.keyboard.press('Shift+ArrowRight');
  await p1.keyboard.press('ArrowRight');
  assert(
    Number(await hue.getAttribute('aria-valuenow')) === Math.min(360, h0 + 11) && (await seatOf(p1)) !== afterDrag,
    'the arrow keys move the hue strip (Shift: ten at a time), the buzzer with it',
  );
  await sleep(400);
  assert((await plateColour()) === 'rgb(240, 228, 66)', 'nothing is sent while it moves: the plate on the stream is still yellow');
  // Cancel: the colour they had, the palette still open.
  await picker.getByRole('button', { name: 'Cancel' }).click();
  await picker.waitFor({ state: 'hidden' });
  assert(
    (await seatOf(p1)) === '#f0e442' &&
      (await colours.isVisible()) &&
      (await p1.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.dataset.own)) === '',
    'Cancel puts the yellow back on the buzzer, the palette still open and the keys back on ＋',
  );
  await p1.getByRole('button', { name: '🎨 Change your color' }).click();
  // Another player's colour can't be had: OK is off, says why; a tap off it just shuts.
  await openAny();
  await hexBox.fill('#56B4E9');
  await picker.getByText('Another player has this color').waitFor();
  assert(
    (await okBtn.isDisabled()) && (await seatOf(p1)) === '#56b4e9',
    'Player 2’s sky blue typed in: shown on the buzzer, but OK is off: "Another player has this color"',
  );
  await p1.touchscreen.tap(195, 40);
  await picker.waitFor({ state: 'hidden' });
  await sleep(400);
  assert(
    (await seatOf(p1)) === '#f0e442' && (await plateColour()) === 'rgb(240, 228, 66)',
    'a tap off it just shuts it: still yellow, on the phone and the stream',
  );
  // A tap off it keeps a free colour, as the browser's own picker did.
  await openAny();
  await hexBox.fill('abcdef');
  assert((await seatOf(p1)) === '#abcdef', 'six digits typed show at once');
  await p1.touchscreen.tap(195, 40);
  await picker.waitFor({ state: 'hidden' });
  await plateIs('rgb(171, 205, 239)');
  assert(await colours.isHidden(), 'a tap off it keeps the colour: the host has #abcdef, and the palette shuts');
  // A colour the stage's chroma key would take out (magenta, on a magenta key): the host refuses it, so that player
  // never vanishes on stream. (The colour after it, below, gets there: the phone's picks still reach the host.)
  await openAny();
  await hexBox.fill('#ff00ff');
  await okBtn.click();
  await picker.waitFor({ state: 'hidden' });
  await sleep(1000);
  assert((await plateColour()) === 'rgb(171, 205, 239)', 'a keyed-out magenta picked on a magenta chroma key: the host refuses it, the plate keeps #abcdef');
  if (await colours.isVisible()) await p1.getByRole('button', { name: '🎨 Change your color' }).click();
  // OK: on the phone at once, on the stream only once it's pressed.
  await openAny();
  await hexBox.fill('#123456');
  await sleep(400);
  assert((await seatOf(p1)) === '#123456' && (await plateColour()) === 'rgb(171, 205, 239)', '#123456 typed: on the phone’s buzzer, not yet on the stream');
  await okBtn.click();
  await picker.waitFor({ state: 'hidden' });
  await plateIs('rgb(18, 52, 86)');
  assert((await seatOf(p1)) === '#123456', 'OK: the host has the colour the phone picked: Player 1’s plate on the stream is their own #123456');
  await p1.getByRole('button', { name: '🎨 Change your color' }).click();
  assert((await colours.locator('button.own[aria-pressed="true"]').count()) === 1, 'a colour of their own: the palette ticks Pick any color');
  await p1.getByRole('button', { name: '🎨 Change your color' }).click();
  assert((await stageBoxIn(host).locator('.plate .phone').count()) === 2, 'both plates show 📱: their phones are connected');
  await host.keyboard.press('k');
  await stageBoxIn(host).locator('.cover-join .join-code').getByText(code).waitFor();
  const coverJoin = stageBoxIn(host).locator('.cover [data-cover-join]');
  assert(
    (await coverJoin.getByRole('img', { name: 'QR code to join on your phone' }).count()) === 1 && /^📱 Players’ buzzers\s/.test(await coverJoin.innerText()),
    `and on the cover card (K), with its QR code, the code and the link: “📱 Players’ buzzers”, both seats taken (${JSON.stringify(await coverJoin.innerText())})`,
  );
  await host.keyboard.press('k');

  // ---------- 🔔 Test the buzzers between clues: from the 📱 pop-up, on the board (a tile opening ends it) ----------
  const chipBtn = hostPanelIn(host).locator('[aria-controls="phone-pop"]');
  const phonePop = host.getByRole('region', { name: 'Phone buzzers' });
  await chipBtn.click();
  const popTest = phonePop.locator('[data-buzz-test]');
  await popTest.getByRole('button', { name: '🔔 Test the buzzers' }).click();
  await big(p1).getByText('Get ready…').waitFor();
  await popTest.getByText('🔔 Buzzers open: buzz now!').waitFor();
  await big(p1).getByText('BUZZ!').waitFor();
  await press(p1);
  await popTest.getByText(/^1\. Player 1 · \d\.\d\d s$/).waitFor();
  await big(p1).getByText('You were first!').waitFor();
  const midUndo = (await hostPanelIn(host).getByRole('button', { name: /Undo/ }).getAttribute('title')) ?? '';
  assert(
    !/buzz|test/i.test(midUndo) && (await stageBoxIn(host).locator('.plate', { hasText: 'Player 1' }).innerText()).includes('$0'),
    `on the board between clues, the 📱 pop-up’s 🔔 Test the buzzers runs a practice race as before the game: no points, no step (${midUndo})`,
  );
  await popTest.getByRole('button', { name: '■ Done' }).click();
  // Again, then a tile opens while it runs: the race ends, and the clue's buzzers are its own.
  await popTest.getByRole('button', { name: '🔔 Test again' }).click();
  await popTest.getByText(/^(Get ready…|🔔 Buzzers open)/).waitFor();
  await phonePop.getByRole('button', { name: 'Close Phone buzzers' }).click();
  await phonePop.waitFor({ state: 'detached' });
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .first()
    .click();
  await big(p1).getByText('Get ready…').waitFor();
  assert(true, 'opening a clue tells the phones to get ready (buzzers still closed)');
  await chipBtn.click();
  await phonePop.waitFor();
  assert(
    (await phonePop.locator('[data-buzz-test]').count()) === 0 && !/practice/i.test(await small(p1).innerText()),
    'a tile opened while a test ran: it ended (the 📱 pop-up offers none with a clue open, and the phones aren’t on a practice)',
  );
  await phonePop.getByRole('button', { name: 'Close Phone buzzers' }).click();
  await phonePop.waitFor({ state: 'detached' });

  // ---------- ⬛ Cover (K) pauses the phones: no early penalty under it, and the buzzers open afresh after it ----------
  const pausedLine = hostPanelIn(host).locator('[data-phones-paused]');
  const sizes = () =>
    host.evaluate(() =>
      [document.querySelector('[data-stage-box]'), document.querySelector('[data-buzzrow]')].map((e) => {
        const r = /** @type {Element} */ (e).getBoundingClientRect();
        return `${Math.round(r.width)}x${Math.round(r.height)}`;
      }),
    );
  const open = await sizes();
  await host.keyboard.press('k');
  await big(p1).getByText('Be right back').waitFor();
  assert((await small(p1).innerText()) === 'The host paused the game: wait a moment', 'K mid-clue: the phones say the game is paused, in the card’s words');
  await pausedLine.waitFor();
  const covered = await sizes();
  assert(
    JSON.stringify(covered) === JSON.stringify(open),
    `and the host panel says the buzzers are paused under the cover, in the buzzer row: the stage and the row keep their size (${open} → ${covered})`,
  );
  await press(p1);
  await sleep(400);
  assert((await big(p1).innerText()) === 'Be right back', 'a press under the cover does nothing (no "Too early")');
  await host.keyboard.press('k');
  await big(p1).getByText('Get ready…').waitFor();
  assert(await pausedLine.isHidden(), 'K again: "Get ready…" on the phones, with no early lock for the press under the cover');
  await host.keyboard.press('u');
  await big(p1).getByText('BUZZ!').waitFor();
  await big(p2).getByText('BUZZ!').waitFor();
  assert(true, 'U opens the buzzers on both phones');
  const armsBefore = Object.keys(taps.get(p2).armedAt).map(Number);
  await host.keyboard.press('k');
  await big(p2).getByText('Be right back').waitFor();
  await press(p2);
  await sleep(400);
  assert(
    (await big(p2).innerText()) === 'Be right back' && (await selected()).length === 0,
    'the buzzers open, K pauses them: a press under the cover picks nobody',
  );
  await host.keyboard.press('k');
  await big(p1).getByText('BUZZ!').waitFor();
  await big(p2).getByText('BUZZ!').waitFor();
  const armsAfter = Object.keys(taps.get(p2).armedAt).map(Number);
  assert(
    Math.max(...armsAfter) > Math.max(...armsBefore) && (await pausedLine.isHidden()),
    `uncovered, BUZZ! lights up again on a new opening (${Math.max(...armsBefore)} → ${Math.max(...armsAfter)})`,
  );

  // Player 2 buzzes first.
  await press(p2);
  await big(p2).getByText("You're answering!").waitFor();
  await small(p1).getByText('Player 2 is answering').waitFor();
  assert(
    (await big(p1).innerText()) === 'You can still buzz' && (await small(p1).innerText()).includes('next in line'),
    'the other phone is told it can still buzz to be next in line',
  );
  await host.waitForFunction(() => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 2')));
  assert((await selected()).length === 1, 'the first phone in is picked in the host panel; the other phone sees who is answering');
  await press(p1);
  await big(p1).getByText('You’re 2nd in line').waitFor();
  assert(/^\d\.\d\d s behind Player 2$/.test(await small(p1).innerText()), `a second buzz still counts: "You’re 2nd in line — ${await small(p1).innerText()}"`);
  const queue = host.getByRole('list', { name: 'Buzz order' });
  await queue.locator('li', { hasText: 'Player 1' }).waitFor();
  assert(
    (await queue.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').replace(/ \+.*$/, '')).join() === '1. Player 2,2. Player 1',
    'the host panel lists both, fastest first',
  );
  // The host picks Player 1 too (to give both points): that's not letting Player 2 go, so the buzzers stay shut.
  await host.keyboard.press('1');
  await host.waitForFunction(() => document.querySelectorAll('.panel .p .sel[aria-pressed="true"]').length === 2);
  await host.waitForTimeout(600);
  assert(
    (await big(p2).innerText()) === "You're answering!" && !(await big(p1).innerText()).includes('BUZZ'),
    'picking a second player while one answers doesn’t open the buzzers again',
  );
  await host.keyboard.press('1');
  await host.waitForFunction(() => document.querySelectorAll('.panel .p .sel[aria-pressed="true"]').length === 1);

  // Wrong: Player 2 is locked out, and Player 1, next in the buzz order, answers at once (no new opening that a later
  // buzz could jump).
  await host.keyboard.press('Shift+Enter');
  await small(p2).getByText('Player 1 is answering').waitFor();
  await big(p2).getByText('✘ Wrong').waitFor();
  await big(p1).getByText("You're answering!").waitFor();
  await host.waitForFunction(() => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 1')));
  assert(
    (await big(p2).innerText()) === '✘ Wrong' && (await p2.locator('#buzz.wrong').count()) === 1,
    'a wrong answer (on $0, nothing to take) locks Player 2 out (their phone says ✘ Wrong, in red), and Player 1, next in the buzz order, answers without buzzing again',
  );
  // Undone, redone, undone, and wrong again: the buzz order stays, and Player 1 answers again (the buzzers don't open).
  const order = () =>
    queue.locator('li').evaluateAll((ls) =>
      ls
        .map(
          (l) =>
            l.textContent
              .replace(/\s+/g, ' ')
              .replace(/ \+.*$/, '')
              .trim() + (l.classList.contains('now') ? '*' : ''),
        )
        .join(),
    );
  const answering = async (p, other) => {
    await big(p).getByText("You're answering!").waitFor();
    await big(other)
      .getByText(/You’re 2nd in line|Wait|✘ Wrong/)
      .waitFor();
  };
  await host.keyboard.press('Control+z');
  await answering(p2, p1);
  await host.waitForFunction(() => document.querySelector('.buzz-queue li.now')?.textContent.includes('Player 2'));
  assert((await order()) === '1. Player 2*,2. Player 1', `Ctrl+Z: Player 2 answers again, the buzz order kept (${await order()})`);
  assert((await p2.locator('#buzz.wrong').count()) === 0, 'and the undone verdict is gone from Player 2’s phone');
  await host.keyboard.press('Control+y');
  await answering(p1, p2);
  await host.waitForFunction(() => document.querySelector('.buzz-queue li.now')?.textContent.includes('Player 1'));
  assert((await order()) === '1. Player 2,2. Player 1*', 'Ctrl+Y: Player 1 answers, the buzz order kept');
  await host.keyboard.press('Control+z');
  await answering(p2, p1);
  await host.keyboard.press('Shift+Enter');
  await p1.waitForFunction(() => /answering|BUZZ/.test(document.getElementById('buzz-big').textContent));
  assert((await big(p1).innerText()) === "You're answering!", 'wrong again after Ctrl+Z: Player 1, next in the buzz order, answers (the buzzers stay shut)');
  await host.waitForFunction(() => document.querySelector('.buzz-queue li.now')?.textContent.includes('Player 1'));
  assert((await order()) === '1. Player 2,2. Player 1*', 'and the buzz order is still there');
  // A reload mid-clue: the game comes back with Player 1 answering and Player 2 still locked out (not opened afresh).
  await host.waitForTimeout(800); // the game is saved (debounced)
  await host.reload();
  await host.getByRole('button', { name: 'Resume game' }).click();
  await host.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await host.waitForFunction(() => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 1')));
  // (Back in the room: the phones heard the host's state again.)
  await p1.locator('#host-note').waitFor({ state: 'hidden' });
  await host.waitForTimeout(1500);
  assert(
    (await big(p1).innerText()) === "You're answering!" && (await small(p2).innerText()) === 'Player 1 is answering',
    'a host reload mid-clue keeps who is answering (the buzzers are not opened afresh)',
  );
  // Closed too soon (▦ Done ▶ board, then ▦ Done anyway): Ctrl+Z, then the status line's ↶ Reopen, open it again just as
  // it was, the phones too: Player 1 answering, Player 2 still locked out (checked by the wrong answer below).
  const closeIt = async () => {
    await hostPanelIn(host).locator('[data-flow="done"]').click();
    await goOnCheck(host, { ready: true }).waitFor();
    await anyway(host).click();
    await boardIn(stageBoxIn(host)).waitFor();
    await p1.waitForFunction(() => !document.getElementById('buzz-big').textContent.includes('answering'));
  };
  const answeringAgain = async (how) => {
    await big(p1).getByText("You're answering!").waitFor();
    await small(p2).getByText('Player 1 is answering').waitFor();
    await host.waitForFunction(() => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 1')));
    assert((await big(p2).innerText()) !== 'BUZZ!', `${how} opens the clue again as it was on the phones: Player 1 answering, Player 2 can't buzz`);
  };
  await closeIt();
  assert((await big(p1).innerText()) !== "You're answering!", '▦ Done ▶ board closes the clue on the phones');
  await host.keyboard.press('Control+z');
  await answeringAgain('Ctrl+Z after ▦ Done ▶ board');
  await closeIt();
  await hostPanelIn(host).getByRole('button', { name: '↶ Reopen Category 1 $200' }).click();
  await answeringAgain('the status line’s ↶ Reopen');
  // Its Ctrl+Z closes it again, and Ctrl+Y opens it again as it was.
  await host.keyboard.press('Control+z');
  await boardIn(stageBoxIn(host)).waitFor();
  await p1.waitForFunction(() => !document.getElementById('buzz-big').textContent.includes('answering'));
  await host.keyboard.press('Control+y');
  await answeringAgain('Ctrl+Y of ↶ Reopen');
  // Wrong too: everyone has missed it, the buzzers stay closed. ↺ Reset buzzers lets them both buzz again.
  await host.keyboard.press('Shift+Enter');
  await small(p1).getByText('You’ve had your go on this one').waitFor();
  await small(p2).getByText('You’ve had your go on this one').waitFor();
  assert((await big(p2).innerText()) !== 'BUZZ!', 'and who already missed it: Player 2 (wrong before the reload) is still locked out');
  // U, once everyone has missed, resets them as 0 does (one ↺ Reset buzzers step): BUZZ! on both phones, and Ctrl+Z
  // puts them back as they were.
  await host.keyboard.press('u');
  await big(p2).getByText('BUZZ!').waitFor();
  await big(p1).getByText('BUZZ!').waitFor();
  assert(true, 'U after everyone missed: both phones can buzz again');
  await host.keyboard.press('Control+z');
  await small(p1).getByText('You’ve had your go on this one').waitFor();
  await small(p2).getByText('You’ve had your go on this one').waitFor();
  assert(true, 'and Ctrl+Z puts them back as they were (both missed)');
  await host.getByRole('button', { name: '↺ Reset buzzers' }).click();
  await big(p2).getByText('BUZZ!').waitFor();
  await big(p1).getByText('BUZZ!').waitFor();
  assert(true, '↺ Reset buzzers: the locked-out phones can buzz again');
  // ⏭ Player 1 passes: Player 1 (first in) passes with no points taken, and Player 2, next in the order, answers.
  const p1Score = await p1.locator('#me').innerText();
  await press(p1);
  await big(p1).getByText("You're answering!").waitFor();
  await press(p2);
  await big(p2).getByText('You’re 2nd in line').waitFor();
  await host.getByRole('button', { name: '⏭ Player 1 passes' }).click();
  await big(p2).getByText("You're answering!").waitFor();
  await host.waitForFunction(() => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 2')));
  assert(
    (await p1.locator('#me').innerText()) === p1Score && (await small(p1).innerText()) === 'Player 2 is answering',
    '⏭ Player 1 passes: the one answering passes with no points taken, and the next in the buzz order answers',
  );
  await host.keyboard.press('Enter');
  await p2
    .locator('#me')
    .getByText(/^Player 2 · \$[1-9]/)
    .waitFor();
  assert(true, 'Player 2 (locked out before the reset) buzzes in, is awarded, and their phone shows the new score');
  await big(p2)
    .getByText(/^✔ Right! \+\u2060?\$[1-9]/)
    .waitFor();
  await big(p1).getByText('Player 2 got it').waitFor();
  assert(
    (await small(p1).innerText()) === 'Wait for the next clue' && (await p2.locator('#buzz.right').count()) === 1,
    'right: "Player 2 got it" on the other phone, "✔ Right! +$…" in green on theirs (not "Get ready…")',
  );

  // ---------- A tie: 🏁 Roll-off: who answers sets who answers first ----------
  await host.keyboard.press('Escape');
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .nth(1)
    .click();
  await big(p1).getByText('Get ready…').waitFor();
  await host.keyboard.press('u');
  await big(p1).getByText('BUZZ!').waitFor();
  await big(p2).getByText('BUZZ!').waitFor();
  tieThem([taps.get(p1), taps.get(p2)]);
  await press(p1);
  await press(p2);
  // The tied names come in the order their buzzes reached the room, which varies.
  await hostPanelIn(host)
    .locator('.tie', { hasText: /^Tie: Player [12] & Player [12]$/ })
    .waitFor();
  await big(p1).getByText('Tie!').waitFor();
  assert(
    (await small(p2).innerText()) === 'The host decides who goes first',
    'the same reaction time is a tie: the host panel says so, both phones say "Tie! The host decides who goes first"',
  );
  // N (👁 Reveal answer) in a tie asks first: 🏁 Roll-off: who answers O ⏎, or who answers by their number; Enter rolls for it.
  await host.keyboard.press('n');
  await checkItem(host, 'tie').waitFor();
  assert((await quick(host, '🏁 Roll-off: who answers').innerText()).includes('⏎'), 'N in a tie asks first, 🏁 Roll-off: who answers (O, ⏎) its first fix');
  await goOnCheck(host, { ready: true }).waitFor();
  await host.keyboard.press('Enter');
  await goOnCheck(host).waitFor({ state: 'detached' });
  const won = await Promise.race(
    [p1, p2].map((p, i) =>
      big(p)
        .getByText("You're answering!")
        .waitFor({ timeout: 30_000 })
        .then(() => i),
    ),
  );
  const [rollWin, rollSecond] = won === 0 ? [p1, p2] : [p2, p1];
  await small(rollWin).getByText('You won the roll').waitFor();
  await small(rollSecond).getByText('Tie — you rolled 2nd').waitFor();
  assert(
    (await big(rollSecond).innerText()) === 'You’re 2nd in line',
    `the roll sets the order: Player ${won + 1} answers, the other "You’re 2nd in line — Tie — you rolled 2nd"`,
  );
  await queue.getByText('🎲 2nd').waitFor();
  assert(true, 'the host panel queue shows the roll order (🎲 1st, 🎲 2nd)');
  await host.keyboard.press('Escape');

  // ---------- The answer shown with the buzzers open: they close ----------
  for (let i = 0; i < 3 && !(await boardTilesIn(boardIn(stageBoxIn(host))).count()); i++) {
    await host.keyboard.press('Escape');
    await host.waitForTimeout(300);
  }
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .nth(3)
    .click();
  await big(p1).getByText('Get ready…').waitFor();
  await host.keyboard.press('u');
  await big(p1).getByText('BUZZ!').waitFor();
  await host.keyboard.press('r');
  await big(p1).getByText('Clue over').waitFor();
  await press(p1);
  await host.waitForTimeout(800);
  assert(
    (await big(p1).innerText()) === 'Clue over' && (await playerRowsIn(host).locator('.sel[aria-pressed="true"]').count()) === 0,
    'showing the answer closes the buzzers: the phones say "Clue over", and a press then picks nobody',
  );
  await host.keyboard.press('u');
  await host.getByText('The answer is showing: the buzzers stay closed').waitFor();
  assert(true, 'and U says why they stay closed');
  await host.keyboard.press('Escape');

  // ---------- The host's connection drops with the buzzers open ----------
  // (Esc again, back to the board, if the first one only closed the roll.)
  for (let i = 0; i < 3 && !(await boardTilesIn(boardIn(stageBoxIn(host))).count()); i++) {
    await host.keyboard.press('Escape');
    await host.waitForTimeout(300);
  }
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .nth(2)
    .click();
  await big(p1).getByText('Get ready…').waitFor();
  await host.keyboard.press('u');
  await big(p1).getByText('BUZZ!').waitFor();
  await big(p2).getByText('BUZZ!').waitFor();
  hostTap.blocked = true;
  hostTap.drop();
  await p1.locator('#host-note').waitFor();
  await host.locator('.phones-down').getByText('Phones not connected').waitFor();
  await host.getByRole('button', { name: '📱 ⚠ Phones not connected' }).waitFor();
  assert(true, 'the host\'s line drops: phones are told, and the host panel says phones can\'t buzz (no stale "Buzzers open" or 2/2)');
  await press(p1);
  await big(p1).getByText("You're answering!").waitFor();
  hostTap.blocked = false;
  await host.waitForFunction(
    () => [...document.querySelectorAll('.panel .p .sel[aria-pressed="true"]')].some((e) => e.textContent.includes('Player 1')),
    null,
    { timeout: 30_000 },
  );
  await small(p2).getByText('Player 1 is answering').waitFor();
  await p1.locator('#host-note').waitFor({ state: 'hidden' });
  assert(true, 'back online, the host picks the player who buzzed while it was away');
  await host.keyboard.press('Escape');

  // (Its colour, to compare once it's back in another room.)
  const p1Seat = await seatOf(p1);

  // ---------- Exit › Keep & leave keeps the room; ⏹ Close the room… ends it ----------
  await host.getByRole('button', { name: 'Exit' }).click();
  await host.waitForTimeout(450);
  await keepAndLeave(host);
  await small(p1).getByText('The host is setting up — hang on').waitFor();
  assert(
    (await fetch(`${base}/api/rooms/${code}`)).status !== 404 && (await p1.locator('main').getByText('The game is over').count()) === 0,
    'Keep & leave keeps the room: phones say the host is setting up (not that the game is over)',
  );
  // A phone that comes in now and waits on the seat list never saw the game start: when the room closes it's told so.
  const late = watch(await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true })).newPage(), 'late phone');
  await late.goto(`${base}/${code}`);
  await late.getByRole('heading', { name: 'Every name is taken' }).waitFor(); // (Both seats are taken: the heading says so.)
  // Player 2's phone is asleep (its connection gone) when the room closes: it misses being told.
  const p2Tap = taps.get(p2);
  p2Tap.blocked = true;
  p2Tap.drop();
  // The host's line died a moment ago without a word (the Wi-Fi dropped: nothing has noticed yet) as ⏹ Close the room… is
  // pressed, so the close goes out, and nowhere; and it stays down a while. The room closes once it's back (not hours
  // later). (A line known to be down is unit-tested: remote.test.ts.)
  hostTap.blocked = true;
  hostTap.stall();
  await host.locator('.room-bar').getByRole('button', { name: '⏹ Close the room…' }).click();
  // Phones are in it: the bar asks first, as the 📱 card does, the safe answer first (with the keys).
  const closeAsk = statusBarIn(host).getByRole('alertdialog', { name: 'Close the room?' });
  await closeAsk.waitFor();
  assert(
    (await closeAsk.getByRole('button').allInnerTexts()).join(' | ') === 'Keep it open | Close the room' &&
      (await closeAsk.getByRole('button', { name: 'Keep it open' }).evaluate((el) => el === document.activeElement)) &&
      /2 phones are in the room: closing it sends them out, and they’d join again with a new code/.test(await closeAsk.innerText()),
    `⏹ Close the room… in the bar over the editor asks first with a phone in the room, Keep it open first (${(await closeAsk.innerText()).replace(/\s+/g, ' ')})`,
  );
  await closeAsk.getByRole('button', { name: 'Close the room' }).click();
  await host.locator('.room-bar').waitFor({ state: 'detached' });
  assert((await fetch(`${base}/api/rooms/${code}`)).status !== 404, 'pressed while the host’s line is dead: the room can’t be told yet');
  hostTap.blocked = false;
  await p1.locator('main').getByText('The room closed mid-game').waitFor({ timeout: 30_000 });
  assert((await fetch(`${base}/api/rooms/${code}`)).status === 404, '⏹ Close the room… closes it once the host’s line is back');
  assert(
    (await p1.locator('main').getByText('The game is over').count()) === 0 &&
      (await p1.locator('#s-msg #code-in').isVisible()) &&
      (await p1.locator('#code-in').count()) === 1 &&
      (await p1.locator('#s-msg label[for="code-in"]').innerText()) === 'The new code' &&
      (await p1.locator('#msg-btn').isHidden()) &&
      (await p1.locator('main').innerText()).includes('type the new code from the stream here'),
    'a phone that saw the game going is told the room closed mid-game, with the first screen’s code box for the new code (not "The game is over")',
  );
  await late.locator('main').getByText('The host closed this room').waitFor();
  assert(
    (await late.locator('main').innerText()).includes('If the game is still on, ask for the new code') &&
      (await late.locator('main').getByText('The game is over').count()) === 0,
    'a phone that never saw the game start is told the host closed the room (ask for the new code), not that the game is over',
  );
  // Woken up, it finds the room gone at once: "The room closed mid-game", not "Reconnecting…" over and over.
  const p2Routes = p2Tap.routes.length;
  p2Tap.blocked = false;
  await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p2.locator('main').getByText('The room closed mid-game').waitFor();
  // (Told by the room it's gone, 4004, on the connection it makes: not from the check a phone makes after a few tries.
  // Two at most: a retry starting just as it wakes is replaced.)
  const woke = p2Tap.routes.slice(p2Routes);
  assert(
    woke.length >= 1 && woke.length <= 2 && woke.some((r) => r.closed === 4004) && (await p2.locator('#overlay').isHidden()),
    `a phone asleep when the room closed says so when it wakes (${woke.length} connection, closed with ${woke.map((r) => r.closed).join()}; no retrying)`,
  );

  // ---------- The host starts a new room: the phone types its code in the notice's box, and is back in ----------
  await p1.locator('#s-msg #code-in').fill('B');
  await p1.locator('#s-msg #code-in').press('Enter');
  await p1.locator('#s-msg #code-err').getByText('A room code is 4 letters').waitFor();
  assert(
    await p1.locator('#s-msg #code-in').evaluate((el) => el === document.activeElement),
    'a short code is turned down in the notice, the box keeps the keys',
  );
  await host.getByRole('button', { name: '▶ Play' }).click();
  const code2 = await startRoomOn(card);
  assert(code2 !== code, `a new room (${code2})`);
  await p1.evaluate(() => localStorage.setItem('brainrot-buzzer:name', 'Zoe'));
  await p1.locator('#s-msg #code-in').fill(code2.toLowerCase());
  await p1.locator('#s-msg #code-in').press('Enter');
  await p1.getByRole('heading', { name: 'Tap your name' }).waitFor();
  assert(
    new URL(p1.url()).pathname === `/${code2}` && (await p1.locator('#overlay').isHidden()) && (await p1.locator('#code').innerText()) === code2,
    'the new code from the notice joins the new room: its seat list, no "Reconnecting…" from the old one',
  );
  await p1.getByRole('button', { name: 'Player 1' }).click();
  await p1.locator('#me').getByText('Player 1').waitFor();
  // (The colour is the host's for the seat: a new game's pre-game screen starts from the game's own colours, not the
  // one the phone picked in the last session. The phone keeps no colour of its own, so nothing of it is lost.)
  const back = await seatOf(p1);
  assert(
    /^#[0-9a-f]{6}$/i.test(back) &&
      (await p1.evaluate(() => localStorage.getItem('brainrot-buzzer:name'))) === 'Zoe' &&
      (await small(p1).innerText()) === 'The game starts soon',
    `back in as Player 1 in the room's colour for the seat (${back}; ${p1Seat} in the last session), the name this browser saved kept, waiting for the game to start`,
  );

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Buzzer live E2E passed.');
} catch (e) {
  await failureShots('buzzerlive', browser);
  throw e;
} finally {
  await browser?.close();
  buzzer.stop();
}
