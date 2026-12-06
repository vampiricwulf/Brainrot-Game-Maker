// @ts-check
// A slides round: an introduction of several slides, in one round. The host makes it in the editor (it goes first, a
// template one too, which says so; the checklist goes to an empty slide, to a Final's missing answer, and to a
// tiebreaker ticked on but left empty), then plays through it with N (Shift+N back) and goes on to the board after the
// last slide. Then a game that ends with a Final (in one window, its notes wait for its answer to be up)
// and a long slides outro after it, in two windows: the outro's dots say "1 / 22" (they'd run off the stage), its host
// notes keep their lines, the tiebreaker's notes show; in the tiebreaker N follows the main button (the answer, then
// ↩ Back to results, which warns first with a tied player picked and no winner given), points given there settle the
// tie (the panel says so), and Ctrl+Z takes back that award there, then goes back to the Final's reveals for its last
// judgment (not out of sight), from the outro too.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  checkItem,
  flowButton,
  goOnCheck,
  mainButton,
  mainLabel,
  openGameFile,
  playWithPlayers,
  revealAnyway,
  failureShots,
  assert,
  launchChromium,
  section,
  awardRowIn,
  playerRowsIn,
  confirmStrip,
  finalControlsIn,
  hostPanelIn,
  inspectorIn,
  roundTabsIn,
  stageBoxIn,
  statusLineIn,
  toastsIn,
  boardIn,
  resultsPath,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const roundNames = async () => (await roundTabsIn(page).allInnerTexts()).map((t) => t.replace(/^\S+\s/, '').trim());

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  // A slides template goes first too, and says so (taken back after).
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Welcome and rules/ }).click();
  await toastsIn(page, { hasText: 'at the start of the game: drag its tab to move it' }).waitFor();
  assert((await roundNames())[0] === 'Introduction', 'the 📽️ Welcome and rules template goes first, and says so');
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.waitForFunction(() => document.querySelectorAll('nav > button.round-tab').length === 2);
  // With a round open, ＋ Add round offers the slides after it too (taken back after).
  await roundTabsIn(page).first().click();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: '📽️ Slides after “Jeopardy!”' }).click();
  assert(
    (await roundNames()).join('|') === 'Jeopardy!|Slides 1|Final Jeopardy!',
    `📽️ Slides after “Jeopardy!” puts it after the open round (${(await roundNames()).join(', ')})`,
  );
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.waitForFunction(() => document.querySelectorAll('nav > button.round-tab').length === 2);
  // Not after a Final: new rounds stay before it.
  await roundTabsIn(page).nth(1).click();
  await page.getByRole('button', { name: '＋ Add round' }).click();
  assert((await page.getByRole('menuitem', { name: /Slides after/ }).count()) === 0, 'with the Final open, no “📽️ Slides after” line');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Slides \(an introduction, at the start\)/ }).click();
  assert(
    (await roundNames()).join('|') === 'Introduction|Jeopardy!|Final Jeopardy!',
    `the first slides round is the introduction: it goes first (${(await roundNames()).join(', ')})`,
  );
  const text = page.locator('main [data-field="q"]');
  await text.fill('Welcome to the show');
  // With nothing selected, a double-click on its Layers row renames it: the item bar keeps its height as the first click
  // selects the text (its ✎ Edit text puts the bar's buttons on two lines here), so the row stays under the second.
  {
    const itemBar = page.locator('.itembar');
    const row = page.locator('.layers-box .row').first();
    assert((await itemBar.innerText()).includes('Nothing selected'), 'a new slides round has nothing selected');
    const h0 = (await itemBar.boundingBox()).height;
    await row.locator('.name').dblclick();
    const h1 = (await itemBar.boundingBox()).height;
    assert(
      Math.abs(h1 - h0) < 1 && (await itemBar.innerText()).includes('Welcome to the show'),
      `the item bar keeps its height as a Layers row selects its item (${h0} → ${h1} px)`,
    );
    assert((await row.getByLabel('Layer name').count()) === 1, 'so a double-click on the Layers row renames it');
    await page.keyboard.press('Escape');
    await row.getByLabel('Layer name').waitFor({ state: 'detached' });
  }
  // ＋ Add slide is the size of the buttons beside it, and the slide's toolbar has a gap above it, under the Text box.
  const sizes = await Promise.all(['＋ Add slide', '⧉ Duplicate slide'].map(async (name) => (await page.getByRole('button', { name }).boundingBox()).height));
  assert(sizes[0] === sizes[1], `＋ Add slide is as tall as ⧉ Duplicate slide (${sizes.join(', ')})`);
  const gap = await page.locator('label.quick').evaluate((l) => l.nextElementSibling.getBoundingClientRect().top - l.getBoundingClientRect().bottom);
  assert(gap >= 6, `a gap between the Text box and the slide's toolbar (${gap} px)`);
  await page.getByRole('button', { name: '＋ Add slide' }).click();
  await page.getByRole('tab', { name: 'Slide 2' }).waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('main [data-field="q"]'));
  assert(true, '＋ Add slide puts the keys in the new slide’s text');
  const added = await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(added.startsWith('Undo: Added slide 2 to round “Introduction”'), `its step names the round (${added})`);
  assert((await page.getByRole('tab', { name: /Answer/ }).count()) === 0, 'its tabs are Slide 1, Slide 2 (no Answer)');
  // The checklist's line for an empty slide opens that slide, with the focus in its text.
  await page.getByRole('tab', { name: 'Slide 1' }).click();
  await page.locator('nav .problem', { hasText: 'Introduction: slide 2 is empty' }).click();
  await page.locator('label.quick', { hasText: 'Text (slide 2 of 2)' }).waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('main [data-field="q"]'), null, { timeout: 3000 });
  assert(true, 'the checklist line for an empty slide opens that slide, with the focus in its text');
  await text.fill('Rules: be nice');
  await page.locator('main [data-field="round-notes"]').fill('Say hi to chat');
  await page.getByRole('tab', { name: 'Slide 1' }).click();
  assert((await text.inputValue()) === 'Welcome to the show', 'each slide keeps its own text');
  // Use this style elsewhere offers this round's other slides, not questions and answers it doesn't have.
  await page.locator('.canvas .hit').first().click();
  const scopes = await page.getByRole('combobox', { name: 'Which slides get this style' }).locator('option').allInnerTexts();
  assert(
    scopes[0] === 'The other slides in this round' && scopes.filter((o) => o.includes('this round')).length === 1,
    `a slides round's Use this style elsewhere offers its other slides (${scopes.join(' / ')})`,
  );
  // Everything in the whole game, from a slides round's slide, makes its text the game's clue text (then Undo: one step).
  {
    await page.getByRole('combobox', { name: 'Which slides get this style' }).selectOption('game-qa');
    await inspectorIn(page).getByRole('button', { name: 'Apply', exact: true }).click();
    const notice = page.locator('.notice').filter({ hasText: 'Style applied' });
    const said = await notice.innerText();
    assert(
      /^Style applied to \d+ slides\. It is the game's clue text now \(🎨 Theme\)/.test(said) && !said.includes('counts as edited'),
      `a slides round's slide pushed to the whole game is the game's clue text now (${said})`,
    );
    await notice.getByRole('button', { name: 'Undo' }).click();
  }
  // In a game whose only slide is this one there is nothing else to restyle, and it is the game's clue text all the same.
  {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const solo = await ctx.newPage();
    solo.on('pageerror', (e) => errors.push(`[one slide] ${e.message}`));
    solo.on('dialog', (d) => d.accept());
    await solo.goto(pathToFileURL(file).href);
    await solo.getByRole('button', { name: 'Open…' }).waitFor();
    await solo.getByRole('button', { name: '＋ Add round' }).click();
    // (In a game with no rounds yet it is plain “📽️ Slides”: nothing to go before.)
    await solo.getByRole('menuitem', { name: '📽️ Slides', exact: true }).click();
    await solo.locator('main [data-field="q"]').fill('Welcome');
    await solo.locator('.canvas .hit').first().click();
    await solo.getByRole('combobox', { name: 'Which slides get this style' }).selectOption('game-qa');
    await inspectorIn(solo).getByRole('button', { name: 'Apply', exact: true }).click();
    const said = await solo.locator('.notice').filter({ hasText: "the game's clue text now" }).innerText();
    assert(
      said.startsWith("It is the game's clue text now (🎨 Theme)") && !said.includes('There are no other slides'),
      `with no other slide, Everything in the whole game still makes it the game's clue text (${said})`,
    );
    const lookLine = solo.locator('[data-k="clueLook"]');
    await solo.getByRole('button', { name: '🎨 Theme' }).click();
    await lookLine.waitFor();
    assert(!(await lookLine.innerText()).startsWith('Look: each clue’s own'), `and the Theme page says its look (${await lookLine.innerText()})`);
    await solo.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
    await solo.getByRole('button', { name: '🎨 Theme' }).click();
    await lookLine.waitFor();
    assert((await lookLine.innerText()).startsWith('Look: each clue’s own'), 'one Undo puts the theme’s clue text back');
    await ctx.close();
  }
  // A round name left empty: the box and the clue editor show the name it plays under, as its tab does.
  const nameBox = page.locator('main [data-round-name]');
  await nameBox.fill('');
  assert(
    (await nameBox.getAttribute('placeholder')) === 'Round 1' && (await roundNames())[0] === 'Round 1',
    `an empty name's box suggests “Round 1”, its tab's name (${await nameBox.getAttribute('placeholder')})`,
  );
  await nameBox.fill('Introduction');
  await roundTabsIn(page).nth(1).click();
  await nameBox.fill('');
  await page.locator('.tile').first().click();
  const clueHead = await page.getByRole('dialog', { name: 'Edit clue' }).locator('header .hint').first().innerText();
  assert(clueHead === 'Round 2 · Category 1', `the clue editor names it as its tab does (${clueHead})`);
  await page.keyboard.press('Escape');
  await nameBox.fill('Jeopardy!');
  await roundTabsIn(page, { hasText: 'Introduction' }).click();
  // 🎨 Theme opened from here previews the board (its looks are most of the page), not this round's slide.
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  const boardShown = await boardIn(page.locator('.preview'))
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  assert(boardShown, '🎨 Theme opened from a Slides round previews the first board');
  // A Final's line goes to the side with nothing on it (here its answer), from another round.
  await roundTabsIn(page, { hasText: 'Final' }).click();
  await page.locator('main [data-field="q"]').fill('The final question');
  await roundTabsIn(page, { hasText: 'Introduction' }).click();
  await page.locator('nav .problem', { hasText: 'Final Jeopardy! has no answer' }).click();
  await page.getByRole('tab', { name: /^Answer slide/, selected: true }).waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('main [data-field="a"]'), null, { timeout: 3000 });
  assert(true, "a Final's line for its missing answer opens its Answer side, with the focus in the Answer box");
  // A tiebreaker ticked on but not finished is on the checklist too (a tie would put its blank slide on stream), in one
  // line as a round's problems are, naming both; its line opens the empty side's box.
  await page.getByRole('button', { name: 'Add tiebreaker (optional)' }).click();
  await page.getByLabel('Include a tiebreaker clue').check();
  await page.locator('nav .problem', { hasText: 'Tiebreaker: no question, no answer' }).waitFor();
  assert(
    (await page.locator('nav .problem', { hasText: /tiebreaker/i }).count()) === 1,
    'an empty tiebreaker is one checklist line, “Tiebreaker: no question, no answer”',
  );
  await page.locator('main [data-field="q"]').fill('How many toilets?');
  await roundTabsIn(page, { hasText: 'Introduction' }).click();
  await page.locator('nav .problem', { hasText: 'The tiebreaker has no answer' }).click();
  await page.waitForFunction(() => document.activeElement?.matches('main [data-field="a"]'), null, { timeout: 3000 });
  assert(true, 'a tiebreaker ticked on but left empty is on the checklist, and its line opens the box to fill in');

  // ---------- Playing it ----------
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  const stage = stageBoxIn(page);
  await stage.locator('[data-slide="1"]').getByText('Welcome to the show').waitFor();
  await page.locator('[data-slidepos]').getByText('Slide 1 of 2').waitFor();
  assert(true, 'the game starts on its first slide (no title card), and the panel says "Slide 1 of 2"');
  await flowButton(page, 'pager', 'Next slide ▶').waitFor();
  assert((await statusLineIn(page).locator('.notes').innerText()) === '📝 Say hi to chat', 'one window: the round’s host notes show in the panel');
  // The keys are on Next slide ▶: Enter there does what it says, as N does.
  await page.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  await page.keyboard.press('Enter');
  await stage.locator('[data-slide="2"]').getByText('Rules: be nice').waitFor();
  assert(
    (await page.locator('[data-slide-pips]').getAttribute('aria-label')) === 'Slide 2 of 2',
    'Enter on Next slide ▶ (the keys on it) shows the next slide (the dots say where it is)',
  );
  await page.keyboard.press('Shift+N');
  await stage.locator('[data-slide="1"]').waitFor();
  // H, H: the keys come back to a button the app picked (a slides round's status line has no ⏱️ Start; with its players'
  // row, a player's chip). Space and Enter there start nothing: no slide goes on, no countdown starts.
  await page.keyboard.press('h');
  await hostPanelIn(page).waitFor({ state: 'detached' });
  await page.keyboard.press('h');
  await page.waitForFunction(() => !!document.activeElement?.matches('.panel button'));
  const keysOn = await page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press(' ');
  await page.keyboard.press('Enter');
  // (Keys are handled as they're pressed: what they did is on the page by the next frame.)
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert(
    (await stage.locator('.timer').count()) === 0 && (await page.locator('[data-slidepos]').innerText()) === 'Slide 1 of 2',
    `after H, H (the keys on “${keysOn}”), Space and Enter start nothing and the slide stays`,
  );
  await page.keyboard.press('n');
  await stage.locator('[data-slide="2"]').waitFor();
  assert(true, 'N the next, Shift+N the one before');
  await flowButton(page, 'pager', '◀ Slide').click();
  await stage.locator('[data-slide="1"]').waitFor();
  await stage.locator('[data-slide="1"]').click();
  await stage.locator('[data-slide="2"]').waitFor();
  assert(true, 'and with the mouse: ◀ Slide, and a click on the stage for the next');
  // A slides round gives points (a debate, a drawing contest): the players' row is there and the Amount row stays folded
  // until a number is pressed; then the points typed and Enter give them, with a pop on stream as on the board, and the
  // stage keeps its size (one window, 1280×720).
  await page.setViewportSize({ width: 1280, height: 720 });
  const stageH = () => stage.locator('.stage').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  await page.waitForTimeout(300);
  const slideH = await stageH();
  assert(
    (await playerRowsIn(page).count()) === 2 && (await awardRowIn(page).count()) === 0,
    'a slides round: the players’ row shows, the Amount row folded (a rules slide stays clean)',
  );
  await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  await page.keyboard.press('1');
  await awardRowIn(page).waitFor();
  await awardRowIn(page).locator('input').fill('300');
  await awardRowIn(page).locator('input').press('Enter');
  await playerRowsIn(page).nth(0).locator('.score', { hasText: '$300' }).waitFor();
  await stage.locator('.pop', { hasText: '$300' }).first().waitFor();
  assert(
    (await stageH()) === slideH && (await stage.locator('[data-slide="2"]').count()) === 1,
    `1, then 300 and Enter, gives player 1 $300 with a pop on stream, the slide and the stage’s size as they were (${slideH} → ${await stageH()} px)`,
  );
  // On the round's last slide, with the keys on the blue button (Next: … ▶, left there or Tabbed to), a player picked
  // and the points waiting: Enter gives them, as anywhere, never the "click to go on" hint nor a press of the button.
  const blue = mainButton(page);
  assert((await blue.innerText()).startsWith('Next: '), 'the round’s last slide: the blue button is Next: … ▶');
  await blue.focus();
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await playerRowsIn(page).nth(0).locator('.score', { hasText: '$600' }).waitFor();
  assert((await stage.locator('[data-slide="2"]').count()) === 1, '1, Enter with the keys left on the blue button gives the points again; the slide stays');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert(await page.evaluate(() => !!document.activeElement?.matches('[data-next]')), 'Tab, Shift+Tab: the keys on the blue button');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await playerRowsIn(page).nth(0).locator('.score', { hasText: '$900' }).waitFor();
  assert((await stage.locator('[data-slide="2"]').count()) === 1, '…and with the blue button Tabbed to, the round not left');
  // (Taken back, and nobody picked: the rest goes on as before.)
  await statusLineIn(page).click({ position: { x: 4, y: 4 } });
  for (const was of ['$600', '$300', '$0']) {
    await page.keyboard.press('Control+z');
    await playerRowsIn(page).nth(0).locator('.score', { hasText: was }).waitFor();
  }
  if (await awardRowIn(page).count()) await page.keyboard.press('1');
  await awardRowIn(page).waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 1400, height: 900 });
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/slides-host.png` });
  await page
    .getByRole('button', { name: /^Next: .+ ▶$/ })
    .first()
    .waitFor();
  assert(true, 'on the last slide the main button is Next: <round> ▶');
  // Go to round with the keyboard: on a closed list ↓ and ↑ only move it, the keys staying there and nothing asked (a
  // round further on can be reached), the status line saying what Enter does; a round's first letter goes to it (its
  // name comes first, its sign after); Esc puts it back on this round. Enter asks first (a round played out goes on at
  // once only when picked with the mouse); Keep playing gives the keys back to the list, on this round again.
  const goTo = page.getByRole('combobox', { name: 'Go to round' });
  const strip = confirmStrip(page);
  const onRound = () => goTo.evaluate((s) => /** @type {HTMLSelectElement} */ (s).selectedOptions[0]?.textContent.trim());
  const keysOnList = () => page.evaluate(() => !!document.activeElement?.matches('select[aria-label="Go to round"]'));
  await goTo.focus();
  await page.keyboard.press('ArrowDown');
  await toastsIn(page, { hasText: 'Enter: go to Jeopardy! (it asks first) · Esc: stay' }).waitFor();
  assert(
    (await strip.count()) === 0 && (await keysOnList()) && (await onRound()).startsWith('Jeopardy!') && (await stage.locator('[data-slide="2"]').count()) === 1,
    `↓ on Go to round only moves the list (“${await onRound()}”): nothing asked, the keys still there, the round where it was; the status line says Enter goes there`,
  );
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() =>
    /** @type {HTMLSelectElement | null} */ (document.querySelector('select[aria-label="Go to round"]'))?.selectedOptions[0]?.textContent.startsWith(
      'Final Jeopardy!',
    ),
  );
  assert((await strip.count()) === 0 && (await keysOnList()), '↓ again reaches the round after it (Final Jeopardy!), still asking nothing');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() =>
    /** @type {HTMLSelectElement | null} */ (document.querySelector('select[aria-label="Go to round"]'))?.selectedOptions[0]?.textContent.startsWith(
      'Introduction',
    ),
  );
  assert((await strip.count()) === 0 && (await keysOnList()), 'Esc puts the list back on this round');
  await page.keyboard.press('j');
  await page.waitForFunction(() =>
    /** @type {HTMLSelectElement | null} */ (document.querySelector('select[aria-label="Go to round"]'))?.selectedOptions[0]?.textContent.startsWith(
      'Jeopardy!',
    ),
  );
  assert((await strip.count()) === 0, `typing J goes to Jeopardy! in the list (its options: ${(await goTo.locator('option').allInnerTexts()).join(' | ')})`);
  await page.keyboard.press('Enter');
  await strip.getByText('Leave Introduction for Jeopardy!?').waitFor();
  await toastsIn(page, { hasText: 'Enter: go to' }).waitFor({ state: 'detached' });
  assert((await stage.locator('[data-slide="2"]').count()) === 1, 'Enter on it asks before leaving the round (it doesn’t jump), its hint put away');
  await page.waitForFunction(() => document.activeElement?.closest('.panel .confirm') && document.activeElement.textContent?.trim() === 'Keep playing');
  await page.keyboard.press('Enter');
  await strip.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.matches('select[aria-label="Go to round"]'));
  assert((await goTo.locator('option:checked').innerText()).includes('Introduction'), 'Keep playing puts the keys back on Go to round, on this round');
  // (Leaving the list with a round only moved to: nothing happens, it shows this round again.)
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() =>
    /** @type {HTMLSelectElement | null} */ (document.querySelector('select[aria-label="Go to round"]'))?.selectedOptions[0]?.textContent.startsWith(
      'Introduction',
    ),
  );
  assert(
    (await strip.count()) === 0 && (await stage.locator('[data-slide="2"]').count()) === 1,
    'Tab away from a round only moved to in the list: nothing asked, the list back on this round',
  );
  // (Not in the first moments of a round: a double-click's second half doesn't jump ahead.)
  await page.waitForTimeout(500);
  // A click on the stage on the last slide says so first (leaving the round is on stream), in the status line; the next
  // click goes on.
  await stage.locator('[data-slide="2"]').click();
  const note = statusLineIn(page).locator('[data-click-note]');
  await note.filter({ hasText: /Last slide: click again \(or Next: .+ ▶\) to go on/ }).waitFor();
  assert(
    (await stage.locator('[data-slide="2"]').count()) === 1,
    'on the last slide a click on the stage says “Last slide: click again (or Next: … ▶) to go on”, and the slide stays',
  );
  // (A double-click is one click: the second click counts a moment after the first.)
  await page.waitForTimeout(700);
  await stage.locator('[data-slide="2"]').click();
  await boardIn(stage).or(stage.locator('.round-name')).first().waitFor();
  assert(true, 'and the next click goes on to the board');

  // ---------- A Final, then a slides outro, then the tiebreaker ----------
  section('A Final with a slides outro after it, and the tiebreaker');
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
  const slide = (id, t) => ({ background: { color: '#0a1a6b' }, elements: [textEl(id, t)] });
  const outro = Array.from({ length: 22 }, (_, i) => slide(`o${i}`, `Thanks ${i + 1}`));
  const game = {
    id: 'g_outro',
    version: 2,
    title: 'Outro Night',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 15,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 8,
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i], startScore: 500 })),
    rounds: [
      {
        id: 'r_final',
        name: 'Final Jeopardy!',
        mode: 'final',
        category: 'Memes',
        questionSlide: slide('fq', 'The final question'),
        answerSlide: slide('fa', 'The final answer'),
        timerSeconds: 30,
        allowNonPositive: true,
        hostNotes: 'Accept Abe Lincoln too',
      },
      {
        id: 'r_outro',
        name: 'Outro',
        mode: 'slides',
        questionSlide: outro[0],
        extraSlides: outro.slice(1).map((sl, i) => ({ id: `ox${i}`, ...sl })),
        hostNotes: 'Thank the sponsors\nPlug the next stream',
      },
    ],
    media: [],
    audio: {},
    theme: {},
    wheels: [],
    dice: [],
    statFields: [],
    items: [],
    tiebreaker: { questionSlide: slide('tq', 'How many toilets?'), answerSlide: slide('ta', 'Forty-two'), hostNotes: 'Closest without going over wins' },
  };
  const gameFile = resultsPath('slidesround-outro.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const p2 = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  p2.on('dialog', (d) => d.accept());
  await p2.goto(pathToFileURL(file).href);
  await openGameFile(p2, gameFile);
  await p2.getByText(/^Opened “/).waitFor();
  await p2.getByRole('button', { name: '▶ Play' }).click();
  await p2.getByRole('button', { name: 'Start game ▶' }).click();
  await finalControlsIn(p2).locator('.wagers input[data-wager]').first().waitFor();
  const wagers = finalControlsIn(p2).locator('.wagers input[data-wager]');
  for (let i = 0; i < 2; i++) await wagers.nth(i).fill('100');
  const press = async (label) => {
    await p2.waitForFunction(
      (l) =>
        document.querySelector('.panel [data-next]')?.textContent?.startsWith(l) &&
        !(/** @type {HTMLButtonElement | null} */ (document.querySelector('.panel [data-next]'))?.disabled),
      label,
    );
    await mainButton(p2).click();
  };
  // One window: the Final's notes (they may give its answer away) stay off the panel on stream while the players write.
  await press('Show question ▶');
  await statusLineIn(p2, { hasText: 'Question on screen' }).waitFor();
  {
    const notes = statusLineIn(p2).locator('.notes');
    assert(
      (await notes.count()) === 1 &&
        (await notes.getAttribute('data-notes-peek')) !== null &&
        !(await hostPanelIn(p2).evaluate((el) => el.outerHTML)).includes('Abe Lincoln'),
      'one window: the Final’s host notes stay off the panel while its question is up (a 📝 🫣 Peek instead)',
    );
  }
  await press('👁 Reveal answer');
  // (Its think clock still running: it asks first.)
  await revealAnyway(p2);
  await statusLineIn(p2).locator('.notes', { hasText: '📝 Accept Abe Lincoln too' }).waitFor();
  assert(true, '…and show there once its answer is up');
  // Two windows: the host's info column (the notes) is up.
  const [aud] = await Promise.all([p2.waitForEvent('popup'), p2.getByRole('button', { name: '📺 Audience', exact: true }).click()]);
  aud.on('pageerror', (e) => errors.push('[audience] ' + e.message));
  await p2.locator('.info').waitFor();
  await press('Start player reveals ▶');
  // Both right: $600 each, a tie for first.
  for (let i = 0; i < 2; i++) await finalControlsIn(p2).locator('.pl').nth(i).getByRole('button', { name: '✔ Right' }).click();
  await p2.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Next: Outro ▶'));
  await mainButton(p2).click();
  const s2 = stageBoxIn(p2);
  await s2.locator('[data-slide="1"]').getByText('Thanks 1').waitFor();
  const pips = aud.locator('[data-slide-pips]');
  await pips.waitFor();
  const [pipBox, audWidth] = [await pips.boundingBox(), await aud.evaluate(() => window.innerWidth)];
  assert(
    (await pips.innerText()).trim() === '1 / 22' &&
      (await pips.getAttribute('aria-label')) === 'Slide 1 of 22' &&
      pipBox.x >= 0 &&
      pipBox.x + pipBox.width <= audWidth,
    `a 22-slide outro: its dots say “1 / 22” and stay on the stage (${Math.round(pipBox.x)}–${Math.round(pipBox.x + pipBox.width)} of ${audWidth}px)`,
  );
  assert(
    (await p2.locator('.info .notes').innerText()) === 'Thank the sponsors\nPlug the next stream',
    'its host notes keep their lines in the host’s info column',
  );
  // A held N is one press: down, a repeat, up, then N once more is slide 3 (not 4 or further).
  await p2.keyboard.down('n');
  await p2.keyboard.down('n');
  await p2.keyboard.up('n');
  await s2.locator('[data-slide="2"]').waitFor();
  await p2.keyboard.press('n');
  await p2.locator('[data-slidepos]', { hasText: 'Slide 3 of 22' }).waitFor();
  assert(!(await s2.locator('[data-slide="4"]').count()), 'a held N shows one slide (its repeats do nothing)');
  for (let k = 4; k <= 22; k++) {
    await p2.keyboard.press('n');
    await s2.locator(`[data-slide="${k}"]`).waitFor();
  }
  await p2.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('🏆 Results ▶'));
  // (Not in the first moments of a round: see the Go to round guard.)
  await p2.waitForTimeout(450);
  // Only a click leaves a round: on the last slide N only says to click the blue button, and the slide stays.
  await p2.keyboard.press('n');
  await toastsIn(p2).filter({ hasText: 'Last slide: click 🏆 Results ▶ to go on' }).waitFor();
  assert(
    (await s2.locator('[data-slide="22"]').count()) === 1 && (await mainButton(p2).locator('kbd').count()) === 0,
    'N on a slides round’s last slide says “Last slide: click 🏆 Results ▶ to go on”, the slide stays, and the blue button has no N on it',
  );
  // Enter with the keys on the blue button says so too (never the browser's own press of the button).
  await mainButton(p2).focus();
  await p2.keyboard.press('Enter');
  await p2.waitForTimeout(300);
  assert(
    (await s2.locator('[data-slide="22"]').count()) === 1 && (await statusLineIn(p2, { hasText: 'Game over' }).count()) === 0,
    'Enter on the focused blue button on the last slide doesn’t leave the round',
  );
  // Space on it with the keys there but not Tabbed to (a mouse click left them there) is the slide's media, as anywhere:
  // never a press of a button nobody chose.
  await p2.keyboard.press(' ');
  await p2.waitForTimeout(300);
  assert(
    (await s2.locator('[data-slide="22"]').count()) === 1 && (await statusLineIn(p2, { hasText: 'Game over' }).count()) === 0,
    'Space on the blue button the keys were left on (not Tabbed to) doesn’t leave the round',
  );
  // Tabbed to, Space on it is the keyboard's click: on to the results.
  await p2.keyboard.press('Tab');
  await p2.keyboard.press('Shift+Tab');
  assert(await p2.evaluate(() => !!document.activeElement?.matches('[data-next]')), 'Tab, Shift+Tab: the keys back on the blue button');
  await p2.keyboard.press(' ');
  await statusLineIn(p2, { hasText: 'Game over' }).waitFor();
  assert(true, 'Space on the blue button Tabbed to (a click) goes on to the results');
  // A tie for first: no blue button, every way to settle it in the tie box, ❓ Tiebreaker clue first.
  const tbClue = hostPanelIn(p2).locator('[data-tie]').getByRole('button', { name: '❓ Tiebreaker clue' });
  assert((await mainButton(p2).count()) === 0 && (await tbClue.isEnabled()), 'a tie for first: no blue button; ❓ Tiebreaker clue is in the tie box');
  await tbClue.click();
  await statusLineIn(p2, { hasText: 'Who won the tiebreaker? Click their 🏆, or press their number then Enter' }).waitFor();
  // Who won? the tied players only, one 🏆 each; the Amount row folded behind ± Points….
  const tbWho = await hostPanelIn(p2).locator('[data-tb-who] button').allInnerTexts();
  assert(
    tbWho.join() === '🏆 Ann,🏆 Bob' && (await awardRowIn(p2).count()) === 0 && (await p2.getByRole('button', { name: '± Points…' }).count()) === 1,
    `the tiebreaker asks who won, the tied players only (${tbWho.join(' | ')}), its Amount row folded behind ± Points…`,
  );
  assert((await p2.locator('.info .notes').innerText()) === 'Closest without going over wins', 'the tiebreaker’s host notes show in the info column');
  // N: the answer, then ↩ Back to results (its key on it).
  assert((await mainLabel(p2)) === '👁 Reveal answer', 'its one question slide up: 👁 Reveal answer is the main button');
  await p2.keyboard.press('n');
  await s2.locator('[data-slide="answer"]').getByText('Forty-two').waitFor();
  await p2.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('↩ Back to results'));
  assert((await mainButton(p2).locator('kbd').innerText()) === 'N', 'N reveals the answer, then ↩ Back to results is the main button, with N on it');
  // A click on its answer goes back to the results as the blue button does, through the check: nobody has won it yet,
  // so it asks (🏆 each tied player); Not yet leaves the tiebreaker up.
  await p2.waitForTimeout(500);
  await s2.locator('[data-slide="answer"]').click();
  await checkItem(p2, 'tie').waitFor();
  assert(
    (await goOnCheck(p2).locator('[data-quick]').count()) === 2 && (await statusLineIn(p2).locator('b').innerText()) === 'Tiebreaker',
    'a click on the tiebreaker’s answer asks first, as ↩ Back to results does: 🏆 each tied player',
  );
  await goOnCheck(p2, { ready: true }).waitFor();
  await p2.keyboard.press('Escape');
  await goOnCheck(p2).waitFor({ state: 'detached' });
  // A tied player picked (1) and no winner given: N asks first, in the check (🏆 each tied player, Ann's taking Enter
  // since she's picked), and the tiebreaker stays up; N again (after its first moment) goes back to the results, tied.
  await p2.keyboard.press('1');
  await hostPanelIn(p2).locator('.p.on[data-player-id="p1"]').waitFor();
  await p2.keyboard.press('n');
  await checkItem(p2, 'tie').waitFor();
  const tieQuick = await goOnCheck(p2)
    .locator('[data-quick]')
    .evaluateAll((bs) => bs.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  assert(
    JSON.stringify(tieQuick) === JSON.stringify(['🏆 Ann won ▶ results⏎', '🏆 Bob won ▶ results']) &&
      (await statusLineIn(p2).locator('b').innerText()) === 'Tiebreaker',
    `N with nobody its winner asks first: 🏆 each tied player, Ann's (picked) taking Enter; the tiebreaker stays up (${tieQuick.join(' | ')})`,
  );
  await goOnCheck(p2, { ready: true }).waitFor();
  await p2.keyboard.press('n');
  await statusLineIn(p2, { hasText: 'Game over' }).waitFor();
  assert((await goOnCheck(p2).count()) === 0, 'and N again goes back to the results, still tied');
  await tbClue.click();
  await statusLineIn(p2, { hasText: 'Who won the tiebreaker?' }).waitFor();
  // Points given in the tiebreaker settle it (± Points…, then the amount): the panel says so.
  await statusLineIn(p2).click();
  await p2.keyboard.press('1');
  await p2.getByRole('button', { name: '± Points…' }).click();
  await awardRowIn(p2).getByLabel('Amount').fill('100');
  await awardRowIn(p2).getByLabel('Amount').press('Enter');
  await statusLineIn(p2, { hasText: 'Nobody is tied for first any more: ↩ Back to results' }).waitFor();
  assert(true, '$100 to Ann in the tiebreaker: “Nobody is tied for first any more”');
  // Ctrl+Z takes that back there (the tiebreaker stays up), then the Final's last judgment goes back to its reveals,
  // past the outro after it.
  await statusLineIn(p2).click();
  await p2.keyboard.press('Control+z');
  await statusLineIn(p2, { hasText: 'Who won the tiebreaker?' }).waitFor();
  assert(
    (await aud.locator('[data-slide="1"]').innerText()).includes('How many toilets?'),
    'Ctrl+Z takes back the tiebreaker’s points there (it stays on stream)',
  );
  await p2.keyboard.press('Control+z');
  await statusLineIn(p2, { hasText: 'Player reveals' }).waitFor();
  // (The audience window follows a moment later.)
  await aud.locator('.final-label', { hasText: 'TIEBREAKER' }).waitFor({ state: 'detached' });
  const right = (i) => finalControlsIn(p2).locator('.pl').nth(i).getByRole('button', { name: '✔ Right' }).getAttribute('aria-pressed');
  assert(
    (await right(0)) === 'true' && (await right(1)) === 'false',
    'then Ctrl+Z goes back to the Final’s reveals (an outro after it), its last judgment taken back there; the tiebreaker is off stream',
  );
  // The same from the outro itself: Bob judged again, on to the outro, and Ctrl+Z there goes back to the Final's reveals
  // (not taking his judgment back out of sight).
  await finalControlsIn(p2).locator('.pl').nth(1).getByRole('button', { name: '✔ Right' }).click();
  await p2.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Next: Outro ▶'));
  await mainButton(p2).click();
  await s2.locator('[data-slide="1"]').getByText('Thanks 1').waitFor();
  await statusLineIn(p2).click();
  await p2.keyboard.press('Control+z');
  await statusLineIn(p2, { hasText: 'Player reveals' }).waitFor();
  await aud.locator('[data-slide="1"]', { hasText: 'Thanks 1' }).waitFor({ state: 'detached' });
  assert(
    (await right(0)) === 'true' && (await right(1)) === 'false',
    'Ctrl+Z on the outro goes back to the Final’s reveals, its last judgment taken back there',
  );

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Slides round E2E passed.');
} catch (e) {
  await failureShots('slidesround', browser);
  throw e;
} finally {
  await browser.close();
}
