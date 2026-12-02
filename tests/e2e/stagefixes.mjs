// @ts-check
// Stage items, the corners of four fixes, in one window. Items copied in the editor (a 🤫 secret picture, a hotspot, a
// text box) and pasted on the stage with Ctrl+V: the picture is drawn for viewers, the hotspot stays behind. A picture
// turned 45° and dragged far into the stage's corner keeps a part of itself on the stage, where a click still picks it.
// A second finger put down beside an item a first finger is dragging neither puts the item down nor ends the drag: it's
// one step. And "Resume with my edits" after a clue's two question slides changed places in the editor: the text box
// put on each slide during the game is still on its own slide.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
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
  openGameFile,
  openMenu,
  packGame,
  png,
  resultsPath,
  section,
  stageBoxIn,
  toastsIn,
  until,
  keepAndLeave,
} from './helpers.mjs';

const file = appFile();
// (The file's name carries "zqxw": it may not show in the host panel or a toast in one window.)
const files = { red: png(220, 30, 30, 80, 80) };
/** @param {string} id @param {string} t */
const text = (id, t) => ({
  id,
  x: 160,
  y: 60,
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
/** @param {string} id @param {string} t */
const slide = (id, t) => ({ background: {}, elements: [text(id, t)] });
const game = {
  id: 'g_stage_fixes',
  version: 2,
  title: 'Stage fixes',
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
      values: [200],
      dailyDoubleCount: 0,
      categories: [
        {
          id: 'c1',
          title: 'Two slides',
          clues: [
            {
              id: 'q1',
              value: null,
              type: 'standard',
              // (Nothing on the first slide: at the resume it's known only by the id it gets on leaving the first place.)
              questionSlide: { background: {}, elements: [] },
              extraSlides: [{ id: 'x2', ...slide('t_second', 'Second slide') }],
              answerSlide: slide('t_a1', 'A1'),
            },
          ],
        },
        {
          id: 'c2',
          title: 'To copy',
          clues: [
            {
              id: 'q2',
              value: null,
              type: 'standard',
              questionSlide: {
                background: {},
                elements: [
                  text('t_copy', 'Copied words'),
                  // (As copied from an RPG screen: a 🤫 secret picture with its class and notes, and a hotspot.)
                  {
                    id: 'e_secret',
                    x: 760,
                    y: 340,
                    w: 400,
                    h: 400,
                    rotation: 0,
                    opacity: 1,
                    zIndex: 2,
                    kind: 'image',
                    media: 'red',
                    fit: 'cover',
                    secret: true,
                    hostNotes: 'Only for the host',
                  },
                  {
                    id: 'e_hot',
                    x: 200,
                    y: 700,
                    w: 300,
                    h: 200,
                    rotation: 0,
                    opacity: 1,
                    zIndex: 3,
                    kind: 'shape',
                    shape: 'rect',
                    fill: 'transparent',
                    stroke: '#000000',
                    strokeWidth: 0,
                    radius: 0,
                    hotspot: true,
                    name: 'Hotspot',
                  },
                ],
              },
              answerSlide: slide('t_a2', 'A2'),
            },
          ],
        },
      ],
    },
  ],
  media: Object.entries(files).map(([id, b]) => ({ id, name: `${id}-zqxw.png`, mime: 'image/png', size: b.length, kind: 'image' })),
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
};
const packPath = resultsPath('stage-fixes.brainrot');
writeFileSync(packPath, await packGame(game, files));

