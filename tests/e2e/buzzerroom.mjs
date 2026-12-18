// Remote buzzers, end to end: the buzzer room (buzzer/) under `wrangler dev` (local, no Cloudflare account), a fake
// host on a plain WebSocket, and four phones in Chromium on the real phone page, their sockets passed through Playwright
// (to slow one down, or to make two buzzes tie). Each phone's own tokens (only its seat's sheet). Then private cards and
// their files through the real Worker and storage, and the limit on new rooms. Needs `npm ci` in buzzer/ first.
import { createHash, randomBytes } from 'node:crypto';
import { failureShots, tap, tieThem, assert, sleep, launchChromium, startBuzzer, untilWith, until } from './helpers.mjs';

// (Its own limits, so the exact sizes below hold whatever wrangler.jsonc says.)
const buzzer = await startBuzzer('buzzer-e2e-', { vars: { FILE_MB: 16, ROOM_FILES_MB: 64 } });
const { base, port } = buzzer;

/** The fake host: a WebSocket, everything it received, and a way to wait for a message. */
async function connectHost(code, token) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/${code}?host=${encodeURIComponent(token)}`);
  const got = [];
  const waiters = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    got.push(m);
    for (const w of [...waiters])
      if (w.pred(m)) {
        waiters.splice(waiters.indexOf(w), 1);
        w.ok(m);
      }
  });
  await new Promise((ok, fail) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', () => fail(new Error('host socket failed')), { once: true });
  });
  return {
    got,
    send: (m) => ws.send(JSON.stringify(m)),
    /** The first message (already received or still to come) matching pred. */
    wait(pred, what, ms = 5000) {
      const seen = got.find(pred);
      if (seen) return Promise.resolve(seen);
      return new Promise((ok, fail) => {
        const w = { pred, ok };
        waiters.push(w);
        setTimeout(() => fail(new Error('host never got ' + what)), ms);
      });
    },
    close: () => ws.close(),
  };
}

let browser;
const errors = [];
const pages = [];
try {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert(health.ok && health.protocol === 1, 'the room server is up (/api/health)');
  assert(
    JSON.stringify(health.files) === JSON.stringify({ fileBytes: 16 * 1024 * 1024, roomBytes: 64 * 1024 * 1024, roomFiles: 32 }),
    `it says what card files it takes (${JSON.stringify(health.files)})`,
  );

  const pre = await fetch(`${base}/api/rooms`, { method: 'OPTIONS', headers: { Origin: 'null', 'Access-Control-Request-Method': 'POST' } });
  assert(pre.headers.get('access-control-allow-origin') === '*', 'CORS lets the app (file://, origin null) make rooms');
  const room = await (await fetch(`${base}/api/rooms`, { method: 'POST', headers: { Origin: 'null' } })).json();
  assert(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(room.code) && room.hostToken.length >= 22, `a room was made (${room.code})`);
  assert((await fetch(`${base}/api/rooms/${room.code}`)).status === 200, 'the room is open');

  const bad = await new Promise((ok) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/${room.code}?host=nope`);
    ws.onclose = (e) => ok(e.code);
  });
  assert(bad === 4003, `a wrong host token is turned away with a "don't come back" code (${bad})`);
  const gone = await new Promise((ok) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/ZZZZ?host=nope`);
    ws.onclose = (e) => ok(e.code);
  });
  assert(gone === 4004, `so is a host for a room that doesn't exist (${gone})`);

  let host = await connectHost(room.code, room.hostToken);
  assert((await host.wait((m) => m.t === 'welcome', 'welcome')).code === room.code, 'the host is welcomed');
  const seats = [
    { id: 'a', name: 'Ann', color: '#e5484d' },
    { id: 'b', name: 'Bob', color: '#30a46c' },
    { id: 'c', name: 'Cat', color: '#ffc53d' },
  ];
  let hs = {
    title: 'Buzzer test',
    seats,
    allowNew: true,
    phase: 'lobby',
    armId: 0,
    clue: null,
    answering: null,
    lockedOut: [],
    earlyLockMs: 1200,
    scores: { a: 200 },
    // (As the real host sends it: its game's currency symbol, "$" unless the host changed it.)
    currency: '$',
  };
  const setState = (patch) => {
    hs = { ...hs, ...patch };
    host.send({ t: 'state', state: hs });
  };
  setState({});

  browser = await launchChromium();
  const taps = new Map();
  const phone = async (label, width = 360, height = 740) => {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${label}] ${e.message}`));
    pages.push([label, page]);
    taps.set(page, await tap(page));
    return page;
  };
  const big = (p) => p.locator('#buzz-big');
  const small = (p) => p.locator('#buzz-small');
  const press = (p) => p.locator('#buzz').dispatchEvent('pointerdown');
  const shot = (p, name) => process.env.SCREENSHOTS && p.screenshot({ path: `${process.env.SCREENSHOTS}/buzzer-${name}.png` });

  // Ann opens the link and taps her name.
  const ann = await phone('ann');
  await ann.goto(`${base}/${room.code}`);
  assert((await ann.title()) === 'Brainrot Buzzer', 'the phone page is "Brainrot Buzzer"');
  await ann.getByRole('heading', { name: 'Tap your name' }).waitFor();
  await ann.getByRole('button', { name: 'Ann' }).click();
  await big(ann).getByText('Ann').waitFor();
  assert((await ann.locator('#me').innerText()).includes('200'), 'Ann has a seat and sees her name and score');
  await sleep(100);
  assert(await ann.evaluate(() => document.activeElement === document.body), 'a seat taken with a tap leaves the keys be');

  // Bob types the code in, at 320px wide.
  const bob = await phone('bob', 320);
  await bob.goto(base);
  // One that can't be a code: the reason, and back in the box (selected), so a phone's keyboard stays up to fix it.
  await bob.getByLabel('Room code').fill('ab');
  await bob.getByRole('button', { name: 'Join' }).click();
  await bob.locator('#code-err').getByText('A room code is 4 letters (no vowels), like on the stream.').waitFor();
  assert(
    await bob.getByLabel('Room code').evaluate((e) => document.activeElement === e && e.selectionStart === 0 && e.selectionEnd === 2),
    'a code too short: the reason under the box, and the keys back in it with the code selected',
  );
  // A code with no game first: back in the box to fix, with the code kept, and nothing in the header or address.
  const wrong = room.code === 'ZZZZ' ? 'ZZZX' : 'ZZZZ';
  await bob.getByLabel('Room code').fill(wrong);
  await bob.getByRole('button', { name: 'Join' }).click();
  await bob.locator('#code-err').getByText(`No game ${wrong}: check the code on the stream (it may have ended).`).waitFor();
  assert(
    (await bob.getByLabel('Room code').inputValue()) === wrong &&
      (await bob.getByLabel('Room code').evaluate((e) => document.activeElement === e && e.selectionStart === 0 && e.selectionEnd === 4)) &&
      (await bob.locator('#code').innerText()) === '' &&
      new URL(bob.url()).pathname === '/',
    'a typed code with no game stays in the box (selected) with the reason under it; no code in the header or address',
  );
  // The same code in a link: no box to fix it in, so the notice, and "Join another game" (the label every end screen
  // has) takes the phone back to the code box.
  await bob.goto(`${base}/${wrong}`);
  await bob.locator('#msg-title').getByText(`No game ${wrong}`).waitFor();
  await bob.locator('#msg-btn').getByText('Join another game').click();
  await bob.waitForURL((u) => u.pathname === '/');
  await bob.getByLabel('Room code').waitFor();
  await bob.getByLabel('Room code').fill(room.code.toLowerCase());
  await bob.getByRole('button', { name: 'Join' }).click();
  await bob.getByRole('heading', { name: 'Tap your name' }).waitFor();
  assert((await bob.locator('#code-err').innerText()) === '', 'the right code clears the reason');
  await shot(bob, 'seats');
  assert(await bob.getByRole('button', { name: /Ann/ }).isDisabled(), "Ann's seat is greyed out for Bob");
  // (With the keys: a phone with a keyboard, or a screen reader.)
  await bob.getByRole('button', { name: 'Bob' }).focus();
  await bob.keyboard.press('Enter');
  await big(bob).getByText('Bob').waitFor();
  await bob.waitForFunction(() => document.activeElement?.id === 'buzz-title');
  assert(true, 'a phone: a seat taken with the keys puts them on the buzz screen’s heading (“Your buzzer”), not the page');
  assert(new URL(bob.url()).pathname === `/${room.code}`, 'the code went into the address');
  const overflow = await bob.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert(!overflow, 'nothing overflows at 320px');
  const soundWords = await bob.evaluate(() => {
    const header = document.querySelector('header');
    return {
      size: getComputedStyle(document.querySelector('#sound small')).fontSize,
      fits: header.scrollWidth <= header.clientWidth,
      title: document.getElementById('title').getBoundingClientRect().width,
    };
  });
  assert(
    soundWords.size === '13px' && soundWords.fits && soundWords.title >= 60,
    `the header’s “Sound on” is 13px, and the header still fits at 320px with room for the title (${JSON.stringify(soundWords)})`,
  );

  // Dee is new: she asks, the host adds her and accepts.
  const dee = await phone('dee');
  await dee.goto(`${base}/${room.code}`);
  await dee.getByRole('button', { name: "＋ I'm new" }).click();
  // No name yet: the name screen itself says so (not the hidden seat list).
  await dee.getByRole('button', { name: 'Ask to join' }).click();
  await dee.locator('#new-err').getByText('Type your name first.').waitFor();
  assert(
    await dee.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).evaluate((el) => el === document.activeElement),
    '"Ask to join" with no name says to type one, on the name screen',
  );
  /** Where the name form's reason is: right under the box (before Ask to join), and the box points at it. */
  const errUnderBox = (p, form = 'new') =>
    p.evaluate((f) => {
      const [box, err, go] = [document.getElementById(`${f}-in`), document.getElementById(`${f}-err`), document.querySelector(`#${f}-form [type=submit]`)];
      const [b, e, g] = [box, err, go].map((x) => x.getBoundingClientRect());
      return box.getAttribute('aria-describedby') === `${f}-err` && e.top >= b.bottom && e.bottom <= g.top && g.top - b.bottom < 70;
    }, form);
  assert(await errUnderBox(dee), 'its reason is right under the name box, above Ask to join (not under Back), and the box is described by it');
  // A name a player has: she stays on the name form, the reason under the box, the name selected to change (her own
  // seat, if it's her, is a Back away).
  await dee.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).fill('ann');
  await dee.getByRole('button', { name: 'Ask to join' }).click();
  await dee
    .locator('#new-err')
    .getByText('A player already has that name: add a letter, or pick another. If it’s you, go Back and tap your name.', { exact: true })
    .waitFor();
  assert(
    (await dee.locator('#s-new').isVisible()) &&
      (await dee
        .getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true })
        .evaluate((el) => el === document.activeElement && el.value === 'ann' && el.selectionStart === 0 && el.selectionEnd === 3)) &&
      (await dee.locator('#seats-note').innerText()) === '',
    'a new player asking with a name a player has stays on the name form, the reason under the box, the name selected (not sent back to the list)',
  );
  await shot(dee, 'new-name-taken');
  await dee.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).fill('Dee');
  await dee.getByRole('button', { name: 'Ask to join' }).click();
  // The wait names the name she asked as (a typo shows), and the name box said everyone sees it (as the team one does).
  await dee.locator('main').getByText('Asked to join as Dee. Waiting for the host to let you in…', { exact: true }).waitFor();
  assert(true, 'a new player waiting to be let in sees the name they asked as (“Asked to join as Dee…”), from a box labelled “Your name (everyone sees it)”');
  // She changes her mind (Cancel takes the request back: the host no longer sees it), then asks again.
  await host.wait((m) => m.t === 'phones' && m.phones.some((p) => p.pendingName === 'Dee'), 'Dee asking');
  const before = host.got.length;
  await dee.getByRole('button', { name: 'Cancel' }).click();
  await dee.getByRole('heading', { name: 'Tap your name' }).waitFor();
  await host.wait((m) => host.got.indexOf(m) >= before && m.t === 'phones' && !m.phones.some((p) => p.pendingName === 'Dee'), 'Dee no longer asking');
  assert(true, 'a phone waiting to be let in can cancel (the host stops seeing the request)');
  await dee.getByRole('button', { name: "＋ I'm new" }).click();
  await dee.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).fill('Dee');
  // (Only what the host hears from now on: the first request's line names a connection that may be gone.)
  const reask = host.got.length;
  await dee.getByRole('button', { name: 'Ask to join' }).click();
  await dee.locator('main').getByText('Waiting for the host to let you in…').waitFor();
  await shot(bob, 'lobby');
  const pend = await host.wait((m) => host.got.indexOf(m) >= reask && m.t === 'phones' && m.phones.some((p) => p.pendingName === 'Dee'), 'Dee waiting');
  const deeConn = pend.phones.find((p) => p.pendingName === 'Dee').conn;
  assert(!!deeConn, 'the host sees Dee waiting');
  setState({ seats: [...seats, { id: 'd', name: 'Dee', color: '#3d68ea' }] });
  host.send({ t: 'accept', conn: deeConn, seatId: 'd' });
  await big(dee).getByText('Dee').waitFor();
  const seated = await host.wait(
    (m) => m.t === 'phones' && ['a', 'b', 'd'].every((s) => m.phones.some((p) => p.seatId === s && p.connected)),
    'three seated phones',
  );
  assert(seated.phones.length === 3, 'the host sees three seated phones');

  // A clue opens, buzzers closed: Bob buzzes early and is locked out for a moment.
  setState({ phase: 'closed', clue: { text: 'This planet is red' } });
  await ann.locator('main').getByText('This planet is red').waitFor();
  assert((await big(ann).innerText()) === 'Get ready…', 'phones show the clue and "Get ready…"');
  await bob.keyboard.press('Space');
  await big(bob).getByText('Too early').waitFor();
  assert(/wait \ds/.test(await small(bob).innerText()), 'Bob buzzed early (Space): "Too early — wait 1s"');

  // Armed: Bob is still locked (he pressed again just before: the wait starts over); Ann and Dee race, Ann reacts faster.
  await bob.keyboard.press('Space');
  await sleep(100);
  setState({ phase: 'armed', armId: 1 });
  await big(ann).getByText('BUZZ!').waitFor();
  await big(dee).getByText('BUZZ!').waitFor();
  assert(await ann.locator('#buzz.armed').isVisible(), 'BUZZ! once armed');
  await shot(ann, 'armed');
  await shot(bob, 'early');
  // Every text Ann's assertive alert takes, to check "You're answering!" is said and then emptied.
  await ann.evaluate(() => {
    const el = document.getElementById('alert');
    window.alertSeen = [];
    new MutationObserver(() => window.alertSeen.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await press(bob);
  const lockedNow = await big(bob).innerText();
  await press(ann);
  await sleep(150);
  await press(dee);
  // Bob's buzz while locked came back "locked" for this arm: while the lock runs he's told how long (he may buzz again
  // once it's over), not "Wait".
  await small(bob)
    .getByText(/^Ann is answering · buzz again in \ds$/)
    .waitFor({ timeout: 3000 });
  assert((await big(bob).innerText()) === 'Too early', `an early lock still running while someone answers counts down (${await small(bob).innerText()})`);
  const first = await host.wait((m) => m.t === 'buzz' && m.armId === 1 && m.rank === 1, 'the winner');
  const second = await host.wait((m) => m.t === 'buzz' && m.armId === 1 && m.rank === 2, 'the runner-up');
  assert(first.seatId === 'a' && second.seatId === 'd' && second.afterMs >= 100, `Ann reacted first and wins; Dee is 2nd (${second.afterMs} ms slower)`);
  assert(
    taps.get(ann).sent[0]?.reactMs >= 0 && taps.get(dee).sent[0]?.reactMs >= 0,
    `phones send their reaction time with the buzz (Ann ${taps.get(ann).sent[0]?.reactMs} ms)`,
  );
  assert(!host.got.some((m) => m.t === 'buzz' && m.seatId === 'b'), `Bob's buzz while locked didn't count (${lockedNow})`);
  const queue1 = await host.wait((m) => m.t === 'queue' && m.armId === 1 && m.queue.length === 2, 'the queue');
  assert(queue1.queue.map((q) => q.seatId).join() === 'a,d', 'the host gets the queue, fastest first');
  const [winner, loser] = [ann, dee];
  const winnerName = 'Ann';
  await big(winner).getByText("You're answering!").waitFor();
  await small(winner)
    .getByText(/^You were first by \d\.\d\d s$/)
    .waitFor();
  // The assertive alert is emptied once said, so a screen reader browsing later doesn't find a stale "You're answering!".
  await winner.waitForFunction(() => {
    const said = window.alertSeen.lastIndexOf("You're answering!");
    return said >= 0 && window.alertSeen.indexOf('', said) > said;
  });
  assert(true, 'the "You\'re answering!" alert is said, then cleared');
  await big(loser).getByText('You’re 2nd in line').waitFor();
  assert(
    /^\d\.\d\d s behind Ann$/.test(await small(loser).innerText()),
    `"You were first by …" for Ann, "You’re 2nd in line — ${await small(loser).innerText()}" for Dee`,
  );
  await small(bob).getByText(`${winnerName} is answering`).waitFor();
  await big(bob).getByText('You can still buzz', { exact: true }).waitFor({ timeout: 4000 });
  assert(true, 'once the early lock is over, the locked phone says "You can still buzz" (re-drawn when it ends)');
  await shot(winner, 'first');
  await shot(loser, 'late');

  // Wrong: the host re-arms with a new armId, locking the winner out. Bob (lock over) wins.
  await sleep(1300);
  setState({ phase: 'armed', armId: 2, answering: null, lockedOut: [first.seatId] });
  await small(winner).getByText('You’ve had your go on this one').waitFor();
  await big(bob).getByText('BUZZ!').waitFor();
  await press(winner);
  await press(bob);
  const bobWins = await host.wait((m) => m.t === 'buzz' && m.armId === 2 && m.rank === 1, 'arm 2 winner');
  assert(bobWins.seatId === 'b', "the locked-out player can't buzz; Bob wins the re-arm");
  await big(bob).getByText("You're answering!").waitFor();

  // A slow network doesn't lose: Cat's phone is 200 ms behind each way, Dee's isn't. Cat presses first; her buzz
  // reaches the room after Dee's, and she still wins (the room counts her reaction from when her phone lit up).
  const cat = await phone('cat');
  const catTap = taps.get(cat);
  catTap.delay = 200;
  await cat.goto(`${base}/${room.code}`);
  await cat.getByRole('button', { name: 'Cat' }).click();
  await cat.locator('#me').getByText('Cat').waitFor({ timeout: 10_000 });
  await sleep(1200); // its first round trips timed (three quick pings)
  setState({ phase: 'armed', armId: 3, answering: null, lockedOut: [] });
  await big(dee).getByText('BUZZ!').waitFor();
  await big(cat).getByText('BUZZ!').waitFor();
  await press(cat);
  await sleep(100);
  await press(dee);
  const fair = await host.wait((m) => m.t === 'buzz' && m.armId === 3 && m.rank === 1, 'arm 3 winner');
  const catAt = catTap.sent.find((b) => b.armId === 3)?.at;
  const deeAt = taps.get(dee).sent.find((b) => b.armId === 3)?.at;
  assert(deeAt < catAt, `Dee's buzz reached the room first (${catAt - deeAt} ms before Cat's)`);
  assert(fair.seatId === 'c', 'but Cat, who pressed first on a slow network, wins');
  await big(cat).getByText("You're answering!").waitFor();
  await big(dee).getByText('You’re 2nd in line').waitFor();
  assert(/behind Cat$/.test(await small(dee).innerText()), `Dee: "You’re 2nd in line — ${await small(dee).innerText()}"`);

  // A tie: Ann's and Dee's buzzes say the same reaction time. Nobody answers until the host decides (here: a roll).
  setState({ phase: 'armed', armId: 4, answering: null, lockedOut: [] });
  await big(ann).getByText('BUZZ!').waitFor();
  await big(dee).getByText('BUZZ!').waitFor();
  tieThem([taps.get(ann), taps.get(dee)]);
  await press(ann);
  await press(dee);
  const tied = await host.wait((m) => m.t === 'queue' && m.armId === 4 && m.tie, 'the tie');
  assert(tied.tie.slice().sort().join() === 'a,d', 'buzzes with the same reaction time tie: the host is told, nobody is picked');
  await big(ann).getByText('Tie!').waitFor();
  assert((await small(dee).innerText()) === 'The host decides who goes first', 'tied phones say "Tie! The host decides who goes first"');
  await shot(ann, 'tie');
  setState({ phase: 'answering', armId: 4, answering: 'd', rollOrder: ['d', 'a'] });
  await big(dee).getByText("You're answering!").waitFor();
  await small(dee).getByText('You won the roll').waitFor();
  await big(ann).getByText('You’re 2nd in line').waitFor();
  assert((await small(ann).innerText()) === 'Tie — you rolled 2nd', 'the roll sets the order: Dee answers, Ann "Tie — you rolled 2nd"');
  hs = { ...hs, rollOrder: undefined };
  // A tie the host settles by picking (no roll): the other one says so, not “0.00 s behind Dee”.
  setState({ phase: 'armed', armId: 5, answering: null, lockedOut: [] });
  await big(ann).getByText('BUZZ!').waitFor();
  await big(dee).getByText('BUZZ!').waitFor();
  tieThem([taps.get(ann), taps.get(dee)]);
  await press(ann);
  await press(dee);
  await host.wait((m) => m.t === 'queue' && m.armId === 5 && m.tie, 'the second tie');
  setState({ phase: 'answering', armId: 5, answering: 'd' });
  await big(dee).getByText("You're answering!").waitFor();
  await small(ann).getByText('Tie: the host picked Dee').waitFor();
  assert((await big(ann).innerText()) === 'You’re 2nd in line', 'a tie the host settles by picking: Ann "You’re 2nd in line — Tie: the host picked Dee"');

  // Back to the board; Ann reloads and gets her seat back without picking.
  setState({ phase: 'lobby', clue: null, answering: null, lockedOut: [], scores: { a: 200, b: 400 } });
  await big(bob).getByText('Bob').waitFor();
  assert((await bob.locator('#me').innerText()).includes('400'), 'the lobby shows name and new score');
  await ann.reload();
  await big(ann).getByText('Ann').waitFor();
  assert(await ann.getByRole('heading', { name: 'Tap your name' }).isHidden(), 'after a reload Ann is straight back in her seat (token)');
  // A second tab of Ann's takes the seat (same browser, same token): the first tab can take it back with a tap.
  const ann2 = await ann.context().newPage();
  ann2.on('pageerror', (e) => errors.push(`[ann2] ${e.message}`));
  await ann2.goto(`${base}/${room.code}`);
  await big(ann2).getByText('Ann').waitFor();
  await ann.locator('main').getByText('You’re playing on another tab or phone now. Tap your name to play here instead.').waitFor();
  const annSeat = ann.getByRole('button', { name: /^Ann/ });
  assert(await annSeat.isEnabled(), 'the seat moved to another tab: Ann’s own seat is still tappable here');
  // The first tab's connection blips: back, it doesn't take the seat by itself (only a tap does), so the tab in use
  // keeps it. (The room hears a score change after the first tab is back: the second tab still shows Ann's buzzer.)
  const annTap = taps.get(ann);
  const annRoutes = annTap.routes.length;
  annTap.drop();
  await until(() => annTap.routes.length !== annRoutes, { timeout: 20_000, every: 250 });
  await ann.locator('#overlay').waitFor({ state: 'hidden' });
  setState({ scores: { a: 250, b: 400 } });
  await ann2.locator('#me').getByText('250').waitFor();
  assert(
    annTap.routes.length > annRoutes && (await big(ann2).innerText()) === 'Ann' && (await ann.getByRole('heading', { name: 'Tap your name' }).isVisible()),
    'after a dropped connection the first tab stays on the seat list: the tab in use keeps Ann’s seat',
  );
  // 🔒 Locked, her own seat can still be taken back here: the heading still says to tap it.
  setState({ locked: true });
  await ann.locator('#seats-status').getByText('The host has locked the player list').waitFor();
  assert(
    (await ann.getByRole('heading', { name: 'Tap your name', exact: true }).isVisible()) && (await annSeat.isEnabled()),
    '🔒 seats locked: a tab whose seat moved still says “Tap your name” over its own seat (it can take it back)',
  );
  setState({ locked: false, scores: { a: 200, b: 400 } });
  await ann.locator('#seats-status').getByText('The host has locked the player list').waitFor({ state: 'hidden' });
  await annSeat.click();
  await big(ann).getByText('Ann').waitFor();
  assert(true, 'and tapping it takes it back here (with the token: no "taken")');
  await ann2.close();

  // Kick Bob: his phone says so and he can pick again.
  const key = `brainrot-buzzer:${room.code}`;
  const bobSaved = await bob.evaluate((k) => localStorage.getItem(k), key);
  assert(!!bobSaved && JSON.parse(bobSaved).seatId === 'b', "Bob's phone keeps its seat token");
  host.send({ t: 'kick', seatId: 'b' });
  await bob.locator('main').getByText('The host signed this phone out').waitFor();
  await bob.getByRole('button', { name: 'Pick your name' }).click();
  await bob.getByRole('heading', { name: 'Tap your name' }).waitFor();
  assert(await bob.getByRole('button', { name: 'Bob' }).isEnabled(), "kicked: Bob's seat is free again");
  // Even a phone that missed the kick (offline) can't come back with the old token: it's told the host took it off the
  // seat straight away (not "Tap your name again", which would be refused too).
  await bob.evaluate(([k, v]) => localStorage.setItem(k, v), [key, bobSaved]);
  await bob.reload();
  await bob.locator('#seats-note').getByText('The host took you off that name').waitFor();
  assert(
    (await bob.evaluate((k) => localStorage.getItem(k), key)) === null,
    'the revoked token is refused, saying the host took Bob off that seat (and forgotten)',
  );
  // A kicked phone can't just tap the same name again (a troll with the code from the stream), even after a reload.
  await bob.getByRole('button', { name: 'Bob' }).click();
  await bob.locator('#seats-note').getByText('The host took you off that name').waitFor();
  assert(true, 'kicked: tapping the same name again is refused for a while ("The host took you off that name…")');

  // Mo moves to a new phone (same Wi-Fi: the same address): his seat is taken by his old one, which is gone. The
  // seat says what to do; the host frees it (no block), and the new phone takes it.
  setState({ seats: [...hs.seats, { id: 'm', name: 'Mo', color: '#0077aa' }] });
  const oldMo = await phone('oldmo');
  await oldMo.goto(`${base}/${room.code}`);
  await oldMo.getByRole('button', { name: 'Mo' }).click();
  await big(oldMo).getByText('Mo').waitFor();
  await oldMo.context().close();
  pages.splice(
    pages.findIndex(([, p]) => p === oldMo),
    1,
  );
  const mo = await phone('mo');
  await mo.goto(`${base}/${room.code}`);
  const moSeat = mo.getByRole('button', { name: /^Mo:/ });
  await moSeat.getByText('Taken (its phone is away) · is this you on a new phone? Ask the host to free it').waitFor();
  assert(await moSeat.isDisabled(), 'a taken seat whose phone is gone says so: "is this you on a new phone? Ask the host to free it"');
  await host.wait((m) => m.t === 'phones' && m.phones.some((p) => p.seatId === 'm' && !p.connected), 'Mo offline');
  host.send({ t: 'kick', seatId: 'm', block: false });
  await mo.getByRole('button', { name: 'Mo', exact: true }).click();
  await big(mo).getByText('Mo').waitFor();
  assert(true, 'the host frees it (no block): Mo takes his seat on the new phone, from the same address');
  await mo.context().close();
  pages.splice(
    pages.findIndex(([, p]) => p === mo),
    1,
  );
  setState({ seats: hs.seats.filter((x) => x.id !== 'm') });

  // ---------- On a desktop browser: a mouse and a keyboard, no touch ----------
  // Kim plays on a laptop, watching the stream in another window. She joins with the keys alone, Space buzzes (once per
  // press, held or not), and the keys stay the buzzer's whatever she clicks. The phones' page is as it was.
  setState({ seats: [...hs.seats, { id: 'k', name: 'Kim', color: '#8e4ec6' }], colorPick: true });
  const kimCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // Counted on the page as they happen (however slow the machine): the buzzes it sends, the AudioContexts it makes, and
  // whether the page took each key (a key it didn't take scrolls the page, or presses a button).
  await kimCtx.addInitScript(() => {
    window.sentBuzzes = 0;
    window.audioMade = 0;
    window.keysSeen = [];
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (d) {
      if (typeof d === 'string' && JSON.parse(d).t === 'buzz') window.sentBuzzes++;
      return send.call(this, d);
    };
    const Ctx = window.AudioContext;
    if (Ctx)
      window.AudioContext = class extends Ctx {
        constructor(...a) {
          super(...a);
          window.audioMade++;
        }
      };
    addEventListener('keydown', (e) => window.keysSeen.push({ key: e.key, repeat: e.repeat, taken: e.defaultPrevented }));
  });
  const kim = await kimCtx.newPage();
  kim.on('pageerror', (e) => errors.push(`[kim] ${e.message}`));
  // "Not you? Change player" asks on the page, never with the browser's own box (an app's browser may not show it).
  kim.on('dialog', (d) => (errors.push(`[kim] dialog: ${d.message()}`), void d.dismiss()));
  pages.push(['kim', kim]);
  const kimBuzzes = () => kim.evaluate(() => window.sentBuzzes);
  /** Kim's page sent exactly n buzzes in all, and no more come after. */
  const buzzedTimes = async (n, what) => {
    await kim.waitForFunction((n) => window.sentBuzzes >= n, n);
    await sleep(300);
    const got = await kimBuzzes();
    assert(got === n, `${what} (${got - (n - 1)} buzz${got - (n - 1) === 1 ? '' : 'es'})`);
  };
  const arm = async (armId, clue = `Q${armId}`) => {
    setState({ phase: 'armed', armId, clue: { text: clue }, answering: null, lockedOut: [] });
    await big(kim).getByText('BUZZ!').waitFor();
  };
  await kim.goto(base);
  await kim.keyboard.type(room.code.toLowerCase());
  await kim.keyboard.press('Enter');
  await kim.getByRole('heading', { name: 'Click your name' }).waitFor();
  const kimSeat = kim.locator('#seat-list .seat[data-seat="k"]');
  assert(
    (await kimSeat.locator('kbd').innerText()) === '5' &&
      (await kimSeat.getAttribute('aria-keyshortcuts')) === '5' &&
      (await kim.getByRole('button', { name: 'Kim', exact: true }).count()) === 1,
    'desktop: "Click your name", each seat with its number key (5 for Kim; the key isn’t part of its name)',
  );
  assert(
    (await bob.getByRole('heading', { name: 'Tap your name' }).isVisible()) && (await bob.locator('#seat-list kbd').first().isHidden()),
    'a phone still says "Tap your name", with no number keys',
  );
  await kim.keyboard.press('1'); // Ann's seat: taken, so nothing
  await kim.keyboard.press('5');
  await big(kim).getByText('Kim').waitFor();
  await kim.waitForFunction(() => document.activeElement?.id === 'buzz');
  await sleep(300);
  assert((await kimBuzzes()) === 0, 'desktop: a seat taken with the keys puts them on the buzzer (not the page), and nothing buzzes');
  assert((await kim.evaluate(() => window.audioMade)) >= 1, 'Kim joins with the keys alone (the code, Enter, 5): her page may play sound from then on');
  const keysHint = kim.locator('#keys');
  assert(
    (await keysHint.innerText()) === 'Press Space to buzz' &&
      (await kim.locator('#buzz').getAttribute('aria-keyshortcuts')) === 'Space' &&
      (await kim.locator('#buzz').getAttribute('aria-describedby')) === 'keys',
    'the buzzer says "Press Space to buzz" (to a screen reader too: its shortcut and description)',
  );
  assert((await ann.locator('#keys').isHidden()) && (await ann.locator('#buzz').getAttribute('aria-keyshortcuts')) === null, 'a phone shows no key hint');
  assert((await kim.locator('#buzz').evaluate((b) => getComputedStyle(b).cursor)) === 'default', 'nothing to buzz yet: the buzzer has no hand cursor');

  // Clicks on 🎨 (Esc shuts it), a colour, the sound (off and on) and "Not you?" (cancelled): Space still buzzes.
  const colours = kim.getByRole('group', { name: 'Pick your color' });
  await kim.getByRole('button', { name: '🎨 Change your color' }).click();
  await colours.waitFor();
  await kim.keyboard.press('Escape');
  await colours.waitFor({ state: 'hidden' });
  await kim.getByRole('button', { name: '🎨 Change your color' }).click();
  await colours.locator('.swatch:not(.taken):not([aria-pressed="true"])').first().click();
  await colours.waitFor({ state: 'hidden' });
  await host.wait((m) => m.t === 'color' && m.seatId === 'k', 'Kim’s colour');
  await kim.locator('#sound').click();
  await kim.locator('#sound').getByText('Muted').waitFor();
  await kim.locator('#sound').click();
  await kim.locator('#sound').getByText('Sound on').waitFor();
  // It asks first, under the link: Kim says no (Keep playing).
  await kim.getByRole('button', { name: 'Not you? Change player' }).click();
  await kim.getByRole('group', { name: 'Give up this player and pick again?' }).waitFor();
  assert(
    (await kim.getByRole('button', { name: 'Not you? Change player' }).getAttribute('aria-expanded')) === 'true' &&
      (await kim.getByRole('button', { name: 'Give up Kim', exact: true }).isVisible()),
    '“Not you?” asks on the page, under the link: Keep playing, or Give up Kim',
  );
  await kim.getByRole('button', { name: 'Keep playing', exact: true }).click();
  await kim.locator('#leave-ask').waitFor({ state: 'hidden' });
  await arm(101, 'This planet is red '.repeat(8));
  assert((await kim.locator('#buzz').evaluate((b) => getComputedStyle(b).cursor)) === 'pointer', 'BUZZ!: the hand cursor');
  let n = await kimBuzzes();
  await kim.keyboard.press('Space');
  await host.wait((m) => m.t === 'buzz' && m.armId === 101 && m.seatId === 'k', 'Kim’s Space buzz');
  await buzzedTimes(++n, 'after clicks on 🎨, Esc, a colour, the sound and "Not you?", Space buzzes: the keys stayed the buzzer’s');
  assert((await colours.isHidden()) && (await kim.locator('#sound').innerText()).includes('Sound on'), 'and Space pressed none of those');
  await kim.keyboard.press('Enter');
  await buzzedTimes(++n, 'and so does Enter (no confirm from "Not you?", the last thing clicked)');
  // A button the keys were moved to with Tab takes Enter and Space, as any button does (the sound, off and on: no
  // buzz). With the keys off it again, Space buzzes.
  await kim.locator('#sound').focus();
  await kim.keyboard.press('Enter');
  await kim.locator('#sound').getByText('Muted').waitFor();
  await kim.keyboard.press('Space');
  await kim.locator('#sound').getByText('Sound on').waitFor();
  await sleep(300);
  assert((await kimBuzzes()) === n, 'Enter and Space press a button Tab moved the keys to (the sound, off and on: no buzz)');
  await kim.evaluate(() => document.activeElement?.blur());
  await kim.keyboard.press('Space');
  await buzzedTimes(++n, 'with the keys off it, Space buzzes again');
  assert((await kim.locator('#sound').innerText()).includes('Sound on'), 'and doesn’t press the sound');

  // Desktop layout: a window wider than tall puts the question beside the button, at any size, so nothing scrolls: a
  // laptop's short one, a big one (no wider than 1280px, in the middle; Pass's place and the key hint under the button
  // from 820px tall), a 4K one (no taller than about 1000px). One taller than wide has them one above the other.
  const fit = () =>
    kim.evaluate(() => {
      const el = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
      const r = (id) => el(id).getBoundingClientRect();
      const inside = (b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5;
      const [b, k, s] = [r('buzz'), r('keys'), r('s-buzz')];
      // (The button's middle and its laid-out half: a lit one pulses, and its box with it.)
      const [bx, by, half] = [b.left + b.width / 2, b.top + b.height / 2, el('buzz').offsetWidth / 2];
      return {
        scroll: document.documentElement.scrollHeight - innerHeight,
        size: Math.round(b.width),
        mid: Math.round(bx - innerWidth / 2),
        shown: ['buzz', 'me', 'keys', 'leave'].every((id) => inside(r(id))),
        grid: getComputedStyle(el('s-buzz')).display === 'grid',
        beside: r('clue').right <= bx - half,
        under: k.top >= by + half && Math.abs(k.left + k.width / 2 - bx) <= 1,
        wide: Math.round(s.width),
        off: Math.round(s.left + s.width / 2 - innerWidth / 2),
        level: Math.round(by - (s.top + s.height / 2)),
        foot: Math.round(/** @type {Element} */ (document.querySelector('.side.foot')).getBoundingClientRect().bottom),
      };
    });
  const fitAt = async (width, height) => {
    await kim.setViewportSize({ width, height });
    await sleep(250);
    return fit();
  };
  const laptop = await fit();
  assert(
    laptop.scroll <= 0 && laptop.shown && laptop.size >= 450 && laptop.grid && laptop.beside && !laptop.under,
    `1280×720 with a long clue: beside the button (${laptop.size}px), no scrolling, the hint (on the question's side), the name and score all on screen`,
  );
  const big1080 = await fitAt(1920, 1080);
  assert(
    big1080.grid && big1080.beside && big1080.scroll <= 0 && big1080.shown && big1080.size >= 500 && big1080.wide <= 1280 && Math.abs(big1080.off) <= 1,
    `1920×1080: still beside the button (${big1080.size}px), in a block ${big1080.wide}px wide in the middle, everything on screen`,
  );
  assert(big1080.under && Math.abs(big1080.level) <= 1, 'and the key hint is under the button, which is in the middle of its column');
  const big4k = await fitAt(2560, 1440);
  assert(
    big4k.grid && big4k.shown && big4k.foot <= 1232 && Math.abs(big4k.level) <= 1,
    `2560×1440: the name and score don't sink to the bottom (the foot ends at ${big4k.foot})`,
  );
  const [short800, tall820] = [await fitAt(1280, 800), await fitAt(1280, 820)];
  assert(
    short800.grid && !short800.under && tall820.under && tall820.scroll <= 0 && tall820.shown,
    `the hint goes under the button from 820px tall (at 1280×800 it is beside it still) (${JSON.stringify([short800, tall820])})`,
  );
  const squarish = await fitAt(1280, 1000);
  assert(squarish.grid && squarish.beside && squarish.scroll <= 0 && squarish.shown, '1280×1000 (wider than tall, not 4:3): beside the button too');
  const upright = await fitAt(700, 1000);
  assert(
    !upright.grid && Math.abs(upright.mid) <= 2 && upright.size >= 450,
    `700×1000 (taller than wide): one above the other, the button (${upright.size}px) in the middle`,
  );
  await kim.setViewportSize({ width: 1280, height: 720 });

  // Space held down (the keys repeat): one buzz, and the page never scrolls.
  await arm(102);
  await kim.evaluate(() => {
    document.activeElement?.blur();
    window.keysSeen = [];
  });
  for (let i = 0; i < 12; i++) {
    await kim.keyboard.down('Space');
    await sleep(40);
  }
  await kim.keyboard.up('Space');
  await buzzedTimes(++n, 'Space held down buzzes once');
  const held = await kim.evaluate(() => window.keysSeen.filter((k) => k.key === ' '));
  assert(held.length === 12 && held.filter((k) => k.repeat).length === 11 && held.every((k) => k.taken), 'and every repeat is the page’s (no scrolling)');
  // Enter held on the focused buzzer (where the keys go back after a wager): one buzz too.
  await arm(103);
  await kim.locator('#buzz').focus();
  for (let i = 0; i < 30; i++) {
    await kim.keyboard.down('Enter');
    await sleep(50);
  }
  await kim.keyboard.up('Enter');
  await buzzedTimes(++n, 'Enter held on the focused buzzer buzzes once');
  // A mouse press held down: one buzz, not a second as it comes up.
  await arm(104);
  const box = await kim.locator('#buzz').boundingBox();
  await kim.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await kim.mouse.down();
  await sleep(750);
  await kim.mouse.up();
  await buzzedTimes(++n, 'a mouse press held 750 ms buzzes once (not again as it comes up)');

  // Keys only, before the buzzers open ("Get ready…"): Space on 🎨 (Tab took the keys there) opens the picker, the arrows
  // and Space pick a colour, and the keys go on to the buzzer. No early buzz on the way: Space buzzes once BUZZ! is lit.
  setState({ phase: 'closed', armId: 105, clue: { text: 'Q105' }, answering: null, lockedOut: [] });
  await big(kim).getByText('Get ready…').waitFor();
  const colourMsgs = host.got.length;
  await kim.locator('#color-btn').focus();
  await kim.keyboard.press('Space');
  await colours.waitFor();
  await kim.keyboard.press('Tab');
  await kim.waitForFunction(() => document.activeElement?.classList.contains('swatch'));
  for (let i = 0; i < 12 && (await kim.evaluate(() => document.activeElement?.getAttribute('aria-pressed') === 'true')); i++)
    await kim.keyboard.press('ArrowRight');
  const picked = await kim.evaluate(() => document.activeElement?.dataset.color);
  await kim.keyboard.press('Space');
  await host.wait(
    (m) => host.got.indexOf(m) >= colourMsgs && m.t === 'color' && m.seatId === 'k' && m.color === picked?.toLowerCase(),
    'Kim’s colour picked with the keys',
  );
  await colours.waitFor({ state: 'hidden' });
  await kim.waitForFunction(() => document.activeElement?.id === 'buzz');
  await sleep(300);
  assert(
    (await kimBuzzes()) === n && (await big(kim).innerText()) === 'Get ready…',
    'keys only, before the buzzers open: Space on 🎨 opens the picker, Space on a colour picks it, and the keys go on to the buzzer (no early buzz)',
  );
  // Esc from a colour shuts the picker, the keys on the buzzer too.
  await kim.locator('#color-btn').focus();
  await kim.keyboard.press('Enter');
  await colours.waitFor();
  await kim.keyboard.press('Tab');
  await kim.waitForFunction(() => document.activeElement?.classList.contains('swatch'));
  await kim.keyboard.press('Escape');
  await colours.waitFor({ state: 'hidden' });
  await kim.waitForFunction(() => document.activeElement?.id === 'buzz');
  assert((await kimBuzzes()) === n, 'Esc from a colour shuts the picker, the keys on the buzzer (no buzz)');
  await arm(105);
  await kim.keyboard.press('Space');
  await buzzedTimes(++n, 'BUZZ!: Space there buzzes');
  assert((await big(kim).innerText()) !== 'Too early', 'not too early: no press counted before the buzzers opened');

  // A wager after a click on 🎨 (open and shut): the box takes the keys as it opens; Enter sends.
  setState({ phase: 'lobby', clue: null, answering: null });
  await big(kim).getByText('Kim').waitFor();
  await kim.evaluate(() => document.activeElement?.blur());
  await kim.getByRole('button', { name: '🎨 Change your color' }).click();
  await kim.getByRole('button', { name: '🎨 Change your color' }).click();
  await colours.waitFor({ state: 'hidden' });
  setState({ status: { text: 'Final Jeopardy! · Rivers' }, wager: { id: 'kw', kind: 'final', open: true, seats: [{ id: 'k', max: 1000 }] } });
  await kim.waitForFunction(() => document.activeElement?.id === 'wager-in');
  assert(await keysHint.isHidden(), 'the wager box takes the keys as it opens, even after a click on 🎨 (and the Space hint goes)');
  await kim.keyboard.type('500');
  await kim.keyboard.press('Enter');
  const wager = await host.wait((m) => m.t === 'wager' && m.id === 'kw' && m.seatId === 'k', 'Kim’s wager');
  assert(wager.amount === 500, 'typed and sent with Enter: the host has Kim’s 500');
  setState({ wager: { ...hs.wager, open: false, seats: [{ id: 'k', max: 1000, amount: 500 }] } });
  await kim.waitForFunction(() => document.activeElement?.id === 'buzz');
  assert(
    (await big(kim).innerText()) === 'Wager locked' && (await keysHint.isHidden()) && (await kim.locator('#buzz').getAttribute('aria-keyshortcuts')) === null,
    'locked: the keys go back to the buzzer, but no "Press Space to buzz" under "Wager locked" (nothing buzzes)',
  );
  // A ✍ clue: the answer box takes the keys, even from 🎨 where Tab had left them; a space typed in it is a space (no
  // buzz); Enter sends.
  await kim.locator('#color-btn').focus();
  setState({ status: null, wager: null, clue: { text: 'The longest river in Africa' }, answers: { id: 'ka', open: true, seats: [{ id: 'k' }] } });
  await kim.waitForFunction(() => document.activeElement?.id === 'answer-in');
  assert(
    (await kim.locator('#answer-keys').innerText()) === 'Enter sends · Shift+Enter for a new line',
    'the answer box takes the keys as it opens (from 🎨 too, where Tab had left them), and says Enter sends',
  );
  // A big window: the box beside the question, its send button on screen.
  await kim.setViewportSize({ width: 1920, height: 1080 });
  await sleep(300);
  const boxBig = await kim.evaluate(() => {
    const r = (id) => /** @type {HTMLElement} */ (document.getElementById(id)).getBoundingClientRect();
    const send = r('answer-send');
    return { beside: r('answer-form').left >= r('clue').right, send: send.top >= 0 && send.bottom <= innerHeight + 0.5 && send.right <= innerWidth + 0.5 };
  });
  assert(boxBig.beside && boxBig.send, 'at 1920×1080 the answer box is beside the question, its send button on screen');
  await kim.setViewportSize({ width: 1280, height: 720 });
  await kim.waitForFunction(() => document.activeElement?.id === 'answer-in');
  n = await kimBuzzes();
  await kim.keyboard.type('Blue Nile');
  await kim.keyboard.press('Enter');
  const answer = await host.wait((m) => m.t === 'answer' && m.id === 'ka' && m.seatId === 'k', 'Kim’s answer');
  assert(answer.text === 'Blue Nile' && (await kimBuzzes()) === n, 'typed and sent with Enter ("Blue Nile": its space typed, no buzz)');
  // Kim's in, Ann and Cat aren't yet: her phone says whom the answers still wait on (names only); none once they lock.
  // Not Bob: no phone holds his seat (the host took his off), so he answers out loud and never sends one. The line's
  // room is kept, empty or not, so it coming and going moves nothing.
  const waitBox = async () => JSON.stringify(Object.values((await kim.locator('#answer-wait').boundingBox()) ?? {}).map(Math.round));
  const waitRoom = await waitBox();
  setState({ answers: { id: 'ka', open: true, seats: [{ id: 'k', got: 1 }, { id: 'a' }, { id: 'b' }, { id: 'c' }] } });
  await kim.locator('#answer-wait').getByText('Waiting on Ann & Cat…', { exact: true }).waitFor();
  assert((await waitBox()) === waitRoom, 'the waiting line takes the room kept for it: nothing moves as it comes');
  setState({ answers: { id: 'ka', open: true, seats: [{ id: 'k', got: 1 }, { id: 'a', got: 2 }, { id: 'b' }, { id: 'c' }] } });
  await kim.locator('#answer-wait').getByText('Waiting on Cat…', { exact: true }).waitFor();
  setState({ answers: { id: 'ka', open: false, seats: [{ id: 'k', got: 1 }, { id: 'a', got: 2 }, { id: 'b' }, { id: 'c' }] } });
  // (Locked: the box goes, and its waiting line with it.)
  await kim.locator('#answer-wait').waitFor({ state: 'hidden' });
  setState({ answers: null, clue: null });
  await big(kim).getByText('Kim').waitFor();

  // ＋ Pick any color with the keys alone: the arrows move the square and the hue strip, the buzzer shows it, and nothing
  // is sent (nor buzzed) until Enter. It stays open, the colour kept, as the room's view comes and goes.
  const anyBox = kim.getByRole('dialog', { name: 'Pick any color' });
  const kimBuzzColour = () => kim.evaluate(() => getComputedStyle(document.getElementById('buzz')).getPropertyValue('--seat').trim());
  const kimHex = () => kim.locator('#any-hex').inputValue();
  const openKimAny = async () => {
    await kim.locator('#color-btn').focus();
    await kim.keyboard.press('Enter');
    await colours.waitFor();
    await colours.locator('[data-own]').focus();
    await kim.keyboard.press('Enter');
    await anyBox.waitFor();
    await kim.waitForFunction(() => document.activeElement?.id === 'any-sq');
  };
  const kimColour = (await kimBuzzColour()).toLowerCase();
  let colourFrom = host.got.length;
  const coloursSent = () => host.got.slice(colourFrom).filter((m) => m.t === 'color');
  n = await kimBuzzes();
  await openKimAny();
  const anyLeft = async (width, height) => {
    await kim.setViewportSize({ width, height });
    await sleep(300);
    return kim.evaluate(() => {
      const r = (id) => /** @type {HTMLElement} */ (document.getElementById(id)).getBoundingClientRect();
      return r('any').right <= r('buzz').left;
    });
  };
  const anyAt720 = await anyLeft(1280, 720);
  const anyAt820 = await anyLeft(900, 820);
  assert(anyAt720 && anyAt820, '＋ Pick any color opens at the left: the whole buzzer shows the colour (1280×720 and 900×820)');
  await kim.setViewportSize({ width: 1280, height: 720 });
  await kim.waitForFunction(() => document.activeElement?.id === 'any-sq');
  for (let i = 0; i < 3; i++) await kim.keyboard.press('ArrowUp');
  await kim.keyboard.press('Space');
  await kim.keyboard.press('Tab');
  await kim.waitForFunction(() => document.activeElement?.id === 'any-hue');
  await kim.keyboard.press('Shift+ArrowLeft');
  const draft = await kimHex();
  await sleep(300);
  assert(
    draft !== kimColour && (await kimBuzzColour()) === draft && coloursSent().length === 0 && (await kimBuzzes()) === n,
    `keys only: 🎨, ＋, then ↑ on the square and Shift+← on the hue strip: the buzzer is ${draft}, nothing sent, Space buzzed nothing`,
  );
  // Ann takes that very colour (the view drawn again): OK is off and says why; the picker stays, the colour kept.
  const annColour = hs.seats.find((x) => x.id === 'a').color;
  setState({ seats: hs.seats.map((x) => (x.id === 'a' ? { ...x, color: draft } : x)) });
  await anyBox.getByText('Another player has this color').waitFor();
  await kim.keyboard.press('Enter');
  await sleep(300);
  assert(
    (await anyBox.isVisible()) && (await kimHex()) === draft && (await anyBox.getByRole('button', { name: 'OK' }).isDisabled()) && coloursSent().length === 0,
    'another player takes it while it’s open: the picker stays, the colour kept, OK off ("Another player has this color"), Enter sends nothing',
  );
  await kim.keyboard.press('ArrowRight');
  await kim.waitForFunction(() => !document.getElementById('any-ok').disabled);
  const anyPicked = await kimHex();
  await kim.keyboard.press('Enter');
  await host.wait((m) => host.got.indexOf(m) >= colourFrom && m.t === 'color' && m.seatId === 'k', 'Kim’s colour from ＋');
  await anyBox.waitFor({ state: 'hidden' });
  await kim.waitForFunction(() => document.activeElement?.id === 'buzz');
  assert(
    coloursSent().length === 1 && coloursSent()[0].color === anyPicked && (await kimBuzzColour()) === anyPicked && (await colours.isHidden()),
    `→ makes it free again, Enter sends it (once: ${anyPicked}), the picker and the palette shut, the keys on the buzzer`,
  );
  setState({ seats: hs.seats.map((x) => (x.id === 'a' ? { ...x, color: annColour } : x.id === 'k' ? { ...x, color: anyPicked } : x)) });
  // Esc: the colour it was, back on ＋ in the palette.
  colourFrom = host.got.length;
  await openKimAny();
  await kim.keyboard.press('ArrowDown');
  assert((await kimBuzzColour()) !== anyPicked, 'moved again: the buzzer shows it');
  await kim.keyboard.press('Escape');
  await anyBox.waitFor({ state: 'hidden' });
  await kim.waitForFunction(() => document.activeElement?.dataset.own === '');
  assert(
    (await kimBuzzColour()) === anyPicked && (await colours.isVisible()) && coloursSent().length === 0,
    'Esc puts the colour back, nothing sent, the keys on ＋ in the palette',
  );
  // The host turns colour picking off while it's open: it shuts, the colour it was back, nothing sent.
  await kim.keyboard.press('Enter');
  await anyBox.waitFor();
  await kim.keyboard.press('ArrowDown');
  setState({ colorPick: undefined });
  await anyBox.waitFor({ state: 'hidden' });
  await sleep(300);
  assert(
    (await kimBuzzColour()) === anyPicked && coloursSent().length === 0 && (await kim.locator('#color-btn').isHidden()),
    'the host turns colour picking off while it’s open: it shuts, the colour it was back on the buzzer, nothing sent',
  );
  setState({ colorPick: true });
  await kim.locator('#color-btn').waitFor();

  // Another window has the keyboard (the stream): the page says Space goes there, and to click here first.
  await kim.evaluate(() => dispatchEvent(new Event('blur')));
  await keysHint.getByText('Space goes to another window: click here first').waitFor();
  await kim.evaluate(() => dispatchEvent(new Event('focus')));
  await keysHint.getByText('Press Space to buzz').waitFor();
  assert(true, 'another window has the keyboard: the hint says so, and goes back once this one has it');
  // Back after a reload with the keys alone: the first key press lets the page play sound.
  await kim.reload();
  await big(kim).getByText('Kim').waitFor();
  assert((await kim.evaluate(() => window.audioMade)) === 0, 'reloaded: no sound allowed yet');
  await kim.keyboard.press('Space');
  await kim.waitForFunction(() => window.audioMade === 1);
  assert(true, 'a key press lets the page play sound (a keyboard-only player hears BUZZ! too)');

  // The host frees Kim's seat: the notice takes the keys (Space, pressed to buzz, doesn't shut it), and Enter takes its
  // button. Then Esc goes back from the name form and from waiting to be let in, and the arrow keys walk the list.
  host.send({ t: 'kick', seatId: 'k', block: false });
  await kim.locator('main').getByText('The host freed your name').waitFor();
  assert((await kim.locator('#msg-text').innerText()).includes('click your name again'), 'the notice says "click", not "tap"');
  await kim.waitForFunction(() => document.activeElement?.id === 'msg-title');
  await kim.keyboard.press('Space');
  await sleep(300);
  assert(await kim.locator('#s-msg').isVisible(), 'the notice takes the keys as it comes up: Space doesn’t shut it before it’s read');
  await kim.keyboard.press('Enter');
  await kim.getByRole('heading', { name: 'Click your name' }).waitFor();
  await kim.getByRole('button', { name: "＋ I'm new" }).click();
  await kim.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).waitFor();
  await kim.keyboard.press('Escape');
  await kim.getByRole('heading', { name: 'Click your name' }).waitFor();
  await kim.waitForFunction(() => document.activeElement?.id === 'new-btn');
  assert(true, 'Esc on "What’s your name?" goes back, the keys on ＋ I’m new');
  await kim.keyboard.press('Enter');
  await kim.keyboard.type('Kay');
  await kim.keyboard.press('Enter');
  await kim.locator('main').getByText('Waiting for the host to let you in…').waitFor();
  // (At once: before the room has even said it's waiting, Esc goes back to the list, not to the name form.)
  await kim.keyboard.press('Escape');
  await kim.getByRole('heading', { name: 'Click your name' }).waitFor();
  await kim.waitForFunction(() => document.activeElement?.id === 'new-btn');
  const kayAsks = () => host.got.findLast((m) => m.t === 'phones').phones.some((p) => p.pendingName === 'Kay');
  await until(() => !kayAsks(), { timeout: 10_000, every: 250 });
  await sleep(500);
  assert(!kayAsks(), 'Esc while waiting to be let in takes the request back (the host stops seeing it)');
  assert(true, 'and the keys are on ＋ I’m new');
  await kim.keyboard.press('ArrowUp');
  await kim.waitForFunction(() => document.activeElement?.dataset.seat === 'k');
  assert(true, '↑ from ＋ I’m new goes up the list (to Kim, the last free seat)');
  await kimCtx.close();
  pages.splice(
    pages.findIndex(([, p]) => p === kim),
    1,
  );
  setState({ phase: 'lobby', clue: null, answering: null, lockedOut: [], colorPick: undefined, seats: hs.seats.filter((x) => x.id !== 'k') });

  // 🔒 Lock seats: nobody new gets a seat.
  setState({ locked: true });
  await bob.locator('#seats-status').getByText('The host has locked the player list').waitFor();
  assert(await bob.getByRole('button', { name: 'Bob' }).isDisabled(), '🔒 seats locked: free seats are greyed out');
  assert(await bob.getByRole('button', { name: "＋ I'm new" }).isHidden(), '🔒 and nobody can ask to join');
  assert(
    (await bob.getByRole('heading', { name: 'The player list is locked', exact: true }).isVisible()) &&
      !(await bob.locator('#live').innerText()).includes('Tap your name'),
    '🔒 with no name Bob can tap, the heading says the player list is locked (not “Tap your name”)',
  );
  await shot(bob, 'seats-locked');
  /** What "Not you? Change player" asks Dee now, seated since before the lock (she says no). */
  const deeAsks = async () => {
    await dee.getByRole('button', { name: 'Not you? Change player' }).click();
    const said = await dee.locator('#leave-q').innerText();
    await dee.getByRole('button', { name: 'Keep playing', exact: true }).click();
    await dee.locator('#leave-ask').waitFor({ state: 'hidden' });
    return said;
  };
  /** Waits (up to 10 s) until Dee's "Not you?" asks with (or without) the lock's warning. */
  const deeWarned = async (on) => {
    return until(async () => (await deeAsks()).includes('locked the player list') === on, { timeout: 10_000, every: 200 });
  };
  assert(await deeWarned(true), '🔒 a seated phone’s “Not you?” warns that the player list is locked (she couldn’t get back in)');
  setState({ locked: false });
  await bob.locator('#seats-status').getByText('The host has locked the player list').waitFor({ state: 'hidden' });
  assert(await bob.getByRole('heading', { name: 'Tap your name', exact: true }).isVisible(), 'unlocked: Bob’s heading says to tap his name again');
  assert(await deeWarned(false), 'unlocked: it asks plainly again');
  // Locked, a player taken out and put back (the host's Ctrl+Z, ↩ Restore) can't tap their name: their phone says why.
  setState({ locked: true });
  const withDee = hs.seats;
  setState({ seats: withDee.filter((x) => x.id !== 'd') });
  await dee.locator('#seats-note').getByText('The host took you out of the game.').waitFor();
  setState({ seats: withDee });
  await dee.locator('#seats-note').getByText('The host put you back in the game, but the player list is locked: ask the host to unlock it.').waitFor();
  assert(true, 'put back while the player list is locked: Dee’s phone says to ask the host to unlock it (not “Tap your name” over a greyed name)');
  setState({ locked: false });
  await dee.locator('#seats-note').getByText('The host put you back in the game. Tap your name.').waitFor();
  await dee.getByRole('button', { name: 'Dee', exact: true }).click();
  await big(dee).getByText('Dee').waitFor();
  assert(true, 'unlocked: it says to tap her name, and she does');

  // A status line when nobody buzzes: the Daily Double's player sees their own words.
  setState({ status: { text: 'Daily Double: Ann', seats: ['a'], seatsText: "Daily Double — you're up!" } });
  await small(ann).getByText("Daily Double — you're up!").waitFor();
  await small(dee).getByText('Daily Double: Ann').waitFor();
  assert(true, 'a status line: "Daily Double — you\'re up!" for Ann, "Daily Double: Ann" for the others');
  setState({ status: null });

  // Multiple choice on a short phone, 6 choices (one of 3 lines) under a caption, a question of 2 lines and the timer:
  // after a tap, “📨 Sent: B…” under them is scrolled into sight (it was under the bottom of the screen).
  await dee.setViewportSize({ width: 360, height: 640 });
  const six = ['Penicillin', 'Aspirin', 'Insulin', 'The smallpox vaccine, first given to a boy in 1796 by a country doctor', 'Morphine', 'Quinine'].map(
    (text, i) => ({ id: `c${i}`, text }),
  );
  setState({
    clue: { text: 'This pain reliever was first made from willow bark, and Bayer sold it from 1899', caption: 'Medicine · $600' },
    timer: { left: 30000 },
    answers: { id: 'mc6', open: true, seats: [{ id: 'd' }], choices: six },
  });
  await dee.locator('#answer-choices .choice').nth(5).waitFor();
  await dee.locator('#answer-choices .choice', { hasText: 'Aspirin' }).click();
  await dee
    .locator('#answer-state')
    .getByText(/^📨 Sent: B\./)
    .waitFor();
  await dee.waitForFunction(
    () => {
      const r = document.getElementById('answer-state').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight + 0.5;
    },
    null,
    { timeout: 5000 },
  );
  assert(true, 'a choice tapped on a short phone: its “📨 Sent: B” line is scrolled into sight');
  await shot(dee, 'choice-sent-360x640');
  setState({ clue: null, timer: null, answers: null });
  await big(dee).getByText('Dee').waitFor();
  await dee.setViewportSize({ width: 360, height: 740 });

  // The host's connection drops with the buzzers open: phones are told, the race goes on, and the host hears who won
  // once it's back.
  setState({ phase: 'armed', armId: 6, clue: { text: 'Q6' }, answering: null, lockedOut: [] });
  await big(dee).getByText('BUZZ!').waitFor();
  await dee.locator('#flash.on').waitFor({ state: 'attached' });
  assert(true, 'the screen flashes when BUZZ! lights up');
  host.close();
  await dee.locator('#host-note').waitFor();
  // A phone opening the link sees it on screen, held at the foot of a list longer than the screen (it isn't above the
  // names: a line coming or going there would move them all under a player's tap).
  const ida = await phone('ida', 360, 640);
  await ida.goto(`${base}/${room.code}`);
  await ida.getByRole('heading', { name: 'Tap your name' }).waitFor();
  const away = await ida.locator('#host-away').evaluate((e) => {
    const r = e.getBoundingClientRect();
    return !e.hidden && r.top >= 0 && r.bottom <= innerHeight + 0.5 && e.textContent === 'The host’s connection dropped: waiting for them…';
  });
  assert(away, 'a phone opening the link sees the same “The host’s connection dropped: waiting for them…” on screen');
  pages.splice(
    pages.findIndex(([, p]) => p === ida),
    1,
  );
  await ida.context().close();
  assert(
    (await dee.locator('#host-note').innerText()) === 'The host’s connection dropped: waiting for them…',
    `phones see that the host's connection dropped, with no promise they'll be back (${await dee.locator('#host-note').innerText()})`,
  );
  await press(dee);
  await big(dee).getByText("You're answering!").waitFor();
  host = await connectHost(room.code, room.hostToken);
  await host.wait((m) => m.t === 'welcome', 'welcome again');
  const missed = await host.wait((m) => m.t === 'buzz' && m.armId === 6 && m.rank === 1, 'the buzz it missed');
  assert(missed.seatId === 'd', 'back, the host hears the buzz it missed (Dee won while it was away)');
  setState({});
  await dee.locator('#host-note').waitFor({ state: 'hidden' });
  assert((await big(dee).innerText()) === "You're answering!", 'the winner stands, and the note goes once the host is back');

  // Right: the phones say who got it, not "Get ready"; pressing now is no early buzz.
  setState({ phase: 'closed', answering: null, done: { by: 'd' } });
  await big(ann).getByText('Dee got it').waitFor();
  await big(dee).getByText('You got it!').waitFor();
  await press(ann);
  await sleep(400);
  assert((await big(ann).innerText()) === 'Dee got it', 'a right answer: "Dee got it" / "You got it!", and a press then is no early buzz');
  // A host that sends results: hers, in green, in place of "You got it!" (which stays only for a host from before).
  setState({ results: { d: { kind: 'buzz', key: 'r-dee', right: true, delta: 400 } } });
  await big(dee)
    .getByText(/^✔ Right! \+\u2060?\$400$/)
    .waitFor();
  assert(
    (await dee.locator('#buzz.right').count()) === 1 &&
      (await small(dee).innerText()) === 'Wait for the next clue' &&
      (await big(ann).innerText()) === 'Dee got it',
    'with results: "✔ Right! +$400" in green on hers, over "Wait for the next clue"; "Dee got it" on the others',
  );
  setState({ phase: 'lobby', clue: null, done: null, results: undefined });

  // The tiebreaker, four players and two tied (Ann and Dee): the host arms only the two, Bob and Cat locked out and not in it.
  const scoresWere = hs.scores;
  const tbStatus = {
    text: 'Tiebreaker!',
    sub: 'Ann & Dee are tied for first',
    seats: ['a', 'd'],
    seatsText: 'Tiebreaker!',
    seatsSub: 'Buzz when it lights up',
  };
  setState({
    phase: 'armed',
    armId: 62,
    clue: { text: 'Closest to 100?', caption: 'Tiebreaker' },
    answering: null,
    lockedOut: ['b', 'c'],
    notIn: ['b', 'c'],
    status: tbStatus,
    scores: { a: 500, d: 500, b: 100, c: 100 },
  });
  await big(ann).getByText('BUZZ!').waitFor();
  await big(dee).getByText('BUZZ!').waitFor();
  await small(cat).getByText('You’re not in this one').waitFor();
  assert((await big(cat).innerText()) === 'Wait', 'the tiebreaker: U arms only the tied phones; the third says “You’re not in this one”');
  const tbBefore = host.got.length;
  await press(cat);
  await sleep(400);
  assert(!host.got.slice(tbBefore).some((m) => m.t === 'buzz' && m.armId === 62), 'the third phone can’t buzz on the tiebreaker');
  await press(ann);
  const tbFirst = await host.wait((m) => m.t === 'buzz' && m.armId === 62 && m.rank === 1, 'Ann’s buzz on the tiebreaker');
  assert(tbFirst.seatId === 'a', 'a tied player buzzes in');
  setState({ phase: 'answering', answering: 'a' });
  await big(ann).getByText("You're answering!").waitFor();
  // Ann wrong (a 0 mark): she's locked out, and the buzzers open again for Dee alone.
  setState({
    phase: 'armed',
    armId: 63,
    answering: null,
    lockedOut: ['b', 'c', 'a'],
    results: { a: { kind: 'tiebreak', key: 'tb-a', right: false, delta: 0 } },
  });
  await big(dee).getByText('BUZZ!').waitFor();
  await big(ann).getByText('✘ Wrong').waitFor();
  await press(dee);
  const tbSecond = await host.wait((m) => m.t === 'buzz' && m.armId === 63 && m.rank === 1, 'Dee’s buzz on the tiebreaker');
  assert(tbSecond.seatId === 'd', 'a miss locks the one answering out, and the other answers');
  // Both missed: closed. U opens them again for both (Cat still out).
  setState({
    phase: 'closed',
    answering: null,
    lockedOut: ['b', 'c', 'a', 'd'],
    results: { a: { kind: 'tiebreak', key: 'tb-a', right: false, delta: 0 }, d: { kind: 'tiebreak', key: 'tb-d', right: false, delta: 0 } },
  });
  await big(dee).getByText('✘ Wrong').waitFor();
  setState({ phase: 'armed', armId: 64, lockedOut: ['b', 'c'], results: {} });
  await big(ann).getByText('BUZZ!').waitFor();
  await big(dee).getByText('BUZZ!').waitFor();
  assert((await big(cat).innerText()) === 'Wait', 'after both missed, U opens the buzzers again for the tied only');
  await press(dee);
  await host.wait((m) => m.t === 'buzz' && m.armId === 64 && m.rank === 1, 'Dee’s second buzz');
  // Dee crowned: her phone says she won it, then at the end that she came 1st (the tie settled by the tiebreaker).
  setState({ phase: 'closed', answering: null, done: { by: 'd' }, results: { d: { kind: 'tiebreak', key: 'tb-won-d', right: true, delta: 0 } } });
  await big(dee).getByText('🏆 You won the tiebreaker!').waitFor();
  setState({ phase: 'lobby', clue: null, done: null, lockedOut: [], notIn: undefined, results: undefined, status: null, over: true, winner: 'd' });
  await big(dee)
    .getByText(/^You came 1st/)
    .waitFor();
  assert(true, 'the tiebreaker’s winner’s phone says “🏆 You won the tiebreaker!”, then 1st');
  setState({ over: undefined, winner: undefined, scores: scoresWere });
  await big(dee).getByText('Dee').waitFor();

  // On a short phone with a long clue up, "Not you?" opens its question below the screen: the page goes down to it.
  await dee.setViewportSize({ width: 360, height: 640 });
  setState({
    phase: 'closed',
    armId: 61,
    clue: { text: 'This planet is red and has the largest volcano in the solar system, Olympus Mons, three times Everest.' },
  });
  await big(dee).getByText('Get ready…').waitFor();
  await dee.getByRole('button', { name: 'Not you? Change player' }).click();
  const inView = await dee
    .waitForFunction(
      () => {
        const r = document.getElementById('leave-yes').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight + 0.5;
      },
      null,
      { timeout: 2000 },
    )
    .then(
      () => true,
      () => false,
    );
  assert(inView, '“Not you?” on a short phone with a clue up: the question and Give up Dee come into view');
  await dee.getByRole('button', { name: 'Keep playing', exact: true }).click();
  await dee.locator('#leave-ask').waitFor({ state: 'hidden' });
  setState({ phase: 'lobby', clue: null });
  await dee.setViewportSize({ width: 360, height: 740 });

  // "Not you?": Dee lets go of her seat and taps her name again.
  // It asks first (the link sits under the buzz button), on the page. With the keys: Enter on the link puts them on
  // Keep playing, Esc takes the question away and the keys back to the link.
  await dee.locator('#leave').focus();
  await dee.keyboard.press('Enter');
  await dee.waitForFunction(() => document.activeElement?.id === 'leave-no');
  await dee.keyboard.press('Escape');
  await dee.locator('#leave-ask').waitFor({ state: 'hidden' });
  assert(
    (await dee.evaluate(() => document.activeElement?.id)) === 'leave',
    '“Not you?” with the keys: they go to Keep playing; Esc takes the question away, the keys back on the link',
  );
  await dee.getByRole('button', { name: 'Not you? Change player' }).click();
  await dee.getByRole('button', { name: 'Give up Dee', exact: true }).click();
  await dee.getByRole('heading', { name: 'Tap your name' }).waitFor();
  assert(await dee.getByRole('button', { name: 'Dee' }).isEnabled(), '"Not you? Change player" frees the seat');
  await dee.getByRole('button', { name: 'Dee' }).click();
  await big(dee).getByText('Dee').waitFor();

  // Waiting for the host to let her in, Eve's connection drops: her phone asks again by itself.
  const eve = await phone('eve');
  await eve.goto(`${base}/${room.code}`);
  await eve.getByRole('button', { name: "＋ I'm new" }).click();
  await eve.getByRole('textbox', { name: 'Your name (everyone sees it)', exact: true }).fill('Eve');
  await eve.getByRole('button', { name: 'Ask to join' }).click();
  const ask1 = await host.wait((m) => m.t === 'phones' && m.phones.some((p) => p.pendingName === 'Eve'), 'Eve asking');
  const eveConn = ask1.phones.find((p) => p.pendingName === 'Eve').conn;
  taps.get(eve).drop();
  const ask2 = await host.wait((m) => m.t === 'phones' && m.phones.some((p) => p.pendingName === 'Eve' && p.conn !== eveConn), 'Eve asking again', 15_000);
  await eve.locator('main').getByText('Waiting for the host to let you in…').waitFor();
  assert(true, 'a request to join survives a dropped connection (the phone asks again; the host still sees Eve)');
  host.send({ t: 'reject', conn: ask2.phones.find((p) => p.pendingName === 'Eve').conn });
  await eve.locator('#seats-note').getByText("The host didn't let you in.").waitFor();

  // A phone back from the background with a socket that looks open but is dead: it checks, and starts again.
  const catTap2 = taps.get(cat);
  catTap2.delay = 0;
  let routes = catTap2.routes.length;
  catTap2.stall();
  await cat.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await until(() => catTap2.routes.length !== routes, { timeout: 10_000, every: 250 });
  assert(catTap2.routes.length > routes, 'back from the background, a dead connection is noticed in seconds and replaced');
  await big(cat).getByText('Cat').waitFor();
  // A buzz the room never answers: "Sending…", then it starts again at once.
  setState({ phase: 'armed', armId: 7, clue: { text: 'Q7' }, answering: null, lockedOut: [] });
  await big(cat).getByText('BUZZ!').waitFor();
  routes = catTap2.routes.length;
  catTap2.stall();
  await press(cat);
  await small(cat).getByText('Sending…').waitFor();
  await until(() => catTap2.routes.length !== routes, { timeout: 10_000, every: 250 });
  assert(catTap2.routes.length > routes, 'a buzz the room never answered shows "Sending…", and the phone reconnects');
  const resent = await host.wait((m) => m.t === 'buzz' && m.armId === 7 && m.rank === 1, 'the press sent again', 10_000);
  await big(cat).getByText("You're answering!").waitFor();
  assert(resent.seatId === 'c', 'and sends the press again once back in its seat (the buzzers still open): it counts');
  // Back from the background mid-clue: "Checking connection…"; a press then is kept and goes once reconnected.
  setState({ phase: 'armed', armId: 8, clue: { text: 'Q8' }, answering: null, lockedOut: [] });
  await big(cat).getByText('BUZZ!').waitFor();
  routes = catTap2.routes.length;
  catTap2.stall();
  await cat.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await small(cat).getByText('Checking connection…').waitFor();
  await press(cat);
  const kept = await host.wait((m) => m.t === 'buzz' && m.armId === 8 && m.rank === 1, 'the press made while checking', 15_000);
  assert(kept.seatId === 'c' && catTap2.routes.length > routes, 'a press while "Checking connection…" on a dead socket still counts, sent once reconnected');
  setState({ phase: 'lobby', clue: null });
  // An answer, a choice tapped, then a wager, sent into a dead socket: "Sending…" (not the green of "📨 Sent"); within
  // seconds, not the half a minute the pings take, the phone checks and starts again, and sends it once more by itself
  // ("Sending again…"), so the host gets it once and the phone says it's in, with nothing for the player to do.
  const deadSend = async (form, fill, value, got) => {
    const state = cat.locator(`#${form}-state`);
    // (A multiple-choice answer: `value` is the choice tapped, which sends it.)
    const choice = fill === 'a choice' ? cat.locator('#answer-choices .choice', { hasText: value }) : null;
    await (choice ?? cat.locator(`#${form}-in`)).waitFor();
    // (Every line the state shows, however briefly: "Sending again…" may last a moment only.)
    await cat.evaluate((id) => {
      window.stateObs?.disconnect();
      window.stateSeen = [];
      const el = document.getElementById(id);
      window.stateObs = new MutationObserver(() => window.stateSeen.push(el.textContent));
      window.stateObs.observe(el, { childList: true, characterData: true, subtree: true });
    }, `${form}-state`);
    const heard = host.got.length;
    routes = catTap2.routes.length;
    catTap2.stall();
    if (choice) await choice.click();
    else {
      await cat.locator(`#${form}-in`).fill(value);
      await cat.locator(`#${form}-send`).click();
    }
    await state.getByText('Sending…').waitFor();
    const colour = await state.evaluate((e) => getComputedStyle(e).color);
    const at = Date.now();
    await until(() => catTap2.routes.length !== routes, { timeout: 10_000, every: 250 });
    const took = Date.now() - at;
    await host.wait((m) => host.got.indexOf(m) >= heard && got(m), `${fill} sent again`, 10_000);
    await cat
      // (A choice's form keeps its Send button hidden, which takes the sent class all the same.)
      .locator(`#${form}-send.sent:visible`)
      .or(state.getByText(/^📨 Sent/))
      .first()
      .waitFor();
    await sleep(300);
    const seen = await cat.evaluate(() => window.stateSeen);
    const times = host.got.slice(heard).filter(got).length;
    assert(
      colour !== 'rgb(111, 220, 140)' &&
        took < 10_000 &&
        seen.includes('Sending again…') &&
        times === 1 &&
        !(await cat.locator(`#${form}-err`).innerText()) &&
        !(await state.innerText()).startsWith('Sending'),
      `${fill} sent into a dead socket: “Sending…” in grey, not the green of “📨 Sent”; in seconds the phone starts again and sends it once more (“Sending again…”), the host gets it once, and it says it's in (${colour}, ${took} ms, ${times}×, ${JSON.stringify(seen)})`,
    );
  };
  setState({ clue: { text: 'Q9' }, answers: { id: 'c9', open: true, seats: [{ id: 'c' }] } });
  await deadSend('answer', 'an answer', 'Saturn', (m) => m.t === 'answer' && m.id === 'c9' && m.seatId === 'c' && m.text === 'Saturn');
  const moons = ['Saturn', 'Jupiter', 'Uranus'].map((text, i) => ({ id: `m${i}`, text }));
  setState({ answers: { id: 'c9c', open: true, seats: [{ id: 'c' }], choices: moons } });
  await deadSend('answer', 'a choice', 'Jupiter', (m) => m.t === 'answer' && m.id === 'c9c' && m.seatId === 'c' && m.pick === 'm1');
  setState({ clue: null, answers: null, wager: { id: 'c9w', kind: 'final', open: true, seats: [{ id: 'c', max: 1000 }] } });
  await deadSend('wager', 'a wager', '300', (m) => m.t === 'wager' && m.id === 'c9w' && m.seatId === 'c' && m.amount === 300);
  // Someone newer put one in meanwhile (here the host typed $500 for Cat): the phone doesn't send its own again over
  // it, and says what's in.
  setState({ wager: { id: 'c9x', kind: 'final', open: true, seats: [{ id: 'c', max: 1000 }] } });
  await cat.locator('#wager-in').waitFor();
  // (The c9w box is still up until the c9x view comes and empties it: typing before then would go into the old one.)
  await until(async () => (await cat.locator('#wager-in').inputValue()) === '', { what: 'the new wager box' });
  const heardBefore = host.got.length;
  routes = catTap2.routes.length;
  catTap2.stall();
  await cat.locator('#wager-in').fill('300');
  // (Tapped, as on a phone: a mouse press would leave the focus in the box, which then keeps the 300 as an edit not sent.)
  await cat.locator('#wager-send').tap();
  await cat.locator('#wager-state').getByText('Sending…').waitFor();
  setState({ wager: { id: 'c9x', kind: 'final', open: true, seats: [{ id: 'c', max: 1000, amount: 500, fromHost: true }] } });
  await until(() => catTap2.routes.length !== routes, { timeout: 10_000, every: 250 });
  await cat
    .locator('#wager-state')
    .getByText(/^The host has your wager as \D*500/)
    .waitFor();
  await sleep(500);
  assert(
    !host.got.slice(heardBefore).some((m) => m.t === 'wager' && m.id === 'c9x') &&
      !(await cat.locator('#wager-err').innerText()) &&
      (await cat.locator('#wager-in').inputValue()) === '500',
    'a wager lost with the connection while the host put in a newer one: not sent again, and the phone says what the host has',
  );
  setState({ wager: null });
  await big(cat).getByText('Cat').waitFor();
  // An answer that got there, its reply lost with the connection, and the answers locked while the phone reconnects:
  // the phone says it's in, never "Not sent: the answers closed…", and doesn't send it again.
  setState({ clue: { text: 'Q10' }, answers: { id: 'c10', open: true, seats: [{ id: 'c' }] } });
  await cat.locator('#answer-in').waitFor();
  const heardC10 = host.got.length;
  routes = catTap2.routes.length;
  catTap2.deafen();
  await cat.locator('#answer-in').fill('Saturn');
  await cat.locator('#answer-send').click();
  await host.wait((m) => host.got.indexOf(m) >= heardC10 && m.t === 'answer' && m.id === 'c10' && m.text === 'Saturn', 'Cat’s answer, its reply lost');
  setState({ answers: { id: 'c10', open: false, seats: [{ id: 'c', got: 1 }] } });
  await until(() => catTap2.routes.length !== routes, { timeout: 10_000, every: 250 });
  await big(cat).getByText('Answers locked').waitFor();
  await small(cat).getByText('Yours: “Saturn”').waitFor();
  await sleep(500);
  assert(
    (await small(cat).innerText()) === 'Yours: “Saturn”' && host.got.slice(heardC10).filter((m) => m.t === 'answer' && m.id === 'c10').length === 1,
    `an answer that got there, the answers locked while the phone reconnected: “Yours: “Saturn””, not “Not sent…”, and sent once (${await small(cat).innerText()})`,
  );
  setState({ clue: null, answers: null });
  await big(cat).getByText('Cat').waitFor();

  // The Final's wagers: once Ann's is in, her phone says whom the question waits on (names only, never amounts); the
  // last one missing is told everyone's waiting on theirs.
  const finalAsk = (amounts) => ({
    id: 'fw',
    kind: 'final',
    open: true,
    seats: ['a', 'b', 'c'].map((id) => ({ id, max: 1000, ...(amounts[id] !== undefined ? { amount: amounts[id], got: 1 } : {}) })),
  });
  setState({ status: { text: 'Final Jeopardy! · Rivers' }, wager: finalAsk({}) });
  await ann.locator('#wager-in').waitFor();
  assert(
    !(await ann.locator('#wager-state').innerText()).includes('Waiting') && !(await cat.locator('#wager-state').innerText()).includes('waiting'),
    'the Final’s wagers open: nobody is told who it waits on yet',
  );
  await ann.locator('#wager-in').fill('100');
  await ann.locator('#wager-send').click();
  await host.wait((m) => m.t === 'wager' && m.id === 'fw' && m.seatId === 'a', 'Ann’s Final wager');
  setState({ wager: finalAsk({ a: 100 }) });
  await ann.locator('#wager-state', { hasText: 'Waiting on Bob & Cat…' }).waitFor();
  assert(true, 'Ann’s wager in: her phone says “Waiting on Bob & Cat…”');
  setState({ wager: finalAsk({ a: 100, b: 0 }) });
  await cat.locator('#wager-state', { hasText: 'Everyone’s waiting on your wager.' }).waitFor();
  await ann.locator('#wager-state', { hasText: 'Waiting on Cat…' }).waitFor();
  assert(
    !(await ann.locator('#wager-state').innerText()).includes('$'),
    'only Cat’s is missing: her phone says “Everyone’s waiting on your wager.”, Ann’s “Waiting on Cat…” (no amounts)',
  );
  setState({ status: null, wager: null });
  await big(cat).getByText('Cat').waitFor();

  // The answer, once the host shows it on screen: "Answer: …" under the question on every phone, never before.
  setState({ phase: 'closed', clue: { text: 'The longest river in Africa', caption: 'Rivers · $400' } });
  await big(ann).getByText('Get ready…').waitFor();
  assert(await ann.locator('#clue-answer').isHidden(), 'the question up, its answer not on screen: no answer on the phone');
  setState({ done: { by: 'c' }, answerShown: true, shownAnswer: 'What is the Nile?' });
  for (const p of [ann, cat]) await p.locator('#clue-answer', { hasText: 'Answer: What is the Nile?' }).waitFor();
  const [qBox, aBox] = await ann.evaluate(() => ['clue', 'clue-answer'].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()));
  assert(
    aBox.top >= qBox.bottom - 1 && (await big(ann).innerText()) === 'Cat got it',
    `the answer on screen: “Answer: What is the Nile?” under the question on every phone, “Cat got it” still on the button (${qBox.bottom} ≤ ${aBox.top})`,
  );
  setState({ phase: 'lobby', clue: null, done: null, answerShown: undefined, shownAnswer: undefined });
  await ann.locator('#clue-answer').waitFor({ state: 'hidden' });
  assert(true, 'the clue over: the answer goes with it');

  // Soft nudges: a short buzz (and a quiet beep, no flash) as something comes for this seat alone, once each.
  for (const p of [ann, cat])
    await p.evaluate(() => {
      window.nudges = 0;
      navigator.vibrate = (v) => (v === 60 && window.nudges++, true);
    });
  const nudges = (p) => p.evaluate(() => window.nudges);
  const nudged = async (n, what) => {
    await until(async () => (await nudges(ann)) === n, what);
    await sleep(300);
    assert((await nudges(ann)) === n, `${what} (${n} in all)`);
  };
  const pick = { text: 'Ann picks the next clue', seats: ['a'], seatsText: 'Your pick!', seatsSub: 'Tell the host which clue' };
  setState({ status: pick });
  await big(ann).getByText('Your pick!').waitFor();
  await nudged(1, 'Ann’s pick: her phone nudges once');
  setState({ scores: { ...hs.scores, a: 250 } });
  await ann.locator('#me').getByText('250').waitFor();
  // Where she stands, on the line under her name all game (scores are on stream): "Ann · $250 · 1st of 4".
  const standingLine = await ann.locator('#me').innerText();
  assert(
    /^Ann · \$250 · (tied for )?\d+(st|nd|rd|th) of \d+$/.test(standingLine) && / of \d+$/.test(await cat.locator('#me').innerText()),
    `her name line says where she stands (“${standingLine}”), Cat’s hers`,
  );
  await nudged(1, 'and not again as the view changes (a new score)');
  assert((await nudges(cat)) === 0, 'Cat’s phone, not hers to pick, doesn’t nudge');
  setState({ status: null, phase: 'closed', clue: { text: 'Q11', caption: 'Rivers · $200' } });
  await big(ann).getByText('Get ready…').waitFor();
  setState({ phase: 'closed', done: { by: 'a' }, verdicts: { a: { right: true, delta: 200 } } });
  await big(ann).getByText(/Right/).waitFor();
  await nudged(2, 'her verdict comes: a nudge');
  setState({ armId: hs.armId + 1 });
  await nudged(2, 'the same verdict, the buzzers moving on: none again');
  setState({ phase: 'lobby', clue: null, done: null, verdicts: null, status: pick, scores: { ...hs.scores, a: 200 } });
  await big(ann).getByText('Your pick!').waitFor();
  await nudged(3, 'her pick again after the clue: a nudge again');
  // ⬛ Be right back between clues (K10): every phone shows the card's words, paused (nothing waits, so no `held`);
  // taken off, her pick is back with no second nudge.
  setState({ cover: 'Back in 5' });
  await big(ann).getByText('Back in 5').waitFor();
  await big(cat).getByText('Back in 5').waitFor();
  assert((await small(ann).innerText()) === 'The host paused the game: wait a moment', 'the cover between clues: every phone shows the card’s words');
  // (Long words, the host's own: smaller type, inside the round button.)
  setState({ cover: 'We’ll be right back after a short break: grab a snack and stretch your legs' });
  await big(ann)
    .getByText(/grab a snack/)
    .waitFor();
  const inButton = await ann.evaluate(() => {
    const b = /** @type {Element} */ (document.querySelector('#buzz')).getBoundingClientRect();
    const t = /** @type {Element} */ (document.querySelector('#buzz-big')).getBoundingClientRect();
    return t.top >= b.top && t.bottom <= b.bottom && t.left >= b.left && t.right <= b.right;
  });
  assert((await big(ann).getAttribute('class'))?.includes('long') && inButton, 'a long card: smaller words, inside the button');
  setState({ cover: undefined });
  await big(ann).getByText('Your pick!').waitFor();
  await nudged(3, 'her pick back after the cover: no second nudge');
  setState({ status: { text: 'Final Jeopardy! · Rivers' }, wager: finalAsk({}) });
  await ann.locator('#wager-in').waitFor();
  await nudged(4, 'the Final’s wager box opens: a nudge');
  setState({ held: true });
  await big(ann).getByText('Paused').waitFor();
  setState({ held: undefined });
  await ann.locator('#wager-in').waitFor();
  await nudged(4, 'the same box back after ⬛ Cover: none again');
  setState({ wager: finalAsk({ b: 0, c: 0 }) });
  await ann.locator('#wager-state', { hasText: 'Everyone’s waiting on your wager.' }).waitFor();
  await nudged(5, 'everyone’s waiting on her wager: a nudge');
  setState({ status: null, wager: null });
  await big(ann).getByText('Ann').waitFor();
  // 🏅 Rank between clues: where she came, with what changed on her plate in the same step; nothing on Cat's phone.
  setState({ verdicts: { a: { delta: 3, place: 2, extra: ['🎟 +1'] } } });
  await big(ann).getByText(/2nd/).waitFor();
  const placed = (await big(ann).innerText()).replace(/⁠/g, '');
  assert(/^🥈 2nd place · \+\D*3\D* · 🎟 \+1$/.test(placed), `a 🏅 place off a clue: “${placed}” on her phone`);
  await nudged(6, 'her place comes: a nudge');
  assert(!(await big(cat).innerText()).includes('2nd'), 'Cat’s phone says nothing of Ann’s place');
  setState({ verdicts: null });
  await big(ann).getByText('Ann').waitFor();
  // A private card for her: the soft nudge too (a buzz alone came silently on an iPhone), once; none on Cat's phone
  // (which had its own for her Final wager box).
  const catBefore = await nudges(cat);
  setState({ cards: [{ id: 'nudge-card:1', to: [{ seat: 'a' }], open: true, text: 'Psst' }] });
  await ann.locator('.card[data-card="nudge-card:1"]').waitFor();
  await nudged(7, 'a private card comes for her: one nudge');
  assert((await nudges(cat)) === catBefore, 'Cat’s phone, with no card, doesn’t nudge');
  setState({ cards: null });
  await ann.locator('.card[data-card="nudge-card:1"]').waitFor({ state: 'detached' });
  // Her Daily Double judged: her result and her own line come together, one nudge; what changed on her plate a moment
  // later lengthens the line with none.
  const ddWon = { kind: 'dd', key: 'dd-ann', right: true, delta: 1000 };
  setState({ status: { text: 'Ann got the Daily Double', seats: ['a'], seatsText: 'You got it!' }, results: { a: ddWon } });
  await big(ann)
    .getByText(/^✔ Right! \+\u2060?\$1,000$/)
    .waitFor();
  assert(
    (await small(ann).innerText()) === 'Your Daily Double' &&
      (await ann.locator('#buzz.right').count()) === 1 &&
      (await big(cat).innerText()) !== '✔ Right! +$1,000',
    'her Daily Double judged: "✔ Right! +$1,000" in green over "Your Daily Double" (not "You got it!" small under her name)',
  );
  assert(
    await until(async () => (await big(cat).innerText()) === 'Cat' && (await small(cat).innerText()) === 'Ann got the Daily Double'),
    'Cat’s phone has only the public line: “Ann got the Daily Double” under her name',
  );
  await nudged(8, 'her Daily Double’s result: one nudge, not two with her own line');
  setState({ results: { a: { ...ddWon, extra: ['🎟 +1'] } } });
  await big(ann)
    .getByText(/🎟 \+1$/)
    .waitFor();
  await nudged(8, 'what changed on her plate, a moment later: the line longer, no second nudge');
  setState({ status: null, results: undefined });
  await big(ann).getByText('Ann', { exact: true }).waitFor();

  // The browser says the phone went offline (out of Wi-Fi range): "Reconnecting…" covers the buzzer at once, not after
  // half a minute of unanswered pings; online again, it's back in its seat.
  const coveredAtOnce = await ann.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    return !document.getElementById('overlay').hidden;
  });
  assert(coveredAtOnce, 'the browser’s “offline”: the phone’s “Reconnecting…” covers the buzzer at once');
  await ann.evaluate(() => window.dispatchEvent(new Event('online')));
  await ann.locator('#overlay').waitFor({ state: 'hidden' });
  await big(ann).getByText('Ann', { exact: true }).waitFor();
  assert(true, 'and “online” again: it reconnects at once, back in its seat');

  // Ann's phone is off the network for a while (no Wi-Fi, asleep): after a few tries it checks whether the room is
  // still there. It is, so it keeps trying, and she's back on her buzzer once online again (not "The game is over").
  // (Online again the second time it asks, in step with the phone: its next try gets through.)
  let asked = '';
  let asks = 0;
  const checking = (r) => {
    const path = new URL(r.url()).pathname;
    if (!path.startsWith('/api/rooms/')) return;
    asked = path;
    if (++asks > 1) annTap.blocked = false;
  };
  ann.on('request', checking);
  await ann.locator('#leave').focus();
  annTap.blocked = true;
  annTap.drop();
  // While away, the page behind the overlay is inert and the screen reader hears what the overlay says.
  await ann.waitForFunction(
    () =>
      !document.getElementById('overlay').hidden &&
      document.querySelector('main').inert &&
      document.getElementById('live').textContent.startsWith(document.getElementById('overlay-text').textContent),
  );
  assert(true, 'reconnecting: the buzzer behind the overlay is inert and #live starts with the overlay text');
  // Still away after a few tries, with the phone's own network up (the browser says it's online): it's the buzzer
  // server, so the phone says so, and that the host knows, not "check your Wi-Fi".
  const awayLine = () => ann.locator('#overlay-text').innerText();
  await ann.locator('#overlay-text', { hasText: 'Can’t reach the game’s buzzer server right now' }).waitFor({ timeout: 30_000 });
  const serverLine = await awayLine();
  assert(
    serverLine === 'Can’t reach the game’s buzzer server right now: the host has been told. Keep this page open.' &&
      !/Wi-Fi|mobile data|internet/.test(serverLine) &&
      (await ann.locator('#live').innerText()).startsWith(serverLine) &&
      (await ann.getByRole('button', { name: 'Try again now' }).isVisible()),
    `still away, online: the phone says the buzzer server can't be reached and the host has been told, with Try again now (${serverLine})`,
  );
  // The browser says the phone itself is offline: then it's the Wi-Fi to check. Online again: "Reconnecting…" as it
  // tries at once.
  await ann.evaluate(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    window.dispatchEvent(new Event('offline'));
  });
  const offLine = await awayLine();
  assert(
    offLine === 'No internet on this phone: check your Wi-Fi or mobile data. This page reconnects by itself.',
    `and offline, it says to check the Wi-Fi or mobile data, not "Still trying" (it may not have tried yet) (${offLine})`,
  );
  await ann.evaluate(() => {
    delete navigator.onLine;
    window.dispatchEvent(new Event('online'));
  });
  const backLine = await awayLine();
  assert(backLine === 'Reconnecting…', `online again, it says "Reconnecting…" as it tries at once (${backLine})`);
  await until(() => asks >= 2, { timeout: 60_000, every: 250 });
  ann.off('request', checking);
  annTap.blocked = false;
  await ann.locator('#overlay').waitFor({ state: 'hidden' });
  await ann.waitForFunction(() => document.activeElement?.id === 'leave');
  assert(true, 'what had focus before the overlay (Ann\'s "Change player" link) has it again once reconnected');
  assert(
    asked === `/api/rooms/${room.code}` && (await ann.locator('main').getByText('The game is over').count()) === 0 && (await big(ann).innerText()) === 'Ann',
    `a phone offline for a while checks its own room (${asked}), finds it still open, and keeps trying: never "The game is over"`,
  );
  setState({ scores: { ...hs.scores, a: 300 } });
  await ann.locator('#me').getByText('300').waitFor();
  assert(true, 'and back online, Ann is in her seat again');
  setState({ scores: { ...hs.scores, a: 200 } });

  // 24 open pages that do nothing (viewers, extra tabs) don't lock a real player out: the longest idle one makes way.
  await bob.close();
  await eve.close();
  const idle = [];
  for (let i = 0; i < 24; i++) {
    const w = new WebSocket(`ws://127.0.0.1:${port}/ws/${room.code}`);
    const x = { w, msgs: [], closed: new Promise((ok) => w.addEventListener('close', (e) => ok(e.code))) };
    w.addEventListener('message', (e) => x.msgs.push(JSON.parse(e.data)));
    idle.push(x);
    await new Promise((ok) => w.addEventListener('open', ok, { once: true }));
  }
  // (A real wait, not page.clock: it's the local buzzer server's idle time, which a page's fake clock can't reach.)
  await sleep(10_500);
  setState({ seats: [...hs.seats, { id: 'f', name: 'Fay', color: '#aa00aa' }, { id: 'g', name: 'Gus', color: '#00aaaa' }] });
  const fay = await phone('fay');
  await fay.goto(`${base}/${room.code}`);
  await fay.getByRole('button', { name: 'Fay' }).click();
  await big(fay).getByText('Fay').waitFor();
  assert(true, "24 idle open pages don't lock out a real player: Fay gets her seat");
  await until(() => idle[0].w.readyState >= 2, { timeout: 3_000, every: 100 });
  assert(
    idle[0].w.readyState >= 2 && idle[0].msgs.some((m) => m.t === 'denied' && m.reason === 'full'),
    'the longest idle page made way (told "full": it tries again later)',
  );
  await host.wait((m) => m.t === 'full', 'room full');
  assert(true, 'the host is told the room is full');
  for (const x of idle) x.w.close();

  // A phone held sideways: the button fits, the score shows, and words never break in the middle.
  const gus = await phone('gus', 740, 360);
  await gus.goto(`${base}/${room.code}`);
  await gus.getByRole('button', { name: 'Gus' }).click();
  await big(gus).getByText('Gus').waitFor();
  setState({ phase: 'answering', armId: 9, clue: { text: 'A clue long enough to wrap onto a second line on a phone held sideways' }, answering: 'g' });
  await big(gus).getByText("You're answering!").waitFor();
  const fits = await gus.evaluate(() => {
    const inside = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
    };
    // Every word on one line: a word whose text spans two line boxes was broken mid-word.
    const broken = [];
    for (const id of ['buzz-big', 'buzz-small']) {
      const node = document.getElementById(id).firstChild;
      const text = node?.textContent ?? '';
      for (const m of text.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(node, m.index);
        r.setEnd(node, m.index + m[0].length);
        const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top)));
        if (tops.size > 1) broken.push(m[0]);
      }
    }
    return {
      buzz: inside(document.getElementById('buzz')),
      me: inside(document.getElementById('me')),
      broken,
      wide: document.documentElement.scrollWidth > innerWidth,
    };
  });
  await sleep(500); // after the flash
  const png = await gus.screenshot({ path: process.env.SCREENSHOTS ? `${process.env.SCREENSHOTS}/buzzer-landscape.png` : undefined });
  assert(fits.buzz && fits.me && !fits.wide && png.length > 1000, 'held sideways (740×360): the button and the score fit on screen, nothing overflows');
  assert(!fits.broken.length, `held sideways: no word is broken in the middle (${fits.broken.join(', ') || 'none'})`);
  const tablet = async (width, height) => {
    await gus.setViewportSize({ width, height });
    await sleep(300);
    return gus.evaluate(() => {
      const el = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
      const inside = (id) => {
        const b = el(id).getBoundingClientRect();
        return b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5;
      };
      return {
        grid: getComputedStyle(el('s-buzz')).display === 'grid',
        fits: document.documentElement.scrollHeight <= innerHeight && ['buzz', 'me', 'leave'].every(inside),
      };
    });
  };
  const [tab1024, tab1180, tabUp] = [await tablet(1024, 768), await tablet(1180, 820), await tablet(768, 1024)];
  assert(
    tab1024.grid && tab1024.fits && tab1180.grid && tab1180.fits && !tabUp.grid,
    `a tablet on its side: the question beside the button, nothing to scroll; held upright, one above the other (${JSON.stringify([tab1024, tab1180, tabUp])})`,
  );
  await gus.setViewportSize({ width: 740, height: 360 });
  await sleep(300);
  setState({ phase: 'lobby', clue: null, answering: null });

  // 💠 Each phone's own tokens and stats (tokens spec §8): Ann's phone shows only Ann's rows, rebuilt by the room from the
  // words a phone shows (never a host note or a price), and none of Cat's; a seat the game hasn't got shows nothing, and
  // Dee's with no rows looks like any seat's (no line, only Your sheet, "Nothing yet"), so no phone gives away that its
  // seat holds a 🔒 token.
  const annSheet = [
    { kind: 'token', name: 'Tickets', symbol: '🎟', value: '3', qty: 3 },
    { kind: 'token', name: 'Helmet', symbol: '⛑', value: '2', qty: 2, worn: 1, thing: true, hostNotes: 'Zorblax ring', price: 10 },
    { kind: 'token', name: 'Werewolf', symbol: '🐺', value: '', qty: 1, holder: true },
    { kind: 'stat', name: 'Class', value: 'Bard' },
    { kind: 'token', name: 'Pot', symbol: '🏦', value: '500', qty: 500, group: 'game' },
  ];
  setState({ sheets: { a: annSheet, c: [{ kind: 'token', name: 'Zorblax', value: '9', qty: 9 }], zz: [{ kind: 'token', name: 'Ghost', value: '1' }] } });
  await ann.locator('#sheet-line').getByText('🎟 3 · ⛑ Helmet ×2', { exact: true }).waitFor();
  await cat.locator('#sheet-line').getByText('Zorblax 9', { exact: true }).waitFor();
  await dee.getByRole('button', { name: 'Your sheet' }).waitFor();
  assert(
    (await dee.locator('#sheet-line').isHidden()) && (await ann.getByRole('button', { name: 'Your sheet' }).isVisible()),
    'a phone’s own tokens under its name (“🎟 3 · ⛑ Helmet ×2”: a 🔒 one only she sees stays off it, not even counted, as a neighbour can read it), with Your sheet; a seat with none shows Your sheet too, its line hidden',
  );
  await dee.getByRole('button', { name: 'Your sheet' }).click();
  await dee.locator('#sheet-box').waitFor();
  const deeList = await dee.locator('#sheet-list li').allInnerTexts();
  assert(deeList.join('|') === 'Nothing yet', `a seat with no rows: Your sheet says “Nothing yet” (${deeList.join('|')})`);
  await dee.locator('#sheet-box').getByRole('button', { name: 'Close' }).click();
  await dee.locator('#sheet-box').waitFor({ state: 'hidden' });
  await ann.getByRole('button', { name: 'Your sheet' }).click();
  await ann.locator('#sheet-box').waitFor();
  const annList = {
    title: await ann.locator('#sheet-title').innerText(),
    mine: await ann.locator('#sheet-list li').allInnerTexts(),
    game: (await ann.locator('#sheet-game-title').isVisible()) ? await ann.locator('#sheet-game li').allInnerTexts() : [],
  };
  assert(
    JSON.stringify(annList) ===
      JSON.stringify({
        title: 'Your sheet',
        mine: ['🎟 Tickets 3', '⛑ Helmet ×2 (1 worn)', '🐺 Werewolf 🔒 only you', 'Class: Bard'],
        game: ['🏦 Pot 500'],
      }),
    `Your sheet lists her tokens (worn ones said, a 🔒 one marked “only you”), her stats, then The game’s (${JSON.stringify(annList)})`,
  );
  const annSays = await ann.locator('body').innerText();
  assert(!/Zorblax|Ghost/.test(annSays), 'never Cat’s rows, a seat’s the game hasn’t got, or a host note');
  await ann.locator('#sheet-box').getByRole('button', { name: 'Close' }).click();
  await ann.locator('#sheet-box').waitFor({ state: 'hidden' });
  // The leak: say only Cat held a token, and she spends it or her phone drops. The host still gives every seated phone
  // a sheet (an empty one: sheetsFor), and the room passes them on, so nobody's Your sheet vanishes and tells the room
  // who held it. (Before, an all-empty set of sheets was dropped: Your sheet went from every phone.)
  setState({ sheets: { a: [], d: [] } });
  await ann.locator('#sheet-line').getByText('🎟 3 · ⛑ Helmet ×2', { exact: true }).waitFor({ state: 'detached' });
  await sleep(300);
  const keeps = [];
  for (const p of [ann, cat, dee]) keeps.push(await p.getByRole('button', { name: 'Your sheet' }).isVisible());
  assert(
    keeps.every(Boolean),
    `with no seat holding anything (the only holder spent it, or her phone dropped), every phone keeps Your sheet (${keeps.join()})`,
  );
  await cat.getByRole('button', { name: 'Your sheet' }).click();
  await cat.locator('#sheet-box').waitFor();
  const catList = await cat.locator('#sheet-list li').allInnerTexts();
  assert(catList.join('|') === 'Nothing yet', `and hers says “Nothing yet” (${catList.join('|')})`);
  await cat.locator('#sheet-box').getByRole('button', { name: 'Close' }).click();
  await cat.locator('#sheet-box').waitFor({ state: 'hidden' });
  // No token of her own to sum up: the line says what's in Your sheet, from what everyone may see ("Stats · The game’s
  // tokens"). A seat whose only row is a 🔒 one reads as one with none: no line, never an empty one beside the link.
  const pot = annSheet.find((r) => r.name === 'Pot');
  setState({
    sheets: { a: [], c: [{ kind: 'token', name: 'Wolf', value: '', qty: 1, holder: true }], d: [{ kind: 'stat', name: 'Class', value: 'Elf' }, pot] },
  });
  await dee.locator('#sheet-line').getByText('Stats · The game’s tokens', { exact: true }).waitFor();
  await cat.locator('#sheet-line').waitFor({ state: 'hidden' });
  assert(
    (await ann.locator('#sheet-line').isHidden()) && (await cat.getByRole('button', { name: 'Your sheet' }).isVisible()),
    'with no token of her own, Dee’s line says what her sheet holds (“Stats · The game’s tokens”); Cat’s only row is a 🔒 one: no line, as Ann with none',
  );
  setState({ sheets: { a: annSheet, c: [{ kind: 'token', name: 'Zorblax', value: '9', qty: 9 }] } });
  await ann.locator('#sheet-line').getByText('🎟 3 · ⛑ Helmet ×2', { exact: true }).waitFor();

  // A long name with no spaces breaks rather than push the page sideways, on small phones, upright and sideways.
  const longName = 'Bartholomew_Maximilian_Fitzgerald';
  setState({ seats: [...hs.seats, { id: 'h', name: longName, color: '#884400' }] });
  const hal = await phone('hal', 320, 568);
  await hal.goto(`${base}/${room.code}`);
  await hal.getByRole('button', { name: longName }).click();
  await big(hal).getByText(longName).waitFor();
  const sideways = async () =>
    hal.evaluate(
      () => document.documentElement.scrollWidth > innerWidth || document.getElementById('buzz-big').scrollWidth > document.getElementById('buzz').clientWidth,
    );
  const wide = [await sideways()];
  setState({ phase: 'armed', armId: 10, clue: { text: 'Q10' } });
  await big(hal).getByText('BUZZ!').waitFor();
  await big(ann).getByText('BUZZ!').waitFor();
  assert(
    (await ann.locator('#sheet-line').isVisible()) && (await ann.getByRole('button', { name: 'Your sheet' }).isHidden()),
    'while the buzzers are open, only the line of her tokens shows (no Your sheet over BUZZ!)',
  );
  wide.push(await sideways());
  for (const [w, h] of [
    [375, 667],
    [568, 320],
  ]) {
    await hal.setViewportSize({ width: w, height: h });
    wide.push(await sideways());
  }
  assert(!wide.some(Boolean), `a long name with no spaces fits the button and the page (320×568, 375×667, 568×320: ${wide.join()})`);
  const live = await hal.locator('#live').innerText();
  assert(live === `BUZZ! ${longName}.`, `what a screen reader hears reads as sentences ("${live}")`);
  setState({ phase: 'closed', clue: { text: 'Q10' }, armId: 10 });
  await big(hal).getByText('Get ready…').waitFor();
  assert((await hal.locator('#live').innerText()) === "Get ready… Don't buzz yet.", 'no "Get ready…." doubled stop');
  setState({ phase: 'lobby', clue: null, sheets: null });
  await ann.locator('#sheet').waitFor({ state: 'hidden' });
  assert(true, 'no sheets from the host: the line and Your sheet go');

  // Jo plays on a laptop (she joins now: after the flood below, a new phone from this address is turned away).
  setState({ seats: [...hs.seats, { id: 'j', name: 'Jo', color: '#00a2c7' }] });
  const joCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const jo = await joCtx.newPage();
  jo.on('pageerror', (e) => errors.push(`[jo] ${e.message}`));
  pages.push(['jo', jo]);
  await jo.goto(`${base}/${room.code}`);
  await jo.getByRole('button', { name: 'Jo', exact: true }).click();
  await big(jo).getByText('Jo').waitFor();
  assert(await jo.locator('#keys').getByText('Press Space to buzz').isVisible(), 'Jo, on a laptop, sees "Press Space to buzz"');

  // A socket that floods the room is closed (4008), and its address can't come straight back (only a phone taking back
  // a seat it holds may: others on that Wi-Fi).
  const flood = new WebSocket(`ws://127.0.0.1:${port}/ws/${room.code}`);
  const floodClosed = new Promise((ok) => flood.addEventListener('close', (e) => ok(e.code)));
  await new Promise((ok) => flood.addEventListener('open', ok, { once: true }));
  const spam = setInterval(() => {
    for (let i = 0; i < 10 && flood.readyState === 1; i++) flood.send('{"t":"ping","at":1}');
  }, 20);
  const floodCode = await Promise.race([floodClosed, sleep(8000).then(() => 'still open')]);
  clearInterval(spam);
  assert(floodCode === 4008, `a phone socket flooding the room is closed with 4008 (${floodCode})`);
  const again = await new Promise((ok) => {
    const w = new WebSocket(`ws://127.0.0.1:${port}/ws/${room.code}`);
    w.addEventListener('close', (e) => ok(e.code));
    w.addEventListener('open', () => w.send('{"t":"new","name":"Flood","device":"dev-flood"}'), { once: true });
    setTimeout(() => ok('open'), 3000);
  });
  assert(again === 4008, `and from its address, a phone asking to join is turned away for a while (${again})`);
  await small(ann).getByText('Wait for the next clue').waitFor();
  assert(true, 'the room carries on for everyone else');

  // Game over: each phone says where it came, among how many.
  setState({ over: true, currency: '$', scores: { a: 700, b: 400, c: 0, d: 100, j: 50 }, status: { text: 'Game over: thanks for playing!' } });
  const of = hs.seats.length;
  await big(ann).getByText(`You came 1st of ${of}`, { exact: true }).waitFor();
  assert((await small(ann).innerText()) === 'with $700 🎉', `game over: "You came 1st of ${of} / with $700 🎉" (${await small(ann).innerText()})`);
  await big(dee).getByText(`You came 3rd of ${of}`, { exact: true }).waitFor();
  assert(true, `and the others their own place ("You came 3rd of ${of}")`);
  // A tie for first the tiebreaker settled: its winner came 1st, the one it beat 2nd (not "You tied for 1st" on both).
  setState({ scores: { a: 700, b: 400, c: 0, d: 700, j: 50 }, winner: 'd' });
  await big(dee).getByText(`You came 1st of ${of}`, { exact: true }).waitFor();
  await big(ann).getByText(`You came 2nd of ${of}`, { exact: true }).waitFor();
  assert(true, `a tie for first settled by a tiebreaker: "You came 1st of ${of}" for its winner, "You came 2nd of ${of}" for the other`);
  setState({ scores: { a: 700, b: 400, c: 0, d: 100, j: 50 }, winner: undefined });
  await big(ann).getByText('You came 1st').waitFor();
  await big(dee).getByText('You came 3rd').waitFor();
  await big(jo).getByText('You came 4th').waitFor();
  assert(
    (await jo.locator('#keys').isHidden()) &&
      (await jo.locator('#buzz').getAttribute('aria-keyshortcuts')) === null &&
      (await jo.locator('#buzz').getAttribute('aria-describedby')) === null,
    'on a laptop, once the game is over: no "Press Space to buzz" under the place (nor for a screen reader)',
  );

  // The host closes the room.
  host.send({ t: 'close' });
  await ann.locator('main').getByText(`You came 1st of ${of} with $700 🎉`).waitFor();
  await dee.locator('main').getByText(`You came 3rd of ${of} with $100`).waitFor();
  assert(true, `closed at the end, the place stays up ("You came 1st of ${of} with $700 🎉")`);
  // On the laptop, the notice takes the keys: Space (pressed to buzz a moment ago) leaves the place up; Enter takes
  // "Join another game".
  await jo.locator('main').getByText(`You came 4th of ${of} with $50`).waitFor();
  await jo.waitForFunction(() => document.activeElement?.id === 'msg-title');
  await jo.keyboard.press('Space');
  await sleep(300);
  assert(
    (await jo.locator('#msg-title').isVisible()) && new URL(jo.url()).pathname === `/${room.code}`,
    `on a laptop, Space leaves "You came 4th of ${of} with $50" up (not "Join another game")`,
  );
  await jo.keyboard.press('Enter');
  await jo.getByLabel('Room code').waitFor();
  assert(new URL(jo.url()).pathname === '/', 'and Enter takes "Join another game"');
  assert((await fetch(`${base}/api/rooms/${room.code}`)).status === 404, 'closing ends the room for everyone');

  // Private cards and their files (docs/PARTNER-CLUES-SPEC.md §13.5, §19.3): a new room, the host and two phones on
  // plain sockets.
  {
    const made = await (await fetch(`${base}/api/rooms`, { method: 'POST', headers: { 'CF-Connecting-IP': '198.51.100.20' } })).json();
    const h = await connectHost(made.code, made.hostToken);
    const welcome = await h.wait((m) => m.t === 'welcome', 'welcome');
    assert(
      welcome.features.includes('cards') && welcome.features.includes('files') && welcome.features.includes('sheets'),
      `the room takes cards, files and sheets (${welcome.features.join(', ')})`,
    );
    assert(
      welcome.limits?.fileBytes === 16 * 1024 * 1024 && welcome.limits.roomBytes === 64 * 1024 * 1024,
      `and says how big (${JSON.stringify(welcome.limits)})`,
    );
    const pre = await fetch(`${base}/api/rooms/${made.code}/files`, {
      method: 'OPTIONS',
      headers: { Origin: 'null', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
    });
    assert(/authorization/i.test(pre.headers.get('access-control-allow-headers') ?? ''), 'CORS lets the app send its token in a header');
    let cs = {
      title: 'Cards',
      seats: [
        { id: 'a', name: 'Ann', color: '#e5484d' },
        { id: 'b', name: 'Bob', color: '#30a46c' },
      ],
      allowNew: false,
      phase: 'lobby',
      armId: 0,
      clue: null,
      answering: null,
      lockedOut: [],
      earlyLockMs: 0,
      scores: {},
    };
    const hostState = (patch) => h.send({ t: 'state', state: (cs = { ...cs, ...patch }) });
    hostState({});
    /** Waits (up to 3 s) until pred() holds, or fails saying `never: <what>`. */
    const until = untilWith({ timeout: 3_000, every: 20 });
    /** A phone on a plain socket, seated on seatId: its token and everything it heard. */
    const phoneOn = async (seatId) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/${made.code}`);
      const heard = [];
      ws.addEventListener('message', (e) => heard.push(JSON.parse(e.data)));
      await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
      await until(() => heard.some((m) => m.t === 'seats'), 'a phone sees the seats');
      ws.send(JSON.stringify({ t: 'join', seatId }));
      await until(() => heard.some((m) => m.t === 'joined'), `a phone takes seat ${seatId}`);
      const view = () => heard.filter((m) => m.t === 'view').at(-1)?.view;
      return { ws, heard, token: heard.find((m) => m.t === 'joined').token, view };
    };
    const ann = await phoneOn('a');
    const bob = await phoneOn('b');
    await sleep(50);
    // 💠 Sheets on the wire: each phone hears only its own seat's rows, each rebuilt from the words a phone shows.
    hostState({
      sheets: {
        a: [
          { kind: 'token', name: 'Tickets', symbol: '🎟', value: '3', qty: 3, hostNotes: 'Zorblax ring', price: 5, onUse: [{ do: 'note', text: 'x' }] },
          { kind: 'token', name: 'Wolf', value: '', qty: 1, holder: true },
        ],
        b: [{ kind: 'token', name: 'Zorblax', value: '9', qty: 9 }],
        x: [{ kind: 'token', name: 'Ghost', value: '1' }],
      },
    });
    await until(() => ann.view()?.sheet && bob.view()?.sheet, 'both phones get their sheets');
    const annHeard = JSON.stringify(ann.heard);
    assert(
      JSON.stringify(ann.view().sheet) ===
        JSON.stringify([
          { kind: 'token', name: 'Tickets', value: '3', symbol: '🎟', qty: 3 },
          { kind: 'token', name: 'Wolf', value: '', qty: 1, holder: true },
        ]) &&
        JSON.stringify(bob.view().sheet) === JSON.stringify([{ kind: 'token', name: 'Zorblax', value: '9', qty: 9 }]) &&
        !/Zorblax|Ghost|hostNotes|onUse|price/.test(annHeard),
      `phone A hears only seat A's sheet, its row's host note, price and buttons dropped (a 🔒 row's mark kept); never seat B's (${JSON.stringify(ann.view().sheet)})`,
    );
    hostState({ sheets: null });
    await until(() => !ann.view()?.sheet && !bob.view()?.sheet, 'the sheets go');
    // A viewer with the link while every seat is taken (and nobody new can ask): the heading says so (not “Tap your
    // name” over names that can't be tapped), one line under it what to do, each name just “Taken”, not “ask the host
    // to free it” on every one.
    const viewer = await phone('viewer');
    await viewer.goto(`${base}/${made.code}`);
    await viewer.getByRole('heading', { name: 'Every name is taken', exact: true }).waitFor();
    assert(
      (await viewer.locator('#seats-status').innerText()).split('\n')[0] === 'If one is yours on a new phone, ask the host to free it.' &&
        (await viewer.getByRole('button', { name: 'Ann: Taken', exact: true }).count()) === 1,
      `a viewer when every seat is taken: the heading says so, a line of its own under it what to do, and each name is just “Taken” (${await viewer.locator('#seats-status').innerText()})`,
    );
    await viewer.context().close();
    pages.splice(
      pages.findIndex(([, p]) => p === viewer),
      1,
    );
    const filesUrl = (code, id) => `${base}/api/rooms/${code}/files${id ? `/${id}` : ''}`;
    const up = (body, type, token = made.hostToken, code = made.code) =>
      fetch(filesUrl(code), {
        method: 'POST',
        headers: { Origin: 'null', 'Content-Type': type, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body,
      });
    const get = (id, token) => fetch(filesUrl(made.code, id), token ? { headers: { Authorization: `Bearer ${token}` } } : {});
    const bytes = randomBytes(2.5 * 1024 * 1024);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const refusals = [
      (await up(bytes, 'image/png', '')).status,
      (await up(bytes, 'image/png', 'wrong')).status,
      (await up(bytes, 'image/png', made.hostToken, 'ZZZZ')).status,
      (await up(bytes, 'text/html')).status,
      (await up(bytes, 'image/svg+xml')).status,
      (await up(randomBytes(16 * 1024 * 1024 + 1), 'video/mp4')).status,
    ];
    assert(
      refusals.join() === '401,401,401,415,415,413',
      `uploads need the host token, a picture, video or sound type, and 16 MB at most (${refusals.join()})`,
    );
    // (The token is checked before the body is read: a wrong one over 16 MB is turned away for its token.)
    assert((await up(randomBytes(16 * 1024 * 1024 + 1), 'video/mp4', 'wrong')).status === 401, 'a wrong token is turned away before its body is read');
    // A file that doesn't say how big it is streams on to the room, which stops reading it past 16 MB; nothing at all is
    // refused there too.
    const unsized = (bytes) => {
      let sent = 0;
      const body = new ReadableStream({
        pull(c) {
          if (sent >= bytes.length) return c.close();
          c.enqueue(bytes.subarray(sent, (sent += 256 * 1024)));
        },
      });
      return fetch(filesUrl(made.code), {
        method: 'POST',
        duplex: 'half',
        headers: { 'Content-Type': 'video/mp4', Authorization: `Bearer ${made.hostToken}` },
        body,
      });
    };
    const streamed = await unsized(randomBytes(16 * 1024 * 1024 + 1));
    const nothing = await up(new Uint8Array(0), 'video/mp4');
    assert(
      streamed.status === 413 && (await streamed.json()).error === 'Too big for the buzzer server (16 MB at most)' && nothing.status === 400,
      `a file over 16 MB that doesn't give its size is refused as too big (${streamed.status}), and an empty one (${nothing.status})`,
    );
    const whole = randomBytes(1536 * 1024);
    const wholeAnswer = await unsized(whole);
    assert(
      wholeAnswer.status === 200 && (await wholeAnswer.json()).id === createHash('sha256').update(whole).digest('hex'),
      'one under 16 MB that doesn’t give its size is taken, its id its SHA-256',
    );
    const first = await up(bytes, 'image/png');
    const firstId = first.status === 200 ? (await first.json()).id : `HTTP ${first.status}: ${await first.text()}`;
    assert(firstId === hash, 'the host uploads a 2.5 MB picture: its id is its SHA-256');
    const again = await up(bytes, 'image/png');
    assert(again.status === 200 && (await again.json()).id === hash, 'the same file again is already there');
    await h.wait((m) => m.t === 'files' && m.ids.includes(hash), 'the files list');
    assert(true, 'the host hears which files the room holds');
    // The same new file twice at once (a second host window): stored once, both told its id.
    const twin = randomBytes(300 * 1024);
    const twinHash = createHash('sha256').update(twin).digest('hex');
    const both = await Promise.all([up(twin, 'image/png'), up(twin, 'image/png')]);
    const bothIds = await Promise.all(both.map(async (r) => (r.status === 200 ? (await r.json()).id : r.status)));
    assert(
      bothIds.every((x) => x === twinHash),
      `the same file uploaded twice at once: both get its id (${bothIds.join(', ')})`,
    );
    const listed = await h.wait((m) => m.t === 'files' && m.ids.includes(twinHash), 'the files list with the twin');
    assert(listed.ids.filter((x) => x === twinHash).length === 1, 'and the room holds it once');
    // Got ready, not sent: nobody gets it.
    assert((await get(hash, bob.token)).status === 404, 'a file got ready but not sent is served to nobody');
    hostState({
      cards: [
        { id: 'pc:c1:1:1', to: [{ seat: 'b' }], open: true, role: 'Describer', text: 'SHREK', media: [{ kind: 'image', file: hash, mime: 'image/png' }] },
      ],
    });
    await until(() => bob.view()?.cards, 'Bob gets his card');
    assert(bob.view().cards.list[0].text === 'SHREK' && bob.view().cards.list[0].media[0].file === hash, "Bob's phone gets his card, its picture as a file");
    const got = await get(hash, bob.token);
    const body = Buffer.from(await got.arrayBuffer());
    assert(got.status === 200 && body.equals(bytes), 'and fetches the file with its own token, all 2.5 MB of it back as it was (3 pieces)');
    assert(
      got.headers.get('content-type') === 'image/png' &&
        got.headers.get('content-length') === String(bytes.length) &&
        got.headers.get('cache-control') === 'no-store, no-transform' &&
        got.headers.get('x-content-type-options') === 'nosniff',
      `served with its type, its Content-Length (${got.headers.get('content-length')}), no-store, no-transform and nosniff`,
    );
    const others = [
      (await get(hash, ann.token)).status,
      (await get(hash)).status,
      (await get(hash, made.hostToken)).status,
      (await fetch(`${filesUrl(made.code, hash)}?token=${bob.token}`)).status,
    ];
    assert(others.join() === '404,404,404,404', `Ann's phone, no token, the host's token and a token in the address get 404 (${others.join()})`);
    assert(!JSON.stringify(ann.heard).includes('SHREK'), "Ann's phone never hears Bob's card");
    // A phone that takes Bob's seat after the card went out is late: no card, no file.
    h.send({ t: 'kick', seatId: 'b', block: false });
    await sleep(100);
    const late = await phoneOn('b');
    await until(() => late.view()?.cards, 'the late phone hears it missed one');
    assert(
      late.view().cards.late === 1 && !late.view().cards.list.length && !JSON.stringify(late.heard).includes('SHREK'),
      'a phone seated after the card went out only hears it missed one',
    );
    assert((await get(hash, late.token)).status === 404, 'and cannot fetch its file');
    // The tile closes: the card goes, and nobody gets the file.
    hostState({ cards: null });
    await until(() => !late.view()?.cards, 'the card goes');
    assert((await get(hash, bob.token)).status === 404 && (await get(hash, late.token)).status === 404, 'once the card is gone, nobody gets the file');
    for (const p of [ann, bob, late]) p.ws.close();
    h.send({ t: 'close' });
  }

  // New rooms are limited: 6 a minute from one address (here a made-up one: wrangler dev takes CF-Connecting-IP as
  // sent; Cloudflare sets it itself), so the 7th quick one is turned away. Not right before a new minute starts.
  const s = new Date().getSeconds();
  if (s > 45) await sleep((61 - s) * 1000);
  const statuses = [];
  let refused;
  for (let i = 0; i < 7; i++) {
    const r = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { Origin: 'null', 'CF-Connecting-IP': '203.0.113.7' } });
    statuses.push(r.status);
    if (r.status === 429) refused = { body: await r.json(), cors: r.headers.get('access-control-allow-origin') };
  }
  assert(statuses.join() === '200,200,200,200,200,200,429', `the 7th new room in a minute from one address is refused (${statuses.join()})`);
  assert(
    refused.body.error === 'Too many new rooms — wait a minute' && refused.cors === '*',
    'with a 429 the app can read: "Too many new rooms — wait a minute"',
  );
  // IPv6 counts by the first 56 bits: a new address in the same /56 for every room is still one address.
  const v6 = [];
  for (let i = 0; i < 7; i++)
    v6.push((await fetch(`${base}/api/rooms`, { method: 'POST', headers: { Origin: 'null', 'CF-Connecting-IP': `2001:db8:1:2a0${i}::${i + 1}` } })).status);
  assert(v6.join() === '200,200,200,200,200,200,429', `so are 7 from addresses in one IPv6 /56 (${v6.join()})`);
  assert((await fetch(`${base}/api/rooms`, { method: 'POST' })).status === 200, 'another address can still make one');
  // Looking codes up is limited too (60 a minute), so a script can't try them all to find live rooms.
  const s2 = new Date().getSeconds();
  if (s2 > 50) await sleep((61 - s2) * 1000);
  const looks = [];
  for (let i = 0; i < 61; i++) looks.push((await fetch(`${base}/api/rooms/BCDF`, { headers: { 'CF-Connecting-IP': '203.0.113.9' } })).status);
  assert(looks.slice(0, 60).every((s) => s !== 429) && looks[60] === 429, `the 61st room lookup in a minute from one address is refused (${looks.at(-1)})`);

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Buzzer room E2E passed.');
} catch (e) {
  await failureShots('buzzer', pages);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser?.close();
  buzzer.stop();
}
