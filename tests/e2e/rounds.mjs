// Round modes: a game is a list of rounds and each picks a mode. Final Jeopardy is a round like any other (it can
// go in the middle), rounds can be reordered, duplicated and deleted, and games saved before modes still open.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  anyway,
  checkItem,
  goOnCheck,
  macClicks,
  mainButton,
  noDailyDoubles,
  openGameFile,
  openMenu,
  playWithPlayers,
  leaveAnswer,
  confirmStrip,
  revealAnyway,
  failureShots,
  assert,
  launchChromium,
  boardIn,
  boardTilesIn,
  finalControlsIn,
  hostPanelIn,
  playerRowsIn,
  setRoundRule,
  roundTabsIn,
  stageBoxIn,
  statusLineIn,
  toastsIn,
  until,
  inspectorIn,
  resultsPath,
  editorReady,
  mainLabel,
  roundNavIn,
  startNewGame,
  sleep,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const nav = () => page.locator('nav > button, nav .add > button').allInnerTexts();
const roundNames = async () => (await roundTabsIn(page).allInnerTexts()).map((t) => t.replace(/^\S+\s/, '').trim());

try {
  await page.goto(pathToFileURL(file).href);
  await page.getByRole('button', { name: 'Open…' }).waitFor();
  assert((await roundNames()).length === 0, 'a new game has no rounds');
  assert(await page.locator('.first-round').isVisible(), 'the editor opens on "Add your first round"');
  // (A new game's "Untitled Game" isn't a name: the tab says the app alone.)
  assert((await page.title()) === 'Brainrot Games Maker', `an untitled game's tab says “Brainrot Games Maker” alone (${await page.title()})`);
  // With no rounds ▶ Play and 👥 Players & rules ▶ look quiet (aria-disabled, the reason in the tooltip), not greyed: a
  // click says to add one, the keys on ✨ Try a sample game. (A mouse's click goes through: Playwright's waits for
  // aria-disabled to go, hence force.)
  const playBtn = page.getByRole('button', { name: '▶ Play' });
  const playersBtn = page.locator('nav [data-nav="players"]');
  const quiet = async (b) =>
    (await b.getAttribute('aria-disabled')) === 'true' && (await b.isEnabled()) === false && (await b.evaluate((e) => +getComputedStyle(e).opacity)) < 1;
  assert((await quiet(playBtn)) && (await quiet(playersBtn)), 'with no rounds ▶ Play and 👥 Players & rules ▶ look quiet (aria-disabled, dimmed)');
  assert(
    (await playBtn.getAttribute('title')).startsWith('Add a round first') && (await playersBtn.getAttribute('title')).startsWith('Add a round first'),
    'their tooltips say to add a round first',
  );
  await playBtn.click({ force: true });
  await toastsIn(page, { hasText: 'Add a round first' }).waitFor();
  await page.waitForFunction(() => !!document.activeElement?.matches('.first-round .sample'));
  assert(await page.locator('.first-round').isVisible(), '▶ Play with no rounds says “Add a round first”, the keys on ✨ Try a sample game');
  await playersBtn.focus();
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: 'That’s on the ▶ Play screen: add a round first' }).waitFor();
  await page.waitForFunction(() => !!document.activeElement?.matches('.first-round .sample'));
  assert(true, '👥 Players & rules ▶ (from the keys) says so too, the keys on ✨ Try a sample game');
  assert((await page.locator('.first-round .mode').count()) === 5, 'every mode can be the first round');
  await page
    .locator('.first-round')
    .getByRole('button', { name: /Jeopardy board/ })
    .click();
  assert(
    (await playBtn.getAttribute('aria-disabled')) === null && (await playersBtn.getAttribute('aria-disabled')) === null,
    'with a round they are plain buttons again',
  );
  // (Its first tile is played below as a plain clue: no Daily Double may land on it at random when the game starts.)
  await noDailyDoubles(page);
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
  assert((await roundNames()).join('|') === 'Jeopardy!|Final Jeopardy!', `the host adds a board and a Final (${(await roundNames()).join(', ')})`);

  // Add a board round: it goes before the Final, so the Final stays last.
  await page.getByRole('button', { name: '＋ Add round' }).click();
  const menu = page.getByRole('menu');
  assert((await menu.getByRole('menuitem').allInnerTexts()).join('|').includes('Jeopardy board'), 'Add round asks for the mode');
  await menu.getByRole('menuitem', { name: /Jeopardy board/ }).click();
  assert((await roundNames()).join('|') === 'Jeopardy!|Double Jeopardy!|Final Jeopardy!', 'a new board round goes before the Final');
  // A second Final, then moved into the middle of the game.
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: /Final Jeopardy/ }).click();
  assert((await roundNames()).at(-1) === 'Final round 2', 'a second Final gets its own name');
  await page.locator('.grid input[data-round-name]').fill('Midgame Wager');
  // TV rule for this one: players with $0 sit it out.
  await setRoundRule(page, '[data-round-nonpositive]', 'sit');
  // Answers on paper for this one: a step named so (↶ Undo says it), and Ctrl+Z ticks it again.
  const typed = page.getByLabel('✍ Players type their answers on their phones');
  const finalMust = page.getByLabel('🚫 No Pass (everyone must play)');
  assert(
    (await finalMust.isChecked()) && (await finalMust.isDisabled()),
    'the Final shows 🚫 No Pass (everyone must play) ticked and fixed (everyone in it plays)',
  );
  // (BOARD-9: with no choices, nothing of them shows unticked; with some, they stay in sight, dimmed and out of reach.)
  await typed.uncheck();
  assert(
    (await page.locator('[data-choices-off]').count()) === 0 && (await page.getByRole('button', { name: '＋ Multiple choice' }).count()) === 0,
    'unticked with no choices: no ＋ Multiple choice, nothing dimmed',
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('input[data-final-typed]')?.checked === true);
  await page.getByRole('button', { name: '＋ Multiple choice' }).click();
  await page.getByRole('textbox', { name: 'Choice A', exact: true }).fill('Crisps');
  await typed.uncheck();
  const undoTitle = await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(
    undoTitle === 'Undo: Midgame Wager: players answer out loud or on paper (Ctrl+Z)',
    `unticking “✍ Players type their answers on their phones” is a step with its own name (${undoTitle})`,
  );
  const off = page.locator('[data-choices-off]');
  const offState = await off.evaluate((el) => ({
    note: el.querySelector('.hint')?.textContent?.trim(),
    inert: !!el.querySelector('[inert]'),
    dim: +getComputedStyle(el.querySelector('[inert]')).opacity,
    a: el.querySelector('[data-field="choice-0"]')?.value,
  }));
  assert(
    offState.note === 'Off while players don’t type their answers: tick ✍ above to use these choices (they’re kept).' &&
      offState.inert &&
      offState.dim < 1 &&
      offState.a === 'Crisps',
    `unticked, the choices stay in sight, dimmed and out of reach, with a line that says why (${JSON.stringify(offState)})`,
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('input[data-final-typed]')?.checked === true);
  assert(
    (await off.count()) === 0 && (await page.getByRole('textbox', { name: 'Choice A', exact: true }).inputValue()) === 'Crisps',
    'Ctrl+Z: it is ticked again, its choices back in reach',
  );
  await page.getByRole('button', { name: 'Take the choices off' }).click();
  // BOARD-8: with the answer written (one short line), ＋ Multiple choice starts A as the answer, marked ✔ Right, the
  // keys in B, and a note that says so; ↶ Undo takes the choices off again.
  await page.locator('[data-field="a"]').fill('Crisps');
  await page.getByRole('button', { name: '＋ Multiple choice' }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Choice B');
  await page
    .locator('.history-notice', { hasText: 'Added multiple choice to Midgame Wager: A is the answer, marked right' })
    .or(toastsIn(page, { hasText: 'Added multiple choice to Midgame Wager: A is the answer, marked right' }))
    .waitFor();
  const firstRow = page.locator('[data-choice-row]').first();
  assert(
    (await page.getByRole('textbox', { name: 'Choice A', exact: true }).inputValue()) === 'Crisps' &&
      (await firstRow.locator('button[aria-pressed="true"]').count()) === 1 &&
      (await page.locator('[data-choice-row] button[aria-pressed="true"]').count()) === 1 &&
      (await page.getByRole('textbox', { name: 'Choice B', exact: true }).inputValue()) === '',
    '＋ Multiple choice with the answer written: A is the answer, marked ✔ Right, the keys in B, and a note says so',
  );
  await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await page.getByRole('button', { name: '＋ Multiple choice' }).waitFor();
  await page.locator('[data-field="a"]').fill('');
  await page.getByLabel('Category').fill('Snacks');
  await page.getByRole('button', { name: '▲ Move round up' }).click();
  await page.getByRole('button', { name: '▲ Move round up' }).click();
  assert(
    (await roundNames()).join('|') === 'Jeopardy!|Midgame Wager|Double Jeopardy!|Final Jeopardy!',
    'rounds can be moved (a Final in the middle of the game)',
  );
  assert(
    (await page.locator('.ra .mode-chip').innerText()).includes('Final Jeopardy') && (await page.locator('.ra').innerText()).includes('Round 2 of 4'),
    'the round bar shows the mode and position',
  );
  await page.locator('.se .canvas .hit').first().click();
  await inspectorIn(page.locator('.se')).locator('textarea').fill('Best chip flavor?');
  // Duplicate and delete.
  await page.getByRole('button', { name: '⧉ Duplicate round' }).click();
  assert(
    (await roundNames()).join('|') === 'Jeopardy!|Midgame Wager|Midgame Wager (copy)|Double Jeopardy!|Final Jeopardy!',
    'Duplicate puts a copy right after the round',
  );
  await page.getByRole('button', { name: 'Delete round' }).click();
  assert((await roundNames()).length === 4, 'Delete round removes it (after asking)');
  // Undoing a duplicate shows the original again, and its tab keeps the focus (the copy's tab is gone).
  const roundTab = (name) => roundTabsIn(page, { hasText: new RegExp(`${name}$`) });
  const activeTab = () => page.locator('nav > button.round-tab.active').innerText();
  const tabFocused = (name) => roundTab(name).evaluate((e) => e === document.activeElement);
  await roundTab('Midgame Wager').click();
  await page.keyboard.press('Control+d');
  assert(
    (await activeTab()).endsWith('Midgame Wager (copy)') && (await tabFocused('Midgame Wager \\(copy\\)')),
    'Ctrl+D on a round’s tab shows the copy, its tab in focus',
  );
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  assert(
    (await roundNames()).length === 4 && (await activeTab()).endsWith('Midgame Wager') && (await tabFocused('Midgame Wager')),
    'undoing it shows the original, its tab in focus',
  );
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(100);
  assert((await activeTab()).endsWith('Midgame Wager (copy)'), 'redoing it shows the copy again');
  await page.keyboard.press('Control+z');
  // The tabs are a vertical list: their menu moves a round up or down.
  await roundTab('Midgame Wager').click({ button: 'right' });
  const tabMenu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    ['▲ Move up', '▼ Move down'].every((x) => tabMenu.some((t) => t.startsWith(x))),
    `a round tab’s menu says ▲ Move up / ▼ Move down (${tabMenu.join(', ')})`,
  );
  const order = ['▶ Test this round', '✎ Rename', '⧉ Duplicate', '📋 Copy round', '📋 Paste round', '▲ Move up', '▼ Move down', '🗑 Delete round'];
  assert(
    tabMenu.length === order.length && order.every((x, n) => tabMenu[n].startsWith(x)),
    `in one order: test, rename, duplicate, copy, paste, move, delete (${tabMenu.join(', ')})`,
  );
  await page.keyboard.press('Escape');
  // The round's page header has the same menu: its ⋯ at the end, and a right-click on the bar.
  await roundTab('Midgame Wager').click();
  await page.locator('.ra').getByRole('button', { name: 'More for this round' }).click();
  const headMenu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(JSON.stringify(headMenu) === JSON.stringify(tabMenu), `the header's ⋯ opens the round's menu (${headMenu.join(', ')})`);
  await page.keyboard.press('Escape');
  await page.locator('.ra h2').click({ button: 'right' });
  assert(await page.getByRole('menu').getByRole('menuitem', { name: '📋 Copy round' }).isVisible(), 'and so does a right-click on the bar');
  await page.keyboard.press('Escape');
  // Ctrl+C / Ctrl+V on a round's tab: copied, then pasted after it, the keys on the copy's tab.
  await roundTab('Midgame Wager').focus();
  await page.keyboard.press('Control+c');
  await toastsIn(page, { hasText: 'Copied “Midgame Wager”' }).waitFor();
  await page.keyboard.press('Control+v');
  await page.waitForFunction(
    () => document.activeElement?.matches('nav button.round-tab') && /Midgame Wager \(copy/.test(document.activeElement.textContent ?? ''),
    null,
    { timeout: 3000 },
  );
  assert(
    (await roundNames()).length === 5 && (await roundNames())[2].startsWith('Midgame Wager (copy'),
    `Ctrl+C / Ctrl+V on a round's tab copy it and paste it after it, the keys on its tab (${(await roundNames()).join(', ')})`,
  );
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelectorAll('nav > button.round-tab').length === 4, null, { timeout: 3000 });
  // Renamed on its tab, then its Round name box clicked: Backspace types there, and deletes no round.
  await roundTab('Midgame Wager').dblclick();
  await page.locator('nav input.tab-name').fill('Midgame Wagers');
  await page.locator('.grid input[data-round-name]').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => document.activeElement?.matches('.grid input[data-round-name]') && document.activeElement.value === 'Midgame Wager');
  assert(
    (await roundNames()).join('|') === 'Jeopardy!|Midgame Wager|Double Jeopardy!|Final Jeopardy!',
    'renamed on its tab, then its Round name box clicked: Backspace types there, and deletes no round',
  );
  // Renamed, then a click on nothing: the keys go back to the tab renamed (not the first round's).
  await roundTab('Midgame Wager').dblclick();
  await page.locator('nav .navlabel', { hasText: 'Rounds' }).click();
  await page.waitForFunction(
    () => document.activeElement?.matches('nav > button.round-tab') && document.activeElement.textContent.trim().endsWith('Midgame Wager'),
  );
  assert(true, 'renamed, then a click on nothing: its tab has the keys again');
  // Renamed, then another tab clicked where a button clicked doesn't take the focus (Safari, a Mac): that tab has the keys.
  const chromiumClicks = await macClicks(page);
  await roundTab('Midgame Wager').dblclick();
  await page.locator('nav input.tab-name').fill('Midgame Wager');
  await roundTabsIn(page).first().click();
  await page.waitForFunction(
    () => document.activeElement === document.querySelector('nav > button.round-tab') && document.activeElement.getAttribute('aria-current') === 'page',
  );
  assert(true, 'renamed, then another tab clicked, with a Mac’s clicks: that round shows, and its tab has the keys (not the one renamed)');
  await chromiumClicks();

  // Play: board → Final in the middle → board → Final → end.
  await playWithPlayers(page, 2);
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  // The board is up: the keys go on from its first open tile, and the status line names it (one window shows no ring on
  // it until the host moves the keys: this says where Enter goes).
  await page.waitForFunction(() => document.activeElement?.matches('.stage-box .board .tile:not(.used)'));
  await until(async () => (await statusLineIn(page).innerText()).includes('Enter opens'));
  const keyedLine = await statusLineIn(page).innerText();
  assert(
    keyedLine.includes('Who picks first? 🏁 Roll-off: who picks · or ★ a player · Enter opens Category 1 $200 · arrows move'),
    `the board comes up with its first open tile in focus, named in the status line, and asks who picks first (${keyedLine})`,
  );
  assert((await statusLineIn(page).getByRole('button', { name: '🏁 Roll-off: who picks' }).count()) === 1, '“🏁 Roll-off: who picks” is a button');
  // A picker (P, then their number): the status line names them, in words.
  const firstName = (await stageBoxIn(page).locator('.plate .name').first().innerText()).trim();
  await page.keyboard.press('p');
  await page.keyboard.press('1');
  await until(
    async () => (await statusLineIn(page).innerText()).includes(`${firstName} picks · pick a tile Enter opens Category 1 $200 · arrows move`),
    'the status line says who picks',
  );
  assert(!(await statusLineIn(page).innerText()).includes('Who picks first?'), 'with a picker, it no longer asks who picks first');
  await page.keyboard.press('Control+z');
  await until(async () => (await statusLineIn(page).innerText()).includes('Who picks first?'), 'Ctrl+Z takes the picker back: who picks first again');
  // Shift+P (⏭ Next picker): with nobody picking, the first seat picks; Ctrl+Z takes it back. (Here the scorer picks
  // next, so the status line has no ⏭: that's for rounds played in seat order.)
  await page.keyboard.press('Shift+P');
  await until(async () => (await statusLineIn(page).innerText()).includes(`${firstName} picks · pick a tile`), 'Shift+P: the first seat picks');
  assert((await statusLineIn(page).locator('[data-next-picker]').count()) === 0, 'a round where the scorer picks next has no ⏭ in the status line');
  await page.keyboard.press('Control+z');
  await until(async () => (await statusLineIn(page).innerText()).includes('Who picks first?'), 'Ctrl+Z takes Shift+P’s picker back');
  // 🏁 Roll-off: who picks: everyone rolls, and the winner picks (on a board the stage says "… picks first!").
  await statusLineIn(page).getByRole('button', { name: '🏁 Roll-off: who picks' }).click();
  await stageBoxIn(page).locator('.ov').waitFor();
  await stageBoxIn(page)
    .getByText(/picks first!/)
    .waitFor({ timeout: 20_000 });
  await until(async () => / picks · pick a tile/.test(await statusLineIn(page).innerText()), { timeout: 20_000, what: 'the roll’s winner picks' });
  assert(true, '🏁 Roll-off: who picks rolls for everyone, and the status line then says who picks');
  await page.keyboard.press('Escape');
  await stageBoxIn(page).locator('.ov').waitFor({ state: 'detached' });
  await page.keyboard.press('Control+z');
  await until(async () => (await statusLineIn(page).innerText()).includes('Who picks first?'), 'Ctrl+Z takes the roll’s picker back');
  await page.locator('.stage-box .board .tile:not(.used)').first().focus();
  await page.keyboard.press('ArrowRight');
  await until(async () => (await statusLineIn(page).innerText()).includes('Enter opens Category 2 $200'), 'the status line names the next tile');
  assert(true, 'an arrow key moves the keys, and the status line names the tile they’re on now');
  await page.keyboard.press('ArrowLeft');
  await until(async () => (await statusLineIn(page).innerText()).includes('Enter opens Category 1 $200'), 'the status line names the first tile again');
  // A player picked (1): Enter on the tile goes to the Amount box instead, so the line doesn't say it opens the tile.
  await page.keyboard.press('1');
  await until(async () => !(await statusLineIn(page).innerText()).includes('Enter opens'), 'with a player picked, no “Enter opens”');
  await page.keyboard.press('1');
  await until(async () => (await statusLineIn(page).innerText()).includes('Enter opens Category 1 $200'), 'nobody picked again: “Enter opens” back');
  assert(true, 'with a player picked (Enter then goes to the Amount box), the status line doesn’t say Enter opens the tile');
  // N on a clue does what the main button shows: 👁 Reveal answer, then ▦ Done ▶ board.
  // (The board takes its keys once it has settled.)
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('👁 Reveal answer'));
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer is showing'));
  assert(
    (await hostPanelIn(page).locator('[data-next]').innerText()).startsWith('▦ Done ▶ board'),
    'N on a clue reveals the answer (the main button), then the main button is ▦ Done ▶ board',
  );
  await page.keyboard.press('n');
  await boardIn(stageBoxIn(page)).waitFor();
  assert(true, 'and N again goes back to the board');
  // Give Player 1 some points so they can wager.
  await playerRowsIn(page).first().locator('.score').click();
  await playerRowsIn(page).first().locator('input').fill('500');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
  await page.getByRole('button', { name: 'Next: Midgame Wager ▶' }).click();
  await page.waitForTimeout(450);
  await confirmStrip(page).getByRole('button', { name: 'Next: Midgame Wager ▶' }).click();
  // Its title card first, as for a board round.
  await page.locator('.title-card .round-name').filter({ hasText: 'Midgame Wager' }).waitFor();
  await page.getByRole('button', { name: 'Start the round ▶' }).click();
  await page.locator('.title-card .round-name').waitFor({ state: 'detached' });
  await finalControlsIn(page).waitFor();
  assert(
    (await stageBoxIn(page).locator('.full').innerText()).toUpperCase().includes('MIDGAME WAGER'),
    'the next round is the Final in the middle of the game',
  );
  await page.getByRole('button', { name: /◀ Previous round \(Jeopardy!\)/ }).waitFor();
  assert(true, 'its Back button goes to the round before it');
  // Through the Final: wagers, question, answer, then judge the one player who can play.
  await finalControlsIn(page).locator('.wagers input[data-wager]').first().fill('200');
  // Their wager in: on the stage's plate a dot filled in their colour (as the answer dots), never a ✔ (✔ means right),
  // titled Wager in, in the box the ✔ had (46 px).
  await finalControlsIn(page).click({ position: { x: 2, y: 2 } });
  const wagerDot = stageBoxIn(page).locator('.plate .tick').first();
  await wagerDot.waitFor();
  const dotLook = await wagerDot.evaluate((e) => {
    const probe = document.createElement('i');
    probe.style.color = getComputedStyle(e.closest('.plate')).getPropertyValue('--c').trim();
    document.body.append(probe);
    const own = getComputedStyle(probe).color;
    probe.remove();
    const stage = e.closest('.stage').getBoundingClientRect();
    const scale = stage.width / 1920;
    return {
      text: e.textContent.trim(),
      title: e.title,
      fill: getComputedStyle(e, '::after').backgroundColor,
      own,
      size: Math.round(e.getBoundingClientRect().width / scale),
    };
  });
  assert(
    dotLook.text === '' && dotLook.title === 'Wager in' && dotLook.fill === dotLook.own && Math.abs(dotLook.size - 46) <= 1,
    `a wager in: the plate's mark is a dot in the player's colour, no ✔, titled Wager in, in the ✔'s box (${JSON.stringify(dotLook)})`,
  );
  await mainButton(page, 'Show question ▶').click();
  await mainButton(page, '👁 Reveal answer').click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(page);
  // C before the reveals says what starts them (it did nothing, saying nothing).
  await mainButton(page, 'Start player reveals ▶').waitFor();
  await page.keyboard.press('c');
  await toastsIn(page, { hasText: 'Enter / C judge in the reveals: Start player reveals ▶ first (N)' }).waitFor();
  assert((await page.locator('.spot').count()) === 0, 'C before the reveals says to start them first (N), and judges nobody');
  await mainButton(page, 'Start player reveals ▶').click();
  await page.locator('.spot').waitFor();
  await page.keyboard.press('c');
  const finish = page.getByRole('button', { name: /^Next: Double Jeopardy! ▶$/ });
  assert((await finish.count()) === 1, 'a Final in the middle of the game offers the next round instead of finishing the game');
  await page.waitForTimeout(450);
  await finish.click();
  await boardIn(page).or(page.locator('.round-name')).first().waitFor({ timeout: 10000 });
  assert(true, 'after the mid-game Final, play continues with the next board round');
  // The round picker jumps anywhere (rounds can be played out of order).
  await page
    .getByRole('button', { name: 'Skip intro' })
    .click()
    .catch(() => {});
  const picker = page.getByRole('combobox', { name: 'Go to round' });
  // With clues left on this board it asks first, like Next: <round> ▶; Keep playing puts the list back on this round.
  await picker.selectOption({ label: 'Final Jeopardy! 🏆' });
  const goTo = page.getByText(/clues? (is|are) left in Double Jeopardy! Go on to Final Jeopardy!\?/);
  await goTo.waitFor();
  await page.waitForTimeout(450);
  // (It asks in the strip above the fixed bar.)
  await confirmStrip(page).getByRole('button', { name: 'Keep playing' }).click();
  assert(
    (await goTo.count()) === 0 && (await picker.locator('option:checked').innerText()).includes('Double Jeopardy!'),
    'Keep playing on “N clues are left in Double Jeopardy! Go on to Final Jeopardy!?” stays on this round, and the round list shows it again',
  );
  await picker.selectOption({ label: 'Final Jeopardy! 🏆' });
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  // Its title card, by mistake: ◀ Previous round goes back without starting it (its category never on stream).
  await page.locator('.title-card .round-name').filter({ hasText: 'Final Jeopardy!' }).waitFor();
  await page.waitForTimeout(450); // the round buttons ignore clicks right after they appear
  await page.getByRole('button', { name: '◀ Previous round' }).click();
  await boardIn(stageBoxIn(page)).waitFor();
  assert((await finalControlsIn(page).count()) === 0, 'the Final’s title card has ◀ Previous round: back to Double Jeopardy! without starting the Final');
  // ⚖ Game rules › Classic Final (decision 18): the player at $0 sits it out, though this Final lets them play.
  await page.getByRole('button', { name: '⚖ Rules' }).click();
  const rulesWindow = page.getByRole('dialog', { name: 'Rules', exact: true });
  await rulesWindow.locator('[data-final-classic]').check();
  await rulesWindow.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(450);
  await picker.selectOption({ label: 'Final Jeopardy! 🏆' });
  await page.waitForTimeout(450);
  await leaveAnswer(page).click();
  // (Its title card was shown already: it opens on the round.)
  await finalControlsIn(page).waitFor();
  {
    const out = finalControlsIn(page).locator('[data-classic-out]');
    await out.waitFor();
    const outRow = finalControlsIn(page).locator('.wagers .wrow.out');
    const inRow = finalControlsIn(page).locator('.wagers .wrow:not(.out)');
    const [h0, h1] = [(await outRow.boundingBox())?.height, (await inRow.boundingBox())?.height];
    assert(
      (await finalControlsIn(page).locator('.wagers input[data-wager]').count()) === 1 && (await out.innerText()) === 'sits out: classic rules',
      `classic Final: the player at $0 sits out, their row saying why (“${await out.innerText()}”)`,
    );
    assert(h0 !== undefined && h0 === h1, `and the row stays one line, as high as the others (${h0}, ${h1})`);
    // (A narrow host window too: the tag is short, its words in its tooltip.)
    for (const width of [640, 900]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(300);
      const [n0, n1] = [(await outRow.boundingBox())?.height, (await inRow.boundingBox())?.height];
      assert(
        n0 !== undefined && n1 !== undefined && n0 <= n1,
        `${width}px wide: the classic row stays one line, no higher than a row with a wager box (${n0}, ${n1})`,
      );
    }
    await page.setViewportSize({ width: 1400, height: 900 });
    const who = await out.getAttribute('data-classic-out');
    await finalControlsIn(page).locator(`.wagers input[data-plays="${who}"]`).check();
    await finalControlsIn(page).locator(`.wagers input[data-wager="${who}"]`).waitFor();
    assert(true, 'the host can still tick them in');
    await page.keyboard.press('Control+z');
    await out.waitFor();
    assert((await finalControlsIn(page).locator('.wagers input[data-wager]').count()) === 1, 'Ctrl+Z sits them out again, the row saying classic rules');
    // (The rest of this Final lets players at $0 play: the rule off, and them ticked in.)
    await page.getByRole('button', { name: '⚖ Rules' }).click();
    await rulesWindow.locator('[data-final-classic]').uncheck();
    await rulesWindow.getByRole('button', { name: 'Done' }).click();
    // (Still sat out from before: no rule does it now, and the row never blames this Final's own rules, which it hasn't.)
    {
      const row = finalControlsIn(page).locator(`.wagers .wrow[data-player="${who}"]`);
      await until(async () => (await row.innerText()).includes('sits out: no points'), { what: 'the row says no points, not classic rules' });
      assert((await row.locator('[data-round-out]').count()) === 0, 'and not “this Final’s rules”: the Final has no rule of its own');
    }
    await finalControlsIn(page).locator(`.wagers input[data-plays="${who}"]`).check();
    await finalControlsIn(page).locator(`.wagers input[data-wager="${who}"]`).waitFor();
  }
  assert((await stageBoxIn(page).locator('.full').innerText()).toUpperCase().includes('FINAL JEOPARDY!'), 'the round picker jumps straight to any round');
  // No "Lock category, take wagers" step: the category is up and the wager screen with it, who plays on the same screen.
  assert((await page.getByRole('button', { name: /Lock category|take wagers/ }).count()) === 0, 'the Final opens straight on its wager screen (no lock step)');
  assert(
    (await statusLineIn(page).innerText()).includes('Category on screen · taking wagers'),
    'the status line says the category is up and wagers are being taken',
  );
  // This Final lets players with $0 play: they can wager up to $2,000 (their score, or $2,000 if they have less), so
  // nothing is filled in for them and Show question waits on them too.
  const wagerBoxes = finalControlsIn(page).locator('.wagers input[data-wager]');
  const plays = finalControlsIn(page).locator('.wagers input[data-plays]');
  const showQuestion = mainButton(page, 'Show question ▶');
  const limits = page.getByLabel('Ignore the limit');
  /** The wager screen's own line saying whose wager it waits on (none: every wager is fine). */
  const waiting = finalControlsIn(page).locator('.row .muted', { hasText: /^(Waiting on|Not a whole number|Over the max)/ });
  assert(!(await limits.isChecked()), 'the limits hold by default (Ignore the limit unticked)');
  assert(
    (await plays.count()) === 2 && (await Promise.all([0, 1].map((i) => wagerBoxes.nth(i).inputValue()))).join('|') === '|',
    'each player’s row has its plays tick and its wager box; a player at $0 gets nothing filled in',
  );
  const tips = await Promise.all([0, 1].map((i) => wagerBoxes.nth(i).getAttribute('title')));
  assert(
    tips.every((t) => t === 'Max $2,000 (their score, or $2,000 if they have less)') &&
      (await finalControlsIn(page).locator('[data-wager-rule]').innerText()) === '(max: their score, or $2,000 if they have less)',
    `both can wager up to $2,000 (one has less, one is at $0): their boxes say so, and the line by Ignore the limit says the rule (${tips.join(' | ')})`,
  );
  // Show question ▶ is never greyed: pressed with a wager missing, the keys go to its box and the status line says whose.
  assert((await showQuestion.isEnabled()) && (await waiting.count()) === 1, 'Show question waits for the wagers, never greyed');
  await showQuestion.click();
  await statusLineIn(page).locator('[data-click-note]', { hasText: 'Type their wagers in the boxes below, or untick them to sit out' }).waitFor();
  assert(
    (await wagerBoxes.first().evaluate((b) => b === document.activeElement)) &&
      (await statusLineIn(page).innerText()).includes('taking wagers') &&
      (await goOnCheck(page).count()) === 0,
    'pressed with a wager missing: the keys go to its box, no check, the question not up',
  );
  await wagerBoxes.first().fill('100');
  assert((await waiting.count()) === 1, 'the player at $0 still holds it up: they have something to wager');
  await wagerBoxes.nth(1).fill('50');
  assert((await waiting.count()) === 0, 'a player at $0 can wager $50 (up to $2,000)');
  await wagerBoxes.nth(1).fill('2001');
  assert((await waiting.count()) === 1 && (await waiting.innerText()).startsWith('Over the max'), 'over $2,000 is over their max with the limits on');
  await limits.check();
  assert(
    (await waiting.count()) === 0 && (await finalControlsIn(page).locator('[data-wager-rule]').innerText()) === '(no max now)',
    'ticking Ignore the limit lets it go (“no max now”)',
  );
  await limits.uncheck();
  await wagerBoxes.nth(1).fill('50');
  assert((await waiting.count()) === 0, 'and back within the max, it goes with the limits on');
  // Ticking a player out on the wager screen drops their box (they sit out); ticked back in, their wager is still there.
  await plays.nth(1).uncheck();
  assert(
    (await wagerBoxes.count()) === 1 && (await finalControlsIn(page).locator('.wagers .wrow.out').innerText()).includes('sits out'),
    'a player ticked out sits out: no wager box',
  );
  assert((await waiting.count()) === 0, 'and Show question doesn’t wait on them');
  await plays.nth(1).check();
  // (One window: its box is empty, "hidden"; 👁 held shows it.)
  const backIn = `${await wagerBoxes.nth(1).inputValue()}${await wagerBoxes.nth(1).getAttribute('placeholder')}`;
  await finalControlsIn(page)
    .getByRole('button', { name: /Hold to see the wagers/ })
    .hover();
  await page.mouse.down();
  const kept = await wagerBoxes.nth(1).inputValue();
  await page.mouse.up();
  assert(kept === '50' && backIn === 'hidden', `ticked back in, their wager is kept (${kept}, ${backIn})`);
  // Nobody ticked in: the main button goes on to the end instead.
  await plays.nth(0).uncheck();
  await plays.nth(1).uncheck();
  assert((await hostPanelIn(page).locator('[data-next]').innerText()).startsWith('🏆 Results'), 'nobody playing: the main button goes on (🏆 Results)');
  // The Final keeps N twice: with nobody playing, N once only says so (a click goes at once).
  await page.keyboard.press('n');
  await toastsIn(page, { hasText: 'Nobody plays this Final: press N again for the 🏆 Results' }).waitFor();
  assert((await finalControlsIn(page).locator('.nobody').count()) === 1, 'nobody playing: N once says to press it again, and the Final stays');
  await plays.nth(0).check();
  await plays.nth(1).check();
  // The keys go on: N shows the question once every wager is in, R the answer (N would ask first: the think clock still
  // runs), N the reveals.
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Question on screen'));
  assert(true, 'N on the wager screen shows the question once every wager is in');
  await page.keyboard.press('r');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer on screen'));
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Player reveals'));
  // Started just now: Enter (Shift+Enter here) on the first one only says it just went up, judging nobody (checked below).
  await page.keyboard.press('Shift+Enter');
  // The reveals: N shows the wager; then their verdict is due, in their row only (C / X), the blue button Next player ▶;
  // N asks for the verdict first (a must: no “anyway”), C there judges them and closes it, then N the next player.
  const revealMain = () => hostPanelIn(page).locator('[data-next]').innerText();
  const spot = () => finalControlsIn(page).locator('.pl.cur .name').innerText();
  assert((await revealMain()).startsWith('Show their wager ▶'), `the reveals start on Show wager (${await revealMain()})`);
  const first = await spot();
  await toastsIn(page, { hasText: `It just went up: press Shift+Enter again to judge ${first}` }).waitFor();
  assert(
    (await finalControlsIn(page)
      .locator('.pl.cur')
      .getByRole('button', { name: `✘ Wrong: ${first}` })
      .getAttribute('aria-pressed')) !== 'true',
    'Shift+Enter right as the reveals start only says so, judging nobody',
  );
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Next player'));
  // Enter judges the spotlit player too, but not right after their wager went up: it only says so (their name, never the
  // wager: this window can be on stream), and judges nobody.
  await page.keyboard.press('Enter');
  const justUp = toastsIn(page, { hasText: 'It just went up' });
  await justUp.waitFor();
  const curRow = finalControlsIn(page).locator('.pl.cur');
  const verdictOf = async () =>
    (await curRow.getByRole('button', { name: `✔ Right: ${first}` }).getAttribute('aria-pressed')) === 'true'
      ? 'right'
      : (await curRow.getByRole('button', { name: `✘ Wrong: ${first}` }).getAttribute('aria-pressed')) === 'true'
        ? 'wrong'
        : '';
  assert(
    (await justUp.innerText()).trim() === `It just went up: press Enter again to judge ${first}` && (await verdictOf()) === '',
    `Enter right after the wager went up only hints, naming the player and no amount (${(await justUp.innerText()).trim()})`,
  );
  assert(
    !/[✔✘]/.test(await revealMain()) &&
      (await finalControlsIn(page)
        .locator('.pl.cur')
        .getByRole('button', { name: `✔ Right: ${first}` })
        .isEnabled()),
    `after Show wager the blue button is Next player ▶, the verdict ✔ Right (C) / ✘ Wrong (X) in ${first}'s row (${await revealMain()})`,
  );
  await page.keyboard.press('n');
  await checkItem(page, 'verdict').waitFor();
  assert(
    (await spot()) === first && (await anyway(page).count()) === 0,
    'N doesn’t go on past a player whose wager is up until they’re judged: it asks for the verdict (no “anyway”)',
  );
  await goOnCheck(page, { ready: true }).waitFor();
  await page.keyboard.press('c');
  await goOnCheck(page).waitFor({ state: 'detached' });
  assert((await spot()) === first && (await revealMain()).startsWith('Next player'), 'C in the check judges them and closes it, the spotlight staying on them');
  // A moment later, Shift+Enter judges them wrong (the other verdict re-judges, as X would), Enter right again, and a
  // second Enter only says they're judged.
  await page.waitForTimeout(1100);
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await verdictOf()) === 'wrong', 'Shift+Enter judges the spotlit player wrong');
  await page.keyboard.press('Enter');
  await until(async () => (await verdictOf()) === 'right', 'Enter judges them right again');
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: `${first} is judged: N goes on` }).waitFor();
  assert((await verdictOf()) === 'right', 'Enter / Shift+Enter judge the spotlit player (re-judging), and a second Enter only says they’re judged');
  // Already judged, their wager can still be halved or made 0 in their row, and their points follow.
  const row = finalControlsIn(page).locator('.pl.cur');
  const wagerOf = async () => Number((await row.locator('.cell.sw').innerText()).match(/wager\D*([\d,]+)/)[1].replace(/,/g, ''));
  const plate = stageBoxIn(page).locator('.plate', { hasText: first }).locator('.score');
  const pts = async () => Number((await plate.innerText()).replace(/[^\d-]/g, ''));
  // (Judged just now: their plate is still counting to their new score, for up to 0.7 s.)
  await page.waitForTimeout(800);
  const [w0, s0] = [await wagerOf(), await pts()];
  // (The plate's score counts to its new value, about 0.7 s: every number it shows on the way is kept.)
  await plate.evaluate((el) => {
    const seen = [el.textContent];
    /** @type {any} */ (window).__plateSeen = seen;
    new MutationObserver(() => seen.push(el.textContent)).observe(el, { subtree: true, childList: true, characterData: true });
  });
  await row.getByRole('button', { name: `Halve wager: ${first}` }).click();
  const w1 = await until(async () => ((await wagerOf()) !== w0 ? wagerOf() : 0), 'the wager halved');
  const s1 = s0 - (w0 - w1);
  await until(async () => (await pts()) === s1, 'the plate counts to the new score');
  const counted = [
    ...new Set(await page.evaluate(() => /** @type {any} */ (window).__plateSeen.map((/** @type {string} */ t) => Number(t.replace(/[^\d-]/g, ''))))),
  ];
  assert(
    w0 - w1 >= 10 && counted.length >= 3 && counted[0] === s0 && counted.at(-1) === s1 && counted.slice(1, -1).every((n) => n < s0 && n > s1),
    `the stage plate's score counts to its new value, not a jump (${counted.join(' → ')})`,
  );
  await row.getByRole('button', { name: `Nullify wager: ${first}` }).click();
  await until(async () => (await wagerOf()) === 0, 'the wager made 0');
  const w2 = 0;
  const s2 = s0 - w0;
  await until(async () => (await pts()) === s2, 'the plate counts to the new score');
  assert(
    w1 === Math.floor(w0 / 2) &&
      s1 === s0 - (w0 - w1) &&
      w2 === 0 &&
      s2 === s0 - w0 &&
      (await row.getByRole('button', { name: `Halve wager: ${first}` }).count()) === 0,
    `½ Halve and 0 Nullify change a judged player's wager and points (${w0}/${s0} → ${w1}/${s1} → ${w2}/${s2})`,
  );
  // Two Ctrl+Z put back their wager and their points.
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForFunction(
    ([p, n]) =>
      [...document.querySelectorAll('.stage-box .plate')]
        .find((x) => x.textContent.includes(p))
        ?.querySelector('.score')
        ?.textContent.replace(/[^\d-]/g, '') === String(n),
    [first, s0],
  );
  await page.keyboard.press('n');
  await page.waitForFunction((f) => document.querySelector('.fj .pl.cur .name')?.textContent !== f, first);
  assert(
    (await finalControlsIn(page).locator('[data-finish-early]').count()) === 1,
    'the next one’s wager not up yet: the quiet Finish now… for finishing early is there',
  );
  // Shift+N back to the first one (judged right): Shift+Enter at once only says it just went up, as after N (it judged
  // them wrong at once).
  const second = await spot();
  await page.waitForTimeout(1100);
  await page.keyboard.press('Shift+n');
  await page.waitForFunction((f) => document.querySelector('.fj .pl.cur .name')?.textContent === f, first);
  await page.keyboard.press('Shift+Enter');
  await toastsIn(page, { hasText: `It just went up: press Shift+Enter again to judge ${first}` }).waitFor();
  assert((await verdictOf()) === 'right', 'Shift+N moves the spotlight back: Shift+Enter right after it only says so, the verdict kept');
  // A click on a name in the rows moves it too: Enter right after it only says so.
  await page.waitForTimeout(1100);
  await finalControlsIn(page).locator('.pl .name', { hasText: second }).click();
  await page.waitForFunction((f) => document.querySelector('.fj .pl.cur .name')?.textContent === f, second);
  await page.keyboard.press('Enter');
  await toastsIn(page, { hasText: `It just went up: press Enter again to judge ${second}` }).waitFor();
  assert(
    (await curRow.getByRole('button', { name: `✔ Right: ${second}` }).getAttribute('aria-pressed')) !== 'true',
    'a click on their name in the rows moves the spotlight: Enter right after it only says so, judging nobody',
  );
  await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
  await page.keyboard.press('n');
  // (The last verdict due: the blue button is 🏆 Results ▶ itself, so the quiet one for finishing early is gone.)
  await page.waitForFunction(
    () => document.querySelector('.panel [data-next]')?.textContent?.startsWith('🏆 Results') && !document.querySelector('.fj [data-finish-early]'),
  );
  assert(true, 'the last verdict due: the blue button is 🏆 Results ▶, and the quiet Finish now… is gone (one way to finish)');
  await page.keyboard.press('x');
  await page.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('🏆 Results'));
  assert(
    (await finalControlsIn(page).innerText()).includes('still to judge') === false,
    'with both judged, nobody is left to judge and the main button is 🏆 Results',
  );
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await statusLineIn(page, { hasText: 'Game over' }).waitFor();
  assert(true, 'N (twice, as it asks) finishes the game');
  await context.close();

  // A game saved by Jeopardy Builder (format version 1): the Final becomes the last round.
  const fresh = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p2 = await fresh.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  const alerts = [];
  p2.on('dialog', (d) => (alerts.push(d.message()), d.accept()));
  const text = (t) => ({
    background: {},
    elements: [
      {
        id: 't' + t.length,
        kind: 'text',
        x: 0,
        y: 0,
        w: 100,
        h: 100,
        rotation: 0,
        opacity: 1,
        zIndex: 0,
        text: t,
        font: 'Anton',
        size: 80,
        weight: 400,
        italic: false,
        underline: false,
        uppercase: false,
        color: '#fff',
        align: 'center',
        vAlign: 'middle',
        lineHeight: 1.1,
        letterSpacing: 0,
        autoFit: true,
      },
    ],
  });
  const v1 = {
    id: 'old',
    version: 1,
    title: 'Old Game',
    settings: {},
    players: [],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    rounds: [
      {
        id: 'r1',
        name: 'Classic',
        values: [100],
        categories: [{ id: 'c1', title: 'Cats', clues: [{ id: 'k1', value: null, type: 'standard', questionSlide: text('Q'), answerSlide: text('A') }] }],
      },
    ],
    final: { enabled: true, name: 'Old Final', category: 'History', questionSlide: text('FQ'), answerSlide: text('FA'), timerSeconds: 40 },
  };
  writeFileSync(resultsPath('v1-game.json'), JSON.stringify(v1));
  await p2.goto(pathToFileURL(file).href);
  await openGameFile(p2, resultsPath('v1-game.json'));
  await p2
    .waitForFunction(() => document.querySelector('input.title')?.value === 'Old Game', null, { timeout: 5000 })
    .catch(() => {
      throw new Error('the old game did not open: ' + alerts.join(' | '));
    });
  const oldRounds = (await roundTabsIn(p2).allInnerTexts()).map((t) => t.replace(/^\S+\s/, '').trim());
  assert(oldRounds.join('|') === 'Classic|Old Final', `an old game's Final becomes its last round (${oldRounds.join(', ')})`);
  assert((await p2.title()) === 'Old Game · Brainrot Games Maker', `a named game's tab says its name first (${await p2.title()})`);
  await p2.getByRole('button', { name: 'Old Final' }).click();
  assert(
    (await p2.getByLabel('Category').inputValue()) === 'History' && (await p2.getByLabel('Think time (seconds)').inputValue()) === '40',
    'with its category and think time',
  );
  // Its board played out (its one tile marked played): N says how to go on, and doesn't jump to the Final on stream.
  await playWithPlayers(p2, 2);
  await p2.getByRole('button', { name: 'Start game ▶' }).click();
  await p2.getByRole('button', { name: 'Skip intro' }).click();
  // The host's tab stands apart from the audience window's (“Old Game · Audience”).
  assert((await p2.title()) === '▶ Playing · Old Game', `during the game the host's tab says “▶ Playing · Old Game” (${await p2.title()})`);
  await boardTilesIn(boardIn(stageBoxIn(p2)))
    .first()
    .click({ button: 'right' });
  await p2.getByRole('menuitem', { name: /Mark as played/ }).click();
  await hostPanelIn(p2, { hasText: 'Round complete!' }).waitFor();
  await p2.keyboard.press('n');
  await toastsIn(p2, { hasText: 'Round complete: click Next: Old Final ▶ to go on' }).waitFor();
  assert((await boardIn(stageBoxIn(p2)).count()) === 1, 'N on a played-out board says to click Next: Old Final ▶ to go on (the board stays)');

  // A board round played in seat order (its `picker`, set in a saved game): the first seat picks, never "Who picks first?",
  // the status line says the rule, and ▦ Done passes the pick on (Ctrl+Z gives it back); ⏭ and Shift+P pass it by hand.
  const seatGame = {
    id: 'seats',
    version: 2,
    title: 'Seat Game',
    settings: { roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' } },
    players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
    rounds: [
      {
        id: 'r1',
        name: 'Seats',
        mode: 'board',
        picker: 'seat',
        // (No Daily Double placed at random on one of its two tiles: its first tile opens as a plain clue.)
        dailyDoubleCount: 0,
        values: [100],
        categories: ['Cats', 'Dogs'].map((title, i) => ({
          id: `c${i}`,
          title,
          clues: [{ id: `k${i}`, value: null, type: 'standard', questionSlide: text(`Q${i}`), answerSlide: text(`A${i}`) }],
        })),
      },
    ],
  };
  writeFileSync(resultsPath('seat-game.json'), JSON.stringify(seatGame));
  const seatCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p3 = await seatCtx.newPage();
  p3.on('pageerror', (e) => errors.push(e.message));
  await p3.goto(pathToFileURL(file).href);
  await openGameFile(p3, resultsPath('seat-game.json'));
  await p3.waitForFunction(() => document.querySelector('input.title')?.value === 'Seat Game');
  await p3.getByRole('button', { name: '▶ Play' }).click();
  await p3.getByRole('button', { name: 'Start game ▶' }).click();
  const seatLine = () => statusLineIn(p3).innerText();
  await until(async () => (await seatLine()).includes('Ann picks (in seat order: Bob next) · pick a tile'), 'a seat round: the first seat picks');
  assert(!(await seatLine()).includes('Who picks first?'), 'a round played in seat order never asks who picks first');
  // The rule's words on the ★ picker chip keep the status line one line at 1024px wide (cut short, whole in the tooltip).
  await p3.setViewportSize({ width: 1024, height: 700 });
  await until(async () => {
    const how = await statusLineIn(p3).locator('.how').first().boundingBox();
    const chip = await statusLineIn(p3).locator('[data-picker-chip]').boundingBox();
    return !!how && !!chip && how.height < 30 && Math.abs(how.y + how.height / 2 - (chip.y + chip.height / 2)) < 4;
  }, '1024px wide: “★ Ann picks (in seat order: Bob next) · pick a tile” on one line');
  await p3.setViewportSize({ width: 1400, height: 900 });
  // (The keys are on the board's first open tile once it's up: Enter opens it.)
  await p3.waitForFunction(() => document.activeElement?.matches('.stage-box .board .tile:not(.used)'));
  await p3.keyboard.press('Enter');
  await mainButton(p3, '👁 Reveal answer').click();
  await mainButton(p3, /Done/).click();
  await until(async () => (await seatLine()).includes('Bob picks (in seat order: Cat next)'), '▦ Done passes the pick to the next seat');
  await p3.keyboard.press('Control+z');
  // (The tile opens again as it was: ↩ Put back leaves the pick where Ctrl+Z put it.)
  await mainButton(p3, /Done/).waitFor();
  await p3.keyboard.press('Shift+Escape');
  await until(async () => (await seatLine()).includes('Ann picks'), 'Ctrl+Z on the close gives the pick back (the tile put back)');
  await statusLineIn(p3).locator('[data-picker-chip]').click();
  await openMenu(p3).getByRole('menuitem', { name: '★ Next seat picks (Bob)' }).click();
  await until(async () => (await seatLine()).includes('Bob picks'), 'the ★ chip’s ★ Next seat picks passes the pick to the next seat');
  await p3.keyboard.press('Shift+P');
  await p3.keyboard.press('Shift+P');
  await until(async () => (await seatLine()).includes('Ann picks'), 'Shift+P twice more: the last seat wraps round to the first');
  await seatCtx.close();
  await fresh.close();

  // A board game's race won, a round after it (HOST-UX-SPEC 3.2): its way out, Next: Quiz ▶, wears the ring and stays a
  // click; N's first press says to click it, the second plays on; the click goes at once, asking nothing.
  {
    const sp = (id, name, x, y, next) => ({ id, name, x, y, color: '#4363d8', next });
    const raceGame = {
      id: 'g_rounds_race',
      version: 2,
      title: 'Race then Quiz',
      settings: { currencySymbol: '$', roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' }, maxPlayers: 8 },
      players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i], startScore: 0 })),
      rounds: [
        {
          id: 'r_race',
          name: 'Race',
          mode: 'boardgame',
          slide: { background: { color: '#1d5e3a' }, elements: [] },
          spaces: [sp('s0', 'Start', 300, 450, ['s1']), sp('s1', 'Middle', 700, 450, ['s2']), sp('s2', 'Finish', 1100, 450, [])],
          mover: { kind: 'dice', dice: 'dp1' },
          zones: [],
        },
        {
          id: 'r_quiz',
          name: 'Quiz',
          mode: 'board',
          values: [100],
          dailyDoubleCount: 0,
          categories: [
            {
              id: 'c0',
              title: 'Memes',
              clues: [
                { id: 'q0', value: null, type: 'standard', questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } },
              ],
            },
          ],
        },
      ],
      media: [],
      audio: {},
      theme: {},
      wheels: [],
      dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
    };
    const raceFile = resultsPath('rounds-race.json');
    writeFileSync(raceFile, JSON.stringify(raceGame));
    const raceCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const rp = await raceCtx.newPage();
    rp.on('pageerror', (e) => errors.push(`[race] ${e.message}`));
    await rp.goto(pathToFileURL(file).href);
    await openGameFile(rp, raceFile);
    await rp.getByText(/^Opened “/).waitFor();
    await editorReady(rp);
    await rp.getByRole('button', { name: '▶ Play' }).click();
    await startNewGame(rp);
    await stageBoxIn(rp).locator('.turn-banner', { hasText: 'Ann' }).waitFor();
    const out = roundNavIn(rp).locator('button.next');
    assert(!(await out.evaluate((b) => b.classList.contains('ring'))), 'before the race is won, Next: Quiz ▶ wears no ring');
    await rp.getByLabel('Steps').fill('2');
    await rp.getByLabel('Steps').blur();
    await mainButton(rp, '▶ Move Ann: 2').waitFor();
    await sleep(1100);
    await rp.keyboard.press('n');
    await stageBoxIn(rp).locator('[data-race-won]', { hasText: '🏁 Ann wins the race' }).waitFor();
    await until(async () => out.evaluate((b) => b.classList.contains('ring')), 'the race won: Next: Quiz ▶ wears the ring');
    assert(true, 'the race won: Next: Quiz ▶ wears the ring');
    await mainButton(rp, 'Next turn ▶').waitFor();
    await sleep(1100);
    await rp.keyboard.press('n');
    await toastsIn(rp, { hasText: 'Ann has won: click Next: Quiz ▶' }).waitFor();
    assert(
      (await stageBoxIn(rp).locator('[data-race-won]').count()) === 1 && !(await confirmStrip(rp).count()),
      'N’s first press after the win runs nothing and says to click Next: Quiz ▶ (N never leaves the round)',
    );
    await rp.keyboard.press('n');
    await until(async () => (await mainLabel(rp)) === '🎲 Roll ▶', 'pressed again, it plays on: Bob’s turn, 🎲 Roll ▶');
    assert(true, 'pressed again, it plays on: Bob’s turn, 🎲 Roll ▶');
    assert((await stageBoxIn(rp).locator('[data-race-won]').count()) === 1, 'still in the race round, the banner up while Ann stands on Finish');
    await out.click();
    await boardIn(stageBoxIn(rp))
      .or(statusLineIn(rp, { hasText: 'Quiz' }))
      .first()
      .waitFor();
    assert(!(await confirmStrip(rp).count()), 'the ringed Next: Quiz ▶ goes on at once, asking nothing');
    await raceCtx.close();
  }

  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nRounds E2E passed.');
} catch (e) {
  await failureShots('rounds', browser);
  throw e;
} finally {
  await browser.close();
}
