// Slide editor fixes: number fields that can't save "nothing", a box drawn beside a text box's words (and Alt+drag),
// snapping while resizing, lining up and spacing several items, items dropped at the edge, the BG swatch's colour,
// Esc on an Inspector checkbox, room for text effects, the typewriter, one copy of a file dropped twice, 🎨 Apply
// keeping a turned picture's size (and Use original its old one), the image editor's tool options and slider undo,
// Replace redoing edits, the History's names for these, pastes from Word and from another tab, nudging off the slide,
// Tab saying which item it picked, Shift+F10's menu, the several-items panel's Back and Lock, Move to the slide's… beside X and Y, a
// turn that settles on level, and the History's names for line-ups, restacks, duplicates and pastes. Also: the text Color
// box on Pastel (and ↺ Theme color), Ctrl+I in the Text field (and Ctrl+Z after it), Ctrl+Z on an image editor slider, a
// new crop starting Free, a caption's font drawn once it loads, and Ctrl+V of items or a picture in the clue's Question
// box (words with a picture stay words; the Answer box doesn't put a picture on the open Question slide). Ctrl+C with
// words selected with the mouse copies them, not the selected item; items pasted into another game bring their file in
// the same step, and use its own 🤫 Card when it has the same one. 🎨 Edit image on a moving GIF edits every frame, so it stays a moving GIF. New 🅣 Text boxes stay on the slide.
// The image and drawing windows' headers in one order (↶ ↷, Reset apart, Cancel, the main button, ✕), the image editor's
// tool keys (C, D, T, S, M; ✂ Crop pressed reads ✓ Done cropping), and the Drawpad's Keep drawing and Ctrl+Enter.
// Use this style elsewhere: the whole game's two one-off copies say so, and Everything in the whole game's toast says it
// is the game's clue text now.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  answerAsk,
  answerReplace,
  leaveAsks,
  noSelection,
  selectedWords,
  failureShots,
  assert,
  launchChromium,
  until,
  inspectorIn,
  openGameFileAnyway,
  resultsPath,
  roundTabsIn,
  stored,
  toastsIn,
} from './helpers.mjs';
import { gif } from './mediafixtures.mjs';

const { GifReader } = createRequire(import.meta.url)('omggif');

const file = appFile();
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept());
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

