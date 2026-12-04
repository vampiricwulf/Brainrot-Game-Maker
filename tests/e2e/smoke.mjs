// End-to-end smoke test of the built single-file app, opened from disk (file://) like a user would.
// Usage: npm run test:quick   (builds first; SCREENSHOTS=dir to save screenshots)
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const file = appFile();
const url = pathToFileURL(file).href;
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
// Keep the run hermetic: no third-party network (CI has internet, the dev sandbox doesn't).
await context.route(/(youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|google\.com)/, (r) => r.abort());
await context.tracing.start({ screenshots: true, snapshots: true });
const page = await context.newPage();

// On any failure, save a screenshot + Playwright trace to SCREENSHOTS (CI uploads it; test-results/ when unset).
let failing = false;
async function onFailure(e) {
  if (failing) return;
  failing = true;
  console.error(e);
  try {
    await failureShots('smoke', page);
    await context.tracing.stop({ path: `${failureDir()}/smoke-trace.zip` });
  } catch {
    /* best effort */
  }
  process.exit(1);
}
process.on('uncaughtException', onFailure);
process.on('unhandledRejection', onFailure);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
/** Set by answerDialog(): the step answers (and checks) the next dialog itself. */
let nextDialog = null;
/** Messages of the confirm() dialogs seen so far (all accepted, except those answerDialog() answers). */
const confirms = [];
page.on('dialog', (d) => {
  if (nextDialog) {
    const answer = nextDialog;
    nextDialog = null;
    return answer(d);
  }
  if (d.type() === 'prompt') return; // answered by the step that triggers it
  if (d.type() === 'alert') console.log('  [alert] ' + d.message());
  if (d.type() === 'confirm') confirms.push(d.message());
  d.accept();
});
/**
 * Runs `action`, answers the question it raises (OK or Cancel) and returns its message ('' if none came). The app asks
 * in its own window (role="alertdialog": its safe answer first, then OK); New and Open still use the browser's confirm().
 */
async function answerDialog(action, accept) {
  let message = null;
  nextDialog = (d) => {
    message = d.message();
    return accept ? d.accept() : d.dismiss();
  };
  await action();
  const ask = page.getByRole('alertdialog');
  for (let i = 0; i < 20 && message === null; i++) {
    if (await ask.count()) {
      message = await ask.locator('#ask-text').innerText();
      await ask.locator('.modal-foot button')[accept ? 'last' : 'first']().click();
      await ask.waitFor({ state: 'detached' });
      break;
    }
    await page.waitForTimeout(50);
  }
  nextDialog = null;
  return message ?? '';
}

/** Exit asks inline (a browser dialog would show on stream): answers Leave and returns what it asked. */
async function exitGame() {
  await page.getByRole('button', { name: 'Exit' }).click();
  const asked = await confirmStrip(page).innerText();
  // The ask ignores the second half of a double-click on Exit.
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  return asked;
}