const browser = await launchChromium();
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => (errors.push(`dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, packPath);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);

  const stage = stageBoxIn(page);
  const items = stage.locator('[data-stage-item]');
  const drawn = stage.locator('[data-stage-items] .slide');
  const strip = confirmStrip(page);
  const panel = hostPanelIn(page);
  const dialog = page.getByRole('dialog', { name: 'Edit clue' });
  /** The clue's editor, shut (Esc first lets go of what's selected, or leaves a field). */
  const shutClue = async () => {
    for (let i = 0; i < 4 && (await dialog.count()); i++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    await dialog.waitFor({ state: 'detached' });
  };
  /** A tile of the board in play, pressed low on its left: clear of the items lying over the board. */
  const openTile = async (/** @type {number} */ n) => {
    const b = /** @type {{ x: number, y: number, width: number, height: number }} */ (await boardTilesIn(page).nth(n).boundingBox());
    await page.mouse.click(b.x + 12, b.y + b.height - 12);
  };
  /** Where an item is on the stage and how it's turned: its hit box's own left, top and turn. */
  const placeOf = (/** @type {import('playwright-core').Locator} */ item) =>
    item.evaluate((e) => {
      const s = /** @type {HTMLElement} */ (e).style;
      return { x: parseFloat(s.left), y: parseFloat(s.top), turn: s.transform };
    });

  section('The editor: a secret picture, a hotspot and a text box copied from a slide');
  await page.locator('.grid .tile').nth(1).click();
  await dialog.waitFor();
  await page.locator('.canvas').focus();
  await page.keyboard.press('Control+a');
  const side = await page.locator('.side').innerText();
  assert(side.includes('3 items selected'), `Ctrl+A selects the text box, the secret picture and the hotspot (${JSON.stringify(side.slice(0, 60))})`);
  await page.keyboard.press('Control+c');
  await shutClue();

  section('One window: Ctrl+V on the stage draws the secret picture and leaves the hotspot behind');
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play').waitFor();
  await boardTilesIn(page).first().waitFor();
  assertEq(await items.count(), 0, 'nothing on the stage yet');
  await page.keyboard.press('Control+v');
  await until(async () => (await items.count()) >= 2, 'Ctrl+V put the copied items on the board');
  await page.waitForTimeout(300);
  assertEq(await items.count(), 2, 'two items were pasted, each with its box to press: the hotspot wasn’t');
  assertEq(
    await items.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))),
    ['Text box 1 on the stage', 'Picture 1 on the stage'],
    'they’re the text box and the picture',
  );
  assertEq(await drawn.locator('img').count(), 1, 'the picture that was secret in the editor is drawn for viewers');
  assertEq(await drawn.locator('.el.secret, .el.hotspot').count(), 0, 'nothing on the stage is marked secret or a hotspot');
  assert((await drawn.innerText()).includes('Copied words'), 'the text box says its words');
  const said = `${await panel.innerText()} ${(await toastsIn(page).allInnerTexts()).join(' ')}`;
  assert(!said.includes('zqxw') && !said.includes('Only for the host'), 'the panel and the toasts name no file and tell no host note');

  section('A picture turned 45° and dragged far into a corner keeps a part of itself on the stage');
  const pic = stage.locator('[data-stage-item][aria-label^="Picture"]');
  const picId = /** @type {string} */ (await pic.getAttribute('data-stage-item'));
  assert(await pic.evaluate((e) => e.classList.contains('picked')), 'the pasted picture is the picked one');
  const pb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await pic.boundingBox());
  const kb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await pic.locator('.knob').boundingBox());
  const c = { x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 };
  const r = c.y - (kb.y + kb.height / 2);
  await page.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
  await page.mouse.down();
  await page.keyboard.down('Shift');
  await page.mouse.move(c.x + r * Math.SQRT1_2, c.y - r * Math.SQRT1_2, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  assertEq((await placeOf(pic)).turn, 'rotate(45deg)', 'the knob with Shift turned it 45°');
  /**
   * A point of the picture that's on the stage, in the window: the middle of the points of the stage (a few pixels in
   * from its edges) where the picture is what a press lands on. Null when no part of it is there.
   */
  const onStage = () =>
    page.evaluate((id) => {
      const st = /** @type {HTMLElement} */ (document.querySelector('[data-stage-box] .stage')).getBoundingClientRect();
      const at = (/** @type {number} */ x, /** @type {number} */ y) =>
        document.elementFromPoint(x, y)?.closest('[data-stage-item]')?.getAttribute('data-stage-item') === id;
      let [n, sx, sy] = [0, 0, 0];
      for (let x = st.left + 3; x < st.right - 3; x += 3)
        for (let y = st.top + 3; y < st.bottom - 3; y += 3)
          if (at(x, y)) {
            n++;
            sx += x;
            sy += y;
          }
      // (A turned box cut by the stage's edges is a shape with no dents: the middle of its points is one of its own.)
      const mid = n ? { x: sx / n, y: sy / n } : null;
      return mid && at(mid.x, mid.y) ? { ...mid, points: n, right: st.right, bottom: st.bottom } : null;
    }, picId);
  // Dragged towards the bottom right corner, again and again, until it goes no further.
  const view = /** @type {{ width: number, height: number }} */ (page.viewportSize());
  let before = await placeOf(pic);
  for (let i = 0; i < 8; i++) {
    const grab = await onStage();
    assert(!!grab, `a part of the turned picture is on the stage to take hold of (drag ${i + 1})`);
    if (!grab) break;
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(Math.min(view.width - 4, grab.x + 500), Math.min(view.height - 4, grab.y + 400), { steps: 10 });
    await page.mouse.up();
    const now = await placeOf(pic);
    if (i > 0 && now.x === before.x && now.y === before.y) break;
    before = now;
  }
  assert(before.x > 1500 && before.y > 700, `it went into the bottom right corner (${JSON.stringify(before)})`);
  await page.keyboard.press('Escape');
  assertEq(await stage.locator('.hit.picked').count(), 0, 'Esc put it down');
  const part = await onStage();
  assert(!!part && part.points >= 9, `a part of it is still on the stage, in the corner (${JSON.stringify(part)})`);
  if (part) {
    assert(part.x < part.right - 3 && part.y < part.bottom - 3, 'that part is inside the stage');
    await page.mouse.click(part.x, part.y);
  }
  assert(await pic.evaluate((e) => e.classList.contains('picked')), 'a click on that part picks the picture');
  assertEq(await stage.locator('[data-slide]').count(), 0, 'and opened no tile under it');
  await page.keyboard.press('Escape');

  section('A second finger beside an item being dragged neither puts it down nor ends the drag');
  const box = stage.locator('[data-stage-item][aria-label^="Text box"]');
  const boxId = /** @type {string} */ (await box.getAttribute('data-stage-item'));
  // (The mouse away from the stage: it says nothing while the fingers are down.)
  await page.mouse.move(5, view.height - 5);
  const tb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await box.boundingBox());
  const sb = /** @type {{ x: number, y: number, width: number, height: number }} */ (await stage.locator('.stage').boundingBox());
  const from = { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 };
  // (Beside the item: low on the stage's left, on the board.)
  const beside = { x: sb.x + sb.width * 0.15, y: sb.y + sb.height * 0.8 };
  /**
   * A finger's event, as the browser sends it: on the item's box (the first finger, which holds it), or on whatever is
   * at the point (the second finger), or on the item's box too when `onItem` (it listens there while it's held).
   */
  const finger = (/** @type {string} */ type, /** @type {{ x: number, y: number }} */ at, /** @type {1 | 2} */ id, onItem = id === 1) =>
    page.evaluate(
      async ({ type, at, id, boxId, onItem }) => {
        const on = onItem ? document.querySelector(`[data-stage-item="${boxId}"]`) : document.elementFromPoint(at.x, at.y);
        if (!on) throw new Error(`nothing to press at ${at.x}, ${at.y}`);
        on.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerType: 'touch',
            pointerId: id,
            isPrimary: id === 1,
            button: type === 'pointermove' ? -1 : 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: at.x,
            clientY: at.y,
          }),
        );
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      },
      { type, at, id, boxId, onItem },
    );
  const start = await placeOf(box);
  await finger('pointerdown', from, 1);
  assert(await box.evaluate((e) => e.classList.contains('picked')), 'a finger on the text box picks it');
  for (const k of [0.5, 1]) await finger('pointermove', { x: from.x + 40 * k, y: from.y + 30 * k }, 1);
  const first = await placeOf(box);
  assert(first.x > start.x + 30 && first.y > start.y + 20, `the finger drags it (${JSON.stringify({ start, first })})`);
  await finger('pointerdown', beside, 2);
  assert(await box.evaluate((e) => e.classList.contains('picked')), 'a second finger beside it doesn’t put it down');
  for (const k of [1.5, 2]) await finger('pointermove', { x: from.x + 40 * k, y: from.y + 30 * k }, 1);
  const second = await placeOf(box);
  assert(second.x > first.x + 30 && second.y > first.y + 20, `and the first finger’s drag goes on (${JSON.stringify({ first, second })})`);
  // The second finger's own moves and its lift, as the item hears them too: they aren't the drag's.
  await finger('pointermove', { x: beside.x + 60, y: beside.y - 40 }, 2, true);
  assertEq(await placeOf(box), second, 'the second finger moving doesn’t move the item');
  await finger('pointerup', beside, 2);
  await finger('pointerup', beside, 2, true);
  assertEq(await placeOf(box), second, 'the second finger lifted: the item stays where the first one has it');
  await finger('pointermove', { x: from.x + 100, y: from.y + 75 }, 1);
  const third = await placeOf(box);
  assert(third.x > second.x + 10 && third.y > second.y + 8, `and still follows the first finger (${JSON.stringify({ second, third })})`);
  await finger('pointerup', { x: from.x + 100, y: from.y + 75 }, 1);
  assert(await box.evaluate((e) => e.classList.contains('picked')), 'it’s still the picked one once the first finger lifts');
  await page.keyboard.press('Control+z');
  await until(async () => JSON.stringify(await placeOf(box)) === JSON.stringify(start), 'one Ctrl+Z puts it back where the drag began: it was one step');
  assert(
    (await toastsIn(page).allInnerTexts()).some((t) => /Undid Move a text box/.test(t)),
    'the step is the move',
  );
  // (And the step before it is not a part of the drag: the picture's last move.)
  const picWas = await placeOf(pic);
  await page.keyboard.press('Control+z');
  await until(async () => JSON.stringify(await placeOf(pic)) !== JSON.stringify(picWas), 'the next Ctrl+Z takes back the step before the drag');
  await page.keyboard.press('Control+y');
  await page.keyboard.press('Escape');

  section('Resume with my edits: a text box put on each question slide stays with its slide when they change places');
  /** A text box typed onto the slide on stage, then put down. */
  const typeOn = async (/** @type {string} */ words) => {
    await stage.click({ button: 'right', position: { x: 200, y: 120 } });
    await openMenu(page)
      .getByRole('menuitem', { name: /Text here/ })
      .click();
    await strip.locator('input').fill(words);
    await strip.locator('input').press('Enter');
    await until(async () => (await items.count()) === 1 && (await drawn.innerText()) === words, `“${words}” is on the slide`);
    await page.keyboard.press('Escape');
  };
  await openTile(0);
  await stage.locator('[data-slide="1"]').waitFor();
  assertEq(await items.count(), 0, 'the board’s items aren’t on the clue');
  await typeOn('On the first');
  await page.keyboard.press('n');
  await stage.locator('[data-slide="2"]').getByText('Second slide').waitFor();
  assertEq(await items.count(), 0, 'slide 2 has none of slide 1’s');
  await typeOn('On the second');
  // (Its answer shown first: Esc then uses the tile up, as ▦ Done does.)
  await page.keyboard.press('r');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();
  await page.getByRole('button', { name: /Exit/ }).first().click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  // The editor: slide 2 moved before slide 1.
  await page.locator('.grid .tile').first().click();
  await dialog.waitFor();
  const tabs = dialog.getByRole('tablist', { name: 'Slides' });
  await tabs.getByRole('tab', { name: 'Question 2' }).click();
  await dialog.getByRole('button', { name: 'Move slide earlier' }).click();
  await until(async () => (await tabs.getByRole('tab', { name: 'Question 1' }).getAttribute('aria-selected')) === 'true', 'the second slide is the first now');
  assertEq(await dialog.locator('[data-field="q"]').inputValue(), 'Second slide', 'and it’s the slide that says “Second slide”');
  await shutClue();
  await page.getByRole('button', { name: '▶ Play' }).click();
  const resumeCard = page.locator('.resume-card');
  await resumeCard.waitFor();
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await resumeCard.getByRole('button', { name: 'Resume with my edits' }).click();
  await boardTilesIn(page).first().waitFor();
  await until(async () => (await items.count()) === 2, 'the board’s two items are back');
  // (Leaving the clue used its tile: ↶ Reopen in the panel makes it one to pick again.)
  await panel.getByRole('button', { name: /Reopen Two slides/ }).click();
  await until(async () => (await boardTilesIn(page).first().innerText()).includes('200'), 'the tile is back on the board');
  await openTile(0);
  await stage.locator('[data-slide="1"]').getByText('Second slide').waitFor();
  assert(
    await until(async () => (await items.count()) === 1 && (await drawn.innerText()) === 'On the second', { timeout: 5000 }),
    `the slide that was second, now first, has its own text box (${JSON.stringify(await drawn.allInnerTexts())})`,
  );
  await page.keyboard.press('n');
  await stage.locator('[data-slide="2"]').waitFor();
  assert(
    await until(async () => (await items.count()) === 1 && (await drawn.innerText()) === 'On the first', { timeout: 5000 }),
    `and the slide that was first, with nothing on it, now second, has its own (${JSON.stringify(await drawn.allInnerTexts())})`,
  );
  assertEq(errors, [], 'no errors');
  console.log('Stage fixes passed.');
} catch (e) {
  await failureShots('stagefixes', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
