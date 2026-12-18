// Media on the stage in play: clicking a video, or a sound's speaker icon, plays or pauses it instead of
// revealing the answer — in one window, and from the host's copy in dual-window mode (the audience plays it). A sound
// the host paused stays paused where it was when the audience window is reloaded, or closed and opened again. The
// audience window closed or opened mid-clue: the host's controls reach the copy with the sound, and only one has sound.
// A game left mid-clue: the editor's ▶ Preview and ↻ Replay of that clue play its sound from the start, and Resume game
// still has it where the game left it. A video (and a YouTube video) that comes in after the slide starts playing as it
// shows, even if its slide comes back, or the audience window reloads, before it does. Space and M go to a sound before
// a looping, muted video (a GIF), and ▶ plays a sound stopped at its Plays to again from its start. The Plays row takes
// a time typed (and Enter), steps 0.1 s with ↑ / ↓, and offers ▶ Try it. At 1280×720, two videos and a sound on a
// slide: the videos' rows say 1 and 2, only the row the keys reach names them, and the tools row folds so 🚪 Exit stays
// in sight with the stage its size; files missing from this computer get a row each saying so. A video the host puts on
// the stage: the keys go to the slide's own video first unless it's picked; it plays in the audience window with sound,
// from its menu too; it's back where it was, paused, after Delete and Ctrl+Z or a clue opened from the board; a 📌 pinned
// one plays on through a clue; one that won't play says so.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { clip as makeClip, fixturePage, noise } from './mediafixtures.mjs';
import {
  appFile,
  addClassicRounds,
  openGameFile,
  packGame,
  playWithPlayers,
  failureShots,
  assert,
  launchChromium,
  boardIn,
  boardTilesIn,
  inspectorIn,
  roundTabsIn,
  stageBoxIn,
  toastsIn,
  toolsRowIn,
  resultsPath,
  keepAndLeave,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
/** 8 kHz mono WAV with a tone. */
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
/** A three-second WebM clip, recorded in the page (node has no video encoder). */
async function webm() {
  const b64 = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
    const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start();
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `hsl(${i * 4} 80% 50%)`;
      g.fillRect(0, 0, 160, 90);
      await new Promise((r) => setTimeout(r, 33));
    }
    rec.stop();
    await stopped;
    const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  });
  return Buffer.from(b64, 'base64');
}
const paused = (p, sel) => p.locator(sel).evaluate((m) => m.paused);
const waitPaused = (p, sel, v) => p.waitForFunction(([s, want]) => document.querySelector(s)?.paused === want, [sel, v], { timeout: 5000 });
const answer = (p) => p.getByText('The answer text').count();
const guard = () => page.waitForTimeout(500); // past the stage's double-click guard
/** The slide editor's panel shows the sound just added (its speaker icon box is a sound's only). */
const soundPanel = () => inspectorIn(page).getByLabel('Show a speaker icon on the slide').waitFor();
// A stand-in YouTube player (tests have no internet): it answers the app, and notes how it was asked to start.
const YT = `<!doctype html><script>
  const auto = new URLSearchParams(location.search).get('autoplay');
  window.__yt = { auto, plays: [] };
  const say = (m) => parent.postMessage(JSON.stringify(m), '*');
  addEventListener('message', (e) => {
    const d = JSON.parse(e.data);
    if (d.event === 'listening') {
      const info = { playerState: auto === '1' ? 1 : 5, currentTime: 0, duration: 10 };
      say({ event: 'initialDelivery', info });
      say({ event: 'onReady' });
      say({ event: 'infoDelivery', info });
    }
    if (d.event === 'command' && d.func === 'playVideo') {
      window.__yt.plays.push(performance.timeOrigin + performance.now());
      say({ event: 'infoDelivery', info: { playerState: 1 } });
    }
  });
</script>`;
await context.route('https://www.youtube.com/embed/**', (r) => r.fulfill({ body: YT, contentType: 'text/html' }));
await context.route(/ytimg\.com/, (r) => r.fulfill({ status: 404, body: '' }));
// 4×4 white PNG.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR42mP8z8AARLgBAAC0BAP/HpJ+EwAAAABJRU5ErkJggg==';

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  const clip = await webm();

  // A clue with a video and a sound (with its speaker icon on), both started by hand.
  await page.locator('.tile').first().click();
  await page.getByRole('button', { name: '🎞️ Video' }).click();
  let [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload video file…' }).click()]);
  await fc.setFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: clip });
  await inspectorIn(page).getByLabel('Autoplay when the slide appears').uncheck();
  await page.getByRole('button', { name: '🔊 Sound', exact: true }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
  await fc.setFiles({ name: 'beep.wav', mimeType: 'audio/wav', buffer: wav(4) });
  // (The sound's own panel first: until the file is in, the video's is up, and the box there is the video's.)
  await soundPanel();
  await inspectorIn(page).getByLabel('Autoplay when the slide appears').uncheck();
  await inspectorIn(page).getByLabel('Show a speaker icon on the slide').check();
  await page.getByRole('tab', { name: /Answer/ }).click();
  await page.getByRole('button', { name: /Text/ }).first().click();
  await page.keyboard.type('The answer text');
  // And a picture whose file then goes missing from this computer (gone from the browser's storage, then a reload),
  // in the slide's corner, away from the video.
  await page.getByRole('tab', { name: /Question/ }).click();
  await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload image file…' }).click()]);
  await fc.setFiles({ name: 'gone.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  const position = inspectorIn(page).locator('section', { hasText: 'Position' });
  await position.getByLabel('X', { exact: true }).fill('0');
  await position.getByLabel('Y', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Done' }).click();
  // A second clue whose sound plays by itself when it opens (8 s: still going when the audience window reloads).
  await page.locator('.tile').nth(1).click();
  await page.getByRole('button', { name: '🔊 Sound', exact: true }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
  await fc.setFiles({ name: 'song.wav', mimeType: 'audio/wav', buffer: wav(8) });
  assert(
    await inspectorIn(page).getByLabel('Autoplay when the slide appears').isChecked(),
    'a sound plays by itself when its slide appears, unless told not to',
  );
  await page.getByRole('button', { name: 'Done' }).click();
  // A third clue with a video and a YouTube video that play by themselves, coming in 3 s after the slide.
  await page.locator('.tile').nth(2).click();
  await page.getByRole('button', { name: '🎞️ Video' }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload video file…' }).click()]);
  await fc.setFiles({ name: 'later.webm', mimeType: 'video/webm', buffer: clip });
  const comesIn = async () => {
    await inspectorIn(page).getByLabel('Entrance animation').selectOption('fade');
    await inspectorIn(page).getByLabel('Delay (s)').fill('3');
    await inspectorIn(page).getByLabel('Delay (s)').press('Tab');
  };
  await comesIn();
  await page.getByRole('button', { name: '🌐 Link' }).click();
  await page.locator('.linkbox').getByLabel('Paste a link').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await page.locator('.linkbox').getByLabel('Paste a link').press('Enter');
  await page.locator('.canvas .card').waitFor();
  await comesIn();
  await page.getByRole('tab', { name: /Answer/ }).click();
  await page.getByRole('button', { name: /Text/ }).first().click();
  await page.keyboard.type('The later answer');
  await page.getByRole('button', { name: 'Done' }).click();
  // A fourth clue with a looping, muted video (as a GIF becomes) under a sound that's started by hand and cut at 1.5 s.
  await page.locator('.tile').nth(3).click();
  await page.getByRole('button', { name: '🎞️ Video' }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload video file…' }).click()]);
  await fc.setFiles({ name: 'gif.webm', mimeType: 'video/webm', buffer: clip });
  await inspectorIn(page).getByLabel('Loop', { exact: true }).check();
  await inspectorIn(page).getByLabel('Start muted').check();
  await page.getByRole('button', { name: '🔊 Sound', exact: true }).click();
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
  await fc.setFiles({ name: 'cut.wav', mimeType: 'audio/wav', buffer: wav(4) });
  await soundPanel();
  await inspectorIn(page).getByLabel('Autoplay when the slide appears').uncheck();
  // (The Plays row takes seconds or clock time; a time counts once the box is left, or with Enter.)
  await inspectorIn(page).getByLabel('Plays to').fill('1.5');
  await inspectorIn(page).getByLabel('Plays to').press('Enter');
  assert((await inspectorIn(page).getByLabel('Plays to').inputValue()) === '0:01.5', 'Plays to takes 1.5 and says 0:01.5');
  // Ctrl+Z with the keys still in the box undoes the time (through the history, as in any box), Ctrl+Y puts it back.
  const playsTo = inspectorIn(page).getByLabel('Plays to');
  await playsTo.press('Control+z');
  assert((await playsTo.inputValue()) === '', `Ctrl+Z in Plays to undoes the time it took (it reads “${await playsTo.inputValue()}”)`);
  await playsTo.press('Control+y');
  assert((await playsTo.inputValue()) === '0:01.5', 'and Ctrl+Y puts it back');
  // ↑ / ↓ step it 0.1 s; the row offers ▶ Try it, and says it's only this item.
  await inspectorIn(page).getByLabel('Plays to').press('ArrowUp');
  assert((await inspectorIn(page).getByLabel('Plays to').inputValue()) === '0:01.6', '↑ in Plays to steps 0.1 s');
  await inspectorIn(page).getByLabel('Plays to').press('ArrowDown');
  // (Ctrl+Z after a step goes back a step: the typing before it isn't put back in front.)
  await playsTo.press('Control+z');
  assert(/^(|0:01\.[56])$/.test(await playsTo.inputValue()), `Ctrl+Z after ↑ ↓ in Plays to goes back a step (it reads “${await playsTo.inputValue()}”)`);
  await playsTo.press('Control+y');
  assert((await playsTo.inputValue()) === '0:01.5', 'and Ctrl+Y brings it back to 0:01.5');
  assert(
    (await inspectorIn(page).getByRole('button', { name: '▶ Try it' }).count()) === 1 &&
      (await inspectorIn(page)
        .getByText(/^Only this item/)
        .count()) === 1,
    'the Plays row has ▶ Try it, and a line saying it is only this item',
  );
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(900);
  await page.evaluate(
    () =>
      new Promise((done, fail) => {
        const open = indexedDB.open('keyval-store');
        open.onsuccess = () => {
          const tx = open.result.transaction('keyval', 'readwrite');
          const cursor = tx.objectStore('keyval').openCursor();
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) return;
            if (String(c.key).startsWith('media:') && c.value?.type === 'image/png') c.delete();
            c.continue();
          };
          tx.oncomplete = done;
          tx.onerror = fail;
        };
        open.onerror = fail;
      }),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Open…' }).waitFor();
  await page.waitForTimeout(600);

  await playWithPlayers(page, 1);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();

  // The clue whose video and YouTube video come in 3 s after the slide: each starts as it shows, not while it's hidden
  // (viewers heard it before seeing anything, and missed its start). It may start a frame early: on a loaded machine
  // that's a while, hence a second's leeway.
  await page.evaluate(() => {
    // When an item with an entrance delay shows (its delay is over), on the clock every window shares.
    window.__showsAt = (box) => {
      const a = box.getAnimations()[0];
      return a && a.startTime !== null ? performance.timeOrigin + a.startTime + parseFloat(getComputedStyle(box).animationDelay) * 1000 : null;
    };
    document.addEventListener(
      'play',
      (e) => {
        if (window.__later || !e.target.matches('.stage-box .full video')) return;
        window.__later = { at: performance.timeOrigin + performance.now(), shows: window.__showsAt(e.target.closest('.el')) };
      },
      true,
    );
  });
  await boardTilesIn(boardIn(page)).nth(2).click();
  await page.waitForFunction(() => !!window.__later);
  const later = await page.evaluate(() => window.__later);
  assert(
    later.shows !== null && later.at >= later.shows - 1000,
    `a video that comes in later starts as it shows (${later.shows === null ? 'before its entrance began' : `${Math.round(later.at - later.shows)} ms from it`})`,
  );
  const yt = await (await stageBoxIn(page).locator('.full iframe').elementHandle()).contentFrame();
  await yt.waitForFunction(() => !!window.__yt);
  assert((await yt.evaluate(() => window.__yt.auto)) === '0', "a YouTube video that comes in later isn't started by its link");
  await yt.waitForFunction(() => window.__yt.plays.length > 0);
  const ytAt = (await yt.evaluate(() => window.__yt.plays))[0];
  const ytShows = await stageBoxIn(page)
    .locator('.full iframe')
    .evaluate((f) => window.__showsAt(f.closest('.el')));
  assert(
    ytShows !== null && ytAt >= ytShows - 1000,
    `it's started as it shows (${ytShows === null ? 'before its entrance began' : `${Math.round(ytAt - ytShows)} ms from it`})`,
  );
  await page.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();
  // Its answer shown and hidden again before they come in: they still start by themselves (they came back paused at 0:00).
  const laterVideo = '.stage-box .full video';
  await boardTilesIn(boardIn(page)).nth(2).click();
  await page.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 1, laterVideo);
  await page.locator('.mc .time', { hasText: '/ 0:10' }).waitFor(); // (the YouTube video's length, from its player)
  const laterAnswer = stageBoxIn(page).getByText('The later answer');
  await page.keyboard.press('r');
  await laterAnswer.waitFor();
  await page.keyboard.press('r');
  await laterAnswer.waitFor({ state: 'detached' });
  let ran = await page
    .waitForFunction((s) => (document.querySelector(s)?.currentTime ?? 0) > 0.3, laterVideo, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  assert(ran, 'the answer shown and hidden before the video comes in: it still starts by itself');
  const ytBack = await (await stageBoxIn(page).locator('.full iframe').elementHandle()).contentFrame();
  ran = await ytBack
    .waitForFunction(() => window.__yt?.plays.length > 0, null, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  assert(ran, 'and so does the YouTube video');
  await page.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();

  // The clue with a looping, muted video (a GIF) under its sound: Space and M are for the sound, and the GIF keeps
  // looping, silent. The sound cut at its Plays to plays again from its start with ▶, not on past the cut.
  const gif = '.stage-box .full video';
  const cut = '.stage-box .full audio';
  await boardTilesIn(boardIn(page)).nth(3).click();
  await waitPaused(page, gif, false);
  await page.locator('.mc .item').nth(1).waitFor();
  await page.locator(cut).evaluate((a) => a.addEventListener('play', () => (window.__cutPlayed = true), { once: true }));
  await page.keyboard.press(' ');
  const heard = await page
    .waitForFunction(() => window.__cutPlayed, null, { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(heard && !(await paused(page, gif)), 'Space plays the sound, not the GIF over it (it keeps looping)');
  const soundRow = page.locator('.mc .item', { has: page.locator('.ic', { hasText: '🔊' }) });
  await page.waitForFunction((s) => {
    const a = document.querySelector(s);
    return a.paused && a.currentTime >= 1.4;
  }, cut);
  await soundRow.getByRole('button', { name: 'Play' }).waitFor();
  await page.locator(cut).evaluate((a) => a.addEventListener('play', () => (window.__cutFrom = a.currentTime), { once: true }));
  await soundRow.getByRole('button', { name: 'Play' }).click();
  await page.waitForFunction(() => window.__cutFrom !== undefined);
  const cutFrom = await page.evaluate(() => window.__cutFrom);
  assert(cutFrom < 0.5, `▶ on a sound stopped at its Plays to plays it again from its start (from ${cutFrom.toFixed(2)} s)`);
  await page.keyboard.press('m');
  const hushed = await page
    .waitForFunction((s) => document.querySelector(s).muted, cut, { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(hushed && (await page.locator(gif).evaluate((v) => v.muted)), 'M mutes the sound, and the GIF stays silent');
  // Turned down to 20% and set to 🔁 Loop: the answer shown and hidden again (R, R), it comes back so (not at 100%, once).
  await soundRow.getByRole('slider', { name: 'Volume' }).fill('0.2');
  await page.waitForFunction((s) => Math.abs(document.querySelector(s).volume - 0.2) < 0.01, cut);
  await soundRow
    .getByRole('slider', { name: 'Volume' })
    .and(page.locator('[aria-valuetext="20%"]'))
    .waitFor({ timeout: 5000 })
    .catch(() => {});
  // A screen reader hears which row is which, and the sliders' values as people say them.
  const rowNames = await page.locator('.mc .item').evaluateAll((els) => els.map((e) => `${e.getAttribute('role')} ${e.getAttribute('aria-label')}`).sort());
  const said = {
    volume: await soundRow.getByRole('slider', { name: 'Volume' }).getAttribute('aria-valuetext'),
    seek: await soundRow.getByRole('slider', { name: 'Seek' }).getAttribute('aria-valuetext'),
  };
  assert(
    rowNames.join() === 'group Audio,group Video' &&
      said.volume === '20%' &&
      /^0:0\d of 0:04$/.test(said.seek) &&
      (await soundRow.getByRole('button', { name: 'Back 5 seconds' }).count()) === 1,
    `the media rows are named Video and Audio, the sliders read “20%” and “0:01 of 0:04”, −5 is “Back 5 seconds” (${rowNames.join(', ')}; ${JSON.stringify(said)})`,
  );
  await soundRow.getByRole('button', { name: 'Loop' }).click();
  await soundRow.getByRole('button', { name: 'Loop', pressed: true }).waitFor();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('r');
  await page.locator(cut).waitFor({ state: 'detached' });
  await page.keyboard.press('r');
  await page.locator(cut).waitFor({ state: 'attached' });
  await page.waitForFunction((s) => document.querySelector(s).readyState >= 1, cut);
  const back = {
    volume: await page.locator(cut).evaluate((a) => a.volume),
    loop: await soundRow.getByRole('button', { name: 'Loop' }).getAttribute('aria-pressed'),
  };
  assert(
    Math.abs(back.volume - 0.2) < 0.01 && back.loop === 'true',
    `the answer shown and hidden again: the sound comes back at its volume, looping (${JSON.stringify(back)})`,
  );
  await page.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();

  await boardTilesIn(boardIn(page)).first().click();
  const video = '.stage-box .full video';
  const audio = '.stage-box .full audio';
  const icon = stageBoxIn(page).locator('.full button.icon');
  await page.locator(video).waitFor();
  const stopped = { video: await paused(page, video), sound: await paused(page, audio) };
  assert(stopped.video && stopped.sound, `the clue opens with its video and sound stopped (${JSON.stringify(stopped)})`);
  assert(
    (await stageBoxIn(page).locator('.full .missing').count()) === 0,
    'one window (what the stream shows): no "Missing image" box for the missing picture',
  );

  // One window.
  await page.locator(video).click();
  await waitPaused(page, video, false);
  assert((await answer(page)) === 0, 'clicking the video plays it, without revealing the answer');
  await guard();
  await page.locator(video).click();
  await waitPaused(page, video, true);
  assert((await answer(page)) === 0, 'clicking it again pauses it');
  await guard();
  await icon.click();
  await waitPaused(page, audio, false);
  assert((await answer(page)) === 0, "clicking the sound's speaker icon plays it, without revealing the answer");
  await guard();
  await icon.click();
  await waitPaused(page, audio, true);
  assert((await answer(page)) === 0, 'clicking the icon again pauses it');

  // Dual-window mode: the host clicks its (silent) copy, the audience window plays.
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  aud.on('pageerror', (e) => errors.push('[audience] ' + e.message));
  const audVideo = '.full video';
  const audAudio = '.full audio';
  await aud.locator(audVideo).waitFor();
  assert(
    (await stageBoxIn(page).locator('.full .missing').count()) === 1 && (await aud.locator('.full .missing').count()) === 0,
    "dual mode: the host's copy says the picture is missing; viewers just don't see it",
  );
  await guard();
  await page.locator(video).click();
  await waitPaused(aud, audVideo, false);
  assert(
    (await answer(page)) === 0 && (await answer(aud)) === 0,
    'dual mode: clicking the video on the host plays it in the audience window, answer still hidden',
  );
  assert(await page.locator(video).evaluate((m) => m.muted), "the host's copy stays silent");
  await guard();
  await icon.click();
  await waitPaused(aud, audAudio, false);
  await page.waitForFunction(() => document.querySelector('.stage-box .full button.icon')?.textContent === '⏸');
  assert(true, 'dual mode: the speaker icon plays the sound in the audience window, and shows ⏸ to the host');
  assert(
    (await aud.locator('.full button.icon').count()) === 0 && (await aud.locator('.full .icon').innerText()) === '🔊',
    'the audience sees the plain speaker icon',
  );
  await guard();
  await icon.click();
  await waitPaused(aud, audAudio, true);
  await guard();
  await page.locator(video).click();
  await waitPaused(aud, audVideo, true);
  assert((await answer(aud)) === 0, 'and both pause again from the host');

  // Revealing still works: a click on the slide away from the media.
  await guard();
  await stageBoxIn(page)
    .locator('.full')
    .click({ position: { x: 10, y: 10 } });
  await aud.getByText('The answer text').waitFor();
  assert(true, 'clicking elsewhere on the slide still reveals the answer');

  // The clue whose video and YouTube video come in later, the audience window reloaded (OBS, F5) before they show: they
  // still start by themselves there (they were held at 0:00, paused).
  await page.keyboard.press('Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(2)
    .click();
  await aud.waitForFunction(() => (document.querySelector('.full video')?.readyState ?? 0) >= 1);
  await page.locator('.mc .time', { hasText: '/ 0:10' }).waitFor();
  await aud.reload();
  ran = await aud
    .waitForFunction(() => (document.querySelector('.full video')?.currentTime ?? 0) > 0.3, null, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  assert(ran, 'the audience window reloaded before the video comes in: it still starts by itself there');
  const ytAud = await (await aud.locator('.full iframe').elementHandle()).contentFrame();
  ran = await ytAud
    .waitForFunction(() => window.__yt?.plays.length > 0, null, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  assert(ran, 'and so does the YouTube video');

  // The sound that plays by itself, paused by the host: the audience window reloaded (OBS, F5) or closed and opened
  // again keeps it paused where it was, rather than playing it again from 0:00 with sound.
  await page.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(1)
    .click();
  const song = '.full audio';
  await aud.waitForFunction((s) => (document.querySelector(s)?.currentTime ?? 0) > 1.5, song);
  await page.locator('.mc').getByRole('button', { name: 'Pause' }).click();
  await waitPaused(aud, song, true);
  // (Turned down to 40% too.)
  await page.locator('.mc').getByRole('slider', { name: 'Volume' }).fill('0.4');
  await aud.waitForFunction((s) => Math.abs(document.querySelector(s).volume - 0.4) < 0.01, song);
  const at = await aud.locator(song).evaluate((a) => a.currentTime);
  const heldAt = (p) =>
    p.waitForFunction(
      ([s, t]) => {
        const a = document.querySelector(s);
        return !!a && a.paused && a.readyState >= 1 && Math.abs(a.currentTime - t) < 0.3;
      },
      [song, at],
    );
  await aud.reload();
  await heldAt(aud);
  // (Past the moment its autoplay could start it again.)
  await aud.waitForTimeout(1700);
  let now = await aud.locator(song).evaluate((a) => ({ paused: a.paused, t: a.currentTime, volume: a.volume }));
  assert(
    now.paused && Math.abs(now.t - at) < 0.3,
    `a reloaded audience window keeps the paused sound where it was (${at.toFixed(1)} s → ${now.t.toFixed(1)} s, paused)`,
  );
  assert(Math.abs(now.volume - 0.4) < 0.01, `and at the volume the host left it at (${now.volume})`);
  await page.locator('.mc').getByRole('button', { name: 'Play' }).waitFor();
  assert(true, "and the host's media row still says it's paused");
  await aud.close();
  await page.locator('[data-audience-lost]').waitFor();
  const [aud2] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Reopen (A)' }).click()]);
  aud2.on('pageerror', (e) => errors.push('[audience 2] ' + e.message));
  await heldAt(aud2);
  await aud2.waitForTimeout(1700);
  now = await aud2.locator(song).evaluate((a) => ({ paused: a.paused, t: a.currentTime }));
  assert(now.paused && Math.abs(now.t - at) < 0.3, `closed and opened again, it's still paused where it was (${now.t.toFixed(1)} s)`);

  // The audience window closed with the clue up: the host's copy is the one with sound now, so it keeps its media row,
  // and Space reaches it.
  const hostSong = '.stage-box .full audio';
  await aud2.close();
  await page.locator('[data-audience-lost]').waitFor();
  await page.waitForFunction((s) => document.querySelector(s)?.muted === false, hostSong);
  const row = await page
    .locator('.mc .item')
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(row, "the audience window closed mid-clue: the host's copy has sound again, and keeps its media row");
  await page.keyboard.press(' ');
  await waitPaused(page, hostSong, false);
  await page.locator('.mc').getByRole('button', { name: 'Pause' }).waitFor();
  await page.keyboard.press(' ');
  await waitPaused(page, hostSong, true);
  await page.locator('.mc').getByRole('button', { name: 'Play' }).waitFor();
  assert(true, 'and Space plays and pauses it');
  // The clue opened again in one window (its sound playing by itself), muted (M) and turned down to 30% there, a second
  // in; then the audience window opened: its copy takes the sound over from there (muted, at 30%, at the host's time,
  // not from 0:00 at full volume), and the host's copy goes silent, staying so when the host unmutes and mutes it.
  await page.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(page)).waitFor();
  await guard();
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(1)
    .click();
  await waitPaused(page, hostSong, false);
  await page.waitForFunction((s) => document.querySelector(s).currentTime > 1, hostSong);
  await page.keyboard.press('m');
  await page.waitForFunction((s) => document.querySelector(s).muted, hostSong);
  await page.locator('.mc').getByRole('slider', { name: 'Volume' }).fill('0.3');
  await page.waitForFunction((s) => Math.abs(document.querySelector(s).volume - 0.3) < 0.01, hostSong);
  await page.evaluate(() => document.activeElement?.blur());
  const [aud3] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Reopen (A)' }).click()]);
  aud3.on('pageerror', (e) => errors.push('[audience 3] ' + e.message));
  await aud3.waitForLoadState('domcontentloaded');
  await aud3.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 1, song);
  const tookOver = await aud3
    .waitForFunction(
      (s) => {
        const a = document.querySelector(s);
        return a.muted && Math.abs(a.volume - 0.3) < 0.01 && a.currentTime > 1;
      },
      song,
      { timeout: 10000 },
    )
    .then(
      () => true,
      () => false,
    );
  const [hostT, audT] = await Promise.all([page.locator(hostSong).evaluate((a) => a.currentTime), aud3.locator(song).evaluate((a) => a.currentTime)]);
  const audWas = await aud3.locator(song).evaluate((a) => ({ muted: a.muted, volume: a.volume }));
  assert(
    tookOver && Math.abs(hostT - audT) < 1,
    `the audience window opened mid-clue picks the sound up where the host had it: muted, at 30%, at its time (host ${hostT.toFixed(1)} s, audience ${audT.toFixed(1)} s, ${JSON.stringify(audWas)})`,
  );
  await page.waitForFunction((s) => document.querySelector(s)?.muted === true, hostSong);
  const mute = page.locator('.mc').getByRole('button', { name: 'Mute' });
  await page.waitForFunction(() => document.querySelector('.mc [aria-label="Mute"]')?.getAttribute('aria-pressed') === 'true');
  await mute.click();
  await page.waitForFunction(() => document.querySelector('.mc [aria-label="Mute"]')?.getAttribute('aria-pressed') === 'false');
  await aud3.waitForFunction((s) => document.querySelector(s)?.muted === false, song);
  assert(await page.locator(hostSong).evaluate((a) => a.muted), "unmuted, the sound comes back in the audience window only (the host's copy stays silent)");
  await mute.click();
  await aud3.waitForFunction((s) => document.querySelector(s)?.muted === true, song);

  // Left mid-clue in one window (Keep & leave), the sound paused: the editor's ▶ Preview of that clue plays it from the
  // start, and so does ↻ Replay, rather than going on from where it was. Resume game still has it paused where it was.
  // (The audience window closed with the sound muted there: the host's copy takes it over muted.)
  await aud3.close();
  await page.locator('[data-audience-lost]').waitFor();
  await page.locator('.mc .item').waitFor();
  assert(await page.locator(hostSong).evaluate((a) => a.muted), "the audience window closed with the sound muted there: the host's copy stays muted");
  await page.waitForFunction((s) => (document.querySelector(s)?.currentTime ?? 0) > 4, hostSong);
  await page.locator('.mc').getByRole('button', { name: 'Pause' }).click();
  await waitPaused(page, hostSong, true);
  const left = await page.locator(hostSong).evaluate((a) => a.currentTime);
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  await page.waitForTimeout(450); // (a click right away is ignored: a double-click guard)
  await keepAndLeave(page);
  await page.getByRole('button', { name: 'Resume game' }).waitFor();
  await page.locator('.tile').nth(1).click();
  await page.getByRole('button', { name: '▶ Preview' }).click();
  const previewSong = '.canvas.previewing audio:not([data-old])';
  const started = () =>
    page
      .waitForFunction((s) => {
        const a = document.querySelector(s);
        return !!a && !a.paused && a.currentTime > 0;
      }, previewSong)
      .then(() => page.locator(previewSong).evaluate((a) => a.currentTime));
  let from = await started();
  assert(from < 2, `the preview plays it from the start, not from where the game left it (${from.toFixed(1)} s)`);
  await page.waitForFunction((s) => (document.querySelector(s)?.currentTime ?? 0) > 3, previewSong);
  await page.locator(previewSong).evaluate((a) => (a.dataset.old = '1'));
  await page.getByRole('button', { name: '↻ Replay' }).click();
  from = await started();
  assert(from < 2, `↻ Replay plays it again from the start (${from.toFixed(1)} s)`);
  await page.keyboard.press('Escape');
  await page.locator('.canvas.previewing').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Done' }).click();
  // 🎨 Theme and 🖼️ Board images show the board on a stage of their own: they leave the game's clip where it was too.
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await boardIn(page.locator('.preview')).waitFor();
  await roundTabsIn(page).first().click();
  await page.getByRole('button', { name: /Board images/ }).click();
  const decor = page.locator('[aria-label="Board images"]');
  await boardIn(decor).first().waitFor();
  await decor.getByRole('button', { name: 'Done' }).click();
  await decor.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.getByRole('button', { name: /Single window/ }).click();
  await page.waitForFunction(
    ([s, t]) => {
      const a = document.querySelector(s);
      return !!a && a.paused && a.readyState >= 1 && Math.abs(a.currentTime - t) < 0.3;
    },
    [hostSong, left],
  );
  // (Past the moment its autoplay could start it again.)
  await page.waitForTimeout(1700);
  now = await page.locator(hostSong).evaluate((a) => ({ paused: a.paused, t: a.currentTime }));
  assert(
    now.paused && Math.abs(now.t - left) < 0.3,
    `and after the previews, 🎨 Theme and 🖼️ Board images, Resume game has it paused where the game left it (${left.toFixed(1)} s → ${now.t.toFixed(1)} s, paused)`,
  );

  // A laptop (1280×720), one window. A clue with two videos and a sound: each row says which clip it is (the two videos'
  // rows looked the same), and only the row the keys reach names them in its tooltips (Space and M reach one clip, not
  // every row). The tools row folds behind ⋯ Tools, so the fixed bar (↶ Undo … 🚪 Exit) stays in sight, and the stage
  // keeps its size. A clue whose video and sound files are missing from this computer: a row each says so, naming no
  // file.
  {
    const lapCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const lp = await lapCtx.newPage();
    lp.on('pageerror', (e) => errors.push('[laptop] ' + e.message));
    lp.on('dialog', (d) => d.accept());
    await lp.goto(pathToFileURL(file).href);
    await addClassicRounds(lp);
    const upload = async (what, name, mimeType, buffer) => {
      await lp.getByRole('button', { name: what === 'video' ? '🎞️ Video' : '🔊 Sound', exact: true }).click();
      const [chooser] = await Promise.all([
        lp.waitForEvent('filechooser'),
        lp.getByRole('button', { name: `⬆ Upload ${what === 'video' ? 'video' : 'sound'} file…` }).click(),
      ]);
      await chooser.setFiles({ name, mimeType, buffer });
      await inspectorIn(lp)
        .locator('h4', { hasText: what === 'video' ? 'Video' : 'Sound' })
        .waitFor();
      await inspectorIn(lp).getByLabel('Autoplay when the slide appears').uncheck();
    };
    await lp.locator('.tile').first().click();
    await upload('video', 'one.webm', 'video/webm', clip);
    await upload('video', 'two.webm', 'video/webm', Buffer.concat([clip, Buffer.alloc(8)]));
    await upload('sound', 'ding.wav', 'audio/wav', wav(3));
    await lp.getByRole('button', { name: 'Done' }).click();
    // (Files of their own sizes: those are the ones taken from the browser's storage.)
    const lost = { video: Buffer.concat([clip, Buffer.alloc(24)]), sound: wav(2) };
    await lp.locator('.tile').nth(1).click();
    await upload('video', 'lost.webm', 'video/webm', lost.video);
    await upload('sound', 'lost.wav', 'audio/wav', lost.sound);
    await lp.getByRole('button', { name: 'Done' }).click();
    await lp.waitForTimeout(900);
    await lp.evaluate(
      (sizes) =>
        new Promise((done, fail) => {
          const open = indexedDB.open('keyval-store');
          open.onsuccess = () => {
            const tx = open.result.transaction('keyval', 'readwrite');
            const cursor = tx.objectStore('keyval').openCursor();
            cursor.onsuccess = () => {
              const c = cursor.result;
              if (!c) return;
              if (String(c.key).startsWith('media:') && sizes.includes(c.value?.size)) c.delete();
              c.continue();
            };
            tx.oncomplete = done;
            tx.onerror = fail;
          };
          open.onerror = fail;
        }),
      [lost.video.length, lost.sound.length],
    );
    await lp.reload();
    await lp.getByRole('button', { name: 'Open…' }).waitFor();
    await lp.waitForTimeout(600);
    await playWithPlayers(lp, 2);
    await lp.getByRole('button', { name: 'Start game ▶' }).click();
    await lp.getByRole('button', { name: 'Skip intro' }).click();
    const stageAt = () => stageBoxIn(lp).evaluate((s) => JSON.stringify(s.getBoundingClientRect()));
    const onBoard = await stageAt();

    await boardTilesIn(boardIn(lp)).first().click();
    const rows = lp.locator('.mc .item');
    await rows.nth(2).locator('.time', { hasText: '/ 0:03' }).waitFor();
    const said = await rows.evaluateAll((els) =>
      els.map((e) => ({
        name: e.getAttribute('aria-label'),
        tag: e.querySelector('.nm')?.textContent ?? '',
        titles: [...e.querySelectorAll('button')]
          .map((b) => b.title)
          .filter(Boolean)
          .join('|'),
      })),
    );
    const keys = said.filter((r) => /Space|\(M\)|\(←\)|\(→\)/.test(r.titles));
    assert(
      said.map((r) => `${r.name}:${r.tag}`).join() === 'Video 1:1,Video 2:2,Audio:' &&
        keys.length === 1 &&
        keys[0].name === 'Video 1' &&
        /^Space\|.*Mute \(M\)/.test(keys[0].titles),
      `three clips: the videos' rows say 1 and 2, and only the row the keys reach names them (${JSON.stringify(said)})`,
    );
    const fit = await lp.evaluate(() => {
      const exit = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Exit'));
      const r = exit.getBoundingClientRect();
      const tools = document.querySelector('.toolsrow');
      return { exitBottom: Math.round(r.bottom), tools: tools ? getComputedStyle(tools).display : 'none', fold: !!document.querySelector('.toolsfold') };
    });
    await lp.screenshot({ path: resultsPath('stagemedia-laptop.png') });
    assert(
      fit.exitBottom <= 720 && fit.tools === 'none' && fit.fold,
      `at 1280×720 the tools row folds behind ⋯ Tools, and 🚪 Exit is in sight (${JSON.stringify(fit)})`,
    );
    assert((await stageAt()) === onBoard, `and the stage keeps its size (${onBoard} / ${await stageAt()})`);
    // The window grown with the clue up (fullscreen, a snapped window let go): measured again, the tools row is back
    // where there's room. And shrunk again: folded again, 🚪 Exit still in sight.
    const fitNow = () =>
      lp.evaluate(() => {
        const exit = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Exit'));
        const tools = document.querySelector('.toolsrow');
        return {
          exitBottom: Math.round(exit.getBoundingClientRect().bottom),
          tools: tools ? getComputedStyle(tools).display : 'none',
          fold: !!document.querySelector('.toolsfold'),
        };
      });
    await lp.setViewportSize({ width: 1280, height: 1000 });
    await lp.waitForTimeout(400);
    const grown = await fitNow();
    assert(
      grown.exitBottom <= 1000 && grown.tools !== 'none' && !grown.fold,
      `grown to 1280×1000 with the clue up: the tools row is back, ⋯ Tools gone (${JSON.stringify(grown)})`,
    );
    await lp.setViewportSize({ width: 1280, height: 720 });
    await lp.waitForTimeout(400);
    const shrunk = await fitNow();
    assert(shrunk.exitBottom <= 720 && shrunk.tools === 'none' && shrunk.fold, `back to 1280×720: folded again, 🚪 Exit in sight (${JSON.stringify(shrunk)})`);
    assert((await stageAt()) === onBoard, 'and the stage is its size again');
    // 🚪 Exit's question, in the strip over the tools row: its answers in sight too.
    await lp.getByRole('button', { name: /Exit/ }).click();
    const stay = lp.locator('.askslot').getByRole('button', { name: 'Stay' });
    const stayAt = await stay.evaluate((b) => Math.round(b.getBoundingClientRect().bottom));
    assert(stayAt <= 720 && (await stageAt()) === onBoard, `🚪 Exit asks in the strip, its answers in sight (Stay's foot at ${stayAt}), the stage its size`);
    await stay.click();
    await lp.locator('.toolsfold').click();
    await toolsRowIn(lp).waitFor();
    assert(true, '⋯ Tools brings the tools row back');
    await lp.keyboard.press('Shift+Escape');
    await boardIn(stageBoxIn(lp)).waitFor();
    await lp.waitForTimeout(500);

    await boardTilesIn(boardIn(lp)).nth(1).click();
    await rows.nth(1).waitFor();
    await lp.screenshot({ path: resultsPath('stagemedia-missing.png') });
    const missing = (await rows.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    assert(
      missing.join(' | ') === '🎞️ This video’s file is missing from this computer. | 🔊 This sound’s file is missing from this computer.',
      `missing files: a row each says so, naming no file (${missing.join(' | ')})`,
    );
    assert((await stageBoxIn(lp).locator('.full .missing').count()) === 0, 'and the stage (what the stream shows) has no box for them');
    assert((await lp.locator('.toolsfold').count()) === 0 && (await toolsRowIn(lp).isVisible()), 'two thin rows leave room for all: the tools row stays out');
    await lapCtx.close();
  }

  // A video the host put on the stage over a clue with a video of its own: with nothing picked, Space plays the clue's
  // (the slide's own media first); with the stage video picked, Space plays it, and its row's ▶ names Space.
  {
    const svCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const fx = await fixturePage(svCtx);
    const long = await makeClip(fx, { seconds: 8 });
    await fx.close();
    const sp = await svCtx.newPage();
    sp.on('pageerror', (e) => errors.push('[stage video] ' + e.message));
    sp.on('dialog', (d) => d.accept());
    const vid = (id, media, x) => ({
      id,
      x,
      y: 300,
      w: 640,
      h: 360,
      rotation: 0,
      opacity: 1,
      zIndex: 2,
      kind: 'video',
      media,
      fit: 'contain',
      autoplay: false,
      loop: false,
      muted: false,
      volume: 1,
    });
    const svGame = {
      id: 'g_stage_video',
      version: 2,
      title: 'Stage video',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: false,
        defaultTimerSeconds: null,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: false,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
        maxPlayers: 8,
      },
      players: [{ id: 'p1', name: 'Ann', color: '#e6194b' }],
      rounds: [
        {
          id: 'r1',
          name: 'Round 1',
          mode: 'board',
          values: [200, 400],
          dailyDoubleCount: 0,
          categories: [
            {
              id: 'c1',
              title: 'Clips',
              clues: [
                {
                  id: 'q1',
                  value: null,
                  type: 'standard',
                  questionSlide: { background: {}, elements: [vid('v_clue', 'm_clue', 100)] },
                  answerSlide: { background: {}, elements: [] },
                },
                {
                  id: 'q2',
                  value: null,
                  type: 'standard',
                  questionSlide: { background: { color: '#334455' }, elements: [] },
                  answerSlide: { background: {}, elements: [] },
                },
              ],
            },
          ],
        },
      ],
      media: [{ id: 'm_clue', name: 'clue-zqxw.webm', mime: 'video/webm', size: clip.length, kind: 'video' }],
      audio: {},
      wheels: [],
      dice: [],
      theme: {},
    };
    const svPack = resultsPath('stagemedia-stagevideo.brainrot');
    writeFileSync(svPack, await packGame(svGame, { m_clue: clip }));
    await sp.goto(pathToFileURL(file).href);
    await openGameFile(sp, svPack);
    await sp.getByText(/^Opened “/).waitFor();
    await sp.getByRole('button', { name: '▶ Play' }).click();
    await sp.getByRole('button', { name: 'Start game ▶' }).click();
    await boardTilesIn(boardIn(sp)).first().click();
    const clueVideo = '.stage-box .full video';
    const stageVideo = '.stage-box [data-stage-items] video';
    await sp.locator(clueVideo).waitFor();
    await sp.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 1, clueVideo);
    // The stage video dropped on the clue, beside its own.
    await sp.evaluate((b64) => {
      const bin = atob(b64);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([u], 'stage-zqxw.webm', { type: 'video/webm' }));
      const t = document.querySelector('[data-stage-box]');
      const r = t.querySelector('.stage').getBoundingClientRect();
      for (const type of ['dragover', 'drop'])
        t.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * 0.72, clientY: r.top + r.height * 0.5 }),
        );
    }, long.toString('base64'));
    await sp.locator(stageVideo).waitFor();
    await sp.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 1, stageVideo);
    const stageRow = sp.locator('.mc .item[aria-label="Stage video"]');
    await stageRow.waitFor();
    // Picked as it lands: Space plays the stage video, and its row's ▶ says so.
    assert((await stageRow.getByRole('button', { name: 'Play' }).getAttribute('title')) === 'Space', "the stage video picked: its row's ▶ tooltip is Space");
    await sp.keyboard.press(' ');
    await waitPaused(sp, stageVideo, false);
    assert(await paused(sp, clueVideo), "Space with the stage video picked plays it, not the clue's");
    await stageRow.getByRole('button', { name: 'Pause' }).waitFor();
    await sp.keyboard.press(' ');
    await waitPaused(sp, stageVideo, true);
    // Put down (Esc): Space goes to the clue's own video.
    await sp.keyboard.press('Escape');
    await sp.waitForTimeout(200);
    await sp.evaluate(() => document.activeElement?.blur());
    await sp.keyboard.press(' ');
    await waitPaused(sp, clueVideo, false);
    assert(await paused(sp, stageVideo), "nothing picked: Space plays the clue's own video, not the stage's");
    await sp.locator('.mc .item[aria-label="Video"]').getByRole('button', { name: 'Pause' }).waitFor();
    await sp.keyboard.press(' ');
    await waitPaused(sp, clueVideo, true);

    // Its place: played to some time and paused, Delete, Ctrl+Z: back there, paused (not at its start).
    const stageItem = sp.locator('.stage-box [data-stage-item]');
    const backAt = (t) =>
      sp.waitForFunction(
        ([s, want]) => {
          const v = document.querySelector(s);
          return !!v && v.readyState >= 1 && v.paused && Math.abs(v.currentTime - want) < 1;
        },
        [stageVideo, t],
        { timeout: 8000 },
      );
    await stageItem.click();
    await sp.keyboard.press(' ');
    await sp.waitForFunction((s) => document.querySelector(s).currentTime > 2, stageVideo);
    await stageRow.getByRole('button', { name: 'Pause' }).waitFor();
    await sp.keyboard.press(' ');
    await waitPaused(sp, stageVideo, true);
    const pausedAt = await sp.locator(stageVideo).evaluate((v) => v.currentTime);
    await sp.keyboard.press('Delete');
    await sp.locator(stageVideo).waitFor({ state: 'detached' });
    await sp.keyboard.press('Control+z');
    await backAt(pausedAt);
    await sp.waitForTimeout(1700);
    assert(
      await sp.locator(stageVideo).evaluate((v, t) => v.paused && Math.abs(v.currentTime - t) < 1, pausedAt),
      `Delete then Ctrl+Z: the video is back where it was (${pausedAt.toFixed(1)} s), paused`,
    );
    // On the board, playing: a clue opened and closed, it's back at that time, paused; Space at once plays it, and it
    // goes on playing (nothing pauses it again).
    await sp.keyboard.press('Escape');
    await sp.keyboard.press('Shift+Escape');
    await boardIn(stageBoxIn(sp)).waitFor();
    await sp.waitForTimeout(500);
    await sp.evaluate((b64) => {
      const bin = atob(b64);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([u], 'board-zqxw.webm', { type: 'video/webm' }));
      const t = document.querySelector('[data-stage-box]');
      const r = t.querySelector('.stage').getBoundingClientRect();
      for (const type of ['dragover', 'drop'])
        t.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * 0.25, clientY: r.top + r.height * 0.75 }),
        );
    }, long.toString('base64'));
    await sp.locator(stageVideo).waitFor();
    await sp.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 1, stageVideo);
    // The keys on a tile (as they are after its clue closes): Space is still the picked video's, and opens no tile.
    assert(
      await sp.evaluate(() => {
        const tile = document.querySelector('[data-stage-box] .tile[data-clue]:not(.used)');
        tile?.focus();
        if (tile) tile.dataset.keys = '1';
        return !!tile && document.activeElement === tile;
      }),
      'the keys are on an unplayed tile, the dropped video picked',
    );
    await sp.keyboard.press(' ');
    await sp.waitForFunction((s) => document.querySelector(s).currentTime > 2, stageVideo);
    assert(
      (await boardIn(stageBoxIn(sp)).count()) === 1 && (await sp.locator('.stage-box [data-slide]').count()) === 0,
      'Space with the keys on a tile plays the picked stage video, and opens no tile',
    );
    // ← there seeks it back, and the keys stay on that tile (the board doesn't take the arrow while it's picked).
    await sp.keyboard.press('ArrowLeft');
    await sp.waitForFunction((s) => document.querySelector(s).currentTime < 1.5, stageVideo);
    assert(
      await sp.evaluate(() => document.activeElement?.matches('.tile[data-keys="1"]') ?? false),
      '← with the keys on a tile seeks the picked stage video, and the keys stay on the tile',
    );
    await sp.waitForFunction((s) => document.querySelector(s).currentTime > 2, stageVideo);
    await sp.keyboard.press('Escape');
    const leftAt = await sp.locator(stageVideo).evaluate((v) => v.currentTime);
    await boardTilesIn(boardIn(stageBoxIn(sp)))
      .nth(1)
      .click();
    await sp.locator('.stage-box [data-slide]').waitFor();
    await sp.waitForTimeout(500);
    await sp.keyboard.press('Shift+Escape');
    await boardIn(stageBoxIn(sp)).waitFor();
    await backAt(leftAt);
    assert(true, `a clue opened and closed: the board's video is back where it was (${leftAt.toFixed(1)} s), paused`);
    await stageRow.getByRole('button', { name: 'Play' }).waitFor();
    await sp.evaluate(() => document.activeElement?.blur());
    await sp.keyboard.press(' ');
    await waitPaused(sp, stageVideo, false);
    await sp.waitForTimeout(2000);
    assert(!(await paused(sp, stageVideo)), 'Space at once plays it, and it is still playing 2 s later');
    await sp.keyboard.press(' ');
    await waitPaused(sp, stageVideo, true);
    await sp.waitForTimeout(500);
    await boardTilesIn(boardIn(stageBoxIn(sp)))
      .first()
      .click();
    await sp.locator(clueVideo).waitFor();

    // Two windows: the audience window shows its first frame, paused; its row is the Stage video's (not a missing file's).
    const [sa] = await Promise.all([sp.waitForEvent('popup'), sp.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
    sa.on('pageerror', (e) => errors.push('[stage video audience] ' + e.message));
    const audStage = '[data-stage-items] video';
    await sa.waitForFunction((s) => (document.querySelector(s)?.readyState ?? 0) >= 2, audStage);
    assert(await paused(sa, audStage), 'the audience window has the stage video on its first frame, paused');
    await stageRow.locator('.time', { hasText: '/ 0:08' }).waitFor();
    // Picked (a click on it), Space plays it in the audience window, with sound there; the host's copy stays silent.
    await stageItem.click();
    await sp.keyboard.press(' ');
    await waitPaused(sa, audStage, false);
    assert(
      !(await sa.locator(audStage).evaluate((v) => v.muted)) && (await sp.locator(stageVideo).evaluate((v) => v.muted)),
      "two windows: Space plays it in the audience window with sound, the host's copy muted",
    );
    // Its menu: ⏸ Pause pauses it in both windows; ⏮ From the start plays it again from its start.
    await stageRow.getByRole('button', { name: 'Pause' }).waitFor();
    await sa.waitForFunction((s) => document.querySelector(s).currentTime > 1, audStage);
    await stageItem.click({ button: 'right' });
    await sp
      .getByRole('menu')
      .getByRole('menuitem', { name: /⏸ Pause/ })
      .click();
    await waitPaused(sa, audStage, true);
    await waitPaused(sp, stageVideo, true);
    assert(true, 'its menu’s ⏸ Pause pauses it in both windows');
    await stageRow.getByRole('button', { name: 'Play' }).waitFor();
    await stageItem.click({ button: 'right' });
    await sp
      .getByRole('menu')
      .getByRole('menuitem', { name: /From the start/ })
      .click();
    await waitPaused(sa, audStage, false);
    const fromStart = await sa.locator(audStage).evaluate((v) => v.currentTime);
    assert(fromStart < 1, `⏮ From the start plays it again from its start (${fromStart.toFixed(2)} s)`);
    // Played on, paused, then Delete; the audience window reloaded (OBS, F5) meanwhile; Ctrl+Z: the reloaded window
    // keeps no place of it, so the host's copy doesn't either: both on its first frame, not one at its old time.
    const svId = await stageItem.getAttribute('data-stage-item');
    const svIn = (pg) => pg.locator(`[data-stage-items] [data-el="${svId}"] video`);
    /** Both copies of the stage video, once they have loaded and their autoplay moment has passed. */
    const bothCopies = async () => {
      for (const pg of [sp, sa]) await svIn(pg).waitFor();
      for (const pg of [sp, sa]) await pg.waitForFunction((v) => v.readyState >= 1, await svIn(pg).elementHandle());
      await sp.waitForTimeout(1700);
      const at = async (pg) => svIn(pg).evaluate((v) => ({ t: +v.currentTime.toFixed(2), paused: v.paused }));
      return { host: await at(sp), audience: await at(sa) };
    };
    await sa.waitForFunction((s) => document.querySelector(s).currentTime > 2, audStage);
    await stageRow.getByRole('button', { name: 'Pause' }).click();
    await waitPaused(sa, audStage, true);
    await waitPaused(sp, stageVideo, true);
    await stageItem.click();
    await sp.keyboard.press('Delete');
    await svIn(sp).waitFor({ state: 'detached' });
    await svIn(sa).waitFor({ state: 'detached' });
    await sa.reload();
    await sa.waitForFunction(() => document.querySelectorAll('video').length > 0);
    await sp.waitForTimeout(800);
    await sp.keyboard.press('Control+z');
    const afterReload = await bothCopies();
    assert(
      afterReload.host.paused && afterReload.audience.paused && afterReload.host.t < 1 && afterReload.audience.t < 1,
      `the audience window reloaded while the stage video was off: Ctrl+Z brings it back on its first frame in both windows (${JSON.stringify(afterReload)})`,
    );
    await stageRow.getByRole('button', { name: 'Play' }).click();
    await waitPaused(sa, audStage, false);
    // 📌 On every screen, playing: back on the board and on another clue, it goes on playing (the same player).
    await stageItem.click({ button: 'right' });
    await sp
      .getByRole('menu')
      .getByRole('menuitem', { name: /On every screen/ })
      .click();
    await sa.locator(audStage).evaluate((v) => (v.dataset.mark = '1'));
    await sp.keyboard.press('Escape');
    await sp.keyboard.press('Shift+Escape');
    await boardIn(stageBoxIn(sp)).waitFor();
    await sp.waitForTimeout(500);
    await boardTilesIn(boardIn(stageBoxIn(sp)))
      .nth(1)
      .click();
    await sp.locator('.stage-box [data-slide]').waitFor();
    // (The same element: the one marked before. The board's own video may still be on its way out.)
    const marked = () =>
      sa.evaluate(() => {
        const v = document.querySelector('[data-stage-items] video[data-mark="1"]');
        return v ? { mark: v.dataset.mark, paused: v.paused, t: v.currentTime } : { mark: null, paused: true, t: 0 };
      });
    const t0 = (await marked()).t;
    await sa.waitForTimeout(700);
    const pinned = await marked();
    assert(
      pinned.mark === '1' && !pinned.paused && pinned.t > t0,
      `a 📌 pinned stage video playing goes on playing as a clue opens, the same player (${JSON.stringify({ t0, ...pinned })})`,
    );
    // 🚪 Exit (Keep & leave) with the audience window left open, the pinned video paused partway; Resume game: the game
    // resumed starts the stage videos from their first frame in both windows (the audience window's copy doesn't go
    // back to where it was while the host's starts over).
    await sa.waitForFunction((s) => document.querySelector(s).currentTime > 1.5, `[data-stage-items] [data-el="${svId}"] video`);
    await stageRow.getByRole('button', { name: 'Pause' }).click();
    await sa.waitForFunction((s) => document.querySelector(s).paused, `[data-stage-items] [data-el="${svId}"] video`);
    await sp.getByRole('button', { name: '🚪 Exit' }).click();
    await sp.waitForTimeout(450); // (a click right away is ignored: a double-click guard)
    await keepAndLeave(sp);
    await svIn(sa).waitFor({ state: 'detached' });
    await sp.getByRole('button', { name: 'Resume game' }).click();
    await sp.getByRole('button', { name: /Separate audience window/ }).click();
    const resumed = await bothCopies();
    assert(
      resumed.host.paused && resumed.audience.paused && resumed.host.t < 1 && resumed.audience.t < 1,
      `🚪 Exit and Resume game with the audience window open: the stage video starts on its first frame in both windows (${JSON.stringify(resumed)})`,
    );
    await stageRow.getByRole('button', { name: 'Play' }).click();
    await waitPaused(sa, audStage, false);
    // Dropped with the audience window open (the new item can reach it before its file): its row there ends up a
    // player's, not a missing file's.
    await sp.evaluate((b64) => {
      const bin = atob(b64);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([u, new Uint8Array(16)], 'other-zqxw.webm', { type: 'video/webm' }));
      const t = document.querySelector('[data-stage-box]');
      const r = t.querySelector('.stage').getBoundingClientRect();
      for (const type of ['dragover', 'drop'])
        t.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * 0.3, clientY: r.top + r.height * 0.5 }),
        );
    }, long.toString('base64'));
    await sa.locator(audStage).nth(1).waitFor();
    await sp.locator('.mc .item[aria-label="Stage video 2"] .time', { hasText: '/ 0:08' }).waitFor();
    assert(!(await sp.locator('.mc').innerText()).includes('missing'), 'a video dropped in two windows: its row is a player’s, not a missing file’s');
    // A stored file that can't be decoded (an .mp4 of noise): the warning as it's dropped, and a row that says so, with
    // no Open link button (it has no link).
    await sp.evaluate(
      (b64) => {
        const bin = atob(b64);
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const dt = new DataTransfer();
        dt.items.add(new File([u], 'broken-zqxw.mp4', { type: 'video/mp4' }));
        const t = document.querySelector('[data-stage-box]');
        const r = t.querySelector('.stage').getBoundingClientRect();
        for (const type of ['dragover', 'drop'])
          t.dispatchEvent(
            new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.8 }),
          );
      },
      Buffer.from(noise(50_000)).toString('base64'),
    );
    await toastsIn(sp).filter({ hasText: '⚠ This browser may not play that video. Try converting it to MP4 (H.264)' }).first().waitFor();
    const broken = sp.locator('.mc .item[aria-label="Stage video 3"]');
    await broken.locator('.msg', { hasText: 'This video won’t play in this browser.' }).waitFor();
    assert((await broken.getByRole('button').count()) === 0, 'a video that won’t play: a warning as it’s dropped, and its row says so, with no button');
    await svCtx.close();
  }

  // A wheel slice's video: it gets a media row, and Space and M reach it, as any clip on stage (it looped on with
  // sound, out of the host's reach).
  {
    const wheelCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const wp = await wheelCtx.newPage();
    wp.on('pageerror', (e) => errors.push('[wheel] ' + e.message));
    const wheelGame = {
      id: 'g_wheel_clip',
      version: 2,
      title: 'Wheel clip',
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
      players: [{ id: 'p1', name: 'Ann', color: '#e6194b' }],
      rounds: [{ id: 'r_show', name: 'Show', mode: 'slides', questionSlide: { background: { color: '#223344' }, elements: [] } }],
      media: [{ id: 'm_clip', name: 'prize.webm', mime: 'video/webm', size: clip.length, kind: 'video' }],
      audio: {},
      dice: [],
      theme: {},
      wheels: [
        {
          id: 'w_prize',
          name: 'Prize wheel',
          spinDurationMs: 300,
          removeAfterLanding: false,
          segments: [{ id: 's_clip', label: 'A clip', color: '#e6194b', weight: 1, media: 'm_clip' }],
        },
      ],
    };
    const wheelPack = resultsPath('stagemedia-wheel.brainrot');
    writeFileSync(wheelPack, await packGame(wheelGame, { m_clip: clip }));
    await wp.goto(pathToFileURL(file).href);
    await openGameFile(wp, wheelPack);
    await wp.getByText(/^Opened “/).waitFor();
    await wp.getByRole('button', { name: '▶ Play' }).click();
    await wp.getByRole('button', { name: 'Start game ▶' }).click();
    await wp.keyboard.press('w');
    await stageBoxIn(wp).locator('.wheel').waitFor();
    await wp.keyboard.press('w');
    const prize = '.stage-box .reveal video';
    await waitPaused(wp, prize, false);
    await wp.locator('.mc .item', { has: wp.locator('.ic', { hasText: '🎞️' }) }).waitFor();
    assert(true, "a wheel slice's video plays as it lands, with a media row");
    await wp.evaluate(() => document.activeElement?.blur());
    await wp.keyboard.press(' ');
    await waitPaused(wp, prize, true);
    await wp.keyboard.press('m');
    const quiet = await wp
      .waitForFunction((s) => document.querySelector(s).muted, prize, { timeout: 5000 })
      .then(
        () => true,
        () => false,
      );
    assert(quiet, 'and Space pauses it, M mutes it');
    await wheelCtx.close();
  }

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nStage media E2E passed.');
} catch (e) {
  await failureShots('stagemedia', browser);
  throw e;
} finally {
  await browser.close();
}