// Test media generated in memory.
import { deflateSync } from 'node:zlib';
import {
  appFile,
  cardsTool,
  failureDir,
  failureShots,
  addClassicRounds,
  answerAsk,
  answerReplace,
  anyway,
  leaveAsks,
  boxHasAction,
  checkItem,
  dragBy,
  flowButton,
  flowIs,
  goOnCheck,
  mainButton,
  mainLabel,
  nameGame,
  noSelection,
  notYet,
  openGameFile,
  openRules,
  exportHtml,
  quick,
  selectedWords,
  stepButton,
  assert,
  launchChromium,
  awardRowIn,
  boardIn,
  boardTilesIn,
  confirmStrip,
  finalControlsIn,
  hostPanelIn,
  inspectorIn,
  playerRowsIn,
  roundRulesIn,
  setRoundRule,
  roundTabsIn,
  stageBoxIn,
  toastsIn,
  toolsRowIn,
  resultsPath,
  keepAndLeave,
  logIn,
  logRowsIn,
} from './helpers.mjs';
/** Solid-ish RGB PNG of the given size (a horizontal gradient). */
function bigPng(w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round((x / w) * 255);
      raw[o + 1] = 80;
      raw[o + 2] = Math.round((y / h) * 255);
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function png() {
  // 2×2 red PNG
  return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
}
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
/** A one-second WebM clip, recorded in the page (node has no video encoder). */
async function webm() {
  const b64 = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
    const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start();
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `hsl(${i * 12} 80% 50%)`;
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
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const scoreOf = (i) => playerRowsIn(page).nth(i).locator('.score').innerText();
const tile = (i) => boardTilesIn(boardIn(stageBoxIn(page))).nth(i);
// Used tiles stay enabled in the host's view (so they can be right-clicked back), but are marked used.
const isUsed = (i) => tile(i).evaluate((e) => e.classList.contains('used') && e.getAttribute('aria-disabled') === 'true');

await page.goto(url);
await addClassicRounds(page);
// ℹ About: version, build and links; in a browser it explains the data stays in this browser (no folders).
await page.getByRole('button', { name: /^More:/ }).click();
await page.getByRole('menuitem', { name: 'ℹ About' }).click();
const about = page.getByRole('dialog', { name: 'About Brainrot Games Maker' });
const aboutText = await about.innerText();
assert(
  /Version\s+\d+\.\d+\.\d+ \(single HTML file\)/.test(aboutText) && /Build\s+(\w{7,}, )?\d{4}-\d\d-\d\d/.test(aboutText),
  'About shows the version and build',
);
assert(
  aboutText.includes("kept in this browser's storage") &&
    (await about.getByRole('button', { name: /Open folder/ }).count()) === 0 &&
    (await page.getByRole('status').filter({ hasText: 'folder on this PC' }).count()) === 0,
  'in a browser, About says the data stays in the browser (no folders, no desktop notice)',
);
{
  // Its lines start at one edge (nothing said about updates yet: Latest release isn't pushed right by an empty status),
  // and its links that open the browser say so with ↗, as the app's other outside links do.
  const left = async (name) => Math.round((await about.getByRole('link', { name }).boundingBox()).x);
  const lefts = [await left(/How to host/), await left(/^Latest release/), await left(/^Report an issue/)];
  assert(new Set(lefts).size === 1, `ℹ About’s Guide, Latest release and Problems lines start at one edge (${lefts.join(', ')})`);
  const links = await about.locator('a[target="_blank"]').evaluateAll((as) => as.map((a) => a.textContent.trim()));
  assert(links.length >= 6 && links.every((t) => t.endsWith('↗')), `ℹ About’s outside links end in ↗ (${links.join(' | ')})`);
}
await page.keyboard.press('Escape');
await about.waitFor({ state: 'detached' });

// A shared link to the page shows what the app is (Discord, Slack, a search result).
assert(
  (await page.locator('head meta[name="description"]').getAttribute('content'))?.includes('game shows') &&
    (await page.locator('head meta[property="og:title"]').getAttribute('content')) === 'Brainrot Games Maker' &&
    (await page.locator('head meta[property="og:description"]').count()) === 1,
  'the page has a description and link-preview tags',
);
// With JavaScript off it says so, not "Loading…" for good.
{
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const np = await nojs.newPage();
  await np.goto(url);
  const shown = await np.locator('body').innerText();
  assert(shown.includes('needs JavaScript') && !shown.includes('Loading…'), 'with JavaScript off, the page says it needs JavaScript instead of “Loading…”');
  await nojs.close();
}

await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
await page.locator('.cat textarea').first().fill('Memes');
await page.locator('.tile').first().click();
// Select the slide's main text box on the canvas, then type in the inspector.
async function typeOnSlide(text) {
  await page.locator('.canvas .hit').first().click();
  await inspectorIn(page).locator('textarea').fill(text);
}
await typeOnSlide('This frog became a meme');

// Resize with the right-middle handle: width grows, left edge stays put.
const posBox = inspectorIn(page).locator('section:has(h4:text("Position"))');
const num = (label) => posBox.getByLabel(label, { exact: true }).inputValue().then(Number);
const [x0, w0] = [await num('X'), await num('W')];
const h = page.locator('.frame .handle').nth(4).boundingBox();
const hb = await h;
await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
await page.mouse.down();
await page.mouse.move(hb.x - 100, hb.y + hb.height / 2, { steps: 5 });
await page.mouse.up();
const [x1, w1] = [await num('X'), await num('W')];
assert(x1 === x0 && w1 < w0, `resize handle shrinks width and keeps the left edge (w ${w0}→${w1}, x ${x0}→${x1})`);
// Rotated 90°: dragging the bottom-middle handle downward on screen should still be a sane resize.
await posBox.getByLabel('W', { exact: true }).fill('400');
await posBox.getByLabel('H', { exact: true }).fill('200');
await posBox.getByLabel('Rotation°').fill('90');
const wR = await num('W');
const cx0 = (await num('X')) + (await num('W')) / 2;
const hb2 = await page.locator('.frame .handle').nth(4).boundingBox();
await page.mouse.move(hb2.x + hb2.width / 2, hb2.y + hb2.height / 2);
await page.mouse.down();
await page.mouse.move(hb2.x + hb2.width / 2, hb2.y + 60, { steps: 5 });
await page.mouse.up();
const w2 = await num('W');
const cx1 = (await num('X')) + w2 / 2;
assert(w2 > wR && Math.abs(cx1 - cx0) < 2, `rotated resize grows along the element's own axis (w ${wR}→${w2}, center x steady)`);
await posBox.getByLabel('Rotation°').fill('0');
await posBox.getByLabel('W', { exact: true }).fill(String(w0));
await posBox.getByLabel('H', { exact: true }).fill('900');
await posBox.getByLabel('X', { exact: true }).fill(String(x0));
await posBox.getByLabel('Y', { exact: true }).fill('90');

// Media: upload an image and a short audio clip onto the question slide.
await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
let [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload image file…' }).click()]);
await fc.setFiles({ name: 'pepe.png', mimeType: 'image/png', buffer: bigPng(200, 100) });
await page.locator('.canvas img').waitFor();
assert(true, 'image added to the slide');

// Image editor: rotate 90°, flip, brighten, crop 1:1, meme text, sticker, brush → Apply.
await page.getByRole('button', { name: '✎ Edit image…' }).click();
const ie = page.locator('[aria-label="Edit image"]');
await ie.locator('.canvas-host canvas').waitFor();
await ie.getByRole('button', { name: '⟳ 90°' }).click();
await ie.getByRole('button', { name: '⇋ Flip H' }).click();
// (Adjust starts folded, so a tool's options are in sight.)
await ie.locator('summary', { hasText: 'Adjust' }).click();
await ie.locator('.slider', { hasText: 'Brightness' }).locator('input').fill('140');
await ie.getByRole('button', { name: '✂ Crop' }).click();
await ie.getByRole('button', { name: '1:1' }).click();
await ie.getByRole('button', { name: '✓ Done cropping' }).click();
// The preview re-renders in requestAnimationFrame: wait for the square (cropped) canvas, then
// measure positions at action time so clicks never use a stale layout.
await page.waitForFunction(() => {
  const c = document.querySelector('[aria-label="Edit image"] .canvas-host canvas');
  return !!c && c.width === c.height;
});
const imgbox = ie.locator('.imgbox');
const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const at = async (fx, fy) => {
  await frames();
  const b = await imgbox.boundingBox();
  return { x: b.width * fx, y: b.height * fy };
};
await ie.getByRole('button', { name: '🅣 Text' }).click();
await imgbox.click({ position: await at(0.5, 0.2) });
await ie.locator('#ie-text').fill('WHEN THE FROG');
await ie.getByRole('button', { name: '😂 Sticker' }).click();
await imgbox.click({ position: await at(0.8, 0.8) });
assert((await ie.getByRole('button', { name: 'Delete sticker' }).count()) === 1, 'sticker placed on the image');
await ie.getByRole('button', { name: '🖌 Draw' }).click();
await imgbox.hover({ position: await at(0.03, 0.97) });
await page.mouse.down();
{
  const b = await imgbox.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
}
await page.mouse.up();
assert(await ie.getByRole('button', { name: 'Undo stroke' }).isEnabled(), 'brush stroke drawn');
await shot('1a-image-editor');
assert((await ie.locator('header .hint').first().innerText()).includes('100×100'), 'image editor output is 100×100 after rotate + 1:1 crop');
await ie.getByRole('button', { name: 'Apply' }).click();
await ie.waitFor({ state: 'detached' });
const dims = await page
  .locator('.canvas img')
  .first()
  .evaluate((i) => new Promise((res) => (i.complete ? res([i.naturalWidth, i.naturalHeight]) : (i.onload = () => res([i.naturalWidth, i.naturalHeight])))));
assert(dims[0] === 100 && dims[1] === 100, `edited image replaces the original on the slide (${dims.join('×')})`);
// Double-clicking the image on the slide reopens the image editor.
const center = (b) => [b.x + b.width / 2, b.y + b.height / 2];
await page.mouse.dblclick(...center(await page.locator('.canvas img').first().boundingBox()));
await ie.locator('.canvas-host canvas').waitFor();
assert(
  (await ie.locator('#ie-text').count()) === 0 && (await ie.getByRole('button', { name: 'Use original' }).count()) === 1,
  'double-click reopens the edits non-destructively (original kept)',
);
// Esc inside the caption field only leaves the field; the edits are still there.
await ie.getByRole('button', { name: '🅣 Text' }).click();
await imgbox.click({ position: await at(0.3, 0.92) });
await ie.locator('#ie-text').fill('BOTTOM TEXT');
await ie.locator('#ie-text').press('Escape');
assert((await ie.count()) === 1 && (await ie.locator('#ie-text').inputValue()) === 'BOTTOM TEXT', 'Esc in the caption field keeps the image editor open');
// Aspect-locked crop: the top edge handle works and every drag keeps the box square.
await ie.getByRole('button', { name: '✂ Crop' }).click();
await ie.getByRole('button', { name: '1:1' }).click();
const cropBox = () => ie.locator('.crop').boundingBox();
const c0 = await cropBox();
await page.mouse.move(...center(await ie.locator('.ch.n').boundingBox()));
await page.mouse.down();
await page.mouse.move(c0.x + c0.width / 2, c0.y + c0.height * 0.3, { steps: 4 });
await page.mouse.up();
const c1 = await cropBox();
assert(
  c1.height < c0.height - 10 && Math.abs(c1.width / c1.height - 1) < 0.03,
  `1:1 crop: dragging the top edge shrinks the box and keeps it square (${Math.round(c1.width)}×${Math.round(c1.height)})`,
);
await page.mouse.move(...center(await ie.locator('.ch.se').boundingBox()));
await page.mouse.down();
await page.mouse.move(c1.x + c1.width + 900, c1.y + c1.height + 40, { steps: 4 });
await page.mouse.up();
const c2 = await cropBox();
assert(Math.abs(c2.width / c2.height - 1) < 0.03, `1:1 crop stays square when dragged past the image edge (${Math.round(c2.width)}×${Math.round(c2.height)})`);
const seAt = center(await ie.locator('.ch.se').boundingBox());
await page.mouse.move(...seAt);
await page.mouse.down();
await page.mouse.move(seAt[0] - 80, seAt[1], { steps: 4 });
await page.mouse.up();
const c3 = await cropBox();
assert(
  c3.width < c2.width - 40 && Math.abs(c3.width / c3.height - 1) < 0.03 && Math.abs(c3.x - c2.x) < 2 && Math.abs(c3.y - c2.y) < 2,
  `1:1 crop: a corner dragged straight in shrinks the box, square, from the opposite corner (${Math.round(c2.width)} → ${Math.round(c3.width)}×${Math.round(c3.height)})`,
);
// Cancel asks in the editor's header before throwing the edits away (a browser dialog would show on stream when
// it's opened mid-show); Esc keeps editing. The slide keeps the earlier result.
const asked = confirms.length;
await ie.getByRole('button', { name: 'Cancel', exact: true }).click();
const discardAsk = ie.getByRole('group', { name: 'Discard your image edits?' });
await discardAsk.waitFor();
await page.keyboard.press('Escape');
assert((await discardAsk.count()) === 0 && (await ie.count()) === 1, 'Esc while it asks keeps editing');
assert(await leaveAsks(page), 'with image edits not applied, closing the tab asks first');
await ie.getByRole('button', { name: 'Cancel', exact: true }).click();
await page.waitForTimeout(450);
await discardAsk.getByRole('button', { name: 'Discard' }).click();
await ie.waitFor({ state: 'detached' });
assert(confirms.length === asked, 'Cancel with unsaved edits asks first, in the editor');
assert(!(await leaveAsks(page)), 'and once they’re discarded, closing the tab asks nothing');
const dims2 = await page
  .locator('.canvas img')
  .first()
  .evaluate((i) => [i.naturalWidth, i.naturalHeight]);
assert(dims2.join('×') === '100×100', 'cancelled edits leave the slide image as it was');
await page.getByRole('button', { name: '🔊 Sound', exact: true }).click();
[fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload sound file…' }).click()]);
await fc.setFiles({ name: 'beep.wav', mimeType: 'audio/wav', buffer: wav(3) });
await inspectorIn(page).getByText('Autoplay when the slide appears').waitFor();
await inspectorIn(page).getByLabel('Autoplay when the slide appears').uncheck();
assert(true, 'audio added with autoplay off');
await inspectorIn(page).getByLabel('Show a speaker icon on the slide').check();
await page.getByRole('tab', { name: /Answer/ }).click();
await typeOnSlide('Who is Pepe?');
await shot('1-clue-editor');
await page.getByRole('button', { name: 'Done' }).click();

// ---------- Slide editor ergonomics, on a scratch clue (category 4, $400) ----------
await page.locator('.tile').nth(9).click();
const hits = () => page.locator('.canvas .hit').count();
const insp = inspectorIn(page);
const rect = (loc) => loc.evaluate((e) => e.getBoundingClientRect().toJSON());
// Laptop screens: the slide fits beside the inspector, fully on screen, never over the fields above it.
for (const [w, h] of [
  [1280, 720],
  [1366, 768],
  [1536, 864],
]) {
  await page.setViewportSize({ width: w, height: h });
  await frames();
  const cv = await rect(page.locator('.canvas'));
  const notes = await rect(page.locator('.quick textarea').nth(2));
  const onTop = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('.quick') !== null,
    [notes.x + notes.width / 2, notes.y + notes.height / 2],
  );
  assert(
    cv.bottom <= h && cv.top >= notes.bottom && onTop,
    `${w}×${h}: the slide canvas fits on screen and covers nothing (canvas ${Math.round(cv.top)}–${Math.round(cv.bottom)})`,
  );
}
await page.setViewportSize({ width: 1400, height: 900 });
await frames();
// Double-click a text box: the cursor lands in its text field. Typing with the box selected goes there too.
await page.mouse.dblclick(...center(await page.locator('.canvas .hit').first().boundingBox()));
assert(
  await page.evaluate(() => document.activeElement === document.querySelector('.insp textarea')),
  'double-clicking a text box puts the cursor in its text field',
);
await page.locator('.canvas .hit').first().click();
await page.keyboard.type('Typed');
assert((await insp.locator('textarea').inputValue()) === 'Typed', 'typing with a text box selected edits its text');
await page.locator('.canvas .hit').first().click();
const bold = insp.getByRole('button', { name: 'Bold' });
const boldWas = await bold.getAttribute('aria-pressed');
await page.keyboard.press('Control+b');
assert((await bold.getAttribute('aria-pressed')) !== boldWas, 'Ctrl+B toggles bold on the selected text');
await page.keyboard.press('Control+b');
const names = [...(await page.locator('.se').ariaSnapshot()).matchAll(/- button "([^"]*)"/g)].map((m) => m[1].trim());
const glyphs = names.filter((n) => [...new Intl.Segmenter().segment(n)].length <= 1);
assert(names.length > 20 && glyphs.length === 0, `slide editor buttons all have real names${glyphs.length ? ` (not: ${glyphs.join(' ')})` : ''}`);
// Shrink-to-fit follows new text at once, and shrinks a long word rather than breaking it.
const mainFit = () =>
  page.evaluate(() => {
    const t = document.querySelector('.canvas .text');
    const i = t.firstElementChild;
    return {
      fits: i.scrollHeight <= t.clientHeight,
      lines: Math.round(i.scrollHeight / parseFloat(getComputedStyle(i).lineHeight)),
      size: parseFloat(t.style.fontSize),
    };
  });
await page
  .locator('.quick textarea')
  .first()
  .fill(
    'Which famous frog meme started life in a 2005 comic by Matt Furie, became a symbol of everything online, and then got its own documentary film about who owns a meme? Name it.',
  );
let fit = await mainFit();
assert(fit.fits && fit.size < 110, `a 180-character question shrinks to fit straight away (${fit.size}px)`);
await page.locator('.canvas .hit').first().click();
assert(/showing \d+/.test(await insp.locator('.fitted').innerText()), 'the inspector shows the size the text is drawn at');
await page.locator('.quick textarea').first().fill('SUPERCALIFRAGILISTICEXPIALIDOCIOUS');
fit = await mainFit();
assert(fit.lines === 1, `a long word stays on one line (${fit.size}px)`);
await page.locator('.quick textarea').first().fill('Typed');

// Undo: pressed at once, it never skips the latest change, and it survives switching slides.
await page.getByRole('button', { name: '🅣 Text' }).click();
assert((await hits()) === 2, 'added a second text box');
// Shift pressed during a drag keeps the move on one axis. Held from the press, it only takes that
// item out of the selection: the rest of the selection doesn't move.
const secondBox = page.locator('.canvas .hit').last();
const [sx0, sy0] = [await num('X'), await num('Y')];
let from = center(await secondBox.boundingBox());
await page.mouse.move(...from);
await page.mouse.down();
await page.mouse.move(from[0] + 30, from[1] + 5, { steps: 2 });
await page.keyboard.down('Shift');
await page.mouse.move(from[0] + 90, from[1] + 25, { steps: 3 });
await page.mouse.up();
await page.keyboard.up('Shift');
assert((await num('X')) > sx0 + 20 && (await num('Y')) === sy0, 'Shift pressed during a drag keeps the move on one axis');
await page.keyboard.down('Shift');
await page
  .locator('.canvas .hit')
  .first()
  .click({ position: { x: 20, y: 20 } });
from = center(await secondBox.boundingBox());
await page.mouse.move(...from);
await page.mouse.down();
await page.mouse.move(from[0] + 80, from[1] + 40, { steps: 3 });
await page.mouse.up();
await page.keyboard.up('Shift');
assert(
  (await page.locator('.canvas .layer > .frame').count()) === 1 && (await num('X')) === 120 && (await num('Y')) === 90,
  'Shift+press on a selected item deselects it without dragging the rest',
);
await page.locator('.canvas .hit').last().click();
await page.keyboard.press('Delete');
await page.keyboard.press('Control+z');
assert((await hits()) === 2, 'Delete then an immediate Ctrl+Z brings the text box back');
await page.locator('.canvas .hit').last().click();
await page.keyboard.press('Delete');
assert((await page.locator('.notice').innerText()).includes('Deleted text box'), 'deleting says what was deleted');
await page.getByRole('tab', { name: /Answer/ }).click();
await page.getByRole('tab', { name: /Question/ }).click();
await page.keyboard.press('Control+z');
assert((await hits()) === 2, 'undo history survives switching to the answer slide and back');
await page.locator('.canvas .hit').last().click();
await page.keyboard.press('Delete');
await page.locator('.notice').getByRole('button', { name: 'Undo' }).click();
assert((await hits()) === 2, 'the Deleted notice has a working Undo button');
// Preview is look-only: keys don't edit the (hidden) selection.
await page.locator('.canvas .hit').last().click();
await page.getByRole('button', { name: '▶ Preview' }).click();
await page.keyboard.press('Backspace');
assert((await insp.count()) === 0, 'the inspector hides while previewing');
await page.keyboard.press('Escape');
assert(
  (await page.getByRole('button', { name: '▶ Preview' }).count()) === 1 && (await hits()) === 2,
  'Esc stops the preview, and Backspace during it deleted nothing',
);

// Esc closes what's open over the slide (the Shape menu, draw mode, the link box), not the clue editor.
const clueOpen = async () => (await page.locator('[aria-label="Edit clue"]').count()) === 1;
const shapeBtn = page.getByRole('button', { name: '◼ Shape ▾' });
await shapeBtn.click();
await page.keyboard.press('Escape');
assert(
  (await page.getByRole('button', { name: '▭ Rectangle' }).count()) === 0 &&
    (await clueOpen()) &&
    (await shapeBtn.evaluate((b) => b === document.activeElement)),
  'Esc closes the Shape menu (focus goes back to its button), not the clue',
);
const shapeWidth = (await shapeBtn.boundingBox()).width;
await shapeBtn.click();
await page.getByRole('button', { name: '✏️ Freehand line…' }).click();
assert(
  (await page.locator('.ribbon', { hasText: 'DRAWING' }).count()) === 1 &&
    (await page.getByRole('button', { name: '■ Stop' }).boundingBox()).width === shapeWidth,
  "draw mode says so on the slide, and ■ Stop takes the Shape button's place at the same width (the toolbar doesn't move)",
);
// The line shows as it's drawn in the color it's saved with (it was yellow, then turned white on letting go).
{
  const cv = await page.locator('.canvas').boundingBox();
  await page.mouse.move(cv.x + cv.width * 0.3, cv.y + cv.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(cv.x + cv.width * 0.5, cv.y + cv.height * 0.4, { steps: 4 });
  const stroke = await page.locator('.draw polyline').getAttribute('stroke');
  assert(stroke === '#ffffff', `a line being drawn is white, as it's saved (${stroke})`);
}
await page.keyboard.press('Escape');
await page.mouse.up();
assert((await page.locator('.draw').count()) === 0 && (await clueOpen()), 'Esc stops drawing, not the clue');
await page.getByRole('button', { name: '🌐 Link' }).click();
await page.locator('.canvas').click({ position: { x: 3, y: 3 } });
await page.keyboard.press('Escape');
assert((await page.locator('.linkbox').count()) === 0 && (await clueOpen()), 'Esc closes the link box, not the clue');
// The drawpad deselects the slide (nothing selected sits behind it) and keeps its keys: E picks its eraser, and
// Delete doesn't reach the slide.
await page.locator('.canvas .hit').last().click();
await page.getByRole('button', { name: '◼ Shape ▾' }).click();
await page.getByRole('button', { name: '🖌 Drawpad…' }).click();
assert((await page.locator('.canvas .handle').count()) === 0, 'opening the drawpad clears the slide selection');
await page.keyboard.press('e');
await page.keyboard.press('Delete');
assert((await page.getByRole('button', { name: '🧽 Eraser' }).getAttribute('aria-pressed')) === 'true', 'E in the drawpad picks its eraser');
await page.keyboard.press('Escape');
assert(
  (await page.locator('[aria-label="Drawpad"]').count()) === 0 && (await hits()) === 2 && (await clueOpen()),
  'keys in the drawpad stay there, and Esc closes just the drawpad',
);

// Preview plays sound: the audio clip and the video play unmuted, and stop with the preview.
await page.getByRole('button', { name: '🔊 Sound', exact: true }).click();
assert(
  await page
    .locator('.picker')
    .getByLabel('Paste a link')
    .evaluate((e) => e === document.activeElement),
  'a picker opens with its link field ready for a paste',
);
await page.locator('.picker .item', { hasText: 'beep.wav' }).click();
await page.getByRole('button', { name: '🎞️ Video' }).click();
[fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload video file…' }).click()]);
await fc.setFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: await webm() });
await page.locator('.canvas video').waitFor();
const media = () => page.locator('.canvas audio, .canvas video');
await page.getByRole('button', { name: '▶ Preview' }).click();
await page.waitForFunction(() => [...document.querySelectorAll('.canvas audio, .canvas video')].every((m) => !m.paused && m.currentTime > 0));
assert((await media().evaluateAll((els) => els.map((m) => m.muted).join())) === 'false,false', 'preview plays the audio and the video with sound');
await page.getByRole('button', { name: '■ Stop' }).click();
assert(await media().evaluateAll((els) => els.every((m) => m.paused)), 'stopping the preview stops them');
await page.getByRole('button', { name: 'Preview sound is on' }).click();
await page.getByRole('button', { name: '▶ Preview' }).click();
assert((await media().evaluateAll((els) => els.map((m) => m.muted).join())) === 'true,true', 'the preview sound toggle mutes them');
await page.getByRole('button', { name: '■ Stop' }).click();
await page.getByRole('button', { name: 'Preview sound is off' }).click();
for (let i = 0; i < 2; i++) {
  await page.locator('.canvas .hit').last().click();
  await page.keyboard.press('Delete');
}
assert((await hits()) === 2, 'removed the audio and the video again');

// A full-bleed image: its rotate handle stays on screen; locked, it can't be deleted; Alt+click reaches what's under it.
await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
await page.locator('.picker .item', { hasText: 'pepe.png' }).click();
for (const [k, v] of [
  ['X', 0],
  ['Y', 0],
  ['W', 1920],
  ['H', 1080],
])
  await posBox.getByLabel(k, { exact: true }).fill(String(v));
const cvBox = await rect(page.locator('.canvas'));
const rot = await rect(page.locator('.frame .rot'));
assert(
  rot.top >= cvBox.top && rot.bottom <= cvBox.bottom && rot.left >= cvBox.left && rot.right <= cvBox.right,
  'a full-bleed image keeps its rotate handle inside the canvas',
);
// The handles are drawn above the image's own hit box, so each one (the knob inside the image, the
// inner half of a resize handle) is what the pointer gets, even just off the slide on the pasteboard.
const onTopAt = (sel, dx, dy) =>
  page.locator(sel).evaluateAll(
    (els, [ox, oy]) =>
      els.every((el) => {
        const b = el.getBoundingClientRect();
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        const layer = el.closest('.layer').getBoundingClientRect();
        // Towards the element's centre by (dx, dy), or away from it when negative.
        const x = cx + Math.sign(layer.x + layer.width / 2 - cx) * ox;
        const y = cy + Math.sign(layer.y + layer.height / 2 - cy) * oy;
        return document.elementFromPoint(x, y) === el;
      }),
    [dx, dy],
  );
assert(await onTopAt('.frame .rot', 0, 0), "the rotate handle inside a full-bleed image isn't covered by the image");
assert(await onTopAt('.frame .handle', 4, 4), 'every resize handle can be grabbed on its inner half');
assert(await onTopAt('.frame .handle', -2, -2), 'and just off the slide (handles spill onto the pasteboard)');
const knobAt = center(await page.locator('.frame .rot').boundingBox());
await page.mouse.move(...knobAt);
await page.mouse.down();
await page.mouse.move(knobAt[0] + 150, knobAt[1] + 60, { steps: 5 });
await page.mouse.up();
assert(
  (await num('Rotation°')) !== 0 && (await num('X')) === 0 && (await num('Y')) === 0,
  `dragging that handle rotates the image in place (${await num('Rotation°')}°)`,
);
await posBox.getByLabel('Rotation°').fill('0');
await page.locator('.itembar').getByRole('button', { name: '🔒 Lock' }).click();
// Clicks on the slide go through a locked item, so select it in the Layers list (its top row).
await page.locator('.layers-box .row').first().locator('.name').click();
await page.keyboard.press('Delete');
const barLocked = async () => (await page.locator('.itembar').getByRole('button', { name: '🔒 Lock' }).getAttribute('aria-pressed')) === 'true';
assert((await hits()) === 3 && (await barLocked()), 'a locked image survives Delete');
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
assert((await hits()) === 1, 'Ctrl+A then Delete skips the locked image');
await page.keyboard.press('Control+z');
assert((await hits()) === 3, 'and Ctrl+Z brings the text boxes back');
// Alt+click walks down everything under the pointer from the top, locked items included: first the
// locked image, then the text box under it (the second one, whose style differs from the other slides').
const mid = center(await page.locator('.canvas .hit').nth(1).boundingBox());
await page.keyboard.down('Alt');
await page.mouse.click(...mid);
assert((await barLocked()) && (await insp.locator('h4', { hasText: 'Picture' }).count()) === 1, 'Alt+click reaches the locked image on top');
await page.mouse.click(...mid);
await page.keyboard.up('Alt');
assert((await insp.getByLabel('Text', { exact: true }).count()) === 1, 'Alt+click selects the text box under the image');
// "Use this style elsewhere" restyles at once and can be undone. A clue offers its category first (5 clues each).
const scopeBox = page.getByRole('combobox', { name: 'Which slides get this style' });
assert((await scopeBox.inputValue()) === 'cat-q', 'Use this style elsewhere starts on "Questions in this category"');
await scopeBox.selectOption('cat-qa');
const confirmsBefore = confirms.length;
await insp.getByRole('button', { name: 'Apply' }).click();
const styled = await page.locator('.notice').innerText();
assert(/^Style applied to (9|10) slides/.test(styled), `"Questions + answers in this category" restyles that category's slides (${styled})`);
await page.locator('.notice').getByRole('button', { name: 'Undo' }).click();
await page.getByRole('combobox', { name: 'Which slides get this style' }).selectOption('round-q');
await insp.getByRole('button', { name: 'Apply' }).click();
assert(
  confirms.length === confirmsBefore && (await page.locator('.notice').innerText()).includes('Style applied'),
  'Use this style elsewhere restyles at once (no browser dialog), then offers Undo',
);
await page.locator('.notice').getByRole('button', { name: 'Undo' }).click();

// Copy/paste: the copy lands offset, Ctrl+X cuts, newer text or a link on the clipboard wins.
const xNow = () => posBox.getByLabel('X', { exact: true }).inputValue().then(Number);
const xCopied = await xNow();
await page.keyboard.press('Control+c');
await page.keyboard.press('Control+v');
assert((await hits()) === 4 && (await xNow()) === xCopied + 30, 'a pasted copy lands 30px down-right of the original');
await page.keyboard.press('Control+x');
assert((await hits()) === 3 && (await page.locator('.notice').innerText()).startsWith('Cut '), 'Ctrl+X cuts the selected item (and says so)');
const pasteText = (text, type = 'text/plain') =>
  page.evaluate(
    ([t, ty]) => {
      const dt = new DataTransfer();
      dt.setData(ty, t);
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    },
    [text, type],
  );
await pasteText('Some newer words');
assert(
  (await hits()) === 4 && (await insp.locator('textarea').inputValue()) === 'Some newer words',
  'text copied elsewhere since pastes as that text, not the old items',
);
await pasteText('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await page.locator('.canvas .card').waitFor();
assert((await hits()) === 5, 'a pasted YouTube link becomes a YouTube element');
// A picture dragged from another tab: a (mocked) file host that allows downloads, so a copy is saved in the game.
await context.route('https://media.example.test/**', (r) =>
  r.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: bigPng(160, 90) }),
);
await page.locator('.canvas').evaluate((c) => {
  const dt = new DataTransfer();
  dt.setData('text/uri-list', 'https://media.example.test/dropped.png');
  const r = c.getBoundingClientRect();
  c.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.x + 100, clientY: r.y + 100, bubbles: true, cancelable: true }));
});
await page.waitForFunction(() => document.querySelectorAll('.canvas .hit').length === 6);
assert((await page.locator('.linkbox').count()) === 0, 'a link dropped from another tab adds its picture to the slide');
// Preview is look-only (the add buttons are off), a YouTube embed keeps its own clicks, and a click
// anywhere else on the slide goes back to editing.
await page.getByRole('button', { name: '▶ Preview' }).click();
assert(await page.getByRole('button', { name: '🅣 Text' }).isDisabled(), "the toolbar can't add items while previewing");
const ytFrame = await rect(page.locator('.canvas iframe'));
const ytHit = await page.evaluate(
  ([x, y]) => {
    const e = document.elementFromPoint(x, y);
    return e ? `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}` : 'nothing';
  },
  [ytFrame.x + ytFrame.width * 0.75, ytFrame.y + ytFrame.height * 0.75],
); // clear of the dropped image
assert(ytHit.startsWith('iframe'), `the YouTube embed can be clicked in the preview (${ytHit})`);
const cvNow = await rect(page.locator('.canvas'));
await page.mouse.click(cvNow.right - 4, cvNow.bottom - 4);
assert((await page.getByRole('button', { name: '▶ Preview' }).count()) === 1 && (await hits()) === 6, 'a click on the slide stops the preview');
await page.getByRole('button', { name: 'Done' }).click();

