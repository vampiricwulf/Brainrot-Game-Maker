// @ts-check
// Streaming the sound: the 🔊 Sound window, Test sound in single and dual mode, blocked sounds reported to the
// host (an RPG round's music too, which starts on the click), the Game audio output picker, and the desktop app's
// settings (with a stand-in for its native side). Playing now (MERGES-2 Area P): a button's long sound and the RPG
// music get rows (⏸, volume, ■; the music's kept across the audience window reopening), and 🔇 Stop sounds / Shift+M
// stop everything viewers hear, a slide's own clip too.
// Headless Chromium has no speakers, and it's launched with autoplay allowed (as after a click in each
// window), so a blocking browser and fake speakers are simulated with init scripts where a check needs them.
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  mainButton,
  nameGame,
  openGameFile,
  playWithPlayers,
  confirmStrip,
  failureShots,
  assert,
  assertEq,
  launchChromium,
  awardRowIn,
  boardIn,
  boardTilesIn,
  finalControlsIn,
  hostPanelIn,
  packGame,
  playerRowsIn,
  resultsPath,
  roundTabsIn,
  stageBoxIn,
  toastsIn,
} from './helpers.mjs';

const file = appFile();
const fileUrl = pathToFileURL(file).href;
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });

// The desktop app serves the page over http (http://tauri.localhost), and its fallback audience window
// talks over a BroadcastChannel, which needs a real origin.
const html = readFileSync(file);
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(0);
const httpUrl = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/index.html`;

const browser = await launchChromium({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
function watch(page, name) {
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  page.on('dialog', (d) => d.accept());
  return page;
}
/** 8 kHz mono WAV with a tone (a game sound). */
function wav(seconds) {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(40 * Math.sin((i / rate) * 2 * Math.PI * 440));
  return b;
}

/** A fresh game with two players, at the pre-game screen. `introSound` sets a round-intro sound first (`introSeconds` long). */
async function toPregame(page, url, { introSound = false, introSeconds = 2 } = {}) {
  await page.goto(url);
  await addClassicRounds(page);
  if (introSound) {
    await page.getByRole('button', { name: '🔊 Sounds' }).click();
    await page
      .getByRole('button', { name: /^Choose file for/ })
      .first()
      .click();
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
    await fc.setFiles({ name: 'intro.wav', mimeType: 'audio/wav', buffer: wav(introSeconds) });
    await page.getByText('🔊 intro.wav').waitFor();
    // Switched off, it keeps its file; switched back on, it plays that file again (not the built-in sound).
    const box = page.getByLabel(/^Play the .* sound$/).first();
    await box.uncheck();
    await page.getByText('(keeps intro.wav)').waitFor();
    await box.check();
    await page.getByText('🔊 intro.wav').waitFor();
    assert(true, 'a sound switched off and on again keeps its own file');
  }
  await playWithPlayers(page, 2);
}

/**
 * An RPG game (no round intro, no title card): one map of two screens, Field 0 and Field 1, with a Radio on Field 0
 * whose card has `actions`; `music` on the map and `screenMusic` on Field 0 (media ids), and the game's `media`.
 * @param {{ actions?: object[], media?: object[], music?: string, screenMusic?: string }} opts
 */
function rpgSoundGame({ actions = [], media = [], music, screenMusic }) {
  const slide = (color, elements = []) => ({ background: { color }, elements });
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
    role: { class: 'npc', actions },
  };
  return {
    id: 'g_playing_now',
    version: 2,
    title: 'Playing now',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 8,
    },
    players: [
      { id: 'p1', name: 'Ann', color: '#e6194b' },
      { id: 'p2', name: 'Bob', color: '#3cb44b' },
    ],
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    media,
    audio: {},
    soundsOff: { roundIntro: true },
    wheels: [],
    dice: [],
    theme: {},
    statFields: [],
    items: [],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm_main',
            name: 'Overworld',
            cols: 2,
            rows: 1,
            screens: [
              { id: 's_0', name: 'Field 0', col: 0, row: 0, slide: slide('#432', [radio]), ...(screenMusic ? { music: screenMusic } : {}) },
              { id: 's_1', name: 'Field 1', col: 1, row: 0, slide: slide('#234') },
            ],
            visibility: 'full',
            showExits: true,
            revealNeighbors: true,
            diagonals: false,
            wrap: false,
            transition: 'cut',
            ...(music ? { music } : {}),
          },
        ],
      },
    ],
  };
}
/** A text box and a slide with it, for classicGame. */
const textEl = (id, t) => ({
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
const textSlide = (id, t, more = []) => ({ background: { color: '#0a1a6b' }, elements: [textEl(id, t), ...more] });
/** A slide's sound (`media`), its speaker icon showing; `autoplay`: it plays by itself when its slide shows. */
const soundEl = (media, autoplay) => ({
  id: `snd_${media}`,
  kind: 'audio',
  media,
  visible: true,
  x: 860,
  y: 800,
  w: 200,
  h: 200,
  rotation: 0,
  opacity: 1,
  zIndex: 2,
  autoplay,
  loop: false,
  muted: false,
  volume: 1,
});
/**
 * A board round (Jeopardy!, one category of two clues) then Final Jeopardy!, with title cards; `finalQuestion`: more
 * elements on the Final's question slide; `media` and `audio` (🔊 Sounds' files) the game's.
 * @param {{ media?: object[], audio?: object, finalQuestion?: object[] }} opts
 */
function classicGame({ media = [], audio = {}, finalQuestion = [] }) {
  const clue = (id, q) => ({ id, value: null, type: 'standard', questionSlide: textSlide(`${id}q`, q), answerSlide: textSlide(`${id}a`, `${q}?`) });
  return {
    id: 'g_classic_sound',
    version: 2,
    title: 'Classic sound',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: true, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 8,
    },
    players: [
      { id: 'p1', name: 'Player 1', color: '#e6194b' },
      { id: 'p2', name: 'Player 2', color: '#3cb44b' },
    ],
    rounds: [
      {
        id: 'r_board',
        name: 'Jeopardy!',
        mode: 'board',
        values: [200, 400],
        dailyDoubleCount: 0,
        categories: [{ id: 'cat0', title: 'Memes', clues: [clue('c1', 'First'), clue('c2', 'Second')] }],
      },
      {
        id: 'r_final',
        name: 'Final Jeopardy!',
        mode: 'final',
        category: 'Internet History',
        questionSlide: textSlide('fq', 'The first video', finalQuestion),
        answerSlide: textSlide('fa', 'Me at the zoo'),
        timerSeconds: 30,
        allowNonPositive: true,
      },
    ],
    media,
    audio,
    wheels: [],
    dice: [],
    theme: {},
    statFields: [],
    items: [],
  };
}
/** In the page: an <audio> `secs` long is playing (`[secs, true]`), or none is (`[secs, false]`). For waitForFunction. */
const lengthPlaying = ([secs, on]) => [...document.querySelectorAll('audio')].some((a) => Math.abs(a.duration - secs) < 0.5 && !a.paused && !a.ended) === on;
/** A game's audio file, for rpgSoundGame's `media`. */
const audioRef = (id, name, buffer) => ({ id, name, mime: 'audio/wav', size: buffer.length, kind: 'audio' });
/** The host panel's Playing now rows, and one of them by name. */
const playingNow = (page) => hostPanelIn(page).getByRole('group', { name: 'Playing now', exact: true });
const playingRow = (page, name) => playingNow(page).getByRole('group', { name, exact: true });

const dialog = (page) => page.getByRole('dialog', { name: 'Sound', exact: true });
const result = (page) => dialog(page).locator('.result');
async function testSound(page, expected) {
  await dialog(page).getByRole('button', { name: '▶ Test sound' }).click();
  await result(page).filter({ hasText: expected }).waitFor({ timeout: 6000 });
}

try {
  // ---------- 1. A browser that may play sound (the chime really plays: the generated WAV must decode) ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    // Count play() calls per window, so we can tell which window played the test chime.
    await context.addInitScript(() => {
      const real = HTMLMediaElement.prototype.play;
      window.__plays = 0;
      HTMLMediaElement.prototype.play = function () {
        window.__plays++;
        return real.call(this);
      };
    });
    const page = watch(await context.newPage(), 'host');
    await toPregame(page, fileUrl);

    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    await dialog(page).waitFor();
    // One name: the button before the game, the window's title and its name to a screen reader say the same.
    assertEq(await dialog(page).locator('h2').innerText(), '🔊 Sound', '🔊 Test the sound… opens the window titled 🔊 Sound');
    assert(
      (await dialog(page).getByText('Streaming it (Discord, OBS)', { exact: true }).count()) === 1,
      'its streaming steps come under “Streaming it (Discord, OBS)”',
    );
    const sections = await dialog(page).locator('summary').allInnerTexts();
    assert(
      ['Discord on Windows', 'OBS', 'Mac', 'Linux'].every((s) => sections.includes(s)),
      'help has Discord on Windows / OBS / Mac / Linux sections',
    );
    assert(
      await dialog(page)
        .locator('details', { hasText: 'Discord on Windows' })
        .evaluate((d) => d.open),
      'the Discord steps start open',
    );
    const mac = dialog(page).locator('details', { hasText: 'Mac' });
    assert(!(await mac.evaluate((d) => d.open)), 'the other platforms start collapsed');
    await mac.locator('summary').click();
    assert(await mac.evaluate((d) => d.open), 'a platform section expands on click');
    assert((await dialog(page).getByText('Discord audio fix').count()) === 0, 'no desktop-app setting in the browser');
    // Single window: viewers see this window, so the steps share and capture it (there's no audience window to open).
    assert(
      (await dialog(page).getByText('Click once anywhere in this window').count()) === 1 &&
        (await dialog(page)
          .getByText(/audience (window|view)/)
          .count()) === 0,
      'single window: the Discord, OBS, Mac and Linux steps share this window, never an audience window',
    );

    await testSound(page, 'Sound played in this window');
    assert((await page.evaluate(() => window.__plays)) === 1, 'single window: the chime plays in the host window');

    // Chromium can move sound to another device, but headless has no speakers to list.
    const picker = dialog(page).getByRole('combobox', { name: 'Game audio output' });
    assert(await picker.isVisible(), 'the Game audio output picker shows where the browser supports it');
    await dialog(page).getByRole('button', { name: 'List my speakers' }).click();
    await dialog(page).getByText('No speakers found').waitFor();
    assert(true, 'no speakers: says so instead of failing');
    assert((await picker.locator('option').allInnerTexts()).join() === 'Default (system)', 'only the default device is offered');
    await page.keyboard.press('Escape');
    assert((await dialog(page).count()) === 0, 'Esc closes the help');

    await page.getByRole('button', { name: 'Start game ▶' }).click();
    const startedAt = Date.now();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    await hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click();
    await dialog(page).waitFor();
    assertEq(await dialog(page).locator('h2').innerText(), '🔊 Sound', 'the host panel’s 🔊 Sound opens the same 🔊 Sound window');
    assert((await dialog(page).getByText('plays in this window').count()) === 1, 'it says the sound plays in this window');
    await page.keyboard.press('1');
    await page.waitForTimeout(150);
    const firstPlayer = playerRowsIn(page).first().locator('.sel');
    assert((await firstPlayer.getAttribute('aria-pressed')) !== 'true', 'shortcuts are off while the help is open');
    assert(await dialog(page).evaluate((d) => d.contains(document.activeElement)), 'focus moves into the help');
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    const soundButton = hostPanelIn(page).getByRole('button', { name: '🔊 Sound' });
    assert(await soundButton.evaluate((b) => b === document.activeElement), 'closing it puts focus back on the button that opened it');
    await page.keyboard.press('1');
    assert((await firstPlayer.getAttribute('aria-pressed')) === 'true', 'and back on once it is closed');
    await page.keyboard.press('1');

    // Dual mode: the audience window plays the chime, the host stays silent. The round intro's sound (built in) is old by
    // the time the window opens, so the window doesn't play it again.
    await page.waitForTimeout(Math.max(0, startedAt + 4100 - Date.now()));
    const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
    watch(aud, 'audience');
    // Nothing clicked in the audience window yet. Playwright runs its scripts in a page as a click (an aud.evaluate, and
    // every look a locator takes too), and a window clicked before its app starts counts itself clicked
    // (navigator.userActivation): so nothing looks into it until its page has loaded (its app has started by then). (On a
    // busy machine the first look for its board landed before its app started, and the window never asked for a click.)
    await aud.waitForLoadState('domcontentloaded');
    await boardIn(aud).waitFor();
    // Its "click once" note only shows while the mouse is over it (so it stays off the stream).
    await aud.mouse.move(200, 200);
    const clickOnce = page.getByText('Click the audience window once so it can play sound');
    // (The host hears it from the audience window: a busy machine takes a moment.)
    await clickOnce.waitFor();
    await aud.locator('.activate').waitFor();
    assert((await clickOnce.count()) === 1 && (await aud.locator('.activate').count()) === 1, 'before any click or sound, both windows ask for a click');
    await hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click();
    assert((await dialog(page).getByText('plays in the audience window').count()) === 1, 'dual mode: it says the sound plays in the audience window');
    assert((await dialog(page).getByText('Open the audience window, click once inside it').count()) === 1, 'and the Discord steps share the audience window');
    const hostPlays = await page.evaluate(() => window.__plays);
    await testSound(page, 'Sound played in the audience window');
    // This browser lets the new window play sound without a click: a sound that played there proves it.
    await clickOnce.waitFor({ state: 'detached' });
    assert((await aud.locator('.activate').count()) === 0, 'a sound that played in the audience window clears "click once" in both windows');
    assert((await aud.evaluate(() => window.__plays)) >= 1, 'the audience window played the chime');
    assert((await page.evaluate(() => window.__plays)) === hostPlays, 'the host window stayed silent');
    if (shots) await page.screenshot({ path: `${shots}/audio-help.png` });
    await context.close();
  }

  // ---------- 2. A browser that blocks sound until the audience window is clicked, with fake speakers ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(() => {
      const aud = location.hash === '#audience';
      const devices = [
        { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers', groupId: 'g' },
        { kind: 'audioinput', deviceId: 'mic', label: 'Microphone', groupId: 'g' },
        { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers', groupId: 'g' },
        { kind: 'audiooutput', deviceId: 'cable', label: 'CABLE Input', groupId: 'c' },
        { kind: 'audiooutput', deviceId: 'usb', label: 'USB Headset', groupId: 'u' },
      ];
      /** @type {any} */ (navigator.mediaDevices).enumerateDevices = async () => devices;
      /** @type {any} */ (navigator.mediaDevices).getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
      // Record where sound is sent; the USB headset is unplugged by the time the audience window uses it.
      window.__sinks = [];
      HTMLMediaElement.prototype.setSinkId = function (id) {
        window.__sinks.push(id);
        if (aud && id === 'usb') return Promise.reject(new DOMException('Requested device not found', 'NotFoundError'));
        Object.defineProperty(this, 'sinkId', { value: id, configurable: true });
        return Promise.resolve();
      };
      if (aud) {
        // Like Chromium: a click or a key press counts, but not Esc or a modifier key on its own.
        let clicked = false;
        addEventListener('pointerdown', () => (clicked = true), true);
        addEventListener('keydown', (e) => !['Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key) && (clicked = true), true);
        Object.defineProperty(navigator, 'userActivation', { get: () => ({ hasBeenActive: clicked, isActive: false }) });
        const real = HTMLMediaElement.prototype.play;
        window.__plays = 0;
        HTMLMediaElement.prototype.play = function () {
          if (!clicked && !this.muted) return Promise.reject(new DOMException('play() needs a click first', 'NotAllowedError'));
          window.__plays++;
          return real.call(this);
        };
      } else {
        // In dual mode the host window must never play a sound out loud (its copy of the game is silent).
        const real = HTMLMediaElement.prototype.play;
        window.__loud = 0;
        HTMLMediaElement.prototype.play = function () {
          if (!this.muted) window.__loud++;
          return real.call(this);
        };
      }
    });
    const page = watch(await context.newPage(), 'host');
    await toPregame(page, fileUrl, { introSound: true });
    const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /Separate audience window/ }).click()]);
    watch(aud, 'audience');
    await aud.getByText('🔊 Click to enable sound').waitFor();
    // (On the pre-game screen it's said once, in ✅ Before you start's going-live tips.)
    const clickLine = page.locator('.live-check li[data-check="sound-click"]');
    await clickLine.getByText('click it once').waitFor();
    assert(
      (await page.getByText('Click the audience window once so it can play sound').count()) === 0,
      "dual mode: the host warns that the audience window can't play sound yet, with no slide media, once (the checklist's line)",
    );
    // Pre-game: viewers see a "Starting soon" card, not the board (it would give the categories away).
    assert(
      (await aud.locator('.soon-text').count()) === 1 && (await boardIn(aud).count()) === 0,
      'pre-game: the audience window holds on a "Starting soon" card',
    );
    // The "Click to enable sound" overlay stays until the window is clicked, the mouse still or not.
    await aud.waitForTimeout(1700);
    assert((await aud.locator('.activate').count()) === 1, 'the audience window keeps its "Click to enable sound" overlay while the mouse is still');
    await aud.mouse.move(200, 200);
    await aud.mouse.move(220, 210);
    // Shift or Alt (e.g. Alt+Tab away from it) doesn't let a window play sound.
    await aud.keyboard.press('Shift');
    await aud.keyboard.press('Alt');
    await page.waitForTimeout(300);
    assert(
      !(await clickLine.getAttribute('class'))?.split(' ').includes('done') &&
        (await clickLine.getByText('click it once').count()) === 1 &&
        (await aud.locator('.activate').count()) === 1,
      'a modifier key in the audience window keeps the warning',
    );

    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    await testSound(page, 'Blocked: click the audience window once');
    assert(true, 'Test sound reports a blocked audience window');

    // Game audio output: list the speakers, pick one, and it's remembered on this computer.
    await dialog(page).getByRole('button', { name: 'List my speakers' }).click();
    const picker = dialog(page).getByRole('combobox', { name: 'Game audio output' });
    await picker.locator('option', { hasText: 'CABLE Input' }).waitFor({ state: 'attached' });
    const names = await picker.locator('option').allInnerTexts();
    assert(names.join('|') === 'Default (system)|Speakers|CABLE Input|USB Headset', `speakers are listed without the browser's aliases (${names.join(', ')})`);
    await picker.selectOption({ label: 'CABLE Input' });
    assert(
      (await page.evaluate(() => localStorage.getItem('jb.audioOutput'))) === JSON.stringify({ deviceId: 'cable', label: 'CABLE Input' }),
      'the chosen output is saved (jb.audioOutput)',
    );
    await dialog(page).getByRole('button', { name: 'Close' }).click();

    // The round-intro sound is blocked in the audience window, and the host is told.
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.getByText('The audience window blocked a sound').waitFor();
    assert(true, 'a blocked game sound is reported to the host');
    assert((await page.evaluate(() => window.__loud)) === 0, 'dual mode: the host window did not play the round-intro sound');
    assert((await aud.evaluate(() => window.__sinks)).includes('cable'), 'the audience window sends game sounds to the chosen output');

    await aud.locator('.aud').click({ position: { x: 40, y: 40 } });
    await page.getByText(/Click the audience window once|blocked a sound/).waitFor({ state: 'detached' });
    assert(true, 'clicking the audience window clears the warning');
    await hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click();
    const before = await aud.evaluate(() => window.__plays);
    await testSound(page, 'Sound played in the audience window');
    assert((await aud.evaluate(() => window.__plays)) > before, 'after the click, the audience window plays the test sound');
    assert((await page.evaluate(() => window.__loud)) === 0, 'the host window stayed silent for the test sound too');

    // A device that isn't there: the audience window falls back to the default device and says so.
    await picker.selectOption({ label: 'USB Headset' });
    await dialog(page).getByText(`The audience window couldn't use "USB Headset"`).waitFor();
    assert(true, 'a missing output device is reported to the host');
    await testSound(page, 'Sound played in the audience window');
    assert((await aud.evaluate(() => window.__sinks)).slice(-1)[0] === '', 'the audience window falls back to the default device');
    assert(
      (await hostPanelIn(page).getByText("wasn't found, so the sound plays on the default device").count()) === 1,
      'the host panel warns about the missing device too',
    );
    await picker.selectOption({ label: 'Default (system)' });
    await dialog(page).getByText("couldn't use").waitFor({ state: 'detached' });
    assert(true, 'choosing the default device clears the warning');

    // ▶ Test this round with the audience window left up (on Starting soon): the test plays here, never on stream, and
    // so does Test sound.
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: '🚪 Exit' }).click();
    await page.waitForTimeout(450); // (a click right away is ignored: a double-click guard)
    await page.getByRole('button', { name: 'Keep & leave', exact: true }).click();
    await aud.locator('.soon-text').waitFor();
    await roundTabsIn(page).first().click();
    await page.getByRole('button', { name: '▶ Test this round', exact: true }).click();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    await hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click();
    await dialog(page).waitFor();
    assert(
      (await dialog(page).getByText('plays in this window').count()) === 1,
      'a test round with the audience window up: it says the sound plays in this window',
    );
    const audPlays = await aud.evaluate(() => window.__plays);
    const loud = await page.evaluate(() => window.__loud);
    await testSound(page, 'Sound played in this window');
    assert(
      (await page.evaluate(() => window.__loud)) > loud && (await aud.evaluate(() => window.__plays)) === audPlays,
      'and Test sound plays in this window: the audience window (on stream) stays silent',
    );
    await context.close();
  }

  // ---------- 3. A browser that can't choose an output device ----------
  {
    const context = await browser.newContext();
    await context.addInitScript(() => delete HTMLMediaElement.prototype.setSinkId);
    const page = watch(await context.newPage(), 'no-sink');
    await toPregame(page, fileUrl);
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    await dialog(page).waitFor();
    assert(
      (await dialog(page).getByRole('combobox').count()) === 0 &&
        (await dialog(page)
          .getByRole('button', { name: /speaker/ })
          .count()) === 0,
      'the output picker is hidden where the browser can’t move sound',
    );
    await testSound(page, 'Sound played in this window');
    assert(true, 'Test sound still works there');
    await context.close();
  }

  // ---------- 3b. 📺 Separate audience window picked, none open: before Start, and in ▶ Test this round ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    // A popup blocker: picking 📺 can't open the window yet (Start tries again).
    await context.addInitScript(() => (window.open = () => null));
    const page = watch(await context.newPage(), 'audience picked');
    await toPregame(page, fileUrl);
    await page.locator('.mode', { hasText: 'Separate audience window' }).click();
    await page.getByRole('button', { name: '📺 Open audience window & start' }).waitFor();
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    await dialog(page).waitFor();
    assert(
      (await dialog(page).getByText('plays in this window').count()) === 1 &&
        (await dialog(page).getByText('Open the audience window, click once inside it').count()) === 1,
      'pre-game with 📺 picked and no window yet: the sound plays here for now, and the Discord steps share the audience window Start opens',
    );
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });

    // A test round never opens the audience window (📺 still picked): viewers see this window, so the steps share it.
    await page.getByRole('button', { name: '◀ Back to editor', exact: true }).click();
    await roundTabsIn(page).first().click();
    await page.getByRole('button', { name: '▶ Test this round', exact: true }).click();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    await hostPanelIn(page).getByRole('button', { name: '🔊 Sound' }).click();
    await dialog(page).waitFor();
    assert(
      (await dialog(page).getByText('Click once anywhere in this window').count()) === 1 &&
        (await dialog(page)
          .getByText(/audience (window|view)/)
          .count()) === 0,
      '▶ Test this round with 📺 picked: the Discord, OBS, Mac and Linux steps share this window, never an audience window',
    );
    await context.close();
  }

  // ---------- 4. The desktop app, with a stand-in for its native side ----------
  const ARGS = '--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,AudioServiceOutOfProcess --autoplay-policy=no-user-gesture-required';
  /**
   * `fix`: the Discord audio fix is switched on. `active`: the app runs with its switches. `failed`: switched on, but it
   * didn't start this time. `crashed`: switched on, but off for this run after a WebView2 crash. `admin`: run as administrator.
   */
  async function desktopContext(opts) {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(
      (o) => {
        window.__calls = [];
        // Callbacks the page handed over (event listeners among them), by id.
        window.__callbacks = {};
        const windows = ['main'];
        window.__TAURI_INTERNALS__ = {
          invoke: async (cmd, args, options) => {
            window.__calls.push([
              cmd,
              args instanceof Uint8Array
                ? { bytes: args.length, name: decodeURIComponent(options?.headers?.['x-name'] ?? ''), mode: options?.headers?.['x-mode'] }
                : JSON.parse(JSON.stringify(args ?? {})),
            ]);
            if (cmd === 'save_file') return { path: `C:\\Games\\BrainrotSaves\\${decodeURIComponent(options.headers['x-name'])}`, fallback: false };
            if (cmd === 'list_saves') return [];
            if (cmd === 'plugin:webview|create_webview_window') windows.push(args.options.label);
            if (cmd === 'plugin:window|get_all_windows') return windows;
            if (cmd === 'data_folders')
              return {
                data: { path: 'C:\\Users\\Host\\AppData\\Local\\com.brainrotgames.maker', exists: true },
                settings: { path: 'C:\\Users\\Host\\AppData\\Roaming\\com.brainrotgames.maker', exists: false },
                saves: { path: 'C:\\Games\\BrainrotSaves', exists: false },
                // After the rename: this start moved the old folders, but the old data folder was left behind.
                ...(o.moved
                  ? {
                      moved: true,
                      oldData: { path: 'C:\\Users\\Host\\AppData\\Local\\com.jeopardybuilder.brainrot', exists: true },
                      oldSettings: { path: 'x', exists: false },
                    }
                  : {}),
              };
            return null;
          },
          transformCallback: (callback) => {
            const id = Math.floor(Math.random() * 1e9);
            window.__callbacks[id] = callback;
            return id;
          },
          metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
        };
        if (location.hash === '#audience') return;
        // What src-tauri/src/main.rs injects into the host window.
        window.__JB_AUDIO_FIX = o.fix;
        if (o.active) window.__JB_BROWSER_ARGS = o.args;
        if (o.failed) window.__JB_AUDIO_FIX_FAILED = true;
        if (o.crashed) window.__JB_AUDIO_FIX_CRASHED = true;
        if (o.admin) window.__JB_CAPTURE = { elevated: true, compat: null };
        // WebView2 without the native new-window handler: the app falls back to creating the window itself.
        window.open = () => null;
      },
      { ...opts, args: ARGS },
    );
    return context;
  }
  const calls = (page, cmd) => page.evaluate((c) => window.__calls.filter(([name]) => name === c).map(([, a]) => a), cmd);
  const called = (page, cmd) => page.waitForFunction((c) => window.__calls.some(([name]) => name === c), cmd, { timeout: 5000 });
  /** The audience window the app creates itself (the fallback), from the host panel or the pre-game screen. */
  async function createdAudience(page, button) {
    await page.getByRole('button', { name: button }).click();
    await called(page, 'plugin:webview|create_webview_window');
    return (await calls(page, 'plugin:webview|create_webview_window'))[0].options;
  }
  /** A command that fails once (it isn't logged in __calls then). */
  const failOnce = (page, cmd, message) =>
    page.evaluate(
      ([c, m]) => {
        const invoke = window.__TAURI_INTERNALS__.invoke;
        window.__TAURI_INTERNALS__.invoke = (name, args) => {
          if (name !== c) return invoke(name, args);
          window.__TAURI_INTERNALS__.invoke = invoke;
          return Promise.reject(m);
        };
      },
      [cmd, message],
    );
  /** An event from the native side, to the page's listeners for it. */
  const emit = (page, event, payload) =>
    page.evaluate(
      ([e, p]) => {
        const listeners = window.__calls.filter(([c, a]) => c === 'plugin:event|listen' && a.event === e);
        for (const [, a] of listeners) window.__callbacks[a.handler]({ event: e, id: 1, payload: p });
        return listeners.length;
      },
      [event, payload],
    );
  const fixWarning = (page, text) => page.getByRole('alert').filter({ hasText: text });
  /** A restart button asks first, inline (a browser dialog would show on stream): answer ↻ Restart. */
  async function restartVia(box, button) {
    await box.getByRole('button', { name: button }).click();
    await box.getByText('Restart Brainrot Games Maker now? Everything is saved').waitFor();
    // (No text box: the keys are on its Cancel, so Enter never restarts the app by accident.)
    await box.locator('[data-ask][data-ready]').waitFor();
    assert(
      await box.locator('[data-ask]').evaluate((a) => a.contains(document.activeElement) && document.activeElement?.textContent?.trim() === 'Cancel'),
      `${button} asks with the keys on its Cancel`,
    );
    // The ask ignores the second half of a double-click on the button.
    await box.page().waitForTimeout(450);
    await box.getByRole('button', { name: '↻ Restart', exact: true }).click();
  }
  const FAILED_WARNING = "The Discord audio fix didn't start this time";
  const CRASHED_WARNING = 'The Discord audio fix was turned off for this run because WebView2 crashed with it';

  {
    const context = await desktopContext({ fix: true, active: true, admin: true });
    const page = watch(await context.newPage(), 'desktop');
    await toPregame(page, httpUrl);
    const banner =
      'Brainrot Games Maker is running as administrator (or in compatibility mode). Discord and OBS may stream no game sound. Close it and start it normally.';
    assert((await page.getByText(banner).count()) === 1, 'running as administrator: the host shows the warning banner');
    assert((await fixWarning(page, 'Discord audio fix').count()) === 0, 'the fix is running: no fix warning');

    // The fallback audience window must get exactly the switches the app started with.
    await page.getByRole('button', { name: /Separate audience window/ }).click();
    await page.waitForFunction(() => window.__calls.some(([c]) => c === 'plugin:webview|create_webview_window'));
    const [created] = await calls(page, 'plugin:webview|create_webview_window');
    assert(created.options.additionalBrowserArgs === ARGS, 'with the Discord audio fix on, the fallback audience window gets the same WebView2 switches');
    assert(created.options.url === 'index.html#audience' && created.options.label.startsWith('popup-audience-'), 'it opens the audience page');
    assert(created.options.decorations === false && created.options.resizable === true, 'with no frame, and resizable');
    assert(created.options.title === 'Untitled Game · Audience', `it's titled after the game, like the page inside (${created.options.title})`);
    // The desktop app's audience window connects over the channel and may play sound without a click.
    const aud = watch(await context.newPage(), 'desktop audience');
    await aud.goto(httpUrl + '#audience');
    // Pre-game: a "Starting soon" card until the host starts.
    await aud.locator('.soon-text').waitFor();
    await page.waitForTimeout(300);
    assert((await aud.locator('.activate').count()) === 0, 'desktop app: no "click once" banner in the audience window');
    assert((await page.getByText('Click the audience window once').count()) === 0, 'desktop app: the host gets no "click the audience window" warning');
    const fixOffListeners = async (p) => (await calls(p, 'plugin:event|listen')).filter((a) => a.event === 'audio-fix-off').length;
    assert(
      (await fixOffListeners(page)) === 1 && (await fixOffListeners(aud)) === 0,
      'only the host window listens for the fix being switched off from outside',
    );

    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    const help = dialog(page);
    assert((await help.getByRole('alert').filter({ hasText: 'running as administrator' }).count()) === 1, 'the help repeats the administrator warning');
    const sections = await help.locator('summary').allInnerTexts();
    assert(sections.includes('Discord on Windows') && !sections.includes('Mac') && !sections.includes('Linux'), 'desktop app: Windows help only');
    assert(
      (await help.getByText('Share Your Screen › Applications › "Untitled Game · Audience"').count()) === 1,
      'the Discord steps name the audience window by its real title',
    );
    const fix = help.getByRole('checkbox', { name: /Discord audio fix/ });
    assert(await fix.isChecked(), 'the Discord audio fix shows as on');
    assert((await help.getByText('(on by default)').count()) === 1, 'it says it is on by default');
    assert(
      (await help.locator('code', { hasText: '--no-audio-fix' }).count()) === 1 &&
        (await help.locator('code', { hasText: 'discord-audio-fix-off' }).count()) === 1,
      'the help says how to switch the fix off from outside the app',
    );
    assert(
      (await help.getByText(/didn't start this time|crashed/).count()) === 0 &&
        (await help.getByRole('button', { name: /Restart now|Try it again/ }).count()) === 0,
      'running as saved: no fix trouble and no restart offered',
    );
    await fix.uncheck();
    await help.getByText('Restart Brainrot Games Maker to turn it off.').waitFor();
    assert(JSON.stringify(await calls(page, 'set_audio_fix')) === JSON.stringify([{ on: false }]), 'switching it off saves the setting');
    await fix.check();
    await help.getByText(/Restart Brainrot Games Maker to turn it/).waitFor({ state: 'detached' });
    assert(true, 'switching it back needs no restart');
    await fix.uncheck();
    await help.getByRole('button', { name: '↻ Restart now' }).click();
    await help.locator('.ia').getByRole('button', { name: 'Cancel' }).click();
    assert(
      (await calls(page, 'restart_app')).length === 0 && (await help.getByRole('button', { name: '↻ Restart now' }).count()) === 1,
      'Restart now asks first, in the help (Cancel: no restart)',
    );
    await restartVia(help, '↻ Restart now');
    await page.waitForFunction(() => window.__calls.some(([c]) => c === 'restart_app'), null, { timeout: 5000 });
    assert(true, 'Restart now restarts the app (after asking)');
    if (shots) await page.screenshot({ path: `${shots}/audio-desktop.png` });
    await context.close();
  }
  {
    // Switched off, and running without it.
    const context = await desktopContext({ fix: false });
    const page = watch(await context.newPage(), 'desktop (no fix)');
    await toPregame(page, httpUrl);
    assert((await page.getByText('running as administrator').count()) === 0, 'no administrator warning when started normally');
    assert((await fixWarning(page, 'Discord audio fix').count()) === 0, 'switched off by the host: no fix warning');
    const created = await createdAudience(page, /Separate audience window/);
    assert(!('additionalBrowserArgs' in created), 'with the fix off, the fallback window keeps the default switches');
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    const help = dialog(page);
    const fix = help.getByRole('checkbox', { name: /Discord audio fix/ });
    assert(!(await fix.isChecked()), 'with the setting off, the Discord audio fix box is unticked');
    await fix.check();
    await help.getByText('Restart Brainrot Games Maker to turn it on.').waitFor();
    assert((await help.getByRole('button', { name: '↻ Restart now' }).count()) === 1, 'switching it on asks for a restart, with a Restart now button');
    assert(JSON.stringify(await calls(page, 'set_audio_fix')) === JSON.stringify([{ on: true }]), 'switching it on saves the setting');
    await fix.uncheck();
    await help.getByText(/Restart Brainrot Games Maker to turn it/).waitFor({ state: 'detached' });
    assert(
      JSON.stringify(await calls(page, 'set_audio_fix')) === JSON.stringify([{ on: true }, { on: false }]),
      'switching it back off is saved and needs no restart',
    );
    // A setting that couldn't be saved: the box goes back to what still applies, with no restart offered.
    await failOnce(page, 'set_audio_fix', "Couldn't save the setting: access denied");
    await fix.click();
    await help.getByText("Couldn't save the setting: access denied").waitFor();
    assert(
      !(await fix.isChecked()) && (await help.getByText(/Restart Brainrot Games Maker to turn it/).count()) === 0,
      'a failed save unticks the box again, with no restart prompt',
    );
    await context.close();
  }
  {
    // Switched off, but WebView2 wouldn't start without the switches this time (the previous copy still held its data
    // folder), so the app runs with them.
    const context = await desktopContext({ fix: false, active: true });
    const page = watch(await context.newPage(), 'desktop (off, running with it)');
    await toPregame(page, httpUrl);
    assert((await fixWarning(page, 'Discord audio fix').count()) === 0, 'no fix warning: the sound still reaches Discord');
    const created = await createdAudience(page, /Separate audience window/);
    assert(created.additionalBrowserArgs === ARGS, 'running with the switches: the fallback audience window gets them too');
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    const help = dialog(page);
    assert(!(await help.getByRole('checkbox', { name: /Discord audio fix/ }).isChecked()), 'the box shows the saved setting (off)');
    assert(
      (await help.getByText('Restart Brainrot Games Maker to turn it off.').count()) === 1 &&
        (await help.getByRole('button', { name: '↻ Restart now' }).count()) === 1,
      'it offers the restart that turns it off',
    );
    await context.close();
  }
  {
    // Switched on (the default), but WebView2 wouldn't start with it this time (the previous copy's WebView2 processes
    // were still closing): the app runs without it, warns the host and offers a restart.
    const context = await desktopContext({ fix: true, failed: true });
    const page = watch(await context.newPage(), 'desktop (fix failed)');
    await toPregame(page, httpUrl);
    assert((await fixWarning(page, FAILED_WARNING).count()) === 1, 'the pre-game screen warns that the fix didn’t start');
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    const warning = fixWarning(hostPanelIn(page), FAILED_WARNING);
    await warning.waitFor();
    assert((await dialog(page).count()) === 0, 'the host panel warns too, without opening 🔊 Sound');
    assert((await warning.getByText('Restart Brainrot Games Maker to try again').count()) === 1, 'the warning says a restart should bring it back');
    const created = await createdAudience(page, /^📺 Audience$/);
    assert(!('additionalBrowserArgs' in created), 'running without the switches: the fallback audience window keeps the defaults');
    await warning.getByRole('button', { name: '🔊 Help' }).click();
    const help = dialog(page);
    await help.waitFor();
    assert(true, "the warning's Help button opens 🔊 Sound");
    const fix = help.getByRole('checkbox', { name: /Discord audio fix/ });
    assert(await fix.isChecked(), 'the fix still shows as switched on');
    assert(
      (await help.getByText("The fix didn't start this time").count()) === 1 && (await help.getByText('probably still closing').count()) === 1,
      'the help says it didn’t start this time, and why',
    );
    assert((await help.getByRole('button', { name: '↻ Restart now' }).count()) === 1, 'it offers a restart');
    await fix.uncheck();
    await help.getByText("The fix didn't start this time").waitFor({ state: 'detached' });
    assert(
      (await help.getByText(/Restart Brainrot Games Maker to turn it/).count()) === 0 &&
        (await help.getByRole('button', { name: '↻ Restart now' }).count()) === 0,
      'unticking it hides the failed text, with no restart needed (the app already runs without it)',
    );
    assert((await warning.count()) === 0, 'and the host warning goes away');
    await fix.check();
    await help.getByText("The fix didn't start this time").waitFor();
    assert((await warning.count()) === 1, 'ticking it again brings both back');
    assert(JSON.stringify(await calls(page, 'set_audio_fix')) === JSON.stringify([{ on: false }, { on: true }]), 'both changes are saved');
    await restartVia(help, '↻ Restart now');
    await called(page, 'restart_app');
    assert(true, 'Restart now restarts the app');
    if (shots) await page.screenshot({ path: `${shots}/audio-fix-failed.png` });
    await context.close();
  }
  {
    // Switched on, but WebView2 crashed with it: this run is without it, and the host can try it again.
    const context = await desktopContext({ fix: true, crashed: true });
    const page = watch(await context.newPage(), 'desktop (fix crashed)');
    await toPregame(page, httpUrl);
    const warning = fixWarning(page, CRASHED_WARNING);
    assert((await warning.count()) === 1, 'the host is told the fix is off for this run because WebView2 crashed with it');
    assert((await fixWarning(page, FAILED_WARNING).count()) === 0, 'not as a failed start');
    const created = await createdAudience(page, /Separate audience window/);
    assert(!('additionalBrowserArgs' in created), 'running without the switches: the fallback audience window keeps the defaults');
    await warning.getByRole('button', { name: '🔊 Help' }).click();
    const help = dialog(page);
    await help.waitFor();
    assert(await help.getByRole('checkbox', { name: /Discord audio fix/ }).isChecked(), 'the fix still shows as switched on');
    assert((await help.getByText(CRASHED_WARNING).count()) === 1, 'the help says so too');
    assert(
      (await help.getByText(/Restart Brainrot Games Maker to turn it/).count()) === 0,
      'it doesn’t offer a plain restart (that would start without it again)',
    );
    // A try that fails (the crash note couldn't be removed) says why, and the button works again.
    await failOnce(page, 'retry_audio_fix', "Couldn't save the setting: access denied");
    await restartVia(help, '↻ Try it again');
    await help.getByText("Couldn't save the setting: access denied").waitFor();
    assert(
      (await calls(page, 'retry_audio_fix')).length === 0 && (await help.getByRole('button', { name: '↻ Try it again' }).isEnabled()),
      'a failed try says why and can be repeated',
    );
    await help.getByRole('button', { name: 'Close' }).click();
    await restartVia(warning, '↻ Try it again');
    await called(page, 'retry_audio_fix');
    assert(true, "the host warning's Try it again restarts with the fix (retry_audio_fix)");
    await context.close();
  }

  {
    // Opened again with --no-audio-fix while this run is without the fix (here: after a crash). The native side saved it
    // as off and needs no restart: the page's warnings and 🔊 Test the sound follow the saved setting.
    const context = await desktopContext({ fix: true, crashed: true });
    const page = watch(await context.newPage(), 'desktop (switched off from outside)');
    await toPregame(page, httpUrl);
    await fixWarning(page, CRASHED_WARNING).waitFor();
    assert((await emit(page, 'audio-fix-off', false)) === 1, 'the host page listens for the fix being switched off from outside');
    await fixWarning(page, CRASHED_WARNING).waitFor({ state: 'detached' });
    assert(true, 'the crash warning goes away');
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    const help = dialog(page);
    assert(!(await help.getByRole('checkbox', { name: /Discord audio fix/ }).isChecked()), 'the box shows it as off');
    assert(
      (await help.getByText(/crashed|Restart Brainrot Games Maker to turn it/).count()) === 0 &&
        (await help.getByRole('button', { name: /Try it again|Restart now|Restarting/ }).count()) === 0,
      'no Try it again (it would start without the fix), and no restart needed',
    );
    assert((await calls(page, 'set_audio_fix')).length === 0 && (await calls(page, 'retry_audio_fix')).length === 0, 'the page saves nothing itself');
    await context.close();
  }
  {
    // The same while this run uses the fix: the native side restarts the app without it after a moment.
    const context = await desktopContext({ fix: true, active: true });
    const page = watch(await context.newPage(), 'desktop (switched off from outside, restarting)');
    await toPregame(page, httpUrl);
    await emit(page, 'audio-fix-off', true);
    await page.getByRole('button', { name: '🔊 Test the sound…' }).click();
    const help = dialog(page);
    await help.getByText('Restart Brainrot Games Maker to turn it off.').waitFor();
    assert(!(await help.getByRole('checkbox', { name: /Discord audio fix/ }).isChecked()), 'the box shows it as off');
    const restarting = help.getByRole('button', { name: 'Restarting…' });
    assert((await restarting.count()) === 1 && (await restarting.isDisabled()), 'the page shows the restart under way');
    assert((await calls(page, 'restart_app')).length === 0, 'the native side restarts by itself (the page may be blank)');
    await context.close();
  }

  {
    // Where the desktop app keeps its data: a line on the first screen (not a notice under the header), and ℹ About
    // with buttons to open the folders.
    const context = await desktopContext({ fix: true, active: true });
    const page = watch(await context.newPage(), 'desktop (data folders)');
    await page.goto(httpUrl);
    const line = page.locator('.first-round p', { hasText: 'saves your autosave and media in a folder on this PC' });
    await line.waitFor();
    assert(
      (await page.locator('.data-notice').count()) === 0,
      'first start: the first screen says the app saves data in a folder on this PC, and no notice does',
    );
    await line.getByRole('button', { name: 'ℹ See where' }).click();
    const about = page.getByRole('dialog', { name: 'About Brainrot Games Maker' });
    await about.getByText('C:\\Users\\Host\\AppData\\Local\\com.brainrotgames.maker').waitFor();
    assert((await about.getByText('Windows desktop app').count()) === 1, 'About shows the version and that this is the desktop app');
    assert(
      (await about.getByRole('link', { name: /GitHub/ }).getAttribute('href')) === 'https://github.com/vampiricwulf/Brainrot-Game-Maker',
      'About links to the GitHub repo',
    );
    await about.getByRole('link', { name: /GitHub/ }).click();
    await called(page, 'open_link');
    assert(
      (await calls(page, 'open_link'))[0].url === 'https://github.com/vampiricwulf/Brainrot-Game-Maker' && context.pages().length === 1,
      "the repo link opens in the default browser (the app's open_link), not in an app window",
    );
    assert(
      (await about.getByRole('button', { name: /^Open folder:/ }).count()) === 2 && (await about.getByText('Not made yet: it’s only made').count()) === 1,
      "only folders that exist get Open folder (the settings folder isn't made until needed; the saves folder is made when opened)",
    );
    assert((await about.innerText()).includes('C:\\Games\\BrainrotSaves'), 'About shows where saves go (BrainrotSaves next to the app)');
    await about.getByRole('button', { name: 'Open folder: game data and media' }).click();
    await called(page, 'open_data_folder');
    assert(JSON.stringify(await calls(page, 'open_data_folder')) === JSON.stringify([{ which: 'data' }]), 'Open folder asks the app to show the data folder');
    await page.keyboard.press('Escape');
    assert((await about.count()) === 0 && (await line.count()) === 1, 'Esc closes About; the first screen keeps its line');
    // Save goes to BrainrotSaves next to the app (not a download), as raw bytes with the file name.
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await nameGame(page);
    await called(page, 'save_file');
    const saveCall = (await calls(page, 'save_file'))[0];
    assert(
      saveCall.name === 'Untitled-Game.brainrot' && saveCall.bytes > 0 && saveCall.mode === 'backup',
      `Save sends the pack to the app, replacing the game's last save with a backup kept (${JSON.stringify(saveCall)})`,
    );
    await toastsIn(page, { hasText: 'Saved to C:\\Games\\BrainrotSaves\\Untitled-Game.brainrot' }).waitFor();
    assert(true, 'and says where it went');
    // ⚙ Settings: Save makes a new file each time instead (Game (2).brainrot…).
    await page.getByRole('button', { name: /^More:/ }).click();
    await page.getByRole('menuitem', { name: '⚙ Settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await settings.getByText('Save replaces the game’s last save').click();
    assert((await settings.getByLabel('Autosaves to keep').inputValue()) === '3', 'three autosaves are kept by default');
    await settings.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.waitForFunction(() => window.__calls.filter((c) => c[0] === 'save_file').length === 2);
    assert((await calls(page, 'save_file'))[1].mode === 'new', 'with the setting off, Save makes a new file');
    await page.reload();
    await page.getByRole('button', { name: '▶ Play' }).waitFor();
    assert((await page.locator('.data-notice').filter({ hasText: 'folder on this PC' }).count()) === 0, 'nor after a reload: it was never a notice');
    await context.close();
  }

  {
    // The first start after the rename: the app moved Jeopardy Builder's folders and says so once.
    const context = await desktopContext({ fix: true, active: true, moved: true });
    const page = watch(await context.newPage(), 'desktop (moved from Jeopardy Builder)');
    await page.goto(httpUrl);
    const notice = page.getByRole('status').filter({ hasText: 'Jeopardy Builder is now Brainrot Games Maker' });
    await notice.waitFor();
    const gotIt = notice.getByRole('button', { name: 'Got it' });
    assert(
      (await gotIt.innerText()) === '✕' && (await gotIt.getAttribute('title')) === "Got it: don't show this again",
      'after the move, a notice says the data was moved to the new folder, its ✕ (Got it) at the end',
    );
    await notice.getByRole('button', { name: 'ℹ See where' }).click();
    const about = page.getByRole('dialog', { name: 'About Brainrot Games Maker' });
    const leftover = about.getByRole('note');
    await leftover.getByText('com.jeopardybuilder.brainrot').waitFor();
    assert((await leftover.getByText('Left over from Jeopardy Builder').count()) === 1, 'About lists an old folder that could not be moved');
    await leftover.getByRole('button', { name: 'Open folder: old game data' }).click();
    await called(page, 'open_data_folder');
    assert(JSON.stringify(await calls(page, 'open_data_folder')) === JSON.stringify([{ which: 'old-data' }]), 'its Open folder shows the old folder');
    await page.keyboard.press('Escape');
    assert((await notice.count()) === 0, 'the notice is gone once seen');
    await context.close();
  }

  // ---------- 5. A round intro (and a dice roll) whose online link stopped working: its preview says so, and the built-in sound plays ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(() => {
      window.__plays = [];
      const real = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.__plays.push(this.src);
        return real.call(this);
      };
    });
    // A host that lets the page play its files but not keep a copy (like files.catbox.moe), until the file is gone (404).
    let gone = false;
    await context.route(/^https?:\/\//, (r) => r.abort());
    await context.route('https://files.catbox.moe/**', (r) =>
      gone
        ? r.fulfill({ status: 404, contentType: 'text/plain', headers: { 'Cache-Control': 'no-store' }, body: 'Not found' })
        : r.fulfill({
            status: 200,
            contentType: 'audio/wav',
            headers: { 'Access-Control-Allow-Origin': 'https://catbox.moe', 'Cache-Control': 'no-store' },
            body: wav(2),
          }),
    );
    const page = watch(await context.newPage(), 'dead link');
    await page.goto(fileUrl);
    await addClassicRounds(page);
    await page.getByRole('button', { name: '🔊 Sounds' }).click();
    await page.getByRole('button', { name: 'Choose file for Round intro' }).click();
    await page.locator('.picker').getByLabel('Paste a link').fill('https://files.catbox.moe/intro.wav');
    await page.locator('.picker').getByLabel('Paste a link').press('Enter');
    await page.locator('.sound', { hasText: 'Round intro' }).getByText('🔊 intro.wav').waitFor();
    // The dice too (their sound goes with the roll on screen, not through the stream's list of cues).
    await page.getByRole('button', { name: 'Choose file for Dice roll' }).click();
    await page.locator('.picker').getByLabel('Paste a link').fill('https://files.catbox.moe/dice.wav');
    await page.locator('.picker').getByLabel('Paste a link').press('Enter');
    await page.locator('.sound', { hasText: 'Dice roll' }).getByText('🔊 dice.wav').waitFor();
    // (For 5b: this game, its links and all.)
    const [exported] = await Promise.all([
      page.waitForEvent('download'),
      page
        .getByRole('button', { name: /^More:/ })
        .click()
        .then(() => page.getByRole('menuitem', { name: /Export JSON/ }).click()),
    ]);
    const deadLinkGame = JSON.parse(readFileSync(await exported.path(), 'utf8'));
    gone = true;
    const preview = page.getByRole('button', { name: 'Preview Round intro' });
    await preview.click();
    await toastsIn(page, { hasText: "“intro.wav” didn't play: its file or link may no longer work" }).waitFor();
    assert((await preview.getAttribute('aria-pressed')) === 'false', 'a sound whose link stopped working says so when previewed (and its ▶ comes back)');
    await playWithPlayers(page, 2);
    await page.evaluate(() => (window.__plays = []));
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.waitForFunction(() => window.__plays.some((s) => s.endsWith('#roundIntro')));
    assert(
      (await page.evaluate(() => window.__plays)).includes('https://files.catbox.moe/intro.wav'),
      'at Start the round intro tries its link, and once that fails the built-in sound plays in its place',
    );
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    // (D puts the dice up ready, D again rolls them.)
    await page.keyboard.press('d');
    await page.locator('[data-tool-controls] [data-step]', { hasText: 'Roll!' }).waitFor();
    await page.keyboard.press('d');
    await page.waitForFunction(() => window.__plays.some((s) => s.endsWith('#dice')));
    const plays = await page.evaluate(() => window.__plays);
    const tried = plays.indexOf('https://files.catbox.moe/dice.wav');
    assert(
      tried !== -1 && tried < plays.findIndex((s) => s.endsWith('#dice')),
      'a dice roll tries its sound’s link, and once that fails the built-in dice sound plays',
    );
    await context.close();

    // ---------- 5b. A link the site says has expired: its row says so (not "missing"), and 🔗 Find file… stores the file in its place ----------
    const ref = deadLinkGame.media.find((m) => m.name === 'intro.wav');
    ref.expiresAt = Date.now() - 60_000;
    const fresh = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const b = watch(await fresh.newPage(), 'expired link');
    await b.goto(fileUrl);
    await openGameFile(b, { name: 'Expired link.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(deadLinkGame)) });
    await b.getByRole('button', { name: '🔊 Sounds' }).click();
    const row = b.locator('.sound', { hasText: 'Round intro' });
    await row.getByText('⚠ intro.wav’s link expired: plays the built-in sound (add the file again)').waitFor();
    const [fc] = await Promise.all([b.waitForEvent('filechooser'), row.getByRole('button', { name: '🔗 Find file…' }).click()]);
    await fc.setFiles({ name: 'intro.wav', mimeType: 'audio/wav', buffer: wav(2) });
    await row.locator('.file', { hasText: '🔊 intro.wav' }).waitFor();
    assert((await row.locator('.missing').count()) === 0, 'an expired link’s row says its link expired, and 🔗 Find file… puts the file in the link’s place');
    await fresh.close();
  }

  /** Whether the intro's own file (not a built-in sound, whose link ends in #its-name) is playing in this window. */
  const introPlaying = (want) =>
    [...document.querySelectorAll('audio')].some((a) => a.src.startsWith('blob:') && !a.src.includes('#') && !a.paused && !a.ended) === want;

  // ---------- 6. A long round intro (a theme song) stops when a tile opens: it doesn't play on under the clues ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(() => {
      window.__plays = [];
      const real = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.__plays.push(this.src);
        return real.call(this);
      };
    });
    const page = watch(await context.newPage(), 'long intro');
    await toPregame(page, fileUrl, { introSound: true, introSeconds: 30 });
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.waitForFunction(introPlaying, true);
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    assert(await page.evaluate(introPlaying, true), 'a 30 s round intro plays on over the board once the title card is skipped');
    // Points given on the board before the first tile: their sound plays over the intro, which still stops at the tile.
    await page.keyboard.press('1');
    await awardRowIn(page).getByLabel('Amount').fill('100');
    await awardRowIn(page).getByLabel('Amount').press('Enter');
    await page.waitForFunction(() => window.__plays.some((s) => s.endsWith('#right')));
    assert(await page.evaluate(introPlaying, true), 'points given on the board play their sound, and the intro goes on');
    await boardTilesIn(boardIn(page)).first().click();
    await page.waitForFunction(() => window.__plays.some((s) => s.endsWith('#tileOpen')));
    assert(await page.evaluate(introPlaying, false), 'opening a tile stops it (the tile-open sound plays on its own)');
    await context.close();
  }

  // ---------- 6b. The Final's think music over the question's own clip: 🔇 Stop sounds stops both ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = watch(await context.newPage(), 'think music');
    // The think music is 30 s long, the question's own sound (it plays by itself) 20 s.
    const files = { m_think: wav(30), m_clip: wav(20) };
    const game = classicGame({
      media: [audioRef('m_think', 'think.wav', files.m_think), audioRef('m_clip', 'clip.wav', files.m_clip)],
      audio: { finalThink: 'm_think' },
      finalQuestion: [soundEl('m_clip', true)],
    });
    const pack = resultsPath('audio-think-clip.brainrot');
    writeFileSync(pack, await packGame(game, files));
    await page.goto(fileUrl);
    await openGameFile(page, pack);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
    await page.getByRole('button', { name: 'Next: Final Jeopardy! ▶' }).click();
    await page.waitForTimeout(450);
    await confirmStrip(page).getByRole('button', { name: 'Next: Final Jeopardy! ▶' }).click();
    await page.getByRole('button', { name: 'Start the round ▶' }).click();
    const wagers = finalControlsIn(page).locator('.wagers input[data-wager]');
    await wagers.first().waitFor();
    for (let i = 0; i < (await wagers.count()); i++) await wagers.nth(i).fill('0');
    await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Show question ▶'));
    await mainButton(page).click();
    await page.waitForFunction(lengthPlaying, [30, true]);
    await page.waitForFunction(lengthPlaying, [20, true]);
    await playingRow(page, '🎵 Think music').waitFor();
    const stop = page.getByRole('button', { name: '🔇 Stop sounds' });
    const shown = await stop.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false,
    );
    assert(shown, 'the Final’s question: 🔇 Stop sounds is there while its think music plays (a “🎵 Think music” row too)');
    await stop.click();
    await page.waitForFunction(lengthPlaying, [30, false]);
    await page.waitForFunction(lengthPlaying, [20, false]);
    await stop.waitFor({ state: 'detached' });
    assert(true, 'and it stops the think music and pauses the question’s own clip too, then goes away');
    await context.close();
  }

  // ---------- 7. 🔇 Stop sounds stops a round intro that goes on (an RPG or slides round has no tile to stop it) ----------
  // (Up to 1280px wide it shows as 🔇, beside 🤫 Cards in full, so the board's tools row keeps one line.)
  {
    const context = await browser.newContext({ viewport: { width: 1260, height: 720 } });
    const page = watch(await context.newPage(), 'stop sounds');
    await toPregame(page, fileUrl, { introSound: true, introSeconds: 30 });
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.waitForFunction(introPlaying, true);
    const stop = page.getByRole('button', { name: '🔇 Stop sounds' });
    await stop.waitFor();
    const widths = await Promise.all(
      [stop, page.getByRole('button', { name: '🤫 Cards', exact: true })].map(async (b) => Math.round((await b.boundingBox()).width)),
    );
    assert(widths[0] < 60 && widths[1] > 60, `1260px wide: 🔇 Stop sounds shows as 🔇 (still named in full), 🤫 Cards in full (${widths.join(' / ')}px wide)`);
    // (Shown as 🔇 or 🎭 alone, a tools button's tooltip still starts with its name.)
    const tips = await Promise.all(
      ['🔇 Stop sounds', '🤫 Cards', '🎭 Deal…'].map((name) => hostPanelIn(page).getByRole('button', { name, exact: true }).getAttribute('title')),
    );
    assert(
      tips.every((t, i) => t.startsWith(['🔇 Stop sounds (Shift+M): ', '🤫 Cards: ', '🎭 Deal…: '][i])),
      `the tools row’s tooltips name each button first (${tips.join(' | ')})`,
    );
    await stop.click();
    await page.waitForFunction(introPlaying, false);
    await stop.waitFor({ state: 'detached' });
    assert(true, 'the host panel’s 🔇 Stop sounds (there while a round intro may play) stops it, and then goes away');
    await context.close();
  }

  // ---------- 8. RPG music the browser blocked: the host is told, and it starts on the click that allows sound ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.route('https://files.catbox.moe/**', (r) =>
      r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'Cache-Control': 'no-store' }, body: wav(4) }),
    );
    await context.addInitScript(() => {
      if (location.hash !== '#audience') return;
      // As in 2.: sound is blocked there until the window is clicked. Each play() of the music is noted.
      let clicked = false;
      addEventListener('pointerdown', () => (clicked = true), true);
      Object.defineProperty(navigator, 'userActivation', { get: () => ({ hasBeenActive: clicked, isActive: false }) });
      const real = HTMLMediaElement.prototype.play;
      window.__music = [];
      HTMLMediaElement.prototype.play = function () {
        if (this.src.endsWith('/music.wav') && !window.__music.includes(this)) window.__music.push(this);
        if (!clicked && !this.muted) return Promise.reject(new DOMException('play() needs a click first', 'NotAllowedError'));
        return real.call(this);
      };
    });
    const slide = (color) => ({ background: { color }, elements: [] });
    const screen = (id, col) => ({ id, name: `Field ${col}`, col, row: 0, slide: slide(col ? '#234' : '#432') });
    const game = {
      id: 'g_music',
      version: 2,
      title: 'Music',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: true,
        defaultTimerSeconds: null,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: false,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
        maxPlayers: 8,
      },
      players: [
        { id: 'p1', name: 'Ann', color: '#e6194b' },
        { id: 'p2', name: 'Bob', color: '#3cb44b' },
      ],
      rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
      // (No round-intro sound: the music is the only sound the window blocks.)
      media: [{ id: 'm_music', name: 'music.wav', mime: 'audio/wav', size: 0, kind: 'audio', url: 'https://files.catbox.moe/music.wav' }],
      audio: {},
      soundsOff: { roundIntro: true },
      wheels: [],
      dice: [],
      theme: {},
      statFields: [],
      items: [],
      worlds: [
        {
          id: 'w1',
          name: 'World',
          maps: [
            {
              id: 'm_main',
              name: 'Overworld',
              cols: 2,
              rows: 1,
              screens: [screen('s_0', 0), screen('s_1', 1)],
              visibility: 'full',
              showExits: true,
              revealNeighbors: true,
              diagonals: false,
              wrap: false,
              transition: 'cut',
              music: 'm_music',
            },
          ],
        },
      ],
    };
    const page = watch(await context.newPage(), 'rpg music');
    await page.goto(fileUrl);
    await openGameFile(page, { name: 'Music.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(game)) });
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
    const [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    watch(aud, 'rpg music audience');
    await aud.getByText('🔊 Click to enable sound').waitFor();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.locator('.rh').waitFor();
    await page.getByText('The audience window blocked a sound').waitFor();
    assert(
      (await aud.evaluate(() => window.__music.length)) === 1 && (await aud.evaluate(() => window.__music[0].paused)),
      'RPG music the audience window blocks is reported to the host',
    );
    await aud.locator('.aud').click({ position: { x: 40, y: 40 } });
    await page.getByText(/Click the audience window once|blocked a sound/).waitFor({ state: 'detached' });
    await aud.waitForFunction(() => window.__music.length === 1 && !window.__music[0].paused);
    assert(true, 'the click that lets the audience window play sound starts that music (no new screen needed)');
    // Under ⬛ Cover (K) the music waits, and goes on after (viewers heard it under “Be right back”).
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor();
    await aud.waitForFunction(() => window.__music.length === 1 && window.__music[0].paused);
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor({ state: 'detached' });
    await aud.waitForFunction(() => window.__music.length === 1 && !window.__music[0].paused);
    assert(true, 'under ⬛ Cover (K) the RPG music waits, and goes on after');
    await context.close();
  }

  // ---------- 9. Two Finals back to back: the second one's title card plays the round intro too ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(() => {
      window.__plays = [];
      const real = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.__plays.push(this.src);
        return real.call(this);
      };
    });
    const page = watch(await context.newPage(), 'two finals');
    await page.goto(fileUrl);
    await addClassicRounds(page);
    await page.getByRole('button', { name: '＋ Add round' }).click();
    await page.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
    await playWithPlayers(page, 2);
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await boardTilesIn(boardIn(page)).first().waitFor();
    const introPlayed = () => window.__plays.some((s) => s.endsWith('#roundIntro'));
    await page.evaluate(() => (window.__plays = []));
    await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
    await page.getByRole('button', { name: 'Next: Final Jeopardy! ▶' }).click();
    await page.waitForTimeout(450);
    await confirmStrip(page).getByRole('button', { name: 'Next: Final Jeopardy! ▶' }).click();
    await page.locator('.title-card .round-name').filter({ hasText: 'Final Jeopardy!' }).waitFor();
    await page.waitForFunction(introPlayed);
    await page.getByRole('button', { name: 'Start the round ▶' }).click();
    // Nobody plays the first one: its main button goes straight on to the second.
    for (const name of ['Player 1', 'Player 2']) await finalControlsIn(page).locator('.wagers .wrow', { hasText: name }).locator('input[data-plays]').uncheck();
    await page.evaluate(() => (window.__plays = []));
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'Next: Final round 2 ▶' }).click();
    await page.locator('.title-card .round-name').filter({ hasText: 'Final round 2' }).waitFor();
    await page.waitForFunction(introPlayed);
    assert(true, 'a Final straight after another Final plays the round intro with its title card, as every other round does');
    await context.close();
  }

  // ---------- 10. Playing now: a button's long sound gets a row (never its file's name); a short one doesn't ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = watch(await context.newPage(), 'playing now');
    const files = { m_long: wav(10), m_short: wav(2) };
    const game = rpgSoundGame({
      media: [audioRef('m_long', 'long-qzv.wav', files.m_long), audioRef('m_short', 'short-qzv.wav', files.m_short)],
      actions: [
        { id: 'a_long', do: 'sound', media: 'm_long' },
        { id: 'a_short', do: 'sound', media: 'm_short' },
      ],
    });
    const pack = resultsPath('audio-playing-now.brainrot');
    writeFileSync(pack, await packGame(game, files));
    await page.goto(fileUrl);
    await openGameFile(page, pack);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.locator('.rh').waitFor();
    await page.locator('.rpg .hit[data-object="el_radio"]').click();
    const card = page.getByRole('dialog', { name: 'Object: Radio' });
    await card.waitFor();
    // (One window: its buttons never name the files either.)
    const plays = card.getByRole('button', { name: /^Play (a sound|long-qzv\.wav|short-qzv\.wav)$/ });
    /** The <audio> playing a file `secs` long, as the page has it (the one window plays the game's sound). */
    const cueAudio = (secs) =>
      page.evaluate((s) => {
        const a = [...document.querySelectorAll('audio')].find((x) => Math.abs(x.duration - s) < 0.5);
        return a ? { paused: a.paused, time: a.currentTime } : null;
      }, secs);
    await plays.nth(0).click();
    const row = playingRow(page, '🔊 Sound');
    await row.waitFor();
    const words = await playingNow(page).innerText();
    assert(!/qzv|\.wav|long|short/i.test(words), `a 10 s 🔊 Play a sound: a “🔊 Sound” row in Playing now, naming no file (${words.replace(/\s+/g, ' ')})`);
    assert(
      (await row.getByRole('button', { name: 'Pause' }).count()) === 1 &&
        (await row.getByRole('slider', { name: 'Volume' }).count()) === 1 &&
        (await row.getByRole('button', { name: 'Stop' }).count()) === 1 &&
        (await row.getByRole('slider', { name: 'Seek' }).count()) === 0 &&
        (await row.getByRole('button', { name: 'Mute' }).count()) === 0,
      'its row has ⏸, volume and ■ only (no seek, no mute, no loop)',
    );
    await row.getByRole('button', { name: 'Pause' }).click();
    await row.getByRole('button', { name: 'Play' }).waitFor();
    assert((await cueAudio(10))?.paused === true, '⏸ pauses it (it stays in the list, ▶ to go on)');
    await row.getByRole('button', { name: 'Stop' }).click();
    await row.waitFor({ state: 'detached' });
    assert((await cueAudio(10)) === null, '■ ends it: the row goes, and so does the sound');
    await plays.nth(1).click();
    await page.waitForFunction(() => [...document.querySelectorAll('audio')].some((x) => Math.abs(x.duration - 2) < 0.5));
    await page.waitForTimeout(300);
    assert((await playingNow(page).count()) === 0, 'a 2 s 🔊 Play a sound gets no row (short sounds never do)');
    await context.close();
  }

  // ---------- 11. Playing now, two windows: the RPG music's row (⏸, volume, ■), kept across the audience window reopening ----------
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    // The music's elements (made in code, never on the page) in the audience window, by their play().
    await context.addInitScript(() => {
      if (location.hash !== '#audience') return;
      window.__music = [];
      const real = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (!this.isConnected && !window.__music.includes(this)) window.__music.push(this);
        return real.call(this);
      };
    });
    const page = watch(await context.newPage(), 'rpg music row');
    // Field 0's own song is 30 s long, the map's music (Field 1 has none of its own) 20 s.
    const files = { m_song: wav(30), m_map: wav(20) };
    const game = rpgSoundGame({
      media: [audioRef('m_song', 'song-qzv.wav', files.m_song), audioRef('m_map', 'map-qzv.wav', files.m_map)],
      screenMusic: 'm_song',
      music: 'm_map',
    });
    const pack = resultsPath('audio-music-row.brainrot');
    writeFileSync(pack, await packGame(game, files));
    await page.goto(fileUrl);
    await openGameFile(page, pack);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
    let [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    watch(aud, 'rpg music row audience');
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.locator('.rh').waitFor();
    /** In an audience window: the track `secs` long is playing (and how loud), or not. */
    const track = (w, secs) =>
      w.evaluate((s) => {
        const on = window.__music.find((x) => Math.abs(x.duration - s) < 0.5 && !x.paused);
        return { playing: !!on, volume: on ? on.volume : null };
      }, secs);
    const playingIn = (w, secs, want = true) =>
      w.waitForFunction(([s, on]) => window.__music.some((x) => Math.abs(x.duration - s) < 0.5 && !x.paused) === on, [secs, want]);
    const off = () => page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
    await playingIn(aud, 30);
    const row = playingRow(page, '🎵 Screen music');
    await row.waitFor();
    assert(!/qzv|\.wav|Field/i.test(await playingNow(page).innerText()), 'the screen’s music has a “🎵 Screen music” row, naming no file or screen');
    await row.getByRole('button', { name: 'Pause' }).click();
    await playingIn(aud, 30, false);
    await row.getByRole('button', { name: 'Play' }).waitFor();
    await row.getByRole('slider', { name: 'Volume' }).fill('0.3');
    await off();
    assert(true, '⏸ pauses it in the audience window');
    // Closed and opened again: still paused, at that volume (the host's say is kept with the game's live state).
    await aud.close();
    await page.locator('[data-audience-lost]').waitFor();
    [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Reopen (A)' }).click()]);
    watch(aud, 'rpg music row audience 2');
    await aud.locator('.rpg').waitFor();
    await aud.waitForTimeout(1500);
    assert(!(await track(aud, 30)).playing, 'the audience window closed and opened again: the music is still paused');
    assert(
      (await row.getByRole('button', { name: 'Play' }).count()) === 1 && (await row.getByRole('slider', { name: 'Volume' }).inputValue()) === '0.3',
      'and its row still says so, at the volume the host set',
    );
    await row.getByRole('button', { name: 'Play' }).click();
    await playingIn(aud, 30);
    await aud.waitForTimeout(1300); // (its fade in)
    const loud = (await track(aud, 30)).volume ?? 0;
    assert(Math.abs(loud - 0.3) < 0.02, `▶ plays it again at that volume (${loud.toFixed(2)})`);
    // ⬛ Be right back with it paused: ▶ Back on leaves it paused.
    await row.getByRole('button', { name: 'Pause' }).click();
    await playingIn(aud, 30, false);
    await off();
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor();
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor({ state: 'detached' });
    await aud.waitForTimeout(1000);
    assert(!(await track(aud, 30)).playing, 'paused, then ⬛ Be right back and ▶ Back on: the music is still paused');
    // Paused, ⬛ Be right back, and ▶ under it: it waits for ▶ Back on, then plays.
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor();
    await row.getByRole('button', { name: 'Play' }).click();
    await off();
    await aud.waitForTimeout(1000);
    assert(!(await track(aud, 30)).playing, 'paused, ⬛ Be right back, then ▶ under it: the music still waits');
    await page.keyboard.press('k');
    await aud.locator('.cover').waitFor({ state: 'detached' });
    await playingIn(aud, 30);
    assert(true, 'and ▶ Back on plays it');
    // ■: silent until the party goes where another track plays (and the row goes meanwhile).
    await row.getByRole('button', { name: 'Stop' }).click();
    await playingIn(aud, 30, false);
    await row.waitFor({ state: 'detached' });
    await aud.waitForTimeout(800);
    assert(!(await track(aud, 30)).playing, '■ silences the screen’s music, and its row goes');
    await page.getByRole('group', { name: 'Move the party' }).getByRole('button', { name: 'Go East' }).click();
    await playingIn(aud, 20);
    await playingRow(page, '🎵 Map music').waitFor();
    assert(true, 'the party on a screen with another track (the map’s): it plays as usual, with a “🎵 Map music” row');
    // Shift+M (🔇 Stop sounds) silences it too.
    await off();
    await page.keyboard.press('Shift+M');
    await playingIn(aud, 20, false);
    await playingRow(page, '🎵 Map music').waitFor({ state: 'detached' });
    assert(true, 'Shift+M silences the RPG music (until its track changes)');
    await context.close();
  }

  // ---------- 12. Shift+M stops everything viewers hear: a slide's own clip (paused) and the round intro's music ----------
  // (The intro's music plays on from the board into a slides round, which has no tile to stop it, under the slide's own
  // sound. M still mutes the clip.)
  {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = watch(await context.newPage(), 'stop everything');
    const files = { m_intro: wav(30), m_clip: wav(20) };
    const base = classicGame({
      media: [audioRef('m_intro', 'intro.wav', files.m_intro), audioRef('m_clip', 'clip.wav', files.m_clip)],
      audio: { roundIntro: 'm_intro' },
    });
    const game = {
      ...base,
      rounds: [base.rounds[0], { id: 'r_show', name: 'Show', mode: 'slides', questionSlide: textSlide('sq', 'Listen', [soundEl('m_clip', true)]) }],
    };
    const pack = resultsPath('audio-stop-everything.brainrot');
    writeFileSync(pack, await packGame(game, files));
    await page.goto(fileUrl);
    await openGameFile(page, pack);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await page.waitForFunction(lengthPlaying, [30, true]);
    await playingRow(page, '🎵 Intro music').waitFor();
    await page.getByRole('button', { name: 'Skip intro' }).click();
    await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
    await page.getByRole('button', { name: 'Next: Show ▶' }).click();
    await page.waitForTimeout(450);
    await confirmStrip(page).getByRole('button', { name: 'Next: Show ▶' }).click();
    await page.waitForFunction(lengthPlaying, [20, true]);
    assert(await page.evaluate(lengthPlaying, [30, true]), 'the round intro’s music plays on into a slides round, under the slide’s own sound');
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
    await page.keyboard.press('Shift+M');
    await page.waitForFunction(lengthPlaying, [30, false]);
    await page.waitForFunction(lengthPlaying, [20, false]);
    await page.getByRole('button', { name: '🔇 Stop sounds' }).waitFor({ state: 'detached' });
    await playingRow(page, '🎵 Intro music').waitFor({ state: 'detached' });
    assert(true, 'Shift+M stops the intro’s music and pauses the slide’s own sound (its row stays, paused), and 🔇 Stop sounds goes');
    await page.keyboard.press('m');
    await page.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => Math.abs(a.duration - 20) < 0.5 && a.muted));
    assert(true, 'M still mutes the slide’s sound');
    // ⬛ Be right back pauses the clip (🔇 Stop sounds stays: it waits to go on), and 🔇 under it goes at once.
    await playingNow(page).getByRole('button', { name: 'Play', exact: true }).click();
    await page.waitForFunction(lengthPlaying, [20, true]);
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
    await page.keyboard.press('k');
    await stageBoxIn(page).locator('.cover').waitFor();
    await page.waitForFunction(lengthPlaying, [20, false]);
    const stop = page.getByRole('button', { name: '🔇 Stop sounds' });
    await stop.waitFor();
    await page.keyboard.press('Shift+M');
    await stop.waitFor({ state: 'detached' });
    assert(
      await stageBoxIn(page).locator('.cover').isVisible(),
      'under ⬛ Be right back with the slide’s sound waiting: Shift+M, and 🔇 Stop sounds goes (still covered)',
    );
    await page.keyboard.press('k');
    await stageBoxIn(page).locator('.cover').waitFor({ state: 'detached' });
    await page.waitForTimeout(800);
    assert(await page.evaluate(lengthPlaying, [20, false]), 'and ▶ Back on leaves the slide’s sound paused');
    await context.close();
  }

  assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  console.log('Audio E2E passed.');
} catch (e) {
  await failureShots('audio', browser);
  throw e;
} finally {
  await browser.close();
  server.close();
}
