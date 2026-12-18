// The phone's private cards, end to end (docs/PARTNER-CLUES-SPEC.md §8.2, §12.3, §13.5, §14.6, §16): the buzzer room
// (buzzer/) under `wrangler dev` (local), a fake host on a plain WebSocket, and phones in Chromium on the real phone
// page. Every phone's button greys while nobody buzzes; a card sent to one phone takes its button's place behind
// "Tap to see", with its words, a picture fetched from the room with the phone's own token in a header (shown from a
// blob: address), a picture from a link, a video file playing muted and inline, a YouTube player framed only when
// tapped (no-cookie, sandboxed, with the referrer YouTube needs), "Picture coming…" filling in (tried again when its
// download breaks off), and plain lines for what won't come. The room hears it was seen. Hide covers it again; the card going takes it all down. Also: the content
// policy, a phone seated too late, the guesser's box, a GIF held still for reduced motion, and on a computer a Space
// press that began before a card came doesn't open it. An open card sent again (a new id) stays open as it was (its
// player still framed, even as it moves to the top; a picture that didn't load tried again), and its lines change in
// place; a card that comes while the buzzers are open goes under BUZZ! (on a touch screen straight under it; Tab going
// in the order they're drawn), and one left open closes as the next clue starts; a tap landing just as a cover comes
// doesn't open it; opened at the end of a page that scrolls, its words stay in sight; on its side, the cards keep room
// for Tap to see under a long clue with BUZZ! where it was, the guesser's box stays below the header and in place, an
// open card scrolls in its own place beside it, and a late phone's note keeps no room; in a laptop's taller window a
// box beside a card stays put as it opens. A question of three lines over choices shows whole on a small phone. A card in
// the buzzer's place has what's locked in over it (said too), and the keys go into a box from a covered card or the
// wager box; an edit not sent yet says so in amber; the end says where you came as one sentence. Needs `npm ci` in
// buzzer/.
import { failureShots, png, assert, sleep, launchChromium, startBuzzer, untilWith, resultsPath } from './helpers.mjs';

// (Its own limits, so the sizes below hold whatever wrangler.jsonc says.)
const buzzer = await startBuzzer('buzzer-cards-', { vars: { FILE_MB: 16, ROOM_FILES_MB: 64 } });
const { base, port } = buzzer;

