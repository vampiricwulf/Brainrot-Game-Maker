// Hosting a Jeopardy-style game from the keyboard and on stream: the Daily Double's Enter, the countdown stopping, the
// cover pausing what's under it, the 📜 Log in the host panel, score pops, the board's arrow keys, the Final's wagers
// step and its ✔/✘ sounds, a tie for first, Resume asking how the game is shown, and View results after a reload
// finding the audience window again.
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  checkItem,
  confirmStrip,
  flowButton,
  goOnCheck,
  longPress,
  mainButton,
  mainLabel,
  menuLines,
  openMenu,
  playWithPlayers,
  leaveAnswer,
  failureShots,
  assert,
  assertEq,
  launchChromium,
  awardRowIn,
  finalControlsIn,
  hostPanelIn,
  playerRowsIn,
  stageBoxIn,
  statusLineIn,
  until,
  toastsIn,
  giveButtonIn,
} from './helpers.mjs';

const file = appFile();
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launchChromium({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
// Every sound a window starts (a built-in cue's link ends in #its-name).
await context.addInitScript(() => {
  window.__plays = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__plays.push(this.src);
    return play.call(this);
  };
});
const page = await context.newPage();
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
watch(page, 'host');
const cues = (p, cue) => p.evaluate((c) => window.__plays.filter((s) => s.startsWith('blob:') && s.endsWith('#' + c)).length, cue);
const shot = async (name, p = page) => shots && (await p.screenshot({ path: `${shots}/${name}.png` }));
/**
 * The stage's menu now (a right-click near the stage's top left corner), as menuLines reads it; then closed. In one
 * window it's on stream: its words and tooltips never hold what the panel hides (the video clue's answer, not shown yet).
 */
async function stageMenu({ close = true } = {}) {
  await stageBoxIn(page).click({ button: 'right', position: { x: 12, y: 12 } });
  const lines = await menuLines(page);
  const said = await openMenu(page).evaluate((m) => [m.innerText, ...[...m.querySelectorAll('[title]')].map((e) => e.title)].join(' '));
  assert(!said.includes('The answer text'), `the stage’s menu (${lines[0]}) shows nothing the panel hides`);
  if (!close) return lines;
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  return lines;
}
const stage = (sel, opts) => stageBoxIn(page).locator(sel, opts);
const tile = (i) => stage('.board .tile').nth(i);
const status = () => statusLineIn(page).innerText();
const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
const video = () =>
  stage('.full video')
    .first()
    .evaluate((m) => ({ paused: m.paused, t: m.currentTime, muted: m.muted }));
const timerNum = () => stage('.timer .num').innerText();
const saidHas = (re) => page.waitForFunction((src) => new RegExp(src).test(document.getElementById('live-region')?.dataset.said ?? ''), re.source);

/** A short video (a canvas recorded in the page). */
async function webm(seconds = 6) {
  const b64 = await page.evaluate(async (s) => {
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
    const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start();
    for (let i = 0; i < s * 30; i++) {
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
  }, seconds);
  return Buffer.from(b64, 'base64');
}

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);

  // ---------- The game: a video clue, a Daily Double ----------
  const clip = await webm();
  await page.locator('.tile').first().click();
  await page.getByRole('button', { name: '🎞️ Video' }).click();
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '⬆ Upload video file…' }).click()]);
  await fc.setFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: clip });
  await page.getByRole('tab', { name: /Answer/ }).click();
  await page.getByRole('button', { name: /Text/ }).first().click();
  await page.keyboard.type('The answer text');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('.tile').nth(3).click();
  await page.getByRole('combobox', { name: /^Type/ }).selectOption('dailyDouble');
  await page.getByRole('button', { name: 'Done' }).click();
  // A tile worth $0 (a bonus for fun).
  await page.locator('.tile').nth(2).click();
  const zeroValue = page.getByRole('dialog', { name: 'Edit clue' }).getByLabel('Value');
  await zeroValue.fill('0');
  await zeroValue.press('Tab');
  await page.getByRole('dialog', { name: 'Edit clue' }).locator('header .value', { hasText: '$0' }).waitFor();
  await page.getByRole('button', { name: 'Done' }).click();

  await playWithPlayers(page, 3);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await tile(1).waitFor();

  // ---------- Board: tiles say their value and whether they're played ----------
  assert((await tile(0).getAttribute('aria-label')) === 'Category 1 for $200', `a tile's label says its value (${await tile(0).getAttribute('aria-label')})`);
  const top = await stage('.board .tile').last().innerText();
  assert(top.trim() === '$1,000', `the board's values have thousands separators ($1,000, not $1000: ${top})`);

  // ---------- The countdown stops for a right answer ----------
  await tile(1).click();
  // A right-click on the stage: the moment's menu, the blue button's step first, on its own (N: it asks first when
  // something's left, as the blue button does), then the clue's own actions with their keys (no second 👁 Reveal
  // answer), the ways out, then ↶ Undo · ↷ Redo on one line and ⬛ Be right back. Its ⏱️ Start the countdown does what T does.
  // (▦ Done shows no Esc: before the answer, with no points given, Esc puts the tile back.)
  const clueMenu = await stageMenu({ close: false });
  assert(
    JSON.stringify(clueMenu) ===
      JSON.stringify([
        '# Category 2 $200',
        '👁 Reveal answer · N',
        '—',
        '⏱️ Start the countdown · T',
        '—',
        '▦ Done ▶ board',
        '↩ Put back (keep tile) · Shift+Esc',
        '—',
        '🔤 Text here…',
        '🖼️ Picture here…',
        '🎞️ Video here…',
        '📋 Paste a picture · Ctrl+V',
        '—',
        '↶ Undo · Ctrl+Z (off) / ↷ Redo · Ctrl+Y (off)',
        '⬛ Be right back · K',
      ]),
    `a right-click on a clue’s stage gives its menu, the blue button’s step first (${clueMenu.join(' | ')})`,
  );
  await openMenu(page).getByRole('menuitem', { name: '⏱️ Start the countdown' }).click();
  await stage('.timer').waitFor();
  // The countdown running: ⏸️ Pause the countdown (T) and ⬛ Be right back (K) beside it, no two items one sign.
  const runningMenu = (await stageMenu()).filter((l) => l !== '—' && !l.startsWith('#'));
  // (A sign with or without its emoji form, U+FE0F, is the same sign: ⏸ and ⏸️ would clash.)
  const signs = runningMenu.map((l) => l.split(' ')[0].replaceAll('\uFE0F', ''));
  assert(
    runningMenu.includes('⏸️ Pause the countdown · T') && runningMenu.includes('⬛ Be right back · K') && new Set(signs).size === signs.length,
    `the countdown running, no two items in the stage’s menu share a sign (${runningMenu.join(' | ')})`,
  );
  // Its pause button in the status line: two bars, drawn (the ⏸ character is a thin sliver in the app's fonts).
  const barsAt = statusLineIn(page).locator('.tc button .bars');
  const bars = (await barsAt.count()) === 1 ? await barsAt.boundingBox() : null;
  assert(bars && bars.width >= 6 && bars.height >= 8, `the status line’s pause button draws its two bars (${JSON.stringify(bars)})`);
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await stage('.timer').waitFor({ state: 'detached' });
  assert(true, 'a right answer stops the countdown (no "Time\'s up" over the answer)');
  // …and for the answer going up. (Screen readers hear it start, and +10 s. Shift+T with none up starts one, as T does:
  // once the first T's countdown has been said, nothing else says one.)
  await saidHas(/Countdown: \d+ s/);
  await page.evaluate(() => (document.getElementById('live-region').dataset.said = ''));
  await page.keyboard.press('Shift+T');
  await stage('.timer').waitFor();
  await saidHas(/Countdown|\+10 s/);
  const started = await page.evaluate(() => document.getElementById('live-region').dataset.said);
  assert(/Countdown: \d+ s/.test(started) && !started.includes('+10'), `Shift+T with no countdown up starts one, and says so (${started})`);
  await page.keyboard.press('Shift+T');
  await saidHas(/\+10 s: \d+ s left/);
  assert(true, 'then Shift+T says +10 s');
  // The status line's ⏱️ buttons and its seconds box say the same as the keys (each from a fresh start: what was said
  // before isn't counted).
  const clockSays = async (re, what, act) => {
    await page.evaluate(() => (document.getElementById('live-region').dataset.said = ''));
    await act();
    const ok = await until(() => page.evaluate((src) => new RegExp(src).test(document.getElementById('live-region')?.dataset.said ?? ''), re.source), 3000);
    assert(ok, `${what} (${await page.evaluate(() => document.getElementById('live-region')?.dataset.said)})`);
  };
  const clockLine = statusLineIn(page);
  await clockSays(/\+10 s: \d+ s left/, 'the status line’s +10 says the time left', () => clockLine.getByRole('button', { name: '10 seconds more' }).click());
  await clockSays(/−10 s: \d+ s left/, 'its −10 says the time left', () => clockLine.getByRole('button', { name: '10 seconds less' }).click());
  await clockSays(/Countdown paused at \d+ s/, 'its ⏸ says where it paused', () =>
    clockLine.getByRole('button', { name: 'Pause countdown', exact: true }).click(),
  );
  await clockSays(/Countdown: \d+ s/, 'its ▶ says it goes on', () => clockLine.getByRole('button', { name: 'Start countdown', exact: true }).click());
  await clockSays(/Countdown: 45 s/, 'Enter in its seconds box says the countdown it starts', async () => {
    await clockLine.getByLabel('Countdown seconds').fill('45');
    await clockLine.getByLabel('Countdown seconds').press('Enter');
  });
  // (Emptied again, so later countdowns are the game's own.)
  await clockLine.getByLabel('Countdown seconds').fill('');
  await clockLine.getByLabel('Countdown seconds').evaluate((e) => e.blur());
  await page.keyboard.press('r');
  await stage('.timer').waitFor({ state: 'detached' });
  assert((await stage('.timesup').count()) === 0, 'revealing the answer stops the countdown');

  // ---------- Keyboard: back on the tile that was open, then the arrow keys ----------
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  assert((await focused()) === 'Category 2 for $200, played', `after the clue, the keys go on from its tile (${await focused()})`);
  assert((await stage('.board .tile:not([tabindex="-1"])').count()) === 1, 'the board is one Tab stop (a roving tabindex)');
  // ↶ Reopen in the status line (pressed with the keys): the clue just closed opens again as it was (its answer still
  // showing), and Ctrl+Z closes it again, the keys back on its tile.
  await statusLineIn(page).getByRole('button', { name: '↶ Reopen Category 2 $200' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  assert(
    (await toastsIn(page).innerText()).includes('Category 2 $200 is open again, as it was') && (await status()).includes('Category 2'),
    `↶ Reopen Category 2 $200 opens the clue again as it was, its answer still showing (${await toastsIn(page).innerText()})`,
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Category 2 for $200, played');
  assert(true, 'Ctrl+Z closes it again, the keys back on its tile');
  await page.keyboard.press('ArrowDown');
  assert((await focused()) === 'Category 2 for $400', `↓ moves down the board (${await focused()})`);
  await page.keyboard.press('ArrowLeft');
  assert((await focused()) === 'Category 1 for $400', `← moves across (${await focused()})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  assert((await status()).includes('Category 1'), 'Enter on a tile reached with the arrow keys opens it');
  // Everyone right: ONE pop for the group.
  await page.keyboard.press('0');
  await page.keyboard.press('Enter');
  // The answer at once: the reveal's sound doesn't cut off the right answer's.
  await page.keyboard.press('r');
  const sounds = await page.evaluate(() => [...document.querySelectorAll('.stage-box audio')].map((a) => a.src.split('#').pop()));
  assert(sounds.includes('right') && sounds.includes('reveal'), `short sounds overlap (${sounds.join(', ')})`);
  await stage('.pop', { hasText: '$400' }).first().waitFor();
  // (The earlier award's pop may still be fading.)
  const pops = (await stage('.pop').allInnerTexts()).filter((t) => t.includes('$400'));
  assert(pops.length === 1 && pops[0] === '✔ Everyone +$400', `a group award shows one pop, led by its ✔ (${pops.join(' | ')})`);
  await page.keyboard.press('Escape');
  // ± Points…, then Esc in the Amount box: the keys go to the board's tile, not the page itself.
  await page.getByRole('button', { name: '± Points…' }).click();
  await page.waitForFunction(() => document.activeElement?.matches('.panel .award input'));
  await page.keyboard.press('Escape');
  assert(
    await page.evaluate(() => !!document.activeElement?.matches('.stage-box .board .tile[tabindex="0"]')),
    `Esc in the Amount box opened with ± Points…: the keys go to the board's tile (${await focused()})`,
  );
  await awardRowIn(page).getByRole('button', { name: '✕ Close' }).click();
  // The Amount box takes no sign: ↓ in the empty box doesn't go below 0, and a typed −100 is 100 (Award or Deduct gives
  // the sign).
  await page.getByRole('button', { name: '± Points…' }).click();
  await page.waitForFunction(() => document.activeElement?.matches('.panel .award input'));
  await page.keyboard.press('ArrowDown');
  const down = await awardRowIn(page).locator('input').inputValue();
  assert(!down.startsWith('-'), `↓ in the empty Amount box doesn't make it negative (${down})`);
  await awardRowIn(page).locator('input').fill('-100');
  await awardRowIn(page)
    .locator('input')
    .evaluate((e) => e.blur());
  await page.keyboard.press('1');
  await awardRowIn(page)
    .getByRole('button', { name: /^− Take .*−\$100/ })
    .waitFor();
  assert((await awardRowIn(page).locator('input').inputValue()) === '100', 'a typed −100 in the Amount box reads 100, and − Take takes $100');
  await awardRowIn(page).locator('input').fill('');
  await awardRowIn(page).getByRole('button', { name: 'Clear selection' }).click();
  await awardRowIn(page).getByRole('button', { name: '✕ Close' }).click();
  // On the board, one player's pop sits over their plate. (± Points… puts the keys in the Amount box: the points
  // first, then who gets them.)
  await page.getByRole('button', { name: '± Points…' }).click();
  await page.keyboard.type('100');
  assert((await awardRowIn(page).locator('input').inputValue()) === '100', '± Points… puts the keys in the Amount box (typed 100)');
  assert(
    await playerRowsIn(page)
      .locator('.key')
      .evaluateAll((ks) => ks.length === 3 && ks.every((k) => getComputedStyle(k).visibility === 'hidden')),
    'while the keys are in the Amount box, the chips show no number keys (those type points there)',
  );
  // Enter with nobody picked yet: who gets them next (not "Select a player first").
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: 'Now pick who gets +$100 (1–3), then Enter' }).waitFor();
  assert(
    await page.evaluate(() => !document.activeElement?.closest('input')),
    'Enter in the Amount box with nobody picked says to pick who gets the points, and gives the keys back',
  );
  await page.keyboard.press('2');
  await giveButtonIn(page).click();
  const pop = stage('.pop.anchored');
  await pop.waitFor();
  // (Once it has flown in.)
  await page.waitForTimeout(400);
  const plate = await stage('.plate').nth(1).boundingBox();
  const pb = await pop.boundingBox();
  const mid = pb.x + pb.width / 2;
  assert(mid > plate.x && mid < plate.x + plate.width, 'a single pop sits over that player’s plate');
  const score = await stage('.plate').nth(1).locator('.score').boundingBox();
  assert(pb.y + pb.height <= score.y + 2, 'without covering their score');
  await shot('host-1-pop');
  // The player first, with the keys on a tile: Enter takes them to the Amount box, and the tile doesn't open. Its Enter
  // gives them back to that tile, so the arrows and Enter go on with the board.
  const from = await stage('.board .tile:not(.used)').last().getAttribute('data-clue');
  await stage('.board .tile:not(.used)').last().focus();
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('.panel .award input'));
  assert(!(await status()).includes('Answer hidden'), '2, then Enter on a tile: the keys go to the Amount box, the tile stays on the board');
  await page.keyboard.type('50');
  await page.keyboard.press('Enter');
  await saidHas(/Player 2 \+\$50/);
  await page.waitForFunction((id) => document.activeElement?.matches(`.stage-box .tile[data-clue="${id}"]`), from);
  assert(true, 'then 50, Enter: the keys are back on that tile');
  const pop50 = stage('.plate .pop', { hasText: '$50' });
  assert((await pop50.count()) === 1, 'the +$50 pops up on stage, over that player’s plate');
  // Redo with nothing to redo says so, as Undo does. (Then Undo: the scores stay as they were.)
  await page.keyboard.press('Control+y');
  await toastsIn(page, { hasText: 'Nothing to redo' }).waitFor();
  await page.keyboard.press('Control+z');
  await toastsIn(page, { hasText: 'Undid' }).waitFor();
  assert(true, 'then 50, Enter gives them $50; Ctrl+Y with nothing to redo says “Nothing to redo”');
  // (Its pop goes with the Undo, not 2 s later: nothing on stage says +$50 once the score is back.)
  await pop50.waitFor({ state: 'detached', timeout: 900 });
  assert(true, 'Ctrl+Z takes the +$50 pop off the stage at once');
  // Opening a score to fix it moves no other chip: the box is as wide as the score it stands in for.
  const chipBox = async (i) => playerRowsIn(page).nth(i).boundingBox();
  const [w0, x1] = [(await chipBox(0)).width, (await chipBox(1)).x];
  await playerRowsIn(page).nth(0).locator('.score').click();
  await hostPanelIn(page).locator('.score-edit').waitFor();
  const [w0e, x1e] = [(await chipBox(0)).width, (await chipBox(1)).x];
  await hostPanelIn(page).locator('.score-edit').press('Escape');
  await hostPanelIn(page).locator('.score-edit').waitFor({ state: 'detached' });
  assert(Math.abs(w0e - w0) < 1 && Math.abs(x1e - x1) < 1, `a score's box keeps its chip's width, and the next chip stays put (${w0}→${w0e}, ${x1}→${x1e})`);

  // ---------- Daily Double: Enter in the wager box shows the question, not the answer ----------
  await page.waitForTimeout(500);
  await tile(3).click();
  await page.locator('.dd input[type=number]').waitFor();
  // Whoever picks now is picked already: number keys type the wager, so the chips show no keys.
  const ddKeys = hostPanelIn(page).locator('.dd .chip .key');
  assert(
    (await hostPanelIn(page).locator('.dd .chip[aria-pressed="true"]').count()) === 1 &&
      (await ddKeys.count()) === 3 &&
      (await ddKeys.evaluateAll((ks) => ks.every((k) => getComputedStyle(k).visibility === 'hidden'))) &&
      (await hostPanelIn(page).locator('.dd').innerText()).includes('Who picked it? Click another to change.'),
    'a Daily Double with a player picked already: the chips show no number keys (those type the wager now), “Click another to change.”',
  );
  // Every player button in a box opens the player's menu, as their score chip does: a right-click, Shift+F10 (the focus
  // back on it after), a long press on a touch screen (its tap doesn't pick them). Headed by the name only.
  const ddChip = hostPanelIn(page).locator('.dd .chip[data-player-id]').nth(1);
  const ddName = await ddChip.evaluate((el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim(),
  );
  await ddChip.click({ button: 'right' });
  const chipMenu = await menuLines(page);
  assert(
    chipMenu[0] === `# ${ddName}` && chipMenu.includes('✎ Set the score…') && chipMenu.some((l) => /^(Select|Deselect)( \(off\))?$/.test(l)),
    `a right-click on a Daily Double chip opens ${ddName}’s menu; its Select shows no number, which types the wager now (${chipMenu.join(' | ')})`,
  );
  // It starts with the moment's verb (who picked it: greyed for the one picked), then a line, then Select.
  assert(
    chipMenu[1].startsWith(`★ ${ddName} picked it`) && chipMenu[2] === '—' && /^(Select|Deselect)/.test(chipMenu[3]),
    `the Daily Double's ★ ${ddName} picked it comes first, then a line (${chipMenu.join(' | ')})`,
  );
  // (Last, in red: 🗑 Remove player…, the 👥 Players window's word in a running game, where they can be restored.)
  assert(chipMenu.at(-1) === '🗑 Remove player…', `and it ends with 🗑 Remove player… (${chipMenu.at(-1)})`);
  await page.keyboard.press('Escape');
  await ddChip.focus();
  await page.keyboard.press('Shift+F10');
  assert((await menuLines(page))[0] === `# ${ddName}`, 'Shift+F10 on it opens the same menu');
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  assert(
    (await page.evaluate(() => document.activeElement?.dataset.playerId)) === (await ddChip.getAttribute('data-player-id')),
    'Esc gives the chip the keys back',
  );
  const pickedBefore = await hostPanelIn(page).locator('.dd .chip[aria-pressed="true"]').innerText();
  await longPress(ddChip);
  assert((await menuLines(page))[0] === `# ${ddName}`, 'a long press on it opens it too');
  await page.keyboard.press('Escape');
  assert((await hostPanelIn(page).locator('.dd .chip[aria-pressed="true"]').innerText()) === pickedBefore, 'and the tap that ends the press doesn’t pick them');
  // The stage's menu on the Daily Double: Show question ▶ first (the blue button's, never greyed: with no wager it keeps
  // the keys in the Wager box), once only, then who picked it (the one picked greyed), the way out.
  const ddMenu = await stageMenu();
  assert(
    ddMenu[0] === '# ⭐ Daily Double · Category 4 $200' &&
      ddMenu[1] === 'Show question ▶ · N' &&
      ddMenu.filter((l) => l.startsWith('Show question ▶')).length === 1 &&
      ddMenu.filter((l) => / picked it/.test(l)).length === 3 &&
      ddMenu.filter((l) => l.endsWith('picked it (off)')).length === 1 &&
      ddMenu.includes('↩ Put back (keep tile) · Esc'),
    `the stage’s menu on a Daily Double: Show question ▶ first, then who picked it (${ddMenu.join(' | ')})`,
  );
  // A click on the splash is its Show question ▶: with no wager typed it says so in the status line, and the keys stay in
  // the Wager box (the click never takes them, so the next digits type the wager, not who picked it).
  await page.locator('.dd input[type=number]').focus();
  await stage('.dd-text').click();
  await statusLineIn(page).locator('[data-click-note]', { hasText: 'Type a wager' }).waitFor();
  assert(
    (await page.evaluate(() => document.activeElement?.matches('.dd input[type=number]'))) &&
      (await stage('.dd-text').count()) === 1 &&
      !(await toastsIn(page, { hasText: 'Type a wager' }).count()),
    'a click on the Daily Double’s splash with no wager says so in the status line (not a message at the foot), the splash stays, and the keys stay in the Wager box',
  );
  // A wager below 0 (the box's min doesn't stop a typed minus) says so, not "over the max" with the limit ignored.
  await page.locator('.dd input[type=number]').fill('-500');
  await page.keyboard.press('Enter');
  await statusLineIn(page).locator('[data-click-note]', { hasText: 'A wager can’t be below 0: type 0 or more' }).waitFor();
  assert(
    (await mainButton(page, 'Show question ▶').isEnabled()) && (await page.evaluate(() => document.activeElement?.matches('.dd input[type=number]'))),
    'a Daily Double wager below 0 says so in the status line, not “over the max”: the question waits, the keys stay in the Wager box (the blue button never greyed)',
  );
  await page.locator('.dd input[type=number]').fill('100');
  await page.keyboard.press('Enter');
  // Enter again at once (a double press, or Enter on the button the keys went to): its player isn't judged yet.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('DD'));
  await toastsIn(page, { hasText: 'The question just went up: press Enter again to judge' }).waitFor();
  assert(
    (await playerRowsIn(page).locator('.mark:not(.empty)').count()) === 0,
    'a second Enter right after it doesn’t judge the Daily Double’s player (it says to press it again)',
  );
  await page.waitForTimeout(400);
  assert(
    (await status()).includes('Answer hidden') && (await flowButton(page, 'reveal', '👁 Reveal answer').count()) === 1,
    'Enter in the Daily Double wager box shows the question, the answer stays hidden',
  );
  // ✘ on its player (nobody else answers a Daily Double): its countdown stops, with no TIME'S UP after; Ctrl+Z brings it back.
  await page.keyboard.press('t');
  await stage('.timer').waitFor();
  await playerRowsIn(page)
    .getByRole('button', { name: /^Wrong:/ })
    .click();
  await stage('.timer').waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await stage('.timer').waitFor();
  assert((await stage('.timesup').count()) === 0, '✘ on the Daily Double’s player stops its countdown, and Ctrl+Z brings it back');
  // Out of habit the host presses the player's number (letting them go), then Enter: it judges the Daily Double's
  // player all the same, the only one who can answer it.
  // (Once the question has been up a moment: an Enter right after it only says to press it again.)
  await page.waitForTimeout(1000);
  const ddWho = pickedBefore.match(/Player \d+/)[0];
  const ddOn = hostPanelIn(page).locator(`.p[aria-label="${ddWho}"]`);
  const ddKey = (await ddOn.locator('.key').innerText()).trim();
  if (!(await ddOn.evaluate((e) => e.classList.contains('on')))) await page.keyboard.press(ddKey);
  await hostPanelIn(page).locator('.p.on').waitFor();
  await page.keyboard.press(ddKey);
  await hostPanelIn(page).locator('.p.on').waitFor({ state: 'detached' });
  await page.keyboard.press('Enter');
  await hostPanelIn(page).locator(`.p[aria-label="${ddWho}"] .mark.right`).waitFor();
  assert(
    (await toastsIn(page, { hasText: 'Select a player first' }).count()) === 0,
    `a Daily Double: ${ddKey} (letting ${ddWho} go), then Enter, still judges ${ddWho} right`,
  );
  await page.keyboard.press('Escape');

  // ---------- ✔ / ✘ on a player's chip: shown there, and the same one isn't taken twice; the nav buttons stay put ----------
  const exitAt = () => page.getByRole('button', { name: '🚪 Exit' }).boundingBox();
  const onBoard = await exitAt();
  await tile(7).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  const inClue = await exitAt();
  assert(
    Math.abs(onBoard.x - inClue.x) < 1 && Math.abs(onBoard.y - inClue.y) < 1,
    `🚪 Exit stays in the same place on the board and in a clue (${onBoard.x},${onBoard.y} → ${inClue.x},${inClue.y})`,
  );
  // A player picked, the answer shown, nothing given: ▦ Done ▶ board (the stage menu's first item, as N) asks first (the
  // check), rather than losing their points; the clue stays open. A number keeps its meaning there (who's picked):
  // letting Player 2 go ticks the item off in its place, "✓ Nothing left", and the check waits (it never goes on by
  // itself).
  await page.keyboard.press('2');
  await page.keyboard.press('r');
  const doneMenu = await stageMenu({ close: false });
  assert(
    doneMenu[1] === '▦ Done ▶ board · N' && doneMenu.filter((l) => l.startsWith('▦ Done ▶ board')).length === 1,
    `the answer up: the menu's first item is ▦ Done ▶ board, once (${doneMenu.join(' | ')})`,
  );
  await openMenu(page).getByRole('menuitem', { name: '▦ Done ▶ board' }).click();
  await checkItem(page, 'picked').waitFor();
  assert(
    (await checkItem(page, 'picked').innerText()).includes('Player 2 is answering and has no points for this clue yet') &&
      (await status()).includes('Answer is showing'),
    'it, with a player picked and no points given, asks first, as N does; the clue stays open',
  );
  await goOnCheck(page, { ready: true }).waitFor();
  await page.keyboard.press('2');
  await hostPanelIn(page).locator('[data-goon="nothing"]').waitFor();
  assert(
    (await checkItem(page, 'picked').innerText()).startsWith('✓') && (await status()).includes('Answer is showing'),
    'in the check 2 still picks (lets Player 2 go): the item ticks off in its place, ✓ Nothing left, and it waits',
  );
  await page.keyboard.press('Escape');
  await goOnCheck(page).waitFor({ state: 'detached' });
  const chip = playerRowsIn(page).first();
  await chip.getByRole('button', { name: /^Wrong:/ }).click();
  await chip.locator('.mark').waitFor();
  assert(
    (await chip.locator('.mark').innerText()).startsWith('✘ −$400') &&
      (await chip.getByRole('button', { name: /^Wrong:/ }).isDisabled()) &&
      (await chip.getByRole('button', { name: /^Right:/ }).isEnabled()),
    'a player marked ✘ shows it on their chip (✘ −$400), and ✘ is off for them on this clue (✔ still on)',
  );
  // A slip fixed with the other one: ✔ after ✘ switches the verdict (the ✘'s −$400 taken back, +$400 given), in one
  // step, its pop saying the verdict it is now (as the chip does) in place of the ✘'s. Another player's ✘ on the clue is their own, and stays.
  const money = (t) => Number(t.trim().replace('−', '-').replace(/[$,]/g, ''));
  const scoreOf = async (c) => money(await c.locator('.score').innerText());
  const chip2 = playerRowsIn(page).nth(1);
  await chip2.getByRole('button', { name: /^Wrong:/ }).click();
  await chip2.locator('.mark.wrong').waitFor();
  // The pop says wrong in red with a ✘, whatever the player's colour: their name is a chip in it, the minus a real "−".
  const wrongPop = await stage('.pop', { hasText: 'Player 2' })
    .last()
    .evaluate((p) => ({
      text: p.innerText,
      bg: getComputedStyle(p).backgroundColor,
      who: getComputedStyle(p.querySelector('.who')).backgroundColor,
    }));
  assert(
    /^✘ Player 2 −\$/.test(wrongPop.text) && wrongPop.bg === 'rgb(197, 48, 48)' && wrongPop.who !== wrongPop.bg,
    `a wrong answer's pop leads with ✘ on red, the name a chip in the player's colour (${JSON.stringify(wrongPop)})`,
  );
  // (Once it has flown in, and Player 1's has gone.)
  if (shots) await page.waitForTimeout(1500).then(() => shot('host-1b-wrong-pop'));
  const [wrong1, wrong2] = [await scoreOf(chip), await scoreOf(chip2)];
  await chip.getByRole('button', { name: /^Right:/ }).click();
  await chip.locator('.mark.right').waitFor();
  await stage('.pop', { hasText: 'Player 1 +$400' }).waitFor();
  assert(
    (await scoreOf(chip)) === wrong1 + 800 &&
      (await chip.locator('.mark').innerText()).trim() === '✔ +$400' &&
      (await chip.getByRole('button', { name: /^Right:/ }).isDisabled()) &&
      (await chip.getByRole('button', { name: /^Wrong:/ }).isEnabled()),
    '✔ after ✘ switches the verdict: the ✘ taken back and +$400 given, the chip reads ✔ +$400, one pop “✔ Player 1 +$400” (not the +$800 net)',
  );
  assert(
    (await scoreOf(chip2)) === wrong2 && (await chip2.locator('.mark').innerText()).trim() === '✘ −$400',
    'another player’s ✘ on the clue stays as it was',
  );
  await page.keyboard.press('Control+z');
  await chip.locator('.mark.wrong').waitFor();
  assert(
    (await scoreOf(chip)) === wrong1 && (await chip.locator('.mark').innerText()).trim() === '✘ −$400' && (await scoreOf(chip2)) === wrong2,
    'one Ctrl+Z takes the switch back to the ✘ (the other player’s ✘ untouched)',
  );
  assert(
    (await toastsIn(page).innerText()).includes('Undid +$800 (Player 1, ✘ → ✔)'),
    `the undo says it was a change of verdict (${await toastsIn(page).innerText()})`,
  );
  await page.keyboard.press('Control+Shift+z');
  await chip.locator('.mark.right').waitFor();
  // ✘ after ✔: back the other way, −$800 from the ✔.
  await chip.getByRole('button', { name: /^Wrong:/ }).click();
  await chip.locator('.mark.wrong').waitFor();
  assert(
    (await scoreOf(chip)) === wrong1 && (await chip.locator('.mark').innerText()).trim() === '✘ −$400' && (await scoreOf(chip2)) === wrong2,
    '✘ after ✔ switches back: the ✔ taken back and −$400 taken, the chip reads ✘ −$400',
  );
  // From the keys: 2 then Enter (one player at the clue's value is their ✔) switches Player 2's ✘ the same way.
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await chip2.locator('.mark.right').waitFor();
  assert(
    (await scoreOf(chip2)) === wrong2 + 800 && (await chip2.locator('.mark').innerText()).trim() === '✔ +$400' && (await scoreOf(chip)) === wrong1,
    '2, Enter on a player marked ✘ switches them to ✔ +$400 too (Player 1 untouched)',
  );
  await page.keyboard.press('Control+z');
  await chip2.locator('.mark.wrong').waitFor();
  assert((await scoreOf(chip2)) === wrong2, 'Ctrl+Z puts their ✘ back');
  await page.waitForTimeout(700); // past Not yet's bounce guard: an Esc right after it does nothing
  await page.keyboard.press('Escape');
  // A $0 tile is still judged: ✔ marks the player (a 0 result), rather than "Enter an amount first".
  await tile(2).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  const zeroChip = playerRowsIn(page).nth(1);
  await zeroChip.getByRole('button', { name: 'Right: Player 2 +$0' }).click();
  await zeroChip.locator('.mark.right').waitFor();
  assert(
    (await zeroChip.locator('.mark').innerText()).trim() === '✔' &&
      (await zeroChip.getByRole('button', { name: /^Right:/ }).isDisabled()) &&
      (await toastsIn(page, { hasText: 'Enter an amount first' }).count()) === 0,
    'a $0 tile is judged: ✔ marks the player on their chip (no points), with no “Enter an amount first”',
  );
  await page.keyboard.press('Escape');

  // ---------- ⬛ Be right back pauses the clue's video and the countdown, and they go on after ----------
  await tile(0).click();
  await stage('.full video').waitFor();
  // (In one window the stage's menu is on stream: its first item is 👁 Reveal answer, and nowhere the answer's words.)
  assert((await stageMenu())[1] === '👁 Reveal answer · N', 'the video clue’s menu: 👁 Reveal answer first');
  await page.waitForFunction(() => {
    const v = document.querySelector('.stage-box .full video');
    return v && !v.paused && v.currentTime > 0.5;
  });
  await page.keyboard.press('t');
  await stage('.timer').waitFor();
  await page.keyboard.press('k');
  await stage('.cover').waitFor();
  assert((await status()).includes('⬛ Viewers see “Be right back”'), 'the host’s status line says viewers see the “Be right back” card');
  await page.waitForTimeout(300);
  const held = await video();
  const n1 = await timerNum();
  await page.waitForTimeout(1300);
  assert(held.paused && (await video()).t === held.t, 'the cover pauses the clue’s video');
  assert((await timerNum()) === n1 && (await stage('.timer.paused').count()) === 1, 'and the countdown');
  await page.keyboard.press('k');
  await stage('.cover').waitFor({ state: 'detached' });
  await page.waitForTimeout(1300);
  assert(!(await video()).paused && (await timerNum()) !== n1, 'uncovered, both go on');
  // Hiding the answer again: the video goes on from where it was, still muted.
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  const before = await video();
  await page.keyboard.press('r');
  await stage('.full video').waitFor({ state: 'detached' });
  await page.waitForTimeout(300);
  await page.keyboard.press('r');
  await stage('.full video').waitFor();
  await page.waitForFunction(() => (document.querySelector('.stage-box .full video')?.currentTime ?? 0) > 0.3);
  const after = await video();
  assert(
    after.muted && after.t >= before.t - 0.6,
    `hiding the answer again keeps the video’s place and mute (${before.t.toFixed(1)} → ${after.t.toFixed(1)}, muted ${before.muted} → ${after.muted})`,
  );
  await page.keyboard.press('Escape');

  // ---------- One window, controls shown: no focus ring on a tile until the host moves the keys ----------
  // (A stream crops the stage: Esc, N or a click putting the keys back on a tile leaves no ring there; Tab or an arrow
  // does, so the host sees which tile Enter opens.)
  const tileRing = () =>
    page.evaluate(() => {
      const a = document.activeElement;
      return [a.matches('.stage-box .board .tile'), a.matches(':focus-visible'), getComputedStyle(a).outlineStyle].join();
    });
  await page.waitForFunction(() => document.activeElement?.matches('.stage-box .board .tile'));
  assert((await tileRing()) === 'true,true,none', `one window, controls shown: Esc puts the keys back on the tile, with no ring on it (${await tileRing()})`);
  await page.keyboard.press((await page.evaluate(() => document.activeElement.dataset.cat)) === '0' ? 'ArrowRight' : 'ArrowLeft');
  assert((await tileRing()) === 'true,true,solid', `…until the host moves them with an arrow key: then the tile shows it (${await tileRing()})`);
  await page.keyboard.press((await page.evaluate(() => document.activeElement.dataset.cat)) === '0' ? 'ArrowRight' : 'ArrowLeft');

  // ---------- 📜 Log in the host panel (single window) ----------
  // (The keys on a panel button first: H puts them on the stage, where viewers see no focus ring.)
  await hostPanelIn(page).getByRole('button', { name: '⚖ Rules', exact: true }).focus();
  await page.keyboard.press('h');
  await hostPanelIn(page).waitFor({ state: 'detached' });
  await page.waitForFunction(() => !!document.activeElement?.closest('.stage-box'));
  const ring = await page.evaluate(() => {
    const a = document.activeElement;
    // (A tile's own look, not its focus band: the same shadow as a tile without the keys.)
    const other = a.matches('.tile') ? [...document.querySelectorAll('.stage-box .board .tile:not(.used)')].find((t) => t !== a) : null;
    return [a.matches(':focus-visible'), getComputedStyle(a).outlineStyle, !other || getComputedStyle(a).boxShadow === getComputedStyle(other).boxShadow];
  });
  assert(ring.join() === 'true,none,true', `one window, controls hidden: the keys are on the stage, with no focus ring on stream (${ring.join(', ')})`);
  // The host's own arrow key on the board: they see which tile has the keys (Enter opens it).
  const was = await focused();
  await page.keyboard.press((await page.evaluate(() => document.activeElement.dataset.cat)) === '0' ? 'ArrowRight' : 'ArrowLeft');
  await page.waitForFunction((w) => document.activeElement?.matches('.stage-box .board .tile') && document.activeElement.getAttribute('aria-label') !== w, was);
  // (At least 3 screen px: the stage is scaled down here, and a ring of 3 stage px would be about 2.)
  const moved = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    const scale = document.querySelector('.stage-box [data-stage]').getBoundingClientRect().width / 1920;
    return [document.activeElement.getAttribute('aria-label'), s.outlineStyle, s.outlineColor, +(parseFloat(s.outlineWidth) * scale).toFixed(2), scale];
  });
  assert(
    moved[1] === 'solid' && moved[2] === 'rgb(255, 255, 255)' && moved[3] >= 2.95 && moved[4] < 0.9,
    `…until the host moves them with the arrow keys: then the tile they're on shows it, a white ring plain on a blue tile, at least 3 screen px on a scaled-down stage (${was} → ${moved.join(', ')})`,
  );
  // A browser without CSS round() still draws it: the plain 3px ring is its own rule, and the round() one only in an
  // @supports for it (a var() in the same rule would win at parse time and leave no ring at all there).
  const ringRules = await page.evaluate(() => {
    const out = [];
    const walk = (rules, cond) => {
      for (const r of rules) {
        // (A style rule has cssRules too, for nesting: it's looked at first.)
        if (r instanceof CSSStyleRule) {
          if (/\.tile(\.svelte-[\w-]+)?:focus-visible$/.test(r.selectorText) && r.style.outline)
            out.push({ cond, width: r.style.getPropertyValue('outline-width'), outline: r.style.outline });
        } else if (r instanceof CSSSupportsRule) walk(r.cssRules, r.conditionText);
        else if ('cssRules' in r) walk(r.cssRules, cond);
      }
    };
    for (const s of document.styleSheets) walk(s.cssRules, null);
    return out;
  });
  assert(
    ringRules.some((r) => !r.cond && r.width === '3px') && ringRules.every((r) => !r.outline.includes('round(') || (r.cond ?? '').includes('round(')),
    `a browser without round() keeps the plain 3px ring: round() only under @supports (${JSON.stringify(ringRules)})`,
  );
  await page.keyboard.press('l');
  const log = page.locator('aside.in-panel');
  await log.waitFor();
  const lb = await log.boundingBox();
  const sb = await stageBoxIn(page).boundingBox();
  assert(lb.y >= sb.y + sb.height - 1, 'single window: L opens the log in the host panel, never over the stage (controls back)');
  await shot('host-2-log');
  await page.keyboard.press('Escape');
  await log.waitFor({ state: 'detached' });
  await hostPanelIn(page).waitFor({ state: 'detached' });
  assert(true, 'closing the log hides the controls again (H had hidden them)');
  // A Daily Double with the controls hidden: they come back for its wager (typed digits would pick players), and go again.
  // (The stage grows back to full size as the controls go: the tile is clicked once it has stopped moving.)
  await page.waitForFunction(
    (sel) => {
      const r = document.querySelectorAll(sel)[3]?.getBoundingClientRect();
      const key = r && `${r.x},${r.y},${r.width}`;
      const same = key === window.__tileAt;
      window.__tileAt = key;
      return same;
    },
    '.stage-box .board .tile',
    { polling: 100 },
  );
  await tile(3).click({ button: 'right', force: true });
  await page.getByRole('menuitem', { name: /Put back on the board/ }).click();
  await tile(3).click();
  await page.locator('.dd input[type=number]').waitFor();
  await page.waitForTimeout(100);
  assert(
    await page.locator('.dd input[type=number]').evaluate((e) => e === document.activeElement),
    'controls hidden: a Daily Double brings them back, the wager box focused',
  );
  await page.keyboard.type('100');
  await page.keyboard.press('Enter');
  await hostPanelIn(page).waitFor({ state: 'detached' });
  assert(true, 'and they hide again once the wager is in');
  // (The wager box gone, the keys don't land on the hidden “Show controls”: with them it shows, on stream. After the
  // focus rescue's turn, a moment after the panel goes.)
  await page.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => setTimeout(r)))));
  assert(
    !(await page.locator('.show-controls').evaluate((b) => b === document.activeElement)),
    'controls hidden: the keys never land on the hidden “Show controls” (it would show on stream)',
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('h');

  // ---------- Next: <round> ▶ from the keyboard: its question stays while the focus is in it, or the pointer on it ----------
  await page.waitForTimeout(450);
  const nextBtn = page.locator('.rn > button').last();
  await nextBtn.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  // (A fake clock from here, which still runs as time goes, so the question's 4 s timer, set by the Enter below, can
  // be run past at once instead of waited out.)
  await page.clock.install();
  await page.keyboard.press('Enter');
  // It asks in the strip above the fixed bar, its answers saying what they do, the focus on Keep playing (Go to … ▶ is
  // to its right).
  const goOn = confirmStrip(page);
  await goOn.waitFor();
  const asked = (await goOn.innerText()).replace(/\s+/g, ' ');
  assert(
    /\d+ clues are left in Jeopardy! Go on to Final Jeopardy!\? Keep playing Next: Final Jeopardy! ▶/.test(asked) &&
      (await page.evaluate(() => document.activeElement?.textContent)) === 'Keep playing',
    `Next: <round> ▶ with clues left asks in the confirmation strip, naming its answers (${asked})`,
  );
  await page.clock.runFor(4400);
  assert(await goOn.isVisible(), 'the question stays up while the keyboard focus is in it');
  // The focus out of it, the pointer on it: it stays (someone reading it); the pointer gone, it goes.
  await page.evaluate(() => document.activeElement?.blur());
  await goOn.locator('.ask').hover();
  await page.clock.runFor(4400);
  assert(await goOn.isVisible(), 'and while the pointer is on it');
  await page.mouse.move(5, 5);
  // (Its next 4 s, run on the fake clock too: so the clock is what the waits above ran past.)
  await page.clock.runFor(4400);
  await goOn.waitFor({ state: 'detached', timeout: 3000 });
  await page.waitForTimeout(450);
  await page.locator('.rn > button').last().click();
  await page.waitForTimeout(450);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');

  // ---------- The Final: wagers, Ctrl+Z back to them, ✔/✘ with their sounds ----------
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await status()).includes('Title card')) await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Category on screen · taking wagers'));
  assert((await awardRowIn(page).count()) === 0, 'no award row during the Final (it has its own scoring)');
  // No step between the category and the wagers: the wager screen is up at once, with who plays on it.
  await page.waitForFunction(() => document.activeElement?.matches('.fj .wagers input[data-wager]'));
  assert(await page.evaluate(() => document.activeElement.value === ''), 'the Final comes up with the focus in the first wager box still to fill');
  // ◀ Back to the round before, from the keyboard: the keys go on from its board (the button is gone).
  const backBtn = finalControlsIn(page).locator('button', { hasText: '◀ Previous round' });
  await backBtn.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('.stage-box .board .tile'));
  assert((await tileRing()) === 'true,true,none', `◀ Back to the round before puts the focus on its board, with no ring on the tile (${await tileRing()})`);
  await page.waitForTimeout(450);
  await page.locator('.rn > button').last().click();
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await status()).includes('Title card')) await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Category on screen · taking wagers'));
  // Everyone sat out: the panel says so, and its button goes on (no wagers to take). Ticked back in (last first),
  // the players keep the reveal order lowest score first (checked at the reveals).
  const ticks = finalControlsIn(page).locator('.wagers input[data-plays]');
  const playing = [];
  for (let i = 0; i < (await ticks.count()); i++) if (await ticks.nth(i).isChecked()) playing.push(i);
  for (const i of playing) await ticks.nth(i).uncheck();
  await finalControlsIn(page).locator('.nobody', { hasText: 'Nobody is playing this Final' }).waitFor();
  assert((await mainLabel(page)).includes('🏆 Results'), 'nobody playing the Final: it says so, and offers to go on (🏆 Results)');
  for (const i of [...playing].reverse()) await ticks.nth(i).check();
  assert((await finalControlsIn(page).locator('.nobody').count()) === 0, 'and ticked back in, the Final is played as usual');
  const boxes = finalControlsIn(page).locator('.wagers input[data-wager]');
  assert((await boxes.count()) === playing.length, 'each player ticked in has their wager box on the same screen');
  const wagersMenu = await stageMenu();
  assert(
    wagersMenu[1] === 'Show question ▶ · N' && wagersMenu.some((l) => l.startsWith('◀ Previous round')),
    `the Final’s wagers: its menu’s first item is Show question ▶, never greyed (a wager missing, N puts the keys in its box) (${wagersMenu.join(' | ')})`,
  );
  await statusLineIn(page).click();
  await page.keyboard.press('n');
  await statusLineIn(page)
    .locator('[data-click-note]', { hasText: /^Type their wagers? in the box(es)? below, or untick them to sit out$/ })
    .waitFor();
  assert(
    (await page.evaluate(() => document.activeElement?.matches('.fj .wagers input[data-wager]') && document.activeElement.value === '')) &&
      !(await toastsIn(page, { hasText: 'untick them to sit out' }).count()),
    'N with a wager missing says what to do in the status line (not a toast at the foot) and goes to that box',
  );
  // (Whose is said once, in the box's first line right under it, never again in the status line.)
  const waitWords = await finalControlsIn(page).locator('[data-wagers-line]').innerText();
  assert(
    waitWords.startsWith('Waiting on ') && !(await statusLineIn(page).innerText()).includes('Waiting on'),
    `the names are in the box's first line, not repeated in the status line (${waitWords})`,
  );
  const n = await boxes.count();
  for (let i = 0; i < n; i++) await boxes.nth(i).fill(String(100 + i));
  await statusLineIn(page).click();
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Question on screen'));
  await page.keyboard.press('Control+z');
  await boxes.first().waitFor();
  // (One window: the boxes are empty, "hidden"; 👁 held shows the wagers typed.)
  const empty = await boxes.evaluateAll((els) => els.map((e) => `${e.value}${e.placeholder}`));
  await finalControlsIn(page)
    .getByRole('button', { name: /Hold to see the wagers/ })
    .hover();
  await page.mouse.down();
  const kept = await boxes.evaluateAll((els) => els.map((e) => e.value));
  await page.mouse.up();
  assert(
    kept.every((v, i) => v === String(100 + i)) && empty.every((v) => v === 'hidden'),
    `Ctrl+Z after the question goes back to the wagers, all kept (${kept.join(', ')}; ${empty.join(', ')})`,
  );
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Question on screen'));
  await page.keyboard.press('r');
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Player reveals'));
  // Each Ctrl+Z goes back one step: to the answer, then the question (not straight back to the wagers).
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer on screen'));
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Question on screen'));
  assert(true, 'Ctrl+Z in the Final goes back one step at a time (reveals → answer → question)');
  // Enter with the keys on the main button (where N leaves them) says which key goes on: no step runs on Enter.
  await mainButton(page).focus();
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: 'Press N for 👁 Reveal answer' }).waitFor();
  assert((await status()).includes('Question on screen'), 'Enter on the Final’s main button says to press N for it, and the step stays');
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Player reveals'));
  const revealScores = (await finalControlsIn(page).locator('.pl .pscore').allInnerTexts()).map((t) => Number(t.replace('−', '-').replace(/[^\d-]/g, '')));
  assert(
    revealScores.every((v, i) => !i || v >= revealScores[i - 1]),
    `players ticked back in keep the reveal order lowest score first (${revealScores.join(', ')})`,
  );
  // The main button is N's next step until everyone is judged (finishing early is the quiet Finish now…, at the left of
  // the box's foot beside "3 still to judge", away from the verdicts), and the how-to is open the first time.
  const revealMain = () => mainLabel(page);
  const early = page.locator('.fj > .row:last-child > *').evaluateAll((els) =>
    els
      .map((e) => e.textContent.trim())
      .filter(Boolean)
      .slice(0, 2),
  );
  assert(
    /^(Show their wager|Next player) ▶$/.test(await revealMain()) &&
      (await finalControlsIn(page).locator('button.ghost', { hasText: 'Finish now…' }).count()) === 1 &&
      /^Finish now…,\d+ still to judge$/.test((await early).join()),
    `in the reveals the main button is the next step (${await revealMain()}); Finish now… a quiet one at the left of the box's foot, beside how many are still to judge (${(await early).join(' | ')})`,
  );
  assert(
    await finalControlsIn(page)
      .locator('details.how')
      .evaluate((d) => d.open),
    'the reveals’ how-to is open the first time',
  );
  const revealsMenu = await stageMenu();
  assert(
    /^(Show their wager|Next player) ▶ · N$/.test(revealsMenu[1]) &&
      revealsMenu.some((l) => l.startsWith('✔ Right · Enter / C')) &&
      revealsMenu.some((l) => l.startsWith('✘ Wrong · Shift+Enter / X')) &&
      revealsMenu.includes('Finish now…'),
    `the reveals: its menu’s first item is N’s step, then ✔ Right (Enter / C) and ✘ Wrong (Shift+Enter / X), and finishing early (${revealsMenu.join(' | ')})`,
  );
  // Not chosen yet: outlined at full strength (dimmed, they read too faintly).
  const unchosen = await finalControlsIn(page)
    .locator('.pl')
    .first()
    .getByRole('button', { name: '✘ Wrong' })
    .evaluate((b) => [getComputedStyle(b).opacity, getComputedStyle(b).backgroundColor]);
  assert(unchosen[0] === '1' && unchosen[1] === 'rgba(0, 0, 0, 0)', `an unchosen ✘ Wrong is outlined, not dimmed (${unchosen.join(', ')})`);
  const right = await cues(page, 'right');
  const wrong = await cues(page, 'wrong');
  await finalControlsIn(page).locator('.pl').first().getByRole('button', { name: '✔ Right' }).click();
  await finalControlsIn(page).locator('.pl').nth(1).getByRole('button', { name: '✘ Wrong' }).click();
  await page.waitForTimeout(200);
  assert((await cues(page, 'right')) === right + 1 && (await cues(page, 'wrong')) === wrong + 1, 'the reveal’s ✔ Right / ✘ Wrong buttons play their sounds');

  // ---------- A tie for first: no fanfare until it's settled; O rolls off the tied leaders ----------
  await finalControlsIn(page).locator('.pl').nth(2).getByRole('button', { name: '✔ Right' }).click();
  assert((await revealMain()).includes('🏆 Results'), 'with everyone judged, 🏆 Results is the main button');
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Game over'));
  // No tie: the keys rest on the end box, with no ring, not on its first button (◀ Back to final reveals).
  await page.waitForFunction(() => document.activeElement?.matches('.panel .end'));
  assert(
    (await hostPanelIn(page)
      .locator('.end')
      .evaluate((e) => getComputedStyle(e).outlineStyle)) === 'none',
    'the end screen with no tie: the keys rest on the end box, no ring on ◀ Back to final reveals',
  );
  // (Typed with a symbol, a comma or a word too: the score box reads them all as 500.)
  const typed = ['$500', '500', '500 pts'];
  for (let i = 0; i < 3; i++) {
    await playerRowsIn(page).nth(i).locator('.score').click();
    await hostPanelIn(page).locator('.score-edit').fill(typed[i]);
    await page.keyboard.press('Enter');
  }
  await page.locator('.tie').waitFor();
  assert(true, 'a score typed in the host panel as "$500" or "500 pts" reads as 500 (a three-way tie)');
  const tieMenu = await stageMenu();
  assert(
    JSON.stringify(tieMenu.slice(0, 4)) ===
      JSON.stringify(['# Game over · tie for first', '❓ Tiebreaker clue (off)', '🏁 Roll-off for the win · O', '🏆 Declare co-winners']) &&
      tieMenu.includes('🔁 Rematch'),
    `a tie at the end: its menu has every way to settle it, then the end screen’s buttons (${tieMenu.join(' | ')})`,
  );
  // The tie box has every way too, in the menu's order (❓ greyed: this game has no tiebreaker clue); no blue button.
  const tieBox = await hostPanelIn(page)
    .locator('[data-tie] button')
    .evaluateAll((bs) =>
      bs.map(
        (b) =>
          `${[...b.childNodes]
            .filter((n) => n.nodeName !== 'KBD')
            .map((n) => n.textContent)
            .join('')
            .trim()}${b.disabled ? ' (off)' : ''}`,
      ),
    );
  assert(
    JSON.stringify(tieBox) === JSON.stringify(['❓ Tiebreaker clue (off)', '🏁 Roll-off for the win', '🏆 Declare co-winners']) &&
      (await mainButton(page).count()) === 0,
    `the tie box holds every way to settle it, and the end screen has no blue button (${tieBox.join(' | ')})`,
  );
  // Its heading is one line, and the roll-off's O is a boxed keycap (it read like a zero).
  const tieHead = await hostPanelIn(page)
    .locator('[data-tie] > div')
    .first()
    .evaluate((d) => ({ text: d.textContent.trim(), h: d.getBoundingClientRect().height }));
  const capO = await hostPanelIn(page)
    .locator('[data-tie] kbd')
    .evaluate((k) => getComputedStyle(k).borderTopStyle);
  assert(
    /^Tie for first: Player 1, Player 2 & Player 3$/.test(tieHead.text) && tieHead.h < 30 && capO === 'solid',
    `the tie box's heading is one line, its O a keycap (${JSON.stringify(tieHead)}, ${capO})`,
  );
  // After the show, all on the left, in one place tie or not: the way back, 📋 Copy standings, ▶ Next game…, then
  // 🔁 Rematch last and set apart; nothing takes the empty main cell's place. The status line says to settle the tie.
  const endRow = await hostPanelIn(page)
    .locator('.end > .row')
    .last()
    .evaluate((row) => {
      const bs = [...row.querySelectorAll('button')];
      const r = bs.map((b) => b.getBoundingClientRect());
      return {
        words: bs.map((b) => b.textContent.trim()),
        gap: Math.round(r.at(-1).left - r.at(-2).right),
        right: Math.round(r.at(-1).right),
        panel: Math.round(row.closest('.panel').getBoundingClientRect().right),
      };
    });
  assert(
    endRow.words.join(' | ') === '◀ Back to final reveals | 📋 Copy standings | ▶ Next game… | 🔁 Rematch' &&
      endRow.gap >= 16 &&
      endRow.right < endRow.panel - 200 &&
      (await status()).includes('Tie for first: settle it in the tie box below'),
    `the end screen: ◀ Back, 📋 Copy standings, ▶ Next game…, then 🔁 Rematch set apart, all on the left; the status line says to settle the tie (${JSON.stringify(endRow)})`,
  );
  const winner = await cues(page, 'winner');
  // Back to the reveals and finish again, tied this time: "Tie for first" gets no fanfare.
  await page.getByRole('button', { name: '◀ Back to final reveals' }).click();
  assert(
    !(await finalControlsIn(page)
      .locator('details.how')
      .evaluate((d) => d.open)),
    'the how-to is folded after the first time',
  );
  // (Everything the screen reader is told from here on.)
  await page.evaluate(() => {
    window.__said = [];
    const host = document.getElementById('live-region');
    new MutationObserver(() => window.__said.push(host.dataset.said)).observe(host, { attributes: true, attributeFilter: ['data-said'] });
  });
  const toldOf = (re) => page.waitForFunction((src) => window.__said.some((s) => new RegExp(src).test(s)), re.source);
  // (One window: the stage keeps the reveals' size on through the results and a roll-off, landed and closed.)
  const stageH = () => stageBoxIn(page).evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const endSizes = [await stageH()];
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await page.locator('.tie').waitFor();
  endSizes.push(await stageH());
  await page.waitForTimeout(300);
  assert((await cues(page, 'winner')) === winner, 'a tied end ("Tie for first") plays no winner fanfare');
  await toldOf(/Tie for first: Player 1, Player 2 & Player 3/);
  assert(true, 'screen readers hear the tie for first, with who is tied');
  /** The space between an element in the end controls and the row after it (px). */
  const gapUnder = (sel) => page.locator(sel).evaluate((e) => e.nextElementSibling.getBoundingClientRect().top - e.getBoundingClientRect().bottom);
  const tieGap = await gapUnder('.panel .tie');
  assert(tieGap >= 5, `the tie box doesn't sit on the buttons under it (${tieGap}px apart)`);
  // No blue button: the keys go on from the tie box's first way (here the roll-off, ❓ being off), and Enter there starts
  // nothing (it wasn't reached with Tab); N says to settle the tie in the box, which flashes, starting nothing.
  await page.waitForFunction(() => document.activeElement?.closest('.panel [data-tie]') && !document.querySelector('.panel [data-next]'));
  await page.keyboard.press('Enter');
  await page.keyboard.press('n');
  await toastsIn(page, { hasText: 'Tie for first: settle it in the tie box (O: a roll-off)' }).waitFor();
  assert(
    (await status()).includes('Game over') && !(await stage('.wrap .title').count()),
    'a tie at the end: Enter starts nothing, N says to settle it in the tie box (O: a roll-off), nothing starts',
  );
  await statusLineIn(page).click();
  await page.keyboard.press('o');
  await stage('.wrap .title').waitFor();
  assert((await stage('.wrap .title').innerText()).includes('Tiebreaker roll-off'), 'O on a tie for first rolls off the tied leaders (not "Who goes first?")');
  // Its box and the stage's menu are headed as its button is, 🏁 (🏆 is the Final's).
  const rollHeads = [await hostPanelIn(page).locator('[data-tool-controls] b').first().innerText(), (await stageMenu())[0]];
  assertEq(
    rollHeads,
    ['🏁 Roll-off for the win', '# 🏁 Roll-off for the win'],
    'the roll-off’s box and menu are headed 🏁 Roll-off for the win, as its button',
  );
  await hostPanelIn(page).locator('.muted', { hasText: 'won the tiebreaker roll-off' }).waitFor({ timeout: 15000 });
  assert(
    /🏆 Player \d wins · the show is over: 📋 Copy standings for chat, or 🚪 Exit/.test(await status()),
    `settled, the status line says who won and that the show is over (${await status()})`,
  );
  endSizes.push(await stageH());
  await page.waitForTimeout(300);
  assert((await cues(page, 'winner')) === winner + 1, 'the winner fanfare plays once the roll-off settles the tie');
  // (Screen readers hear who won it: it's on the stage and in the tool's card, not the status line.)
  await page.waitForFunction(() => / wins the game/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(true, 'the roll-off’s winner is said');
  await page.keyboard.press('Escape');
  await stage('.wrap .title').waitFor({ state: 'detached' });
  endSizes.push(await stageH());
  assert(
    endSizes.every((x) => x === endSizes[0]),
    `one window: the stage keeps one size from the Final's reveals to the results, the roll-off landed and closed (${endSizes.join(' / ')})`,
  );
  const wonGap = await gapUnder('.panel .end > .muted');
  assert(wonGap >= 5, `“… won the tiebreaker roll-off.” doesn't sit on the buttons under it (${wonGap}px apart)`);

  // ---------- The scores window on the results: nobody lit as the picker (nobody picks) ----------
  // (A picker is still set going into the results, in the saved game: what neither the panel nor the scores window lights.)
  await page.waitForTimeout(300);
  const savedPicker = await page.evaluate(
    () =>
      new Promise((res) => {
        const q = indexedDB.open('keyval-store');
        q.onsuccess = () => {
          const g = q.result.transaction('keyval').objectStore('keyval').get('playSession');
          g.onsuccess = () => res(g.result.session.currentPickerId ?? null);
        };
      }),
  );
  const pickerChips = await hostPanelIn(page).locator('.p.picker').count();
  assert(!!savedPicker && pickerChips === 0, `Game over: a picker is still set, but no chip wears the ★ “picks next” (nobody picks now) (${pickerChips})`);
  // Off the board too (here Game over), fixing a score opens its box as wide as the score: no chip moves.
  {
    const [g0, gx1] = [(await chipBox(0)).width, (await chipBox(1)).x];
    await playerRowsIn(page).nth(0).locator('.score').click();
    await hostPanelIn(page).locator('.score-edit').waitFor();
    const [g0e, gx1e] = [(await chipBox(0)).width, (await chipBox(1)).x];
    await hostPanelIn(page).locator('.score-edit').press('Escape');
    await hostPanelIn(page).locator('.score-edit').waitFor({ state: 'detached' });
    assert(Math.abs(g0e - g0) < 1 && Math.abs(gx1e - gx1) < 1, `Game over: a score's box keeps its chip's width too (${g0}→${g0e}, ${gx1}→${gx1e})`);
  }
  const [scoresWin] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Shift+A')]);
  watch(scoresWin, 'scores');
  await scoresWin.locator('.strip .plate').first().waitFor();
  assert(
    (await scoresWin.locator('.strip .plate.picker').count()) === 0,
    `the scores window lights nobody on the results (the host panel has ${pickerChips} picker)`,
  );
  await Promise.all([scoresWin.waitForEvent('close'), hostPanelIn(page).locator('button[aria-label="Close the scores window"]').click()]);

  // ---------- Ctrl+Z on the results: what was done there undoes there; a Final judgment goes back to its reveals ----------
  await statusLineIn(page).click();
  await page.keyboard.press('Control+z');
  await page.locator('.tie').waitFor();
  assert((await status()).includes('Game over'), 'Ctrl+Z on the results takes the roll-off back there (the tie is back)');
  // 🏆 Declare co-winners is said too (then Ctrl+Z: the tie is back to settle).
  await page.getByRole('button', { name: '🏆 Declare co-winners' }).click();
  await toldOf(/Co-winners: Player 1, Player 2 & Player 3/);
  assert(true, 'screen readers hear the co-winners declared');
  await page.keyboard.press('Control+z');
  await page.locator('.tie').waitFor();
  // (The scores fixed on the results, one Ctrl+Z each, then the last Final judgment.)
  for (let i = 0; i < 5 && (await status()).includes('Game over'); i++) {
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(150);
  }
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Player reveals'));
  const judged = () => finalControlsIn(page).locator('.pl').nth(2).getByRole('button', { name: '✔ Right' }).getAttribute('aria-pressed');
  assert((await judged()) === 'false', 'a Final judgment undone from the results goes back to the reveals, that player unjudged there');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForFunction(() => document.querySelectorAll('.fj .pl')[2]?.querySelector('button[aria-pressed="true"]'));
  assert((await status()).includes('Player reveals'), 'Redo brings the judgment back in the reveals');
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Game over'));

  // ---------- Resume asks how the game is shown, and comes back covered ----------
  await page.keyboard.press('k');
  await stage('.cover').waitFor();
  // (Exit from the results keeps them as results to view, not a game to resume: go back to the reveals first.)
  await page.getByRole('button', { name: '◀ Back to final reveals' }).click();
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Keep & leave', exact: true }).click();
  await page.getByRole('button', { name: 'Resume game' }).click();
  const ask = page.locator('.mode-ask');
  await ask.waitFor();
  assert(
    (await ask.locator('.mode').count()) === 2 && (await ask.innerText()).includes('screen covered'),
    'Resume asks: single window or the audience window (and says it comes back covered)',
  );
  const [aud] = await Promise.all([page.waitForEvent('popup'), ask.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  watch(aud, 'audience');
  await aud.locator('.cover').waitFor();
  await hostPanelIn(page).locator('.cover-toggle.on').waitFor();
  assert(true, 'resumed into the audience window, the cover still on');
  await shot('host-3-resumed');

  // ---------- View results after a reload finds that audience window again (what's fixed there reaches the stream) ----------
  await statusLineIn(page).click();
  await page.keyboard.press('k');
  await aud.locator('.cover').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '🏆 Results ▶' }).click();
  await aud.locator('.end h1').waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'View results' }).click();
  await hostPanelIn(page).locator('button', { hasText: '📺 Audience ●' }).waitFor();
  await page.getByRole('button', { name: '◀ Back to final reveals' }).click();
  await aud.locator('.end h1').waitFor({ state: 'detached' });
  assert(true, 'View results after a reload re-attaches the audience window: going back to the reveals leaves the results on stream');

  // ---------- The audience window closes while 🚪 Exit asks: the question stays as it is, so a press on its way counts ----------
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  const leaving = confirmStrip(page).locator('[data-ask][data-ready]');
  await leaving.waitFor();
  await leaving.evaluate((el) => el.setAttribute('data-first-asked', ''));
  const keepBox = await leaving.getByRole('button', { name: 'Keep & leave', exact: true }).boundingBox();
  const [keepX, keepY] = [keepBox.x + keepBox.width / 2, keepBox.y + keepBox.height / 2];
  await aud.close();
  await hostPanelIn(page).locator('[data-audience-lost]').waitFor();
  const sameAsk = await confirmStrip(page).locator('[data-ask][data-first-asked][data-ready]').count();
  const underPointer = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent.trim() ?? '(no button)', [keepX, keepY]);
  // (Where the pointer already was, as a host about to press it has it.)
  await page.mouse.click(keepX, keepY);
  assert(sameAsk === 1, 'the audience window closed while Exit asks: the same question, still taking clicks (not asked afresh)');
  assertEq(underPointer, 'Keep & leave', 'and its answers stay where they were');
  await page.getByRole('region', { name: 'Game paused' }).waitFor();
  assert(true, 'a press on Keep & leave just then leaves the game, to its cover card');

  assert(!errors.length, `no page errors (${errors.join(' | ')})`);
  console.log('hosting: all passed');
} catch (e) {
  await failureShots('hosting', browser);
  throw e;
} finally {
  await browser.close();
}
