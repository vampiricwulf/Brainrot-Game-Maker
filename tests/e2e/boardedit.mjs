// Board games in play: the main button goes 🎲 Roll → ▶ Move → Next turn ▶, with ◀ Previous turn right beside it (under
// the stage and in the side column), and ✎ Edit board changes the board while the game runs: add, move, connect,
// disconnect and delete spaces (players on a deleted space move to the one before it), each an undo step (in one window
// a secret space is “? (secret)” in all of it, its name nowhere on the page, its ⚙ Buttons… behind 🫣 Peek,
// and a step taken on it with the audience window open says “? (secret)” once that window closes); the audience window
// follows; 💾 Keep for next time writes the board back into the game in the editor, and without it the editor's game
// stays as it was. And a secret space's ✍ multiple-choice question with no phones (the Question on air, round 3
// merges, Area Q): its strip of choices on stream and no ✍ pill; in one window the host's Choices line waits for its
// answer and says “? (secret)”, the space's name nowhere on the page.
// A button copied in another game and pasted in ⚙ Buttons… during the show says a count, no names; a slide copied there
// and pasted in a button's ✎ Question… window brings its picture into the game being played, and words typed there on a
// slide with none take that game's clue font, not the one the editor's copy has since.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  checkItem,
  exportHtml,
  goOnCheck,
  mainButton,
  mainLabel,
  openGameFile,
  openGameFileAnyway,
  openMenu,
  menuLines,
  inspectorIn,
  packGame,
  png,
  stepButton,
  skipTurn,
  failureShots,
  assert,
  assertEq,
  launchChromium,
  section,
  awardRowIn,
  hostPanelIn,
  toolsRowIn,
  until,
  sleep,
  roundTabsIn,
  stageBoxIn,
  statusLineIn,
  toastsIn,
  resultsPath,
  keepAndLeave,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
const shots = process.env.SHOTS;

const sp = (id, name, x, y, next, more = {}) => ({ id, name, x, y, color: '#4363d8', next, ...more });
const words = (text) => ({
  background: {},
  elements: [
    {
      id: `t_${text}`,
      kind: 'text',
      text,
      x: 160,
      y: 200,
      w: 1600,
      h: 600,
      rotation: 0,
      opacity: 1,
      zIndex: 1,
      font: 'Arial',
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
    },
  ],
});
const board = {
  id: 'r_bg',
  name: 'Board game',
  mode: 'boardgame',
  slide: { background: { color: '#1d5e3a' }, elements: [] },
  spaces: [
    sp('b1', 'Start', 300, 300, ['b2']),
    sp('b2', 'Space 2', 650, 300, ['b3']),
    // (Back 3 from here is the secret space.)
    sp('b3', 'Space 3', 1000, 300, ['b4'], { onLand: [{ id: 'k3', do: 'steps', steps: -3 }] }),
    sp('b4', 'Nap time', 1400, 300, ['b5']),
    // A question worth 100, and a secret space with a button.
    sp('b5', 'Space 5', 1400, 700, ['b6'], {
      onLand: [{ id: 'q1', do: 'question', question: words('Capital of France?'), answer: words('Paris'), value: 100 }],
    }),
    // (Its 📝 Host note button is the host's own words too: in one window it waits for 👁 Show to viewers, as its notes do.)
    sp('b6', 'Trap Door', 650, 700, ['b1'], {
      secret: true,
      hostNotes: 'lava pit, they lose 100',
      onLand: [
        { id: 'a1', do: 'score', amount: 100, who: 'party' },
        { id: 'n1', do: 'note', text: 'they fall to the Dungeon' },
      ],
    }),
  ],
  mover: { kind: 'dice', dice: 'd6' },
  zones: [],
};
const game = {
  id: 'g_boardedit_e2e',
  version: 2,
  title: 'Board edit check',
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
  rounds: [board],
  media: [],
  audio: {},
  dice: [],
  theme: {},
  wheels: [],
  // (An RPG world no round plays: a 👁 Show button can aim at its screens, which one window never names.)
  worlds: [
    {
      id: 'w_caves',
      name: 'Caves',
      maps: [
        {
          id: 'm_caves',
          name: 'Caves',
          cols: 1,
          rows: 1,
          screens: [{ id: 'c_crystal', name: 'Crystal Cave', col: 0, row: 0, slide: { background: { color: '#223344' }, elements: [] } }],
          visibility: 'discovered',
          showExits: true,
          revealNeighbors: false,
          diagonals: true,
          wrap: false,
          transition: 'cut',
        },
      ],
    },
  ],
};
const gameFile = resultsPath('boardedit.json');
writeFileSync(gameFile, JSON.stringify(game));

/** Open the game (`from`: another file) and play it (with an audience window when `dual`). */
async function start(page, dual = false, from = gameFile) {
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, from);
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  const fresh = page.getByRole('alertdialog').getByRole('button', { name: 'Start a new game' });
  await fresh
    .or(page.getByRole('button', { name: 'Start game ▶' }))
    .first()
    .waitFor();
  if (await fresh.isVisible()) await fresh.click();
  let aud = null;
  if (dual) [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('.bh').waitFor();
  return aud;
}