/** The fake host: a WebSocket, everything it received, and a way to wait for a message. */
async function connectHost(code, token) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/${code}?host=${encodeURIComponent(token)}`);
  const got = [];
  ws.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
  await new Promise((ok, fail) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', () => fail(new Error('host socket failed')), { once: true });
  });
  return { got, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
}

/** Waits (up to 8 s) until pred() holds, or fails saying `never: <what>`. */
const until = untilWith({ timeout: 8_000 });

// A 1×1 GIF.
const GIF = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
const PLAYER = '<!doctype html><title>player</title><p>a player</p>';

let browser;
const errors = [];
const pages = [];
// (Not full page: in Chromium that drops a phone's touch emulation, and the page turns into a laptop's.)
const shot = (p, name) => p.screenshot({ path: resultsPath(`phonecards-${name}.png`), animations: 'disabled' });
try {
  const room = await (await fetch(`${base}/api/rooms`, { method: 'POST', headers: { 'CF-Connecting-IP': '198.51.100.40' } })).json();
  const h = await connectHost(room.code, room.hostToken);
  await until(() => h.got.some((m) => m.t === 'welcome'), 'the welcome');
  const seats = [
    { id: 'a', name: 'Ann', color: '#e5484d' },
    { id: 'b', name: 'Bob', color: '#30a46c' },
    { id: 'c', name: 'Cat', color: '#3d68ea' },
  ];
  let hs = {
    title: 'Cards',
    seats,
    allowNew: false,
    phase: 'lobby',
    armId: 0,
    clue: null,
    answering: null,
    lockedOut: [],
    earlyLockMs: 0,
    scores: { a: 200, b: 100 },
  };
  const hostState = (patch) => h.send({ t: 'state', state: (hs = { ...hs, ...patch }) });
  hostState({});
  const upload = async (body, type) => {
    const r = await fetch(`${base}/api/rooms/${room.code}/files`, {
      method: 'POST',
      headers: { 'Content-Type': type, Authorization: `Bearer ${room.hostToken}` },
      body,
    });
    if (r.status !== 200) throw new Error(`upload: HTTP ${r.status} ${await r.text()}`);
    return (await r.json()).id;
  };

  browser = await launchChromium({ args: ['--autoplay-policy=user-gesture-required'] });
  /** A phone (or, `desk`, a laptop with a mouse) on seat `name`, with the media sites the cards use answered locally. */
  const phone = async (label, name, opts = {}) => {
    const ctx = await browser.newContext(
      opts.desk
        ? { viewport: { width: 1280, height: 800 }, reducedMotion: opts.reducedMotion }
        : { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: opts.reducedMotion },
    );
    await ctx.route('https://img.test/**', (r) => r.fulfill({ body: png(240, 180, 40, 160, 90), contentType: 'image/png' }));
    await ctx.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: PLAYER, contentType: 'text/html' }));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`[${label}] ${e.message}`));
    pages.push([label, p]);
    /** Every card file the page asked for: its address and whether its token went in a header. */
    p.fileGets = [];
    p.on('request', (r) => /\/files\//.test(new URL(r.url()).pathname) && p.fileGets.push({ url: r.url(), auth: r.headers().authorization ?? '' }));
    await p.goto(`${base}/${room.code}`);
    await p.getByRole('button', { name, exact: true }).click();
    await p.locator('#me').getByText(name).waitFor();
    return p;
  };
  const ann = await phone('ann', 'Ann', { reducedMotion: 'reduce' });
  const bob = await phone('bob', 'Bob');
  const cat = await phone('cat', 'Cat', { desk: true });
  const big = (p) => p.locator('#buzz-big');
  const small = (p) => p.locator('#buzz-small');

  // ---------- Nobody buzzes: every button greyed, with who plays which part ----------
  const parts = {
    text: '🤝 Bob describes → Ann guesses',
    off: true,
    sub: 'Nobody buzzes on this one',
    seats: ['a'],
    seatsText: '🎯 You’re guessing!',
    seatsSub: 'Bob is describing: say it out loud',
  };
  hostState({ status: parts });
  await big(bob).getByText(parts.text).waitFor();
  assert(
    (await small(bob).innerText()) === parts.sub && (await bob.locator('#buzz').getAttribute('class')) === 'off',
    'a greyed button: who plays which part as its big line, what’s going on under it',
  );
  assert(
    (await bob.locator('#buzz').getAttribute('aria-disabled')) === 'true' && (await bob.locator('#buzz').getAttribute('aria-label')).startsWith(parts.text),
    'disabled to a screen reader too, its big line read as its name',
  );
  assert(
    (await big(ann).innerText()) === '🎯 You’re guessing!' && (await small(ann).innerText()) === parts.sub.replace(parts.sub, parts.seatsSub),
    'the guesser’s phone says what’s theirs',
  );
  assert(!(await cat.locator('#keys').isVisible()), 'a laptop doesn’t offer Space to buzz while nobody buzzes');
  const sent = h.got.length;
  // (Disabled to a screen reader, so Playwright won't tap it unless made to.)
  await bob.locator('#buzz').tap({ force: true });
  await sleep(300);
  assert(!h.got.slice(sent).some((m) => m.t === 'buzz' || m.t === 'buzzed'), 'a tap on it does nothing');
  await shot(bob, 'greyed');

  // ---------- A card for Bob ----------
  const pic = await upload(png(30, 160, 90, 320, 200), 'image/png');
  const clip = Buffer.from(
    await bob.evaluate(async () => {
      // A second of WebM from a canvas: a real video file the phone can play.
      const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
      const g = c.getContext('2d');
      const rec = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' });
      const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      const done = new Promise((ok) => (rec.onstop = ok));
      rec.start();
      for (let i = 0; i < 15; i++) {
        g.fillStyle = `hsl(${i * 24} 70% 50%)`;
        g.fillRect(0, 0, 160, 90);
        await new Promise((r) => setTimeout(r, 66));
      }
      rec.stop();
      await done;
      return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
    }),
  );
  const vid = await upload(clip, 'video/webm');
  const card = {
    id: 'pc:c1:1:1',
    to: [{ seat: 'b' }],
    open: true,
    role: 'Describer',
    hint: 'Describe it to Ann: don’t say what’s on it!',
    title: 'SHREK',
    text: 'Green ogre-zz, lives in a swamp',
    media: [
      { kind: 'image', file: pic, mime: 'image/png', name: 'The ogre' },
      { kind: 'image', url: 'https://img.test/donkey.png' },
      { kind: 'video', file: vid, mime: 'video/webm' },
      { kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ?t=5' },
      { kind: 'image', pending: true },
      { kind: 'audio', missing: true },
    ],
  };
  // (The picture's first download breaks off halfway, half the bytes its Content-Length says: the phone tries it again.)
  let picGets = 0;
  let picAgain = false;
  const cutOnce = async (r) => {
    const res = await r.fetch();
    if (picGets++) {
      await r.fulfill({ response: res });
      picAgain = true;
      return;
    }
    const body = await res.body();
    const headers = { ...res.headers(), 'content-length': String(body.length) };
    delete headers['content-encoding'];
    await r.fulfill({ status: 200, headers, body: body.subarray(0, body.length >> 1) });
  };
  await bob.route(`**/api/rooms/*/files/${pic}`, cutOnce);
  hostState({ cards: [card] });
  const bobCard = bob.locator('.card');
  await bobCard.waitFor();
  assert(
    (await bob.locator('#buzz').isHidden()) && (await bob.locator('#card-status-big').innerText()) === parts.text,
    'the card takes the button’s place, the status line over it',
  );
  const lines = await bobCard.innerText();
  assert(
    lines.includes('Only you can see this'.toUpperCase()) &&
      lines.includes('You’re the Describer') &&
      lines.includes('Describe it to Ann') &&
      !lines.includes('ogre-zz') &&
      !lines.includes('SHREK'),
    'its part and hint show; its words wait behind the cover',
  );
  const cover = bob.getByRole('button', { name: 'Tap to see' });
  assert(await cover.evaluate((el) => el === document.activeElement), 'the keys (and a screen reader) go to Tap to see as it comes');
  assert(
    (await bob.locator('#news').innerText()) === 'A card only you can see' && !(await bob.locator('#live').innerText()).includes('card'),
    'its arrival is said once: “A card only you can see”',
  );
  assert(!h.got.some((m) => m.t === 'cardSeen'), 'the room isn’t told it was seen before the tap');
  for (const [p, who] of [
    [ann, 'Ann'],
    [cat, 'Cat'],
  ])
    assert(!(await p.locator('.card').count()) && !(await p.locator('body').innerText()).includes('ogre-zz'), `${who}’s phone gets nothing of it`);
  await until(() => bob.fileGets.length >= 2, 'the files are fetched');
  const token = await bob.evaluate((code) => JSON.parse(localStorage.getItem(`brainrot-buzzer:${code}`)).token, room.code);
  assert(
    bob.fileGets.every((g) => g.auth === `Bearer ${token}` && !g.url.includes(token)) &&
      bob.fileGets.some((g) => g.url.endsWith(pic)) &&
      bob.fileGets.some((g) => g.url.endsWith(vid)),
    'its files are fetched with the phone’s own token in a header, never in the address',
  );
  await shot(bob, 'covered');
  // (Tried again before the card opens, so the video plays as long as ever before the checks below.)
  await until(() => picAgain, 'the picture fetched again');

  await cover.tap();
  await bob.getByText('Green ogre-zz, lives in a swamp').waitFor();
  assert(
    (await bob.locator('.card-title').innerText()) === 'SHREK' && (await bob.locator('.card-title').getAttribute('class')).includes('huge'),
    'Tap to see: its title, huge, and its words',
  );
  assert(await bob.locator('.card-title').evaluate((el) => el === document.activeElement), 'the keys go to its words as it opens');
  await until(() => h.got.some((m) => m.t === 'cardSeen' && m.id === card.id && m.seatId === 'b'), 'cardSeen');
  assert(true, 'the room tells the host Bob saw it');
  const own = bob.getByRole('img', { name: 'The ogre' });
  await until(() => own.evaluate((img) => img.complete && img.naturalWidth === 320), 'the picture file shows');
  assert((await own.getAttribute('src')).startsWith('blob:'), 'the picture file shows from a blob: address, named for a screen reader');
  assert(picGets === 2, `its first download broke off halfway: the phone tried again, and it came whole (${picGets} downloads)`);
  await bob.unroute(`**/api/rooms/*/files/${pic}`, cutOnce);
  const linked = bob.locator('img[src="https://img.test/donkey.png"]');
  await until(() => linked.evaluate((img) => img.complete && img.naturalWidth > 0), 'the linked picture shows');
  assert(
    (await linked.getAttribute('referrerpolicy')) === 'no-referrer' && (await linked.getAttribute('alt')) === 'Picture',
    'a picture from a link loads from there, with no referrer',
  );
  const video = bob.locator('.card video');
  await until(() => video.evaluate((v) => !v.paused && v.currentTime > 0), 'the video plays');
  assert(
    await video.evaluate((v) => v.muted && v.playsInline && v.controls && v.src.startsWith('blob:')),
    'the video file plays muted and inline, with controls (from a blob: address)',
  );
  await bob.getByRole('button', { name: '🔊 Tap for sound' }).tap();
  assert(await video.evaluate((v) => !v.muted), '🔊 Tap for sound turns its sound on');
  assert(!(await bob.locator('.card iframe').count()), 'the YouTube player isn’t framed until it’s tapped');
  await bob.getByRole('button', { name: /YouTube video/ }).tap();
  const frame = bob.locator('.card iframe');
  await frame.waitFor();
  const fa = await frame.evaluate((f) => ({
    src: f.src,
    sandbox: f.getAttribute('sandbox'),
    ref: f.getAttribute('referrerpolicy'),
    allow: f.getAttribute('allow'),
    title: f.title,
  }));
  assert(
    fa.src === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0&autoplay=1&start=5' &&
      fa.sandbox === 'allow-scripts allow-same-origin allow-presentation' &&
      fa.ref === 'strict-origin-when-cross-origin' &&
      fa.allow.includes('autoplay') &&
      fa.allow.includes('fullscreen') &&
      fa.title === 'YouTube video',
    `tapped: YouTube’s no-cookie player from the link’s time, sandboxed, with the referrer YouTube needs${fa.ref ? '' : JSON.stringify(fa)}`,
  );
  await until(
    async () => (await bob.frames()).some((f) => f.url().startsWith('https://www.youtube-nocookie.com/') && f.url() !== 'about:blank'),
    'the player loads',
  );
  assert(
    (await bobCard.innerText()).includes('🖼️ Picture coming…') && (await bobCard.innerText()).includes('🔊 The host will show you this sound'),
    'a file on its way says “🖼️ Picture coming…”; one that won’t come, “the host will show you”',
  );
  await shot(bob, 'open');

  // The file on its way arrives: it fills in (said, as the card is open).
  const later = await upload(png(200, 60, 160, 200, 120), 'image/png');
  hostState({ cards: [{ ...card, media: card.media.map((m) => ('pending' in m ? { kind: 'image', file: later, mime: 'image/png' } : m)) }] });
  await until(
    () =>
      bob
        .locator('.card img[src^="blob:"]')
        .count()
        .then((n) => n === 2),
    'the second file fills in',
  );
  assert(
    !(await bobCard.innerText()).includes('Picture coming…') && (await bob.locator('#news').innerText()) === 'Your picture is here',
    'the picture on its way fills in, and that’s said',
  );
  assert((await frame.count()) === 1 && (await video.evaluate((v) => !v.paused)), 'the rest of the card isn’t drawn again (the player and the video carry on)');

  // CSP: a frame from anywhere else is refused.
  const refused = await bob.evaluate(() =>
    new Promise((ok) => {
      document.addEventListener('securitypolicyviolation', (e) => ok(e.violatedDirective), { once: true });
      const f = document.createElement('iframe');
      f.src = 'https://example.com/';
      document.body.append(f);
      setTimeout(() => ok('none'), 3000);
    }).then((d) => {
      document.querySelector('body > iframe')?.remove();
      return d;
    }),
  );
  assert(refused === 'frame-src', 'the page’s content policy refuses a frame from another site');

  // Hide: covered again, the player taken down.
  await bob.getByRole('button', { name: '🙈 Hide' }).tap();
  const hid = [await cover.isVisible(), !(await bob.getByText('Green ogre-zz').isVisible()), !(await frame.count()), await video.evaluate((v) => v.paused)];
  assert(hid.every(Boolean), `🙈 Hide covers it again, stops the video and takes the player down${hid.every(Boolean) ? '' : ` (${hid})`}`);
  assert(h.got.filter((m) => m.t === 'cardSeen').length === 1, 'seen is told once');

  // ---------- Revealed: the card stays, marked ----------
  hostState({ cards: [{ ...card, open: false }], status: { text: '🤝 Bob described → Ann guessed', off: true } });
  await bob.locator('.card-shown').getByText('The answer’s on screen').waitFor();
  assert(
    (await bob.locator('#card-status-big').innerText()) === '🤝 Bob described → Ann guessed',
    'the answer up: the card stays, marked “The answer’s on screen”',
  );

  // ---------- The card goes ----------
  // (Covered: hidden, so read straight from the page.)
  const blob = await bob.locator('img[alt="The ogre"]').getAttribute('src');
  hostState({ cards: null, status: parts });
  await bobCard.waitFor({ state: 'detached' });
  assert(await bob.locator('#buzz').isVisible(), 'the card goes, and the greyed button is back');
  assert(
    await bob.evaluate(
      (u) =>
        fetch(u).then(
          () => false,
          () => true,
        ),
      blob,
    ),
    'its blob: addresses are let go',
  );

  // ---------- The guesser: a hint card over her box, a GIF held still (she asked for less motion) ----------
  const gif = await upload(GIF, 'image/gif');
  const hint = {
    id: 'pc:c1:2:2',
    to: [{ seat: 'a' }],
    open: true,
    role: 'Guesser',
    text: 'A hint',
    media: [{ kind: 'image', file: gif, mime: 'image/gif', name: 'Dance' }],
  };
  hostState({
    cards: [hint],
    answers: { id: 'c1', open: true, seats: [{ id: 'a' }] },
    clue: { text: 'Describe this movie' },
    status: { ...parts, seatsSub: 'Bob is describing: type your guess' },
  });
  await ann.getByLabel(/Your answer/).waitFor();
  await ann.locator('.card').waitFor();
  assert(
    (await ann.locator('#answer-head').innerText()) === '🎯 You’re guessing!' &&
      (await ann.locator('#answer-sub').innerText()) === 'Bob is describing: type your guess',
    'the guesser’s box says what’s theirs over it',
  );
  const order = await ann.evaluate(
    () => document.getElementById('cards').compareDocumentPosition(document.getElementById('answer-form')) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  assert(
    !!order && (await ann.getByLabel(/Your answer/).evaluate((el) => el === document.activeElement || document.activeElement === document.body)),
    'a card sits above the box, and doesn’t take its keys',
  );
  await ann.getByRole('button', { name: 'Tap to see' }).tap();
  await ann.locator('.card canvas[role="img"][aria-label="Dance"]').waitFor();
  assert(
    (await ann.locator('.card img').isHidden()) && (await ann.getByRole('button', { name: '▶ Play Dance' }).isVisible()),
    'with reduced motion, a GIF shows still with ▶ Play',
  );
  await ann.getByRole('button', { name: '▶ Play Dance' }).tap();
  assert(await ann.locator('.card img').isVisible(), '▶ Play shows it moving');
  await shot(ann, 'guesser');

  // ---------- A laptop: a Space press that began before a card came doesn't open it ----------
  await cat.locator('body').click({ position: { x: 5, y: 300 } });
  await cat.keyboard.down(' ');
  hostState({ cards: [hint, { id: 'pc:c1:3:3', to: [{ seat: 'c' }], open: true, role: 'Describer', text: 'Laptop-qq words' }], answers: null, clue: null });
  await cat.locator('.card').waitFor();
  const click = cat.getByRole('button', { name: 'Click to see' });
  await sleep(300);
  await until(() => click.evaluate((el) => el === document.activeElement), 'the keys go to Click to see');
  await cat.keyboard.up(' ');
  await sleep(200);
  assert(!(await cat.getByText('Laptop-qq words').isVisible()), 'on a laptop, Space held down as a card came doesn’t open it');
  await cat.keyboard.press(' ');
  await cat.getByText('Laptop-qq words').waitFor();
  assert(true, 'a Space press on Click to see does');
  assert(
    (await cat.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) && (await cat.locator('#cards').boundingBox()).x > 500,
    'side by side on a laptop: the card on the right, nothing wider than the window',
  );
  await cat.setViewportSize({ width: 1920, height: 1080 });
  await sleep(300);
  assert(
    await cat.evaluate(() => {
      const r = (id) => /** @type {HTMLElement} */ (document.getElementById(id)).getBoundingClientRect();
      return r('cards').left >= r('clue').right && document.documentElement.scrollWidth <= innerWidth;
    }),
    'a big window (1920×1080): the card still right of the question, nothing wider than the window',
  );
  await cat.setViewportSize({ width: 1280, height: 800 });
  await sleep(300);
  await shot(cat, 'laptop');
  await bob.setViewportSize({ width: 760, height: 390 });
  hostState({ cards: [{ ...card, id: 'pc:c1:1:4' }] });
  await bob.locator('.card').waitFor();
  assert(await bob.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a phone on its side: nothing wider than the screen');
  await shot(bob, 'landscape');
  await bob.setViewportSize({ width: 390, height: 760 });

  // ---------- ↻ Send again (the same card, a new id), and who else can see it changing: an open card stays as it is ----------
  await bob.getByRole('button', { name: 'Tap to see' }).tap();
  await until(() => h.got.some((m) => m.t === 'cardSeen' && m.id === 'pc:c1:1:4'), 'cardSeen for the card');
  // (Its YouTube player framed, its video's sound on.)
  await bob.getByRole('button', { name: /YouTube video/ }).tap();
  await bob.locator('.card iframe').waitFor();
  await bob.getByRole('button', { name: '🔊 Tap for sound' }).tap();
  const [player, clip2] = [await bob.locator('.card iframe').elementHandle(), await bob.locator('.card video').elementHandle()];
  await bob.evaluate(() => {
    window.buzzes = [];
    navigator.vibrate = (p) => (window.buzzes.push(p), true);
  });
  hostState({ cards: [{ ...card, id: 'pc:c1:1:5' }] });
  await until(() => h.got.some((m) => m.t === 'cardSeen' && m.id === 'pc:c1:1:5'), 'cardSeen for the card sent again');
  assert(
    (await bob.getByText('Green ogre-zz, lives in a swamp').isVisible()) &&
      !(await bob.getByRole('button', { name: 'Tap to see' }).isVisible()) &&
      !(await bob.evaluate(() => window.buzzes.length)),
    '↻ Send again: a phone that had the card open keeps it open, doesn’t buzz again, and the room hears it was seen',
  );
  assert(
    (await player.evaluate((f) => f.isConnected)) && (await clip2.evaluate((v) => v.isConnected && !v.muted && !!v.src)),
    'as it was: its YouTube player still framed, its video still there with its sound on',
  );
  hostState({ cards: [{ ...card, id: 'pc:c1:1:5', shared: true, hint: 'Describe it to Ann and Cat: don’t say what’s on it!' }] });
  await until(
    () =>
      bob
        .locator('.card-head')
        .textContent()
        .then((t) => t.includes('and the others the host chose')),
    'the card says others can see it',
  );
  assert(
    (await player.evaluate((f) => f.isConnected)) &&
      (await bob.locator('.card-hint').textContent()) === 'Describe it to Ann and Cat: don’t say what’s on it!' &&
      (await bob.getByText('Green ogre-zz').isVisible()),
    'who else can see it, or its hint, changing: those lines change in place (an open player carries on)',
  );
  // 🙈 Hide, under its new id: it stays covered as it's drawn again.
  await bob.getByRole('button', { name: '🙈 Hide' }).tap();
  hostState({ cards: [{ ...card, id: 'pc:c1:1:5', shared: true }] });
  await until(
    () =>
      bob
        .locator('.card-hint')
        .textContent()
        .then((t) => t === card.hint),
    'its hint back',
  );
  assert(
    (await bob.getByRole('button', { name: 'Tap to see' }).isVisible()) && !(await bob.getByText('Green ogre-zz').isVisible()),
    'hidden after it came again, it stays covered as the page is drawn again',
  );
  // ↻ Send again for an open card whose picture didn't load (the room refused it): the picture is tried again, and the
  // card (made the newest, so it moves to the top) keeps its framed player and the keys.
  const shy = await upload(png(90, 30, 200, 240, 160), 'image/png');
  const refuse = (r) => r.fulfill({ status: 403, body: '' });
  await bob.route(`**/api/rooms/*/files/${shy}`, refuse);
  const shared = { ...card, id: 'pc:c1:1:5', shared: true };
  const retry = {
    id: 'pc:c4:1:1',
    to: [{ seat: 'b' }],
    open: true,
    title: 'Retry-qz',
    media: [
      { kind: 'image', file: shy, mime: 'image/png', name: 'Shy' },
      { kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' },
    ],
  };
  const other = { id: 'pc:c4:2:1', to: [{ seat: 'b' }], open: true, title: 'Other-qz' };
  hostState({ cards: [shared, retry, other] });
  const retried = bob.locator(`.card[data-card="${retry.id}"]`);
  await retried.getByText('🖼️ This picture didn’t load. Ask the host to show you.').waitFor({ state: 'attached' });
  await retried.getByRole('button', { name: 'Tap to see' }).tap();
  await retried.getByText('Retry-qz').waitFor();
  let ytLoads = 0;
  bob.on('request', (r) => r.url().startsWith('https://www.youtube-nocookie.com/embed/') && ytLoads++);
  await retried.getByRole('button', { name: /YouTube video/ }).tap();
  await until(() => ytLoads === 1 && bob.frames().some((f) => f.url().startsWith('https://www.youtube-nocookie.com/')), 'its player loads');
  const framed = await retried.locator('iframe').elementHandle();
  const keysIn = (id) => bob.evaluate((id) => !!document.activeElement?.closest(`.card[data-card="${id}"]`), id);
  const keysBefore = await keysIn(retry.id);
  await bob.unroute(`**/api/rooms/*/files/${shy}`, refuse);
  await bob.evaluate(() => {
    window.buzzes = [];
    window.said = [];
    const n = document.getElementById('news');
    new MutationObserver(() => n.textContent && window.said.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true });
  });
  hostState({ cards: [shared, other, { ...retry, id: 'pc:c4:1:2' }] });
  const again = bob.locator('.card[data-card="pc:c4:1:2"]');
  await until(
    () => bob.evaluate(() => [...document.querySelectorAll('.card[data-card="pc:c4:1:2"] img[alt="Shy"]')].some((i) => i.complete && i.naturalWidth === 240)),
    'the picture tried again',
  );
  await until(() => bob.evaluate(() => window.said.includes('Your picture is here')), 'its arrival said');
  const kept = {
    top: await bob.evaluate(() => document.querySelector('#card-list > .card')?.dataset.card),
    open: (await again.getByText('Retry-qz').isVisible()) && !(await again.getByRole('button', { name: 'Tap to see' }).isVisible()),
    player: await framed.evaluate((f) => f.isConnected && !!f.closest('.card[data-card="pc:c4:1:2"]')),
    loads: ytLoads,
    keys: keysBefore && (await keysIn('pc:c4:1:2')),
    buzzes: await bob.evaluate(() => window.buzzes.length),
    said: await bob.evaluate(() => window.said.filter((s) => s === 'Your picture is here').length),
  };
  assert(
    kept.top === 'pc:c4:1:2' && kept.open && kept.player && kept.loads === 1 && kept.keys && !kept.buzzes && kept.said === 1,
    `↻ Send again: a picture that didn’t load is tried again in the open card (and said once as it comes), which moves to the top keeping its player (not loaded again) and the keys (${JSON.stringify(kept)})`,
  );
  // An open card of words only, made the newest by ↻ Send again: it moves to the top with its words in sight.
  const plain = bob.locator(`.card[data-card="${other.id}"]`);
  await plain.getByRole('button', { name: 'Tap to see' }).tap();
  await plain.getByText('Other-qz').waitFor();
  hostState({ cards: [shared, { ...retry, id: 'pc:c4:1:2' }, { ...other, id: 'pc:c4:2:2' }] });
  await until(() => bob.evaluate(() => document.querySelector('#card-list > .card')?.dataset.card === 'pc:c4:2:2'), 'the card of words at the top');
  const moved = bob.locator('.card[data-card="pc:c4:2:2"]');
  const wordsH = await moved.locator('.card-title').evaluate((e) => Math.round(e.getBoundingClientRect().height));
  assert(
    wordsH > 20 && (await moved.getByText('Other-qz').isVisible()),
    `↻ Send again: an open card of words only moves to the top, its words in sight (${wordsH}px high)`,
  );
  hostState({ cards: [shared] });
  await again.waitFor({ state: 'detached' });

  // ---------- A card that comes while the buzzers are open goes under BUZZ!, not over it ----------
  hostState({ phase: 'armed', armId: 1, clue: { text: 'This planet is known as the Red Planet' }, status: undefined });
  await ann.locator('#buzz.armed').waitFor();
  const was = await ann.locator('#buzz').boundingBox();
  const spy = {
    id: 'pc:x:1:1',
    to: [{ seat: 'a' }],
    open: true,
    title: 'Spy-qz',
    text: 'Blend in',
    media: [{ kind: 'image', url: 'https://img.test/spy.png' }],
  };
  // (And one for the laptop, in a window too narrow for side by side.)
  await cat.setViewportSize({ width: 700, height: 1000 });
  await cat.locator('#buzz.armed').waitFor();
  const catCard = { id: 'pc:x:2:1', to: [{ seat: 'c' }], open: true, title: 'Laptop-spy-qz', text: 'Blend in' };
  hostState({ cards: [...hs.cards, spy, catCard] });
  await ann.locator('.card').waitFor();
  const [now, under] = [await ann.locator('#buzz').boundingBox(), await ann.locator('.card').boundingBox()];
  const before = h.got.length;
  // (Where the finger was going as the card came.)
  await ann.touchscreen.tap(was.x + was.width / 2, was.y + 40);
  await until(() => h.got.slice(before).some((m) => m.t === 'buzz' && m.seatId === 'a'), 'Ann’s buzz');
  assert(
    under.y >= now.y + now.height &&
      now.y <= was.y + 40 &&
      !(await ann.getByText('Spy-qz').isVisible()) &&
      !h.got.some((m) => m.t === 'cardSeen' && m.id === spy.id),
    'a card that comes with the buzzers open goes under BUZZ!: a tap where it was still buzzes, and the card stays covered',
  );
  assert(
    await ann.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#buzz'), [was.x + was.width / 2, was.y + was.height / 2]),
    'and where the middle of the button was is still BUZZ!',
  );
  // (Its lower edge: the card, whose cover ignores a tap just as it comes, not Not you? or the name under BUZZ!.)
  const low = await ann.evaluate(
    ([x, y]) =>
      [12, 30, 50].map((dy) => {
        const e = document.elementFromPoint(x, y - dy);
        return e?.closest('#buzz') ? 'BUZZ!' : e?.closest('.card') ? 'card' : (e?.id ?? '');
      }),
    [was.x + was.width / 2, was.y + was.height],
  );
  assert(
    low.every((e) => e === 'BUZZ!' || e === 'card'),
    `on a touch screen the card goes straight under BUZZ!, the name under it: where its lower edge was is BUZZ! or the card (${low})`,
  );
  // On a laptop: the key hint stays under the button, the card under that, and Tab goes in that order.
  await cat.locator('.card').waitFor();
  const [catKeys, catCards] = [await cat.locator('#keys').boundingBox(), await cat.locator('#cards').boundingBox()];
  await cat.locator('#buzz').focus();
  const tabs = [];
  for (let i = 0; i < 2; i++) {
    await cat.keyboard.press('Tab');
    tabs.push(await cat.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
  }
  assert(
    !!catKeys && catKeys.y + catKeys.height <= catCards.y && tabs[0] === 'Not you? Change player' && tabs[1] === 'Click to see',
    `a narrow laptop window: the key hint stays under BUZZ!, the card below the name, and Tab goes BUZZ! → Not you? → the card (${tabs.join(' → ')})`,
  );
  // A tall window, the card under the question and BUZZ! held in the screen's middle: the key hint under it there too.
  await cat.setViewportSize({ width: 1920, height: 1080 });
  await sleep(300);
  const tallHint = await cat.evaluate(() => {
    const el = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
    const [b, k] = [el('buzz').getBoundingClientRect(), el('keys').getBoundingClientRect()];
    const [bx, by, half] = [b.left + b.width / 2, b.top + b.height / 2, el('buzz').offsetWidth / 2];
    return {
      aside: el('s-buzz').classList.contains('cards-aside'),
      mid: Math.round(Math.abs(k.left + k.width / 2 - bx)),
      below: Math.round(k.top - (by + half)),
      cards: el('cards').getBoundingClientRect().right <= bx - half,
      scroll: document.documentElement.scrollHeight - innerHeight,
    };
  });
  assert(
    tallHint.aside && tallHint.mid <= 1 && tallHint.below >= 14 && tallHint.below <= 22 && tallHint.cards && tallHint.scroll <= 0,
    `a tall window with the card under the question: the key hint under BUZZ!, the card beside it (${JSON.stringify(tallHint)})`,
  );
  await cat.setViewportSize({ width: 1280, height: 800 });
  // On its side with a long clue: the clue scrolls in less room, and the card under it keeps room for its Tap to see.
  await ann.setViewportSize({ width: 740, height: 340 });
  hostState({ clue: { text: 'This planet, fourth from the Sun, is known as the Red Planet for the rusty dust on its face. '.repeat(6) + 'Name it.' } });
  await until(
    () =>
      ann
        .locator('#clue')
        .textContent()
        .then((t) => t.endsWith('Name it.')),
    'the long clue',
  );
  await until(() => ann.evaluate(() => getComputedStyle(document.getElementById('s-buzz')).display === 'grid'), 'side by side');
  const tall = await ann.evaluate(() => {
    const [cards, cover] = [document.getElementById('cards'), document.querySelector('.card-cover')];
    const [r, c] = [cards.getBoundingClientRect(), cover.getBoundingClientRect()];
    return { h: cards.clientHeight, label: (c.top + c.bottom) / 2 < r.bottom - 10 };
  });
  assert(tall.h >= 132 && tall.label, `on its side under a long clue, the card keeps room for its Tap to see (${JSON.stringify(tall)})`);
  // And all of it: the covered card is whole in its box, dashed edge and all (no inner scroll that cuts it mid-cover),
  // its cover as big as fits, its Tap to see in it (full size from 480px tall).
  const coversWhole = async () => {
    const covers = [];
    for (const height of [340, 360, 400, 440, 480, 540]) {
      await ann.setViewportSize({ width: 740, height });
      await until(() => ann.evaluate(() => getComputedStyle(document.getElementById('s-buzz')).display === 'grid'), 'side by side');
      const m = await ann.evaluate(() => {
        const [cards, cover] = [document.getElementById('cards'), document.querySelector('.card-cover')];
        const [r, c, k] = [cards.getBoundingClientRect(), cover.getBoundingClientRect(), cover.closest('.card').getBoundingClientRect()];
        return {
          cover: Math.round(c.height),
          cut: Math.round(Math.max(c.bottom, k.bottom) - r.bottom),
          scrolls: cards.scrollHeight > cards.clientHeight + 1,
          label: cover.scrollHeight <= cover.clientHeight + 1,
        };
      });
      covers.push({ height, ...m });
    }
    return covers;
  };
  const coverWhole = (covers) => covers.every((m) => m.cut <= 1 && !m.scrolls && m.label && m.cover >= 70 && (m.height < 480 || m.cover >= 132));
  const besideBuzz = await coversWhole();
  assert(coverWhole(besideBuzz), `on its side beside BUZZ!, a covered card shows whole, cover and all, at 340 to 540px tall (${JSON.stringify(besideBuzz)})`);
  // Beside a box (an answer asked for): the same, not the small cover of one above a box on a phone held upright.
  hostState({ answers: { id: 'c-side', open: true, seats: [{ id: 'a' }] } });
  await ann.getByLabel(/Your answer/).waitFor();
  const besideBox = await coversWhole();
  assert(coverWhole(besideBox), `on its side beside a box, a covered card shows whole, cover and all, at 340 to 540px tall (${JSON.stringify(besideBox)})`);
  hostState({ answers: null });
  await ann.locator('#buzz').waitFor();
  await ann.setViewportSize({ width: 740, height: 340 });
  // (BUZZ! where it is with no card: the middle of the screen under the header, not of the rows beside it, which run on.)
  await ann.evaluate(() => scrollTo(0, 0));
  const off = await ann.evaluate(() => {
    const [b, h] = [document.getElementById('buzz').getBoundingClientRect(), document.querySelector('header').getBoundingClientRect()];
    return Math.round((b.top + b.bottom) / 2 - (h.bottom + innerHeight) / 2);
  });
  assert(Math.abs(off) <= 2, `and BUZZ! stays where it was, in the middle of the screen under the header (${off}px off)`);
  await ann.setViewportSize({ width: 390, height: 760 });
  // Opened in the buzzer's place, it closes again as the next clue's buzzers open (the clue in sight, the keys on BUZZ!).
  hostState({ phase: 'lobby', clue: null });
  await ann.locator('#s-buzz.cards-up').waitFor();
  await ann.getByRole('button', { name: 'Tap to see' }).tap();
  await ann.getByText('Spy-qz').waitFor();
  hostState({ phase: 'armed', armId: 2, clue: { text: 'This planet is the largest in the solar system' } });
  await ann.locator('#buzz.armed').waitFor();
  await until(() => ann.evaluate(() => document.activeElement?.id === 'buzz'), 'the keys go to BUZZ!');
  assert(
    !(await ann.getByText('Spy-qz').isVisible()) &&
      (await ann.getByRole('button', { name: 'Tap to see' }).isVisible()) &&
      (await ann.locator('#clue').boundingBox()).y >= 0,
    'a card left open closes as the buzzers open for the next clue, the clue still on screen',
  );

  // ---------- The guesser typing in her box as a card comes over it: her tap doesn't open it ----------
  const guessParts = {
    phase: 'lobby',
    clue: { text: 'Describe this movie' },
    answers: { id: 'c2', open: true, seats: [{ id: 'a' }] },
    status: { ...parts, seatsSub: 'Bob is describing: type your guess' },
  };
  hostState({ ...guessParts, cards: [{ ...card, id: 'pc:c1:1:5' }] });
  await ann.getByLabel(/Your answer/).waitFor();
  await ann.locator('.card').waitFor({ state: 'detached' });
  // (Where her box was, before the card pushes it down.)
  const box = await ann.locator('#answer-form').boundingBox();
  const guess = {
    to: [{ seat: 'a' }],
    open: true,
    role: 'Guesser',
    hint: 'Bob describes it: type your guess',
    title: 'Hint-qz',
    text: 'It’s a cartoon from 2001',
    media: [{ kind: 'image', url: 'https://img.test/hint.png' }],
  };
  // The cover ignores taps for a moment as it comes. The page notes whether it still had when the tap landed: on a very
  // slow machine it may not, and the tap opens the card; then another card comes and the tap is tried again.
  let [fresh, tap] = [false, null];
  for (let i = 1; i <= 3 && !fresh; i++) {
    guess.id = `pc:c2:1:${i}`;
    if (i > 1) {
      hostState({ cards: [{ ...card, id: 'pc:c1:1:5' }] });
      await ann.locator('.card').waitFor({ state: 'detached' });
    }
    hostState({ cards: [{ ...card, id: 'pc:c1:1:5' }, guess] });
    await ann.waitForFunction(() => !!document.querySelector('.card-cover.just-in'), null, { polling: 'raf' });
    // (A finger going to the box lands on the cover now there.)
    tap = await ann.evaluate(() => {
      addEventListener('touchstart', () => (window.tapFresh = !!document.querySelector('.card-cover.just-in')), { capture: true, once: true });
      const r = document.querySelector('.card-cover').getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    await ann.touchscreen.tap(...tap);
    fresh = await ann.evaluate(() => window.tapFresh);
  }
  await ann.locator('.card-cover:not(.just-in)').waitFor({ state: 'attached' });
  const wasBox = tap[1] >= box.y && tap[1] <= box.y + box.height;
  assert(
    fresh &&
      wasBox &&
      (await ann.getByRole('button', { name: 'Tap to see' }).isVisible()) &&
      !(await ann.getByText('Hint-qz').isVisible()) &&
      !h.got.some((m) => m.t === 'cardSeen' && m.id === guess.id),
    `a card coming over the guesser’s box as she taps it: the tap lands on its cover just come, and doesn’t open it${fresh && wasBox ? '' : ` (${fresh}, ${tap}, ${JSON.stringify(box)})`}`,
  );

  // ---------- On its side: the box below the header and in place, the card's Tap to see in sight, and open, it scrolls there ----------
  await ann.setViewportSize({ width: 740, height: 340 });
  await until(() => ann.evaluate(() => getComputedStyle(document.getElementById('s-buzz')).display === 'grid'), 'side by side');
  await ann.evaluate(() => scrollTo(0, 0));
  const lay = () =>
    ann.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const c = document.querySelector('.card-cover')?.getBoundingClientRect();
      const cards = document.getElementById('cards');
      return {
        header: r('header').bottom,
        head: r('#answer-head').top,
        send: r('#answer-send').bottom,
        label: !!c && c.height > 0 && (c.top + c.bottom) / 2 < Math.min(r('#cards').bottom, innerHeight) - 10,
        inside: cards.scrollHeight > cards.clientHeight,
      };
    });
  const shut = await lay();
  assert(
    shut.head >= shut.header && shut.send <= 340 && shut.label,
    `a phone on its side: the guesser’s box below the header with Send answer on screen, and her card’s Tap to see in sight (${JSON.stringify(shut)})`,
  );
  await ann.getByRole('button', { name: 'Tap to see' }).tap();
  await ann.getByText('Hint-qz').waitFor();
  await until(() => ann.locator('.card img').evaluate((i) => i.complete && i.naturalWidth > 0), 'her card’s picture');
  await ann.evaluate(() => scrollTo(0, 0));
  const open = await lay();
  assert(
    open.inside && open.head === shut.head && open.send <= 340,
    `open, her card scrolls in its own place beside the box, which stays put with Send answer on screen (${JSON.stringify(open)})`,
  );
  // Send answer with nothing typed: the red line comes right under the box (no room is kept for it here), and both it and
  // Send answer are in sight.
  await ann.locator('#answer-send').click();
  await ann.locator('#answer-err').getByText('Type an answer first.').waitFor();
  const told = await ann.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    return { header: document.querySelector('header').getBoundingClientRect().bottom, err: r('answer-err').top, send: r('answer-send').bottom };
  });
  assert(told.err >= told.header && told.send <= 340, `on its side, “Type an answer first.” and Send answer both in sight (${JSON.stringify(told)})`);
  await ann.locator('#answer-in').fill('x');
  await ann.locator('#answer-in').fill('');
  await ann.setViewportSize({ width: 390, height: 760 });
  hostState({ clue: null, answers: null, status: parts, cards: [{ ...card, id: 'pc:c1:1:5' }] });
  await ann.locator('.card').waitFor({ state: 'detached' });

  // ---------- A laptop's taller window: a box barely moves as a card comes beside it, and stays put as it opens ----------
  hostState({ clue: { text: 'Describe this movie' }, answers: { id: 'c3', open: true, seats: [{ id: 'c' }] } });
  await cat.getByLabel(/Your answer/).waitFor();
  const boxTop = () =>
    cat
      .locator('#answer-form')
      .boundingBox()
      .then((r) => Math.round(r.y));
  const tops = [await boxTop()];
  hostState({ cards: [...hs.cards, { ...guess, id: 'pc:c3:1:1', to: [{ seat: 'c' }], title: 'Laptop-hint-qz' }] });
  await cat.locator('.card').waitFor();
  tops.push(await boxTop());
  await cat.getByRole('button', { name: 'Click to see' }).click();
  await cat.getByText('Laptop-hint-qz').waitFor();
  await until(() => cat.locator('.card img').evaluate((i) => i.complete && i.naturalWidth > 0), 'her card’s picture');
  tops.push(await boxTop());
  assert(
    Math.abs(tops[0] - tops[1]) < 60 && tops[1] === tops[2],
    `a laptop’s taller window: the box beside a card barely moves as it comes, and stays put as it opens (${tops.join(' → ')})`,
  );
  hostState({ clue: null, answers: null, cards: [{ ...card, id: 'pc:c1:1:5' }] });
  await cat.locator('.card').waitFor({ state: 'detached' });

  // ---------- Opened at the end of a page that scrolls, a card's words stay in sight ----------
  // A small phone, a long hint pushing Tap to see down, the page scrolled to its end: as the card opens, the browser
  // holds what's under it still (scroll anchoring), which would throw its words off the top of the screen.
  await bob.setViewportSize({ width: 360, height: 640 });
  const long = {
    id: 'pc:c3:1:1',
    to: [{ seat: 'b' }],
    open: true,
    role: 'Describer (no talking)',
    hint: 'Describe it to Annabelle-Josephine-Maximiliana: don’t say what’s on it! '.repeat(3).slice(0, 200),
    title: 'A long secret phrase for the describer',
    text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(10),
    media: [{ kind: 'image', url: 'https://img.test/long.png' }],
  };
  hostState({ cards: [long] });
  await bob.locator(`.card[data-card="${long.id}"] .card-cover:not(.just-in)`).waitFor();
  await bob.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  assert(
    await bob.evaluate(() => scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1),
    '(the page scrolls, and it’s at its end)',
  );
  const at = await bob.locator('.card-cover').boundingBox();
  await bob.touchscreen.tap(at.x + at.width / 2, Math.max(at.y, 0) + 20);
  await bob.getByText('A long secret phrase for the describer').waitFor();
  // (Its top edge at the screen's: a fraction of a pixel either way.)
  const words = () => bob.locator('.card-title').boundingBox();
  await until(() => words().then((r) => !!r && r.y > -1 && r.y < 640), 'the card’s words in sight').catch(async (e) => {
    throw new Error(`${e.message}: ${JSON.stringify(await words())}, scrolled ${await bob.evaluate(() => scrollY)}`);
  });
  assert(true, 'opened at the end of a page that scrolls, the card’s words stay in sight');
  await bob.setViewportSize({ width: 390, height: 760 });

  // ---------- Three files on one card: two come at once, the third in its turn ----------
  const three = [];
  for (let i = 1; i <= 3; i++) three.push(await upload(png(60 * i, 90, 200 - 50 * i, 120 + i, 80), 'image/png'));
  let fetching = 0;
  let most = 0;
  const slowly = async (r) => {
    fetching++;
    most = Math.max(most, fetching);
    const res = await r.fetch();
    await sleep(500);
    // (Counted done before the phone has it: it starts the next one only then.)
    fetching--;
    await r.fulfill({ response: res });
  };
  await bob.route('**/api/rooms/*/files/*', slowly);
  const pics = {
    id: 'pc:c6:1:1',
    to: [{ seat: 'b' }],
    open: true,
    title: 'Three-qz',
    media: three.map((file, i) => ({ kind: 'image', file, mime: 'image/png', name: `Pic ${i + 1}` })),
  };
  hostState({ cards: [pics] });
  await bob.locator(`.card[data-card="${pics.id}"]`).getByRole('button', { name: 'Tap to see' }).tap();
  await until(
    () =>
      bob.evaluate(
        () =>
          [...document.querySelectorAll('.card img[alt^="Pic "]')].filter((i) => i.src.startsWith('blob:') && i.complete && i.naturalWidth > 0).length === 3,
      ),
    'the three pictures',
  );
  assert(most === 2, `a card’s three files: all three come, two downloading at once (${most} at most)`);
  await bob.unroute('**/api/rooms/*/files/*', slowly);

  // ---------- A phone seated after the card went out ----------
  h.send({ t: 'kick', seatId: 'b', block: false });
  await bob.getByRole('heading', { name: 'The host freed your name' }).waitFor();
  assert(!(await bob.locator('.card').count()), 'a phone that loses its seat drops its cards');
  const dee = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }).then((c) => c.newPage());
  dee.on('pageerror', (e) => errors.push(`[dee] ${e.message}`));
  await dee.goto(`${base}/${room.code}`);
  await dee.getByRole('button', { name: 'Bob', exact: true }).click();
  await dee.locator('#cards-late').getByText('A card went to you before this phone joined. Ask the host to send it again.').waitFor();
  assert(
    !(await dee.locator('.card').count()) && (await dee.locator('#buzz').isVisible()),
    'a phone that took the seat after the card went out is told it missed one, and gets nothing of it',
  );
  // On its side: the note takes only its own room (none kept for a card), and BUZZ! stays in the middle.
  await dee.setViewportSize({ width: 740, height: 340 });
  await until(() => dee.evaluate(() => getComputedStyle(document.getElementById('s-buzz')).display === 'grid'), 'side by side');
  const note = await dee.evaluate(() => {
    const [b, h] = [document.getElementById('buzz').getBoundingClientRect(), document.querySelector('header').getBoundingClientRect()];
    return {
      h: Math.round(document.getElementById('cards').getBoundingClientRect().height),
      off: Math.round((b.top + b.bottom) / 2 - (h.bottom + innerHeight) / 2),
    };
  });
  assert(
    note.h < 100 && Math.abs(note.off) <= 2,
    `on its side, the note beside BUZZ! keeps no room for a card, and BUZZ! stays in the middle (${JSON.stringify(note)})`,
  );

  // ---------- A long question fits the phone: smaller words, then ▼ More; the place kept as BUZZ! lights ----------
  const story =
    'Here is the whole story, so listen to the end. In 1928 a Scottish scientist came back to his untidy London laboratory after a summer holiday with his family. Before leaving, he had stacked a pile of glass dishes growing bacteria on a bench in the corner, instead of cleaning them. Looking through them, he noticed something odd: one dish had been spoiled by a blue-green mould, and all around the mould the bacteria had been killed, leaving a clear ring. He grew the mould on purpose, found that it could kill many kinds of harmful bacteria, and named the substance it made after the mould itself. He wrote it up the next year, but he could not make enough of it to treat anyone, and for over a decade few people paid it much attention. Only during the Second World War did a team at Oxford work out how to make it in large amounts, saving the lives of countless soldiers. In 1945 the three men shared a Nobel Prize. Name the scientist who first noticed the mould, and the drug it gave the world.';
  await ann.setViewportSize({ width: 360, height: 640 });
  hostState({ phase: 'closed', armId: 30, clue: { text: story, caption: 'Science · $800' }, status: undefined, cards: null, answers: null });
  const more = ann.locator('#clue-more');
  await more.waitFor();
  await ann.evaluate(() => scrollTo(0, 0));
  const fit = await ann.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    const inside = (b) => b.top >= 0 && b.bottom <= innerHeight;
    return {
      buzz: inside(r('buzz')),
      me: inside(r('me')),
      wide: document.documentElement.scrollWidth > innerWidth,
      cap: r('clue-cap').bottom <= r('clue').top,
      font: getComputedStyle(document.getElementById('clue')).fontSize,
    };
  });
  assert(
    fit.buzz && fit.me && !fit.wide && fit.cap && (await more.textContent()) === '▼ More' && fit.font === '15px',
    `a 1,000-character question on a small phone (360×640): at 15px it takes the room down to BUZZ!, what’s on above it, BUZZ! and the score in sight, and ▼ More (${JSON.stringify(fit)})`,
  );
  // ▼ More goes down the question (said with "▲ Top" once at its end), each tap once its words say where it is.
  const clueAt = (p) => p.evaluate(() => document.getElementById('clue').scrollTop);
  const settled = (p) =>
    until(
      () =>
        p.evaluate(() => {
          const c = document.getElementById('clue');
          return document.getElementById('clue-more').textContent === (c.scrollTop + c.clientHeight >= c.scrollHeight - 2 ? '▲ Top' : '▼ More');
        }),
      '▼ More / ▲ Top saying where the question is',
    );
  const toEnd = async (p, press) => {
    for (let i = 0; i < 10 && (await p.locator('#clue-more').textContent()) !== '▲ Top'; i++) {
      const was = await clueAt(p);
      await press();
      await until(() => clueAt(p).then((t) => t !== was), 'the question scrolls');
      await settled(p);
    }
  };
  await toEnd(ann, () => more.tap());
  const end = await ann.evaluate(() => {
    const c = document.getElementById('clue');
    const words = document.createRange();
    words.setStart(c.firstChild, c.firstChild.length - 'the world.'.length);
    words.setEnd(c.firstChild, c.firstChild.length);
    const [w, b, p] = [words.getBoundingClientRect(), c.getBoundingClientRect(), document.getElementById('clue-more').getBoundingClientRect()];
    return {
      inside: w.top >= b.top && w.bottom <= b.bottom,
      clear: w.bottom <= p.top,
      faded: c.classList.contains('more'),
      name: document.getElementById('clue-more').getAttribute('aria-label'),
    };
  });
  assert(
    (await more.textContent()) === '▲ Top' && end.inside && end.clear && !end.faded && end.name === 'Back to the top of the question',
    `▼ More scrolls to its end: the last words in sight, clear of ▲ Top, no fade (${JSON.stringify(end)})`,
  );
  await more.tap();
  await until(() => clueAt(ann).then((t) => t === 0), 'back to the top');
  await settled(ann);
  assert((await more.textContent()) === '▼ More', '▲ Top goes back to its start');
  // Part way down: BUZZ! lighting, then a new score, don't fit it again (it stays where the player was, BUZZ! too).
  const place = () =>
    ann.evaluate(() => [document.getElementById('clue').scrollTop, Object.values(document.getElementById('buzz').getBoundingClientRect().toJSON()).join()]);
  const partWay = await ann.evaluate(() => {
    const c = document.getElementById('clue');
    c.scrollTop = Math.round(c.scrollHeight / 3);
    return c.scrollTop;
  });
  const there = await place();
  hostState({ phase: 'armed', armId: 31 });
  await ann.locator('#buzz.armed').waitFor();
  const lit = await place();
  hostState({ scores: { ...hs.scores, a: 1234 } });
  await ann.locator('#me').getByText('1,234').waitFor();
  const scored = await place();
  assert(
    partWay > 0 && [lit, scored].every((x) => x[0] === there[0] && x[1] === there[1]),
    `part way down the question, BUZZ! lighting and a new score leave the place and BUZZ! where they were (${[there, lit, scored].map((x) => x[0]).join(' → ')}${there[1] === lit[1] && there[1] === scored[1] ? '' : `; BUZZ! ${there[1]} → ${lit[1]} → ${scored[1]}`})`,
  );
  // Nor does a card coming under BUZZ! (on a touch screen it takes the name's place under it): the question keeps its size.
  const fitNow = () =>
    ann.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const c = document.getElementById('clue');
              ok([c.style.getPropertyValue('--clue-room'), c.style.fontSize, c.scrollTop].join(' / '));
            }),
          ),
        ),
    );
  const unfit = await fitNow();
  hostState({ cards: [{ id: 'pc:fit:1', to: [{ seat: 'a' }], open: true, title: 'K', text: 'x' }] });
  await ann.locator('.card').waitFor();
  const carded = await fitNow();
  assert(carded === unfit, `a card coming under BUZZ! mid-clue leaves the question as it was (${unfit} → ${carded})`);
  hostState({ cards: null });
  // An answer box under it: Send in sight, and sending keeps the place too.
  hostState({ phase: 'lobby', answers: { id: 'long1', open: true, seats: [{ id: 'a' }] } });
  await ann.locator('#answer-form').waitFor();
  await ann.evaluate(() => scrollTo(0, 0));
  const send = await ann.locator('#answer-send').boundingBox();
  const spot = await ann.evaluate(() => {
    const c = document.getElementById('clue');
    c.scrollTop = Math.round(c.scrollHeight / 3);
    return c.scrollTop;
  });
  // Three lines (a phone's Enter starts one; Send answer sends): the box grows to show them, Send stays in sight.
  const ansBox = ann.locator('#answer-in');
  await ansBox.fill('Alexander Fleming');
  for (const line of ['found it in 1928', '(penicillin)']) {
    await ansBox.press('Enter');
    await ann.keyboard.insertText(line);
  }
  const grown = await ann.evaluate(() => {
    const b = document.getElementById('answer-in');
    const s = document.getElementById('answer-send').getBoundingClientRect();
    return {
      lines: b.value.split('\n').length,
      whole: b.scrollHeight <= b.clientHeight + 1,
      h: Math.round(b.getBoundingClientRect().height),
      send: s.bottom <= innerHeight && s.top >= 0,
    };
  });
  await ann.locator('#answer-send').tap();
  await ann.locator('#answer-state').getByText('📨 Sent').waitFor();
  assert(
    grown.lines === 3 && grown.whole && grown.send,
    `three lines typed (Enter on a phone starts a line): the box shows them all and Send answer stays in sight (${JSON.stringify(grown)})`,
  );
  assert(
    send.y >= 0 && send.y + send.height <= 640 && spot > 0 && (await clueAt(ann)) === spot && !(await more.isHidden()),
    `with the answer box: Send answer in sight, and “📨 Sent” leaves the place in the question (${spot} → ${await clueAt(ann)})`,
  );
  if (process.env.SCREENSHOTS) {
    await ann.setViewportSize({ width: 390, height: 844 });
    await ann.locator('#answer-in').fill('Alexander Fleming\nfound it in 1928\n(penicillin), or so');
    await ann.screenshot({ path: `${process.env.SCREENSHOTS}/phone-answer-3-lines.png` });
    await ann.setViewportSize({ width: 390, height: 760 });
  }
  // Multiple choice under it: the line a tap brings (“📨 Sent: B…”) never fits the question again, so the buttons stay
  // under the finger for the next tap.
  hostState({
    answers: {
      id: 'long2',
      open: true,
      seats: [{ id: 'a' }],
      choices: ['Penicillin', 'Aspirin', 'Insulin', 'Quinine'].map((text, i) => ({ id: `m${i}`, text })),
    },
  });
  const picks = ann.locator('#answer-choices .choice');
  await picks.nth(3).waitFor();
  const pickTops = () =>
    ann.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              ok([...document.querySelectorAll('#answer-choices .choice')].map((b) => Math.round(b.getBoundingClientRect().top)).join()),
            ),
          ),
        ),
    );
  const untapped = await pickTops();
  await picks.nth(1).tap();
  await ann.locator('#answer-state').getByText('📨 Sent: B').waitFor();
  const tapped = await pickTops();
  assert(tapped === untapped, `a long question over multiple choice: “📨 Sent: B” leaves the buttons where they were (${untapped} → ${tapped})`);
  // A question of three lines over four choices on a small phone: smaller, and whole (no ▼ More over its last line).
  await ann.setViewportSize({ width: 320, height: 568 });
  const threeLines = 'Which of these cities\nis the capital\nof Australia?';
  hostState({
    clue: { text: threeLines, caption: 'Geography · $400' },
    answers: { id: 'three', open: true, seats: [{ id: 'a' }], choices: ['Sydney', 'Canberra', 'Perth', 'Darwin'].map((text, i) => ({ id: `t${i}`, text })) },
  });
  await until(
    () =>
      ann
        .locator('#clue')
        .textContent()
        .then((t) => t === threeLines),
    'the three-line question',
  );
  const lines3 = await ann.evaluate(
    () =>
      new Promise((ok) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const c = document.getElementById('clue');
            ok({
              fits: c.scrollHeight <= c.clientHeight,
              more: !document.getElementById('clue-more').hidden,
              font: parseFloat(getComputedStyle(c).fontSize),
              room: c.style.getPropertyValue('--clue-room'),
            });
          }),
        ),
      ),
  );
  assert(
    lines3.fits && !lines3.more && lines3.font < 17,
    `a three-line question over four choices on a 320×568 phone: smaller, and whole, with no ▼ More (${JSON.stringify(lines3)})`,
  );
  /** Where the box's last button ends (the page at its top), and whether the question shows whole, once drawn. */
  const boxEnd = (sel) =>
    ann.evaluate(
      (sel) =>
        new Promise((ok) => {
          scrollTo(0, 0);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const c = document.getElementById('clue');
              ok({
                bottom: Math.round(document.querySelector(sel).getBoundingClientRect().bottom),
                whole: c.scrollHeight <= c.clientHeight && document.getElementById('clue-more').hidden,
              });
            }),
          );
        }),
      sel,
    );
  // Six choices: tighter, all six on the screen with the question whole.
  hostState({
    answers: {
      id: 'six',
      open: true,
      seats: [{ id: 'a' }],
      choices: ['Sydney', 'Canberra', 'Perth', 'Darwin', 'Hobart', 'Adelaide'].map((text, i) => ({ id: `s${i}`, text })),
    },
  });
  await picks.nth(5).waitFor();
  const six = await boxEnd('#answer-choices .choice:last-child');
  assert(
    six.bottom <= 568 && six.whole,
    `six choices under a three-line question on a 320×568 phone: the sixth is on the screen, the question whole (${JSON.stringify(six)})`,
  );
  // A covered card over the box is small: Send, or the last of four choices, stays on the screen.
  hostState({
    cards: [{ id: 'pc:over:1', to: [{ seat: 'a' }], open: true, title: 'Your part', text: 'x' }],
    answers: { id: 'over1', open: true, seats: [{ id: 'a' }] },
  });
  await ann.locator('.card-cover').waitFor();
  await ann.locator('#answer-send').waitFor();
  const overSend = await boxEnd('#answer-send');
  await ann.setViewportSize({ width: 360, height: 640 });
  hostState({
    answers: { id: 'over2', open: true, seats: [{ id: 'a' }], choices: ['Sydney', 'Canberra', 'Perth', 'Darwin'].map((text, i) => ({ id: `o${i}`, text })) },
  });
  await picks.nth(3).waitFor();
  const overPick = await boxEnd('#answer-choices .choice:last-child');
  assert(
    overSend.bottom <= 568 && overPick.bottom <= 640,
    `a covered card over the box: Send on a 320×568 phone, and the last of four choices on a 360×640 one, stay on the screen (${overSend.bottom}, ${overPick.bottom})`,
  );
  hostState({ cards: null, answers: null });
  await ann.locator('.card').waitFor({ state: 'detached' });
  // A three-line question under what's on ("Science · $800") with no Pass row, on a 320×568 phone: BUZZ! (armed) and
  // "Answers locked" both fit, with nothing to scroll (the line over the question counts in the circle's room).
  await ann.setViewportSize({ width: 320, height: 568 });
  const moons = 'This planet has the most moons in our solar system, with over 140 confirmed.';
  const noScroll = async (what) => {
    await until(
      () =>
        ann
          .locator('#clue')
          .textContent()
          .then((t) => t === moons),
      'the three-line question',
    );
    await ann.locator('#buzz-big').getByText(what).waitFor();
    return ann.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const c = document.getElementById('clue');
              ok({
                lines: Math.round(c.getBoundingClientRect().height / parseFloat(getComputedStyle(c).lineHeight)),
                cap: !document.getElementById('clue-cap').hidden,
                pass: !document.getElementById('pass').hidden,
                height: document.documentElement.scrollHeight,
                inner: innerHeight,
              });
            }),
          ),
        ),
    );
  };
  hostState({ phase: 'armed', armId: 41, clue: { text: moons, caption: 'Science · $800' }, answers: null });
  const armed3 = await noScroll('BUZZ!');
  hostState({ phase: 'lobby', answers: { id: 'moons', open: false, seats: [{ id: 'a' }] } });
  const locked3 = await noScroll('Answers locked');
  assert(
    [armed3, locked3].every((m) => m.lines === 3 && m.cap && !m.pass && m.height <= m.inner),
    `a three-line question with what's on over it and no Pass, on a 320×568 phone: armed and locked, nothing to scroll (${JSON.stringify([armed3, locked3])})`,
  );
  hostState({ phase: 'lobby', clue: null, answers: null });
  // A shorter question on a bigger phone, with a long link and "A) … B) …" lines: whole, left-aligned, the lines kept.
  await ann.setViewportSize({ width: 390, height: 844 });
  const quiz =
    'In his notes, kept at https://www.example.com/archive/lab-notes/supercalifragilisticexpialidocious-pneumonoultramicroscopicsilicovolcanoconiosis?page=1928, the scientist wrote down, in his own untidy hand, where he first found the mould that changed medicine for good. Which of these did he find it on?\nA) A dish of bacteria\nB) A slice of bread\nC) An orange';
  hostState({ phase: 'closed', armId: 32, clue: { text: quiz, caption: 'Science · $400' }, answers: null });
  await until(
    () =>
      ann
        .locator('#clue')
        .textContent()
        .then((t) => t === quiz),
    'the shorter question',
  );
  const whole = await ann.evaluate(() => {
    const c = document.getElementById('clue');
    const line = (s) => {
      const r = document.createRange();
      const at = c.firstChild.data.indexOf(s);
      r.setStart(c.firstChild, at);
      r.setEnd(c.firstChild, at + 2);
      return r.getBoundingClientRect();
    };
    const [a, b] = [line('A)'), line('B)')];
    return {
      fits: c.scrollHeight <= c.clientHeight + 1,
      pill: !document.getElementById('clue-more').hidden,
      long: c.classList.contains('long'),
      wide: c.scrollWidth > c.clientWidth || document.documentElement.scrollWidth > innerWidth,
      lines: getComputedStyle(c).whiteSpace === 'pre-line' && b.top > a.top && Math.abs(b.left - a.left) < 1,
    };
  });
  assert(
    whole.fits && !whole.pill && whole.long && !whole.wide && whole.lines,
    `a 360-character question on a 390×844 phone: whole with no ▼ More, left-aligned, its long link wrapped, “A) … B) …” each on its own line (${JSON.stringify(whole)})`,
  );
  // Its column narrower mid-clue with nothing else changed (on a computer, a page scrollbar coming with a card does
  // that; the test browser has none, so it's narrowed by hand): its words no longer fit, and it says it scrolls.
  await ann.evaluate(() => (document.getElementById('clue').parentElement.style.width = '40%'));
  hostState({ scores: { ...hs.scores, a: 4321 } });
  await ann.locator('#me').getByText('4,321').waitFor();
  const narrow = await ann.evaluate(() => {
    const c = document.getElementById('clue');
    return { over: c.scrollHeight - c.clientHeight, pill: !document.getElementById('clue-more').hidden, keys: c.tabIndex === 0 };
  });
  assert(
    narrow.over > 0 && narrow.pill && narrow.keys,
    `the question’s column narrower mid-clue: what no longer fits gets ▼ More and the keys (${JSON.stringify(narrow)})`,
  );
  await ann.evaluate(() => document.getElementById('clue').parentElement.style.removeProperty('width'));
  // A laptop: Tab goes from the question to ▼ More, and Enter there scrolls it, never buzzes (an early buzz locks).
  await cat.setViewportSize({ width: 900, height: 450 });
  await cat.emulateMedia({ reducedMotion: 'reduce' });
  hostState({ phase: 'closed', armId: 33, clue: { text: story, caption: 'Science · $800' }, earlyLockMs: 2000 });
  await cat.locator('#clue-more').waitFor();
  const heard = h.got.length;
  await cat.locator('#clue').focus();
  await cat.keyboard.press('Tab');
  const onPill = () => cat.evaluate(() => document.activeElement?.id === 'clue-more');
  assert(await onPill(), 'a laptop: the question that scrolls takes the keys (its arrow keys scroll it), and Tab goes on to ▼ More');
  // Back on the question at its top (Shift+Tab): its ring shows, with no fade to take it away.
  await cat.keyboard.press('Shift+Tab');
  const ring = await cat.evaluate(() => {
    const c = document.getElementById('clue');
    const s = getComputedStyle(c);
    return {
      on: document.activeElement === c && c.matches(':focus-visible'),
      more: c.classList.contains('more'),
      ring: s.outlineStyle,
      mask: s.maskImage ?? s.webkitMaskImage,
    };
  });
  assert(
    ring.on && ring.more && ring.ring === 'solid' && ring.mask === 'none',
    `the keys on the question show its ring: its bottom edge isn’t faded meanwhile (${JSON.stringify(ring)})`,
  );
  await cat.keyboard.press('Tab');
  await toEnd(cat, () => cat.keyboard.press('Enter'));
  assert(
    (await cat.locator('#clue-more').textContent()) === '▲ Top' &&
      (await onPill()) &&
      (await big(cat).innerText()) !== 'Too early' &&
      !h.got.slice(heard).some((m) => m.t === 'buzz' && m.seatId === 'c'),
    'Enter on ▼ More scrolls the question to its end, where it says ▲ Top with the keys still on it: no buzz, no “Too early”',
  );
  await cat.emulateMedia({ reducedMotion: null });
  hostState({ phase: 'lobby', clue: null, earlyLockMs: 0 });

  // ---------- A card in the buzzer's place: what's locked in over it, and the keys where they're wanted ----------
  await cat.setViewportSize({ width: 1280, height: 800 });
  const spyFor = (seat) => ({ id: `pc:lock:${seat}`, to: [{ seat }], open: true, title: 'Your part', text: 'SECRET-zq: you are the spy' });
  /** Where the keys are: a card's Tap to see, or an id. */
  const keysAt = (p) =>
    p.evaluate(() => {
      const at = document.activeElement;
      return at?.classList.contains('card-cover') ? 'cover' : at?.id || at?.tagName || '';
    });
  const colour = (p, id) => p.locator(`#${id}`).evaluate((el) => [el.textContent, getComputedStyle(el).color]);
  hostState({ cards: [spyFor('c')] });
  await until(() => keysAt(cat).then((k) => k === 'cover'), 'the keys on the card’s Click to see');
  // A ✍ clue on a laptop: the box takes the keys from the covered card, so the words go in and Enter sends them.
  hostState({ clue: { text: 'Name a dog breed' }, answers: { id: 'lock1', open: true, seats: [{ id: 'a' }, { id: 'c' }] } });
  await until(() => keysAt(cat).then((k) => k === 'answer-in'), 'the keys in the answer box');
  await cat.keyboard.type('Poodle');
  // Typed, not sent yet: it says so (typing alone sends nothing).
  const typedAnswer = await colour(cat, 'answer-state');
  assert(
    typedAnswer[0] === 'Not sent yet: click Send answer to send it.' &&
      typedAnswer[1] === 'rgb(255, 210, 122)' &&
      !h.got.some((m) => m.t === 'answer' && m.seatId === 'c'),
    `an answer typed but not sent: “Not sent yet…”, in amber (${typedAnswer.join(', ')})`,
  );
  await cat.keyboard.press('Enter');
  await cat.locator('#answer-state').getByText('📨 Sent').waitFor();
  assert(
    h.got.some((m) => m.t === 'answer' && m.seatId === 'c' && m.text === 'Poodle') && !(await cat.getByText('SECRET-zq').isVisible()),
    'a ✍ box opening on a laptop takes the keys from a covered card: “Poodle” and Enter send it, and the card stays covered',
  );
  // An edit not sent yet says so in amber, not in the green of “📨 Sent”.
  await cat.keyboard.type(', Beagle');
  const unsentAnswer = await colour(cat, 'answer-state');
  assert(
    unsentAnswer[0] === 'Not sent yet: click Change answer to send it. What the host has: “Poodle”' && unsentAnswer[1] === 'rgb(255, 210, 122)',
    `an answer changed but not sent: “Not sent yet…”, in amber (${unsentAnswer.join(', ')})`,
  );
  await cat.keyboard.press('Enter');
  // (The box holds the words: the line says it's in without saying them again.)
  await cat.locator('#answer-state').getByText('📨 Sent. You can change it until the host shows the answer.', { exact: true }).waitFor();
  // (A phone reloaded mid-clue: nothing tapped since, so the browser would ring what the page gives the keys to.)
  await ann.reload();
  await ann.locator('#answer-form').waitFor();
  // The answer up: over the card, “Answers locked” with what's in (said too), the keys on its Click to see.
  hostState({ answers: { id: 'lock1', open: false, seats: [{ id: 'a' }, { id: 'c' }] } });
  await cat.locator('#card-status-big').getByText('Answers locked').waitFor();
  const overCard = async (p) => ({
    buzz: await p.locator('#buzz').isVisible(),
    small: await p.locator('#card-status-small').innerText(),
    live: await p.locator('#live').textContent(),
    keys: await keysAt(p),
  });
  const locked = await overCard(cat);
  assert(
    !locked.buzz && locked.small === 'Yours: “Poodle, Beagle”' && locked.live === 'Answers locked. Yours: “Poodle, Beagle”.' && locked.keys === 'cover',
    `the answer up, a card in the buzzer’s place: over it “Answers locked” with what’s in, said too, the keys on its Click to see (${JSON.stringify(locked)})`,
  );
  await ann.locator('#buzz-big').getByText('Answers locked').waitFor();
  const touchRing = await ann.evaluate(() => {
    const b = document.getElementById('buzz');
    return { keys: document.activeElement === b, outline: getComputedStyle(b).outlineStyle };
  });
  assert(
    touchRing.keys && touchRing.outline === 'none',
    `a touch phone: BUZZ! takes the keys as answers lock, with no ring that looks like its lit border (${JSON.stringify(touchRing)})`,
  );
  // The Final: the wager box takes the keys from the card's cover; an amount typed over the one sent says it isn't sent.
  hostState({
    clue: null,
    answers: null,
    status: { text: 'Final Jeopardy! · Space' },
    cards: [spyFor('c'), spyFor('a')],
    wager: {
      id: 'fin1',
      kind: 'final',
      open: true,
      seats: [
        { id: 'a', max: 1000 },
        { id: 'c', max: 1000 },
      ],
    },
  });
  await until(() => keysAt(cat).then((k) => k === 'wager-in'), 'the keys in the wager box');
  await cat.keyboard.type('300');
  const typedWager = await colour(cat, 'wager-state');
  assert(
    typedWager[0] === 'Not sent yet: click Send wager to send it.' && typedWager[1] === 'rgb(255, 210, 122)',
    `a wager typed but not sent: “Not sent yet…”, in amber (${typedWager.join(', ')})`,
  );
  await cat.keyboard.press('Enter');
  // (Then whom the question waits on: Ann, on paper, has none in yet.)
  await cat.locator('#wager-state').getByText('You can change it until the question shows. Waiting on Ann…', { exact: true }).waitFor();
  await cat.locator('#wager-in').fill('900');
  const unsentWager = await colour(cat, 'wager-state');
  assert(
    unsentWager[0] === 'Not sent yet: click Change wager to send it. What the host has: 300' && unsentWager[1] === 'rgb(255, 210, 122)',
    `a wager changed but not sent: “Not sent yet…”, in amber, not the quiet line of one that's in (${unsentWager.join(', ')})`,
  );
  await cat.locator('#wager-in').fill('300');
  const sentAgain = await colour(cat, 'wager-state');
  assert(
    sentAgain[0] === 'You can change it until the question shows. Waiting on Ann…' &&
      sentAgain[1] !== 'rgb(255, 210, 122)' &&
      (await cat.locator('#wager-send').innerText()) === '📨 Sent',
    `the amount sent typed back: the quiet “📨 Sent” again, and the line under it quiet too (${sentAgain.join(', ')})`,
  );
  // The question: the answer box takes the keys from the wager box; Ann (on paper) sees her wager locked over her card.
  hostState({
    wager: {
      id: 'fin1',
      kind: 'final',
      open: false,
      seats: [
        { id: 'a', max: 1000, amount: 500 },
        { id: 'c', max: 1000, amount: 300 },
      ],
    },
    clue: { text: 'Name the first man on the Moon' },
    answers: { id: 'fin1a', open: true, seats: [{ id: 'c' }] },
  });
  await until(() => keysAt(cat).then((k) => k === 'answer-in'), 'the keys in the Final’s answer box');
  await ann.locator('#card-status-big').getByText('Wager locked').waitFor();
  const annWager = await overCard(ann);
  assert(
    !annWager.buzz && annWager.small === 'Your wager: 500' && annWager.live === 'Wager locked. Your wager: 500.',
    `the question up, a card in the buzzer’s place: over it “Wager locked” with the wager, said too (${JSON.stringify(annWager)})`,
  );
  await cat.keyboard.type('Neil Armstrong');
  await cat.keyboard.press('Enter');
  await cat.locator('#answer-state').getByText('📨 Sent').waitFor();
  hostState({ answers: { id: 'fin1a', open: false, seats: [{ id: 'c' }] } });
  await cat.locator('#card-status-big').getByText('Answers locked').waitFor();
  const finalLocked = await overCard(cat);
  assert(
    finalLocked.small === 'Your wager: 300 · Yours: “Neil Armstrong”' && finalLocked.keys === 'cover',
    `the Final’s answer up: over the card “Answers locked” with the wager and the answer, the keys on its Click to see (${JSON.stringify(finalLocked)})`,
  );
  // The reveals: Ann has no answer to show (she answers out loud), and how it went shows over her card, green, over her
  // wager (not “Wager locked” while her phone buzzes); with the result gone, “Wager locked” again.
  hostState({ results: { a: { kind: 'final', key: 'final:fin1:1', right: true, delta: 500 } } });
  await ann.locator('#card-status.right #card-status-big').getByText('✔ Right! +⁠500', { exact: true }).waitFor();
  assert(
    (await ann.locator('#card-status-small').innerText()) === 'Your wager: 500',
    'the Final’s reveal with no answer of hers: “✔ Right! +500” (green) over her card, her wager under it',
  );
  hostState({ results: undefined });
  await ann.locator('#card-status-big').getByText('Wager locked', { exact: true }).waitFor();
  // A Daily Double's question up (the buzzers stay out): over Ann's “You're answering!” and over the card in Cat's
  // buzzer's place, as on any clue; a long one fits on a small phone, a big one and one on its side, nothing sideways.
  const ddQuestion = 'This meme dog, a Shiba Inu with a sideways look, became a coin, a hundred stickers and a word. '.repeat(3) + 'Name it.';
  hostState({
    answers: null,
    timer: undefined,
    status: { text: 'Daily Double: Ann', seats: ['a'], seatsText: 'Daily Double — you’re up!' },
    clue: { text: ddQuestion, caption: 'Science · Daily Double' },
    cards: [{ id: 'pc:dd:1', to: [{ seat: 'c' }], open: true, title: 'Dd-card-qz', text: 'Psst' }],
    wager: { id: 'dd:x:a', kind: 'dd', open: false, seats: [{ id: 'a', max: 1000, amount: 300, fromHost: true }] },
  });
  await big(ann).getByText("You're answering!").waitFor();
  await cat.locator('#card-status-big').getByText('Ann is answering').waitFor();
  const ddFits = [];
  for (const [width, height] of [
    [320, 568],
    [430, 932],
    [740, 360],
  ]) {
    for (const p of [ann, cat]) await p.setViewportSize({ width, height });
    await sleep(300);
    for (const [p, who] of [
      [ann, 'Ann'],
      [cat, 'Cat'],
    ]) {
      await p.evaluate(() => scrollTo(0, 0));
      const m = await p.evaluate(() => {
        const r = (id) => document.getElementById(id).getBoundingClientRect();
        const shown = (id) => !document.getElementById(id).closest('[hidden]') && r(id).height > 0;
        const main = shown('buzz') ? 'buzz' : 'cards';
        return {
          cap: document.getElementById('clue-cap').textContent,
          clue: shown('clue') && r('clue').top >= 0 && document.getElementById('clue').textContent.startsWith('This meme dog'),
          main,
          // (BUZZ! on the screen; the card's Tap to see at least begun on it, the page scrolling to the rest.)
          onScreen: main === 'buzz' ? r('buzz').bottom <= innerHeight + 1 && r('buzz').top >= 0 : r('cards').top < innerHeight - 40,
          sideways: document.documentElement.scrollWidth > innerWidth,
        };
      });
      ddFits.push({ who, width, height, ...m });
    }
    await shot(ann, `dd-question-ann-${width}x${height}`);
    await shot(cat, `dd-question-cat-${width}x${height}`);
  }
  assert(
    ddFits.every((m) => m.cap === 'Science · Daily Double' && m.clue && m.onScreen && !m.sideways && m.main === (m.who === 'Ann' ? 'buzz' : 'cards')),
    `a Daily Double’s question on Ann’s phone over “You're answering!” and on Cat’s (a laptop's) over her card, at 320 to 430 wide and on its side (${JSON.stringify(ddFits)})`,
  );
  await ann.setViewportSize({ width: 390, height: 760 });
  await cat.setViewportSize({ width: 1280, height: 800 });
  // The end: where you came is said as one sentence.
  hostState({ over: true, wager: null, answers: null, clue: null, cards: null, status: undefined });
  await big(ann).getByText('You came 1st of 3', { exact: true }).waitFor();
  const came = { live: await ann.locator('#live').textContent(), name: await ann.locator('#buzz').getAttribute('aria-label') };
  assert(
    came.live === 'You came 1st of 3 with 4,321 🎉.' && came.name === came.live,
    `the end: “You came 1st of 3 with 4,321 🎉.”, one sentence (${JSON.stringify(came)})`,
  );

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Phone cards E2E passed.');
} catch (e) {
  await failureShots('phonecards', pages);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser?.close();
  buzzer.stop();
}