// ---------- Keyboard-first clue entry: type, Tab, type, Ctrl+Enter (category 6) ----------
await page.locator('.tile').nth(5).click();
for (const n of [1, 2, 3]) {
  assert(await page.evaluate(() => document.activeElement?.getAttribute('placeholder') === 'Type the question…'), `clue ${n}: the Question field has focus`);
  await page.keyboard.type(`Q${n} question`);
  await page.keyboard.press('Tab');
  await page.keyboard.type(`A${n} answer`);
  if (n === 3) {
    // Clue 3's answer slide was never opened, yet the answer typed for it is an undo step there.
    await page.getByRole('tab', { name: /Answer/ }).click();
    const answerField = page.locator('.quick textarea').nth(1);
    await page.keyboard.press('Control+z');
    assert((await answerField.inputValue()) === '', 'Ctrl+Z on the answer slide undoes the answer typed while it was hidden');
    await page.keyboard.press('Control+y');
    assert((await answerField.inputValue()) === 'A3 answer', 'and Ctrl+Y puts it back');
    break;
  }
  await page.getByRole('tab', { name: /Answer/ }).click();
  await page.keyboard.press('Control+Enter');
  assert(
    (await page.getByRole('tab', { name: /Question/ }).getAttribute('aria-selected')) === 'true',
    `Ctrl+Enter moves to the next clue on its Question slide`,
  );
}
assert((await page.getByText('Click to type the question').count()) === 0, 'the empty-slide placeholder is gone once there is text');
await page.getByRole('button', { name: 'Done' }).click();
// Right after an undo (or redo), opening another tab and coming back must not jump back to the undone place. (CI was
// fast enough to do this inside the old 1.5 s window half the time, and the clue editor reopened over the board.)
await page.getByRole('button', { name: '🎨 Theme' }).click();
await page.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
assert((await page.getByRole('dialog', { name: 'Edit clue' }).count()) === 0, "a tab opened right after a redo doesn't reopen the redone clue");
const col6 = await Promise.all([5, 11, 17].map((i) => page.locator('.tile').nth(i).innerText()));
assert(
  col6.every((t, i) => t.includes(`Q${i + 1} question`) && !t.includes('No answer')),
  'three clues written from the keyboard show on the board with their answers',
);

// A second clue with a YouTube link (should fall back to "Open on YouTube" if it can't embed).
await page.locator('.tile').nth(1).click();
await page.getByRole('button', { name: '🌐 Link' }).click();
await page.locator('.linkbox').getByLabel('Paste a link').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42');
await page.locator('.linkbox').getByLabel('Paste a link').press('Enter');
await page.locator('.canvas .card').waitFor();
assert(true, 'YouTube link added (editor shows a thumbnail card)');
await page.getByRole('button', { name: 'Done' }).click();

// The final round can be renamed.
await page.getByRole('button', { name: 'Final Jeopardy!', exact: true }).click();
await page.locator('.grid input[data-round-name]').fill('Final Brainrot');
assert((await page.getByRole('button', { name: 'Final Brainrot', exact: true }).count()) === 1, 'final round renamed (editor nav follows)');
assert(
  (await roundRulesIn(page).first().locator('[data-round-gist]').innerText()).includes('at 0 or less: can play'),
  'a new Final lets players with 0 or less play (as ⚖ Game rules say)',
);
await setRoundRule(page, '[data-round-nonpositive]', 'sit');

// The Final is a round of its own, with its own mode bar and slide editor.
assert((await page.locator('.ra .mode-chip').innerText()).includes('Final Jeopardy'), 'the Final round shows its mode');
const finSe = page.locator('.se');
const finHits = () => finSe.locator('.canvas .hit').count();
await finSe.locator('.canvas .hit').first().click();
await inspectorIn(finSe).locator('textarea').fill('FINAL QUESTION TEXT');
await finSe.locator('.canvas .hit').first().click();
await page.keyboard.press('Control+c');
await page.keyboard.press('Control+v');
assert((await finHits()) === 2, 'Ctrl+C / Ctrl+V work on the Final slide');
await page.keyboard.press('Delete');
await finSe.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
await page.locator('.picker .item', { hasText: 'pepe.png' }).click();
await page.mouse.dblclick(...center(await finSe.locator('.canvas img').boundingBox()));
await ie.getByRole('button', { name: '😂 Sticker' }).click();
await imgbox.click({ position: await at(0.5, 0.5) });
await page.keyboard.press('Delete');
assert(
  (await ie.getByRole('button', { name: 'Delete sticker' }).count()) === 0 && (await finHits()) === 2,
  'Delete in an image editor opened from the Final only removes the sticker',
);
await ie.getByRole('button', { name: 'Cancel' }).click();
await ie.waitFor({ state: 'detached' });
await finSe.locator('.canvas .hit').last().click();
await page.keyboard.press('Delete');
// The tiebreaker has its own tab under End: ＋ Add tiebreaker turns it on in one click.
await page.getByRole('button', { name: 'Add tiebreaker (optional)' }).click();
assert(await page.getByLabel('Include a tiebreaker clue').isChecked(), '＋ Add tiebreaker turns it on and opens its page');
await page.locator('.se .canvas .hit').first().click();
await inspectorIn(page.locator('.se')).locator('textarea').fill('TIEBREAKER TEXT');
assert((await page.getByRole('button', { name: 'Tiebreaker', exact: true }).count()) === 1, 'the tiebreaker is edited on its own tab');
await page.getByLabel('Include a tiebreaker clue').uncheck();
assert((await page.getByRole('button', { name: 'Add tiebreaker (optional)' }).count()) === 1, 'the nav shows ＋ Add tiebreaker (optional) while it is off');