const box = (l) => l.boundingBox();
/** ◀ Previous turn, its Skip and the blue button: on one row, side by side, as tall as each other. */
async function besideMain(page, what) {
  const prev = hostPanelIn(page).locator('[data-next-also]', { hasText: 'Previous turn' });
  // (Not the owed list's buttons above them in the cell: HOST-UX-SPEC 3.2.)
  const cell = hostPanelIn(page).locator('.next > button, .next [data-next]');
  const boxes = await cell.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })));
  const p = await box(prev);
  const m = await box(mainButton(page));
  const sameRow = boxes.every((b) => Math.abs(b.y - m.y) < 2 && Math.abs(b.h - m.height) < 2);
  const gaps = boxes.slice(1).map((b, i) => b.x - (boxes[i].x + boxes[i].w));
  assert(
    sameRow && gaps.every((g) => g >= 0 && g < 14),
    `${what}: the main cell is one row (${boxes.map((b) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)}`).join(' · ')})`,
  );
  assert(p.x < m.x, `${what}: ◀ Previous turn is just left of the main button`);
  return { p, m };
}

const last = (page) => page.locator('.bh .last').innerText();
/** The turn box's one slot (🎲 Roll d6, then ▶ Move Ann: 2), waited for while it says `want`. */
const slot = (page, want) => stepButton(page, want).waitFor({ timeout: 5000 });
const stageSpaces = (page) => stageBoxIn(page).locator('[data-space]');
/** After a resize: the stage's box stays put for a few frames (it follows the window a moment later). */
const settled = (page) =>
  page.waitForFunction(
    () =>
      new Promise((done) => {
        const el = document.querySelector('.stage-box');
        let [last, same] = ['', 0];
        const tick = () => {
          const r = JSON.stringify(el.getBoundingClientRect());
          [last, same] = [r, r === last ? same + 1 : 0];
          if (same >= 3) done(true);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );

try {
  // ---------- One window, the panel under the stage ----------
  section('Under the stage');
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  const toast = () => toastsIn(page).innerText();
  const turn = () => page.locator('.stage .turn-banner').innerText();
  // (HOST-UX-SPEC 3.2: the blue button walks the turn, 🎲 Roll ▶ first, with Skip the turn beside it.)
  assert(
    (await mainLabel(page)) === '🎲 Roll ▶' && (await stepButton(page, '🎲 Roll d6').count()) === 1,
    `the blue button is 🎲 Roll ▶; the turn box's one slot is 🎲 Roll (${await mainLabel(page)})`,
  );
  assert(
    (await hostPanelIn(page).locator('[data-next-also]').allInnerTexts()).map((t) => t.split(' ')[0] + ' ' + t.split(' ')[1]).join() === '◀ Previous,Skip the',
    'with ◀ Previous turn and Skip the turn quiet beside it',
  );
  await besideMain(page, 'rolling');
  await page.getByLabel('Steps').fill('2');
  await page.getByLabel('Steps').blur();
  await slot(page, '▶ Move Ann: 2');
  assert(
    (await mainLabel(page)) === '▶ Move Ann: 2' && (await stepButton(page, '🎲 Roll d6').count()) === 0,
    'steps typed: the slot reads ▶ Move Ann: 2, in 🎲 Roll’s place, and the blue button too',
  );
  // (One window, the panel under the stage: it keeps one height through the turns, the landing row coming and going.)
  const stageH = () => stageBoxIn(page).evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const turnSizes = [await stageH()];
  await stepButton(page, '▶ Move Ann: 2').click();
  assert((await toast()).includes('Landed on Space 3'), 'it moves');
  await page.locator('.acts', { hasText: 'Landed on Space 3' }).waitFor();
  turnSizes.push(await stageH());
  await page.keyboard.press('Control+z');
  await slot(page, '▶ Move Ann: 2');
  assert((await page.locator('.acts').count()) === 0, 'Ctrl+Z: the move is undone and its count is back in the slot');
  await page.keyboard.press('Control+Shift+z');
  await page.locator('.acts', { hasText: 'Landed on Space 3' }).waitFor();
  // (Space 3's Back 3 spaces is owed: the blue button names and runs it, never the next turn with it, as where the move
  // lands is owed next: HOST-UX-SPEC 3.2.)
  await mainButton(page, '▶ Space 3: Back 3 spaces').waitFor();
  assert((await mainLabel(page)) === '▶ Space 3: Back 3 spaces', `Ctrl+Shift+Z: moved again (${await mainLabel(page)})`);
  // (The cell keeps its width, the room of ◀ Previous turn, Skip the turn and 🎲 Roll ▶: a longer step wraps under its
  // quiet buttons, at the cell's right, HOST-UX-SPEC 3.2.)
  const p = await box(hostPanelIn(page).locator('[data-next-also]', { hasText: 'Previous turn' }));
  const skipBox = await box(hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Space 3' }));
  const blueBox = await box(mainButton(page));
  assert(
    Math.abs(skipBox.y - p.y) < 2 &&
      skipBox.x - (p.x + p.width) >= 0 &&
      skipBox.x - (p.x + p.width) < 14 &&
      Math.abs(blueBox.x + blueBox.width - (skipBox.x + skipBox.width)) < 2 &&
      blueBox.y >= skipBox.y,
    `Previous turn sits right beside Skip Space 3, the blue button at their right, on their row or under it (${[p, skipBox, blueBox].map((b) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}`).join(' · ')})`,
  );
  if (shots) await page.screenshot({ path: `${shots}/under-stage-next-turn.png` });
  // Space 3's Back 3 spaces not run: Skip Space 3 goes on without running it, never asking.
  await hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Space 3' }).click();
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  assert(!(await goOnCheck(page).count()), 'Skip Space 3: Bob’s turn, nothing asked');
  await page.locator('.acts').waitFor({ state: 'detached' });
  turnSizes.push(await stageH());
  assert(
    turnSizes.every((x) => x === turnSizes[0]),
    `under the stage, the stage keeps one size through a turn: the move (its landing row up), the check and the next turn (${turnSizes.join(' / ')})`,
  );
  await page.keyboard.press('Shift+N');
  assert((await turn()).includes('Ann'), 'Shift+N: back to Ann');
  await page.locator('.acts', { hasText: 'Landed on Space 3' }).waitFor();
  assert(
    (await mainLabel(page)) === '▶ Space 3: Back 3 spaces',
    'her turn as it was: her move is made, its landing row back, the blue button naming what it runs',
  );
  await page.keyboard.press('d');
  await page.waitForTimeout(300);
  assert((await toast()).includes('Ann already moved this turn'), `D doesn't roll a second move for her (${await toast()})`);
  // Round to a fresh turn of hers. (That's a hint: going on, as it says, puts it away rather than leaving it up on Bob's
  // turn.) Her landing and Bob's turn not played: Skip beside the blue button, each time.
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  assert((await toastsIn(page, { hasText: 'already moved' }).count()) === 0, 'going on puts D’s “Ann already moved this turn” away');
  await skipTurn(page);
  await slot(page, '🎲 Roll d6');
  assert((await turn()).includes('Ann'), 'Ann’s next turn starts with 🎲 Roll in the slot');
  await page.keyboard.press('d');
  await page.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 8000 });
  await page.waitForTimeout(1500);
  const rolledMove = await stepButton(page).evaluate((b) =>
    [...b.childNodes]
      .filter((n) => n.nodeName !== 'KBD')
      .map((n) => n.textContent)
      .join('')
      .trim(),
  );
  assert(/^▶ Move Ann: \d$/.test(rolledMove), `D rolls, and the slot moves that many (${rolledMove})`);
  // Enter moves them (the keys, not a button), and Ctrl+Z puts that count back too.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('Enter');
  await slot(page, '🎲 Roll d6');
  await page.keyboard.press('Control+z');
  await slot(page, rolledMove);
  assert((await page.getByLabel('Steps').inputValue()) === rolledMove.slice(-1), `Ctrl+Z of a move made with Enter puts its count back (${rolledMove})`);
  // Moved again, then ◀ Previous turn and Skip the turn (Bob's turn not played): her turn as it was, her move made and
  // its landing row back (the count is spent, not back for a second move).
  await page.keyboard.press('Enter');
  await page.locator('.acts').waitFor();
  const landedOn = await page.locator('.acts').innerText();
  await page.keyboard.press('Shift+N');
  await page.locator('.acts').waitFor({ state: 'detached' });
  await skipTurn(page);
  await page.locator('.acts').waitFor();
  assert(
    (await turn()).includes('Ann') && (await page.getByLabel('Steps').inputValue()) === '' && (await page.locator('.acts').innerText()) === landedOn,
    `Shift+N then Skip the turn: her turn as it was, moved (${landedOn}), and her used count isn’t back`,
  );
  // On to her next turn (whatever her landing was: Skip beside the blue button never asks).
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Ann' }).waitFor();
  await slot(page, '🎲 Roll d6');
  // A smaller window, the panel under the stage holding less (its part scrolls): a move's landing row comes into view.
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.getByLabel('Steps').fill('1');
  await page.getByLabel('Steps').blur();
  await stepButton(page, '▶ Move Ann: 1').click();
  await page.locator('.acts').waitFor();
  const actsInSight = await page
    .waitForFunction(
      () => {
        const r = document.querySelector('.acts').getBoundingClientRect();
        for (let p = document.querySelector('.acts').parentElement; p; p = p.parentElement) {
          const b = p.getBoundingClientRect();
          if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY) && (r.top < b.top - 1 || r.bottom > b.bottom + 1)) return false;
        }
        return r.bottom <= innerHeight;
      },
      null,
      { timeout: 3000 },
    )
    .then(
      () => true,
      () => false,
    );
  assert(actsInSight, 'at 1024×700, after a move the landing row is in sight in the host panel (it scrolls there)');
  await page.keyboard.press('Control+z');
  await slot(page, '▶ Move Ann: 1');
  await page.setViewportSize({ width: 1400, height: 1000 });
  // A count going back (typed, or a wheel's "Back 2"): the slot and ⤺ Move back say which way they go.
  await page.getByLabel('Steps').fill('-2');
  await page.getByLabel('Steps').blur();
  await slot(page, '⤺ Move Ann back: 2');
  // (Once Ctrl+Z has walked her piece back: Moving… till then.)
  await until(async () => (await mainLabel(page)) !== 'Moving…', 5000);
  const stepButtons = await page.locator('.bh .move button').allInnerTexts();
  assert(
    (await mainLabel(page)) === '⤺ Move Ann back: 2' && stepButtons.includes('▶ Forward 2'),
    `-2 steps: the slot reads ⤺ Move Ann back: 2, the blue button too, and the other button goes forward (${stepButtons.join(' | ')} · ${await mainLabel(page)})`,
  );
  await page.getByLabel('Steps').fill('');
  await page.getByLabel('Steps').blur();
  // Controls hidden (H): D rolls, and once the dice have landed Enter moves her (no host panel to hold the count). The
  // move takes the dice off the stage.
  await page.keyboard.press('h');
  await page.locator('.bh').waitFor({ state: 'detached' });
  await page.keyboard.press('d');
  const die = stageBoxIn(page).locator('.die');
  await die.waitFor();
  await page.waitForFunction(() => !document.querySelector('.stage-box .die.rolling'), null, { timeout: 8000 });
  // (Enter again only if it came a moment before the count went in: once she has moved, Enter moves nobody.)
  for (let i = 0; await die.count(); i++) {
    if (i === 5) throw new Error('Assertion failed: controls hidden, Enter once the dice have landed moves the player');
    await page.keyboard.press('Enter');
    await die.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  }
  await page.keyboard.press('h');
  await page.locator('.bh').waitFor();
  assert(
    // (Then the blue button is what her landing owes, or Next turn ▶: never a second move.)
    (await last(page)).includes('Ann moves') && !(await mainLabel(page)).startsWith('▶ Move'),
    `controls hidden: D then Enter moves her (${await last(page)} · ${await mainLabel(page)})`,
  );
  await page.keyboard.press('d');
  assert((await toast()).includes('Ann already moved this turn'), `and D after it doesn’t roll again on stream (${await toast()})`);
  await page.keyboard.press('Escape');
  await page.getByLabel('Steps').fill('');
  await page.getByLabel('Steps').blur();

  // ---------- Points left in the Amount box, a space's question, a secret space ----------
  // Points given on one turn stay for the next player picked then (100, 1 Enter, 2 Enter), but not into the next turn:
  // there Enter with a player picked and a count waiting moves them, as the main button says.
  const amountBox = awardRowIn(page).getByLabel('Amount');
  // (Their score: on their card on the stage's strip.)
  const card = (name) => stageBoxIn(page).locator('.strip .card', { hasText: name }).innerText();
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  // (One window: the Amount row is folded behind ± Points…, in the tools row; a pick on the stage leaves it so.)
  await toolsRowIn(page).getByRole('button', { name: '± Points…' }).click();
  await amountBox.fill('200');
  await amountBox.blur();
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  assert(
    (await card('Bob')).includes('$200') && (await amountBox.inputValue()) === '200',
    `Amount 200, 2, Enter: Bob gets it, and it stays for another (${await amountBox.inputValue()})`,
  );
  // (No question this turn: the host's own points, so the pop has no ✔ / ✘, in Bob's colour.)
  const adjPop = stageBoxIn(page).locator('.pop', { hasText: 'Bob' }).last();
  await adjPop.waitFor();
  const adjIs = await adjPop.evaluate((p) => [p.innerText, p.matches('.right, .wrong')]);
  assert(adjIs[0] === 'Bob +$200' && !adjIs[1], `with no question up, points given pop without a verdict (${adjIs.join(', ')})`);
  // (Bob's turn not played: Skip the turn goes on without asking.)
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Ann' }).waitFor();
  assert((await amountBox.inputValue()) === '', `the next turn starts with an empty Amount box (${await amountBox.inputValue()})`);
  await page.getByLabel('Send to').selectOption({ label: 'Nap time' });
  await page.keyboard.press('1');
  await page.getByLabel('Steps').fill('1');
  await page.getByLabel('Steps').blur();
  // (Once Send to has walked her piece there: Moving… till then, and Enter waits for it.)
  await mainButton(page, '▶ Move Ann: 1').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('.acts', { hasText: 'Landed on Space 5' }).waitFor();
  assert(
    !(await card('Ann')).includes('$200') && (await last(page)).includes('Ann moves 1'),
    `Ann picked, Enter moves her 1 (not the last turn's $200: ${await last(page)})`,
  );
  // The question on Space 5: its 100 goes in the Amount box, and Enter judges it (who answered is picked first). (One
  // window: the row folded first with ✕ Close; the question's points open it by themselves.)
  await page.keyboard.press('Escape');
  await awardRowIn(page).getByRole('button', { name: '✕ Close' }).click();
  assert(await until(async () => (await awardRowIn(page).count()) === 0), '✕ Close folds the Amount row');
  await page.locator('.acts').getByRole('button', { name: 'Ask the question' }).click();
  // (A question pop-up is a layer of its own on the stage, `asked`, not a tool's overlay.)
  await stageBoxIn(page).locator('[data-asked]').waitFor();
  // (It covers the board and its turn banner: its band names whose turn it is.)
  assert(
    (await stageBoxIn(page).locator('[data-asked] [data-asked-turn]').innerText()).includes('Ann'),
    'the question pop-up’s band names whose turn it is (Ann)',
  );
  await page.evaluate(() => document.activeElement?.blur?.());
  assert((await amountBox.inputValue()) === '100', 'Ask the question: its 100 is in the Amount box');
  // (One window: emptied to type other points, the row stays while the keys are in its box; not folded under them.)
  await amountBox.fill('');
  assert((await awardRowIn(page).count()) === 1, 'the question’s 100 emptied in the box: the Amount row stays open under the keys');
  await amountBox.fill('100');
  await page.evaluate(() => document.activeElement?.blur?.());
  // (Run from the landing box, the question went up with Ann, who landed, picked, HOST-UX-SPEC 1.11: Enter judges her
  // answer at once, not "Moved this turn".)
  assertEq(
    await hostPanelIn(page).locator('[data-host-players] [data-player-id="p1"] .sel').getAttribute('aria-pressed'),
    'true',
    'the question up from the landing box: Ann, who landed, is picked',
  );
  await page.keyboard.press('Enter');
  assert(await until(async () => (await card('Ann')).includes('$100')), `then Enter: Ann gets the 100 (${await card('Ann')})`);
  // A secret space, in one window (the panel is on stream): the panel and the toast say “?” until it's revealed, and its
  // buttons are logged with its name (as from its card) once it is. Ann's question still up: N is its blue button, 👁 Reveal
  // answer, then Next ▶, which puts it away (Ann has her points: nothing asks); then N is Bob's turn (her landing ran, and
  // its question gave her points: nothing asks either), and Enter moves him.
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.trim().startsWith('Next ▶'));
  await page.keyboard.press('n');
  await stageBoxIn(page).locator('[data-asked]').waitFor({ state: 'detached' });
  // (The blue button Next turn ▶ once her piece is still: Moving… while it's on its way.)
  await mainButton(page, 'Next turn ▶').waitFor();
  await page.keyboard.press('n');
  await page.getByLabel('Steps').fill('5');
  await page.getByLabel('Steps').blur();
  // (A key pressed within a second of the step before, which changed the blue button, only says what it is now: a fill
  // sends no keys of its own between them.)
  await mainButton(page, '▶ Move Bob: 5').waitFor();
  await sleep(1000);
  await page.keyboard.press('Enter');
  const acts = page.locator('.acts');
  const moved = await acts
    .filter({ hasText: 'Landed on ?' })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(moved, `Bob's turn: Enter moves him (${(await toastsIn(page).allInnerTexts()).join(' | ') || 'nothing moved'})`);
  assert(
    (await toast()) === 'Bob: Landed on ? (secret)' &&
      (await acts.innerText()).includes('Landed on ? (secret):') &&
      !(await acts.innerText()).includes('Trap Door') &&
      !(await acts.innerText()).includes('lava pit') &&
      !(await acts.innerText()).includes('Dungeon'),
    `landing on the secret space: “? (secret)” in the toast and the panel, and neither its note nor its 📝 button (${(await acts.innerText()).replace(/\s+/g, ' ')})`,
  );
  await stageBoxIn(page).locator('.ov').waitFor({ state: 'detached' });
  // Its button not pressed: the blue button names it “?” too, its Skip “the space”, never its name or note (one window:
  // on stream; HOST-UX-SPEC 3.2).
  await mainButton(page)
    .filter({ hasText: /^▶ \?:/ })
    .waitFor();
  const asked = `${await mainLabel(page)} · ${(await hostPanelIn(page).locator('[data-next-also]').allInnerTexts()).join(' · ')} · ${await mainButton(page).getAttribute('title')}`;
  assert(
    asked.startsWith('▶ ?: its actions ▶ next turn · ◀ Previous turn') &&
      asked.includes('Skip the space') &&
      !asked.includes('Trap Door') &&
      !asked.includes('lava pit') &&
      !asked.includes('Dungeon') &&
      !(await page.evaluate(() => document.body.innerText.includes('Trap Door'))),
    `one window: the blue button says “?” for the secret space, never its name or note (${asked})`,
  );
  await acts.getByRole('button', { name: '+$100' }).click();
  assert((await toast()) === '? (secret): +$100: Bob', `its button, still secret: “${await toast()}”`);
  // Sent there by a button (Space 3's Back 3 spaces), the same.
  await page.keyboard.press('n');
  await page.getByLabel('Steps').fill('4');
  await page.getByLabel('Steps').blur();
  // (Past the guard: a key within a second of the step before, which changed the blue button, only says what it is now.)
  await mainButton(page, '▶ Move Ann: 4').waitFor();
  await sleep(1000);
  await page.keyboard.press('Enter');
  await acts.getByRole('button', { name: 'Back 3 spaces' }).click();
  await acts.filter({ hasText: 'Landed on ? (secret)' }).waitFor();
  assert(
    (await toast()) === 'Space 3: Back 3 spaces: Ann · Landed on ? (secret)' && !(await acts.innerText()).includes('Trap Door'),
    `a space's Back 3 spaces onto it: “? (secret)” too (${await toast()})`,
  );
  // Its card (from 📍 Spaces…, as a click on its “?” on the stage): “?” too, without its name or note.
  await page.getByLabel("Open a space's card").selectOption('b6');
  const secretCard = page.getByRole('dialog', { name: /^Space:/ });
  await secretCard.waitFor();
  const cardText = await secretCard.innerText();
  assert(
    (await secretCard.getAttribute('aria-label')) === 'Space: ? (secret)' &&
      !cardText.includes('Trap Door') &&
      !cardText.includes('lava pit') &&
      !cardText.includes('Dungeon'),
    `its card says “?” too, without its name, its note or its 📝 button (${cardText.replace(/\s+/g, ' ')})`,
  );
  await secretCard.getByRole('button', { name: 'Close' }).click();
  await secretCard.waitFor({ state: 'detached' });
  // Right-clicked on the stage (on stream in one window), its menu's heading says so too.
  await stageSpaces(page).and(page.locator('[data-space="b6"]')).click({ button: 'right' });
  const spaceMenu = page.getByRole('menu');
  await spaceMenu.waitFor();
  const menuHead = await spaceMenu.locator('.heading').first().innerText();
  assert(menuHead === '? (secret)' && !(await spaceMenu.innerText()).includes('Trap Door'), `its menu on the stage: “${menuHead}”`);
  await page.keyboard.press('Escape');
  await spaceMenu.waitFor({ state: 'detached' });
  await acts.getByRole('button', { name: '👁 Show to viewers' }).click();
  assert(
    (await acts.innerText()).includes('Landed on Trap Door:') &&
      (await acts.innerText()).includes('📝 lava pit') &&
      (await acts.getByRole('button', { name: '📝 they fall to the Dungeon' }).count()) === 1,
    'revealed: the panel names it, and shows its note and its 📝 button',
  );
  await acts.getByRole('button', { name: '+$100' }).click();
  assert((await toast()) === 'Trap Door: +$100: Ann', `and its button says whose it is: “${await toast()}”`);
  // 🙈 Hide from viewers on a plain space (the bridge collapses): a “?” tile on the stage, “? (secret)” in its menu and
  // the Log's step; Ctrl+Z shows it again.
  await stageSpaces(page).and(page.locator('[data-space="b2"]')).click({ button: 'right' });
  await page.getByRole('menu').waitFor();
  await page.getByRole('menuitem', { name: '🙈 Hide from viewers' }).click();
  await until(async () => (await stageBoxIn(page).locator('[data-space="b2"] .q').count()) === 1, 'a plain space hidden: a “?” tile on the stage');
  await stageSpaces(page).and(page.locator('[data-space="b2"]')).click({ button: 'right' });
  const hidMenu = page.getByRole('menu');
  await hidMenu.waitFor();
  assert(
    (await hidMenu.locator('.heading').first().innerText()) === '? (secret)' &&
      (await hidMenu.getByRole('menuitem', { name: '👁 Show to viewers' }).isEnabled()) &&
      (await hidMenu.getByRole('menuitem', { name: '🙈 Hide from viewers' }).isDisabled()),
    `hidden mid-show, its menu says “? (secret)” and offers 👁 Show to viewers (${(await hidMenu.innerText()).replace(/\s+/g, ' ')})`,
  );
  await page.keyboard.press('Escape');
  await hidMenu.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await until(async () => (await stageBoxIn(page).locator('[data-space="b2"] .q').count()) === 0, 'Ctrl+Z: viewers see the space again');
  // Its landing run (its button): the blue button is Next turn ▶, and N goes on, asking nothing. Bob's turn not played:
  // Skip the turn, back to Ann.
  const afterRun = await until(async () => (await mainLabel(page)) === 'Next turn ▶', 5000);
  assert(afterRun, `its landing run by its button: the blue button is Next turn ▶ (${await mainLabel(page)})`);
  await page.keyboard.press('n');
  await page.locator('.stage .turn-banner', { hasText: 'Bob' }).waitFor();
  assert(!(await goOnCheck(page).count()), 'her landing’s button ran: Next turn ▶ asks nothing');
  await skipTurn(page);
  await page.locator('.stage .turn-banner', { hasText: 'Ann' }).waitFor();
  await page.getByLabel('Send to').selectOption({ label: 'Nap time' });

  // ---------- ✎ Edit board ----------
  await page.getByLabel('Steps').blur();
  const names = (pg) => stageBoxIn(pg).locator('.space .label:not([data-name-hidden])').allInnerTexts();
  assert((await stageBoxIn(page).locator('.space .label').count()) === 0, 'one window: space names are hidden on the stage by default');
  await page.keyboard.press('e');
  await page.locator('[data-board-editing]').waitFor();
  assert((await stageBoxIn(page).locator('.space .label[data-name-hidden]').count()) === 6, 'editing: the host sees every name, the hidden ones dimmed');
  assert(
    !(await mainButton(page).count()) && (await page.locator('[data-board-editing]').getByRole('button', { name: '✓ Done editing' }).count()) === 1,
    'E edits the board: no blue button under the edits, ✓ Done editing in the edit panel',
  );
  assert((await page.locator('[data-board-editing]').innerText()).includes('Viewers see this'), 'one window: the panel says viewers see it');
  assert(
    (await page.locator('[data-board-editing]').innerText()).includes('last for tonight unless you press 💾 Keep for next time'),
    'and that the changes last for tonight unless kept',
  );
  await page.waitForTimeout(800);
  const ovBefore = await stageBoxIn(page)
    .locator('.ov')
    .evaluateAll((els) => els.map((e) => e.outerHTML.slice(0, 80)).join());
  await page.keyboard.press('d');
  await page.waitForTimeout(300);
  const ovAfter = await stageBoxIn(page)
    .locator('.ov')
    .evaluateAll((els) => els.map((e) => e.outerHTML.slice(0, 80)).join());
  assert(
    (await toast()).includes('Editing the board') && ovAfter === ovBefore,
    `the round’s moves wait while editing (D rolls nothing: ${ovAfter || 'no overlay'})`,
  );
  const layer = stageBoxIn(page).locator('[data-board-edit]');
  const at = async (x, y) => {
    const b = await box(layer);
    return { x: b.x + (x * b.width) / 1920, y: b.y + (y * b.height) / 1080 };
  };
  const n0 = await stageSpaces(page).count();
  // Add: ＋ Space, then a click on the board.
  await page.locator('[data-board-editing]').getByRole('button', { name: '＋ Space' }).click();
  let pt = await at(1000, 560);
  await page.mouse.click(pt.x, pt.y);
  assert(
    (await stageSpaces(page).count()) === n0 + 1 && (await last(page)).includes('Added space “Space 7”'),
    `＋ Space then a click adds a space (${await last(page)})`,
  );
  // Move: drag it.
  const added = stageBoxIn(page).locator('.space', { hasText: 'Space 7' });
  const x0 = parseFloat(await added.evaluate((e) => e.style.left));
  pt = await at(1000, 560);
  const pt2 = await at(1000 - 250, 560);
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(pt.x + ((pt2.x - pt.x) * i) / 6, pt.y);
  await page.mouse.up();
  const x1 = parseFloat(await added.evaluate((e) => e.style.left));
  assert(Math.abs(x1 - (x0 - 250)) < 20 && (await last(page)).includes('Moved space “Space 7”'), `a space dragged moves (${x0} → ${x1}), one step`);
  // Shift+click selects several, as in the editor (it never connects): Space 7 picked, Shift+click Space 3.
  const s3 = await at(1000, 300);
  const before = await last(page);
  await page.keyboard.down('Shift');
  await page.mouse.click(s3.x, s3.y);
  await page.keyboard.up('Shift');
  await page.locator('[data-edit-several]').waitFor();
  assert(
    (await page.locator('[data-picked-space]').count()) === 2 &&
      (await last(page)) === before &&
      (await page.locator('[data-edit-several]').innerText()).includes('2 spaces selected'),
    `Shift+click adds a space to the selection: two rings, no step (${await last(page)})`,
  );
  const hint = await page.locator('[data-board-editing]').innerText();
  assert(
    hint.includes('Shift+click selects several') && hint.includes('Alt+drag connects') && !hint.includes('to connect the picked one'),
    'the hint says Shift+click selects several and Alt+drag connects',
  );
  // Dragged, both move (one step, Ctrl+Z puts them back); a click on one of them, without a drag, picks just it.
  const s7up = await at(750, 560);
  const s7down = await at(750, 640);
  const top3 = () =>
    stageBoxIn(page)
      .locator('.space', { hasText: 'Space 3' })
      .evaluate((e) => parseFloat(e.style.top));
  const top3was = await top3();
  await page.mouse.move(s7up.x, s7up.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(s7up.x, s7up.y + ((s7down.y - s7up.y) * i) / 6);
  await page.mouse.up();
  assert((await top3()) !== top3was && (await last(page)).includes('Moved 2 spaces'), `one of two selected dragged: both move, one step (${await last(page)})`);
  await page.keyboard.press('Control+z');
  assert((await top3()) === top3was, 'Ctrl+Z puts them both back');
  // A right-click on the selected one that isn't picked (Space 7; Space 3 was Shift+clicked last) picks it, the other
  // kept: ✎ Rename and 🔗 Connect to… act on the space the menu names, and its Delete is the one for both.
  await page.mouse.click(s7up.x, s7up.y, { button: 'right' });
  const sevMenu = page.getByRole('menu');
  await sevMenu.waitFor();
  assert(
    (await sevMenu.locator('.heading').innerText()) === 'Space 7' &&
      (await page.locator('[data-picked-space]').count()) === 2 &&
      (await page.locator('[data-edit-name]').inputValue()) === 'Space 7' &&
      (await sevMenu.getByRole('menuitem', { name: /Delete 2 spaces/ }).count()) === 1,
    `right-click on one of two selected: it's picked, both stay selected (${await page.locator('[data-edit-name]').inputValue()})`,
  );
  await page.keyboard.press('Escape');
  await sevMenu.waitFor({ state: 'detached' });
  const s7b = await at(750, 560);
  await page.mouse.click(s7b.x, s7b.y);
  assert(
    (await page.locator('[data-picked-space]').count()) === 1 && !(await page.locator('[data-edit-several]').count()),
    'a click on one of the selected picks just it',
  );
  // Connect: Alt+drag from Space 7 to Space 3 (🔗 Connect to… does it too).
  await page.keyboard.down('Alt');
  await page.mouse.move(s7b.x, s7b.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(s7b.x + ((s3.x - s7b.x) * i) / 6, s7b.y + ((s3.y - s7b.y) * i) / 6);
  await page.mouse.up();
  await page.keyboard.up('Alt');
  assert((await last(page)).includes('Connected Space 7 → Space 3'), `Alt+drag from the picked space to another connects them (${await last(page)})`);
  const x7 = parseFloat(await added.evaluate((e) => e.style.left));
  assert(Math.abs(x7 - x1) < 1, 'Alt+drag moves no space');
  if (shots) await page.screenshot({ path: `${shots}/editing-connected.png` });
  // Disconnect: click the link, Delete.
  const mid = await at((750 + 1000) / 2, (560 + 300) / 2);
  await page.mouse.click(mid.x, mid.y);
  await page.locator('[data-picked-link]').waitFor();
  await page.keyboard.press('Delete');
  assert((await last(page)).includes('Disconnected Space 7 → Space 3'), `a link clicked and Delete: disconnected (${await last(page)})`);
  // The panel's Connect to… list does it too.
  pt = await at(750, 560);
  await page.mouse.click(pt.x, pt.y);
  await page.getByLabel('Connect Space 7 to').selectOption({ label: 'Space 5' });
  assert((await last(page)).includes('Connected Space 7 → Space 5'), 'or the picked space’s “Connect to a space…” list');
  // Space 7 made secret (one window: viewers see the panel): “? (secret)” in the panel, its hints, its menu and the steps
  // (Undo's tooltip, the last step), its name box behind 👁 Show. Ctrl+Z takes it all back after.
  const editPanel = page.locator('[data-board-editing]');
  const undoTip = () => hostPanelIn(page).locator('button[title^="Undo:"]').getAttribute('title');
  /** Everything the page shows or says (its text, labels, tooltips and the fields' words, but a masked box) has no `word`. */
  const nowhere = async (when, word = 'Space 7') => {
    const words = await page.evaluate(() =>
      [
        document.body.innerText,
        ...[...document.querySelectorAll('[aria-label], [title]')].flatMap((e) => [e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '']),
        ...[...document.querySelectorAll('input, textarea')].filter((e) => getComputedStyle(e).webkitTextSecurity !== 'disc').map((e) => e.value),
      ].join('\n'),
    );
    assert(!words.includes(word), `one window, ${when}: the secret space’s ${word === 'Space 7' ? 'name' : `“${word}”`} is nowhere on the page`);
  };
  const noSpace7 = (when) => nowhere(when);
  const s7At = await at(750, 560);
  await page.mouse.click(s7At.x, s7At.y);
  await editPanel.locator('[data-space-hidden]').selectOption('tile');
  assert(
    (await last(page)).includes('Hidden as ?: “? (secret)”') && !(await undoTip()).includes('Space 7'),
    `🙈 Hidden in play ▸ Hidden as ? is a step that doesn’t name it (${await last(page)})`,
  );
  const nameBox = page.getByLabel('Space name');
  assert((await nameBox.evaluate((e) => getComputedStyle(e).webkitTextSecurity)) === 'disc', 'its name box hides its name');
  // ⚙ Buttons… over the panel: its buttons and host notes wait for its 🫣 Peek (they'd be on stream).
  const buttonsWin = page.getByRole('dialog', { name: 'Buttons on ? (secret)' });
  const openButtons = async () => {
    await editPanel.getByRole('button', { name: /⚙ Buttons/ }).click();
    await buttonsWin.waitFor();
  };
  await openButtons();
  assert(
    (await buttonsWin.locator('textarea').count()) === 0 && (await buttonsWin.locator('[data-buttons-hidden]').count()) === 1,
    '⚙ Buttons… on it: its buttons and notes wait behind 🫣 Peek',
  );
  await noSpace7('⚙ Buttons… open');
  // Its 🫣 Peek is a toggle: on, the buttons and notes show, with ⚠ Viewers see this beside it (the window covers the
  // status line's chip); pressed again, they're hidden again.
  const buttonsPeek = buttonsWin.getByRole('button', { name: '🫣 Peek', exact: true });
  await buttonsPeek.click();
  assert(
    (await buttonsWin.locator('textarea').count()) === 1 && (await buttonsWin.locator('[data-peek-warn]').isVisible()),
    '⚙ Buttons…’ 🫣 Peek shows its buttons and notes, ⚠ Viewers see this beside it',
  );
  await buttonsPeek.click();
  assert(
    (await buttonsWin.locator('textarea').count()) === 0 && (await buttonsWin.locator('[data-peek-warn]').count()) === 0,
    'pressed again, they’re hidden again',
  );
  await buttonsPeek.click();
  // A 👁 Show to viewers button's list of spaces names the secret one “? (secret)” too, never “Space 7” (on stream).
  await buttonsWin.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: '👁 Show to viewers' }).click();
  const showTargets = await buttonsWin.locator('[data-show-target] option').allTextContents();
  assert(
    showTargets.some((t) => t.startsWith('? (secret)')) && !showTargets.some((t) => t.includes('Space 7')),
    `one window: ⚙ Buttons…’ 👁 Show to viewers lists the secret space as “? (secret)” (${showTargets.join(' | ')})`,
  );
  // A space's list can aim it at 🏆 How to win too (MERGES-3-SPEC §W.5), said by name, never its words.
  assert(showTargets.includes('🏆 How to win'), `a space’s 👁 Show to viewers offers 🏆 How to win (${showTargets.join(' | ')})`);
  // …and offers no map screens (one nobody has found would be named on stream).
  const showGroups = await buttonsWin.locator('[data-show-target] optgroup').evaluateAll((gs) => gs.map((g) => g.getAttribute('label')));
  assert(
    !showGroups.some((g) => g?.startsWith('Screens')) && !showTargets.some((t) => t.includes('Crystal Cave')),
    `one window: ⚙ Buttons…’ 👁 Show to viewers offers no Screens group (${showGroups.join(' | ')})`,
  );
  await buttonsWin.locator('textarea').fill('quicksand');
  await buttonsWin.getByRole('button', { name: 'Done' }).click();
  await buttonsWin.waitFor({ state: 'detached' });
  assert((await last(page)).includes('Changed the buttons on “? (secret)”'), `🫣 Peek, a note typed: a step that doesn’t name it (${await last(page)})`);
  await openButtons();
  await nowhere('⚙ Buttons… opened again', 'quicksand');
  await page.keyboard.press('Escape');
  await buttonsWin.waitFor({ state: 'detached' });
  await editPanel.getByRole('button', { name: '🔗 Connect to…' }).click();
  assert((await editPanel.innerText()).includes('Click the space ? (secret) should lead to…'), 'the Connect to… hint says “? (secret)”');
  await noSpace7('connecting');
  const s3c = await at(1000, 300);
  await page.mouse.click(s3c.x, s3c.y);
  assert(
    (await last(page)).includes('Connected ? (secret) → Space 3') && (await undoTip()).includes('Connected ? (secret) → Space 3'),
    `connecting it: the step and Undo’s tooltip say “? (secret)” (${await undoTip()})`,
  );
  await page.mouse.click(s7At.x, s7At.y, { button: 'right' });
  const s7Menu = page.getByRole('menu');
  await s7Menu.waitFor();
  assert((await s7Menu.locator('.heading').innerText()) === '? (secret)', 'its right-click menu’s heading says “? (secret)”');
  await noSpace7('its menu open');
  await page.keyboard.press('Escape');
  await s7Menu.waitFor({ state: 'detached' });
  await editPanel.getByRole('button', { name: '＋ Space' }).click();
  assert((await editPanel.innerText()).includes('(after ? (secret))'), 'the ＋ Space hint says “after ? (secret)”');
  const free = await at(1700, 950);
  await page.mouse.click(free.x, free.y);
  assert((await last(page)).includes('Added space “Space 8” after “? (secret)”'), `a space added after it (${await last(page)})`);
  await noSpace7('after those steps');
  if (shots) await page.screenshot({ path: `${shots}/editing-secret.png` });
  await page.keyboard.press('Control+z');
  await page.mouse.click(s7At.x, s7At.y);
  const masked = () => nameBox.evaluate((e) => getComputedStyle(e).webkitTextSecurity === 'disc');
  const namePeek = editPanel.getByRole('button', { name: '🫣 Peek', exact: true });
  await namePeek.click();
  assert(!(await masked()) && (await nameBox.inputValue()) === 'Space 7', '🫣 Peek shows its name in the box');
  await namePeek.click();
  assert(await masked(), 'and pressed again hides it again');
  // 🫣 Peek lasts while it stays picked: another space picked and it again, its name is hidden again.
  await namePeek.click();
  await page.mouse.click(s3c.x, s3c.y);
  await page.getByLabel('Connect Space 3 to').waitFor();
  await page.mouse.click(s7At.x, s7At.y);
  await page.getByLabel('Connect ? (secret) to').waitFor();
  assert(await masked(), 'another space picked, then it again: its name box hides its name again');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await until(async () => (await editPanel.locator('[data-space-hidden]').inputValue()) === '', 'Ctrl+Z: 🙈 Hidden in play is Not hidden again');
  assert(!(await page.locator('.bh .last').innerText()).includes('? (secret)'), 'Ctrl+Z takes back the connection and the secret');
  // Delete a space with Ann on it: she goes to the space before it, and the path closes up over it.
  const nap = await at(1400, 300);
  await page.mouse.click(nap.x, nap.y);
  await page.keyboard.press('Delete');
  assert(
    (await toast()).includes('Deleted space “Nap time” (Ann moved to Space 3)'),
    `Delete: the space goes, Ann moves to the space before it (${await toast()})`,
  );
  assert((await last(page)).includes('Deleted space “Nap time” (Ann moved to Space 3)'), 'and the undo step says so');
  await page.waitForTimeout(500);
  const ann = await page.locator('.stage .on-board[data-player="Ann"]').evaluate((e) => parseFloat(e.style.left));
  assert(Math.abs(ann - 1000) < 160, `Ann’s piece is at Space 3 (${ann})`);
  // Space 3 leads on to Space 5 now (the gap closed): picked, its panel says so.
  await page.mouse.click(s3.x, s3.y);
  assert((await page.locator('[data-board-editing]').innerText()).includes('→ Space 5'), 'the path closes up over the deleted space (Space 3 → Space 5)');
  // Rename from the panel.
  await page.getByLabel('Space name').fill('Lava');
  await page.getByLabel('Space name').press('Enter');
  assert(
    (await last(page)).includes('Renamed space “Space 3” to “Lava”') && (await stageSpaces(page).allInnerTexts()).some((t) => t.includes('Lava')),
    'renaming a space is a step',
  );
  if (shots) await page.screenshot({ path: `${shots}/editing-under-stage.png` });
  // Undo goes back step by step: the name, then the deleted space (and Ann on it).
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  assert(
    (await stageSpaces(page).allInnerTexts()).some((t) => t.includes('Nap time')),
    'Ctrl+Z brings the deleted space back',
  );
  const annBack = await page.locator('.stage .on-board[data-player="Ann"]').evaluate((e) => parseFloat(e.style.left));
  assert(Math.abs(annBack - 1400) < 160, `and Ann on it (${annBack})`);
  // Show one space's name: the box in the panel, one named step.
  await page.mouse.click(nap.x, nap.y);
  await page.locator('[data-board-editing] [data-show-name]').check();
  assert(
    (await last(page)).includes('Showed the name of “Nap time”') && (await names(page)).join() === 'Nap time',
    `ticking “Show name on the board” shows its name (${await last(page)})`,
  );
  if (shots) await page.screenshot({ path: `${shots}/names-editing.png` });
  // Make it a… here too: one step, undone by Ctrl+Z (a shop needs a shop in the game: there's none).
  const kinds = page.locator('[data-board-editing] [data-space-kind]');
  assert(await kinds.locator('option[value="shop"]').isDisabled(), 'Make it a… 🛒 Shop waits for a shop in the game');
  await kinds.selectOption('star');
  assert((await last(page)).includes('Made “Nap time” a Star (bonus points) space'), `Make it a… ⭐ Star in ✎ Edit board is a step (${await last(page)})`);
  assert(
    (await stageSpaces(page).allInnerTexts()).some((t) => t.includes('⭐')),
    'the star shows in its circle on the stage',
  );
  await kinds.blur();
  await page.keyboard.press('Control+z');
  assert(!(await stageSpaces(page).allInnerTexts()).some((t) => t.includes('⭐')), 'and Ctrl+Z takes it back');
  // A 4:3 window, the panel under the stage holding less (its part scrolls): a space picked on the stage brings its
  // settings into view (from the top of that part, where the note is).
  await page.setViewportSize({ width: 1024, height: 768 });
  await settled(page);
  await page.locator('[data-board-editing]').evaluate((e) => {
    for (let p = e; p; p = p.parentElement) p.scrollTop = 0;
  });
  const s3At = await at(1000, 300);
  await page.mouse.click(s3At.x, s3At.y);
  const pickInSight = await page
    .waitForFunction(
      () => {
        const row = document.querySelector('[data-edit-space]');
        const r = row?.getBoundingClientRect();
        if (!r || row.querySelector('[data-edit-name]')?.value !== 'Space 3') return false;
        for (let p = row.parentElement; p; p = p.parentElement) {
          const b = p.getBoundingClientRect();
          if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY) && (r.top < b.top - 1 || r.bottom > b.bottom + 1)) return false;
        }
        return r.bottom <= innerHeight;
      },
      null,
      { timeout: 3000 },
    )
    .then(
      () => true,
      () => false,
    );
  assert(pickInSight, 'at 1024×768, a space picked on the stage has its settings in sight in the host panel (it scrolls there)');
  await page.setViewportSize({ width: 1400, height: 1000 });
  await settled(page);
  await page.mouse.click(nap.x, nap.y);
  await page.waitForFunction(() => document.querySelector('[data-edit-name]')?.value === 'Nap time');
  // Its ⚙ Buttons… (one window: the panel is on stream) open over the host panel, never the stage.
  await page
    .locator('[data-board-editing]')
    .getByRole('button', { name: /⚙ Buttons/ })
    .click();
  const btns = page.getByRole('dialog', { name: 'Buttons on Nap time' });
  await btns.waitFor();
  const [bb, sb] = [await btns.boundingBox(), await stageBoxIn(page).boundingBox()];
  assert(
    bb.y >= sb.y + sb.height - 1,
    `one window: a space's ⚙ Buttons… open over the host panel, not the stage (at y ${Math.round(bb.y)}, the stage ends at ${Math.round(sb.y + sb.height)})`,
  );
  // A ❓ Ask a question button's answer (viewers see this window): "••••" in its field, still typable, and ✎ Question…
  // keeps its answer slide shut (it would draw it in full).
  await btns.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: '❓ Ask a question' }).click();
  const answerBox = btns.getByRole('textbox', { name: 'Answer' });
  await answerBox.fill('Quicksand pie');
  const masking = await answerBox.evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-text-security'));
  assert(
    masking === 'disc' && (await answerBox.inputValue()) === 'Quicksand pie',
    `one window: a ❓ question's Answer in ⚙ Buttons… shows as •••• and can still be typed (${masking}, “${await answerBox.inputValue()}”)`,
  );
  // Its 🫣 Peek shows the answer, lighting ⚠ Viewers see this beside it, while the row has the keys; a click away
  // masks it again.
  const answerPeek = btns.getByRole('button', { name: '🫣 Peek', exact: true });
  await answerPeek.click();
  const unmaskedNow = async () => (await answerBox.evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-text-security'))) !== 'disc';
  assert(
    (await unmaskedNow()) && (await answerPeek.getAttribute('aria-pressed')) === 'true' && (await btns.locator('[data-peek-warn]').isVisible()),
    'one window: the answer’s 🫣 Peek shows it, pressed, with ⚠ Viewers see this beside it',
  );
  await answerBox.click();
  assert(await unmaskedNow(), 'typing in its row keeps it shown');
  await btns.locator('.modal-title').click();
  await until(async () => !(await unmaskedNow()), { what: 'the answer masked again' });
  assert((await answerPeek.getAttribute('aria-pressed')) === 'false', 'the keys gone from its row: 🫣 Peek is off and the answer •••• again');
  // (A click that leaves the keys where they were, as in Firefox and Safari on a Mac: the Peek takes them itself, so a
  // click away still turns it off.)
  await answerPeek.evaluate((el) => /** @type {HTMLElement} */ (el).click());
  const peekHasKeys = await answerPeek.evaluate((el) => document.activeElement === el);
  await btns.locator('.modal-title').click();
  const offAgain = await until(async () => !(await unmaskedNow()) && (await answerPeek.getAttribute('aria-pressed')) === 'false', 2000);
  assert(
    peekHasKeys && offAgain,
    `a click on its 🫣 Peek that doesn't focus it: it takes the keys, and a click away turns it off (${peekHasKeys}, ${offAgain})`,
  );
  // ✎ Question… (it was Edit slides…) opens its dialog: in one window the Answer tab stays shut ("Answer ••••") and the
  // answer box masked, unless its own 🫣 Peek is on.
  await btns.getByRole('button', { name: '✎ Question…' }).click();
  const qDialog = page.locator('[data-question-dialog]');
  await qDialog.waitFor();
  const answerTab = qDialog.getByRole('tab', { name: /^Answer/ });
  assert(
    (await answerTab.isDisabled()) && (await answerTab.innerText()).includes('••••'),
    'one window: ✎ Question… keeps its Answer tab shut, "Answer ••••", never drawing the answer slide',
  );
  // No key or right-click on its tabs opens the shut one, nor gives its menu, and ＋ 🤫 Card waits for 🫣 Peek too.
  {
    const open = qDialog.getByRole('tab', { selected: true });
    await open.focus();
    const went = [];
    for (const k of ['ArrowRight', 'End', 'ArrowLeft', 'Home']) {
      await page.keyboard.press(k);
      went.push(await open.innerText());
    }
    const b = await answerTab.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
    await sleep(200);
    assert(
      went.every((t) => t.startsWith('Question')) && !(await openMenu(page).count()) && (await open.innerText()).startsWith('Question'),
      `one window: ← → Home End and a right-click never open ✎ Question…'s shut Answer tab (${went.join(' | ')})`,
    );
    await open.focus();
    await page.keyboard.press('Shift+F10');
    const lines = await menuLines(page);
    assert(
      lines[0].includes('Question') && !lines.some((l) => /🤫|On their phone|as the answer/.test(l)),
      `one window: Shift+F10 gives the question slide's own menu (${lines.join(' | ')})`,
    );
    await page.keyboard.press('Escape');
    await openMenu(page).waitFor({ state: 'detached' });
    assert(await qDialog.getByRole('button', { name: '＋ 🤫 Card' }).isDisabled(), 'one window: ＋ 🤫 Card is greyed until 🫣 Peek');
    await nowhere('✎ Question… with its tabs shut', 'Quicksand');
  }
  await qDialog.getByRole('button', { name: 'Done' }).click();
  await qDialog.waitFor({ state: 'detached' });
  // With its row's 🫣 Peek on when ✎ Question… is pressed, it opens peeking: the Answer tab opens the answer slide, ⚠
  // Viewers see this lit while it's open.
  await answerPeek.click();
  await btns.getByRole('button', { name: '✎ Question…' }).click();
  await qDialog.waitFor();
  await answerTab.click();
  await qDialog.getByText('ANSWER', { exact: true }).first().waitFor();
  const answerChip = (await statusLineIn(page).locator('[data-viewers]').getAttribute('title')) ?? '';
  // Peeking, a 🤫 card opens, but its 📱 On their phone is off: it would name the card's files on stream. Pressed
  // anyway, nothing draws the card as a phone gets it. (The card goes again after.)
  await qDialog.getByRole('button', { name: '＋ 🤫 Card' }).click();
  await qDialog.getByRole('tab', { name: '🤫 Card 1' }).waitFor();
  const qPhone = qDialog.locator('.cardbar').getByRole('button', { name: '📱 On their phone' });
  await qPhone.evaluate((el) => /** @type {HTMLElement} */ (el).click());
  await sleep(200);
  assert(
    (await qPhone.isDisabled()) &&
      (await qPhone.getAttribute('aria-pressed')) === 'false' &&
      !(await page.getByRole('complementary', { name: 'Card on their phone' }).count()) &&
      !(await page.locator('.phone-preview').count()),
    `one window: ✎ Question…'s 🤫 card has 📱 On their phone off, even with 🫣 Peek, and nothing draws the card as a phone gets it (${await qPhone.getAttribute('title')})`,
  );
  // 🫣 Peek off again with the card open: its tab shuts ("🤫 Card 1 ••••"), the question shows, and no key opens it.
  await qDialog.locator('textarea[data-field="card"]').fill('Psst, bananas');
  const dialogPeek = qDialog.getByRole('button', { name: /Peek/ });
  await dialogPeek.click();
  const cardTab = qDialog.getByRole('tab', { name: /^🤫 Card 1/ });
  await until(() => cardTab.isDisabled(), '🫣 Peek off: the card’s tab shuts');
  await qDialog.getByRole('tab', { selected: true }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  assert(
    (await cardTab.innerText()) === '🤫 Card 1 ••••' && (await qDialog.getByRole('tab', { selected: true }).innerText()) === 'Question slide',
    `one window: with 🫣 Peek off again the 🤫 card is shut, and → and End stay on the question (${await cardTab.innerText()})`,
  );
  await nowhere('✎ Question… with its card shut', 'bananas');
  await dialogPeek.click();
  await cardTab.click();
  await qDialog.getByRole('button', { name: '🗑 Delete card' }).click();
  await cardTab.waitFor({ state: 'detached' });
  await qDialog.getByRole('button', { name: 'Done' }).click();
  await qDialog.waitFor({ state: 'detached' });
  assert(
    answerChip.includes('🫣 Peeking') && (await btns.isVisible()),
    `one window: ✎ Question… with the answer’s 🫣 Peek on opens its answer slide, ⚠ Viewers see this lit while it’s open (${answerChip})`,
  );
  // A 🤫 Send a card button's words too: "••••", still typable, and Edit card… (it would draw the card) is off.
  await btns.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await page.getByRole('menu').getByRole('menuitem', { name: '🤫 Send a card' }).click();
  const cardBox = btns.getByRole('textbox', { name: 'Card words' });
  await cardBox.fill('You are the traitor');
  const cardMasking = await cardBox.evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-text-security'));
  assert(
    cardMasking === 'disc' && (await cardBox.inputValue()) === 'You are the traitor',
    `one window: a 🤫 card's words in ⚙ Buttons… show as •••• and can still be typed (${cardMasking}, “${await cardBox.inputValue()}”)`,
  );
  assert(await btns.getByRole('button', { name: 'Edit card…' }).isDisabled(), 'one window: its Edit card… is off (it would draw the card)');
  await nowhere('⚙ Buttons… with a 🤫 card button', 'traitor');
  // (Esc in a field stays in the field.)
  await cardBox.blur();
  await page.keyboard.press('Escape');
  await btns.waitFor({ state: 'detached' });
  // (One step for the window: Ctrl+Z takes the new button back, so the steps below are as they were.)
  assert((await last(page)).includes('Changed the buttons on “Nap time”'), `closing it is one step (${await last(page)})`);
  const reopenButtons = async () => {
    await page
      .locator('[data-board-editing]')
      .getByRole('button', { name: /⚙ Buttons/ })
      .click();
    await btns.waitFor();
  };
  // (What was typed while masked is the answer: opened again, the field holds it, still ••••.)
  await reopenButtons();
  const kept = btns.getByRole('textbox', { name: 'Answer' });
  assert(
    (await kept.inputValue()) === 'Quicksand pie' && (await kept.evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-text-security'))) === 'disc',
    `the answer typed while masked is kept, and stays •••• when the window opens again (“${await kept.inputValue()}”)`,
  );
  const keptCard = btns.getByRole('textbox', { name: 'Card words' });
  assert(
    (await keptCard.inputValue()) === 'You are the traitor' &&
      (await keptCard.evaluate((e) => getComputedStyle(e).getPropertyValue('-webkit-text-security'))) === 'disc',
    `the card's words typed while masked are kept, and stay •••• when the window opens again (“${await keptCard.inputValue()}”)`,
  );
  await page.keyboard.press('Escape');
  await btns.waitFor({ state: 'detached' });
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+z');
  await reopenButtons();
  assert(
    !(await btns.getByRole('textbox', { name: 'Answer' }).count()) && !(await btns.getByRole('textbox', { name: 'Card words' }).count()),
    'Ctrl+Z takes the new ❓ and 🤫 buttons back',
  );
  await page.keyboard.press('Escape');
  await btns.waitFor({ state: 'detached' });
  await page.locator('[data-board-editing] [data-show-name]').blur();
  // Esc lets go of what's picked, then ends editing.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-board-editing]').waitFor({ state: 'detached' });
  assert(
    !(await layer.count()) && (await mainLabel(page)) === '🎲 Roll ▶',
    `Esc (again) ends editing: the blue button is back, Ann’s 🎲 Roll ▶ (${await mainLabel(page)})`,
  );
  assert((await stageBoxIn(page).locator('.space .label').allInnerTexts()).join() === 'Nap time', 'playing: the stage shows only the name ticked to show');
  if (shots) await page.screenshot({ path: `${shots}/names-playing.png` });
  await page.keyboard.press('Control+z');
  assert((await stageBoxIn(page).locator('.space .label').count()) === 0, 'Ctrl+Z hides it again');
  // Move by changed in the show (🎲 2d6), not kept: the editor's still says 🎲 d6.
  await hostPanelIn(page).locator('[data-move-by] select').selectOption('std:2d6');
  await hostPanelIn(page).locator('.bh [data-step]', { hasText: '🎲 Roll 2d6' }).waitFor();
  // No Keep for next time: the editor's game is as it was.
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.waitForTimeout(450);
  await keepAndLeave(page);
  await roundTabsIn(page, { hasText: 'Board game' }).click();
  const edSpaces = page.locator('.canvas [data-space]');
  await edSpaces.first().waitFor();
  assert(
    (await edSpaces.count()) === 6 && !(await edSpaces.allInnerTexts()).some((t) => t.includes('Space 7')),
    'without 💾 Keep for next time, the game in the editor is unchanged',
  );
  const edMoveBy = () => page.getByLabel('Move by').evaluate((e) => /** @type {HTMLSelectElement} */ (e).selectedOptions[0]?.text);
  assert((await edMoveBy()) === '🎲 d6', `and its Move by still says 🎲 d6, not the show's 🎲 2d6 (${await edMoveBy()})`);
  // An exported file has no 💾 Keep for next time: ✎ Edit board and a space's ⚙ Buttons… say the changes last for this game
  // only, and send no one looking for it.
  const boardHtml = await exportHtml(page);
  const boardFile = resultsPath('boardedit-export.html');
  await boardHtml.saveAs(boardFile);
  const filePage = await ctx.newPage();
  filePage.on('pageerror', (e) => errors.push(`[file] ${e.message}`));
  await filePage.goto(pathToFileURL(boardFile).href);
  await filePage.getByRole('button', { name: '▶ Play' }).click({ timeout: 20000 });
  await filePage.getByRole('button', { name: 'Start game ▶' }).click();
  await filePage.locator('.bh').waitFor();
  await filePage.keyboard.press('e');
  const fileEditing = filePage.locator('[data-board-editing]');
  await fileEditing.waitFor();
  const fileNote = await fileEditing.locator('.note').innerText();
  const fileLayer = await box(stageBoxIn(filePage).locator('[data-board-edit]'));
  await filePage.mouse.click(fileLayer.x + (1400 * fileLayer.width) / 1920, fileLayer.y + (300 * fileLayer.height) / 1080);
  await fileEditing.getByRole('button', { name: /⚙ Buttons/ }).click();
  const fileButtons = filePage.getByRole('dialog', { name: 'Buttons on Nap time' });
  const buttonsNote = await fileButtons.locator('.row').first().innerText();
  assert(
    fileNote.includes('The changes last for this game only. Each one') &&
      !fileNote.includes('Keep for next time') &&
      buttonsNote.includes('For this game only.') &&
      !buttonsNote.includes('Keep for next time'),
    `in an exported file, ✎ Edit board and ⚙ Buttons… say the changes last for this game only, with no 💾 Keep for next time (${fileNote.replace(/\s+/g, ' ')} · ${buttonsNote.replace(/\s+/g, ' ')})`,
  );
  await ctx.close();

  // ---------- A wide window with an audience window: the side column ----------
  section('Beside the stage, with an audience window');
  const ctx2 = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  // The messages each window gets from another, by type.
  await ctx2.addInitScript(() => {
    window.__types = [];
    window.addEventListener('message', (e) => e.source !== window && window.__types.push(String(e.data?.type)));
  });
  const host = await ctx2.newPage();
  host.on('pageerror', (e) => errors.push(`[side] ${e.message}`));
  const aud = await start(host, true);
  aud.on('pageerror', (e) => errors.push(`[audience] ${e.message}`));
  await host.locator('.panel.side').waitFor();
  await host.getByLabel('Steps').fill('1');
  await host.getByLabel('Steps').press('Enter');
  // (Moving… while her piece is on its way.)
  await until(async () => (await mainLabel(host)) === 'Next turn ▶', 5000);
  assert((await mainLabel(host)) === 'Next turn ▶', 'side column: moved, Next turn ▶');
  await besideMain(host, 'side column');
  if (shots) await host.screenshot({ path: `${shots}/side-next-turn.png` });
  await aud.locator('[data-space]').first().waitFor();
  const audN = await aud.locator('[data-space]').count();
  await host.getByRole('button', { name: /Edit board/ }).click();
  await host.locator('[data-board-editing]').waitFor();
  assert(
    (await host.locator('[data-board-editing]').innerText()).includes('not the dashed marks'),
    'with an audience window: viewers see the changes, not the marks',
  );
  const hl = stageBoxIn(host).locator('[data-board-edit]');
  const b = await box(hl);
  await host.keyboard.down('Control');
  await host.mouse.click(b.x + (1000 * b.width) / 1920, b.y + (560 * b.height) / 1080);
  await host.keyboard.up('Control');
  assert((await stageSpaces(host).count()) === audN + 1, 'Ctrl+click adds a space');
  await aud.waitForFunction((n) => document.querySelectorAll('[data-space]').length === n + 1, audN);
  assert(true, 'the audience window follows');
  assert(!(await aud.locator('[data-board-edit], [data-picked-space]').count()), 'the audience window shows none of the editing marks');
  // A space dragged: the audience window follows it, each move sent as what changed, never the whole game again.
  const s7 = await stageBoxIn(host).locator('.space', { hasText: 'Space 7' }).getAttribute('data-space');
  const sentBefore = await aud.evaluate(() => window.__types.length);
  const from = { x: b.x + (1000 * b.width) / 1920, y: b.y + (560 * b.height) / 1080 };
  await host.mouse.move(from.x, from.y);
  await host.mouse.down();
  for (let i = 1; i <= 6; i++) await host.mouse.move(from.x - (((250 * b.width) / 1920) * i) / 6, from.y);
  await host.mouse.up();
  const hostLeft = await stageBoxIn(host)
    .locator(`[data-space="${s7}"]`)
    .evaluate((e) => e.style.left);
  assert(
    Math.abs(parseFloat(hostLeft) - 750) < 20 && (await last(host)).includes('Moved space “Space 7”'),
    `a space dragged with an audience window moves (${hostLeft})`,
  );
  await aud.waitForFunction(([id, l]) => document.querySelector(`[data-space="${CSS.escape(id)}"]`)?.style.left === l, [s7, hostLeft]);
  const sent = (await aud.evaluate(() => window.__types)).slice(sentBefore);
  assert(
    sent.includes('game-patch') && !sent.includes('game'),
    `the audience window follows the drag, sent only what changed (${[...new Set(sent)].join(', ')})`,
  );
  // Names: hidden in the audience window; the host, editing, sees them dimmed.
  assert((await aud.locator('.space .label').count()) === 0, 'the audience window shows no space names by default');
  assert((await stageBoxIn(host).locator('.space .label[data-name-hidden]').count()) === audN + 1, 'the host, editing, sees them all dimmed');
  await host.mouse.click(b.x + (300 * b.width) / 1920, b.y + (300 * b.height) / 1080, { button: 'right' });
  await host.getByRole('menu').getByRole('menuitem', { name: '👁 Show name' }).click();
  await aud.waitForFunction(() => document.querySelectorAll('.space .label').length === 1);
  assert(
    (await aud.locator('.space .label').allInnerTexts()).join() === 'Start' && (await names(host)).join() === 'Start',
    'right-click ▸ Show name: the audience sees that one name',
  );
  await host.locator('[data-board-editing] [data-names-all="show"]').click();
  // (All but the secret space: viewers see “?” there, no name.)
  await aud.waitForFunction((n) => document.querySelectorAll('.space .label').length === n, audN);
  assert((await last(host)).includes('Showed all space names'), 'Names: Show all shows every name, one step');
  await host.keyboard.press('Control+z');
  await aud.waitForFunction(() => document.querySelectorAll('.space .label').length === 1);
  assert(true, 'Ctrl+Z takes it back');
  if (shots) {
    await host.screenshot({ path: `${shots}/side-editing.png` });
    await aud.screenshot({ path: `${shots}/audience-follows.png` });
  }
  // Move by changed in the show (🎲 2d6, in the turn box: ✎ Edit board closed for it), then 💾 Keep for next time: the
  // editor's game gets the new space, and the dice.
  await host.keyboard.press('e');
  await host.locator('[data-board-editing]').waitFor({ state: 'detached' });
  await hostPanelIn(host).locator('[data-move-by] select').selectOption('std:2d6');
  await hostPanelIn(host).locator('.bh [data-step]', { hasText: '🎲 Roll 2d6' }).waitFor();
  await host.keyboard.press('e');
  await host.locator('[data-board-editing]').waitFor();
  await host.locator('[data-board-editing]').getByRole('button', { name: '💾 Keep for next time' }).click();
  assert((await toastsIn(host).innerText()).includes('Kept the board'), '💾 Keep for next time keeps the board');
  await host.keyboard.press('e');
  await host.locator('[data-board-editing]').waitFor({ state: 'detached' });
  assert(true, 'E ends editing too');
  assert(
    (await stageBoxIn(host).locator('.space .label').allInnerTexts()).join() === 'Start',
    'not editing, the host’s copy shows the names as the audience sees them',
  );
  if (shots) {
    await host.screenshot({ path: `${shots}/names-host-dual.png` });
    await aud.screenshot({ path: `${shots}/names-audience.png` });
  }
  // A step on the secret space with the audience window open names it. Once that window closes (one window now, the
  // panel on stream), the step's line and Undo's tooltip say “? (secret)”.
  await host.keyboard.press('e');
  await host.locator('[data-board-editing]').waitFor();
  const b2 = await box(hl);
  await host.mouse.click(b2.x + (650 * b2.width) / 1920, b2.y + (700 * b2.height) / 1080);
  await host.getByLabel('Connect Trap Door to').waitFor();
  // 🙈 Hidden in play ▸ Hidden, blurred: viewers see the space's colour blurred, no “?” and never its name; Undo, a “?” again.
  await host.locator('[data-board-editing] [data-space-hidden]').selectOption('blur');
  const audTrap = aud.locator('[data-space="b6"]');
  await aud.waitForFunction(() => !!document.querySelector('[data-space="b6"].blurred'));
  assert(
    !(await audTrap.locator('.q, .label').count()) &&
      (await audTrap.evaluate((e) => getComputedStyle(e).filter)).includes('blur') &&
      (await last(host)).includes('Hidden, blurred: “Trap Door”'),
    `Hidden, blurred: viewers see the space blurred, no “?” and no name (${await last(host)})`,
  );
  await hostPanelIn(host).locator('button[title^="Undo:"]').click();
  await audTrap.locator('.q').waitFor();
  assert(!(await audTrap.evaluate((e) => e.classList.contains('blurred'))), 'Undo: a “?” tile again');
  await host.getByLabel('Connect Trap Door to').selectOption({ label: 'Space 3' });
  assert((await last(host)).includes('Connected Trap Door → Space 3'), 'with an audience window, a step on the secret space names it');
  await aud.close();
  await host.locator('[data-board-editing]', { hasText: 'Viewers see this' }).waitFor();
  const tip = await hostPanelIn(host).locator('button[title^="Undo:"]').getAttribute('title');
  assert(
    (await last(host)).includes('Connected ? (secret) → Space 3') && tip.includes('Connected ? (secret) → Space 3') && !tip.includes('Trap Door'),
    `the audience window closed: the step's line and Undo's tooltip say “? (secret)” (${tip})`,
  );
  await host.keyboard.press('Control+z');
  await host.keyboard.press('e');
  await host.locator('[data-board-editing]').waitFor({ state: 'detached' });
  await host.getByRole('button', { name: 'Exit' }).click();
  await host.waitForTimeout(450);
  await keepAndLeave(host);
  await roundTabsIn(host, { hasText: 'Board game' }).click();
  const ed2 = host.locator('.canvas [data-space]');
  await ed2.first().waitFor();
  assert((await ed2.count()) === 7 && (await ed2.allInnerTexts()).some((t) => t.includes('Space 7')), 'and the game in the editor has the new space');
  const ed2MoveBy = await host.getByLabel('Move by').evaluate((e) => /** @type {HTMLSelectElement} */ (e).selectedOptions[0]?.text);
  assert(ed2MoveBy === '🎲 2d6', `and its Move by says 🎲 2d6, as changed in the show (${ed2MoveBy})`);
  assert((await host.locator('.canvas .label:not([data-name-hidden])').allInnerTexts()).join() === 'Start', 'and Start’s name shown');
  if (shots) await host.screenshot({ path: `${shots}/names-editor.png` });
  await ctx2.close();

  // ---------- ✎ Edit board with the dice still up (one window, 1280×720) ----------
  // The dice stay on the stage while editing, but a click there picks a space (not ▶ Move, as a click on landed dice
  // is when playing), and the edit box opens with its heading and ✓ Done editing in view.
  section('Edit board with the dice up');
  const ctxD = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const dp = await ctxD.newPage();
  dp.on('pageerror', (e) => errors.push(`[dice up] ${e.message}`));
  await start(dp);
  await dp.keyboard.press('d');
  await dp.waitForFunction(() => Number(document.querySelector('.bh input[aria-label="Steps"]')?.value) > 0, null, { timeout: 8000 });
  await dp.waitForTimeout(1500);
  await stageBoxIn(dp).locator('.ov').waitFor();
  // (No step yet in this game: no last-step line.)
  const lastD = async () => ((await dp.locator('.bh .last').count()) ? last(dp) : '');
  const lastBefore = await lastD();
  // (Clicked, ✎ Edit board keeps the focus, at the box's foot.)
  const where = () =>
    dp.evaluate(() =>
      JSON.stringify([
        document.querySelector('.stage-box').getBoundingClientRect(),
        document.scrollingElement.scrollTop,
        document.querySelector('.play')?.scrollTop,
      ]),
    );
  const stageBefore = await where();
  await dp
    .locator('.bh')
    .getByRole('button', { name: /Edit board/ })
    .click();
  await dp.locator('[data-board-editing]').waitFor();
  await dp.waitForTimeout(400);
  assert(
    (await where()) === stageBefore,
    `bringing the edit box into view moves only the panel's box: the stage keeps its place and size (${await where()} vs ${stageBefore})`,
  );
  const doneInView = await dp
    .locator('[data-board-editing]')
    .getByRole('button', { name: '✓ Done editing' })
    .evaluate((b) => {
      const r = b.getBoundingClientRect();
      for (let p = b.parentElement; p; p = p.parentElement) {
        const c = p.getBoundingClientRect();
        if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY) && (r.top < c.top - 1 || r.bottom > c.bottom + 1))
          return `out of ${p.className} (${Math.round(r.top)}..${Math.round(r.bottom)} vs ${Math.round(c.top)}..${Math.round(c.bottom)})`;
      }
      return r.bottom <= innerHeight ? 'in view' : `below the window (${Math.round(r.bottom)})`;
    });
  assert(doneInView === 'in view', `opened with the dice up, the edit box shows ✓ Done editing (${doneInView})`);
  assert((await stageBoxIn(dp).locator('.ov').count()) === 1, 'the dice stay on the stage while editing');
  const dl = await box(stageBoxIn(dp).locator('[data-board-edit]'));
  await dp.mouse.click(dl.x + (650 * dl.width) / 1920, dl.y + (300 * dl.height) / 1080);
  await dp.locator('[data-picked-space="b2"]').waitFor({ timeout: 3000 });
  assert(
    (await lastD()) === lastBefore && !(await toastsIn(dp, { hasText: 'Landed' }).count()),
    `a click on a space with the dice up picks it, and moves nobody (${await lastD()})`,
  );
  await ctxD.close();

  // ---------- A button copied in another game, pasted in ⚙ Buttons… during the show (one window, MERGES-3-SPEC §X.4) ----------
  // A “Give 3 Gold” copied in a game whose Gold is the same as this one's: pasted on a space while the show runs, it uses
  // this game's Gold, and the toast gives a count, naming nothing (the panel is on stream).
  section('A button from another game pasted during the show');
  const ctxG = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const gp = await ctxG.newPage();
  gp.on('pageerror', (e) => errors.push(`[paste] ${e.message}`));
  const goldField = (id) => ({ id, name: 'Gold', type: 'number', start: 10, min: 0, audience: 'sheet', display: 'counter' });
  const give3 = [{ id: 'give3', do: 'stat', field: 'gold_from', op: 'add', amount: 3 }];
  // (And a question whose slide is a picture.)
  const gold = png(240, 200, 40);
  const coin = { id: 'e_coin', kind: 'image', media: 'm_coin', fit: 'contain', x: 500, y: 200, w: 900, h: 600, rotation: 0, opacity: 1, zIndex: 1 };
  const ofCoin = [{ id: 'q_coin', do: 'question', question: { background: {}, elements: [coin] }, answer: words('A coin') }];
  const goldFrom = {
    ...game,
    id: 'g_boardedit_gold_from',
    title: 'Gold from',
    statFields: [goldField('gold_from')],
    rounds: [{ ...board, spaces: board.spaces.map((x) => ({ ...x, ...(x.id === 'b4' ? { onLand: give3 } : x.id === 'b5' ? { onLand: ofCoin } : {}) })) }],
    media: [{ id: 'm_coin', name: 'coin.png', mime: 'image/png', size: gold.length, kind: 'image' }],
  };
  writeFileSync(resultsPath('boardedit-gold-from.brainrot'), await packGame(goldFrom, { m_coin: gold }));
  writeFileSync(
    resultsPath('boardedit-gold.json'),
    JSON.stringify({
      ...game,
      id: 'g_boardedit_gold',
      title: 'Gold here',
      statFields: [goldField('gold_here')],
      theme: { clueFont: "'Anton', Impact, sans-serif" },
    }),
  );
  await gp.goto(pathToFileURL(file).href);
  await openGameFile(gp, resultsPath('boardedit-gold-from.brainrot'));
  await gp.getByText(/^Opened “Gold from”/).waitFor();
  await roundTabsIn(gp, { hasText: 'Board game' }).click();
  // Its picture slide first (each copy keeps the other: a slide and buttons are copied apart).
  const gq = gp.locator('[data-question-dialog]');
  await gp.locator('.canvas').getByRole('button', { name: 'Space 5', exact: true }).click();
  await gp.locator('.side [data-action]').getByRole('button', { name: '✎ Question…' }).click();
  await gq.waitFor();
  await gq.getByRole('button', { name: '📋 Copy slide' }).click();
  await gq.getByRole('button', { name: 'Done' }).click();
  await gq.waitFor({ state: 'detached' });
  await gp.locator('.canvas').getByRole('button', { name: 'Nap time', exact: true }).click();
  await gp.locator('.side').getByRole('button', { name: '📋 Copy buttons' }).click();
  // (Opened without a reload, which would empty the clipboard: start() reloads.)
  await openGameFileAnyway(gp, resultsPath('boardedit-gold.json'), 'Gold here');
  await gp.getByRole('button', { name: '▶ Play' }).click();
  const goldFresh = gp.getByRole('alertdialog').getByRole('button', { name: 'Start a new game' });
  await goldFresh
    .or(gp.getByRole('button', { name: 'Start game ▶' }))
    .first()
    .waitFor();
  if (await goldFresh.isVisible()) await goldFresh.click();
  await gp.getByRole('button', { name: 'Start game ▶' }).click();
  await gp.locator('.bh').waitFor();
  // The editor's copy loses its clue font while the game is kept, so the two differ: the game played on with has Anton.
  await gp.getByRole('button', { name: 'Exit' }).click();
  await keepAndLeave(gp);
  await gp.getByRole('button', { name: '🎨 Theme' }).click();
  const clueFont = gp.getByRole('combobox', { name: 'Clue text font' });
  assert((await clueFont.inputValue()).includes('Anton'), 'the game was opened with a clue font');
  await clueFont.selectOption('');
  await gp.getByRole('button', { name: '▶ Play' }).click();
  await gp.locator('.resume-card').getByRole('button', { name: '▶ Resume it' }).click();
  await gp.locator('.bh').waitFor();
  await gp
    .locator('.bh')
    .getByRole('button', { name: /Edit board/ })
    .click();
  await gp.locator('[data-board-editing]').waitFor();
  const gl = await box(stageBoxIn(gp).locator('[data-board-edit]'));
  await gp.mouse.click(gl.x + (1400 * gl.width) / 1920, gl.y + (300 * gl.height) / 1080);
  await gp.waitForFunction(() => document.querySelector('[data-edit-name]')?.value === 'Nap time');
  await gp
    .locator('[data-board-editing]')
    .getByRole('button', { name: /⚙ Buttons/ })
    .click();
  const goldBtns = gp.getByRole('dialog', { name: 'Buttons on Nap time' });
  await goldBtns.waitFor();
  // (When passed and When landed on each have a Paste: the last is When landed on's, where it was copied from.)
  await goldBtns.getByRole('button', { name: '📋 Paste 1 button' }).last().click();
  const counted = toastsIn(gp, { hasText: /^Pasted: / });
  await counted.waitFor({ timeout: 5000 });
  const countWords = (await counted.innerText()).trim();
  assert(
    countWords === 'Pasted: 1 thing matched one this game has' && !countWords.includes('Gold'),
    `one window: a button from another game pasted during the show says a count, naming no token (${countWords})`,
  );
  assert((await goldBtns.locator('.act').count()) === 1, 'the button is pasted on the space');
  // The slide copied there, pasted in a new question button's window: its picture's file comes into the game being
  // played. (Into the editor's copy of the game, and the slide would say its file was deleted.)
  await goldBtns.getByRole('button', { name: '＋ Add button (when landed on)' }).click();
  await gp.getByRole('menu').getByRole('menuitem', { name: '❓ Ask a question' }).click();
  await goldBtns.getByRole('button', { name: '✎ Question…' }).click();
  await gq.waitFor();
  await gq.getByRole('button', { name: '📋 Paste slide', exact: true }).click();
  await gq.getByRole('tab', { name: 'Question 2', exact: true, selected: true }).waitFor();
  const coinRow = gq.locator('.layers .row');
  await coinRow.locator('.name').click();
  await inspectorIn(gq).waitFor();
  const coinNotes = await inspectorIn(gq).locator('p.missing').allInnerTexts();
  assert(
    (await coinRow.count()) === 1 && (await coinRow.locator('.gone').count()) === 0 && coinNotes.length === 0,
    `✎ Question… in a show: a slide pasted from another game has its picture in the game being played (${coinNotes.join(' | ') || 'no note'})`,
  );
  // Words typed in the quick boxes of a slide with none (the coin alone): the new text takes the played game's clue font.
  const typedFont = async (field, text) => {
    await gq.locator(`textarea[data-field="${field}"]`).fill(text);
    return gq
      .locator('.canvas')
      .getByText(text)
      .evaluate((e) => getComputedStyle(e).fontFamily);
  };
  /** The coin over the open tab's slide, so it has no words. */
  const coinOver = async (item) => {
    await gq.getByRole('button', { name: 'More ways to paste' }).click();
    await gp.getByRole('menuitem', { name: item }).click();
  };
  const typedFonts = [await typedFont('q', 'Which coin is it?')];
  await gq.getByRole('button', { name: /Peek/ }).click();
  await gq.getByRole('tab', { name: /^Answer/ }).click();
  await coinOver('📋 Paste over the answer slide');
  typedFonts.push(await typedFont('a', 'A doubloon'));
  await gq.getByRole('button', { name: '＋ 🤫 Card' }).click();
  await gq.getByRole('tab', { name: '🤫 Card 1', selected: true }).waitFor();
  await coinOver('📋 Paste over this card');
  typedFonts.push(await typedFont('card', 'Psst, pirates'));
  assert(
    typedFonts.every((f) => f.includes('Anton')),
    `✎ Question… in a show: words typed in an empty question, answer or card take the played game's clue font, not the editor's copy's (${typedFonts.join(' | ')})`,
  );
  await ctxG.close();

  // ---------- A phone (390×844): the check's lines and its “Don't ask” tick get the card's whole width ----------
  // (A board game's turn never opens the check now, HOST-UX-SPEC 3.2: a wheel tile not spun does, with its tick.)
  section('The check on a phone');
  const wheelGame = {
    ...game,
    id: 'g_boardedit_wheel',
    rounds: [
      {
        id: 'r_wheel',
        name: 'Jeopardy!',
        mode: 'board',
        values: [200],
        dailyDoubleCount: 0,
        categories: [
          {
            id: 'wc',
            title: 'Spin',
            clues: [{ id: 'wq', value: null, type: 'wheel', wheelId: 'w_ph', questionSlide: words('Spun?'), answerSlide: words('Yes') }],
          },
        ],
      },
    ],
    wheels: [
      {
        id: 'w_ph',
        name: 'Bonus wheel',
        spinDurationMs: 800,
        removeAfterLanding: false,
        segments: ['Red', 'Blue'].map((label, i) => ({ id: `s${i}`, label, color: ['#cc0000', '#0000cc'][i], weight: 1 })),
      },
    ],
  };
  const wheelFile = resultsPath('boardedit-wheel.json');
  writeFileSync(wheelFile, JSON.stringify(wheelGame));
  const ctxP = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pp = await ctxP.newPage();
  pp.on('pageerror', (e) => errors.push(`[phone] ${e.message}`));
  await pp.goto(pathToFileURL(file).href);
  await openGameFile(pp, wheelFile);
  await pp.getByText(/^Opened “/).waitFor();
  await pp.getByRole('button', { name: '▶ Play' }).click();
  await pp.getByRole('button', { name: 'Start game ▶' }).click();
  await pp.getByRole('button', { name: 'Skip intro' }).click();
  await stageBoxIn(pp).locator('.tile[data-clue]:not([disabled])').first().click();
  await stageBoxIn(pp).locator('.ov .wheel').waitFor();
  await pp.waitForTimeout(500); // past the double-click guard
  const mainAt = await mainButton(pp).boundingBox();
  // (A fast second tap that lands on its “Don't ask” tick, as the check opens: held back, as its buttons are.)
  const fastTick = pp.evaluate(
    () =>
      new Promise((done) => {
        const o = new MutationObserver(() => {
          const box = document.querySelector('#goon-check .tick-row input');
          if (!box) return;
          o.disconnect();
          box.closest('label').click();
          done(box.checked);
        });
        o.observe(document.body, { childList: true, subtree: true });
      }),
  );
  await mainButton(pp).click();
  await checkItem(pp, 'tool').waitFor();
  assert((await fastTick) === false, 'a phone: a tap on the check’s “Don’t ask” tick as it opens ticks nothing');
  await goOnCheck(pp, { ready: true }).waitFor();
  const fit = await goOnCheck(pp).evaluate((card) => {
    const sc = card.querySelector('.scroll');
    const box = sc.getBoundingClientRect();
    const tick = card.querySelector('.tick-row');
    const r = tick?.getBoundingClientRect();
    return {
      tick: !!tick && !tick.querySelector('input').checked,
      inside: !!r && r.bottom <= box.bottom + 1 && r.right <= box.right + 1,
      pad: getComputedStyle(sc).paddingRight,
    };
  });
  assert(
    fit.tick && fit.inside && fit.pad === '0px',
    `a phone: the check still asks, its “Don't ask” tick whole in its card, nothing kept beside it for the blue button (${JSON.stringify(fit)})`,
  );
  // (No spot is drawn on a phone, but where the blue button was, the check has no button.)
  const under = await pp.evaluate(({ x, y, width, height }) => {
    const t = document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button, label, input');
    return t ? t.textContent.trim() || t.outerHTML.slice(0, 60) : '';
  }, mainAt);
  assert(under === '', `a phone: where the blue button was, the check has no button (${under})`);
  await ctxP.close();

  // ---------- A touch tablet (820×1180): ✎ Edit board says it in taps, and ☐ Select several is its Shift ----------
  section('✎ Edit board on a touch tablet');
  const ctxT = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  const tt = await ctxT.newPage();
  tt.on('pageerror', (e) => errors.push(`[tablet] ${e.message}`));
  await start(tt);
  await tt.getByRole('button', { name: /^✎ Edit board/ }).tap();
  const editT = tt.locator('[data-board-editing]');
  await editT.waitFor();
  const hintT = await editT.locator('.row .muted', { hasText: 'to pick it' }).innerText();
  assert(
    hintT.includes('Tap a space or a link to pick it') && hintT.includes('long-press for more') && !/Shift|Alt\+|Ctrl\+|right-click|double-click/.test(hintT),
    `a touch tablet: ✎ Edit board's hint says taps and a long press, no Shift, Alt, Ctrl or right-click (${hintT.replace(/\s+/g, ' ').slice(0, 400)})`,
  );
  const layerT = stageBoxIn(tt).locator('[data-board-edit]');
  const tapAt = async (x, y) => {
    const b = await box(layerT);
    await tt.touchscreen.tap(b.x + (x * b.width) / 1920, b.y + (y * b.height) / 1080);
  };
  const severalT = editT.getByRole('button', { name: /Select several/ });
  await tapAt(300, 300);
  await tapAt(650, 300);
  assert(
    (await tt.locator('[data-picked-space]').count()) === 1 && (await severalT.getAttribute('aria-pressed')) === 'false',
    'a tap picks one space, the next tap another one instead',
  );
  await severalT.tap();
  assert(
    (await severalT.innerText()).startsWith('☑') && (await editT.innerText()).includes('Tap spaces to add them'),
    '☐ Select several turns on (☑), and the hint says to tap spaces',
  );
  await tapAt(1000, 300);
  await tt.locator('[data-edit-several]').waitFor();
  const severalSaid = await tt.locator('[data-edit-several]').innerText();
  assert(
    (await tt.locator('[data-picked-space]').count()) === 2 && severalSaid.includes('2 spaces selected') && !severalSaid.includes('Shift'),
    `with it on, a tap adds a space to the one picked, as Shift+click does: 2 selected, said in taps (${severalSaid.replace(/\s+/g, ' ')})`,
  );
  await tapAt(650, 300);
  await tt.locator('[data-edit-several]').waitFor({ state: 'detached' });
  assert((await tt.locator('[data-picked-space]').count()) === 1, 'and a tap on one of them leaves it out');
  // A long press on a space (a finger held still on it): its menu (the right-click's). On one of several selected, with
  // ☑ Select several on or off, it neither leaves it out nor lets the others go: its menu offers 🗑 Delete 2 spaces,
  // and the finger let go keeps both.
  const cdpT = await ctxT.newCDPSession(tt);
  const atT = async (x, y) => {
    const b = await box(layerT);
    return { x: b.x + (x * b.width) / 1920, y: b.y + (y * b.height) / 1080 };
  };
  const longPress = async (x, y) => {
    await cdpT.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await atT(x, y)] });
    await tt.waitForTimeout(900);
    await cdpT.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const rings = () => tt.locator('[data-picked-space]').count();
  await tapAt(650, 300);
  await tt.locator('[data-edit-several]').waitFor();
  for (const on of [true, false]) {
    if (!on) await severalT.tap();
    assert((await severalT.getAttribute('aria-pressed')) === String(on), `☑ Select several ${on ? 'on' : 'off'}, 2 selected`);
    await longPress(on ? 1000 : 650, 300);
    await openMenu(tt).waitFor();
    const said = await openMenu(tt).innerText();
    await tt.waitForTimeout(300);
    assert(
      said.includes('Connect to') && said.includes('Delete 2 spaces') && (await rings()) === 2,
      `☑ Select several ${on ? 'on' : 'off'}: a long press on one of 2 selected opens its menu, with 🗑 Delete 2 spaces, and both stay selected after the finger lets go (${await rings()})`,
    );
    await tt.keyboard.press('Escape');
    await openMenu(tt).waitFor({ state: 'detached' });
  }
  // A finger drag on one of them moves both, as the hint says (drag a space to move it).
  {
    const cx = () => tt.locator('[data-picked-space]').evaluateAll((cs) => cs.map((c) => Math.round(+c.getAttribute('cx'))));
    const before = await cx();
    const from = await atT(1000, 300);
    await cdpT.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) await cdpT.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x, y: from.y + i * 8 }] });
    await cdpT.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await tt.waitForTimeout(200);
    const cy = await tt.locator('[data-picked-space]').evaluateAll((cs) => cs.map((c) => Math.round(+c.getAttribute('cy'))));
    assert(
      (await rings()) === 2 && JSON.stringify(await cx()) === JSON.stringify(before) && cy.every((y) => y > 300 + 20),
      `a finger drag on one of the 2 selected moves both down (cy ${JSON.stringify(cy)})`,
    );
  }
  // The box's note says how to take an edit back on a touch screen: ↶ Undo, not Ctrl+Z.
  const noteT = await editT.locator('.row.note').innerText();
  assert(
    noteT.includes('↶ Undo takes it back') && !noteT.includes('Ctrl+Z'),
    `its note says ↶ Undo takes an edit back, not Ctrl+Z (${noteT.replace(/\s+/g, ' ')})`,
  );
  // Done editing turns it off: the next ✎ Edit board starts with it off.
  await severalT.tap();
  assert((await severalT.getAttribute('aria-pressed')) === 'true', '☑ Select several on again before ✓ Done editing');
  await editT.getByRole('button', { name: /Done editing/ }).tap();
  await editT.waitFor({ state: 'detached' });
  await tt.getByRole('button', { name: /^✎ Edit board/ }).tap();
  await editT.waitFor();
  assert((await severalT.getAttribute('aria-pressed')) === 'false', '✓ Done editing turns ☑ Select several off again');
  await ctxT.close();

  // ---------- The blue button's ▶ Start Thief, for a landing whose action is for the players picked ----------
  // (Thief takes $100 from the players picked, as the owed list's own −$100 button does: the blue button waits for a
  // pick, then takes it from them, not from whoever landed: HOST-UX-SPEC 3.2.)
  section('A landing for the players picked');
  const thief = {
    ...game,
    id: 'g_boardedit_thief',
    rounds: [
      {
        ...board,
        spaces: board.spaces.map((x) => (x.id === 'b2' ? { ...x, name: 'Thief', onLand: [{ id: 't1', do: 'score', amount: -100, who: 'selected' }] } : x)),
      },
    ],
  };
  const thiefFile = resultsPath('boardedit-thief.json');
  writeFileSync(thiefFile, JSON.stringify(thief));
  const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const tp = await ctx3.newPage();
  tp.on('pageerror', (e) => errors.push(`[thief] ${e.message}`));
  await start(tp, false, thiefFile);
  await tp.getByLabel('Steps').fill('1');
  await tp.getByLabel('Steps').blur();
  await stepButton(tp, '▶ Move Ann: 1').click();
  await tp.locator('.acts', { hasText: 'Landed on Thief' }).waitFor();
  // (Once her piece is there: Moving… till then.) Nobody picked: ▶ Start Thief is greyed, and N says to pick first.
  await mainButton(tp, '▶ Start Thief').waitFor();
  assert(await mainButton(tp).isDisabled(), 'Thief’s landing for the players picked: the blue button, ▶ Start Thief, waits for a pick');
  await tp.keyboard.press('n');
  await toastsIn(tp, { hasText: 'Pick who it’s for first (1–9)' }).waitFor();
  await tp.keyboard.press('2');
  await until(async () => !(await mainButton(tp).isDisabled()), 'Bob picked: ▶ Start Thief can run');
  await tp.keyboard.press('n');
  // (Their points on the stage's stats strip.)
  const owes = async (name) =>
    (await stageBoxIn(tp).locator('.strip .card', { hasText: name }).first().innerText()).split('\n').at(-1).replace('−', '-').trim();
  await stageBoxIn(tp)
    .locator('.strip .card', { hasText: 'Bob' })
    .filter({ hasText: /[-−]\$100/ })
    .waitFor();
  assert(
    (await owes('Bob')) === '-$100' && (await owes('Ann')) === '$0',
    `Bob picked (2): the blue button's ▶ Start Thief takes the $100 from Bob, not from Ann who landed (Ann ${await owes('Ann')}, Bob ${await owes('Bob')})`,
  );
  await ctx3.close();

  // ---------- A secret space's ✍ multiple-choice question, no phones, one window ----------
  section('A secret space’s ✍ multiple-choice question, with no phones');
  const vault = {
    ...game,
    id: 'g_boardedit_vault',
    rounds: [
      {
        ...board,
        spaces: board.spaces.map((x) =>
          x.id === 'b2'
            ? {
                ...x,
                name: 'Vault',
                secret: true,
                onLand: [
                  {
                    id: 'qv',
                    do: 'question',
                    question: words('Which opens a vault?'),
                    answer: words('A key'),
                    value: 100,
                    everyone: true,
                    choices: [
                      { id: 'v1', text: 'A key', right: true },
                      { id: 'v2', text: 'A spoon' },
                    ],
                  },
                ],
              }
            : x,
        ),
      },
    ],
  };
  const vaultFile = resultsPath('boardedit-vault.json');
  writeFileSync(vaultFile, JSON.stringify(vault));
  const ctx4 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const vp = await ctx4.newPage();
  vp.on('pageerror', (e) => errors.push(`[vault] ${e.message}`));
  await start(vp, false, vaultFile);
  await vp.getByLabel('Steps').fill('1');
  await vp.getByLabel('Steps').blur();
  await stepButton(vp, '▶ Move Ann: 1').click();
  await vp.locator('.acts', { hasText: 'Landed on ? (secret)' }).waitFor();
  await vp
    .locator('.acts')
    .getByRole('button', { name: /Ask the question/ })
    .click();
  const vLayer = stageBoxIn(vp).locator('[data-asked]');
  await vLayer.locator('[data-choices] .choice').nth(1).waitFor();
  assert(
    (await vLayer.locator('[data-choices] .choice').count()) === 2 &&
      (await vLayer.locator('[data-everyone], .dots').count()) === 0 &&
      (await vLayer.locator('[data-asked-turn]').innerText()).includes('Ann'),
    'a ticked multiple-choice pop-up with no phones: its choices on stream, no ✍ pill or dots (its turn pill only)',
  );
  const vChoices = statusLineIn(vp).locator('[data-choices-line]');
  assert((await vChoices.count()) === 0, 'one window: its Choices line waits behind the answer');
  await vp.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  await vp.keyboard.press('n');
  await vChoices.waitFor();
  const vLine = await vChoices.innerText();
  assert(
    vLine.includes('? (secret)') && vLine.includes('Choices: A A key ✔ · B A spoon') && !(await vp.content()).includes('Vault'),
    `one window, its answer up: the Choices line says “? (secret)” (${vLine}), and the space’s name is nowhere on the page`,
  );
  await ctx4.close();

  assert(!errors.length, 'no page errors' + (errors.length ? `: ${errors.join('; ')}` : ''));
  console.log('boardedit: all passed');
} catch (e) {
  await failureShots('boardedit', browser);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
