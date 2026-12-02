// @ts-check
// Host ⇄ audience sync over the BroadcastChannel fallback: the audience page is opened on its own
// (no window.opener), the way the desktop app's fallback window is. Served over http like the
// desktop app (http://tauri.localhost), not file://.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import {
  appFile,
  addClassicRounds,
  playWithPlayers,
  failureShots,
  assert,
  launchChromium,
  boardIn,
  awardRowIn,
  boardTilesIn,
  hostPanelIn,
  statusBarIn,
} from './helpers.mjs';

const file = appFile();
const html = readFileSync(file);
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(0);
const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
const base = `http://127.0.0.1:${port}/index.html`;

const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const errors = [];
try {
  // The scores window opened on its own (as an OBS Browser source would): it says where it opens from, and how to capture it.
  const lone = await context.newPage();
  await lone.goto(base + '#audience-scores');
  await lone.getByRole('heading', { name: 'Scores window' }).waitFor();
  assert(
    (await lone.locator('.msg').innerText()).includes('In OBS, capture this window with Window Capture'),
    'a viewers’ window opened on its own says to capture it with Window Capture',
  );
  await lone.close();

  const host = await context.newPage();
  host.on('pageerror', (e) => errors.push('[host] ' + e.message));
  host.on('dialog', (d) => d.accept());
  await host.goto(base);
  await addClassicRounds(host);
  await host.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await host.locator('.cat textarea').first().fill('Channel Test');
  await playWithPlayers(host, 2);
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await boardTilesIn(boardIn(host)).first().waitFor();

  // An audience page with no opener (like a window the desktop app creates itself).
  const aud = await context.newPage();
  aud.on('pageerror', (e) => errors.push('[audience] ' + e.message));
  await aud.goto(base + '#audience');
  await boardIn(aud).locator('.header .title', { hasText: 'Channel Test' }).waitFor({ timeout: 8000 });
  assert(true, 'audience connects over the BroadcastChannel and shows the board');
  // A only opens or focuses: with an audience already connected over the channel, it opens no second window.
  let extraPages = 0;
  context.on('page', () => extraPages++);
  await host.bringToFront();
  await host.keyboard.press('a');
  await host.waitForTimeout(500);
  assert(extraPages === 0, 'A opens no second audience window while one is connected over the channel');

  await boardTilesIn(boardIn(host)).first().click();
  await aud.locator('.full').waitFor();
  assert(true, 'audience follows the host into a clue');
  await host.keyboard.press('1');
  await host.keyboard.press('Enter');
  await aud.getByText('+$200').waitFor();
  assert(true, 'score pops reach the audience over the channel');
  await host.keyboard.press('Escape');
  await boardIn(aud).locator('.tile.used').first().waitFor();
  assert(true, 'used tile shows in the audience window');
  // A file dropped on the audience window is ignored: the browser would open it in place of the stream.
  const dropIgnored = await aud.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'cat.png', { type: 'image/png' }));
    const events = ['dragover', 'drop'].map((type) => new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
    for (const e of events) document.querySelector('.aud').dispatchEvent(e);
    return events.every((e) => e.defaultPrevented);
  });
  assert(dropIgnored, 'a file dropped on the audience window is ignored');

  await host.close({ runBeforeUnload: true });
  // The notice shows only while the mouse is over the window (it would cover the stream otherwise).
  const notice = aud.getByText('Host window closed');
  for (let i = 0; i < 40 && !(await notice.count()); i++) {
    await aud.mouse.move(100 + (i % 2) * 20, 100);
    await aud.waitForTimeout(200);
  }
  assert((await notice.count()) === 1, 'audience notices when the host window closes (the mouse over it)');
  await notice.waitFor({ state: 'detached', timeout: 3000 });
  assert(true, 'and the notice goes once the mouse is still, off the stream');

  // A new host page finds the audience window left open (it says hello every 1.5 s once its host is gone, like the
  // desktop app's own window), and resuming in it uses that window: no second one to capture.
  const hostR = await context.newPage();
  hostR.on('pageerror', (e) => errors.push('[hostR] ' + e.message));
  hostR.on('dialog', (d) => d.accept());
  let rPopups = 0;
  hostR.on('popup', () => rPopups++);
  // (Its hello heard while the page is still claiming the editor: the lock is granted only once one has come.)
  await hostR.addInitScript(() => {
    const request = LockManager.prototype.request;
    LockManager.prototype.request = function (name, ...rest) {
      if (name !== 'brainrot-games-editor') return request.call(this, name, ...rest);
      const heard = new Promise((r) => {
        const c = new BroadcastChannel('brainrot-games-sync');
        c.onmessage = (e) => e.data?.from === 'audience' && e.data.msg?.type === 'hello' && (c.close(), setTimeout(r, 100));
      });
      return heard.then(() => request.call(this, name, ...rest));
    };
  });
  await hostR.goto(base);
  await statusBarIn(hostR).locator('[data-audience-open]').waitFor({ timeout: 8000 });
  assert(true, 'a new host page finds the audience window left open');
  // A tab opened alongside says taking over closes that window: found before this page held the lock, it counts.
  const other = await context.newPage();
  other.on('pageerror', (e) => errors.push('[second tab] ' + e.message));
  await other.goto(base);
  await other.getByRole('heading', { name: 'The other tab has its audience window open' }).waitFor({ timeout: 8000 });
  assert(
    (await other.getByText('Editing here closes the audience window there, so a stream showing it goes dark.').count()) === 1 &&
      (await other.getByRole('button', { name: 'Close that window and edit here…' }).count()) === 1,
    'a tab opened alongside says taking over closes the audience window the page found as it reloaded',
  );
  await other.close();
  await hostR.getByRole('button', { name: 'Resume game' }).click();
  await hostR.locator('.mode-ask .mode', { hasText: 'Separate audience window' }).click();
  await boardIn(aud).locator('.header .title', { hasText: 'Channel Test' }).waitFor({ timeout: 8000 });
  await hostR.waitForTimeout(800);
  assert(rPopups === 0, 'resuming in the audience window uses that one: the game is back on it, no new window');
  await hostR.close({ runBeforeUnload: true });
  // (Gone before the next part, which opens its own: else the new page finds this one again.)
  await aud.close();

  // A host page that opened its audience window, then reloaded: Resume preselects the display used last, finds that
  // window again (no new one) and asks it whether it may play sound, instead of asking for a click again.
  const host2 = await context.newPage();
  host2.on('pageerror', (e) => errors.push('[host2] ' + e.message));
  await host2.goto(base);
  await host2.getByRole('button', { name: 'Resume game' }).click();
  const [aud2] = await Promise.all([host2.waitForEvent('popup'), host2.locator('.mode-ask .mode', { hasText: 'Separate audience window' }).click()]);
  aud2.on('pageerror', (e) => errors.push('[audience 2] ' + e.message));
  await boardIn(aud2).waitFor();
  const clickOnce = host2.getByText('Click the audience window once');
  // (On a busy machine the window can say it may play sound before the ask shows: then there's nothing to click.)
  const asked = await clickOnce.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (asked) await aud2.mouse.click(400, 300);
  await clickOnce.waitFor({ state: 'detached' });
  await aud2.locator('.activate').waitFor({ state: 'detached' });
  assert(true, 'the host clicks the audience window once: it may play sound');
  await host2.reload();
  await host2.getByRole('button', { name: 'Resume game' }).click();
  const picked = host2.locator('.mode-ask .mode.on');
  await picked.waitFor();
  assert((await picked.innerText()).includes('Separate audience window'), 'after a reload, Resume preselects the display used last (the audience window)');
  await host2.waitForFunction(() => document.activeElement?.classList.contains('on'));
  assert(true, 'with the focus on it');
  let popups = 0;
  host2.on('popup', () => popups++);
  await host2.keyboard.press('Enter');
  await hostPanelIn(host2).waitFor();
  await host2.waitForTimeout(1200);
  assert(popups === 0 && !aud2.isClosed(), 'Enter resumes in it: the audience window from before the reload is found again (no second window)');
  assert((await boardIn(aud2).count()) === 1, 'and shows the game');
  assert((await clickOnce.count()) === 0, 'it says it may play sound: no false "Click the audience window once"');

  // A page the host opened (as from a media link) that says hello as the scores window, with no key or a wrong one,
  // gets nothing: not the game, not a scores window's place.
  const foreign = await host2.evaluate(
    () =>
      new Promise((done) => {
        window.__foreign = done;
        const w = window.open('', '_blank', 'popup=yes,width=300,height=200');
        const s = w.document.createElement('script');
        // (Messages from one window to another arrive in order: the host's answers to the hellos come before 'probe'.)
        s.textContent = `const got = [];
          addEventListener('message', (e) => (e.data === 'probe' ? (opener.__foreign(got), close()) : got.push(e.data?.type)));
          opener.postMessage({ type: 'hello', scores: true }, '*');
          opener.postMessage({ type: 'hello', scores: true, key: 'a guess' }, '*');
          opener.postMessage('marker', '*');`;
        addEventListener('message', function mark(e) {
          if (e.source !== w || e.data !== 'marker') return;
          removeEventListener('message', mark);
          w.postMessage('probe', '*');
        });
        w.document.body.append(s);
      }),
  );
  const closeScores = hostPanelIn(host2).locator('button[aria-label="Close the scores window"]');
  assert(
    foreign.length === 0 && (await closeScores.count()) === 0,
    `a page the host opened that says hello as the scores window gets nothing (${foreign.join(', ')})`,
  );
  // The real scores window (Shift+A), left open while the host page reloads, is taken back: it knows the page's key.
  const [sc] = await Promise.all([host2.waitForEvent('popup'), host2.keyboard.press('Shift+A')]);
  sc.on('pageerror', (e) => errors.push('[scores] ' + e.message));
  await sc.locator('.strip .plate').first().waitFor();
  await host2.reload();
  await host2.getByRole('button', { name: 'Resume game' }).click();
  await host2.locator('.mode-ask .mode.on').waitFor();
  await host2.waitForFunction(() => document.activeElement?.classList.contains('on'));
  await host2.keyboard.press('Enter');
  await hostPanelIn(host2).waitFor();
  await closeScores.waitFor();
  await sc.locator('.strip .plate').first().waitFor();
  assert(true, 'a scores window left open while the host page reloads is taken back, and shows the scores');
  // A player's score pop sits on their plate there too (one pop per plate), as on the stage.
  await host2.locator('body').click({ position: { x: 5, y: 5 } });
  await host2.keyboard.press('1');
  await awardRowIn(host2).locator('input').fill('100');
  await awardRowIn(host2).getByRole('button', { name: /Award/ }).click();
  const scPop = sc.locator('.strip .plate .pop');
  await scPop.waitFor();
  await sc.waitForTimeout(400);
  const [pb, plb] = [await scPop.boundingBox(), await sc.locator('.strip .plate').first().boundingBox()];
  const mid = pb && plb ? pb.x + pb.width / 2 : NaN;
  assert(
    !!pb && !!plb && mid > plb.x && mid < plb.x + plb.width && (await scPop.innerText()).includes('+'),
    `the scores window: the score pop sits over that player's plate (“${await scPop.innerText()}”)`,
  );
  await Promise.all([sc.waitForEvent('close'), closeScores.click()]);
  assert(sc.isClosed(), 'and the host panel’s ▭ closes it');

  // Leaving the game mid-show keeps the audience window (OBS's capture source) up, on the cover card ("Be right back"),
  // not "Starting soon" for a game that's halfway through.
  await host2.getByRole('button', { name: '🚪 Exit' }).click();
  await host2.waitForTimeout(450); // (a click right away is ignored: a double-click guard)
  await host2.getByRole('button', { name: 'Keep & leave', exact: true }).click();
  await aud2.locator('.cover-card', { hasText: 'Be right back' }).waitFor();
  assert(!aud2.isClosed() && (await boardIn(aud2).count()) === 0, 'Keep & leave: the audience window stays up, under the cover card');
  const audItem = statusBarIn(host2).locator('[data-audience-open]');
  await audItem.waitFor();
  assert(
    (await audItem.innerText()).includes('“Be right back”'),
    `the bar over the editor says the audience window is up, on “Be right back” (${await audItem.innerText()})`,
  );
  // ▶ Play and ◀ Back to editor: still there.
  await host2.getByRole('button', { name: '▶ Play' }).click();
  await host2.getByRole('button', { name: '◀ Back to editor' }).click();
  await audItem.waitFor();
  await host2.waitForTimeout(300);
  assert(!aud2.isClosed() && (await aud2.locator('.cover-card').count()) === 1, '◀ Back to editor keeps it too');
  // The kept game discarded: the break is over, viewers see "Starting soon" for the next game.
  await statusBarIn(host2).locator('.kept').getByRole('button', { name: 'Discard' }).click();
  await host2.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
  await aud2.locator('.cover-card').waitFor({ state: 'detached' });
  assert(
    (await aud2.locator('.soon-text').count()) === 1 && (await audItem.innerText()).includes('“Starting soon”'),
    'the kept game discarded: Starting soon, there and in the bar',
  );
  // Its ✕ (asked first) closes it.
  await audItem.getByRole('button', { name: 'Close the audience window' }).click();
  await host2.getByRole('alertdialog').getByRole('button', { name: 'Close it' }).click();
  if (!aud2.isClosed()) await aud2.waitForEvent('close', { timeout: 3000 });
  assert(aud2.isClosed(), 'and the bar’s ✕ closes it');
  await host2.waitForTimeout(900);
  assert((await statusBarIn(host2).locator('[data-audience-lost]').count()) === 0, 'closed by the host: no "Audience window closed" warning');
  assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  console.log('Channel sync test passed');
} catch (e) {
  await failureShots('channel', browser);
  throw e;
} finally {
  await browser.close();
  server.close();
}