// Theme: Brainrot Neon with the plates on top.
await page.getByRole('button', { name: '🎨 Theme' }).click();
await page.getByRole('button', { name: 'Brainrot Neon', exact: true }).click();
await page.getByRole('combobox', { name: 'Plates', exact: true }).selectOption('top');
// (Hidden names the standings' key, S.)
const barHidden = await page.getByRole('combobox', { name: 'Plates', exact: true }).locator('option[value=hidden]').innerText();
assert(barHidden === 'Hidden (show them with S, the standings)', `the plates' Hidden points to S (${barHidden})`);
// The preview starts on the round last open (the Final), and shows any round.
const previewing = await page.getByLabel('Preview', { exact: true }).evaluate((e) => e.selectedOptions[0].text);
assert(previewing.includes('Final'), `the theme preview starts on the round last open (${previewing})`);
await page.getByLabel('Preview', { exact: true }).selectOption({ index: 0 });
await boardIn(page.locator('.preview')).waitFor();
const previewTile = await boardTilesIn(boardIn(page.locator('.preview')))
  .nth(1)
  .evaluate((e) => getComputedStyle(e).backgroundColor);
assert(previewTile === 'rgb(22, 0, 46)', `theme preview uses the neon tile color (${previewTile})`);
await shot('2a-theme');

// A weighted "Punishment Wheel" (Bankrupt is ~certain) with a score effect, used by the 5th tile.
await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
await page.getByRole('button', { name: '＋ Add wheel' }).click();
await page.getByLabel('Wheel name').fill('Punishment Wheel');
await page.getByLabel('Spin (s)').fill('1');
const segs = page.locator('.seg');
await segs.nth(3).getByRole('button', { name: 'Delete slice' }).click();
await segs.nth(2).getByRole('button', { name: 'Delete slice' }).click();
await segs.nth(0).locator('input.label').fill('Bankrupt');
await segs.nth(0).locator('.w input').fill('100000');
await segs
  .nth(0)
  .getByRole('button', { name: /^▸ More/ })
  .click();
// (When it lands: ＋ points puts a score card first, and Set score is always a card.)
await segs.nth(0).getByRole('button', { name: '＋ points' }).click();
await segs.nth(0).getByLabel('What it does to the score').selectOption('setScore');
const cardTick = segs.nth(0).getByLabel('Host confirms as a card');
assert((await cardTick.isChecked()) && (await cardTick.isDisabled()), 'a Set score is always a card: its Host confirms as a card tick is ticked and greyed');
await segs.nth(1).locator('input.label').fill('Sing a song');
assert((await segs.count()) === 2, 'wheel editor: slices added/removed, weights and score effect set');
await page.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
await page.locator('.tile').nth(4).click();
await page.getByRole('combobox', { name: /^Type/ }).selectOption('wheel');
await page.getByLabel('Which wheel').selectOption({ label: 'Punishment Wheel' });
await page.getByLabel('⬚ Empty tile (not played)').check();
assert(await page.getByLabel('Which wheel').isDisabled(), 'an empty tile disables its wheel picker like its other fields');
await page.getByLabel('⬚ Empty tile (not played)').uncheck();
await page.getByRole('button', { name: 'Done' }).click();
assert((await page.locator('.tile').nth(4).innerText()).includes('🎡'), 'tile marked as a wheel tile');

// A Daily Double on the 4th tile.
await page.locator('.tile').nth(3).click();
await page.getByRole('combobox', { name: /^Type/ }).selectOption('dailyDouble');
await page.getByRole('button', { name: 'Done' }).click();
assert((await page.locator('.tile').nth(3).innerText()).includes('DD'), 'tile marked as Daily Double in the editor');
await shot('2-round-editor');

// The players are added on the pre-game screen (▶ Play), and kept with the game.
await page.getByRole('button', { name: '▶ Play' }).click();
for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '＋ Add player' }).click();
assert((await page.locator('.player').count()) === 3, 'added 3 players');
const colors = await page.locator('.player input[type=color]').evaluateAll((els) => els.map((e) => e.value));
assert(new Set(colors).size === 3, 'players got unique colors');
// ⚖ Game rules › Wagers go up to their score, or at least: 2000 unless set; a bad entry keeps the last; blank is 2000.
await openRules(page);
const floorBox = page.locator('[data-wager-floor]');
const floorLine = floorBox.locator('xpath=following-sibling::span');
assert(
  (await floorBox.inputValue()) === '2000' && (await floorLine.innerText()) === '$2,000 for a player with less',
  'the wager floor starts at 2000, said with the points symbol',
);
await floorBox.fill('500');
await floorBox.press('Tab');
assert((await floorLine.innerText()) === '$500 for a player with less', `set to 500, its line says $500 (${await floorLine.innerText()})`);
for (const bad of ['-5', '12.5']) {
  await floorBox.fill(bad);
  await floorBox.press('Tab');
  assert((await floorBox.inputValue()) === '500', `${bad} is refused: the floor stays 500`);
}
await floorBox.focus();
await floorBox.press('Control+a');
await page.keyboard.type('e');
await floorBox.press('Tab');
assert((await floorBox.inputValue()) === '500', 'a non-number typed in (e) keeps 500, not the default');
await floorBox.fill('');
await floorBox.press('Tab');
assert((await floorBox.inputValue()) === '2000' && (await floorLine.innerText()) === '$2,000 for a player with less', 'blank goes back to 2000');
await floorBox.fill('500');
await floorBox.press('Tab');
// Kept with the game in the editor: ◀ Back to editor, then ▶ Play again, still 500.
await page.getByRole('button', { name: '◀ Back to editor' }).click();
await page.getByRole('button', { name: '▶ Play' }).click();
await openRules(page);
assert((await page.locator('[data-wager-floor]').inputValue()) === '500', 'the wager floor set in ⚖ Game rules is kept with the game in the editor');
await page.getByRole('button', { name: 'Start game ▶' }).click();
// Round intro: title card → tiles fill in → categories revealed on N.
await page.locator('.round-name').waitFor();
assert((await page.locator('.round-name').evaluate((e) => getComputedStyle(e).color)) === 'rgb(57, 255, 20)', 'theme applies in play (neon values)');
assert((await page.locator('.round-name').innerText()) === 'Jeopardy!', 'round intro title card shows');
await page.locator('.title-card').click();
await boardTilesIn(boardIn(page)).first().waitFor();
await page.getByRole('button', { name: /Reveal category 1 of/ }).waitFor();
assert(true, 'clicking the title card advances the intro');
assert((await boardIn(page).locator('.header .title').count()) === 0, 'categories hidden until revealed');
await page.keyboard.press('n');
await boardIn(page).locator('.header .title').first().waitFor();
assert((await boardIn(page).locator('.header .title').count()) === 1, 'N reveals one category at a time');
await page.getByRole('button', { name: 'Skip intro' }).click();
assert((await boardIn(page).locator('.header .title').count()) === 6, 'skip intro shows the full board');
assert((await page.locator('.score-area.bar-top').count()) === 1, 'score bar sits on top per the theme');
await shot('3-board');

await boardTilesIn(boardIn(page)).first().click();
await page.locator('.full').waitFor();
assert(await page.getByText('This frog became a meme').isVisible(), 'question shown');
assert(await page.locator('.full img').isVisible(), 'question image shown');
await page.locator('.mc .item').waitFor();
assert(true, 'host media controls list the audio clip');
await page.locator('.mc .item button').first().click();
await page.waitForFunction(() => document.querySelector('.mc .item button')?.textContent?.includes('⏸'));
assert(true, 'audio plays from the host controls');
await page.locator('.mc .item button').first().click();
await page.waitForFunction(() => document.querySelector('.mc .item button')?.textContent?.includes('▶'));
// The sound's icon on the slide plays and pauses it; it doesn't reveal the answer.
const soundIcon = stageBoxIn(page).locator('.full button.icon');
await soundIcon.click();
await page.waitForFunction(() => document.querySelector('.mc .item button')?.textContent?.includes('⏸'));
assert((await page.getByText('Who is Pepe?').count()) === 0, "clicking the slide's sound icon plays it, without revealing the answer");
await page.waitForTimeout(500); // past the double-click guard
await soundIcon.click();
await page.waitForFunction(() => document.querySelector('.mc .item button')?.textContent?.includes('▶'));
assert((await page.getByText('Who is Pepe?').count()) === 0, 'clicking it again pauses it');

await page.keyboard.press('1');
await page.keyboard.press('2');
await awardRowIn(page).locator('input').fill('350');
await awardRowIn(page).locator('input').press('Enter');
assert((await scoreOf(0)) === '$350' && (await scoreOf(1)) === '$350', 'custom amount awarded to two players');
assert((await scoreOf(2)) === '$0', 'third player untouched');
// Enter in the Amount box hands the keys back: the next number selects a player instead of typing "3502".
await page.keyboard.press('2');
assert((await awardRowIn(page).locator('input').inputValue()) === '350', 'Amount keeps 350 after Enter (the box lets go of the keys)');
assert((await playerRowsIn(page).nth(1).locator('.sel').getAttribute('aria-pressed')) === 'true', 'the next number key selects player 2');
await page.keyboard.press('2');
assert(await page.getByText('Pick who answered').isVisible(), 'with nobody selected the panel explains how to score');
await page.keyboard.press('Enter');
await page.getByText('Select a player first').waitFor();
assert(true, 'Enter with nobody selected says why nothing happened');
// Picking someone puts it away (then nobody again, as before).
await page.keyboard.press('1');
assert((await toastsIn(page, { hasText: 'Select a player first' }).count()) === 0, 'picking a player puts “Select a player first” away');
await page.keyboard.press('1');
await playerRowsIn(page).nth(2).locator('button.wrong').click();
assert((await scoreOf(2)) === '−$200', 'quick wrong deducts the clue value');
// Marked on this clue: the chip says so, and the same quick button is off (a second ✘ would take the points again).
assert(
  (await playerRowsIn(page).nth(2).locator('.mark').innerText()) === '✘ −$200' && (await playerRowsIn(page).nth(2).locator('button.wrong').isDisabled()),
  'a player marked ✘ shows “✘ −$200” on their chip, and their ✘ is off for this clue',
);
assert(await playerRowsIn(page).nth(1).locator('button.right').isDisabled(), 'a player already awarded on this clue can’t be ✔ again (＋ Award still can)');
// One-click correct: awards the value and makes that player the picker. (Marked ✘ already: a switch, the ✘ taken back.)
await playerRowsIn(page).nth(2).locator('button.right').click();
assert((await scoreOf(2)) === '$200', 'quick ✔ after their ✘ switches the verdict: the clue value, the ✘ taken back');
assert(
  await playerRowsIn(page)
    .nth(2)
    .evaluate((e) => e.classList.contains('picker')),
  'the player marked right becomes the picker (★)',
);
await page.keyboard.press('Control+z');
assert((await scoreOf(2)) === '−$200', 'Ctrl+Z takes the quick ✔ back');
assert((await toastsIn(page).innerText()).includes('Undid +$400 (Player 3, ✘ → ✔)'), 'the undo toast says what was undone');
assert(
  (await toastsIn(page).locator('button').count()) === 0 && (await toastsIn(page).evaluate((e) => getComputedStyle(e).pointerEvents)) === 'none',
  'the toast has no buttons and lets clicks through to the host nav row under it',
);
// Points were given for this clue, so it can't be cancelled back onto the board (it could be scored twice).
assert(await flowButton(page, 'putback').isDisabled(), 'Put back (keep tile) is off once points were given');
await page.keyboard.press('Shift+Escape');
await page.getByText('Points were given for this clue').waitFor();
assert((await stageBoxIn(page).locator('.full').count()) === 1, 'Shift+Esc keeps a scored clue open and says why');
await shot('4-clue-scored');

await stageBoxIn(page).locator('.full').click();
await page.getByText('Who is Pepe?').waitFor();
assert(true, 'clicking the question slide reveals the answer');
await page.waitForTimeout(500); // past the double-click guard
await page.keyboard.press('r');
await page.getByText('This frog became a meme').waitFor();
assert((await page.getByText('Who is Pepe?').count()) === 0, 'R hides an accidentally revealed answer again');
await flowButton(page, 'reveal', '👁 Reveal answer').click();
await page.getByText('Who is Pepe?').waitFor();
assert(await flowButton(page, 'reveal', '🙈 Hide answer').isVisible(), 'reveal button turns into Hide answer');
await page.keyboard.press('Escape');
await boardIn(page).waitFor();
assert(await isUsed(0), 'tile marked used after returning to board');
// A used tile can be put back: right-click it on the host's board (its own menu, which says who scored it), then play it again.
await tile(0).click({ button: 'right', force: true });
assert((await page.getByRole('menu').innerText()).includes('Player 1 +$350, Player 2 +$350, Player 3 −$200'), 'right-clicking a used tile says who scored it');
await page.getByRole('menuitem', { name: '↩ Put back on the board' }).click();
assert(!(await isUsed(0)), 'its menu puts a used tile back on the board');
await confirmStrip(page)
  .getByText(/^Memes \$200 is back on the board: /)
  .waitFor();
assert(
  !(await toastsIn(page).allInnerTexts()).some((t) => t.includes('is back on the board')) &&
    (await confirmStrip(page).getByRole('button', { name: '↶ Take them back' }).isVisible()),
  'putting it back, the strip says which tile came back and who keeps points (↶ Take them back), with no toast besides',
);
await confirmStrip(page).getByRole('button', { name: 'Keep them' }).click();
await tile(0).click();
await page.locator('.full').waitFor();
// Player 3 picked with no points (on this play of it): ＋ Award is green, never blue, and ▦ Done ▶ board (the blue button
// once the answer shows) asks first, offering the points there; Not yet leaves the clue as it was.
await page.keyboard.press('3');
assert(
  (await awardRowIn(page).locator('button.primary').count()) === 0 && (await flowIs(page, '👁 Reveal answer')),
  'someone picked: ＋ Award is green, the blue button is still 👁 Reveal answer',
);
await page.keyboard.press('r');
await page.getByText('Who is Pepe?').waitFor();
await mainButton(page, '▦ Done ▶ board').click();
await checkItem(page, 'picked').waitFor();
assert(
  (await goOnCheck(page).getAttribute('data-goon')) === 'loss' &&
    (await quick(page, '✔ Right Player 3 $200 ▶ board').isVisible()) &&
    (await quick(page, '✔ Right').evaluate((b) => !b.classList.contains('primary'))),
  '▦ Done ▶ board with Player 3 picked and no points asks first: “Before you go on”, with ✔ Right Player 3 $200 ▶ board (green, not blue)',
);
await goOnCheck(page, { ready: true }).waitFor();
await notYet(page).click();
await goOnCheck(page).waitFor({ state: 'detached' });
assert((await stageBoxIn(page).locator('.full').count()) === 1, 'Not yet leaves the clue open');
await page.waitForTimeout(700); // past Not yet's bounce guard: an Esc right after it does nothing
await page.keyboard.press('Escape');
await boardIn(page).waitFor();
assert(await isUsed(0), 'the reopened tile is used again after playing it (Esc closes at once, asking nothing)');
await tile(0).click({ force: true });
assert((await page.locator('.full').count()) === 0, 'clicking a used tile does nothing');