const canvas = page.locator('.canvas');
const insp = inspectorIn(page);
/** The selected item's bar at the top of the side panel: its edit, ⧉ Duplicate, 🔒 Lock, ⋯ and 🗑 Delete. */
const bar = page.locator('.itembar');
const lockBtn = bar.getByRole('button', { name: '🔒 Lock' });
const toast = toastsIn(page);
/** The clue's ↶ tooltip: "Undo: ‹the newest step› (Ctrl+Z)". */
const undoTitle = async () =>
  (await page.getByRole('dialog', { name: 'Edit clue' }).getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title')) ?? '';
/** Viewport point for a stage (1920×1080) point. */
async function at(x, y) {
  const r = await canvas.locator('.stage').boundingBox();
  return { x: r.x + (x * r.width) / 1920, y: r.y + (y * r.height) / 1080 };
}
async function drag(from, to, opts = {}) {
  const a = await at(...from);
  const b = await at(...to);
  if (opts.alt) await page.keyboard.down('Alt');
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
  if (opts.alt) await page.keyboard.up('Alt');
}
async function click(x, y) {
  const p = await at(x, y);
  await page.mouse.click(p.x, p.y);
}
/** Every item on the slide as drawn: [left, top, width, height] in stage px, with its id. */
const drawn = () =>
  canvas.locator('.slide .el').evaluateAll((els) =>
    els.map((e) => ({
      id: e.dataset.el,
      img: !!e.querySelector('img'),
      x: parseFloat(e.style.left),
      y: parseFloat(e.style.top),
      w: parseFloat(e.style.width),
      h: parseFloat(e.style.height),
    })),
  );
const position = insp.locator('section', { hasText: 'Position' });
const posField = (name) => position.getByLabel(name, { exact: true });
/** Type into an Inspector number field and leave it (Tab), as a person would. */
async function setNumber(locator, value) {
  await locator.fill(String(value));
  await locator.press('Tab');
}
async function addRect(x, y, w, h) {
  await page.getByRole('button', { name: /◼ Shape/ }).click();
  await page.getByRole('button', { name: '▭ Rectangle' }).click();
  await setNumber(posField('W'), w);
  await setNumber(posField('H'), h);
  await setNumber(posField('X'), x);
  await setNumber(posField('Y'), y);
}
/** A picture made in the page (PNG of w×h, filled with `color`), as a DataTransfer of one file. */
const picture = (name, w, h, color) =>
  page.evaluateHandle(
    async ([name, w, h, color]) => {
      const c = new OffscreenCanvas(w, h);
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      const blob = await c.convertToBlob({ type: 'image/png' });
      const d = new DataTransfer();
      d.items.add(new File([blob], name, { type: 'image/png' }));
      return d;
    },
    [name, w, h, color],
  );
async function dropAt(dt, x, y) {
  const p = await at(x, y);
  await canvas.dispatchEvent('drop', { dataTransfer: dt, clientX: p.x, clientY: p.y });
  await page.waitForTimeout(400);
}
const mediaCount = async () => Number((await page.getByRole('button', { name: /^🖼️ Media \(\d+\)$/ }).innerText()).match(/\d+/)[0]);

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // ---------- The BG swatch shows the theme's tile colour ----------
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page.getByRole('button', { name: /^Pastel/ }).click();
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await page.locator('.grid .tile').first().click();
  const clue = page.getByRole('dialog', { name: 'Edit clue' });
  await clue.waitFor();
  await clue.getByRole('button', { name: /Background ▾/ }).click();
  assert(
    (await page.getByLabel('Slide background color').inputValue()) === '#ffd6e7',
    "the background color shows the Pastel theme's tile color, not the Classic blue",
  );
  await page.getByLabel('Slide background color').press('Escape');

  // ---------- The answer's ▶ Preview: the question above it, as on stream (📺 On stream's setting, on in a new game) ----------
  {
    await clue.locator('[data-field="q"]').fill('Which meme is a dog?');
    await clue.getByRole('tab', { name: /^Answer/ }).click();
    const note = clue.locator('[data-recap-note]');
    await note.waitFor();
    assert((await note.innerText()).includes('The question shows above this answer'), 'on the answer’s tab, a note says the question shows above it on stream');
    await page.getByRole('button', { name: '▶ Preview' }).click();
    const band = canvas.locator('[data-question-recap]');
    await band.waitFor();
    assert((await band.innerText()).includes('Which meme is a dog?'), 'its ▶ Preview draws the question’s words in a band across the top');
    const scale = await canvas.locator('.under-band').evaluate((e) => getComputedStyle(e).scale);
    assert(Math.abs(Number(scale) - (1080 - 160) / 1080) < 0.001, `the answer slide smaller under the band, as on stage (scale ${scale})`);
    await page.keyboard.press('Escape');
    await band.waitFor({ state: 'detached' });
    await note.getByRole('button', { name: 'Turn off' }).click();
    await note.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: '▶ Preview' }).click();
    await canvas.locator('.slide').first().waitFor();
    assert((await band.count()) === 0, 'Turn off: no band in the preview, and no note');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    await note.waitFor();
    assert(await note.isVisible(), 'Ctrl+Z turns it back on');
    await clue.getByRole('tab', { name: 'Question slide' }).click();
    assert((await note.count()) === 0, 'the note is the answer’s only');
  }

  // ---------- A right-click beside the question's words: the slide's own menu ----------
  {
    const menu = page.getByRole('menu', { name: 'Slide item menu' });
    const items = async () => (await menu.getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
    const p = await at(200, 150);
    await page.mouse.click(p.x, p.y, { button: 'right' });
    await menu.waitFor();
    const slideMenu = await items();
    const slideWant = ['✎ Edit text', 'Align', '＋ Text here', '📋 Paste here', '📋 Copy slide', '📋 Paste over this slide', '🎨 Background…', 'Select all'];
    assert(
      (await menu.locator('.head').innerText()).trim() === 'This slide' &&
        (await menu.locator('.pick').count()) === 1 &&
        JSON.stringify(slideMenu) === JSON.stringify(slideWant),
      `beside the full-slide question's words, a right-click gives the slide's menu, the text box to pick in it and its ✎ Edit text and Align first (${slideMenu.join(' | ')})`,
    );
    // 🎨 Background… opens the toolbar's Background box where the menu was.
    await menu.getByRole('menuitem', { name: '🎨 Background…' }).click();
    const bgBox = await page.getByRole('group', { name: 'Background' }).boundingBox();
    assert(
      !!bgBox && Math.abs(bgBox.x - p.x) < 40 && Math.abs(bgBox.y - p.y) < 40,
      `🎨 Background… opens the Background box at the pointer (${Math.round(bgBox?.x ?? 0)},${Math.round(bgBox?.y ?? 0)} for ${Math.round(p.x)},${Math.round(p.y)})`,
    );
    await page.keyboard.press('Escape');
    // On its words, the text box's own menu, in the editors' one order.
    const q = await at(960, 540);
    await page.mouse.click(q.x, q.y, { button: 'right' });
    await menu.waitFor();
    const itemMenu = await items();
    const itemWant = [
      '✎ Edit text',
      '✎ Rename',
      '⧉ Duplicate',
      '✂ Cut',
      '📋 Copy',
      '📋 Paste',
      '⤒ Bring to front',
      '↑ Bring forward',
      '↓ Send backward',
      '⤓ Send to back',
      'Align',
      '🔒 Lock',
      '👁 Hide while editing',
      '🗑 Delete',
    ];
    assert(JSON.stringify(itemMenu) === JSON.stringify(itemWant), `on its words, the text box's menu in one order (${itemMenu.join(' | ')})`);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }

  // ---------- The main text box ----------
  await click(960, 540);
  await insp.locator('textarea').fill('Hi');
  // On Pastel the words are drawn in its dark slide text: the Color box shows that colour (it said white), and white
  // picked there is white (it stayed the theme's dark colour).
  const textColor = insp.locator('input[type=color]').first();
  const drawnColor = () =>
    canvas
      .locator('.slide .el .text')
      .first()
      .evaluate((e) => getComputedStyle(e).color);
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
  const pastelText = await textColor.inputValue();
  assert(pastelText !== '#ffffff' && (await drawnColor()) === rgb(pastelText), `the Color box shows the dark colour the text is drawn in (${pastelText})`);
  await textColor.fill('#ffffff');
  assert((await drawnColor()) === 'rgb(254, 254, 254)', `white picked in it makes the words white (${await drawnColor()})`);
  // ↺ Theme color beside it goes back to the theme's dark text (only Undo could, once a colour was picked).
  const themeColour = insp.getByRole('button', { name: '↺ Theme color' });
  await themeColour.click();
  assert(
    (await drawnColor()) === rgb(pastelText) && (await textColor.inputValue()) === pastelText && (await themeColour.count()) === 0,
    `↺ Theme color draws the words in the theme's text colour again (${await drawnColor()})`,
  );
  // Ctrl+I in the Text field (where typing on the slide puts the cursor) makes it italic, as on the canvas.
  const textField = insp.locator('textarea');
  const italic = () => insp.getByRole('button', { name: 'Italic' }).getAttribute('aria-pressed');
  await textField.focus();
  await page.keyboard.press('Control+i');
  assert((await italic()) === 'true', 'Ctrl+I in the Text field makes the text box italic');
  await page.keyboard.press('Control+i');
  assert((await italic()) === 'false', 'and again makes it upright');
  // Typed in, then Ctrl+I, then Ctrl+Z: it takes back the italic, then the typing (the field's own undo took the letters
  // back first, the italic staying, and the next Ctrl+Z brought them back as a step of their own).
  await page.keyboard.press('End');
  await page.keyboard.type(' there');
  await page.keyboard.press('Control+i');
  await page.keyboard.press('Control+z');
  assert(
    (await italic()) === 'false' && (await textField.inputValue()) === 'Hi there',
    `Ctrl+Z after typing and Ctrl+I takes back the italic, the words staying (${await textField.inputValue()})`,
  );
  await page.keyboard.press('Control+z');
  assert((await textField.inputValue()) === 'Hi', `and the next Ctrl+Z the typing (${await textField.inputValue()})`);
  const size = insp.locator('label.field', { hasText: 'Max size' }).locator('input');
  await size.fill('');
  await size.press('Tab');
  assert((await size.inputValue()) === '110', 'an emptied Max size keeps its value (110) when left');
  await setNumber(size, 3);
  assert((await size.inputValue()) === '8', 'a size below the smallest is pulled up to 8');
  await setNumber(size, 110);
  await setNumber(posField('W'), '');
  assert((await posField('W').inputValue()) === '1680', 'an emptied W keeps the width');

  // Esc on an Inspector checkbox leaves it, it doesn't close the clue.
  const fitBox = insp.getByLabel('Shrink text to fit the box');
  await fitBox.uncheck();
  await fitBox.press('Escape');
  await page.waitForTimeout(100);
  assert(await clue.isVisible(), 'Esc on an Inspector checkbox (Shrink text to fit) leaves the clue open');
  await fitBox.check();
  // The selected item's bar, pinned at the top of the panel: its name, its edit, ⧉ Duplicate, 🔒 Lock, then 🗑 Delete apart.
  {
    const names = (await bar.getByRole('button').allInnerTexts()).map((t) => t.trim());
    assert(
      JSON.stringify(names) === JSON.stringify(['⋯', '✎ Edit text', '⧉ Duplicate', '🔒 Lock', '🗑 Delete']),
      `the bar has the text box's buttons (${names.join(' | ')})`,
    );
    const [b, p] = await Promise.all([bar.boundingBox(), page.locator('.side').boundingBox()]);
    assert(!!b && !!p && Math.abs(b.y - p.y) < 2, 'it is at the top of the side panel');
    const del = await bar.getByRole('button', { name: '🗑 Delete' }).boundingBox();
    assert(
      b.x + b.width - (del.x + del.width) < 14,
      `its 🗑 Delete is at its right end (${Math.round(b.x + b.width - del.x - del.width)} px in), on whichever line`,
    );
  }

  // ---------- Shape ▾ in sections: Shapes, then Draw (⬚ Hotspot is an RPG screen's) ----------
  await page.getByRole('button', { name: /◼ Shape/ }).click();
  const shapeMenu = page.locator('.shape-menu');
  assert(
    JSON.stringify(await shapeMenu.locator('.head').allInnerTexts()) === JSON.stringify(['Shapes', 'Draw']) &&
      (await shapeMenu.getByRole('button', { name: '✏️ Freehand line…' }).count()) === 1 &&
      (await shapeMenu.getByRole('button', { name: '⬚ Hotspot' }).count()) === 0,
    'Shape ▾ has its Shapes and Draw sections (✏️ Freehand line…, 🖌 Drawpad…), and no ⬚ Hotspot on a clue',
  );
  await page.keyboard.press('Escape');

  // ---------- A box drawn beside the text's words, and Alt+drag ----------
  await addRect(1400, 700, 300, 200);
  // The ⋯ by the selection: just outside its top-right corner, the same menu as a right-click on it.
  {
    const more = canvas.getByRole('button', { name: 'More for the selection' });
    const [m, corner] = [await more.boundingBox(), await at(1700, 700)];
    assert(
      !!m && m.x > corner.x && m.y + m.height < corner.y,
      `a ⋯ sits just outside the selection's top-right corner (${Math.round(m?.x ?? 0)},${Math.round(m?.y ?? 0)} by ${Math.round(corner.x)},${Math.round(corner.y)})`,
    );
    await more.click();
    const menu = page.getByRole('menu', { name: 'Slide item menu' });
    await menu.waitFor();
    assert(
      (await menu.locator('.head').innerText()).trim() === 'Rectangle' && (await insp.locator('h4', { hasText: 'Shape' }).count()) === 1,
      'it opens the rectangle’s menu, the rectangle still selected',
    );
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    // A small item in the slide's top-right corner (a logo): the ⋯ goes beside its left edge, not over its middle.
    const n0 = (await drawn()).length;
    await addRect(1820, 0, 100, 100);
    const [m2, logo] = [await more.boundingBox(), await at(1820, 0)];
    assert(
      !!m2 && m2.x + m2.width <= logo.x + 1,
      `a corner item's ⋯ sits beside its left edge (${Math.round(m2?.x ?? 0)}+${Math.round(m2?.width ?? 0)} by ${Math.round(logo.x)})`,
    );
    await bar.getByRole('button', { name: '🗑 Delete' }).click();
    await click(1550, 800);
    assert(
      (await insp.locator('h4', { hasText: 'Shape' }).count()) === 1 && (await drawn()).length === n0,
      'and with it deleted, the first rectangle is selected again',
    );
  }
  await page.keyboard.press('Escape');
  const text0 = (await drawn())[0];
  await drag([200, 150], [1500, 800]);
  const afterBox = await drawn();
  assert(afterBox[0].x === text0.x && afterBox[0].y === text0.y, 'dragging beside the words doesn’t move the full-slide text box');
  assert(
    (await insp.locator('h4', { hasText: 'Shape' }).count()) === 1,
    'it draws a box that selects what it touches, but not the full-slide text it was drawn on',
  );
  await page.keyboard.press('Escape');
  await click(200, 150);
  assert((await insp.locator('h4', { hasText: 'Text box' }).count()) === 1, 'a click beside the words still selects the text box');
  await page.keyboard.press('Escape');
  await drag([1450, 750], [1800, 1000], { alt: true });
  const rect = (await drawn()).find((e) => e.w === 300);
  assert(rect.x === 1400 && rect.y === 700, 'Alt+drag starting on the rectangle draws a box instead of moving it');
  assert(
    (await page.locator('.side').innerText()).includes('2 items selected'),
    'and selects what the box touches (the rectangle, and the text box it reaches past the bottom of)',
  );

  // ---------- Snapping while resizing ----------
  await addRect(100, 100, 200, 100);
  await addRect(500, 300, 100, 300);
  // Pull the tall one's left edge to just right of the first one's right edge (x 300): it snaps there.
  await drag([500, 450], [306, 450]);
  assert(
    Number(await posField('X').inputValue()) === 300 && Number(await posField('W').inputValue()) === 300,
    'a pulled edge snaps to another item’s edge (x 300)',
  );
  await setNumber(posField('X'), 500);
  await setNumber(posField('W'), 100);

  // ---------- Line up several items, and space them evenly ----------
  await addRect(1000, 50, 300, 50);
  // The text box is locked, so Ctrl+A takes the four rectangles.
  await click(960, 540);
  await lockBtn.click();
  assert(
    (await lockBtn.getAttribute('aria-pressed')) === 'true' && (await bar.getByRole('button', { name: '🗑 Delete' }).isDisabled()),
    "the bar's 🔒 Lock locks it (pressed), and its 🗑 Delete is greyed",
  );
  // (Esc deselects, the keys on the bar.)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await page.keyboard.press('Control+a');
  const side = await page.locator('.side').innerText();
  assert(side.includes('4 items selected'), 'Ctrl+A selects the four rectangles' + (side.includes('4 items') ? '' : ` (${side.slice(0, 80)})`));
  const rects = async () => (await drawn()).filter((e) => e.id !== text0.id);
  await page.getByRole('button', { name: 'Line up their top edges' }).click();
  assert(
    new Set((await rects()).map((e) => e.y)).size === 1 && (await rects())[0].y === 50,
    'Top lines them up with the highest one (y 50), not the slide’s edge',
  );
  await page.getByRole('button', { name: '↔ Space evenly' }).click();
  const xs = (await rects()).sort((a, b) => a.x - b.x);
  const gaps = xs.slice(1).map((e, i) => e.x - (xs[i].x + xs[i].w));
  assert(
    Math.max(...gaps) - Math.min(...gaps) <= 1 && xs[0].x === 100 && xs[3].x + xs[3].w === 1700,
    `Space evenly leaves equal gaps between them (${gaps.join(', ')})`,
  );
  // Delete with the focus still on that button is nothing (it used to delete the four); on the canvas it deletes.
  await page.keyboard.press('Delete');
  assert((await rects()).length === 4, 'Delete on a focused side-panel button leaves the selected items alone');
  assert((await undoTitle()).startsWith('Undo: Spaced 4 shapes evenly across'), `the History names it “Spaced 4 shapes evenly across” (${await undoTitle()})`);
  // Several selected: the same Front / Back as one item has, and the bar's 🔒 Lock.
  const multi = page.locator('.side .multi');
  await multi.getByRole('button', { name: 'Send to back' }).click();
  assert((await undoTitle()).startsWith('Undo: Sent 4 shapes to the back'), `⤓ To back sends the four to the back, named so (${await undoTitle()})`);
  assert((await bar.innerText()).includes('4 items selected'), 'the bar says how many are selected');
  await lockBtn.click();
  assert(
    (await page
      .locator('.layers .row')
      .getByRole('button', { name: /^Unlock: / })
      .count()) === 5,
    'Lock locks all four (and the text box stays locked)',
  );
  await lockBtn.click();
  assert(
    (await page
      .locator('.layers .row')
      .getByRole('button', { name: /^Unlock: / })
      .count()) === 1,
    'pressed again it unlocks them',
  );
  await canvas.focus();
  await page.keyboard.press('Delete');
  // (Clicks go through the locked text box: the Layers list unlocks it.)
  await page
    .locator('.layers .row')
    .first()
    .getByRole('button', { name: /^Unlock: / })
    .click();
  await shot('slideeditor-aligned');

  // ---------- Room for text effects ----------
  await click(960, 540);
  await insp.getByLabel('Outline').check();
  await setNumber(insp.locator('label.field', { hasText: 'Width' }).first().locator('input'), 40);
  const padding = await canvas.locator(`.slide .el[data-el="${text0.id}"] .text`).evaluate((e) => getComputedStyle(e).paddingLeft);
  assert(padding === '20px', `the box keeps room for a 40 px outline inside its edge (padding ${padding})`);

  // ---------- Typewriter ----------
  await insp.locator('textarea').fill('Hello world');
  await insp.getByLabel('Entrance animation').selectOption('typewriter');
  assert(
    (await insp.getByLabel('Entrance animation').locator('option:checked').innerText()) === 'Typewriter (letter by letter)',
    'a text box’s typewriter is called Typewriter (letter by letter)',
  );
  const duration = insp.locator('label.field', { hasText: 'Duration (s)' }).locator('input');
  await setNumber(duration, 1.5);
  await page.getByRole('button', { name: '▶ Preview' }).click();
  const letters = canvas.locator('.tw');
  await letters.first().waitFor();
  const n = await letters.count();
  const early = await letters.last().evaluate((e) => getComputedStyle(e).opacity);
  assert(n === 11 && early === '0', `the preview types the 11 letters one by one (the last one isn't there yet)`);
  assert((await letters.last().evaluate((e) => e.style.animationDelay)) === '1.5s', 'the last letter comes as the duration ends');
  await page.waitForTimeout(1800);
  assert((await letters.last().evaluate((e) => getComputedStyle(e).opacity)) === '1', 'and is there after it');
  await page.keyboard.press('Escape');

  // ---------- Dropped at the edge, and the same file dropped again ----------
  const before = await mediaCount();
  await dropAt(await picture('big.png', 800, 600, '#ff0000'), 1900, 1070);
  const pic = (await drawn()).find((e) => e.img);
  assert(
    pic && pic.x + pic.w <= 1920 && pic.y + pic.h <= 1080 && pic.x >= 0 && pic.y >= 0,
    `a picture dropped at the corner stays on the slide (${pic?.x}, ${pic?.y})`,
  );
  assert((await mediaCount()) === before + 1, 'it is in 🖼️ Media');
  await dropAt(await picture('big copy.png', 800, 600, '#ff0000'), 600, 400);
  assert(
    (await mediaCount()) === before + 1 && (await toast.innerText()).includes('already in 🖼️ Media'),
    'the same picture dropped again isn’t stored twice (the toast says it’s already in 🖼️ Media)',
  );
  await page.keyboard.press('Delete');

  // ---------- Double-click or Enter opens an item's editor; F2 renames it; the keys stay on the slide after adding ----------
  // A picture picked in 🖼️ Picture: the keys are on the slide (not the 🖼️ Picture button), so Enter opens ✎ Edit image.
  await clue.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Choose image' })
    .getByRole('button', { name: /big\.png/ })
    .click();
  await page.waitForFunction(() => !!document.activeElement?.closest('.canvas'), null, { timeout: 3000 });
  assert(true, 'after a picture is added from 🖼️ Picture, the keys are on the slide');
  // One word for it in the toolbar and the panel: Picture, as its tooltip, Background's 🖼️ Add a picture… and
  // 🔁 Use another picture… say (✎ Edit image keeps its name, as the tool).
  const heads = (await insp.locator('h4').allTextContents()).map((t) => t.trim());
  assert(
    (await clue.getByRole('button', { name: '🖼️ Image', exact: true }).count()) === 0 && heads.includes('Picture') && !heads.includes('Image'),
    `the toolbar's button is 🖼️ Picture and the selected picture's panel is headed Picture (${JSON.stringify(heads)})`,
  );
  await page.keyboard.press('Enter');
  const enterIe = page.getByRole('dialog', { name: 'Edit image' });
  await enterIe.waitFor();
  assert(true, 'Enter on a selected picture opens ✎ Edit image, as a double-click does');
  await page.keyboard.press('Escape');
  await enterIe.waitFor({ state: 'detached' });
  // F2 on anything but a text box renames it, in the Layers list.
  await canvas.focus();
  await page.keyboard.press('F2');
  const layerName = page.locator('.layers input');
  await layerName.waitFor();
  await layerName.fill('Red block');
  await layerName.press('Enter');
  assert((await page.locator('.layers').innerText()).includes('Red block'), 'F2 on a picture renames it in the Layers list');
  // (Both taken back, its name and the picture: the slide is as it was.)
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelectorAll('.canvas .slide .el img').length === 1, null, { timeout: 3000 });
  // A shape: a double-click puts the keys on its Fill, and its menu's ✎ Edit fill says so.
  await addRect(100, 800, 200, 100);
  const shapeAt = await at(200, 850);
  await page.mouse.dblclick(shapeAt.x, shapeAt.y);
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Fill color', null, { timeout: 3000 });
  assert(true, 'a double-click on a shape puts the keys on its Fill');
  await page.mouse.click(shapeAt.x, shapeAt.y, { button: 'right' });
  const editFill = page.getByRole('menuitem', { name: /✎ Edit fill/ });
  assert((await editFill.innerText()).includes('Double-click / Enter'), 'its menu’s ✎ Edit fill shows Double-click / Enter');
  await page.keyboard.press('Escape');
  await canvas.focus();
  await page.keyboard.press('Delete');

  // ---------- 🎨 Edit image › Apply after a turn keeps the picture in its box ----------
  const editPic = (await drawn()).find((e) => e.img);
  await click(editPic.x + editPic.w / 2, editPic.y + editPic.h / 2);
  await bar.getByRole('button', { name: '✎ Edit image…' }).click();
  // The chosen tool's options are in sight (they were below Rotate and eight Adjust sliders).
  const ie = page.getByRole('dialog', { name: 'Edit image' });
  await ie.getByRole('button', { name: '🖌 Draw' }).click();
  const brushBox = await ie.getByLabel('Brush color').boundingBox();
  assert(brushBox && brushBox.y + brushBox.height < 900, '🖌 Draw shows its brush options in sight');
  // Keys on a slider are one undo step per burst, from the first change.
  await ie.locator('summary', { hasText: 'Adjust' }).click();
  const bright = ie.locator('.slider', { hasText: 'Brightness' }).locator('input');
  await bright.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  assert((await bright.inputValue()) === '103' && (await ie.getByRole('button', { name: '↶ Undo' }).isEnabled()), 'arrow keys on a slider can be undone');
  await ie.getByRole('button', { name: '↶ Undo' }).click();
  assert((await bright.inputValue()) === '100', 'one Undo takes back the whole burst');
  // Ctrl+Z with the focus still on the slider does too (a slider has no undo of its own: the key did nothing there).
  await bright.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Control+z');
  assert((await bright.inputValue()) === '100', 'Ctrl+Z on the slider takes back its burst');
  // A crop removed, then ✂ Crop again: it starts free (16:9 stayed pressed, and the first drag snapped to it).
  await ie.getByRole('button', { name: '✂ Crop' }).click();
  await ie.getByRole('button', { name: '16:9' }).click();
  await ie.getByRole('button', { name: 'Remove crop' }).click();
  await ie.getByRole('button', { name: '✂ Crop' }).click();
  assert(
    (await ie.getByRole('button', { name: '16:9' }).getAttribute('aria-pressed')) === 'false' &&
      (await ie.getByRole('button', { name: 'Free', exact: true }).getAttribute('aria-pressed')) === 'true',
    'after Remove crop, a new crop starts Free',
  );
  await ie.getByRole('button', { name: 'Remove crop' }).click();
  // Its header in the windows' one order (↶ ↷, Reset apart, Cancel, Apply, ✕); the tools' keys C, D, T, S and M, shown in
  // their tooltips; ✂ Crop pressed reads ✓ Done cropping, and C again (or a click on it) is done cropping.
  const ieHeads = (await ie.locator('header button').allInnerTexts()).map((t) => t.trim());
  assert(
    ieHeads.join(' | ') === '↶ Undo | ↷ Redo | Reset | Cancel | Apply | ✕',
    `the image window's header: ↶ Undo, ↷ Redo, Reset, Cancel, Apply, ✕ (${ieHeads.join(' | ')})`,
  );
  const pressed = async (name) => (await ie.getByRole('button', { name, exact: true }).getAttribute('aria-pressed')) === 'true';
  await page.keyboard.press('c');
  assert(
    (await pressed('✓ Done cropping')) && (await ie.getByRole('button', { name: '✓ Done cropping' }).getAttribute('title')) === 'Done cropping (C)',
    'C picks ✂ Crop, which reads ✓ Done cropping',
  );
  await page.keyboard.press('c');
  assert(
    (await pressed('✋ Select')) && (await ie.getByRole('button', { name: '✂ Crop', exact: true }).getAttribute('title')) === 'Crop (C)',
    'C again is done cropping: ✋ Select, and ✂ Crop says its key',
  );
  for (const [k, name] of [
    ['d', '🖌 Draw'],
    ['t', '🅣 Text'],
    ['s', '😂 Sticker'],
  ]) {
    await page.keyboard.press(k);
    assert(await pressed(name), `${k.toUpperCase()} picks ${name}`);
  }
  await page.keyboard.press('m');
  // A caption's font picked from the list shows once it has loaded: the picture wasn't drawn again until another edit, so
  // that edit (Flip H twice, which changes nothing) used to change the font shown.
  await ie.getByRole('button', { name: '🅣 Text' }).click();
  await ie.getByRole('button', { name: '＋ Add text in the middle' }).click();
  const preview = () => ie.locator('.canvas-host canvas').evaluate((c) => c.toDataURL());
  // (One of the bundled fonts nothing on the page has used yet: the Theme tab's previews loaded some.)
  const fresh = await ie.getByLabel('Caption font').evaluate((sel) => {
    const waiting = new Set([...document.fonts].filter((f) => f.status === 'unloaded').map((f) => f.family.replace(/["']/g, '')));
    return [...sel.options].find((o) => waiting.has(o.value.split(',')[0].replace(/["']/g, '').trim()))?.value;
  });
  await ie.getByLabel('Caption font').selectOption(fresh);
  await page.waitForFunction((f) => document.fonts.check(`900 40px ${f}`), fresh);
  await page.waitForTimeout(300);
  const loaded = await preview();
  await ie.getByRole('button', { name: '⇋ Flip H' }).click();
  await ie.getByRole('button', { name: '⇋ Flip H' }).click();
  await page.waitForTimeout(300);
  assert((await preview()) === loaded, `a caption font picked from the list shows once it has loaded (${fresh})`);
  // Its side panel says what it changes: This caption, then Whole picture with Straighten and Picture size.
  // (Its headings are drawn in capitals; their words are what the panel says.)
  const panelHeads = (await ie.locator('aside h4').allTextContents()).map((t) => t.trim());
  assert(
    panelHeads.includes('This caption') &&
      panelHeads.includes('Whole picture') &&
      (await ie.getByLabel(/^Straighten/).count()) === 1 &&
      (await ie.getByLabel(/^Picture size/).count()) === 1,
    `the caption's own sliders under This caption, the picture's under Whole picture: Straighten, Picture size (${panelHeads.join(' | ')})`,
  );
  // A caption's right-click menu: ✎ Edit text puts the cursor in its words; ⧉ Duplicate makes a second one.
  const capAt = await ie.locator('.sel').boundingBox();
  await page.mouse.click(capAt.x + capAt.width / 2, capAt.y + capAt.height / 2, { button: 'right' });
  const capMenu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    ['✎ Edit text', '⧉ Duplicate', '🗑 Delete'].every((x) => capMenu.includes(x)),
    `a caption's menu: ✎ Edit text, ⧉ Duplicate, 🗑 Delete (${capMenu.join(' | ')})`,
  );
  await page.getByRole('menuitem', { name: /✎ Edit text/ }).click();
  await page.waitForFunction(() => document.activeElement?.id === 'ie-text', null, { timeout: 3000 });
  assert(true, '✎ Edit text puts the cursor in the caption’s words');
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  assert((await ie.getByRole('button', { name: '✋ Select' }).getAttribute('aria-pressed')) === 'true', 'M picks ✋ Select');
  await ie.getByRole('button', { name: '🗑 Delete text' }).click();
  await ie.getByRole('button', { name: '✋ Select' }).click();
  await page.getByRole('button', { name: '⟳ 90°' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.waitForTimeout(500);
  const turned = (await drawn()).find((e) => e.id === editPic.id);
  assert(
    Math.abs(turned.w - editPic.h) <= 1 && Math.abs(turned.h - editPic.w) <= 1 && Math.abs(turned.x + turned.w / 2 - (editPic.x + editPic.w / 2)) <= 1,
    `the turned picture swaps its width and height, centred where it was (${editPic.w}×${editPic.h} → ${turned.w}×${turned.h})`,
  );
  // Opened again with nothing changed, Apply is greyed (nothing to save), and Ctrl+Enter just closes it: no new file, no
  // undo step, and the picture keeps its size.
  const filesBefore = await mediaCount();
  const undoBefore = await undoTitle();
  await bar.getByRole('button', { name: '✎ Edit image…' }).click();
  const applyBtn = page.getByRole('dialog', { name: 'Edit image' }).getByRole('button', { name: 'Apply', exact: true });
  await page.waitForTimeout(300);
  assert(
    (await applyBtn.isDisabled()) && (await applyBtn.getAttribute('title')).startsWith('Nothing changed yet'),
    `with nothing changed, Apply is greyed: “${await applyBtn.getAttribute('title')}”`,
  );
  await page.keyboard.press('Control+Enter');
  await page.getByRole('dialog', { name: 'Edit image' }).waitFor({ state: 'detached', timeout: 3000 });
  await page.waitForTimeout(300);
  const again = (await drawn()).find((e) => e.id === editPic.id);
  assert(
    Math.abs(again.w - turned.w) <= 1 && Math.abs(again.h - turned.h) <= 1 && (await mediaCount()) === filesBefore && (await undoTitle()) === undoBefore,
    `and Ctrl+Enter just closes it: no new file, no undo step, the same size (${again.w}×${again.h})`,
  );
  // Use original goes back to the box it had before it was edited.
  await bar.getByRole('button', { name: '✎ Edit image…' }).click();
  await page.getByRole('button', { name: 'Use original' }).click();
  await page.waitForTimeout(300);
  const orig = (await drawn()).find((e) => e.id === editPic.id);
  assert(orig.w === editPic.w && orig.h === editPic.h, `Use original brings back its size from before (${orig.w}×${orig.h})`);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  // Ctrl+arrows resize from the keyboard (Shift: 10 pixels); a picture keeps its shape.
  const pre = (await drawn()).find((e) => e.id === editPic.id);
  await click(pre.x + pre.w / 2, pre.y + pre.h / 2);
  await page.keyboard.press('Control+Shift+ArrowRight');
  await page.waitForTimeout(100);
  const bigger = (await drawn()).find((e) => e.id === editPic.id);
  assert(
    bigger.w === pre.w + 10 && Math.abs(bigger.w / bigger.h - pre.w / pre.h) < 0.05 && bigger.x === pre.x,
    `Ctrl+Shift+→ makes the picture 10 pixels wider, keeping its shape (${pre.w}×${pre.h} → ${bigger.w}×${bigger.h})`,
  );
  await page.keyboard.press('Control+Shift+ArrowLeft');
  await page.waitForTimeout(100);
  assert((await drawn()).find((e) => e.id === editPic.id).w === pre.w, 'and Ctrl+Shift+← narrows it back');
  for (let i = 0; i < 30; i++) await page.keyboard.press('Control+ArrowRight');
  await page.waitForTimeout(100);
  const many = (await drawn()).find((e) => e.id === editPic.id);
  assert(many.w === pre.w + 30 && Math.abs(many.w / many.h - pre.w / pre.h) < 0.02, `30 presses keep its shape (${pre.w}×${pre.h} → ${many.w}×${many.h})`);
  for (let i = 0; i < 30; i++) await page.keyboard.press('Control+ArrowLeft');

  // ---------- The History names these ----------
  await clue.getByRole('button', { name: /Background ▾/ }).click();
  await page.getByLabel('Slide background color').evaluate((i) => {
    i.value = '#333333';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.getByLabel('Slide background color').press('Escape');
  await page.waitForTimeout(900);
  // The Background box: a picture added shows as a thumbnail (on the toolbar's swatch too), and ⌫ Clear picture takes
  // off only the picture, the color staying (one undo step).
  await clue.getByRole('button', { name: /Background ▾/ }).click();
  await page.getByRole('button', { name: '🖼️ Add a picture…' }).click();
  await page.locator('.picker .item', { hasText: 'big.png' }).first().click();
  const swatchPic = await clue.locator('.toolbar .swatch').evaluate((e) => getComputedStyle(e).backgroundImage);
  assert(swatchPic.startsWith('url('), `the Background button's swatch shows the picture (${swatchPic.slice(0, 24)})`);
  await clue.getByRole('button', { name: /Background ▾/ }).click();
  const bgBox = page.getByRole('group', { name: 'Background' });
  assert(
    (await bgBox.locator('img.bg-thumb').count()) === 1 && (await bgBox.getByRole('button', { name: 'Change…' }).count()) === 1,
    'the Background box shows the picture, with Change…',
  );
  await bgBox.getByRole('button', { name: '⌫ Clear picture' }).click();
  assert(
    (await undoTitle()).startsWith('Undo: Removed the slide background picture') &&
      (await page.getByLabel('Slide background color').inputValue()) === '#333333' &&
      (await bgBox.getByRole('button', { name: '🖼️ Add a picture…' }).count()) === 1,
    `⌫ Clear picture takes off only the picture, the color staying (${await undoTitle()})`,
  );
  await page.getByLabel('Slide background color').press('Escape');
  await page.keyboard.press('Control+z');
  // ↺ Reset background says so (with a color and a picture it said “Removed the slide background color”).
  await clue.getByRole('button', { name: /Background ▾/ }).click();
  await page.getByRole('button', { name: '↺ Reset background' }).click();
  assert((await undoTitle()).startsWith('Undo: Reset the slide background'), `↺ Reset background is named so (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  await clue.getByRole('button', { name: 'Close' }).click();

  // ---------- 🖼️ Media › Replace everywhere… redoes the edited picture's edits on the new file ----------
  await page.getByRole('button', { name: /^🖼️ Media/ }).click();
  const card = page.locator('.card', { hasText: 'big.png' }).first();
  const chooser = page.waitForEvent('filechooser');
  await card.getByRole('button', { name: 'Replace everywhere…' }).click();
  const blue = await page.evaluate(async () => {
    const c = new OffscreenCanvas(400, 300);
    const g = c.getContext('2d');
    g.fillStyle = '#0000ff';
    g.fillRect(0, 0, 400, 300);
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  });
  await (await chooser).setFiles({ name: 'blue.png', mimeType: 'image/png', buffer: Buffer.from(blue) });
  await page.waitForTimeout(800);
  assert((await toast.innerText()).includes('edits of 1 edited picture done again'), 'Replace says the edited picture got its edits again');
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await page.locator('.grid .tile').first().click();
  const shown = await canvas.locator(`.slide .el[data-el="${editPic.id}"] img`).evaluate(async (img) => {
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return { w: img.naturalWidth, h: img.naturalHeight, px: Array.from(g.getImageData(1, 1, 1, 1).data.slice(0, 3)) };
  });
  assert(
    shown.w === 300 && shown.h === 400 && shown.px[2] > 200 && shown.px[0] < 50,
    `the slide shows the new (blue) file, turned as edited (${shown.w}×${shown.h})`,
  );
  await clue.getByRole('button', { name: 'Close' }).click();

  await page
    .locator('nav')
    .getByRole('button', { name: /🕘 History/ })
    .click();
  const labels = (await page.locator('.hist .hr').allInnerTexts()).join('\n');
  assert(labels.includes('Slide background color #333333'), 'History: “Slide background color #333333”');
  assert(labels.includes('Added an outline to text box'), 'History: “Added an outline to text box …”');
  assert(
    !/\b\d+ changes\b/.test(labels),
    'no “N changes” steps' + (labels.match(/.*\b\d+ changes\b.*/)?.[0] ? ` (${labels.match(/.*\b\d+ changes\b.*/)[0]})` : ''),
  );

  // ---------- Pastes, Tab through the items, the keyboard's menu, nudging off the slide ----------
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await page.locator('.grid .tile').nth(1).click();
  await clue.waitFor();
  await click(960, 540);
  await page.keyboard.press('Escape');
  await canvas.focus();
  const paste = (types, withPicture) =>
    page.evaluate(
      async ([types, withPicture]) => {
        const d = new DataTransfer();
        for (const [k, v] of Object.entries(types)) d.setData(k, v);
        if (withPicture) {
          const c = new OffscreenCanvas(20, 10);
          c.getContext('2d').fillRect(0, 0, 20, 10);
          d.items.add(new File([await c.convertToBlob({ type: 'image/png' })], 'image.png', { type: 'image/png' }));
        }
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
      },
      [types, withPicture],
    );
  const word = '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body><p class=MsoNormal>Pasted from Word</p></body></html>';
  await paste({ 'text/plain': 'Pasted from Word', 'text/html': word }, true);
  await page.waitForTimeout(500);
  assert(
    /pasted from word/i.test(await canvas.locator('.slide').innerText()) && (await canvas.locator('.slide img').count()) === 0,
    'text pasted from Word goes in as text, not as the picture of it Word adds',
  );
  const count = (await drawn()).length;
  await paste({ 'text/plain': '2 slide items', 'application/x-brainrot-slide-items': 'from-another-tab' }, false);
  await page.waitForTimeout(300);
  assert(
    (await toast.innerText()).includes('copy them again') && (await drawn()).length === count,
    'items copied in another tab ask to be copied again (no "2 slide items" text)',
  );

  await addRect(1700, 500, 100, 100);
  await canvas.focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press('Shift+ArrowRight');
  assert(Number(await posField('X').inputValue()) === 1880, 'nudging stops with some of the item still on the slide');
  await setNumber(posField('X'), 2000);
  assert((await page.locator('.layers-box').innerText()).includes('off the slide'), 'the Layers list flags an item that is off the slide');
  await setNumber(posField('X'), 1700);
  // The History names a duplicate and a paste as such (from the changes alone a paste of mixed items was "Added 3 text boxes").
  await canvas.focus();
  await page.keyboard.press('Control+d');
  assert((await undoTitle()).startsWith('Undo: Duplicated shape “Rectangle”'), `Ctrl+D is “Duplicated shape “Rectangle”” (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  // A double-click on the clue's header selects no word (nothing outside a field or copyable text does)…
  await click(1750, 550);
  await clue.locator('header .hint.keys').dblclick({ position: { x: 4, y: 6 } });
  assert(await noSelection(page), `a double-click on the clue's header selects no word (${await selectedWords(page)})`);
  // …but with the item selected, a word selected with the mouse in copyable text (an error line, say) is what Ctrl+C
  // copies.
  await clue.locator('header .hint.keys').evaluate((e) => e.classList.add('selectable'));
  await clue.locator('header .hint.keys').dblclick({ position: { x: 4, y: 6 } });
  await page.evaluate(() => {
    window.addEventListener('copy', (e) => (window.__copied = { taken: e.defaultPrevented, words: String(window.getSelection()).trim() }), { once: true });
  });
  await page.keyboard.press('Control+c');
  const copiedWords = await (await page.waitForFunction(() => window.__copied, null, { timeout: 3000 })).jsonValue();
  assert(!copiedWords.taken && !!copiedWords.words, `Ctrl+C with a word selected copies the word, not the selected item (${JSON.stringify(copiedWords)})`);
  await click(1750, 550);
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  assert((await undoTitle()).startsWith('Undo: Pasted shape “Rectangle”'), `Ctrl+V is “Pasted shape “Rectangle”” (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  // The same Ctrl+V in the clue's Question box (where the keys are when a clue opens): the copied item goes on the slide
  // (its "1 slide item" went into the question), and so does a picture pasted there (it was dropped).
  const qBox = clue.locator('[data-field="q"]');
  const question = await qBox.inputValue();
  const items0 = (await drawn()).length;
  await qBox.focus();
  await page.keyboard.press('Control+v');
  assert(
    (await qBox.inputValue()) === question && (await drawn()).length === items0 + 1,
    `Ctrl+V in the Question box pastes the copied item on the slide (the question stays “${question}”)`,
  );
  /** A paste of a picture (and `words`, if any) in the box: whether the page took it (else it's the box's own paste). */
  const pastePicture = (box, words = '') =>
    box.evaluate(async (el, words) => {
      const c = new OffscreenCanvas(20, 10);
      c.getContext('2d').fillRect(0, 0, 20, 10);
      const d = new DataTransfer();
      d.items.add(new File([await c.convertToBlob({ type: 'image/png' })], 'shot.png', { type: 'image/png' }));
      if (words) d.setData('text/plain', words);
      const e = new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    }, words);
  const pictures = () => canvas.locator('.slide .el img').count();
  const pics0 = await pictures();
  await pastePicture(qBox);
  await page.waitForFunction((n) => document.querySelectorAll('.canvas .slide .el img').length > n, pics0);
  assert((await qBox.inputValue()) === question, 'a picture pasted in the Question box goes on the slide');
  // Words with a picture of them alongside (LibreOffice, Keynote) go in the box as words, not on the slide as a picture.
  const pics1 = await pictures();
  const tookWords = await pastePicture(qBox, 'Copied from LibreOffice');
  await page.waitForTimeout(400);
  assert(!tookWords && (await pictures()) === pics1, 'words pasted with a picture of them are left to the Question box');
  // In the Answer box, with the Question slide open, a picture would land on the question (it did): it says where to go.
  const aBox = clue.locator('[data-field="a"]');
  const answer = await aBox.inputValue();
  await pastePicture(aBox);
  await toast.filter({ hasText: 'Open the Answer slide to paste a picture on it' }).waitFor();
  await page.waitForTimeout(400);
  assert((await pictures()) === pics1 && (await aBox.inputValue()) === answer, 'a picture pasted in the Answer box doesn’t go on the open Question slide');
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForFunction((n) => document.querySelectorAll('.canvas .slide .el').length === n, items0);
  // One item: Move to the slide's… sits with X and Y, and names where it went.
  await click(1750, 550);
  const toLeft = position.getByRole('button', { name: "Move to the slide's left edge" });
  assert((await toLeft.count()) === 1, "Move to the slide's… is in the Inspector's Position, with X and Y");
  await toLeft.click();
  assert((await undoTitle()).startsWith("Undo: Moved shape “Rectangle” to the slide's left edge"), `and the History says where it went (${await undoTitle()})`);
  await page.keyboard.press('Control+z');
  // Turning it a little off level settles back on level; further, it turns.
  const turn = async (deg) => {
    const k = await canvas.locator('.frame .rot').boundingBox();
    const c = await at(1750, 550);
    const kx = k.x + k.width / 2;
    const ky = k.y + k.height / 2;
    const r = Math.hypot(kx - c.x, ky - c.y);
    const a = (deg * Math.PI) / 180;
    await page.mouse.move(kx, ky);
    await page.mouse.down();
    await page.mouse.move(c.x + r * Math.sin(a), c.y - r * Math.cos(a), { steps: 4 });
    await page.mouse.up();
    return Number(await posField('Rotation°').inputValue());
  };
  assert((await turn(2)) === 0, 'a rotation 2° off level settles on level');
  const ten = await turn(10);
  assert(Math.abs(ten - 10) <= 1, `a bigger one turns it (${ten}°)`);
  await setNumber(posField('Rotation°'), 0);

  await canvas.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => /, 1 of \d+/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(true, 'Tab on the canvas says which item it picked ("…, 1 of 2")');
  await page.keyboard.press('Shift+F10');
  const menu = page.getByRole('menu', { name: 'Slide item menu' });
  await menu.waitFor();
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  // (The rectangle sits on the text box: the menu starts with picking between the two.)
  assert(
    (await page.evaluate(() => document.activeElement?.getAttribute('role'))) === 'menuitemradio' && (await focused()).includes('Rectangle'),
    'Shift+F10 opens the menu for the selection, its first item focused',
  );
  await page.keyboard.press('End');
  assert((await focused()).startsWith('🗑 Delete'), 'End goes to its last item');
  await page.keyboard.press('Escape');
  assert((await menu.count()) === 0 && (await page.evaluate(() => document.activeElement?.classList.contains('canvas'))), 'Esc closes it, back on the canvas');

  // ---------- 🖼️ Picture on a question alone: the picture on top, the question in a band under it (one undo step) ----------
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('.grid .tile').nth(7).click();
  await clue.waitFor();
  await click(960, 540);
  await insp.locator('textarea').fill('Who is this?');
  // A YouTube link pasted there goes the same way (the player covered the question).
  await context.route(/i\.ytimg\.com/, (r) =>
    r.fulfill({
      contentType: 'image/png',
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'),
    }),
  );
  await canvas.focus();
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  });
  await canvas.locator('.slide .card').waitFor();
  {
    const player = await canvas.locator('.slide .el:has(.card)').boundingBox();
    const words = await canvas.locator('.slide .el:has(.text)').boundingBox();
    assert(player.y + player.height <= words.y + 2, 'a pasted YouTube link goes above the question, the text in a band under it');
  }
  await page.keyboard.press('Control+z');
  await canvas.locator('.slide .card').waitFor({ state: 'detached' });
  // Words pasted on it make a text box low on the slide, as 🅣 Text does (it went across the question's words).
  {
    const before = new Set((await drawn()).map((e) => e.id));
    await canvas.focus();
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text/plain', 'HINT: think croissant');
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    });
    await canvas.locator('.slide .el:has(.text)').nth(1).waitFor();
    const pasted = (await drawn()).filter((e) => !before.has(e.id));
    assert(pasted.length === 1 && pasted[0].y >= 700, `words pasted on the slide go low on it, under the question (${JSON.stringify(pasted)})`);
    await page.keyboard.press('Control+z');
    await canvas.locator('.slide .el:has(.text)').nth(1).waitFor({ state: 'detached' });
  }
  // New 🅣 Text boxes step down and right, each wholly on the slide and none on another (the 4th hung off its bottom).
  {
    const before = new Set((await drawn()).map((e) => e.id));
    for (let i = 0; i < 5; i++) await clue.getByRole('button', { name: '🅣 Text' }).click();
    await canvas.locator('.slide .el:has(.text)').nth(5).waitFor();
    const boxes = (await drawn()).filter((e) => !before.has(e.id));
    assert(
      boxes.length === 5 && new Set(boxes.map((b) => `${b.x},${b.y}`)).size === 5 && boxes.every((b) => b.x + b.w <= 1920 && b.y + b.h <= 1080),
      `five new text boxes are all on the slide, none on another (bottoms ${boxes.map((b) => b.y + b.h).join(', ')})`,
    );
    for (let i = 0; i < 5; i++) await clue.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
    await canvas.locator('.slide .el:has(.text)').nth(1).waitFor({ state: 'detached' });
  }
  await page.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  await page.getByRole('dialog', { name: 'Choose image' }).dispatchEvent('drop', { dataTransfer: await picture('face.png', 800, 600, '#00aa00') });
  await canvas.locator('.slide .el img').waitFor();
  const laid = await drawn();
  const newPic = laid.find((e) => e.img);
  const qText = laid.find((e) => !e.img);
  assert(
    newPic.y + newPic.h <= qText.y && qText.y + qText.h <= 1080 && qText.h >= 300,
    `a new picture goes above the question, the text in a band under it (picture ${newPic.y}–${newPic.y + newPic.h}, text ${qText.y}–${qText.y + qText.h})`,
  );
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await canvas.locator('.slide .el img').waitFor({ state: 'detached' });
  const restored = (await drawn())[0];
  assert(restored.y === 90 && restored.h === 900, 'one Ctrl+Z takes the picture away and puts the text back as it was');

  // ---------- A picture pasted into another game: its file comes in the same step (one Ctrl+Z takes both away) ----------
  await page.keyboard.press('Control+y');
  await canvas.locator('.slide .el img').waitFor();
  const face = (await drawn()).find((e) => e.img);
  await click(face.x + face.w / 2, face.y + face.h / 2);
  await page.keyboard.press('Control+c');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page);
  // (The new game, with no rounds, has arrived: until then the old one's round tabs are still there, and
  // addClassicRounds would take them for this game's and add none.)
  await roundTabsIn(page).first().waitFor({ state: 'detached' });
  await addClassicRounds(page);
  await page.locator('.grid .tile').first().click();
  await clue.waitFor();
  await canvas.focus();
  await page.keyboard.press('Control+v');
  await canvas.locator('.slide .el img').waitFor();
  assert(
    (await mediaCount()) === 1 && (await undoTitle()).startsWith('Undo: Pasted image “face.png”'),
    `a picture pasted from another game brings its file, named by it (${await undoTitle()})`,
  );
  await page.keyboard.press('Control+z');
  await canvas.locator('.slide .el img').waitFor({ state: 'detached' });
  assert((await mediaCount()) === 0, `one Ctrl+Z takes the picture and its file away (${await undoTitle()})`);

  // ---------- A font uploaded from a text box's ＋ is put on it, and the note says so (it said to pick it from the list) ----------
  await click(960, 540);
  await insp.getByRole('button', { name: 'Upload a font file' }).click();
  const fontPicker = page.getByRole('dialog', { name: 'Choose font' });
  const [fontChooser] = await Promise.all([page.waitForEvent('filechooser'), fontPicker.getByRole('button', { name: '⬆ Upload font file…' }).click()]);
  await fontChooser.setFiles({
    name: 'Channel Font.woff2',
    mimeType: 'font/woff2',
    buffer: readFileSync(new URL('../../node_modules/@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2', import.meta.url)),
  });
  const fontSaid = toast.filter({ hasText: /^Font added/ });
  await fontSaid.waitFor();
  assert(
    (await fontSaid.innerText()) === 'Font added and used for this text box' &&
      (await insp.getByLabel('Font', { exact: true }).locator('option:checked').innerText()) === 'Channel Font (uploaded)',
    `a font uploaded from the text box's ＋ is used for it, and the note says so (“${await fontSaid.innerText()}”)`,
  );

  // ---------- 🎨 Edit image on a moving GIF: every frame is edited, so it keeps moving ----------
  // (40×30, three frames of one colour each, for 0.1, 0.2 and 0.3 s, looping for ever.)
  const moving = gif(
    40,
    30,
    [1, 2, 3].map((i) => ({ px: new Uint8Array(40 * 30).fill(i), delay: i * 10 })),
  );
  const colours = [1, 2, 3].map((i) => [(i * 37) & 255, (i * 91) & 255, (i * 53) & 255]);
  await dropAt(
    await page.evaluateHandle(
      (bytes) => {
        const d = new DataTransfer();
        d.items.add(new File([new Uint8Array(bytes)], 'moving.gif', { type: 'image/gif' }));
        return d;
      },
      [...moving],
    ),
    900,
    500,
  );
  await canvas.locator('.slide .el img').waitFor();
  const gifPic = (await drawn()).find((e) => e.img);
  await click(gifPic.x + gifPic.w / 2, gifPic.y + gifPic.h / 2);
  await bar.getByRole('button', { name: '✎ Edit image…' }).click();
  const gifEditor = page.getByRole('dialog', { name: 'Edit image' });
  await gifEditor.getByText('A moving GIF: the edits go on every frame, so it keeps moving.').waitFor();
  assert(true, 'the image editor says a moving GIF keeps moving');
  // Apply, and the window closed as it starts saving (Discard, asked by Esc a moment before): the save stops.
  const gifsBefore = await mediaCount();
  await gifEditor.getByRole('button', { name: '⟳ 90°' }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Edit image"] header button.primary')?.disabled === false);
  await page.keyboard.press('Escape');
  await gifEditor.locator('[data-ask][data-ready]').waitFor();
  await gifEditor.evaluate((d) => {
    d.querySelector('header button.primary').click();
    [...d.querySelectorAll('header button')].find((b) => b.textContent.trim() === 'Discard').click();
  });
  await gifEditor.waitFor({ state: 'detached' });
  await bar.getByRole('button', { name: '✎ Edit image…' }).click();
  await gifEditor.getByText('A moving GIF: the edits go on every frame, so it keeps moving.').waitFor();
  await gifEditor.getByRole('button', { name: '⟳ 90°' }).click();
  await gifEditor.getByText('output 30×40px').waitFor();
  // Ctrl+Z as it starts saving changes nothing on screen (↶ Undo, ↷ Redo and Reset wait too): what's saved is what the
  // host saw. (Read before the save's next frame: only the page's own microtasks run in between.)
  const whileSaving = await gifEditor.evaluate(async (d) => {
    d.querySelector('header button.primary').click();
    d.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    for (let i = 0; i < 5; i++) await Promise.resolve();
    const b = (t) => [...d.querySelectorAll('header button')].find((x) => x.textContent.trim() === t);
    return {
      hint: d.querySelector('header .hint').textContent,
      off: ['↶ Undo', '↷ Redo', 'Reset'].map((t) => b(t).disabled),
      label: d.querySelector('header button.primary').textContent,
    };
  });
  assert(
    whileSaving.hint.endsWith('output 30×40px') && whileSaving.off.every(Boolean) && whileSaving.label.startsWith('Saving'),
    `while it saves, Ctrl+Z leaves the picture as it is, and ↶ Undo, ↷ Redo and Reset wait (${JSON.stringify(whileSaving)})`,
  );
  await gifEditor.waitFor({ state: 'detached' });
  const editedSaid = toast.filter({ hasText: /^Image edited/ });
  await editedSaid.waitFor();
  assert(
    /^Image edited \(original kept\): \d+ K?B, was \d+ K?B$/.test(await editedSaid.innerText()) &&
      (await mediaCount()) === gifsBefore + 1 &&
      (await editedSaid.count()) === 1,
    `a save stopped by closing the window changes nothing; the next one says how big the GIF came out (“${await editedSaid.innerText()}”, ${(await mediaCount()) - gifsBefore} file added)`,
  );
  const editedGif = await canvas
    .locator(`.slide .el[data-el="${gifPic.id}"] img`)
    .evaluate(async (img) => Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())));
  const r = new GifReader(new Uint8Array(editedGif));
  const delays = [...Array(r.numFrames())].map((_, i) => r.frameInfo(i).delay);
  const middles = [...Array(r.numFrames())].map((_, i) => {
    const px = new Uint8Array(r.width * r.height * 4);
    r.decodeAndBlitFrameRGBA(i, px);
    const at = ((r.height >> 1) * r.width + (r.width >> 1)) * 4;
    return [px[at], px[at + 1], px[at + 2]];
  });
  assert(
    r.width === 30 &&
      r.height === 40 &&
      delays.join() === '10,20,30' &&
      r.loopCount() === 0 &&
      middles.every((c, i) => c.every((v, k) => Math.abs(v - colours[i][k]) <= 2)),
    `Apply makes a GIF again, every frame turned, each as long as before, looping (${r.width}×${r.height}, ${r.numFrames()} frames of ${delays.join(', ')} hundredths)`,
  );
  // 🖼️ Media › Replace everywhere… with another moving GIF: its frames are turned too.
  await clue.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /^🖼️ Media/ }).click();
  const gifChooser = page.waitForEvent('filechooser');
  await page.locator('.card', { hasText: 'moving.gif' }).first().getByRole('button', { name: 'Replace everywhere…' }).click();
  await (
    await gifChooser
  ).setFiles({
    name: 'moving2.gif',
    mimeType: 'image/gif',
    buffer: gif(
      40,
      30,
      [1, 2].map((i) => ({ px: new Uint8Array(40 * 30).fill(i), delay: 50 })),
    ),
  });
  await toast.filter({ hasText: 'edits of 1 edited picture done again' }).waitFor();
  await page.getByRole('button', { name: 'Jeopardy!', exact: true }).click();
  await page.locator('.grid .tile').first().click();
  const replaced = new GifReader(
    new Uint8Array(
      await canvas
        .locator(`.slide .el[data-el="${gifPic.id}"] img`)
        .evaluate(async (img) => Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer()))),
    ),
  );
  assert(
    replaced.numFrames() === 2 && replaced.width === 30 && replaced.height === 40,
    `Replace with another moving GIF redoes the turn on each of its frames (${replaced.numFrames()} frames, ${replaced.width}×${replaced.height})`,
  );

  // ---------- 🖌 Drawpad on a laptop (1280×720): the whole slide fits, its bottom edge in reach ----------
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: /◼ Shape/ }).click();
  await page.getByRole('button', { name: '🖌 Drawpad…' }).click();
  const pad = page.getByRole('dialog', { name: 'Drawpad' });
  const padArea = pad.getByLabel('Drawing area');
  await padArea.waitFor();
  const fits = await padArea.evaluate((c) => {
    const r = c.getBoundingClientRect();
    const w = c.closest('.pad-wrap');
    const b = w.getBoundingClientRect();
    return {
      bottom: Math.round(r.bottom),
      wrapBottom: Math.round(b.bottom),
      window: innerHeight,
      scrolls: w.scrollHeight > w.clientHeight + 1,
      ratio: +(r.width / r.height).toFixed(3),
    };
  });
  assert(
    fits.bottom <= fits.wrapBottom && fits.bottom <= fits.window && !fits.scrolls && Math.abs(fits.ratio - 16 / 9) < 0.01,
    `at 1280×720 the whole Drawpad is in view, none of it under a scroll (${JSON.stringify(fits)})`,
  );
  // Its header goes as the image and video windows' do: ↶ ↷, Reset apart, Cancel, Insert drawing, ✕.
  const padHeads = (await pad.locator('.head button').allInnerTexts()).map((t) => t.trim());
  assert(
    padHeads.join(' | ') === '↶ Undo | ↷ Redo | Reset | Cancel | Insert drawing | ✕',
    `the Drawpad's header: ↶ Undo, ↷ Redo, Reset, Cancel, Insert drawing, ✕ (${padHeads.join(' | ')})`,
  );
  // A stroke along its bottom edge: the drawing goes in at the slide's bottom.
  const pb = await padArea.boundingBox();
  await page.mouse.move(pb.x + pb.width * 0.3, pb.y + pb.height - 2);
  await page.mouse.down();
  await page.mouse.move(pb.x + pb.width * 0.6, pb.y + pb.height - 2, { steps: 6 });
  await page.mouse.up();
  // Esc asks: Discard, or Keep drawing.
  await page.keyboard.press('Escape');
  await answerAsk(pad.getByRole('button', { name: 'Keep drawing', exact: true }));
  assert(await padArea.isVisible(), 'Esc with a drawing asks “Discard this drawing?”, and Keep drawing goes back to it');
  // (Closing or reloading the tab would lose it too: the browser asks first.)
  assert(await leaveAsks(page), 'with a drawing not inserted yet, closing the tab asks first');
  // Ctrl+Enter inserts it, as Insert drawing does (and Apply in the image and video windows).
  const idsBefore = new Set((await drawn()).map((e) => e.id));
  await page.keyboard.press('Control+Enter');
  await pad.waitFor({ state: 'detached' });
  // The drawing reaches the slide a moment after the pad closes (it's made into a picture first): wait for it.
  let drawing;
  drawing = await until(async () => (await drawn()).find((e) => !idsBefore.has(e.id)), { timeout: 5_000, every: 100 });
  assert(!!drawing && drawing.y + drawing.h >= 1070, `drawn along the pad's bottom edge, it sits at the slide's bottom (${drawing?.y} + ${drawing?.h})`);
  assert(!(await leaveAsks(page)), 'once it’s inserted, closing the tab asks nothing');
  await page.setViewportSize({ width: 1400, height: 900 });

  // ---------- The Final's answer: the same note and band as a clue's ----------
  {
    // (Its tab, from the keyboard: the page is scrolled to the drawing's slide, its toolbar over the tabs.)
    await roundTabsIn(page, { hasText: 'Final' }).press('Enter');
    const fq = page.locator('main [data-field="q"]');
    await fq.fill('Which meme is a cat?');
    await page
      .locator('main')
      .getByRole('tab', { name: /^Answer/ })
      .click();
    const note = page.locator('main [data-recap-note]');
    await note.waitFor();
    await page.getByRole('button', { name: '▶ Preview' }).click();
    const band = canvas.locator('[data-question-recap]');
    await band.waitFor();
    assert((await band.innerText()).includes('Which meme is a cat?'), 'the Final’s answer: the note, and ▶ Preview draws its question’s band');
    await page.keyboard.press('Escape');
    await band.waitFor({ state: 'detached' });
  }

  // ---------- Use this style elsewhere: the whole game's two one-off copies, and Everything in the whole game ----------
  {
    await canvas.locator('.hit').first().click();
    const scope = page.getByRole('combobox', { name: 'Which slides get this style' });
    for (const one of ['game-q', 'game-a']) {
      await scope.selectOption(one);
      await insp.getByText("A one-off copy: the game's clue text stays as it is.").waitFor();
    }
    assert(true, '“Questions / Answers in the whole game”: their hint says they are one-off copies that leave the clue text as it is');
    await scope.selectOption('game-qa');
    await insp.getByText("Makes this the game's clue text in 🎨 Theme").waitFor();
    await insp.getByRole('button', { name: 'Apply', exact: true }).click();
    const notice = page.locator('.notice').filter({ hasText: 'Style applied' });
    const said = await notice.innerText();
    assert(
      /^Style applied to \d+ slides\. It is the game's clue text now \(🎨 Theme\)/.test(said) && !said.includes('counts as edited'),
      `“Everything in the whole game”: its toast says the style is the game's clue text now (${said})`,
    );
    await notice.getByRole('button', { name: 'Undo' }).click();
  }

  // ---------- The tiebreaker's answer: the same note and band (a question button's window: rpg.mjs) ----------
  {
    await page.getByRole('button', { name: 'Add tiebreaker (optional)' }).click();
    await page.locator('main [data-field="q"]').fill('How many toilets?');
    // Alt+← on its only question slide's tab has nothing to move: swallowed, or the browser would go a page back.
    const swallowed = (tab) =>
      tab.evaluate((el) => {
        let kept = false;
        window.addEventListener('keydown', (e) => (kept = e.defaultPrevented), { once: true });
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true }));
        return kept;
      });
    const slideTab = (name) => page.locator('main').getByRole('tab', { name });
    assert(await swallowed(slideTab('Question slide')), 'Alt+← on the first tab, with nothing to move, never reaches the browser (Back)');
    await slideTab(/^Answer/).click();
    assert(await swallowed(slideTab(/^Answer/)), 'nor does it on the Answer’s tab');
    const note = page.locator('main [data-recap-note]');
    await note.waitFor();
    await page.getByRole('button', { name: '▶ Preview' }).click();
    const band = canvas.locator('[data-question-recap]');
    await band.waitFor();
    assert((await band.innerText()).includes('How many toilets?'), 'the tiebreaker’s answer: the note, and ▶ Preview draws its question’s band');
    await page.keyboard.press('Escape');
    await band.waitFor({ state: 'detached' });
  }

  // ---------- A slide item whose card button hands out a 🤫 Card, pasted into a game with the same card (MERGES-3-SPEC §X) ----------
  // Two games, each an RPG screen with an Old chest and a 🤫 Card “Treasure map”, the same but for its ids; the first
  // game's chest has a 🤫 Send a card button handing it out. Pasted in the second, the chest's button uses that game's
  // own card: one “Treasure map”, and a toast says so.
  {
    /** @param {string} id @param {string} title @param {object[]} actions */
    const cardGame = (id, title, actions) => ({
      id,
      version: 2,
      title,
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
      players: [
        { id: 'p1', name: 'Ann', color: '#e6194b' },
        { id: 'p2', name: 'Bob', color: '#3cb44b' },
      ],
      cards: [{ id: `${id}_map`, name: 'Treasure map', background: { color: '#663300' }, elements: [] }],
      rounds: [{ id: `${id}_r`, name: 'Adventure', mode: 'rpg', world: `${id}_w` }],
      worlds: [
        {
          id: `${id}_w`,
          name: 'World',
          maps: [
            {
              id: `${id}_m`,
              name: 'Overworld',
              cols: 1,
              rows: 1,
              screens: [
                {
                  id: `${id}_s`,
                  name: 'Start',
                  col: 0,
                  row: 0,
                  slide: {
                    background: { color: '#2f6b3a' },
                    elements: [
                      {
                        id: `${id}_chest`,
                        name: 'Old chest',
                        kind: 'shape',
                        shape: 'rect',
                        x: 300,
                        y: 300,
                        w: 160,
                        h: 160,
                        rotation: 0,
                        opacity: 1,
                        zIndex: 1,
                        fill: '#887755',
                        stroke: '#000',
                        strokeWidth: 0,
                        radius: 0,
                        role: { class: 'interactable', actions },
                      },
                    ],
                  },
                },
              ],
              visibility: 'discovered',
              showExits: true,
              revealNeighbors: false,
              diagonals: false,
              wrap: false,
              transition: 'cut',
            },
          ],
        },
      ],
      media: [],
      audio: {},
      dice: [],
      theme: {},
      wheels: [],
    });
    const send = { id: 'sendmap', do: 'card', slide: { background: {}, elements: [] }, saved: 'g_se_from_map', to: 'trigger' };
    writeFileSync(resultsPath('slideeditor-card-from.json'), JSON.stringify(cardGame('g_se_from', 'Card from', [send])));
    writeFileSync(resultsPath('slideeditor-card-here.json'), JSON.stringify(cardGame('g_se_here', 'Card here', [])));
    /** The screen Start's slide, open in the screen editor. */
    const editStart = async () => {
      await roundTabsIn(page, { hasText: 'Adventure' }).click();
      await page.getByRole('button', { name: 'Screen Start' }).click();
      await page.getByRole('button', { name: '✎ Edit screen' }).click();
      await canvas.locator('.slide .el').first().waitFor();
    };
    // (The $200 clue's editor is still open from the GIF checks: its backdrop would cover Open… and the round tabs.)
    await clue.getByRole('button', { name: 'Close' }).click();
    await clue.waitFor({ state: 'detached' });
    await openGameFileAnyway(page, resultsPath('slideeditor-card-from.json'), 'Card from');
    await editStart();
    await click(380, 380);
    await page.keyboard.press('Control+c');
    await toast.filter({ hasText: /^Copied/ }).waitFor();
    await openGameFileAnyway(page, resultsPath('slideeditor-card-here.json'), 'Card here');
    await editStart();
    await canvas.focus();
    await page.keyboard.press('Control+v');
    await canvas.locator('.slide .el').nth(1).waitFor();
    const usedMap = toast.filter({ hasText: 'Used this game’s “Treasure map”' });
    await usedMap.waitFor({ timeout: 5000 });
    assert(true, 'a chest whose button hands out a 🤫 Card, pasted in a game with the same card, uses that game’s own, and says so');
    // (Its button hands out this game's card, as the editor's game is saved.)
    const pastedCard = async () => {
      const g = await stored(page, 'editorDraft');
      const els = g?.worlds?.[0]?.maps?.[0]?.screens?.[0]?.slide?.elements ?? [];
      return els.flatMap((/** @type {any} */ e) => e.role?.actions ?? []).find((/** @type {any} */ a) => a.do === 'card')?.saved;
    };
    assert(
      await until(async () => (await pastedCard()) === 'g_se_here_map'),
      `the pasted chest’s button hands out this game’s own “Treasure map” (${await pastedCard()})`,
    );
    await page.getByRole('button', { name: '◀ Back to the map' }).click();
    await page.locator('nav > button', { hasText: '🤫 Cards' }).click();
    const maps = page.getByRole('list', { name: 'Cards' }).getByRole('button', { name: 'Treasure map', exact: true });
    assert(await until(async () => (await maps.count()) === 1), `one “Treasure map” in 🤫 Cards after the paste (${await maps.count()})`);
  }

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nSlide editor E2E passed.');
} catch (e) {
  await failureShots('slideeditor', browser);
  throw e;
} finally {
  await browser.close();
}
