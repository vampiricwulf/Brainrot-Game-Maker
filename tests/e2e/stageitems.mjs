// @ts-check
// Pictures and text boxes the host puts on the stage during the game, and covered items. One window: the stage's menu
// (a tile's too, as the board fills the stage) adds text there (typed in the panel's strip) and a picture; a picture
// file dropped on the stage goes where it's dropped. An item drags, resizes by a handle, and has its own menu (cover it,
// delete…); a press beside the picked one only puts it down (the tile under it doesn't open). Items stay with their
// moment: the board's come back on the board, a clue's question and answer have their own. Delete and Ctrl+Z.
// A 📽️ Just slides tile of covered pictures (a card, a blur, hidden): viewers see the card's number, never the picture under
// it, and nothing of a hidden one; a click on one, or its button in the panel's Covered row, uncovers it; the blue
// button goes to Done ▶ board (no Reveal). Two windows: the audience window draws the items and the covers; the host's
// copy shows a covered picture faded. In one window no file name reaches the host panel or a toast.
// A touch screen: a finger takes a handle or the knob a little outside it, a long press on a picked covered item opens
// its menu and doesn't uncover it, and one on the stage beside a picked item opens a menu at once. The keys: Tab picks
// an item (named by what it is and its cover, never its words or file), and Shift+F10 opens its menu. A drag cut short by
// Undo (the item gone from under the pointer) leaves play saved as ever. A hidden covered item has no box to press in one
// window: the Covered row uncovers it.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { clip as makeClip, fixturePage, wav } from './mediafixtures.mjs';
import {
  appFile,
  assert,
  assertEq,
  boardTilesIn,
  confirmStrip,
  editorReady,
  failureShots,
  hostPanelIn,
  launchChromium,
  longPress,
  menuLines,
  openGameFile,
  openMenu,
  packGame,
  png,
  resultsPath,
  section,
  stageBoxIn,
  stepButton,
  toastsIn,
  toolsRowIn,
  until,
} from './helpers.mjs';

const file = appFile();
// (Every file's name carries "zqxw": none may show in the host panel or a toast in one window.)
const files = { red: png(220, 30, 30, 60, 60), green: png(30, 200, 60, 60, 60), blue: png(40, 60, 220, 60, 60) };
/** @param {string} t @param {number} [y] */
const text = (t, y = 60) => ({
  id: `t_${t.replace(/\W/g, '')}`,
  x: 160,
  y,
  w: 1600,
  h: 160,
  rotation: 0,
  opacity: 1,
  zIndex: 1,
  kind: 'text',
  text: t,
  font: 'Inter',
  size: 90,
  weight: 700,
  italic: false,
  underline: false,
  uppercase: false,
  color: '#ffffff',
  align: 'center',
  vAlign: 'middle',
  lineHeight: 1.2,
  letterSpacing: 0,
  autoFit: true,
});
/** @param {string} id @param {string} media @param {number} x @param {object} cover */
const pic = (id, media, x, cover) => ({ id, x, y: 300, w: 500, h: 500, rotation: 0, opacity: 1, zIndex: 2, kind: 'image', media, fit: 'cover', cover });
const game = {
  id: 'g_stage_items',
  version: 2,
  title: 'Stage items',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: false,
    defaultTimerSeconds: 30,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
  },
  players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i] })),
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
          title: 'Pick a box',
          clues: [
            {
              id: 'q1',
              value: null,
              type: 'standard',
              noAnswer: true,
              questionSlide: {
                background: {},
                elements: [
                  text('Pick one!'),
                  pic('e1', 'red', 120, { look: 'card' }),
                  pic('e2', 'green', 710, { look: 'blur' }),
                  pic('e3', 'blue', 1300, { look: 'hidden' }),
                ],
              },
              answerSlide: { background: {}, elements: [text('')] },
            },
            {
              id: 'q3',
              value: null,
              type: 'standard',
              questionSlide: { background: {}, elements: [text('Q3')] },
              answerSlide: { background: {}, elements: [text('A3')] },
            },
          ],
        },
        {
          id: 'c2',
          title: 'Plain',
          clues: [
            {
              id: 'q2',
              value: null,
              type: 'standard',
              questionSlide: { background: {}, elements: [text('Q2')] },
              answerSlide: { background: {}, elements: [text('A2')] },
            },
            {
              id: 'q4',
              value: null,
              type: 'standard',
              questionSlide: { background: {}, elements: [text('Q4')] },
              answerSlide: { background: {}, elements: [text('A4')] },
            },
          ],
        },
      ],
    },
  ],
  media: Object.entries(files).map(([id, b]) => ({ id, name: `${id}-zqxw.png`, mime: 'image/png', size: b.length, kind: 'image' })),
  audio: {},
  // (A slice whose button shows the next hidden thing on stage, as Q does.)
  wheels: [
    {
      id: 'w_next',
      name: 'Next card wheel',
      spinDurationMs: 300,
      removeAfterLanding: false,
      segments: [{ id: 'sn', label: 'Show one', color: '#3cb44b', weight: 1, actions: [{ id: 'a_next', do: 'reveal', next: true }] }],
    },
  ],
  dice: [],
  theme: {},
};
const packPath = resultsPath('stage-items.brainrot');
writeFileSync(packPath, await packGame(game, files));