// YouTube tile: either it embeds, or the host gets the "Open on YouTube" fallback.
await boardTilesIn(boardIn(page)).nth(1).click();
await page.locator('.mc .item').waitFor();
await page.waitForFunction(() => /Open on YouTube|↗/.test(document.querySelector('.mc')?.textContent ?? ''), null, { timeout: 15000 });
assert(true, 'YouTube clue offers the Open-on-YouTube button to the host');
await shot('5b-youtube');
// (Its answer shown first: Esc then uses the tile up, as ▦ Done does.)
await page.keyboard.press('r');
await page.keyboard.press('Escape');
await boardIn(page).waitFor();
// A misclicked tile can be cancelled without using it up (Shift+Esc or the Cancel button).
await tile(2).click();
await page.locator('.full').waitFor();
await page.keyboard.press('Shift+Escape');
await boardIn(page).waitFor();
assert(!(await isUsed(2)), 'Shift+Esc cancels a clue and keeps its tile playable');
await page.getByRole('button', { name: /↶ Reopen Category 2/ }).waitFor();
assert(true, 'the host panel offers to reopen the last tile closed');
// "↩ Put back on the board… ▾" is a menu: the arrow keys look through it (nothing is put back until one is picked with Enter), and
// the keys go to the tile put back after, where the arrows, Enter and the shortcuts work. (Focused after a key, as the
// keyboard would: Enter opens it.)
const reopenBtn = page.getByRole('button', { name: /Put back on the board…/ });
await reopenBtn.focus();
await page.keyboard.press('Enter');
await page.getByRole('menuitem', { name: 'Memes $200' }).waitFor();
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowUp');
assert((await isUsed(0)) && (await isUsed(1)), 'looking through the reopen menu with the arrow keys puts nothing back');
await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Memes $200');
await page.keyboard.press('Enter');
await page.waitForFunction(() => !document.querySelectorAll('.stage-box .board .tile')[0].classList.contains('used'));
assert(
  (await isUsed(1)) && (await tile(0).evaluate((b) => b === document.activeElement)),
  'Enter puts the tile picked back, and only that one; the keys go to that tile (not ↩ Put back on the board…)',
);
await page.keyboard.press('1');
assert((await playerRowsIn(page).nth(0).locator('.sel').getAttribute('aria-pressed')) === 'true', 'number keys work right after reopening from the menu');
await page.keyboard.press('1');
await tile(0).click();
await page.locator('.full').waitFor();
await page.keyboard.press('Escape');
await boardIn(page).waitFor();

// Closing a tile and putting one back are steps too: Ctrl+Z first opens the tile closed last again (as it was), then
// (asking first, as that's from before the clue) takes back putting it back; Ctrl+Y twice closes it again.
await page.keyboard.press('Control+z');
await page.locator('.full').waitFor();
assert((await toastsIn(page).innerText()).includes('Undid Memes $200 closed'), 'Ctrl+Z first opens the tile closed last again');
await page.keyboard.press('Control+z');
assert(
  (await toastsIn(page).innerText()) === 'Undo Memes $200 back on the board (from before this clue)? Ctrl+Z again',
  `on the clue, Ctrl+Z for a step from before it asks first (${await toastsIn(page).innerText()})`,
);
await page.keyboard.press('Control+z');
assert((await toastsIn(page).innerText()).includes('Undid Memes $200 back on the board'), 'then takes back the tile put back');
await page.keyboard.press('Control+Shift+z');
await page.keyboard.press('Control+Shift+z');
await boardIn(page).waitFor();
assert(await isUsed(0), 'Ctrl+Y twice: it’s closed again');
// (Player 3 back at $0, typed.)
await playerRowsIn(page).nth(2).locator('.score').click();
await page.keyboard.type('0');
await page.keyboard.press('Enter');
assert((await scoreOf(2)) === '$0', 'a score typed in its box');
// Esc while editing a score cancels the edit.
await playerRowsIn(page).nth(2).locator('.score').click();
await page.keyboard.type('777');
await page.keyboard.press('Escape');
assert((await scoreOf(2)) === '$0', 'Esc while editing a score leaves it unchanged');
await shot('5-board-after');

// Crash recovery: reload and resume.
await page.waitForTimeout(300);
await page.reload();
// (A one-window game, the window on stream: it reopens on the game's cover, not the editor with the clues to play.)
await page.locator('.boot-cover').waitFor();
assert((await boardTilesIn(boardIn(page)).count()) === 0, 'reloaded mid-game in one window: the cover, no board of clues on screen');
// On a phone the title's shadow shrinks with the words (a fixed 6px read as a second copy of them).
await page.setViewportSize({ width: 390, height: 844 });
{
  const { fs, sh } = await page.locator('.boot-cover .cover-card').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { fs: parseFloat(cs.fontSize), sh: cs.textShadow };
  });
  const off = parseFloat((sh.match(/(-?[\d.]+)px/) ?? [])[1] ?? 'NaN');
  assert(off > 0 && off <= fs * 0.06, `the cover's title shadow scales with its size on a phone (${sh} on ${fs}px)`);
}
await page.setViewportSize({ width: 1400, height: 900 });
await page.locator('.boot-cover').getByRole('button', { name: 'Resume game' }).click();
// Resume asks how the game is shown, with the same cards as before the game.
assert((await page.locator('.mode-ask .mode').count()) === 2, 'Resume asks: single window or the audience window');
await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
await boardIn(page).waitFor();
assert((await scoreOf(0)) === '$350', 'scores survive a reload');
assert(await isUsed(0), 'used tiles survive a reload');

// Dual-window mode: the audience window never shows the answer before reveal.
const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
await boardIn(aud).waitFor();
assert(true, 'audience window opened and synced the board');
await page.keyboard.press('a');
await page.waitForTimeout(300);
assert(!aud.isClosed(), 'A never closes the audience window (it only opens or focuses it)');
await boardTilesIn(boardIn(page)).nth(2).click();
await page.locator('.info .a').waitFor();
assert((await page.locator('.info .a').innerText()) === '—', 'host info panel shows the answer slot');
await aud.locator('.full').waitFor();
assert(
  (await page.getByText(/Click to type/).count()) + (await aud.getByText(/Click to type/).count()) === 0,
  'an empty slide shows no editor placeholder in play',
);
await page.keyboard.press('1');
await page.keyboard.press('Enter');
await aud.getByText('+$200').waitFor();
assert(true, 'score pop shows in the audience window');
await page.keyboard.press('Escape');
await boardIn(aud).waitFor();
await boardIn(aud).locator('.tile.used').nth(1).waitFor();
assert(
  await boardTilesIn(boardIn(aud))
    .nth(2)
    .evaluate((e) => e.classList.contains('used')),
  'audience board shows the used tile',
);
if (shots) await aud.screenshot({ path: `${shots}/6-audience.png` });
if (shots) await page.screenshot({ path: `${shots}/7-host-dual.png` });
// Closing it asks inline (a browser dialog would show on stream): Keep it, then Close it.
await page.getByRole('button', { name: '📺 Audience ●' }).click();
assert((await confirmStrip(page).innerText()).includes('stream capture goes black'), 'closing the audience window asks first, inline');
await page.getByRole('button', { name: 'Keep it' }).click();
await page.waitForTimeout(200);
assert(!aud.isClosed(), 'Keep it leaves the audience window open');
await page.getByRole('button', { name: '📺 Audience ●' }).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: 'Close it' }).click();
if (!aud.isClosed()) await aud.waitForEvent('close', { timeout: 3000 });
assert(aud.isClosed(), 'audience window closes from the host');

// Wheel tile: the wheel opens full-screen; spin lands on the heavy slice; its score effect can be skipped.
await boardTilesIn(boardIn(page)).nth(4).click();
await page.locator('.ov .wheel').waitFor();
assert(true, 'wheel tile opens the wheel overlay');
// Its box: the wheel's name, Spin! first (its own, ringed while it's to do), and no Close: putting it away is the blue
// button's, ▦ Done ▶ board on a tile with nothing to ask.
const toolBox = hostPanelIn(page).locator('[data-tool-controls]');
// (Each button's words, then its key cap.)
const toolBar = () =>
  toolBox
    .locator('> .row')
    .first()
    .locator('button')
    .evaluateAll((bs) =>
      bs.map((b) =>
        [
          [...b.childNodes]
            .filter((n) => n.nodeName !== 'KBD')
            .map((n) => n.textContent)
            .join('')
            .trim(),
          b.querySelector('kbd')?.textContent,
        ]
          .filter(Boolean)
          .join(' '),
      ),
    );
let bar = await toolBar();
assert(
  bar[0] === '🎡 Spin! W' &&
    !bar.some((b) => b.includes('Close')) &&
    (await flowIs(page, '▦ Done ▶ board')) &&
    (await stepButton(toolBox, '🎡 Spin!').evaluate((b) => b.classList.contains('ring'))),
  `a wheel tile's box: Spin! first, ringed, no Close; the blue button is ▦ Done ▶ board (${bar.join(' | ')})`,
);
// The blue button before it's spun asks first: Spin! (W), or closing without it, the tile staying on the board.
await mainButton(page, '▦ Done ▶ board').click();
await checkItem(page, 'tool').waitFor();
assert(
  (await goOnCheck(page).getAttribute('data-goon')) === 'first' &&
    (await quick(page, '🎡 Spin!').isVisible()) &&
    (await anyway(page).innerText()).includes('Close without spinning (the tile stays on the board)'),
  'the blue button on a wheel tile not spun yet asks first (“First:”), with Spin! and a way to close it unspun',
);
await goOnCheck(page, { ready: true }).waitFor();
await anyway(page).click();
await page.getByText('Never spun: the tile stays on the board').waitFor();
assert(!(await isUsed(4)), 'closing a wheel tile before it spins keeps the tile on the board');
// (Spun at a laptop's 1280×720, where the one-window panel keeps one height and its action part scrolls.)
await page.setViewportSize({ width: 1280, height: 720 });
await boardTilesIn(boardIn(page)).nth(4).click();
await page.locator('.ov .wheel').waitFor();
await page.waitForTimeout(500); // past the double-click guard (a double-click on the tile doesn't spin it too)
// The box's Spin!: landed, the keys are on the blue button (▦ Done ▶ board), as after W.
await stepButton(toolBox, '🎡 Spin!').click();
await page.locator('.tc .result').waitFor({ timeout: 8000 });
assert((await page.locator('.tc .result').innerText()).includes('Bankrupt'), 'weighted spin lands on the heavy slice');
await page.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
bar = await toolBar();
assert(
  (await mainLabel(page)) === '▦ Done ▶ board' && bar[0] === '↻ Spin again W' && !bar.some((b) => b.includes('Close')),
  `the box's 🎡 Spin! spins it; landed, ↻ Spin again in its place, no Close; the blue ▦ Done ▶ board has the keys (${bar.join(' | ')})`,
);
await page.locator('.ov .card').waitFor();
assert((await page.locator('.ov .card .label').innerText()) === 'Bankrupt', 'result card revealed on screen');
// Its score effect comes with its Skip and Confirm in sight: above the clue's flow row, kept at the foot of the box's
// scrolling part, not under it.
await page.locator('.ac').waitFor();
for (const name of ['Skip', 'Confirm']) {
  const why = await boxHasAction(page.locator('.ac'), name);
  assert(!why, `at 1280×720 the score effect's ${name} is in sight as it comes, not under the flow row (${why})`);
}
// Esc with its score effect neither confirmed nor skipped: it asks in the check, as the blue button does (Esc again is
// "▦ Done without it"), and the wheel stays.
await page.keyboard.press('Escape');
await goOnCheck(page).waitFor();
assert(
  (await page.locator('.ov .wheel').count()) === 1 &&
    (await quick(page, '✔ Give').isVisible()) &&
    (await anyway(page).innerText()).replace(/\s+/g, ' ') === '▦ Done without it Esc again',
  `Esc with the score effect not given yet asks in the check (✔ Give …, “▦ Done without it” on Esc again), and the wheel stays (${await anyway(page).innerText()})`,
);
await goOnCheck(page, { ready: true }).waitFor();
await notYet(page).click();
await goOnCheck(page).waitFor({ state: 'detached' });
await page.locator('.tc .chip', { hasText: 'Player 3' }).first().click();
await page.locator('.ac').waitFor();
await page.locator('.ac').getByRole('button', { name: 'Skip' }).click();
assert((await scoreOf(0)) === '$550', 'skipping the score effect changes nothing');
// (While it waited, the score card was in sight, the box's first row scrolled up.)
await page.locator('.ac').waitFor({ state: 'detached' });
assert(
  await mainButton(page, '▦ Done ▶ board').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }),
  'then the blue ▦ Done ▶ board is in sight',
);
await page.setViewportSize({ width: 1400, height: 900 });
await shot('10-wheel');
await page.waitForTimeout(500);
await stageBoxIn(page).locator('.ov').click();
await page.locator('.ov').waitFor({ state: 'detached' });
assert(true, 'clicking the landed wheel closes it');
await page.keyboard.press('Escape');
await boardIn(page).waitFor();