const browser = await launchChromium();
const errors = [];
try {
  // (A 320×240 WebM, made in a page of its own: it goes on the stage at 1.5×, 480×360.)
  const fixtures = await browser.newContext();
  const clipBytes = await makeClip(await fixturePage(fixtures));
  await fixtures.close();
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => (errors.push(`dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, packPath);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play').waitFor();
  await boardTilesIn(page).first().waitFor();

  const stage = stageBoxIn(page);
  const items = stage.locator('[data-stage-item]');
  const strip = confirmStrip(page);
  const panel = hostPanelIn(page);
  /** Nothing the host panel or a toast says names a file. */
  const noNames = async (/** @type {string} */ when) => {
    const said = `${await panel.innerText()} ${(await toastsIn(page).allInnerTexts()).join(' ')}`;
    assert(
      !said.includes('zqxw'),
      `no file name in the panel or a toast (${when})${said.includes('zqxw') ? `: ${JSON.stringify(said.slice(Math.max(0, said.indexOf('zqxw') - 120), said.indexOf('zqxw') + 40))}` : ''}`,
    );
  };

  /**
   * A file dropped on the stage at a share of its size (`fx`, `fy`).
   * @param {string} name @param {string} type @param {Buffer} bytes @param {number} fx @param {number} fy
   */
  const dropFile = (name, type, bytes, fx, fy) =>
    page.evaluate(
      ([name, type, b64, fx, fy]) => {
        const bin = atob(String(b64));
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const dt = new DataTransfer();
        dt.items.add(new File([u], String(name), { type: String(type) }));
        const t = /** @type {HTMLElement} */ (document.querySelector('[data-stage-box]'));
        const r = /** @type {HTMLElement} */ (t.querySelector('.stage')).getBoundingClientRect();
        for (const kind of ['dragover', 'drop'])
          t.dispatchEvent(
            new DragEvent(kind, {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
              clientX: r.left + r.width * Number(fx),
              clientY: r.top + r.height * Number(fy),
            }),
          );
      },
      [name, type, bytes.toString('base64'), fx, fy],
    );
  const videos = stage.locator('[data-stage-items] video');
  const stageRow = panel.locator('.mc .item[aria-label="Stage video"]');
  /** The stage's box (the hook helper's, not a class), to see it keeps its size. */
  const stageSize = async () => JSON.stringify(await stageBoxIn(page).boundingBox());
  const toasted = (/** @type {string} */ t) => until(async () => (await toastsIn(page).allInnerTexts()).some((x) => x.includes(t)), `the toast “${t}”`);

  section('One window: text from a tile’s menu, a picture dropped on the board');
  await boardTilesIn(page).nth(1).click({ button: 'right' });
  const lines = await menuLines(page);
  assert(
    ['🔤 Text here…', '🖼️ Picture here…', '🎞️ Video here…', '📋 Paste a picture · Ctrl+V'].every((l) => lines.includes(l)) &&
      lines.indexOf('🎞️ Video here…') === lines.indexOf('🖼️ Picture here…') + 1,
    `a tile's menu adds text and pictures to the board: ${JSON.stringify(lines)}`,
  );
  await openMenu(page)
    .getByRole('menuitem', { name: /Text here/ })
    .click();
  await strip.locator('input').fill('Hello stage');
  await strip.locator('input').press('Enter');
  await until(async () => (await items.count()) === 1, 'the text box on the stage');
  assertEq(await stage.locator('[data-stage-items] .slide').innerText(), 'Hello stage', 'the text box says what was typed');
  await page.keyboard.press('Escape');
  const red = files.red.toString('base64');
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u], 'dropped-zqxw.png', { type: 'image/png' }));
    const t = /** @type {HTMLElement} */ (document.querySelector('[data-stage-box]'));
    // (Measured on the stage itself, not its box: the box has the letterbox round it.)
    const r = /** @type {HTMLElement} */ (t.querySelector('.stage')).getBoundingClientRect();
    for (const type of ['dragover', 'drop'])
      t.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * 0.75, clientY: r.top + r.height * 0.6 }),
      );
  }, red);
  await until(async () => (await items.count()) === 2, 'the dropped picture on the stage');
  const sb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await stage.locator('.stage').boundingBox());
  const dropped = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).boundingBox());
  const mid = { x: dropped.x + dropped.width / 2, y: dropped.y + dropped.height / 2 };
  assert(
    Math.abs(mid.x - (sb.x + sb.width * 0.75)) < 4 && Math.abs(mid.y - (sb.y + sb.height * 0.6)) < 4,
    `the picture is centred where it was dropped (${JSON.stringify(mid)})`,
  );
  await noNames('after the drop');

  section('One window: a video dropped, pasted or picked goes on the stage, paused');
  await page.keyboard.press('Escape');
  const sizeBefore = await stageSize();
  await dropFile('clip-zqxw.webm', 'video/webm', clipBytes, 0.3, 0.4);
  await until(async () => (await items.count()) === 3, 'the dropped video on the stage');
  await videos.first().waitFor();
  const vb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(2).boundingBox());
  const vmid = { x: vb.x + vb.width / 2, y: vb.y + vb.height / 2 };
  assert(
    Math.abs(vmid.x - (sb.x + sb.width * 0.3)) < 4 && Math.abs(vmid.y - (sb.y + sb.height * 0.4)) < 4,
    `the video is centred where it was dropped (${JSON.stringify(vmid)})`,
  );
  const scale = 1920 / sb.width;
  assert(
    Math.abs(vb.width * scale - 480) < 3 && Math.abs(vb.height * scale - 360) < 3,
    `at the clip's shape, 1.5× its 320×240 (${Math.round(vb.width * scale)}×${Math.round(vb.height * scale)})`,
  );
  await page.waitForFunction(
    () =>
      (document.querySelector('[data-stage-items] video') instanceof HTMLVideoElement
        ? /** @type {HTMLVideoElement} */ (document.querySelector('[data-stage-items] video')).readyState
        : 0) >= 1,
  );
  await page.waitForTimeout(1000);
  const waits = await videos
    .first()
    .evaluate((v) => ({ paused: /** @type {HTMLVideoElement} */ (v).paused, t: /** @type {HTMLVideoElement} */ (v).currentTime }));
  assert(waits.paused && waits.t === 0, `it waits, paused at its start (${JSON.stringify(waits)})`);
  await stageRow.waitFor();
  assert(true, 'Playing now has a Stage video row');
  await toasted('Video on the stage, paused: Space plays it');
  await noNames('after a video is dropped');
  assertEq(await stageSize(), sizeBefore, 'the stage keeps its size with the video and its row up');
  // Covered, viewers (one window: the stage) have no player and the panel no row; shown, it's there, paused.
  await items.nth(2).click({ button: 'right', position: { x: 3, y: 3 } });
  assert((await menuLines(page)).includes('# 🎞️ Video on the stage'), 'its menu is a video’s');
  await openMenu(page)
    .getByRole('menuitem', { name: /numbered card/ })
    .click();
  await until(async () => (await videos.count()) === 0 && (await stageRow.count()) === 0, 'covered: no player, no row');
  await items.nth(2).click({ button: 'right', position: { x: 3, y: 3 } });
  await openMenu(page)
    .getByRole('menuitem', { name: /Show to viewers/ })
    .click();
  await videos.first().waitFor();
  await stageRow.waitFor();
  assert(await videos.first().evaluate((v) => /** @type {HTMLVideoElement} */ (v).paused), 'shown again: it is there, paused');
  await page.keyboard.press('Escape');
  // A file that isn't a picture or a video: the nameless refusal (a sound too).
  await dropFile('notes-zqxw.txt', 'text/plain', Buffer.from('hello'), 0.5, 0.5);
  await toasted('That file isn’t a picture or video that can go on the stage');
  await page.waitForTimeout(300);
  await dropFile('beep-zqxw.wav', 'audio/wav', wav(1), 0.5, 0.5);
  await page.waitForTimeout(500);
  assertEq(await items.count(), 3, 'a text file and a sound are refused');
  await noNames('after the refusals');
  // Ctrl+V with a video file copied: one more.
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u], 'copied-zqxw.webm', { type: 'video/webm' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, clipBytes.toString('base64'));
  await until(async () => (await videos.count()) === 2, 'Ctrl+V with a video file copied put it on the stage');
  await noNames('after a video is pasted');
  await page.keyboard.press('Escape');
  // 🎞️ Video here…: the computer's own file window, the video where it was asked for.
  const [vc] = await Promise.all([
    page.waitForEvent('filechooser'),
    (async () => {
      await page.mouse.click(sb.x + sb.width * 0.8, sb.y + sb.height * 0.75, { button: 'right' });
      await openMenu(page)
        .getByRole('menuitem', { name: /Video here/ })
        .click();
    })(),
  ]);
  await vc.setFiles({ name: 'chosen-zqxw.webm', mimeType: 'video/webm', buffer: clipBytes });
  await until(async () => (await videos.count()) === 3, '🎞️ Video here… put the chosen file on the stage');
  const cb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.last().boundingBox());
  assert(
    Math.abs(cb.x + cb.width / 2 - (sb.x + sb.width * 0.8)) < 4 && Math.abs(cb.y + cb.height / 2 - (sb.y + sb.height * 0.75)) < 4,
    'it lands where the menu was opened',
  );
  await noNames('after 🎞️ Video here…');
  // Ctrl+Z takes one off, its row going; Ctrl+Y brings it back, paused.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await until(
    async () => (await videos.count()) === 2 && (await panel.locator('.mc .item[aria-label^="Stage video"]').count()) === 2,
    'Ctrl+Z took the video off, and its row',
  );
  await page.keyboard.press('Control+y');
  await until(async () => (await videos.count()) === 3, 'Ctrl+Y brought it back');
  assert(await videos.last().evaluate((v) => /** @type {HTMLVideoElement} */ (v).paused), 'paused');
  for (const n of [2, 1, 0]) {
    await page.keyboard.press('Control+z');
    await until(async () => (await videos.count()) === n, `Ctrl+Z took a video off (${n} left)`);
  }
  // (Its cover and its showing were steps too: the last Ctrl+Z covered it again. Two more: back as it was before.)
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 2, 'the board back to its text box and picture');

  section('Drag, resize, its menu, and a press beside it');
  await page.mouse.move(mid.x, mid.y);
  await page.mouse.down();
  await page.mouse.move(mid.x - 100, mid.y - 50, { steps: 6 });
  await page.mouse.up();
  const moved = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).boundingBox());
  assert(Math.abs(moved.x - (dropped.x - 100)) < 3 && Math.abs(moved.y - (dropped.y - 50)) < 3, 'the picture moved with the drag');
  // The bottom-right handle: a picture keeps its shape.
  const handle = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).locator('.handle').nth(4).boundingBox());
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + 60, handle.y + 60, { steps: 6 });
  await page.mouse.up();
  const bigger = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).boundingBox());
  assert(
    bigger.width > moved.width + 40 && Math.abs(bigger.width / bigger.height - moved.width / moved.height) < 0.05,
    'the corner handle made it bigger, the same shape',
  );
  // A drag snaps it to the stage's middle (a guide line shows while it lasts).
  const pb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).boundingBox());
  const midX = sb.x + sb.width / 2;
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await page.mouse.down();
  await page.mouse.move(midX + 3, pb.y + pb.height / 2 + 1, { steps: 8 });
  assert((await stage.locator('.item-handles .guide.v').count()) > 0, 'a guide line shows where it snaps');
  await page.mouse.up();
  assertEq(await stage.locator('.item-handles .guide').count(), 0, 'the guide goes once it’s let go');
  const snapped = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.nth(1).boundingBox());
  assert(Math.abs(snapped.x + snapped.width / 2 - midX) < 1, `a drag near the middle snapped it there (${snapped.x + snapped.width / 2} vs ${midX})`);
  // The text box's words being typed, the picture's move taken back and done again under them: they stay.
  await items.first().click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Edit its words/ })
    .click();
  await strip.locator('input').fill('Half typed');
  const pictureX = async () => ((await items.nth(1).boundingBox()) ?? { x: NaN }).x;
  await hostPanelIn(page).locator('button[title^="Undo"]').first().click();
  await until(async () => Math.abs((await pictureX()) - pb.x) < 1, 'the picture back where it was');
  assertEq(await strip.locator('input').inputValue(), 'Half typed', '↶ Undo of something else on the stage keeps the words being typed for the text box');
  await strip.getByRole('button', { name: 'Cancel' }).click();
  await hostPanelIn(page).locator('button[title^="Redo"]').first().click();
  await until(async () => Math.abs((await pictureX()) - snapped.x) < 1, 'the picture in the middle again');
  await items.first().click({ button: 'right' });
  const itemLines = await menuLines(page);
  for (const l of [
    '✎ Edit its words… · Enter',
    '🔠 Bigger text',
    '🔡 Smaller text',
    '📋 Copy · Ctrl+C',
    '⧉ Duplicate · Ctrl+D',
    '🙈 Hide it under a numbered card',
    '🗑 Delete · Delete',
  ])
    assert(itemLines.includes(l), `the text box's menu has ${l}`);
  await openMenu(page)
    .getByRole('menuitem', { name: /numbered card/ })
    .click();
  await until(async () => (await stage.locator('[data-stage-items] .cover-card').count()) === 1, 'the text box under a card');
  assert(!(await stage.locator('[data-stage-items] .slide').innerText()).includes('Hello'), 'in one window, its words are under the card');
  // Picked, a press on a tile only puts it down; the next one opens the tile.
  await boardTilesIn(page).nth(3).click();
  await page.waitForTimeout(300);
  assertEq(await stage.locator('[data-slide]').count(), 0, 'a press beside the picked item opened nothing');
  await boardTilesIn(page).nth(3).click();
  await stage.locator('[data-slide]').waitFor();
  assertEq(await items.count(), 0, "the board's items aren't on the clue");

  section('A clue’s question and answer have their own items');
  await stage.click({ button: 'right', position: { x: 200, y: 120 } });
  await openMenu(page)
    .getByRole('menuitem', { name: /Text here/ })
    .click();
  await strip.locator('input').fill('On the question');
  await strip.locator('input').press('Enter');
  await until(async () => (await items.count()) === 1, 'a text box on the question');
  // 🔠 Bigger text: its words grow (one step).
  const sizeOf = () =>
    stage
      .locator('[data-stage-items] .slide [data-el]')
      .first()
      .evaluate((el) => {
        const t = /** @type {HTMLElement} */ (el.querySelector('*') ?? el);
        return parseFloat(getComputedStyle(t).fontSize);
      });
  const size0 = await sizeOf();
  await items.first().click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Bigger text/ })
    .click();
  await until(async () => (await sizeOf()) > size0 * 1.1, '🔠 Bigger text made its words bigger');
  await page.keyboard.press('Control+z');
  await until(async () => Math.abs((await sizeOf()) - size0) < 0.5, 'Ctrl+Z put its size back');
  // Ctrl+C with it picked, then Ctrl+V on the answer: a copy there, where it was (one step).
  await items.first().click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Escape');
  await page.keyboard.press('r');
  await stage.locator('[data-slide="answer"]').waitFor();
  assertEq(await items.count(), 0, 'the answer has none of the question’s');
  await page.keyboard.press('Control+v');
  await until(async () => (await items.count()) === 1, 'Ctrl+V put the copied text box on the answer');
  assertEq(await stage.locator('[data-stage-items] .slide').innerText(), 'On the question', 'the copy says what the text box said');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 0, 'Ctrl+Z took the copy off');
  await page.keyboard.press('r');
  await stage.locator('[data-slide="1"]').waitFor();
  assertEq(await items.count(), 1, 'back on the question, its text box is there');
  await items.first().click();
  // A held arrow key is one step: one Ctrl+Z puts it back where it was.
  const xOf = async () => /** @type {{ x: number }} */ (await items.first().boundingBox()).x;
  const x0 = await xOf();
  for (let i = 0; i < 20; i++) await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  await until(async () => (await xOf()) > x0 + 50, 'the held arrow moved it');
  await page.keyboard.press('Control+z');
  await until(async () => Math.abs((await xOf()) - x0) < 1, 'one Ctrl+Z put the held arrow’s move back');
  await page.keyboard.press('Delete');
  await until(async () => (await items.count()) === 0, 'Delete took the picked text box off');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 1, 'Ctrl+Z put it back');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();
  await until(async () => (await items.count()) === 2, "the board's two items again");

  section('A Just slides tile of covered pictures');
  await boardTilesIn(page).first().click();
  await stage.locator('[data-slide]').waitFor();
  const slideEl = (/** @type {string} */ id) => stage.locator(`.slide-area [data-el="${id}"]`);
  await until(async () => (await slideEl('e1').locator('.cover-card').innerText()) === '1', 'the card says 1');
  assertEq(await slideEl('e1').locator('img').count(), 0, 'no picture under a card (one window)');
  assertEq(await slideEl('e2').locator('.blurred img').count(), 1, 'the blurred one is blurred');
  assertEq(await slideEl('e3').count(), 0, 'nothing of a hidden one');
  const row = panel.locator('[data-cover-row]');
  // Q (👁 Show next) shows the next hidden one, in order of their cards: 1, then 2. Ctrl+Z hides each again.
  await page.keyboard.press('q');
  await until(async () => (await slideEl('e1').locator('img').count()) === 1, 'Q uncovered card 1');
  assertEq(await slideEl('e2').locator('.blurred img').count(), 1, 'and only card 1');
  await page.keyboard.press('q');
  await until(async () => (await slideEl('e2').locator('.blurred img').count()) === 0, 'Q again uncovered 2');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await until(async () => (await slideEl('e1').locator('img').count()) === 0, 'two Ctrl+Z covered them again');
  assertEq(await slideEl('e2').locator('.blurred img').count(), 1, 'the blurred one blurred again');
  assertEq(
    (await row.locator('button').allInnerTexts()).map((t) => t.trim()),
    ['1', '2', '3', '✨ Show all'],
    "the panel's 🙈 Hidden here row, by the cards' words",
  );
  assert((await row.innerText()).trim().startsWith('🙈 Hidden here'), `the row is 🙈 Hidden here (${(await row.innerText()).replace(/\s+/g, ' ')})`);
  assert((await panel.locator('[data-next]').first().innerText()).includes('Done ▶ board'), 'the blue button is Done ▶ board (no Reveal)');
  await slideEl('e1').locator('[data-uncover]').click();
  await until(async () => (await slideEl('e1').locator('img').count()) === 1, 'a click uncovered the card');
  await row.locator('[data-cover="e3"]').click();
  await until(async () => (await slideEl('e3').locator('img').count()) === 1, "the panel's button uncovered the hidden one");
  assertEq(await stage.locator('[data-slide]').count(), 1, 'uncovering never went on to the board');
  await noNames('with covered pictures');
  await page.keyboard.press('Control+z');
  await until(async () => (await slideEl('e3').count()) === 0, 'Ctrl+Z covered it again');
  // A wheel slice's 👁 Show the next hidden thing does what Q does: card 1 is shown, so it's the blurred one (2).
  await toolsRowIn(page).getByRole('button', { name: '🎡 Wheel' }).click();
  await page.getByRole('button', { name: 'Next card wheel', exact: true }).click();
  const wheelBox = page.locator('[data-tool-controls]');
  await stepButton(wheelBox, '🎡 Spin!').click();
  const nextButton = wheelBox.getByRole('button', { name: 'Show the next hidden thing', exact: true });
  await nextButton.waitFor({ timeout: 10000 });
  await nextButton.click();
  await page.keyboard.press('Escape');
  await wheelBox.waitFor({ state: 'detached' });
  await until(async () => (await slideEl('e2').locator('.blurred img').count()) === 0, 'a slice’s Show the next hidden thing showed card 2');
  assertEq(await slideEl('e3').count(), 0, 'and only card 2');
  await page.keyboard.press('Control+z');
  await until(async () => (await slideEl('e2').locator('.blurred img').count()) === 1, 'Ctrl+Z blurred it again');

  section('Two windows: the audience draws the covers; the host’s copy shows them faded');
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  aud.on('pageerror', (e) => errors.push(`[audience] ${e.message}`));
  const audEl = (/** @type {string} */ id) => aud.locator(`.slide-area [data-el="${id}"]`);
  await until(async () => (await audEl('e2').locator('.blurred img').count()) === 1, 'the audience window blurs the blurred one');
  assertEq(await audEl('e3').count(), 0, 'the audience window has nothing of the hidden one');
  assertEq(await audEl('e1').locator('img').count(), 1, 'the uncovered one shows in the audience window');
  await until(async () => (await slideEl('e3').locator('.under.covered img').count()) === 1, "the host's copy shows the hidden one faded");
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();
  await until(async () => (await aud.locator('[data-stage-items] .cover-card').count()) === 1, "the board's covered text box is a card in the audience window");
  await until(async () => (await stage.locator('[data-stage-items] .under.covered').count()) === 1, "and faded in the host's copy");
  // A first click on a covered item only picks it (to move it, still covered); a click on it picked uncovers it.
  await items.first().click();
  await page.waitForTimeout(600);
  assertEq(await aud.locator('[data-stage-items] .cover-card').count(), 1, 'a first click on a covered item only picks it');
  await items.first().click();
  await until(async () => (await aud.locator('[data-stage-items] .cover-card').count()) === 0, 'a click on it picked uncovered it');
  assert((await aud.locator('[data-stage-items] .slide').innerText()).includes('Hello stage'), 'its words show in the audience window');

  section('Ctrl+V, 📌 On every screen, and ⚙ Advanced edit');
  await page.keyboard.press('Escape');
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u], 'pasted-zqxw.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, files.green.toString('base64'));
  await until(async () => (await items.count()) === 3, 'Ctrl+V put the copied picture on the board');
  await until(async () => (await aud.locator('[data-stage-items] img').count()) === 2, 'the audience window shows it too');
  await items.nth(2).click({ button: 'right', position: { x: 3, y: 3 } });
  await openMenu(page)
    .getByRole('menuitem', { name: /On every screen/ })
    .click();
  await page.keyboard.press('Escape');
  await boardTilesIn(page).nth(2).click();
  await stage.locator('[data-slide]').waitFor();
  assertEq(await items.count(), 1, '📌 the pinned picture is on the clue too, the board’s others aren’t');
  await page.keyboard.press('r');
  await stage.locator('[data-slide="answer"]').waitFor();
  assertEq(await items.count(), 1, 'and on its answer');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();
  await until(async () => (await items.count()) === 3, 'back on the board: its two and the pinned one');
  // (The pinned one is listed first: the board's own text box is the next.)
  await items.nth(1).click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Advanced edit/ })
    .click();
  const ed = page.locator('[data-items-editor]');
  await ed.waitFor();
  const inEditor = ed.locator('[data-el]');
  assertEq(await inEditor.count(), 2, 'the advanced editor has the board’s own two items');
  const eb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await inEditor.nth(1).boundingBox());
  await page.mouse.click(eb.x + eb.width / 2, eb.y + eb.height / 2);
  await page.keyboard.press('Delete');
  await until(async () => (await items.count()) === 2, 'a Delete in the editor takes it off the stage');
  await ed.getByTitle(/Undo/).first().click();
  await until(async () => (await items.count()) === 3, 'the editor’s own Undo puts it back on the stage');
  await ed.locator('button', { hasText: /Text$/ }).first().click();
  await until(async () => (await items.count()) === 4, 'a text box added in the editor is on the stage');
  await ed.getByRole('button', { name: 'Done' }).click();
  await ed.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 3, 'one Ctrl+Z takes back the whole edit');

  section('A drag is saved once it’s let go');
  /** An item's place on the stage (the last one's), as a share of the stage's size. */
  const placeOf = async (/** @type {import('playwright-core').Locator} */ item = items.last()) => {
    const st = /** @type {{ x: number, y: number, width: number, height: number }} */ (await stage.locator('.stage').boundingBox());
    const b = /** @type {{ x: number, y: number }} */ (await item.boundingBox());
    return { x: (b.x - st.x) / st.width, y: (b.y - st.y) / st.height };
  };
  const draggedItem = stage.locator(`[data-stage-item="${await items.last().getAttribute('data-stage-item')}"]`);
  const before = /** @type {{ x: number, y: number, width: number, height: number }} */ (await items.last().boundingBox());
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 - 80, before.y + before.height / 2 - 40, { steps: 6 });
  await page.mouse.up();
  const dragged = await placeOf();
  // A drag cut short: Ctrl+Z twice with the button down takes back the move, then the item itself, so it's gone from
  // under the pointer before the button comes up. Play is saved again all the same: a change made by the keys after it
  // (no press on an item, which would end any drag left open) is there after a reload.
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u], 'short-zqxw.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, files.blue.toString('base64'));
  await until(async () => (await items.count()) === 4, 'a picture pasted on the board, to drag');
  const short = /** @type {{ x: number, y: number, width: number, height: number }} */ (await stage.locator('[data-stage-item].picked').boundingBox());
  await page.mouse.move(short.x + short.width / 2, short.y + short.height / 2);
  await page.mouse.down();
  await page.mouse.move(short.x + short.width / 2 + 70, short.y + short.height / 2 + 30, { steps: 6 });
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 3, 'two Ctrl+Z in the middle of a drag took the dragged picture off');
  await page.mouse.up();
  // (The keys may be on an item still, from a click on it a while back: Tab picks the one it comes to.)
  await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.activeElement?.matches('[data-stage-item]'))); i++) await page.keyboard.press('Tab');
  const nudgedId = await stage.locator('[data-stage-item].picked:focus').getAttribute('data-stage-item');
  const nudgedItem = stage.locator(`[data-stage-item="${nudgedId}"]`);
  const unmoved = await placeOf(nudgedItem);
  await page.keyboard.press('Shift+ArrowDown');
  await until(async () => (await placeOf(nudgedItem)).y > unmoved.y + 0.02, 'the arrows moved an item reached with Tab');
  const nudged = await placeOf(nudgedItem);
  await page.keyboard.press('Escape');
  // And a video dropped: it's there after the reload too, its file with it.
  await dropFile('kept-zqxw.webm', 'video/webm', clipBytes, 0.2, 0.8);
  await until(async () => (await videos.count()) === 1, 'a video dropped before the reload');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  const coversBefore = await stage.locator('[data-stage-items] .cover-card').count();
  await page.reload();
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await boardTilesIn(page).first().waitFor();
  await until(async () => (await items.count()) === 4, 'the items after a reload');
  assertEq(await stage.locator('[data-stage-items] .cover-card').count(), coversBefore, 'a reload mid-show keeps what was shown: nothing comes back hidden');
  await until(async () => (await videos.count()) === 1 && !!(await videos.first().getAttribute('src')), 'the video is back after the reload, with its file');
  await stageRow.waitFor();
  assertEq(
    await panel
      .locator('.mc')
      .innerText()
      .then((t) => t.includes('missing')),
    false,
    'its row is a Stage video’s, not a missing file’s',
  );
  const after = await placeOf(draggedItem);
  assert(
    Math.abs(after.x - dragged.x) < 0.005 && Math.abs(after.y - dragged.y) < 0.005,
    `the dragged item is where it was let go after a reload (${JSON.stringify({ dragged, after })})`,
  );
  const kept = await placeOf(nudgedItem);
  assert(
    Math.abs(kept.x - nudged.x) < 0.005 && Math.abs(kept.y - nudged.y) < 0.005,
    `a move made after a drag was cut short by Undo is saved too (${JSON.stringify({ unmoved, nudged, kept })})`,
  );
  // (The video off again: what follows counts the others.)
  await stage.locator('[data-stage-item][aria-label^="Video"]').click();
  await page.keyboard.press('Delete');
  await until(async () => (await items.count()) === 3, 'the video taken off again');

  section('One window: a hidden covered item has nothing to press, and comes back from the 🙈 Hidden here row');
  const hiddenId = await items.last().getAttribute('data-stage-item');
  await items.last().click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /Hide it gone/ })
    .click();
  await until(async () => (await items.count()) === 2, 'covered with nothing, it has no box to press on stream');
  assertEq(await stage.locator(`[data-stage-item="${hiddenId}"]`).count(), 0, 'the hidden one is the one with no box');
  assertEq(await stage.locator('.hit.picked').count(), 0, 'and no picked frame shows where it is');
  await row.locator(`[data-cover="${hiddenId}"]`).click();
  await until(async () => (await items.count()) === 3, 'its button in the 🙈 Hidden here row shows it: its box is back');
  // (As it was: uncovered, then its cover, taken back.)
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 2, 'Ctrl+Z hid it again');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === 3, 'and Ctrl+Z again took its cover off');
  assertEq(await row.locator(`[data-cover="${hiddenId}"]`).count(), 0, 'it left the 🙈 Hidden here row');

  section('A touch screen: a finger takes the handles, a long press opens a menu and uncovers nothing');
  const last = items.last();
  await last.click();
  // (No hover, as on a touch screen.)
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  /** What a finger 12px outside this handle's (or the knob's) middle presses: still it, 32px across on a touch screen. */
  const fingerOn = (/** @type {import('playwright-core').Locator} */ h) =>
    h.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2 - 12, r.top + r.height / 2 - 12);
      return at === el;
    });
  assert(await fingerOn(last.locator('.handle').first()), 'a finger just outside the corner handle still takes it');
  assert(await fingerOn(last.locator('.knob')), 'a finger just outside the turning knob still takes it');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  const cards = stage.locator('[data-stage-items] .cover-card');
  const cardsBefore = await cards.count();
  await last.click({ button: 'right' });
  await openMenu(page)
    .getByRole('menuitem', { name: /numbered card/ })
    .click();
  await until(async () => (await cards.count()) === cardsBefore + 1, 'the picture under a card');
  // Picked and covered: a long press on it opens its menu, and lifting the finger doesn't uncover it.
  await longPress(last);
  await openMenu(page).waitFor();
  await page.waitForTimeout(500);
  assertEq(await cards.count(), cardsBefore + 1, 'a long press on a picked covered item opened its menu and left it covered');
  await page.keyboard.press('Escape');
  // A long press on the stage beside the picked item opens a menu at once (it puts the item down too).
  await last.click({ button: 'right' });
  await page.keyboard.press('Escape');
  assert(await last.evaluate((e) => e.classList.contains('picked')), 'the item is picked');
  await longPress(boardTilesIn(page).last());
  await openMenu(page).waitFor({ timeout: 2000 });
  assert(!(await last.evaluate((e) => e.classList.contains('picked'))), 'and the item is put down');
  await page.keyboard.press('Escape');

  section('The keys: Tab picks an item, Shift+F10 opens its menu');
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.activeElement?.matches('[data-stage-item]'))); i++) await page.keyboard.press('Tab');
  const focused = page.locator('[data-stage-item]:focus');
  assertEq(await focused.count(), 1, 'Tab reaches an item on the stage');
  assert(await focused.evaluate((e) => e.classList.contains('picked')), 'and picks it');
  const each = await items.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  const names = each.join(' | ');
  assert(
    each.length > 1 &&
      each.every((n) => /^(Picture|Text box) \d+ on the stage( \(covered: [^)]+\))?$/.test(n)) &&
      each.some((n) => /\(covered: \d+\)$/.test(n)),
    `each item is named by what it is, its number and its cover, and nothing else: ${names}`,
  );
  assert(!names.includes('zqxw') && !names.includes('Hello'), 'no item is named by its file or its words');
  // (One hanging off the stage, reached by the keys, doesn't scroll the stage over.)
  const shifted = await focused.evaluate(async (hit) => {
    const h = /** @type {HTMLElement} */ (hit);
    const was = h.style.left;
    h.style.left = '1800px';
    h.blur();
    h.focus();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    h.style.left = was;
    let moved = 0;
    for (let n = h.parentElement; n; n = n.parentElement) moved += n.scrollLeft + n.scrollTop;
    return moved;
  });
  assertEq(shifted, 0, 'an item hanging off the stage, reached by the keys, scrolls nothing');
  await page.keyboard.press('Shift+F10');
  const keyLines = await menuLines(page);
  assert(keyLines.includes('🗑 Delete · Delete'), `Shift+F10 opens the picked item's own menu: ${JSON.stringify(keyLines)}`);
  await page.keyboard.press('Escape');
  // Tab on past the items: the last one is put down, so Delete and the arrows are the game's again.
  for (let i = 0; i < 6 && (await page.evaluate(() => !!document.activeElement?.matches('[data-stage-item]'))); i++) await page.keyboard.press('Tab');
  assertEq(await stage.locator('.hit.picked').count(), 0, 'tabbing on past the items puts the picked one down');

  section('Delete on an item reached with Tab picks no other item');
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.activeElement?.matches('[data-stage-item]'))); i++) await page.keyboard.press('Tab');
  const beforeDelete = await items.count();
  assertEq(await stage.locator('.hit.picked').count(), 1, 'Tab picked an item again');
  await page.keyboard.press('Delete');
  await until(async () => (await items.count()) === beforeDelete - 1, 'Delete took the picked item off');
  // (The keys land on the nearest control once the item is gone: a moment later.)
  await page.waitForTimeout(200);
  assertEq(await stage.locator('.hit.picked').count(), 0, 'no other item is picked once it’s gone');
  assert(!(await page.evaluate(() => !!document.activeElement?.matches('[data-stage-item]'))), 'and the keys aren’t on another item');
  await page.keyboard.press('Control+z');
  await until(async () => (await items.count()) === beforeDelete, 'Ctrl+Z puts it back');

  section('One window: ⚙ Advanced edit takes a file from the computer and names no file');
  // (Nothing covered: the editor opens in one window.)
  for (let i = 0; i < 6; i++) {
    const c = stage.locator('[data-stage-item][aria-label*="covered"]');
    if (!(await c.count())) break;
    await c.first().click({ button: 'right', position: { x: 3, y: 3 } });
    await openMenu(page)
      .getByRole('menuitem', { name: /Show to viewers/ })
      .click();
    await page.keyboard.press('Escape');
  }
  assertEq(await stage.locator('[data-stage-item][aria-label*="covered"]').count(), 0, 'every item is uncovered');
  const textBox = stage.locator('[data-stage-item][aria-label^="Text box"]').first();
  await textBox.click({ button: 'right', position: { x: 3, y: 3 } });
  await openMenu(page)
    .getByRole('menuitem', { name: /Advanced edit/ })
    .click();
  await ed.waitFor();
  const inOne = await items.count();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), ed.locator('.toolbar button', { hasText: /Picture$/ }).click()]);
  assertEq(await page.locator('.picker[role="dialog"]').count(), 0, 'in one window 🖼️ Picture opens no list of the game’s files');
  await chooser.setFiles({ name: 'chosen-zqxw.png', mimeType: 'image/png', buffer: files.blue });
  await until(async () => (await items.count()) === inOne + 1, 'the file from the computer is on the stage');
  const layers = await ed.locator('[aria-label="Layers"]').innerText();
  assert(layers.includes('Picture') && !layers.includes('zqxw'), `Layers names it Picture, never by its file: ${JSON.stringify(layers)}`);
  assert(!(await ed.innerText()).includes('zqxw'), 'nothing in the editor names the file');
  await noNames('a file added in the advanced editor');
  // A picture with no name of its own (one added with an audience window open, or by an older version; here, its name
  // emptied in Layers) is named by what it is too: in Layers, the selected item's bar, its menu, and what they say aloud.
  const layerRow = ed.locator('[aria-label="Layers"] [data-layer] button.name', { hasText: 'Picture' }).first();
  await layerRow.click();
  await layerRow.press('F2');
  const nameBox = ed.locator('[aria-label="Layers"] input[aria-label="Layer name"]');
  await nameBox.fill('');
  await nameBox.press('Enter');
  await ed.locator('[aria-label^="Selected: "]').waitFor();
  const unnamed = await ed.locator('[aria-label="Layers"]').innerText();
  assert(unnamed.includes('Picture') && !unnamed.includes('zqxw'), `an unnamed picture's layer reads Picture, never its file: ${JSON.stringify(unnamed)}`);
  assertEq(await ed.locator('[aria-label^="Selected: "]').getAttribute('aria-label'), 'Selected: Picture', 'the selected item’s bar names it by what it is');
  await layerRow.press('F2');
  assertEq(await nameBox.inputValue(), 'Picture', 'renaming it starts from Picture, not its file’s name');
  await nameBox.press('Escape');
  await layerRow.click({ button: 'right' });
  const menuSays = await page.locator('[role="menu"][aria-label$=" menu"]').evaluate((m) => `${/** @type {HTMLElement} */ (m).innerText} ${m.outerHTML}`);
  assert(menuSays.includes('Picture') && !menuSays.includes('zqxw'), 'its menu names it Picture, never by its file');
  await page.keyboard.press('Escape');
  assert(!(await ed.evaluate((e) => e.outerHTML.includes('zqxw'))), 'nothing in the editor names the file: no words, tooltip or label');
  await ed.locator('.toolbar button', { hasText: /Shape/ }).first().click();
  await ed.locator('.toolbar button', { hasText: 'Rectangle' }).click();
  await until(async () => (await items.count()) === inOne + 2, 'a shape added in the editor is on the stage');
  // A picture named in Layers (as 💠 Tokens ▾ names a token's, a 🔒 one's too), copied and pasted: named by what it is.
  const namedIn = (/** @type {string} */ name) => ed.locator('[aria-label="Layers"] [data-layer] button.name', { hasText: name });
  await layerRow.click();
  await layerRow.press('F2');
  await nameBox.fill('Doom');
  await nameBox.press('Enter');
  await namedIn('Doom').waitFor();
  const pictures = await namedIn('Picture').count();
  await namedIn('Doom').click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await until(async () => (await items.count()) === inOne + 3, 'the picture pasted in the editor is on the stage');
  assertEq([await namedIn('Doom').count(), await namedIn('Picture').count()], [1, pictures + 1], 'Layers names the pasted one Picture, not by its name');
  await ed.getByTitle(/Undo/).first().click();
  await until(async () => (await items.count()) === inOne + 2, 'the editor’s Undo takes it off again');
  await ed.getByRole('button', { name: 'Done' }).click();
  await ed.waitFor({ state: 'detached' });

  section('One window: Enter on a shape opens no editor while an item beside it is covered');
  // (The new picture and the shape lie over the text box: its menu is asked for on the box itself.)
  const tb = /** @type {{ x: number, y: number }} */ (await textBox.boundingBox());
  await textBox.dispatchEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: tb.x + 3, clientY: tb.y + 3 });
  await openMenu(page)
    .getByRole('menuitem', { name: /Hide from viewers/ })
    .click();
  await page.keyboard.press('Escape');
  // (The shape was added last: it's the top one.)
  const shape = items.last();
  await shape.click({ button: 'right' });
  const shapeLines = await menuLines(page);
  assert(
    shapeLines.some((l) => l.startsWith('⚙ Edit the shape…')) && !shapeLines.some((l) => l.includes('Edit the picture')),
    `a shape's menu says what Enter edits: ${JSON.stringify(shapeLines)}`,
  );
  await page.keyboard.press('Escape');
  await shape.click();
  await page.keyboard.press('Enter');
  await until(
    async () => (await toastsIn(page).allInnerTexts()).some((t) => t.includes('Show them to viewers first')),
    'Enter on the shape says to show them first',
  );
  assertEq(await ed.count(), 0, 'and the editor stays shut');
  await shape.dblclick();
  await page.waitForTimeout(200);
  assertEq(await ed.count(), 0, 'a double-click opens no editor either');

  section('A drag ends at Esc, and at Ctrl+Z, as its own step');
  const turnOf = () => shape.evaluate((e) => /** @type {HTMLElement} */ (e).style.transform);
  const boxOf = async () => /** @type {{ x: number, y: number, width: number, height: number }} */ (await shape.boundingBox());
  await shape.click();
  const turn0 = await turnOf();
  const kb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await shape.locator('.knob').boundingBox());
  await page.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
  await page.mouse.down();
  await page.mouse.move(kb.x + kb.width / 2 + 90, kb.y + kb.height / 2 + 40, { steps: 6 });
  const turn1 = await turnOf();
  assert(turn1 !== turn0, `the knob turns the shape (${turn0} to ${turn1})`);
  await page.keyboard.press('Escape');
  assertEq(await stage.locator('.hit.picked').count(), 0, 'Esc in the middle of a turn puts the item down');
  // (The button still down: the pointer over the item turns nothing more.)
  const over = await boxOf();
  await page.mouse.move(over.x + over.width / 2, over.y + over.height / 2, { steps: 5 });
  await page.mouse.move(over.x + over.width / 2 + 30, over.y + over.height / 2 - 20, { steps: 5 });
  assertEq(await turnOf(), turn1, 'after Esc the pointer turns it no further');
  await page.mouse.up();
  await page.mouse.move(over.x + over.width / 2 - 20, over.y + over.height / 2 + 10, { steps: 4 });
  assertEq(await turnOf(), turn1, 'nor once the button is up');
  await page.keyboard.press('Control+z');
  await until(async () => (await turnOf()) === turn0, 'the turn was one step: Ctrl+Z takes it back');
  assert(
    (await toastsIn(page).allInnerTexts()).some((t) => /Undid Turn a /.test(t)),
    'named as a turn',
  );
  // Ctrl+Z with the button down: the drag ends as a step, and that step is what's undone.
  await shape.click();
  const b0 = await boxOf();
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.mouse.down();
  await page.mouse.move(b0.x + b0.width / 2 - 90, b0.y + b0.height / 2 - 50, { steps: 6 });
  const b1 = await boxOf();
  assert(Math.abs(b1.x - b0.x) > 40, 'the drag moved the shape');
  await page.keyboard.press('Control+z');
  const near = (/** @type {{ x: number, y: number }} */ a, /** @type {{ x: number, y: number }} */ b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
  await until(async () => near(await boxOf(), b0), 'Ctrl+Z in the middle of a drag puts the item back where the drag began');
  await page.mouse.move(b0.x + b0.width / 2 - 140, b0.y + b0.height / 2 - 20, { steps: 5 });
  assert(near(await boxOf(), b0), 'and the pointer, still down, moves it no more');
  await page.mouse.up();
  await page.keyboard.press('Control+y');
  await until(async () => near(await boxOf(), b1), 'Ctrl+Y brings the drag back: it was a step of its own');

  section('The audience window closes: what’s open on covered things, or on the game’s files, goes, as it wouldn’t open in one window');
  {
    const lost = panel.locator('[data-audience-lost]');
    /** @type {import('playwright-core').Page} */
    let win;
    const open = async (/** @type {string} */ name) => {
      [win] = await Promise.all([page.waitForEvent('popup'), panel.getByRole('button', { name, exact: true }).click()]);
      win.on('pageerror', (e) => errors.push(`[audience] ${e.message}`));
      await lost.waitFor({ state: 'detached' });
      await win.locator('[data-stage-items]').first().waitFor({ state: 'attached' });
    };
    const close = async () => {
      await win.close();
      await lost.waitFor();
    };
    const photo = stage.locator('[data-stage-item][aria-label^="Picture"]').first();
    // (The items lie over one another: each one's menu is asked for on the item itself.)
    const menuOn = async (/** @type {import('playwright-core').Locator} */ item, /** @type {RegExp} */ what) => {
      await item.evaluate((el) => {
        const r = el.getBoundingClientRect();
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.x + 3, clientY: r.y + 3 }));
      });
      await openMenu(page).getByRole('menuitem', { name: what }).click();
    };
    const filesNamed = () => page.evaluate(() => /zqxw/.test(document.body.innerText));
    const toldToShow = async () => (await toastsIn(page).allInnerTexts()).some((t) => /^Show (it|them) to viewers first/.test(t));
    const full = ed;
    const picEditor = page.getByRole('dialog', { name: 'Edit image' });
    await page.keyboard.press('Escape');
    await open('📺 Audience');

    await menuOn(textBox, /Edit its words/);
    assertEq(await strip.locator('input').inputValue(), 'Hello stage', 'with the audience window, a covered text box’s words are asked in the strip');
    await strip.locator('input').fill('Hello secret');
    await close();
    await strip.waitFor({ state: 'detached' });
    assert(true, 'that window closed: the question goes, with its words and what was typed');
    await until(() => textBox.evaluate((el) => el === document.activeElement), 'the keys are back on the text box that asked, as its Cancel puts them');
    assert(await toldToShow(), 'and it says why, as asking for it in one window does');
    await open('Reopen (A)');

    await menuOn(photo, /numbered card/);
    await menuOn(photo, /Edit the picture/);
    await picEditor.waitFor();
    await close();
    await picEditor.waitFor({ state: 'detached' });
    assert(true, 'the picture editor on a covered picture goes');
    await open('Reopen (A)');

    await menuOn(textBox, /Advanced edit/);
    await full.waitFor();
    await close();
    await full.waitFor({ state: 'detached' });
    assert(true, '⚙ Advanced edit goes, with covered items in it');
    await open('Reopen (A)');

    // (The $400 tile: no item lies over it.)
    await stage.locator('[data-clue="q4"]').click({ button: 'right' });
    await openMenu(page)
      .getByRole('menuitem', { name: /Picture here/ })
      .click();
    await until(filesNamed, '🖼️ Picture here… lists the game’s files');
    await close();
    await until(async () => !(await filesNamed()), 'the list of 🖼️ Picture here… goes');
    await open('Reopen (A)');
    // 🎞️ Video here…: the picker, listing the game's videos (two windows may name files); gone as that window closes.
    await stage.locator('[data-clue="q4"]').click({ button: 'right' });
    await openMenu(page)
      .getByRole('menuitem', { name: /Video here/ })
      .click();
    await until(filesNamed, '🎞️ Video here… lists the game’s videos');
    assert(await page.evaluate(() => /clip-zqxw\.webm/.test(document.body.innerText)), 'the dropped clip among them, by its name');
    await close();
    await until(async () => !(await filesNamed()), 'the list of 🎞️ Video here… goes');
    await open('Reopen (A)');

    await menuOn(photo, /Show to viewers/);
    await menuOn(textBox, /Show to viewers/);
    await menuOn(textBox, /Edit its words/);
    await strip.locator('input').fill('Hello again');
    await close();
    assertEq(await strip.locator('input').inputValue(), 'Hello again', 'the words of one viewers see are still asked, what was typed kept');
    await strip.getByRole('button', { name: 'Cancel' }).click();
    await open('Reopen (A)');
    await menuOn(textBox, /Advanced edit/);
    await full.waitFor();
    // (The picture copied before, named Doom there, pasted while viewers don't see this window: they will.)
    const inTwo = await items.count();
    await page.bringToFront();
    await page.keyboard.press('Control+v');
    await until(async () => (await items.count()) === inTwo + 1, 'with the audience window, the copied picture pasted in ⚙ Advanced edit');
    await full.locator('.toolbar button', { hasText: /Picture$/ }).click();
    await page.locator('.picker[role="dialog"]').waitFor();
    await close();
    await page.locator('.picker[role="dialog"]').waitFor({ state: 'detached' });
    assertEq(
      [await full.count(), await page.locator('.picker[role="dialog"]').count()],
      [1, 0],
      'nothing covered: ⚙ Advanced edit stays, its list of the game’s files goes',
    );
    assertEq(await namedIn('Doom').count(), 1, 'the picture pasted before it closed isn’t named Doom in Layers, on stream now');
    await full.getByRole('button', { name: 'Done' }).click();
  }
  assertEq(errors, [], 'no errors');
  console.log('Stage items passed.');
} catch (e) {
  await failureShots('stageitems', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