// Daily Double: splash, wager (TV cap), then the question with the wager prefilled. (Past the double-click guard: the
// click that closed the wheel went back to the board.)
await page.waitForTimeout(500);
await boardTilesIn(boardIn(page)).nth(3).click();
await page.locator('.dd-text').waitFor();
assert(true, 'Daily Double splash shows');
// Esc on the splash backs out without burning the Daily Double (the question never showed).
await stageBoxIn(page).locator('.dd-text').click();
await page.keyboard.press('Escape');
await boardIn(page).waitFor();
assert(!(await isUsed(3)), 'Esc on the Daily Double splash keeps the tile');
await tile(3).click();
await page.locator('.dd-text').waitFor();
await page.locator('.dd .chip', { hasText: 'Player 2' }).click();
await page.locator('.dd input[type=number]').fill('99999');
const ddLimit = page.locator('.dd').getByLabel('Ignore the limit');
// (Show question ▶ is the blue button only: the box's Wager row ends with True Daily Double.)
assert(
  !(await ddLimit.isChecked()) && (await mainButton(page, 'Show question ▶').isEnabled()) && (await stepButton(hostPanelIn(page).locator('.dd')).count()) === 0,
  'the limit holds by default: Ignore the limit unticked (Show question ▶ only on the blue button)',
);
// (Player 2 has $350: the game's wager floor, set to 500 in ⚖ Game rules, is their max.)
assert(
  (await page.locator('.dd .max').innerText()) === 'Max $500 (their score, or $500 if they have less)',
  `the box says the max and the rule, from the game's floor (${await page.locator('.dd .max').innerText()})`,
);
// With the limit on, a wager over the cap stays: the blue button is never greyed; pressed, the keys stay in the Wager box
// and the status line says why.
assert(await mainButton(page, 'Show question ▶').isEnabled(), 'with the limit on, the blue Show question ▶ is still not greyed');
await mainButton(page, 'Show question ▶').click();
await page.getByText(/^Over Player 2’s max \(.+\): type less, or tick Ignore the limit$/).waitFor();
await page.waitForFunction(() => document.activeElement?.matches('.dd input[type=number]'));
assert((await page.locator('.dd-text').count()) === 1, 'a wager over the cap with the limit on: the question waits, the keys in the Wager box');
await page.locator('.dd input[type=number]').fill('500');
await mainButton(page, 'Show question ▶').click();
await page.locator('.dd-badge').waitFor();
assert(!(await page.locator('.dd-badge').innerText()).includes('500'), "viewers don't see the Daily Double wager until the host shows it");
await page.getByRole('button', { name: 'Show wager' }).click();
assert((await page.locator('.dd-badge').innerText()).includes('$500'), 'Show wager puts it on screen');
assert((await awardRowIn(page).locator('input').inputValue()) === '500', 'wager prefilled as the amount');
// Player 2 taken out by mistake (👥 Players), then Ctrl+Z: the Daily Double is theirs again (the badge, Enter).
await page.getByRole('button', { name: '👥 Players' }).click();
await page.getByRole('button', { name: 'Remove Player 2' }).click();
await page.locator('.modal .ask').getByRole('button', { name: 'Remove', exact: true }).click();
await page.getByRole('button', { name: 'Done', exact: true }).click();
await page.getByRole('dialog', { name: 'Players' }).waitFor({ state: 'detached' });
await page.locator('.dd-badge').waitFor({ state: 'detached' });
await page.keyboard.press('Control+z');
await page.locator('.dd-badge', { hasText: 'Player 2' }).waitFor();
assert(
  (await playerRowsIn(page).locator('.sel[aria-pressed="true"]').allInnerTexts()).join().includes('Player 2'),
  'the Daily Double’s player taken out and Ctrl+Z: theirs again, its badge on stream and them picked',
);
// (Past the second in which an Enter right after the question went up doesn't judge yet.)
await page.waitForTimeout(1100);
await page.keyboard.press('Enter');
assert((await scoreOf(1)) === '$850', 'Daily Double wager awarded to the chosen player');

// Timer: start a 1-second countdown and see TIME'S UP.
await page.locator('.tc input').fill('1');
await page.locator('.tc button', { hasText: 'Start 1s' }).click();
await page.locator('.timer').waitFor();
await page.getByText("TIME'S UP!").waitFor({ timeout: 5000 });
assert(true, "countdown runs out and shows TIME'S UP");
// A double-click on "Done ▶ board" never reaches the round navigation (it sits elsewhere, and is guarded).
await flowButton(page, 'done', '▦ Done ▶ board').dblclick();
await boardIn(page).waitFor();
await page.waitForTimeout(300);
assert((await page.locator('.final-label').count()) === 0 && (await page.locator('.round-name').count()) === 0, 'double-clicking Done stays on this round');
assert(await noSelection(page), `and selects no words (${await selectedWords(page)})`);
if (await hostPanelIn(page).locator('.backdrop').count()) await hostPanelIn(page).locator('.backdrop').click();

// Moving on with tiles left takes an inline second click.
await page.waitForTimeout(450); // round buttons ignore clicks right after they appear
await page.getByRole('button', { name: 'Next: Final Brainrot ▶' }).click();
await page.getByText('25 clues are left in Jeopardy! Go on to Final Brainrot?').waitFor();
assert((await page.locator('.final-label').count()) === 0, 'Next: Final Brainrot ▶ with tiles left asks before moving on, naming what it does');
assert((await page.evaluate(() => document.activeElement?.textContent)) === 'Keep playing', 'keyboard focus moves to Keep playing while it asks');
await page.getByRole('button', { name: 'Keep playing', exact: true }).click();
await page.getByRole('button', { name: 'Next: Final Brainrot ▶' }).click();
await page.waitForTimeout(450);
await confirmStrip(page).getByRole('button', { name: 'Next: Final Brainrot ▶', exact: true }).click();
// Like a board round, the Final opens on its title card; N (or a click) goes on.
await page.locator('.title-card .round-name').waitFor();
assert(/final brainrot/i.test(await page.locator('.title-card .round-name').innerText()), 'the Final opens on its title card');
await page.keyboard.press('n');
await page.locator('.round-name').waitFor({ state: 'detached' });
await finalControlsIn(page).waitFor();
// …and it can be undone: back to the board without a second round intro.
await page.getByRole('button', { name: '◀ Previous round (Jeopardy!)' }).click();
await boardIn(page).waitFor();
assert(
  (await page.locator('.round-name').count()) === 0 && (await boardIn(page).locator('.header .title').count()) === 6,
  'back from Final shows the board again, no intro',
);
await page.waitForTimeout(450);
await page.getByRole('button', { name: 'Next: Final Brainrot ▶' }).click();
await page.waitForTimeout(450);
await confirmStrip(page).getByRole('button', { name: 'Next: Final Brainrot ▶', exact: true }).click();

// Final Jeopardy: eligible players, private wagers, one-by-one reveal.
await finalControlsIn(page).waitFor();
assert((await page.locator('.round-name').count()) === 0, 'coming back to the Final skips its title card');
assert((await stageBoxIn(page).locator('.full').innerText()).toUpperCase().includes('FINAL BRAINROT'), 'renamed final round shows on screen');
assert(!(await page.locator('.final-label').count()), 'with no category, its name shows once (no small label over it)');
const eligible = await finalControlsIn(page).locator('.wagers input[data-plays]:checked').count();
assert(eligible === 2, 'players with $0 sit out of a Final that says so');
await page.getByText('Make your wagers…').waitFor();
const wagers = finalControlsIn(page).locator('.wagers input[data-wager]');
await wagers.nth(0).fill('300');
await wagers.nth(1).fill('0');
await mainButton(page, 'Show question ▶').click();
await page.locator('.timer').waitFor();
assert(true, 'Final question starts the think timer');
// (The think clock still running: 👁 Reveal answer asks first, and 👁 Reveal anyway shows it.)
await mainButton(page, '👁 Reveal answer').click();
await checkItem(page, 'clock').waitFor();
await goOnCheck(page, { ready: true }).waitFor();
await anyway(page).click();
await flowButton(page, 'reveal', '🙈 Hide answer').click();
await mainButton(page, '👁 Reveal answer').waitFor();
assert(true, 'final answer can be hidden again');
await page.waitForTimeout(500);
await stageBoxIn(page).locator('.full').click();
await mainButton(page, 'Start player reveals ▶').waitFor();
assert(true, 'clicking the final question reveals its answer');
await mainButton(page, 'Start player reveals ▶').click();
await page.locator('.spot').waitFor();
assert((await page.locator('.spot-wager').innerText()).includes('???'), 'wager hidden until shown');
const rows = finalControlsIn(page).locator('.pl');
// The reveal order: a row dragged by its grip above another moves up; Alt+↓ on its name moves it back down.
const revealOrder = () => finalControlsIn(page).locator('.pl .name').allInnerTexts();
const revealed = await revealOrder();
const topRow = await rows.nth(0).boundingBox();
await dragBy(page, rows.nth(1).locator('.grip'), { x: topRow.x + 40, y: topRow.y + 3 });
assert((await revealOrder()).join() === [...revealed].reverse().join(), 'a reveal row dragged above another moves up');
// Each row shows the key that spotlights it: the player's number, as on the chips (not the row's place).
const keyed = await rows.evaluateAll((els) => els.map((e) => [e.querySelector('.key')?.textContent, e.querySelector('.name')?.textContent]));
assert(
  keyed.length === 2 && keyed.every(([k, name]) => name === `Player ${k}`) && keyed[0][0] === '2',
  `each reveal row shows its spotlight key, the player's number (${keyed.map((x) => x.join(' ')).join(', ')})`,
);
await finalControlsIn(page).locator('.pl .name').first().focus();
await page.keyboard.press('Alt+ArrowDown');
assert((await revealOrder()).join() === revealed.join(), 'Alt+↓ on its name moves it back down');
await rows.nth(0).getByRole('button', { name: '✔ Right' }).click();
// N moves the spotlight on; it never ends the game while players are unjudged.
await page.keyboard.press('n');
await page.waitForFunction(() => document.querySelector('.spot-name')?.textContent === 'Player 2');
assert((await page.locator('.end h1').count()) === 0, 'N in the reveals spotlights the next player instead of ending the game');
const finishMsg = await answerDialog(async () => {
  await page.getByRole('button', { name: 'Finish now…' }).click();
  await page.getByText('1 player not judged yet · finish anyway?').waitFor();
}, false);
assert(finishMsg === '' && (await page.locator('.end h1').count()) === 0, 'Finish with a player unjudged asks first, inline (no browser dialog on stream)');
await page.getByRole('button', { name: 'Keep judging' }).click();
assert(
  (await page.locator('.spot').count()) === 1 && (await page.getByRole('button', { name: 'Finish now…' }).isVisible()),
  'Keep judging keeps the reveals going',
);
// The spotlit row's Show wager is the blue button's now: its slot is left empty (the other rows keep theirs, out of turn).
const spotWager = finalControlsIn(page).locator('.pl.cur button[aria-label^="Show wager"]');
assert(
  (await flowIs(page, 'Show their wager ▶')) && (await spotWager.evaluate((b) => getComputedStyle(b).visibility)) === 'hidden',
  'the reveals: the blue button is Show their wager ▶, and the spotlit row’s own Show wager is empty meanwhile',
);
await page.keyboard.press('n');
await page.waitForFunction(() => document.querySelector('.spot-wager')?.textContent?.includes('Wagered'));
assert(true, 'N shows the spotlit player’s wager');
await page.keyboard.press('x');
await shot('8-final-reveal');
assert((await page.locator('.spot-result').innerText()).includes('WRONG'), 'X marks the spotlit player wrong');
// Their wager was 0, and Undo still takes the judgment back (WRONG leaves the screen).
await page.keyboard.press('Control+z');
await page.locator('.spot-result').waitFor({ state: 'detached' });
assert(true, 'Undo takes back the judgment of a 0 wager too');
await page.keyboard.press('x');
await page.locator('.spot-result').waitFor();
await page.keyboard.press('n');
await finalControlsIn(page).locator('.armed').waitFor();
assert((await page.locator('.end h1').count()) === 0, 'with everyone judged, the first N only arms finishing');
await page.keyboard.press('n');
await page.locator('.end h1').waitFor();
assert(true, 'a second N finishes the game');
// A judgment can still be fixed from the end screen.
await page.getByRole('button', { name: '◀ Back to final reveals' }).click();
await page.locator('.spot').waitFor();
assert(await page.getByRole('button', { name: '🏆 Results ▶' }).isVisible(), 'the end screen goes back to the final reveals');
await page.getByRole('button', { name: '🏆 Results ▶' }).click();
await page.locator('.end h1').waitFor();
assert((await playerRowsIn(page).count()) === 3, 'score chips stay on the end screen so scores can be fixed');
// P1 550+300 = 850 ties P2 850-0 = 850.
assert(await hostPanelIn(page).locator('[data-tie]').getByText('Tie for first:').isVisible(), 'tie for first is detected');
assert(
  (await page.locator('.end h1').innerText()).startsWith('Tie for first: Player') && (await page.locator('.end canvas').count()) === 0,
  'the stream shows the tie, not a winner, and no confetti until it is settled',
);
assert((await page.locator('.end .rank').allInnerTexts()).join() === '1,1,3', 'the tied players share first place on stream');
// A tiebreaker roll-off says so, and its winner wins the game (Undo puts the tie back).
await page.getByRole('button', { name: '🏁 Roll-off for the win' }).click();
await page.locator('.stage .wrap .title', { hasText: 'Tiebreaker roll-off!' }).waitFor();
assert(!(await page.locator('.stage').innerText()).includes('Who goes first'), 'the tiebreaker roll-off is not "Who goes first"');
await page.keyboard.press('Escape');
await page.waitForFunction(() => /Player \d wins!/.test(document.querySelector('.end h1')?.textContent ?? ''));
const rollWinner = (await page.locator('.end h1').innerText()).replace(/ wins!.*/s, '');
assert((await hostPanelIn(page).innerText()).includes(`${rollWinner} won the tiebreaker roll-off`), `the roll-off's winner (${rollWinner}) wins the game`);
assert((await page.locator('.end li').first().innerText()).includes(rollWinner), 'and is first in the standings');
await page.getByRole('button', { name: 'Undo' }).click();
await hostPanelIn(page).locator('[data-tie]').getByText('Tie for first:').waitFor();
await page.getByRole('button', { name: '🏆 Declare co-winners' }).click();
await page.waitForFunction(() => document.querySelector('.end h1')?.textContent?.includes("It's a tie"));
assert(true, 'co-winners declared on the winner screen');
await shot('9-winner');
// They settle that tie only: scores fixed into a different tie leave that one open (Undo puts them back).
const fixScore = async (i, to) => {
  await playerRowsIn(page).nth(i).locator('.score').click();
  await hostPanelIn(page).locator('.score-edit').fill(to);
  await page.keyboard.press('Enter');
};
await fixScore(1, '0');
await page.waitForFunction(() => document.querySelector('.end h1')?.textContent?.includes('Player 1 wins'));
await fixScore(2, '850');
await hostPanelIn(page).locator('[data-tie]').getByText('Tie for first:').waitFor();
assert(
  (await page.locator('.end h1').innerText()).startsWith('Tie for first: Player 1 & Player 3') &&
    !(await hostPanelIn(page).innerText()).includes('Co-winners declared'),
  'co-winners declared for one tie don’t settle a different one (a score fixed since): it is open again',
);
await page.keyboard.press('Control+z');
await page.keyboard.press('Control+z');
await page.waitForFunction(() => document.querySelector('.end h1')?.textContent?.includes("It's a tie"));
assert(true, 'undoing the fixes brings the declared co-winners back');

// Tools work any time: wheel from the launcher with a confirmed score effect (undoable).
await page.getByRole('button', { name: '🎡 Wheel' }).click();
// A '?' typed into a text box is just a question mark, not the shortcuts list.
await page.locator('.tl textarea').click();
await page.keyboard.type('Who is next?');
assert((await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).count()) === 0, "typing '?' in the quick-wheel box doesn't open the shortcuts");
await page.locator('.tl textarea').fill('');
await page.getByRole('button', { name: 'Punishment Wheel', exact: true }).click();
// (From the tools row: its box's Spin!, and the blue button is Next ▶, which only puts it away.)
assert(await flowIs(page, 'Next ▶'), 'a wheel from the tools row: the blue button is Next ▶');
await stepButton(toolBox, '🎡 Spin!').click();
await page.locator('.ac').waitFor({ timeout: 8000 });
const deltaText = await page.locator('.ac .delta').first().innerText();
const allScores = async () => (await playerRowsIn(page).locator('.score').allInnerTexts()).join();
const scoresAre = (want) => page.waitForFunction((w) => [...document.querySelectorAll('.panel .p .score')].map((e) => e.innerText).join() === w, want);
const unbankrupt = await allScores();
await page.locator('.ac').getByRole('button', { name: 'Confirm' }).click();
await page.locator('.ac').waitFor({ state: 'detached' });
const bankrupt = await allScores();
assert(/−\$850/.test(deltaText) && bankrupt !== unbankrupt, `bankrupt previews the change (${deltaText}) and applies on Confirm (${bankrupt})`);
// Ctrl+Z of it (the points went to the wrong player) brings its card back; Ctrl+Y gives them again and the card goes.
await page.keyboard.press('Control+z');
await page.locator('.ac').waitFor();
await scoresAre(unbankrupt);
assert(true, 'Ctrl+Z of a confirmed score effect undoes it, and its card is back to confirm again');
await page.keyboard.press('Control+y');
await page.locator('.ac').waitFor({ state: 'detached' });
await scoresAre(bankrupt);
assert(true, 'Ctrl+Y gives it again, and the card goes again');
// A card skipped stays skipped: an Undo of the step before it doesn't bring it back.
await page.keyboard.press('w');
await page.locator('.ac').waitFor({ timeout: 8000 });
await page.locator('.ac').getByRole('button', { name: 'Skip' }).click();
await page.locator('.ac').waitFor({ state: 'detached' });
await page.keyboard.press('Control+z');
await scoresAre(unbankrupt);
assert((await page.locator('.ac').count()) === 0, 'score effect is undoable like any score change, and a skipped card stays hidden through it');
// And through a reload: the wheel comes back landed, its card still dealt with.
await page.reload();
await page.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
await page.getByRole('button', { name: 'View results' }).click();
await page.getByText('Who was it for? (optional, kept in 📜 Log)').waitFor();
await scoresAre(unbankrupt);
assert((await page.locator('.ac').count()) === 0, 'after a reload the landed wheel is back and its skipped card stays hidden');
await page.keyboard.press('Escape');

// Dice: quick 2d6 shows a total.
await page.getByRole('button', { name: '🎲 Dice' }).click();
await page.getByRole('button', { name: '2d6' }).click();
await page.getByText(/^Total: \d+$/).waitFor({ timeout: 5000 });
assert(true, 'quick 2d6 roll shows the total');
await page.keyboard.press('Escape');

// The built-in player wheel: a slice per player; the host can make the winner the picker.
await page.getByRole('button', { name: '🎡 Wheel' }).click();
await page.getByRole('button', { name: '🎯 Pick a player' }).click();
const slices = await stageBoxIn(page).locator('svg text').allTextContents();
assert(slices.join() === 'Player 1,Player 2,Player 3', `the player wheel has a slice per player (${slices.join(', ')})`);
await stepButton(toolBox, '🎡 Spin!').click();
const makePicker = page.getByRole('button', { name: /^★ Make .+ the picker$/ });
const pickedWheel = page.getByText(/^★ .+ picks the next clue\.$/);
await makePicker.or(pickedWheel).waitFor({ timeout: 10000 });
const wheelPick = (await page.locator('.tc .result b').innerText()).trim();
if (await makePicker.count()) await makePicker.click();
await page.getByText(`★ ${wheelPick} picks the next clue.`).waitFor();
// (On the Game over screen no chip wears the ★ "picks next", even so: nobody picks now, and it would read as the winner's.)
assert((await hostPanelIn(page).locator('.p.picker').count()) === 0, `the wheel landed on ${wheelPick}, who is now the picker (no ★ on a chip at Game over)`);
await page.keyboard.press('Escape');

// ✎ Edit a wheel for one spin: leave players out, and the saved wheels stay as they are unless saved.
const sliceTexts = () => stageBoxIn(page).locator('svg text').allTextContents();
const wheelMenu = async () => {
  await page.getByRole('button', { name: '🎡 Wheel' }).click();
  return page.locator('.tl .menu');
};
await (await wheelMenu()).getByRole('button', { name: 'Edit Pick a player, then spin' }).click();
const editBox = page.getByRole('group', { name: 'Edit this wheel' });
await editBox.getByLabel('Include Player 1').uncheck();
await editBox.getByLabel('Include Player 3').uncheck();
assert(
  (await sliceTexts()).join() === 'Player 2' && (await editBox.locator('.pct').allInnerTexts()).join() === '—,100%,—',
  'unticking players takes them off the wheel, and the chances follow',
);
await stepButton(toolBox, '🎡 Spin!').click();
await page
  .getByText('★ Player 2 picks the next clue.')
  .or(page.getByRole('button', { name: '★ Make Player 2 the picker' }))
  .waitFor({ timeout: 10000 });
assert(true, 'the edited player wheel can only land on the players left on it');
await page.keyboard.press('Escape');
await (await wheelMenu()).getByRole('button', { name: '🎯 Pick a player' }).click();
assert((await sliceTexts()).length === 3, 'the edits were for that spin only: the player wheel has everyone again');
await page.keyboard.press('Escape');
// A saved wheel: change it for one spin, then Save as a new wheel; the original is untouched.
await (await wheelMenu()).getByRole('button', { name: 'Punishment Wheel', exact: true }).click();
const punishment = await sliceTexts();
await page.keyboard.press('Escape');
await (await wheelMenu()).getByRole('button', { name: 'Edit Punishment Wheel, then spin' }).click();
await editBox.getByLabel(`Include ${punishment[0]}`).uncheck();
assert((await sliceTexts()).length === punishment.length - 1, 'a saved wheel can lose a slice for this spin');
await editBox.getByRole('button', { name: '💾 Keep as a new wheel…' }).click();
// (Asked in the panel's way: Cancel first, the answer last.)
const naming = editBox.getByRole('group', { name: 'Name for the new wheel' });
assert(
  (await naming.getByRole('button').allInnerTexts()).map((t) => t.trim()).join(' | ') === 'Cancel | 💾 Keep',
  '💾 Keep as a new wheel… asks Cancel first, 💾 Keep last (the button’s verb)',
);
await editBox.getByRole('textbox', { name: 'Name for the new wheel' }).fill('Punishment lite');
await answerAsk(editBox.getByRole('button', { name: '💾 Keep', exact: true }));
await page.getByRole('button', { name: '💾 Keep, replacing “Punishment lite”…' }).waitFor();
assert(true, '💾 Keep as a new wheel… makes a saved wheel (and the one on screen becomes it)');
await page.keyboard.press('Escape');
await (await wheelMenu()).getByRole('button', { name: 'Punishment Wheel', exact: true }).click();
assert((await sliceTexts()).join() === punishment.join(), 'the original wheel is unchanged');
await page.keyboard.press('Escape');
// 💾 Keep, replacing “…”…: the saved copy gets a new slice for good.
await (await wheelMenu()).getByRole('button', { name: 'Edit Punishment lite, then spin' }).click();
await editBox.getByRole('button', { name: '＋ Add slice' }).click();
await editBox.getByLabel('Slice 2 label').fill('Dance');
await editBox.getByLabel('Slice 2 label').press('Enter');
const replaceAsk = editBox.getByRole('group', { name: `Keep these ${punishment.length} slices in “Punishment lite”, replacing its slices?` });
const overwriteMsg = await answerDialog(async () => {
  await editBox.getByRole('button', { name: '💾 Keep, replacing “Punishment lite”…' }).click();
  // Cancel first, with the keys (Enter there never replaces); 💾 Keep last, in red.
  await replaceAsk.waitFor();
  const words = (await replaceAsk.getByRole('button').allInnerTexts()).map((t) => t.trim());
  assert(
    words.join(' | ') === 'Cancel | 💾 Keep' && (await replaceAsk.getByRole('button', { name: 'Cancel' }).evaluate((b) => b === document.activeElement)),
    `💾 Keep, replacing asks Cancel first, with the keys, and answers 💾 Keep (${words.join(' | ')})`,
  );
  await answerAsk(replaceAsk.getByRole('button', { name: '💾 Keep', exact: true }));
}, true);
assert(overwriteMsg === '', '💾 Keep, replacing asks inline (no browser dialog on stream)');
await page.keyboard.press('Escape');
await (await wheelMenu()).getByRole('button', { name: 'Punishment lite', exact: true }).click();
assert((await sliceTexts()).join() === [...punishment.slice(1), 'Dance'].join(), '💾 Keep, replacing keeps the edits in that saved wheel');
await page.keyboard.press('Escape');
// Quick wheel lines can carry a weight.
const menuNow = await wheelMenu();
await menuNow.getByLabel('Quick wheel options').fill('Rare\nCommon x3');
await menuNow.getByRole('button', { name: '✎ Open & edit' }).click();
assert((await editBox.locator('.pct').allInnerTexts()).join() === '25%,75%', '"x3" on a quick wheel line makes it three times as likely');
await page.keyboard.press('Escape');

// Roll-off: everyone rolls; the winner becomes the current picker. (This one is at Game over, so the stage says
// "… goes first!"; on a board it says "… picks first!": rounds.mjs.)
await page.keyboard.press('o');
await page.getByText(/goes first!/).waitFor({ timeout: 20000 });
const winnerName = (await page.locator('.win span').innerText()).trim();
await page.keyboard.press('Escape');
await page.getByRole('button', { name: '📜 Log' }).click();
// (The one list: the rolls are its rows with the rest.)
await logRowsIn(logIn(page)).first().waitFor();
const rollsText = (await logRowsIn(logIn(page)).allInnerTexts()).join(' | ');
assert(
  rollsText.includes('goes first') && rollsText.includes('Punishment Wheel') && rollsText.includes('2d6') && rollsText.includes('Pick a player'),
  'the 📜 Log lists the wheels, dice and roll-off',
);
assert(rollsText.includes(' · For: Player 3'), 'a roll’s row says who it was for (" · For: Player 3")');
await page.keyboard.press('Escape');
assert(
  !(await toolsRowIn(page)
    .getByRole('button', { name: /Scoreboard|Standings/ })
    .count()),
  'no 📊 Scoreboard or 📊 Standings button on the tools row',
);
await page.keyboard.press('s');
await page.locator('.ov .sb').waitFor();
assert((await page.locator('.ov .sb h1').innerText()).trim() === 'Standings', 'S puts the standings overlay on, headed Standings');
await page.keyboard.press('s');
await page.waitForTimeout(300);
const pickerName = await page.evaluate(
  () =>
    new Promise((res) => {
      const q = indexedDB.open('keyval-store');
      q.onsuccess = () => {
        const g = q.result.transaction('keyval').objectStore('keyval').get('playSession');
        g.onsuccess = () => {
          const s = g.result.session;
          res(s.players.find((p) => p.id === s.currentPickerId)?.name);
        };
      };
    }),
);
assert(pickerName === winnerName, `roll-off winner (${winnerName}) is the current picker (${pickerName})`);

// Game over: share the standings, then a rematch with the same players.
await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => void (window.__copied = t) } }));
await page.getByRole('button', { name: '📋 Copy standings' }).click();
const copied = await page.evaluate(() => window.__copied);
assert(
  copied?.startsWith('🏆 Untitled Game (co-winners): 🥇 Player') && copied.match(/🥇 Player \d \$850/g)?.length === 2,
  `Copy standings puts the standings on the clipboard, co-winners sharing 🥇 (${copied})`,
);
// Without the browser's clipboard (some file:// pages), it still copies: by a box of its own, which selects (nothing else does).
await page.evaluate(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => Promise.reject(new Error('no clipboard')) } });
  document.addEventListener('copy', (e) => (window.__copiedBox = e.target.value?.slice(e.target.selectionStart, e.target.selectionEnd)), { once: true });
});
await page.getByRole('button', { name: '📋 Copy standings' }).click();
const boxCopied = await (await page.waitForFunction(() => window.__copiedBox)).jsonValue();
assert(boxCopied === copied, `without the browser’s clipboard, 📋 Copy standings still copies them (${boxCopied})`);
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
assert((await page.getByText('Select a player first').count()) === 0, 'Enter on the end screen (no award row) does nothing');
// Rematch (it asks first: Stay keeps the results), then back out: the finished game can still be viewed from the editor.
await page.getByRole('button', { name: '🔁 Rematch' }).click();
await page.getByText('Start a rematch? Scores go back to 0.').waitFor();
await page.getByRole('button', { name: 'Stay', exact: true }).click();
assert((await page.locator('.end h1').count()) === 1, 'Stay on “Start a rematch?” keeps the results');
await page.getByRole('button', { name: '🔁 Rematch' }).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: '🔁 Rematch' }).click();
await page.getByRole('button', { name: '◀ Back to editor' }).click();
await page.getByRole('button', { name: 'View results' }).click();
await page.locator('.end h1').waitFor();
assert(true, 'after Rematch → Back to editor, View results brings the finished game back');
await page.getByRole('button', { name: '🔁 Rematch' }).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: '🔁 Rematch' }).click();
await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
const rematchNames = await page.locator('.pregame .player input.name').evaluateAll((els) => els.map((e) => e.value));
// (Every start score at 0: the column is folded away behind ± Start scores.)
const rematchStarts = await page.locator('.pregame .player input.score').count();
assert(
  rematchNames.join() === 'Player 1,Player 2,Player 3' && rematchStarts === 0,
  'Rematch goes to pre-game with the same players at 0 (start scores folded away)',
);
await page.getByRole('button', { name: 'Start game ▶' }).click();
await page.getByRole('button', { name: 'Skip intro' }).click();

// Removing a player mid-game asks first and can be undone.
await page.getByRole('button', { name: '👥 Players' }).click();
// A row dragged by its grip goes above another (and with it the player's number key), and back.
const playerRows = page.locator('.modal .player');
const chipNames = () => playerRowsIn(page).locator('.sel').allInnerTexts();
// (Measured once the window has finished opening, with both rows in sight: a row measured mid-animation, or before the
// drag scrolls, sends the drop somewhere else.)
await playerRows.nth(2).waitFor();
await page.waitForFunction(() => (document.querySelector('.modal')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'));
await playerRows.nth(2).evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
await playerRows.nth(0).evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
const firstRow = await playerRows.nth(0).boundingBox();
await dragBy(page, playerRows.nth(2).locator('.grip'), { x: firstRow.x + 40, y: firstRow.y + 3 });
await page.waitForFunction(() => document.querySelector('.panel .p .sel')?.textContent?.includes('Player 3'), null, { timeout: 3000 }).catch(() => {});
assert((await chipNames())[0].includes('Player 3'), 'a row dragged in 👥 Players reorders the players (and their number keys)');
const lastRow = await playerRows.nth(2).boundingBox();
await dragBy(page, playerRows.nth(0).locator('.grip'), { x: lastRow.x + 40, y: lastRow.y + lastRow.height - 3 });
await page.waitForFunction(() => document.querySelectorAll('.panel .p .sel')[2]?.textContent?.includes('Player 3'), null, { timeout: 3000 }).catch(() => {});
assert((await chipNames())[2].includes('Player 3'), 'and dragged below the last row, back at the end');
await page.getByRole('button', { name: 'Remove Player 3' }).click();
const removeAsk = page.locator('.modal .ask');
await removeAsk.waitFor();
assert(
  (await removeAsk.innerText()).startsWith('Remove Player 3 ($0)?') && (await playerRowsIn(page).count()) === 3,
  'removing a player mid-game asks first (inline)',
);
await removeAsk.getByRole('button', { name: 'Remove', exact: true }).click();
assert((await playerRowsIn(page).count()) === 2, 'the removed player leaves the host panel');
await page.getByRole('button', { name: '↩ Restore' }).click();
assert((await playerRowsIn(page).count()) === 3, 'a removed player can be restored');
await page.getByRole('button', { name: 'Done', exact: true }).click();

// Leaving a game keeps it, and the next game starts clean (no leftover overlay or countdown).
await page.keyboard.press('s');
await page.keyboard.press('t');
await page.locator('.ov .sb').waitFor();
await page.locator('.timer').waitFor();
const exitMsg = await exitGame();
assert(exitMsg.includes('keep it to resume later?'), 'Exit asks (inline) whether to keep the game to resume later');
await page.getByRole('button', { name: 'Resume game' }).waitFor();
assert(true, 'after Exit › Keep & leave the editor offers to resume the game');
await page.getByRole('button', { name: '▶ Play' }).click();
await page.locator('.resume-card').getByText('⏸ Game in progress:').waitFor();
assert((await page.getByRole('alertdialog').count()) === 0, 'Play with a saved game in progress asks nothing: the pre-game screen offers ▶ Resume it');
await page.getByRole('button', { name: 'Start game ▶' }).click();
await page.getByRole('button', { name: 'Skip intro' }).click();
await boardIn(page).waitFor();
assert(
  (await page.locator('.ov').count()) === 0 && (await page.locator('.timer').count()) === 0,
  "a new game doesn't inherit the last game's overlay or timer",
);
await tile(0).click();
await page.locator('.full').waitFor();
await page.keyboard.press('1');
await page.keyboard.press('Enter');
await page.keyboard.press('Escape');
await boardIn(page).waitFor();
await exitGame();
await page.getByRole('button', { name: 'Resume game' }).waitFor();
await page.getByRole('button', { name: '▶ Play' }).click();
await page.getByRole('button', { name: '◀ Back to editor' }).click();
assert(await page.getByRole('button', { name: 'Resume game' }).isVisible(), 'going back from the pre-game screen keeps the saved game');
await page.waitForTimeout(300);
await page.reload();
await page.getByRole('button', { name: 'Resume game' }).click();
await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
await boardIn(page).waitFor();
assert((await scoreOf(0)) === '$200' && (await isUsed(0)), 'Exit, reload, Resume: scores and used tiles are kept');
// A reload right after a host action keeps it too (its write waits a moment for more clicks: the page keeps a copy).
const worth = Number((await tile(1).innerText()).replace(/\D/g, ''));
await tile(1).click();
await page.locator('.full').waitFor();
await page.keyboard.press('1');
await page.keyboard.press('Enter');
await page.keyboard.press('Escape');
await boardIn(stageBoxIn(page)).locator('.tile.used').nth(1).waitFor();
await page.reload();
await page.getByRole('button', { name: 'Resume game' }).click();
await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
await boardIn(page).waitFor();
assert((await scoreOf(0)) === `$${200 + worth}` && (await isUsed(1)), `a reload right after a host action keeps it ($${200 + worth})`);
await exitGame();

// Pack round trip: save the pack, start a new game, open it again (named .jbr, the old extension, which still opens).
await page.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
// (Its first Save asks for a name: kept as "Untitled Game".)
const [dl] = await Promise.all([
  page.waitForEvent('download'),
  page
    .getByRole('button', { name: 'Save', exact: true })
    .click()
    .then(() => nameGame(page)),
]);
assert(dl.suggestedFilename().endsWith('.brainrot'), 'Save downloads a .brainrot pack');
const packPath = await dl.path();
// Just saved, so New asks nothing; the game it replaces can be reopened.
await page.getByRole('button', { name: 'New' }).click();
await page.getByRole('button', { name: '↶ Reopen previous game' }).waitFor();
assert((await roundTabsIn(page).count()) === 0 && (await page.locator('.first-round').isVisible()), 'a new game starts with no rounds, on the first screen');
// Its line for opening a game lists the one just replaced, under Recent.
await page
  .locator('.first-round .open-line')
  .getByRole('button', { name: / · \d+ rounds? · / })
  .waitFor();
assert(true, 'the first screen’s Recent games list the game New replaced (title · rounds · when)');
// The note stays while nothing is changed (its history has started by now)…
await page.waitForTimeout(1000);
assert(
  (await page.getByRole('button', { name: '↶ Reopen previous game' }).count()) === 1,
  'the “was replaced · ↶ Reopen previous game” note stays while the new game is unchanged',
);
// The "Add your first round" screen, then a Final from the nav.
await page
  .locator('.first-round')
  .getByRole('button', { name: /Jeopardy board/ })
  .click();
// …and goes with the first change to the new game (the game stays in Open… → Recent games).
await page.locator('.data-notice', { hasText: 'was replaced' }).waitFor({ state: 'detached' });
assert(true, 'the first change to the new game puts the “was replaced” note away');
await page.getByRole('button', { name: '＋ Add round' }).click();
await page.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
await page.getByRole('button', { name: 'Jeopardy!', exact: true }).first().click();
assert((await page.locator('.cat textarea').first().inputValue()) !== 'Memes', 'new game is blank');

// Pre-game preflight on the blank game: warnings listed, Start needs a player.
await page.getByRole('button', { name: '▶ Play' }).click();
await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
assert(await page.getByRole('button', { name: 'Start game ▶' }).isDisabled(), 'Start is disabled with no players');
// (Worked out once the screen is up.)
await page
  .locator('.actions [data-checks-pointer]')
  .getByText(/to check/)
  .waitFor();
assert(true, 'pre-game lists what is unfinished (✅ Before you start, the bar pointing to it)');
assert((await page.locator('.checks li', { hasText: '1 Daily Double not placed yet' }).count()) === 1, 'pre-game flags the missing Daily Double');
await page.locator('.checks li', { hasText: 'Daily Double not placed yet' }).getByRole('button', { name: '🎲 Place now' }).click();
await page.getByText('Placed 1 Daily Double in Jeopardy!').waitFor();
assert((await page.locator('.checks li', { hasText: 'Daily Double not placed yet' }).count()) === 0, '🎲 Place now places the missing Daily Double');
await page.getByRole('button', { name: '＋ Add 3 sample players' }).click();
assert(await page.getByRole('button', { name: 'Start game ▶' }).isEnabled(), 'Start is enabled once there are players');
await page.getByRole('button', { name: '◀ Back to editor' }).click();

// The saved game kept its media through "New": resume it and the image still shows.
await page.getByRole('button', { name: 'Resume game' }).click();
await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
await tile(0).click({ button: 'right', force: true });
await page.getByRole('menuitem', { name: '↩ Put back on the board' }).click();
await tile(0).click();
await page.locator('.full img').waitFor();
assert((await page.locator('.full .missing').count()) === 0, 'New keeps the media of the game waiting to be resumed');
await page.keyboard.press('Escape');
await exitGame();

await openGameFile(page, { name: 'game.jbr', mimeType: 'application/zip', buffer: (await import('node:fs')).readFileSync(packPath) });
// (The new game has rounds no file has: it asks first.)
await answerReplace(page, 'Discard');
await page.locator('.cat textarea').first().waitFor();
await page.waitForFunction(() => document.querySelector('.cat textarea')?.value === 'Memes');
assert(true, 'reopened .jbr restores the game');
// pepe.png, its edited copy, beep.wav, clip.webm and the picture saved from a dropped link (unused files stay
// in the library until removed).
assert((await page.getByRole('button', { name: /Media \(5\)/ }).count()) === 1, 'reopened .jbr includes its media files');
await page.getByRole('button', { name: /Media \(5\)/ }).click();
await page.locator('.card img').first().waitFor();
assert((await page.locator('.card .missing').count()) === 0, 'media from the pack is loaded (no missing files)');
const discardMsg = await answerDialog(() => page.getByRole('button', { name: 'Discard' }).click(), true);
assert(discardMsg.includes('Discard the saved game'), 'Discard asks before deleting the saved game');
await page.getByRole('button', { name: 'Resume game' }).waitFor({ state: 'detached' });
const playFocused = await page
  .waitForFunction(() => document.activeElement?.matches('.editor button.play'), null, { timeout: 5000 })
  .then(
    () => true,
    () => false,
  );
assert(playFocused, 'and the keys go on from ▶ Play');

// Standalone player-only HTML export: opens straight into a Play screen with everything embedded.
const html = await exportHtml(page);
assert(html.suggestedFilename().endsWith('.html'), 'Export HTML downloads a .html file');
const exported = resultsPath('exported-game.html');
await html.saveAs(exported);
{
  // Not the maker's link preview, nor its no-JavaScript line (the file's own loading line says what to do).
  const text = (await import('node:fs')).readFileSync(exported, 'utf8');
  assert(
    !/<meta [^>]*(og:|twitter:|name="description")|<noscript id="no-js"/.test(text) &&
      /<div id="app"><style>[^<]*<\/style><div[^>]*><div>Loading the game…/.test(text),
    'the exported file leaves out the site’s link preview and no-JavaScript line',
  );
}
const player = await context.newPage();
player.on('pageerror', (e) => errors.push('[exported] ' + e.message));
player.on('dialog', (d) => d.accept());
await player.goto(pathToFileURL(exported).href);
await player.getByRole('button', { name: '▶ Play' }).waitFor();
assert((await player.locator('.home h1').innerText()) === 'Untitled Game', 'exported file shows the player-only start screen');
assert((await player.getByRole('button', { name: /Export HTML|Save/ }).count()) === 0, 'exported file has no editor');
await player.getByRole('button', { name: '▶ Play' }).click();
await player.getByRole('button', { name: 'Start game ▶' }).waitFor();
const rulesText = await player.evaluate(() => document.body.textContent);
assert(
  rulesText.includes('start a countdown any time with T') && !rulesText.includes('clue editor'),
  'the exported file’s ⚖ Game rules don’t send the host to a clue editor it doesn’t have',
);
await player.getByRole('button', { name: 'Start game ▶' }).click();
await player.getByRole('button', { name: 'Skip intro' }).click();
await boardTilesIn(boardIn(player)).first().click();
await player.locator('.full img').waitFor();
const imgOk = await player
  .locator('.full img')
  .first()
  .evaluate((i) => new Promise((res) => (i.complete ? res(i.naturalWidth > 0) : (i.onload = () => res(true)))));
assert(imgOk, 'exported game plays with its embedded (edited) image');
// Its 🎭 Deal… and 🤫 Cards don't send the host to an editor it doesn't have.
const toolsRow = toolsRowIn(player);
await toolsRow.getByRole('button', { name: '🎭 Deal…' }).click();
const dealText = await player.getByRole('dialog', { name: 'Deal' }).innerText();
const sendText = await (await cardsTool(player).openSend()).innerText();
assert(!/editor/i.test(dealText + sendText), 'the exported file’s 🎭 Deal… and 🤫 Cards never mention an editor');
await player.close();

assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join('; ') : ''));
await context.tracing.stop();
await browser.close();
console.log('E2E smoke passed');
