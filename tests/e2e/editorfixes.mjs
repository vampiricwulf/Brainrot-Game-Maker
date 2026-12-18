// Editor polish at 1280×720: the first screen, the sidebar and its checklist, board values, category names and tools,
// Daily Doubles, standard dice tiles, wheels and dice made where they're picked, stat presets, RPG doorways and
// characters, the world's menu, one set of ↶ ↷, and the theme's clue text and preview. Also: Enter in a category's
// name, the last clue's Ctrl+Enter, Import clues keeping what was pasted, slice weights, ＋ buttons that put the
// focus on what they add, and a board's six columns fitting a narrower window. Also: an RPG screen pasted into
// another game bringing the tokens and stats its objects use (that game's own Gold, the same as the screen's), undone
// where it was pasted, one Undo taking what it brought too. And the sample game's
// sidebar at 1280×720, pages opening at their top, and a round's name on a tablet; its round pages at 1920 (one header
// width; the slide of a slides round, a Final and the tiebreaker filling it, and the clue editor the window), the slide's
// buttons all one size, and the board's two count lines level. And a reload mid-edit coming back on the page, round and
// clue it left. And on a phone, 🔊 Sounds, 💠 Tokens & stats, the board game and the slide tabs not scrolling sideways;
// and on a small phone, the first screen's ✨ Try a sample game in sight, the sidebar under it.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  failureShots,
  answerReplace,
  clickExportHtml,
  editorReady,
  lineOf,
  openRules,
  assert,
  launchChromium,
  inspectorIn,
  roundTabsIn,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const dialogs = [];
page.on('dialog', (d) => {
  dialogs.push(d.message());
  return d.accept();
});
const header = page.locator('.editor > header');
const tabs = roundTabsIn(page);
const values = (loc) => loc.evaluateAll((els) => els.map((e) => e.value));
const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-place') ?? document.activeElement?.tagName);
const note = page.locator('.history-notice');
const toastText = async () => ((await toastsIn(page).count()) ? await toastsIn(page).innerText() : '');
/** The focused text box: its label, value, and whether all of it is selected (ready to type over). */
const typingIn = () =>
  page.evaluate(() => {
    const a = document.activeElement;
    return { label: a?.getAttribute('aria-label'), value: a?.value, all: !!a?.value && a.selectionStart === 0 && a.selectionEnd === a.value.length };
  });

async function addRound(mode) {
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: mode }).click();
}

try {
  await page.goto(pathToFileURL(file).href);
  await page.getByRole('button', { name: 'Open…' }).waitFor();

  // ---------- First screen ----------
  const cards = await page.locator('.first-round .mode').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert(
    cards.length === 5 && cards[0] === cards[1] && cards[1] === cards[2] && cards[3] === cards[4] && cards[2] < cards[3],
    `the five mode cards sit three, then two (${cards})`,
  );
  assert((await page.locator('main').count()) === 1, 'one main landmark');
  // No checklist yet (the page says what to do), and the first screen fits a laptop: a line saying what the app is,
  // one short line over the cards, and 📂 Open a game… in the window.
  assert((await page.locator('nav .problems').count()) === 0, 'with no rounds the sidebar has no checklist');
  const openBottom = await page.locator('.first-round .open-line').evaluate((e) => e.getBoundingClientRect().bottom);
  assert(
    openBottom <= 720 && (await page.locator('.first-round > p').count()) === 3,
    `the first screen has three lines of words and 📂 Open a game… in the window (${openBottom})`,
  );
  const what = page.locator('.first-round > p.what');
  // (At 1280 it shows whole; narrower, it stays one line, cut short, the full words in its tooltip.)
  const whatBox = { ...(await what.evaluate(lineOf)), above: await what.evaluate((e) => !!e.nextElementSibling?.matches('h2')) };
  assert(
    (await what.innerText()).startsWith('🎮 Brainrot Games Maker: build a game show') &&
      (await what.innerText()).includes('Nothing to install.') &&
      whatBox.above &&
      whatBox.lines === 1 &&
      !whatBox.cut &&
      (await what.locator('a').count()) === 0,
    `over “Add your first round”, one line says what the app is, whole (no download link in the file: it's the file) (${JSON.stringify(whatBox)})`,
  );
  await page.setViewportSize({ width: 900, height: 720 });
  const narrowWhat = await what.evaluate(lineOf);
  assert(
    narrowWhat.lines === 1 && narrowWhat.title.includes('Nothing to install.'),
    `in a 900 px window it's still one line, its words in full in its tooltip (${JSON.stringify(narrowWhat)})`,
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  // A card a mode, each with at most two templates in it to start from (＋ Add round has them all).
  const starts = await page
    .locator('.first-round .card')
    .evaluateAll((cs) => cs.map((c) => [...c.querySelectorAll('.from button')].map((b) => b.textContent.trim())));
  assert(
    JSON.stringify(starts) ===
      JSON.stringify([['Quick board, 4 × 3'], [], ['Mini quest', '3 × 3 dungeon'], ['20-space loop', 'Race to the finish'], ['Welcome and rules']]),
    `each mode's card has at most two templates in it (${JSON.stringify(starts)})`,
  );
  // The arrow keys go from card to card: ← / → the one before or after, ↑ / ↓ the row above or below.
  const onCard = () =>
    page.evaluate(() =>
      document.activeElement?.matches('.first-round .sample')
        ? '✨'
        : document.activeElement?.matches('.first-round .mode')
          ? document.activeElement.querySelector('b')?.textContent
          : '?',
    );
  await page.locator('.first-round .sample').focus();
  const went = [];
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowUp']) {
    await page.keyboard.press(key);
    went.push(await onCard());
  }
  assert(went.join(' › ') === 'Final Jeopardy › RPG › Slides › Board game › Jeopardy board › ✨', `the arrow keys go from card to card (${went.join(' › ')})`);
  // A template there adds its round, as ＋ Add round's does.
  await page.locator('.first-round .card', { hasText: 'RPG' }).getByRole('button', { name: '3 × 3 dungeon' }).click();
  await roundTabsIn(page).first().waitFor();
  assert(
    (await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title')).startsWith('Undo: Added round'),
    'a card’s template adds its round, one step',
  );
  await page.keyboard.press('Control+z');
  await page.locator('.first-round').waitFor();
  // A game with no rounds isn't exported: the file couldn't be played (and has no ＋ Add round).
  await clickExportHtml(page);
  await toastsIn(page, { hasText: 'Add a round first' }).waitFor();
  assert((await page.getByRole('dialog', { name: 'Name your game' }).count()) === 0, 'Export HTML with no rounds says to add one, and exports nothing');

  // ---------- Board values and focus ----------
  assert(
    (await page.locator('.first-round .mode', { hasText: 'Jeopardy board' }).innerText()).includes('📥 Import clues'),
    'the Jeopardy board card mentions 📥 Import clues…',
  );
  // A double-click on a card adds its round, and its second click does nothing on the new page (it added a 🤫 card to a
  // Final, a space to a board game).
  const undoTitle = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  await page.locator('.first-round .mode', { hasText: 'Final Jeopardy' }).dblclick();
  await page.waitForTimeout(300);
  assert(
    (await tabs.count()) === 1 && (await undoTitle()).startsWith('Undo: Added round'),
    `a double-click on a first-screen card adds that round, and nothing else (${await undoTitle()})`,
  );
  await page.keyboard.press('Control+z');
  await page.locator('.first-round').waitFor();
  await page.locator('.first-round .mode', { hasText: 'Jeopardy board' }).click();
  // The board's 💡 Tips are open the first time it's seen (and closed after that).
  assert(
    await page
      .locator('details.tips')
      .first()
      .evaluate((d) => d.open),
    "the board's 💡 Tips open the first time",
  );
  assert(
    (await page.locator('.cat textarea').first().getAttribute('placeholder')) === 'Type a name, or paste a column of clues',
    'an empty category name says a column of clues can be pasted',
  );
  await addRound(/Jeopardy board/);
  assert(
    await page.evaluate(() => {
      const a = document.activeElement;
      return a?.hasAttribute('data-round-name') && a.value === 'Double Jeopardy!' && a.selectionEnd - a.selectionStart === a.value.length;
    }),
    "＋ Add round puts the focus in the new round's name, selected",
  );
  assert(
    !(await page
      .locator('details.tips')
      .first()
      .evaluate((d) => d.open)),
    "…and the board's 💡 Tips are closed from then on (on the next board)",
  );
  await addRound(/Jeopardy board/);
  const vals = () => values(page.locator('.values input[aria-label^="Row"]'));
  assert((await vals()).join() === '400,800,1200,1600,2000', `a third board keeps the second's values (${await vals()})`);
  await tabs.nth(1).click();
  assert((await vals()).join() === '400,800,1200,1600,2000', 'the second board doubles the first');
  await tabs.nth(0).click();

  // ---------- Sidebar ----------
  const order = await page.locator('nav > button, nav > .navlabel').allInnerTexts();
  const at = (re) => order.findIndex((t) => re.test(t));
  // (Off, it reads ＋ Add tiebreaker (optional).)
  assert(
    at(/tiebreaker/i) === at(/Jeopardy! 3/) + 1 && at(/Add round/) === at(/tiebreaker/i) + 1,
    `the Tiebreaker comes right after the rounds (${order.join(' | ')})`,
  );
  assert(at(/^Game$/i) > at(/Add round/) && at(/Sounds/) > at(/^Game$/i) && at(/Theme/) > at(/^Game$/i), 'the game-wide tabs have a Game group of their own');
  // At 720 px high the checklist starts folded to its heading, still counting what's left: the sidebar's own tabs stay
  // clear of it, down to 🕘 History.
  const fold = page.locator('nav .problems > button.fold');
  await fold.waitFor();
  const shut = await page.evaluate(() => {
    const p = document.querySelector('nav .problems').getBoundingClientRect();
    const h = [...document.querySelectorAll('nav > button')].find((b) => b.textContent.includes('🕘 History')).getBoundingClientRect();
    return { top: Math.round(p.top), height: Math.round(p.height), history: Math.round(h.bottom), lines: document.querySelectorAll('nav .problem').length };
  });
  assert(
    (await fold.getAttribute('aria-expanded')) === 'false' &&
      /^Checklist · ⚠ \d+( · ℹ \d+)? ▸$/i.test((await fold.innerText()).replace(/\s+/g, ' ').trim()) &&
      shut.height < 40 &&
      shut.history <= shut.top,
    `on a 720-high window the checklist starts folded to its heading (“${await fold.innerText()}”), below 🕘 History (${JSON.stringify(shut)})`,
  );
  await fold.click();
  assert((await fold.getAttribute('aria-expanded')) === 'true' && (await fold.innerText()).trim().endsWith('▾'), 'its heading unfolds it');
  assert((await page.evaluate(() => JSON.parse(localStorage.getItem('jb.prefs')).checklistFolded)) === false, '…and this computer remembers it open');
  // (A third board is “Jeopardy! 3”, a name that can't be read as its place, unlike “Round 3”.)
  await page.locator('nav .problem', { hasText: 'Jeopardy! 3:' }).waitFor();
  const lines = await page.locator('nav .problem').allInnerTexts();
  assert(
    lines.filter((l) => /^⚠ Jeopardy!:/.test(l)).length === 1 && lines.some((l) => /^⚠ Jeopardy!: 30 clues to finish/.test(l)),
    `the checklist has one line a round (${lines.join(' | ')})`,
  );
  // (👥 Players & rules ▶ and 💠 Tokens & stats (optional) are always listed now: the list may scroll in its own box, by
  // about those two rows at most. The third board's checklist line, “⚠ Jeopardy! 3: 30 clues to finish”, takes two
  // lines as “⚠ Double Jeopardy!: …” does: 72px became 86px when the third board stopped being called “Round 3”.)
  const navOver = await page.locator('nav').evaluate((n) => n.scrollHeight - n.clientHeight);
  assert(
    navOver <= 88 && (await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)),
    `with three boards the sidebar fits at 720p, or scrolls in its box by two rows at most (${navOver}px)`,
  );
  // No sidebar label is cut to "…": "(optional)" sits on a small line of its own.
  const cut = await page.locator('nav > button').evaluateAll((bs) => bs.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent.trim()));
  assert(cut.length === 0, `no sidebar label is cut short (${cut.join(' | ')})`);
  const opt = await page.locator('nav > button.optional .opt').evaluateAll((os) => os.map((o) => getComputedStyle(o).display));
  assert(opt.length === 2 && opt.every((d) => d === 'block'), `“(optional)” goes on a line of its own under ＋ Add tiebreaker and 💠 Tokens & stats (${opt})`);
  // The checklist is pinned to the bottom of the sidebar, its heading counting what's left, in view however the
  // sidebar is scrolled; a button Tab reaches isn't hidden under it.
  const pinned = async () =>
    page.locator('nav .problems').evaluate((p) => {
      const r = p.getBoundingClientRect();
      const first = p.querySelector('.problem').getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), first: Math.round(first.bottom), head: p.querySelector('.navlabel').textContent };
    });
  for (const to of [0, 9999]) {
    await page.locator('nav').evaluate((n, to) => (n.scrollTop = to), to);
    const at = await pinned();
    assert(
      at.bottom <= 720 && at.first <= 720 && /^Checklist · ⚠ \d+/.test(at.head),
      `the checklist's heading and first line stay in view (nav scrolled to ${to}: ${JSON.stringify(at)})`,
    );
  }
  // More of the sidebar under the open checklist: a fade over its foot says so, gone once scrolled to the end.
  const fades = () => page.locator('nav .problems').evaluate((p) => p.classList.contains('below') && getComputedStyle(p, '::before').content !== 'none');
  await page.locator('nav').evaluate((n) => (n.scrollTop = 0));
  await page.waitForFunction(() => document.querySelector('nav .problems.below'));
  assert(await fades(), 'with more of the sidebar below, a fade over its foot says it scrolls');
  // (Its "more below" state is the nav's own class: the header's ⋯ button's bold `.more` doesn't reach the sidebar.)
  const navWeight = async () =>
    [await page.locator('nav').evaluate((n) => getComputedStyle(n).fontWeight), await tabs.first().evaluate((t) => getComputedStyle(t).fontWeight)].join(' ');
  const weightTop = await navWeight();
  assert(weightTop === '400 400', `…and the sidebar's text keeps its weight while it has more below (${weightTop})`);
  await page.locator('nav').evaluate((n) => (n.scrollTop = 9999));
  await page.waitForFunction(() => !document.querySelector('nav .problems.below'));
  assert(!(await fades()), '…and none once it’s scrolled to the end');
  assert((await navWeight()) === weightTop, `…and the same weight there (${await navWeight()})`);
  await page.locator('nav').evaluate((n) => (n.scrollTop = 0));
  await page.locator('nav > button', { hasText: '🖼️ Media' }).focus();
  await page.keyboard.press('Tab');
  const hist = await page.evaluate(() => {
    const a = document.activeElement;
    return {
      text: a?.textContent.trim(),
      bottom: Math.round(a.getBoundingClientRect().bottom),
      check: Math.round(document.querySelector('nav .problems').getBoundingClientRect().top),
    };
  });
  assert(
    hist.text.startsWith('🕘 History') && hist.bottom <= hist.check,
    `Tab to 🕘 History scrolls it into view above the pinned checklist (${JSON.stringify(hist)})`,
  );

  // Write the first clue, then the checklist goes to the second one (the first unfinished tile).
  await page.locator('.tile').first().click();
  await page.getByPlaceholder('Type the question…').fill('Q1');
  await page.getByPlaceholder('Type the answer…').fill('A1');
  await page.getByRole('button', { name: 'Done' }).click();
  // A double-click on a tile opens its clue, and its second click doesn't land in there (in the slide's text box
  // settings, where Esc didn't close it): one Esc closes it.
  await page.locator('.tile').first().dblclick();
  const clueWin = page.getByRole('dialog', { name: 'Edit clue' });
  await clueWin.waitFor();
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  assert(
    await clueWin.waitFor({ state: 'detached', timeout: 3000 }).then(
      () => true,
      () => false,
    ),
    'a double-click on a tile opens its clue, and one Esc closes it (the second click picked nothing in it)',
  );
  await tabs.nth(2).click();
  await page.locator('nav .problem', { hasText: /^⚠\s+Jeopardy!:/ }).click();
  await page.waitForTimeout(300);
  const tile = await page.evaluate(() => document.activeElement?.getAttribute('data-tile'));
  assert(
    (await tabs.nth(0).getAttribute('class')).includes('active') && tile === '0,1',
    `a checklist line opens its round at the first unfinished tile (${tile})`,
  );

  // ---------- Categories ----------
  const name = page.locator('.cat textarea').first();
  await name.fill('Famous Memes Of The Early Twenty Tens Internet Era');
  const hidden = await name.evaluate((t) => t.scrollHeight - t.clientHeight);
  assert(hidden <= 1, `a long category name grows its box instead of hiding lines (${hidden}px hidden)`);
  // Every header in the row fills it, as tall as the long one, as on stream (no short blue strip over a dark gap).
  const nameBoxes = () =>
    page.locator('.cat > textarea:not(.sub)').evaluateAll((ts) =>
      ts.map((t) => {
        const r = t.getBoundingClientRect();
        return `${Math.round(r.top)}+${Math.round(r.height)}`;
      }),
    );
  const even = await nameBoxes();
  assert(new Set(even).size === 1, `the category name boxes are one height when one name is long (${even.join(' ')})`);
  await name.fill('Memes');
  const back = await nameBoxes();
  assert(
    new Set(back).size === 1 && Number(back[0].split('+')[1]) < Number(even[0].split('+')[1]),
    `and all shrink back when it is short again (${back.join(' ')} after ${even.join(' ')})`,
  );
  await name.fill('Famous Memes Of The Early Twenty Tens Internet Era');
  const fits = await page.locator('.cat').evaluateAll((cats) => cats.every((c) => c.querySelector('.cat-tools').scrollWidth <= c.clientWidth));
  assert(fits, "each category's tools fit its column at 1280");
  await page.getByRole('button', { name: 'More for category 2' }).click();
  assert(await page.getByRole('menuitem', { name: /Delete category/ }).isVisible(), 'the ⋯ button opens the category menu');
  await page.keyboard.press('Escape');
  await page.getByLabel('Categories').fill('10');
  await page.getByLabel('Categories').press('Tab');
  const sideways = await page.locator('.grid-wrap').evaluate((w) => w.scrollWidth - w.clientWidth);
  assert(sideways <= 1, `ten categories fit across at 1280 (${sideways}px over)`);
  await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert((await page.locator('.cat').count()) === 6, 'back to six');
  // Fewer categories: the note names the one that went, when it had only a name of its own.
  await page.locator('[data-cat-name="5"]').fill('Topic F');
  await page.getByLabel('Categories').fill('5');
  await page.getByLabel('Categories').press('Tab');
  const fewer = await page.locator('.history-notice', { hasText: 'to 5 categories' }).innerText();
  assert(fewer.startsWith('Changed round “Jeopardy!” to 5 categories (removed “Topic F”)'), `fewer categories names the one removed (${fewer.split('\n')[0]})`);
  await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert(
    (await page.locator('.cat').count()) === 6 && (await page.locator('[data-cat-name="5"]').inputValue()) === 'Category 6',
    'Ctrl+Z brings it back, then its old name',
  );
  // A narrower window (a 1024 laptop, half a 1920 screen): the six columns narrow to fit, none runs past the edge.
  for (const w of [1024, 960]) {
    await page.setViewportSize({ width: w, height: 720 });
    await page
      .waitForFunction(() => document.querySelector('.grid-wrap').scrollWidth - document.querySelector('.grid-wrap').clientWidth <= 1, null, { timeout: 3000 })
      .catch(() => {});
    const over = await page.locator('.grid-wrap').evaluate((g) => g.scrollWidth - g.clientWidth);
    assert(over <= 1, `six categories fit across a ${w}px window (${over}px over)`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  assert((await page.getByText('Rows (questions per category)').count()) === 1, 'the rows field says rows');
  // Enter in a category's name goes to its top tile (Shift+Enter is a new line); a new line left at its end goes.
  const cat3 = page.locator('[data-cat-name="2"]');
  await cat3.fill('Memes');
  await cat3.press('Enter');
  assert(
    (await page.evaluate(() => document.activeElement?.getAttribute('data-tile'))) === '2,0' && (await cat3.inputValue()) === 'Memes',
    'Enter in a category name goes to its top tile, adding no new line',
  );
  await cat3.fill('Memes\n');
  await page.locator('[data-tile="2,1"]').focus();
  assert((await cat3.inputValue()) === 'Memes', 'a new line left at the end of a name goes when the box is left');
  await cat3.focus();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('2');
  assert((await cat3.inputValue()) === 'Memes\n2', 'Shift+Enter starts a second line');
  await cat3.fill('Memes');
  // Ctrl+Enter on the last clue: a note says so (not nothing at all).
  await page.locator('[data-tile="5,4"]').click();
  await page.keyboard.press('Control+Enter');
  assert((await toastText()).includes('last clue'), `Ctrl+Enter on the last clue says it's the last (${await toastText()})`);
  assert(
    (await page.getByRole('button', { name: 'Next ▶' }).count()) === 0 &&
      (await page.getByRole('dialog', { name: 'Edit clue' }).getByRole('button', { name: 'Done' }).innerText()).includes('✓'),
    'on the last clue, Next ▶ becomes Done ✓ (one Done, which closes it)',
  );
  await page.getByRole('button', { name: 'Done' }).click();

  // ---------- Import clues keeps what was pasted ----------
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  const imp = page.getByRole('dialog', { name: 'Import clues' });
  await imp.getByLabel('Clues to import').fill('Science\t200\tH2O is this\tWater\nScience\t400\tCO2 is this\tCarbon dioxide');
  await page.mouse.click(4, 4);
  assert(await imp.isVisible(), 'a click outside Import clues doesn’t close it (nor lose what was pasted)');
  await page.keyboard.press('Escape');
  await imp.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  assert((await imp.getByLabel('Clues to import').inputValue()).startsWith('Science\t200'), 'closed with Esc and opened again, what was pasted is still there');
  await imp.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  assert((await imp.getByLabel('Clues to import').inputValue()).startsWith('Science\t200'), 'and after Cancel');
  await imp.getByRole('button', { name: /^Import \d+ clue/ }).click();
  await note.waitFor();
  const imported = await note.innerText();
  assert(
    /Imported \d+ clues? into round “Jeopardy!”/.test(imported) && !imported.includes('Row values') && !(await toastText()).includes('Imported'),
    `importing says so once, at the board (${imported.replace(/\n/g, ' ')})`,
  );
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: '📥 Import clues…' }).click();
  assert((await imp.getByLabel('Clues to import').inputValue()) === '', 'once imported, the box starts empty');
  await page.keyboard.press('Escape');

  // ---------- Row values and Daily Doubles ----------
  const row1 = page.getByLabel('Row 1 value');
  await row1.fill('');
  await row1.press('Tab');
  assert(
    (await row1.inputValue()) === '200' && (await page.locator('.tile .val').first().innerText()).startsWith('$200'),
    'a row value left blank keeps its value',
  );
  // Whole points, 0 or more (like a clue's own value).
  await row1.fill('-100');
  await row1.press('Tab');
  const neg = await page.locator('.tile .val').first().innerText();
  assert(neg.startsWith('$0') && (await row1.inputValue()) === '0', `a row value can't be negative (${neg})`);
  await row1.fill('250.6');
  await row1.press('Tab');
  assert((await row1.inputValue()) === '251', 'a row value is whole points');
  await row1.fill('200');
  await row1.press('Tab');
  // A mouse wheel over a number box with the keys scrolls the page; it never changes the number (nor deletes rows).
  await page.evaluate(() => ((window.__wheels = 0), addEventListener('wheel', () => window.__wheels++, { passive: true })));
  let wheels = 0;
  for (const box of [row1, page.getByLabel('Rows (questions per category)')]) {
    await box.click();
    const r = await box.boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    // (Each tick handled before the next: a change the wheel made would be in the box by then.)
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 100);
      await page.waitForFunction((n) => window.__wheels > n, wheels++);
    }
    await page.evaluate(() => document.activeElement?.blur());
  }
  assert(
    (await vals()).join() === '200,400,600,800,1000' && (await page.locator('.tile .val').first().innerText()).startsWith('$200'),
    `a mouse wheel over a focused number box leaves it as it was (${await vals()})`,
  );
  const dd = page.getByLabel('How many Daily Doubles');
  const ddGroup = page.getByRole('group', { name: '⭐ Daily Doubles' });
  await dd.fill('50');
  await dd.press('Tab');
  const ddHint = await ddGroup.locator('.hint').innerText();
  assert(ddHint === '0 on the board · Start places 6 at random (one a category, 6 at most)', `the hint says what Start places, one a category (${ddHint})`);
  await ddGroup.getByRole('button', { name: '🔀 Randomize' }).click();
  const placed = await page.locator('.tile .dd', { hasText: 'DD' }).count();
  assert(
    placed === 6 && (await dd.inputValue()) === '6',
    `Daily Doubles are clamped and the box says how many were placed (${placed}, ${await dd.inputValue()})`,
  );
  await toastsIn(page, { hasText: 'Daily Doubles' }).waitFor();
  assert((await toastText()) === 'Placed 6 of 10 Daily Doubles: one a category', `and the note says why there are fewer (${await toastText()})`);
  await dd.fill('0');
  await dd.press('Tab');
  assert(await ddGroup.getByRole('button', { name: '🔀 Randomize' }).isDisabled(), '🔀 Randomize is greyed at 0 Daily Doubles');
  await dd.fill('6');
  await dd.press('Tab');

  // ---------- Standard dice and new wheels from a tile ----------
  await page.locator('.tile').nth(2).click();
  await page.getByLabel('Type').selectOption('dice');
  const diceOpts = await page.getByLabel('Which dice').locator('option').allInnerTexts();
  assert(diceOpts.some((o) => o.includes('2d6')) && diceOpts.some((o) => o.includes('Add dice')), `a dice tile can use standard dice (${diceOpts.join(', ')})`);
  await page.getByLabel('Which dice').selectOption({ label: '🎲 2d6' });
  await page.getByLabel('Type').selectOption('wheel');
  await page.getByLabel('Which wheel').selectOption({ label: '＋ Add wheel…' });
  const pop = page.getByRole('dialog', { name: 'Wheel' });
  await pop.waitFor();
  await pop.getByLabel('Wheel name').fill('Spicy Wheel');
  await page.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  assert(await page.getByRole('dialog', { name: 'Edit clue' }).isVisible(), 'Esc closes the new wheel and leaves the clue open');
  const picked = await page.getByLabel('Which wheel').evaluate((s) => s.selectedOptions[0].text);
  assert(picked === 'Spicy Wheel', `the new wheel is the tile's wheel (${picked})`);
  await page.getByRole('button', { name: '✎ Edit wheel' }).click();
  await pop.getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Type').selectOption('dice');
  // ＋ Add dice… undone, and redone, stays on the clue it was made from (not the Wheels, dice & deals tab).
  const clueBox = page.getByRole('dialog', { name: 'Edit clue' });
  const whichDice = page.getByLabel('Which dice');
  const diceShows = (t) =>
    whichDice
      .locator('option:checked', { hasText: t })
      .waitFor({ state: 'attached', timeout: 3000 })
      .then(
        () => true,
        () => false,
      );
  const diceWas = await whichDice.evaluate((s) => s.selectedOptions[0].text);
  await whichDice.selectOption({ label: '＋ Add dice…' });
  const newDice = page.getByRole('dialog', { name: 'Dice' });
  await newDice.waitFor();
  await page.keyboard.press('Escape');
  await newDice.waitFor({ state: 'detached' });
  const diceMade = await whichDice.evaluate((s) => s.selectedOptions[0].text);
  await clueBox.locator('header .value').click();
  await page.keyboard.press('Control+z');
  assert((await diceShows(diceWas)) && (await clueBox.isVisible()), `Ctrl+Z of ＋ Add dice… keeps the clue open (back on ${diceWas})`);
  await page.keyboard.press('Control+y');
  assert((await diceShows(diceMade)) && (await clueBox.isVisible()), `and so does Ctrl+Y (on ${diceMade} again)`);
  // (Undone again: the board game's ＋ Add dice… below makes the game's first dice.)
  await page.keyboard.press('Control+z');
  await diceShows(diceWas);
  await whichDice.selectOption({ label: '🎲 2d6' });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(800);
  assert(!(await page.locator('nav .problem').allInnerTexts()).some((l) => l.includes('wheel/dice')), 'a tile with standard dice is not a problem');
  // The board's tiles say what the clue editor and the checklist do: a dice tile with its dice warns of nothing (its
  // question is optional), a wheel tile with no wheel says so, and a tile's name says its type and what its badges show.
  const diceTile = page.locator('.tile').nth(2);
  const tileLabel = (t) => t.getAttribute('aria-label');
  assert(
    (await diceTile.locator('.missing').count()) === 0 && /, dice tile: no question$/.test(await tileLabel(diceTile)),
    `a dice tile with its dice warns of nothing (${await tileLabel(diceTile)})`,
  );
  const wheelTile = page.locator('.tile').nth(3);
  await wheelTile.click();
  await page.getByLabel('Type').selectOption('wheel');
  await page.getByPlaceholder('Type the question…').fill('Spin it');
  await page.getByRole('button', { name: 'Done' }).click();
  assert(
    (await wheelTile.locator('.missing').allInnerTexts()).join() === 'No wheel chosen' &&
      /, wheel tile: Spin it, no wheel chosen$/.test(await tileLabel(wheelTile)),
    `a wheel tile with no wheel says so (${await tileLabel(wheelTile)})`,
  );
  const everyoneTile = page.locator('.tile').nth(4);
  await everyoneTile.click();
  await page.getByLabel('Type').selectOption('standard');
  await page.getByLabel(/Everyone answers/).check();
  await page.getByLabel('Tile shows').fill('MYSTERY');
  await page.getByRole('button', { name: 'Done' }).click();
  assert(
    (await everyoneTile.locator('.dd', { hasText: '✍' }).count()) === 1 &&
      (await everyoneTile.innerText()).includes('“MYSTERY”') &&
      (await tileLabel(everyoneTile)).includes(', everyone answers, tile shows “MYSTERY”: '),
    `a ✍ Everyone answers tile shows ✍ and what the tile shows (${await tileLabel(everyoneTile)})`,
  );
  const ddTile = page.locator('.tile', { has: page.locator('.dd', { hasText: 'DD' }) }).first();
  assert((await tileLabel(ddTile)).includes(', Daily Double: '), `a Daily Double's name says so (${await tileLabel(ddTile)})`);
  await page.getByRole('button', { name: '🎡 Wheels, dice & deals' }).click();
  assert(await page.getByRole('button', { name: 'Spicy Wheel' }).isVisible(), 'and the wheel made there is in Wheels, dice & deals');
  // A slice's weight: named after its slice, and never 0 or less (the slice would drop off the wheel).
  await page.getByRole('button', { name: 'Spicy Wheel' }).click();
  const weight = page.getByLabel('Option 1 weight');
  await weight.fill('0');
  await weight.press('Tab');
  assert((await weight.inputValue()) === '0.1', `a weight of 0 is the least a slice can have (${await weight.inputValue()})`);
  await weight.fill('');
  await weight.press('Tab');
  assert((await weight.inputValue()) === '1', 'a blank weight is 1');
  await weight.fill('-3');
  await weight.press('Tab');
  assert((await weight.inputValue()) === '0.1', 'and a negative one the least');
  assert((await page.locator('main main').count()) === 0 && (await page.locator('main').count()) === 1, 'no main inside main');

  // ---------- Board game: Move by a new dice ----------
  await addRound(/Board game/);
  await page.getByLabel('Move by').selectOption({ label: '＋ Add dice…' });
  const dpop = page.getByRole('dialog', { name: 'Dice' });
  await dpop.waitFor();
  await dpop.getByRole('button', { name: 'Done' }).click();
  assert((await page.getByLabel('Move by').evaluate((s) => s.selectedOptions[0]?.text)) === '🎲 Dice 1', 'Move by ＋ Add dice… makes dice and moves by them');
  await page.getByRole('button', { name: /Board backdrop/ }).click();
  assert(
    (await page.locator('.se').getByRole('button', { name: 'Undo (Ctrl+Z)' }).count()) === 0,
    "the board game's backdrop editor has no ↶ of its own (the header has it)",
  );

  // ---------- Token presets ----------
  await page.getByRole('button', { name: '💠 Tokens & stats' }).click();
  await page.getByRole('button', { name: /HP \(bar/ }).click();
  assert(await page.getByRole('button', { name: /HP \(bar/ }).isDisabled(), 'a token preset can only be added once');
  const hp = await typingIn();
  assert(hp.label === 'Token name' && hp.value === 'HP' && hp.all, `a token preset puts the typing in its name (${JSON.stringify(hp)})`);

  // ---------- RPG: doorways and characters ----------
  await addRound(/RPG/);
  // (The world's settings wait under ▸ Advanced.)
  await page.locator('summary', { hasText: 'Advanced: carry this adventure into another round' }).click();
  await page.getByRole('button', { name: 'More for this world' }).click();
  assert(await page.getByRole('menuitem', { name: /Delete world/ }).isVisible(), "Delete world is in the world's ⋯ menu");
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add a screen at column 2, row 1' }).click();
  await page.getByRole('button', { name: 'Screen Start' }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  await page.getByRole('button', { name: '🚪 Doorway' }).click();
  assert((await page.getByLabel('Object class').inputValue()) === 'doorway', 'the 🚪 Doorway button places a doorway');
  assert(await page.getByLabel('Leads to: screen').evaluate((s) => s === document.activeElement), 'and its screen list has the focus');
  await page.getByLabel('Leads to: screen').selectOption({ label: 'Screen B1' });
  // (MERGES-3-SPEC §D: picking where it leads makes its 🚪 Go to a screen entry, and ＋ Add where it leads goes.)
  const doorRows = page.getByRole('list', { name: 'Buttons' }).getByRole('listitem');
  const doorRow = doorRows.filter({ has: page.locator('.head b', { hasText: '🚪 Go to a screen' }) });
  await doorRow.waitFor();
  assert(
    (await doorRows.count()) === 1 &&
      (await doorRow.getByLabel('Leads to: screen').locator('option:checked').innerText()) === 'Screen B1' &&
      (await doorRow.getByLabel('Arrive at').count()) === 1 &&
      (await page.getByRole('button', { name: '＋ Add where it leads' }).count()) === 0,
    'picking where a doorway leads makes its 🚪 Go to a screen button (to Screen B1, with Arrive at), and ＋ Add where it leads goes',
  );
  // Made another kind, it keeps it as a plain button; made a doorway again, it leads there again.
  await page.getByLabel('Object class').selectOption('interactable');
  assert(
    (await doorRow.count()) === 1 && (await doorRow.getByLabel('Leads to: screen').locator('option:checked').innerText()) === 'Screen B1',
    'changing a doorway’s kind keeps its Go to a screen button',
  );
  await page.getByLabel('Object class').selectOption('doorway');
  assert((await page.getByRole('button', { name: '＋ Add where it leads' }).count()) === 0, 'made a doorway again, it already leads somewhere');
  // 💠 Tokens ▾: a pile of any token the players hold (the HP preset above is one), or a new token made here. (With
  // nothing selected: with a picture or a text box selected, ＋ New token… makes that thing the pile.)
  await page.locator('.canvas').click({ position: { x: 4, y: 4 } });
  await page.getByRole('button', { name: '💠 Tokens ▾' }).click();
  const itemMenu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  assert(
    itemMenu[0] === 'HP' && itemMenu.some((t) => t.startsWith('＋ New token')) && !itemMenu.some((t) => /item/i.test(t)),
    `💠 Tokens ▾ offers a pile of each token players hold, or a new one (${itemMenu.join(', ')})`,
  );
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /New token/ })
    .click();
  // (“Token N” is gone: the New token box asks its name first.)
  const newToken = page.getByRole('dialog', { name: 'New token', exact: true });
  await newToken.getByRole('textbox', { name: 'Name', exact: true }).fill('Lantern');
  await newToken.getByRole('textbox', { name: 'Name', exact: true }).press('Enter');
  assert(
    (await page.getByLabel('Object class').inputValue()) === 'item' &&
      (await page.getByLabel('Token', { exact: true }).evaluate((s) => s.selectedOptions[0].text)) === 'Lantern',
    'which puts a pile of a new token on the screen',
  );
  await page.getByRole('button', { name: '🧙 Character' }).click();
  assert((await page.getByLabel('Object class').inputValue()) === 'npc', 'the 🧙 Character button places a character');
  const npcName = await typingIn();
  assert(npcName.value === 'Character' && npcName.all, `with its name ready to type over (${JSON.stringify(npcName)})`);
  await page.getByRole('button', { name: '＋ Add stat (power, HP…)' }).click();
  const npcStat = await typingIn();
  assert(npcStat.label === 'Stat name' && npcStat.all, 'its ＋ Stat puts the typing in the stat’s name');
  await page.getByRole('button', { name: 'Delete stat', exact: true }).click();
  assert((await note.innerText()).includes('Deleted stat “Power” of “Character”'), 'deleting its stat says so, with Undo');
  await page.getByRole('button', { name: '＋ Add dialogue slide' }).click();
  await page
    .getByRole('dialog', { name: /Dialogue slide/ })
    .getByRole('button', { name: 'Done' })
    .click();
  await page.getByRole('button', { name: 'Delete dialogue' }).click();
  assert((await note.innerText()).includes('Deleted the dialogue slide of “Character”'), 'and so does deleting its dialogue slide');
  await note.getByRole('button', { name: '↶ Undo' }).click();
  assert((await page.getByRole('button', { name: 'Edit dialogue slide…' }).count()) === 1, 'whose Undo brings it back');
  // Its ＋ Add button offers 💬 Talk, right after 🪧 Show a slide (an RPG object's list only).
  const buttonList = page.getByRole('list', { name: 'Buttons' });
  const buttonRows = buttonList.getByRole('listitem');
  const rowNames = async () => (await buttonRows.locator('.head b').allInnerTexts()).map((t) => t.trim()).join(', ');
  await buttonList.locator('[data-add-action]').click();
  const addKinds = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  assert(
    addKinds.includes('💬 Talk') && addKinds.indexOf('💬 Talk') === addKinds.indexOf('🪧 Show a slide') + 1,
    `＋ Add button on an RPG object offers 💬 Talk after 🪧 Show a slide (${addKinds.join(', ')})`,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached' });
  // Changing its kind keeps its buttons, its 💬 Talk among them, and says nothing; made a 🛒 Shop, it gets its 🛒 Open
  // a shop button first (a new shop when the game has none), the shop's name in its row.
  await page.getByLabel('Object class').selectOption('shop');
  await until(async () => (await rowNames()) === '🛒 Open a shop, 💬 Talk', 'made a 🛒 Shop, its list is 🛒 Open a shop then 💬 Talk');
  const shopPicked = await buttonRows
    .first()
    .getByLabel('Shop', { exact: true })
    .evaluate((s) => /** @type {HTMLSelectElement} */ (s).selectedOptions[0]?.text ?? '');
  assert(
    !(await note.filter({ hasText: 'now Shop' }).count()) && !!shopPicked && !shopPicked.startsWith('—') && !shopPicked.startsWith('⚠'),
    `a class change to 🛒 Shop says nothing, and its 🛒 Open a shop row shows its shop (${shopPicked})`,
  );
  // To 🚩 Arrival point (which has no buttons) it says what it threw away, with Undo.
  await page.getByLabel('Object class').selectOption('spawn');
  await note.filter({ hasText: 'Character: now Arrival point (removed its buttons)' }).waitFor();
  await note.getByRole('button', { name: '↶ Undo' }).click();
  await until(async () => (await rowNames()) === '🛒 Open a shop, 💬 Talk', 'Undo brought its buttons back');
  assert((await page.getByLabel('Object class').inputValue()) === 'shop', 'a change to Arrival point says it drops the buttons, and Undo brings both back');
  // So does one to Scenery (no role to keep them in).
  await page.getByLabel('Object class').selectOption({ label: 'Scenery' });
  await note.filter({ hasText: 'Character: now Scenery (removed its buttons)' }).waitFor();
  await note.getByRole('button', { name: '↶ Undo' }).click();
  await until(async () => (await rowNames()) === '🛒 Open a shop, 💬 Talk', 'Undo brought its buttons back from Scenery');
  assert((await page.getByLabel('Object class').inputValue()) === 'shop', 'a change to Scenery says it drops the buttons, and Undo brings both back');
  // One Ctrl+Z takes the 🛒 Shop class and the button it added back together.
  await page.keyboard.press('Control+z');
  await until(async () => (await rowNames()) === '💬 Talk', 'Ctrl+Z took the class change and its 🛒 Open a shop back');
  assert((await page.getByLabel('Object class').inputValue()) === 'npc', 'one Ctrl+Z takes back the class change to 🛒 Shop with its button');
  // A 🎲 Roll dice button's result is a list of its own, not the object's: its ＋ Add button has no 💬 Talk (only an
  // object's own pop-up is one: loaded again, one there would be a plain pop-up).
  const objectList = buttonList.first();
  await objectList.locator('[data-add-action]').last().click();
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: /^🎲 Roll dice/ })
    .click();
  const diceRow = objectList.locator(':scope > [data-action]').nth(1);
  await diceRow.locator('[data-add-result]').click();
  await diceRow.locator('[data-result="0"] [data-add-action]').click();
  const resultKinds = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  assert(
    resultKinds.includes('🪧 Show a slide') && !resultKinds.includes('💬 Talk'),
    `a roll’s result row on an RPG object offers 🪧 Show a slide but no 💬 Talk (${resultKinds.join(', ')})`,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached' });
  await diceRow.getByRole('button', { name: /^Delete button 2:/ }).click();
  await until(async () => (await rowNames()) === '💬 Talk', 'the roll deleted, its list is 💬 Talk again');
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  // (MERGES-3-SPEC §D, D3) A screen's 🚪 badge and its Doorways list count every way to another screen. Start's doorway
  // is its one line (its pile and character lead nowhere); B1 has none until a character's 🚪 Go to a screen gives it
  // the badge and a line, and a doorway there with two ways is one more line, not two.
  const doorBadge = (name) => page.getByRole('button', { name, exact: true }).locator('[title^="Has ways out"]');
  const doorLines = () => page.locator('[data-doorways] li').allInnerTexts();
  const startLines = await doorLines();
  assert(
    (await doorBadge('Screen Start').count()) === 1 &&
      startLines.length === 1 &&
      /→ .*B1$/.test(startLines[0]) &&
      (await doorBadge('Screen Screen B1').count()) === 0,
    `Start's doorway is its one Doorways line and badges it; B1 has no way out yet (${startLines.join(' | ')})`,
  );
  const addGoTo = async () => {
    await buttonList.locator('[data-add-action]').click();
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: /^🚪 Go to a screen/ })
      .click();
    await page.getByRole('menu').waitFor({ state: 'detached' });
  };
  await page.getByRole('button', { name: 'Screen Screen B1', exact: true }).click();
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  await page.getByRole('button', { name: '🧙 Character' }).click();
  await addGoTo();
  await buttonRows.last().getByLabel('Leads to: screen').selectOption({ label: 'Start' });
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  const leverLines = await doorLines();
  assert(
    (await doorBadge('Screen Screen B1').count()) === 1 && leverLines.length === 1 && /^Character → .*Start$/.test(leverLines[0]),
    `a character's 🚪 Go to a screen, with no Doorway, badges its screen and is a Doorways line (${leverLines.join(' | ')})`,
  );
  await page.getByRole('button', { name: '✎ Edit screen' }).click();
  await page.getByRole('button', { name: '🚪 Doorway' }).click();
  await page.getByLabel('Leads to: screen').selectOption({ label: 'Start' });
  await addGoTo();
  await until(async () => (await buttonRows.count()) === 2, 'the doorway has two 🚪 Go to a screen buttons');
  await buttonRows.last().getByLabel('Leads to: screen').selectOption({ label: 'Screen B1' });
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  const twoWays = await doorLines();
  assert(
    twoWays.length === 2 && twoWays[0] === leverLines[0] && /→ .*(Start, .*B1|B1, .*Start)$/.test(twoWays[1]),
    `a doorway with two ways is one Doorways line naming both (${twoWays.join(' | ')})`,
  );
  // A map renamed on its tab, then the round's name box clicked: the typing goes there, not to the tab.
  const mapTab = page.getByRole('tablist', { name: 'Maps' }).getByRole('tab');
  await mapTab.first().dblclick();
  await page.getByLabel('Map name').fill('Overland');
  const roundNameBox = page.locator('main [data-round-name]');
  await roundNameBox.click();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.waitForFunction(() => document.activeElement?.matches('main [data-round-name]') && document.activeElement.value.endsWith('!'));
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => !document.querySelector('main [data-round-name]')?.value.endsWith('!'));
  assert(
    (await mapTab.first().innerText()).includes('Overland'),
    'a map renamed on its tab, then the round’s name box clicked: the typing and Backspace go there',
  );

  // ---------- ＋ New token… and ＋ Add shop put the typing in the new one's name ----------
  await page.getByRole('button', { name: '💠 Tokens & stats' }).click();
  await page.getByRole('button', { name: '＋ New token…' }).click();
  await page.getByRole('dialog', { name: 'New token', exact: true }).waitFor();
  const boxName = await typingIn();
  assert(boxName.label === null && boxName.value === '', `＋ New token… puts the typing in the New token box's empty name (${JSON.stringify(boxName)})`);
  await page.keyboard.type('Lamp');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'New token', exact: true }).waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Token name');
  const item = await typingIn();
  assert(item.label === 'Token name' && item.value === 'Lamp' && item.all, `made, the typing is in its row's name (${JSON.stringify(item)})`);
  await page.getByRole('button', { name: '＋ Add shop' }).click();
  const shop = await typingIn();
  assert(shop.label === 'Shop name' && shop.value === 'Shop 1' && shop.all, `＋ Add shop too (${JSON.stringify(shop)})`);

  // ---------- 📥 Import CSV…: a semicolon file (Excel in much of Europe, an items table from before tokens), and a price it can't read said ----------
  const importItems = async (name, text, until) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '📥 Import CSV…' }).click()]);
    await chooser.setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
    await toastsIn(page, { hasText: until }).waitFor();
    return toastText();
  };
  const itemNames = () => page.getByLabel('Token name').evaluateAll((els) => els.map((e) => e.value));
  const semi = await importItems(
    'items.csv',
    'name;price;stackable;wearable;description\r\nSword;10;no;hand;A sharp blade\r\nPotion;5;yes;;Heals 3 HP\r\n',
    'Imported',
  );
  const afterSemi = await itemNames();
  assert(
    semi.includes('Imported 2 tokens: 2 new') && afterSemi.includes('Sword') && afterSemi.includes('Potion') && !afterSemi.some((n) => n.includes(';')),
    `a semicolon CSV is read as columns, its header not a token (${semi}; ${afterSemi.join(' | ')})`,
  );
  const gold = await importItems('prices.csv', 'Name,Price\nShield,$12\nHelmet,8 gold\n', 'Imported 2 tokens: 2 new, 0 updated ·');
  assert(gold.includes('Imported 2 tokens') && gold.includes('1 number couldn’t be read (“8 gold”)'), `a price it can’t read is said, “$12” is read (${gold})`);
  {
    // ＋ New token…, 📥 Import CSV… and ⬇ Export CSV line up top and bottom; a token's ⋯ 🗑 end its row, as a stat's and a
    // shop's do (not straight after ▸ More).
    const edges = await Promise.all(
      ['＋ New token…', '📥 Import CSV…', '⬇ Export CSV'].map(async (name) => {
        const b = await page.getByRole('button', { name, exact: true }).boundingBox();
        return `${Math.round(b.y)}-${Math.round(b.y + b.height)}`;
      }),
    );
    assert(new Set(edges).size === 1, `the Tokens buttons line up (${edges.join(', ')})`);
    const gaps = await page
      .locator('[data-token]')
      .evaluateAll((rows) => rows.map((r) => Math.round(r.getBoundingClientRect().right - r.querySelector('.row-tools').getBoundingClientRect().right)));
    assert(gaps.length > 1 && gaps.every((g) => g <= 1), `each token’s ⋯ 🗑 are at its row’s right end (${gaps.join(', ')} px short)`);
  }

  // ---------- Pre-game: 📋 Game rules ----------
  await page.getByRole('button', { name: '▶ Play' }).click();
  const rules = await openRules(page);
  const boxes = await rules.locator('.check input[type=checkbox]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  assert(boxes.length > 3 && new Set(boxes).size === 1, `every checkbox in 📋 Game rules is the same size (${boxes})`);
  await page.getByRole('button', { name: '◀ Back to editor' }).click();

  // ---------- Theme: clue text and preview ----------
  await tabs.nth(0).click();
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  const prev = await page.getByLabel('Preview', { exact: true }).evaluate((s) => s.selectedOptions[0].text);
  assert(prev.includes('Jeopardy!'), `the preview starts on the round last open (${prev})`);
  await page.getByLabel('Preview', { exact: true }).selectOption({ label: '❓ A clue' });
  await page.getByLabel('Clue text font').selectOption({ label: 'Bangers (comic)' });
  await roundTabsIn(page).first().click();
  await page.locator('.tile').first().click();
  const editorFont = await page
    .locator('.modal .se .canvas')
    .evaluate((c) => [...c.querySelectorAll('*')].map((e) => getComputedStyle(e).fontFamily).find((f) => f.includes('Bangers')) ?? '');
  assert(editorFont.includes('Bangers'), `the clue text font changes the clues' text (${editorFont})`);
  // Its text box deleted, then the question typed again in the Question box: the new text box is on top of the rest (it
  // went under them), in the clue text font (it came back in a new text box's).
  const se = page.locator('.modal .se');
  await se.getByRole('button', { name: /◼ Shape/ }).click();
  await page.getByRole('button', { name: '▭ Rectangle' }).click();
  await se.locator('.layers-box .row').filter({ hasNotText: 'Rectangle' }).locator('.name').click();
  await page.keyboard.press('Delete');
  await page.locator('.modal [data-field="q"]').fill('Back on top');
  const items = await se.locator('.canvas .slide .el').evaluateAll((els) =>
    els.map((e) => ({
      text: !!e.querySelector('.text'),
      z: Number(e.style.zIndex),
      font: e.querySelector('.text') ? getComputedStyle(e.querySelector('.text')).fontFamily : '',
    })),
  );
  const retyped = items.find((e) => e.text);
  const shape = items.find((e) => !e.text);
  assert(
    items.length === 2 && retyped.z > shape.z && retyped.font.includes('Bangers'),
    `the question typed again goes on top, in the clue text font (${JSON.stringify(items)})`,
  );
  await page.getByRole('button', { name: 'Done' }).click();

  // ---------- A copy of a copy is "(copy 2)", not "(copy) (copy)" ----------
  await tabs.nth(0).focus();
  await page.keyboard.press('Control+d');
  await page.waitForFunction(() => document.activeElement?.matches('nav > button.round-tab') && document.activeElement.textContent.includes('(copy)'));
  await page.keyboard.press('Control+d');
  const roundNames = (await tabs.allInnerTexts()).map((t) => t.replace(/^\S+\s/, '').trim());
  assert(
    roundNames.some((n) => n.endsWith('(copy 2)')) && !roundNames.some((n) => n.includes('(copy) (copy)')),
    `duplicating a copy numbers it on (${roundNames.join(', ')})`,
  );

  // ---------- A game with only a title and a theme counts: New asks, and keeps it in Recent games ----------
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await page.locator('.data-notice').waitFor();
  const title = header.getByLabel('Game title');
  await title.fill('Only a title and a theme');
  await title.press('Enter');
  await page.getByRole('button', { name: '🎨 Theme' }).click();
  await page
    .locator('input[type=color]')
    .first()
    .evaluate((el) => {
      el.value = '#123456';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await answerReplace(page, 'Discard');
  await page.locator('.data-notice', { hasText: '“Only a title and a theme” was replaced.' }).waitFor();
  assert(true, 'New asks before replacing a game with only a title and theme changes, and keeps it in Recent games');

  // ---------- An RPG screen pasted into another game brings the tokens and stats its objects use ----------
  // (One the game has the same of is its own: MERGES-3-SPEC §X.2.)
  await page.getByRole('button', { name: /Try a sample game/ }).click();
  await tabs.filter({ hasText: 'Adventure' }).click();
  await page.getByRole('button', { name: 'Screen Forest' }).click();
  await page.keyboard.press('Control+c');
  await toastsIn(page, { hasText: 'Copied Forest' }).waitFor();
  // (The sample as it came, a screen only selected and copied: New asks nothing, and keeps it in Recent games.)
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.locator('.data-notice', { hasText: '“Sample game” was replaced.' }).waitFor();
  await editorReady(page);
  await page.locator('.first-round .mode', { hasText: 'RPG' }).click();
  // (A game with tokens already: the ones the screen brings are added to it, but for the Gold, which this game has the
  // same of, so the screen uses this game's own.)
  await page.getByRole('button', { name: '💠 Tokens & stats' }).click();
  await page.getByRole('button', { name: /HP \(bar/ }).click();
  await page.getByRole('button', { name: '＋ 🪙 Gold', exact: true }).click();
  const tokenNames = async () => {
    await page.getByRole('button', { name: /^💠 Tokens & stats/ }).click();
    return await page.getByLabel('Token name').evaluateAll((els) => els.map((e) => /** @type {HTMLInputElement} */ (e).value));
  };
  /** @param {string[]} names @param {string} name */
  const count = (names, name) => names.filter((n) => n === name).length;
  const adventure = tabs.filter({ hasText: 'Adventure' });
  await adventure.click();
  const cell = page.getByRole('button', { name: 'Add a screen at column 2, row 1' });
  await cell.focus();
  await page.keyboard.press('Control+v');
  const forest = page.getByRole('button', { name: 'Screen Forest' });
  await forest.waitFor();
  await toastsIn(page, { hasText: 'Used this game’s “Gold”' }).waitFor({ timeout: 5000 });
  assert(true, 'a screen pasted into a game with the same Gold uses that game’s own, and a toast says so');
  // Undone and redone, it shows on the map it was pasted on (not on 💠 Tokens & stats with what it brought).
  const onMap = async (shown) => (await adventure.getAttribute('aria-current')) === 'page' && (await shown.isVisible());
  await page.keyboard.press('Control+z');
  await forest.waitFor({ state: 'detached' });
  assert(await onMap(cell), 'Ctrl+Z of a screen pasted with its tokens and stats stays on the map');
  await page.keyboard.press('Control+y');
  await forest.waitFor();
  assert(await onMap(forest), 'Ctrl+Y of it stays on the map too');
  await forest.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '◀ Back to the map' }).waitFor();
  const picks = [];
  for (const name of ['Potion', 'Gold coins']) {
    await page.locator('.layers-box .row').filter({ hasText: name }).locator('.name').click();
    picks.push(
      (
        await inspectorIn(page)
          .locator('select')
          .evaluateAll((els) => els.map((e) => e.selectedOptions[0]?.textContent?.trim()))
      ).join(', '),
    );
  }
  assert(
    picks[0].includes('Potion') && picks[1].includes('Gold') && !picks.join().includes('Deleted') && !picks.join().includes('⚠'),
    `a screen pasted into another game keeps its Potion and Gold (${picks.join(' | ')})`,
  );
  await page.getByRole('button', { name: '◀ Back to the map' }).click();
  const brought = await tokenNames();
  assert(
    count(brought, 'Potion') === 1 && count(brought, 'Gold') === 1 && count(brought, 'HP') === 1,
    `it brought its Potion, and no second Gold (${brought})`,
  );
  // One Undo takes the screen and what it brought away together; Redo brings all of it back.
  await header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  assert(await until(async () => count(await tokenNames(), 'Potion') === 0), 'one Undo takes the Potion away…');
  await adventure.click();
  await forest.waitFor({ state: 'detached' });
  assert(true, '…and the screen with it');
  await header.getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
  await adventure.click();
  await forest.waitFor();
  assert(await until(async () => count(await tokenNames(), 'Potion') === 1), 'Redo brings the screen and its Potion back together');

  // ---------- The sample game: its sidebar, scrolling and a round's name on a tablet ----------
  // (On a page of its own: no notice over the editor.) With the sample's five rounds the sidebar fits at 1280×720,
  // 🕘 History whole above the checklist.
  {
    const sp = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    sp.on('pageerror', (e) => errors.push(e.message));
    await sp.goto(pathToFileURL(file).href);
    await sp.getByRole('button', { name: /Try a sample game/ }).click();
    // (Once the checklist has caught up with the sample's rounds.)
    await sp.locator('nav .problem', { hasText: 'No rounds yet' }).waitFor({ state: 'detached' });
    const side = await sp
      .locator('nav')
      .first()
      .evaluate((n) => ({
        over: n.scrollHeight - n.clientHeight,
        history: [...n.querySelectorAll(':scope > button')].at(-1).getBoundingClientRect().bottom,
        check: n.querySelector('.problems').getBoundingClientRect().top,
      }));
    assert(side.over <= 0 && side.history <= side.check, `the sample game's sidebar fits at 1280×720, History above the checklist (${JSON.stringify(side)})`);
    // A page picked in the sidebar opens at its top, not as far down as the last one was scrolled.
    const mainEl = sp.locator('main');
    await sp.getByRole('button', { name: '🔊 Sounds' }).click();
    {
      // A slider has no text box's padding or border round it, so at 100% its thumb is at the end of its track.
      const boxed = await sp.locator('main input[type="range"]').evaluateAll((rs) =>
        rs
          .map((r) => getComputedStyle(r))
          .filter((c) => c.paddingLeft !== '0px' || c.paddingRight !== '0px' || c.borderLeftWidth !== '0px' || c.borderRightWidth !== '0px')
          .map((c) => `${c.padding} / ${c.borderLeftWidth}`),
      );
      assert(boxed.length === 0, `🔊 Sounds’ volume sliders have no padding or border in their track’s way (${boxed.slice(0, 2).join(', ')})`);
    }
    await mainEl.evaluate((m) => (m.scrollTop = m.scrollHeight));
    const scrolled = await mainEl.evaluate((m) => m.scrollTop);
    await sp.getByRole('button', { name: '🎨 Theme' }).click();
    const onTheme = await mainEl.evaluate((m) => m.scrollTop);
    await mainEl.evaluate((m) => (m.scrollTop = m.scrollHeight));
    await roundTabsIn(sp)
      .filter({ hasText: /^\W*Jeopardy!$/ })
      .click();
    const onRound = await mainEl.evaluate((m) => m.scrollTop);
    assert(
      scrolled > 100 && onTheme === 0 && onRound === 0,
      `🎨 Theme and a round's tab open at the top after a page scrolled down (${scrolled} → ${onTheme}, ${onRound})`,
    );
    // So does a round just added.
    await mainEl.evaluate((m) => (m.scrollTop = m.scrollHeight));
    await sp.getByRole('button', { name: '＋ Add round' }).click();
    await sp.getByRole('menuitem', { name: /Jeopardy board/ }).click();
    await roundTabsIn(sp, { hasText: 'Double Jeopardy!' }).waitFor();
    const onAdded = await mainEl.evaluate((m) => m.scrollTop);
    assert(onAdded === 0, `a round just added opens at the top too (${onAdded})`);
    await sp.keyboard.press('Control+z');
    await roundTabsIn(sp, { hasText: 'Double Jeopardy!' }).waitFor({ state: 'detached' });
    await roundTabsIn(sp)
      .filter({ hasText: /^\W*Jeopardy!$/ })
      .click();
    // And a round pasted with Ctrl+V on its tab, as the menu's 📋 Paste round does.
    const tabs = roundTabsIn(sp);
    const before = await tabs.count();
    await mainEl.evaluate((m) => (m.scrollTop = m.scrollHeight));
    await tabs.filter({ hasText: /^\W*Jeopardy!$/ }).focus();
    await sp.keyboard.press('Control+c');
    await sp.keyboard.press('Control+v');
    await sp.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n + 1, before);
    const onPasted = await mainEl.evaluate((m) => m.scrollTop);
    assert(onPasted === 0, `a round pasted with Ctrl+V opens at the top (${onPasted})`);
    await sp.keyboard.press('Control+z');
    await sp.waitForFunction((n) => document.querySelectorAll('nav > button.round-tab').length === n, before);
    await tabs.filter({ hasText: /^\W*Jeopardy!$/ }).click();
    // A round's name keeps its width on a tablet (the sidebar beside it): its buttons go under it where both don't fit.
    for (const width of [720, 760, 820, 900, 1280]) {
      await sp.setViewportSize({ width, height: 720 });
      const h = await sp
        .locator('main .page-header')
        .first()
        .evaluate((el) => {
          const h2 = el.querySelector('h2');
          const t = el.querySelector('.titles').getBoundingClientRect();
          const a = el.querySelector('.actions').getBoundingClientRect();
          const main = el.closest('main');
          return {
            cut: h2.scrollWidth - h2.clientWidth,
            width: Math.round(t.width),
            under: a.top >= t.bottom,
            beside: Math.round(a.top) === Math.round(t.top),
            wide: main.scrollWidth - main.clientWidth,
          };
        });
      assert(
        h.cut <= 0 && h.width >= 200 && h.wide <= 0 && (width === 1280 ? h.beside : h.under),
        `at ${width} px wide the round's name shows whole, its buttons ${width === 1280 ? 'beside' : 'under'} it (${JSON.stringify(h)})`,
      );
    }
    await sp.context().close();
  }

  // ---------- The sample's round pages: one header width, a slides round's slide, level hints, the slide's buttons ----------
  {
    const wp = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
    wp.on('pageerror', (e) => errors.push(e.message));
    await wp.goto(pathToFileURL(file).href);
    await wp.getByRole('button', { name: /Try a sample game/ }).click();
    const roundTab = (name) => roundTabsIn(wp).filter({ hasText: name }).first();
    // At 1920 a round's buttons stay put from tab to tab: its header is one width on every round's page.
    const edges = [];
    for (const name of [/Introduction/, /^\W*Jeopardy!$/, /Adventure/, /Board game/, /Final Jeopardy!/]) {
      await roundTab(name).click();
      const del = await wp.getByRole('button', { name: '🗑 Delete round' }).boundingBox();
      edges.push(Math.round(del.x + del.width));
    }
    assert(new Set(edges).size === 1 && edges[0] > 1800, `at 1920 🗑 Delete round is in one place on every round's page (right edges ${edges.join(', ')})`);
    // A slides round's slide fills the width, as a board does; its Round name and Host notes stay at the readable width.
    await roundTab(/Introduction/).click();
    const slides = await wp.evaluate(() => {
      const main = document.querySelector('main');
      const r = (el) => el.getBoundingClientRect();
      return {
        head: r(main.querySelector('.page-header')).right,
        editor: r(main.querySelector('.se')).right,
        canvas: Math.round(r(main.querySelector('.se .canvas')).width),
        fields: r(main.querySelector('[data-field="round-notes"]')).right - r(main.querySelector('[data-round-name]')).left,
        scroll: main.scrollHeight - main.clientHeight,
      };
    });
    assert(
      Math.abs(slides.editor - slides.head) <= 2 && slides.canvas > 1000 && slides.fields <= 1200 && slides.scroll <= 0,
      `at 1920 a slides round's slide editor reaches the header's right edge, its fields stay at the readable width, and the whole slide shows (${JSON.stringify(slides)})`,
    );
    // Lines typed above the slide shrink it to fit (still all in sight), and it grows back when they go.
    const fit = () =>
      wp.evaluate(() => ({
        canvas: Math.round(document.querySelector('main .se .canvas').getBoundingClientRect().width),
        scroll: document.querySelector('main').scrollHeight - document.querySelector('main').clientHeight,
      }));
    await wp.locator('[data-field="round-notes"]').fill('one\ntwo\nthree\nfour');
    await wp.locator('main [data-field="q"]').fill('Welcome to the sample game!\n2\n3\n4\n5\n6');
    await wp.waitForTimeout(200);
    const typed = await fit();
    await wp.locator('[data-field="round-notes"]').fill('');
    await wp.locator('main [data-field="q"]').fill('Welcome to the sample game!');
    await wp.waitForTimeout(200);
    const cleared = await fit();
    assert(
      typed.scroll <= 0 && typed.canvas < slides.canvas - 50 && cleared.canvas === slides.canvas && cleared.scroll <= 0,
      `lines typed above a slides round's slide shrink it to stay in sight, and it grows back (${slides.canvas} → ${typed.canvas} → ${cleared.canvas})`,
    );
    // The Final's slide fills the width as a slides round's does, all in sight; its form stays at the readable width.
    await roundTab(/Final Jeopardy!/).click();
    const page = (fieldsSel = '.grid, .quick') =>
      wp.evaluate((fieldsSel) => {
        const main = document.querySelector('main');
        const r = (el) => el.getBoundingClientRect();
        return {
          head: Math.round(r(main.querySelector('.page-header')).right),
          editor: Math.round(r(main.querySelector('.se')).right),
          canvas: Math.round(r(main.querySelector('.se .canvas')).width),
          fields: Math.round(
            Math.max(...[...main.querySelectorAll(fieldsSel)].filter((el) => !el.closest('.se')).map((el) => r(el).right)) - r(main.querySelector('.se')).left,
          ),
          scroll: main.scrollHeight - main.clientHeight,
        };
      }, fieldsSel);
    const final = await page();
    assert(
      Math.abs(final.editor - final.head) <= 2 && final.canvas > 1000 && final.scroll <= 0 && final.fields <= 1200,
      `at 1920 the Final's slide editor reaches the header's right edge and the whole slide shows; its form keeps the readable width (${JSON.stringify(final)})`,
    );
    await wp.locator('main [data-field="round-notes"]').fill('one\ntwo\nthree\nfour');
    await wp.waitForTimeout(200);
    const finalTyped = await page();
    assert(
      finalTyped.canvas < final.canvas - 20 && finalTyped.scroll <= 0,
      `lines typed in its Host notes shrink it to stay in sight (${final.canvas} → ${finalTyped.canvas})`,
    );
    await wp.locator('main [data-field="round-notes"]').fill('');
    // The tiebreaker's too, under its fields at the readable width.
    await wp.locator('nav button', { hasText: 'Add tiebreaker' }).click();
    await wp.locator('main [data-field="q"]').waitFor();
    const tb = await page('.page-header, .quick');
    assert(
      Math.abs(tb.editor - slides.head) <= 2 && tb.canvas > 1000 && tb.scroll <= 0 && tb.fields <= 1200,
      `at 1920 the tiebreaker's slide editor fills the width too, its header and fields at the readable width (${JSON.stringify(tb)})`,
    );
    await roundTab(/Final Jeopardy!/).click();
    // ＋ Add slide and ＋ 🤫 Card are the same small button as the rest of the slide's group.
    const look = (b) => {
      const s = getComputedStyle(b);
      return [Math.round(b.getBoundingClientRect().height), s.fontSize, s.opacity, s.borderRadius, s.paddingTop, s.paddingLeft].join(' ');
    };
    const slideButtons = (where) =>
      wp.evaluate(
        ([f, where]) => {
          const look = new Function(`return ${f}`)();
          const g = document.querySelector(`${where} .tabs .group`);
          const bs = [...g.closest('.tabs').querySelectorAll('.add'), ...g.querySelectorAll(':scope > button:not(.add):not(:disabled)')];
          return bs.map((b) => `${b.textContent.trim()}: ${look(b)}`);
        },
        [look.toString(), where],
      );
    const oneLook = (group) =>
      group.some((l) => l.startsWith('＋ 🤫 Card')) &&
      group.some((l) => l.startsWith('＋ Add slide')) &&
      new Set(group.map((l) => l.split(': ')[1])).size === 1;
    const group = await slideButtons('main');
    assert(oneLook(group), `the Final's slide buttons are one small button, ＋ Add slide and ＋ 🤫 Card too (${group.join(' | ')})`);
    // The same in the clue editor.
    await roundTab(/^\W*Jeopardy!$/).click();
    await wp.locator('.grid .tile').first().click();
    const clueDlg = wp.getByRole('dialog', { name: 'Edit clue' });
    await clueDlg.waitFor();
    const clueGroup = await slideButtons('[role="dialog"]');
    assert(oneLook(clueGroup), `the clue editor's slide buttons are one small button, ＋ Add slide and ＋ 🤫 Card too (${clueGroup.join(' | ')})`);
    // Its window takes the whole width, as a slides round's slide does the page's.
    const clueRight = await clueDlg.evaluate((d) => Math.round(innerWidth - d.getBoundingClientRect().right));
    assert(clueRight <= 20, `at 1920 the clue editor takes the window's width (${clueRight}px to spare at its right)`);
    await wp.keyboard.press('Escape');
    await clueDlg.waitFor({ state: 'detached' });
    // At laptop widths Partner clues' selects take a second line: the two blocks' "… on the board" lines stay level.
    await roundTab(/^\W*Jeopardy!$/).click();
    for (const [w, h] of [
      [1280, 720],
      [1366, 768],
    ]) {
      await wp.setViewportSize({ width: w, height: h });
      const hints = await wp.evaluate(() => {
        const [dd, pt] = [...document.querySelectorAll('main .values .extras .group')];
        const r = (el) => Math.round(el.getBoundingClientRect().top);
        return {
          dd: r(dd.querySelector('.hint')),
          pt: r(pt.querySelector('.hint')),
          wrapped: r(pt.querySelector('select:last-of-type')) > r(pt.querySelector('input')) + 10,
          ddText: dd.querySelector('.hint').textContent,
          ptText: pt.querySelector('.hint').textContent,
        };
      });
      assert(
        hints.dd === hints.pt && hints.wrapped && /on the board/.test(hints.ddText) && /on the board/.test(hints.ptText),
        `at ${w}×${h} the ⭐ Daily Doubles and 🤝 Partner clues lines are level, with Partner clues' 🤫 Card on a second line (${JSON.stringify(hints)})`,
      );
    }
    // On a laptop the Final's settings leave its slide little room in sight: it keeps its size at the readable width
    // (the page scrolls to it), never shrunk to fit.
    await wp.setViewportSize({ width: 1280, height: 720 });
    await roundTab(/Final Jeopardy!/).click();
    const laptop = await page();
    assert(laptop.canvas >= 700, `at 1280×720 the Final's slide keeps the size it has at the readable width (${JSON.stringify(laptop)})`);
    await wp.context().close();
  }

  // ---------- On a small phone, the first screen's ✨ Try a sample game is in sight, the sidebar under it ----------
  for (const [w, h] of [
    [320, 568],
    [360, 640],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    const sample = pp.getByRole('button', { name: /Try a sample game/ });
    await sample.waitFor();
    const at = () =>
      pp.evaluate(() => {
        const top = (s) => Math.round(document.querySelector(s)?.getBoundingClientRect().top ?? -1);
        const s = document.querySelector('.first-round .sample')?.getBoundingClientRect();
        return { sampleBottom: s ? Math.round(s.bottom) : -1, nav: top('nav'), main: top('main'), screen: innerHeight };
      });
    const first = await at();
    assert(
      first.sampleBottom > 0 && first.sampleBottom <= first.screen && first.nav > first.sampleBottom,
      `${w}×${h}: ✨ Try a sample game is on the first screen, the sidebar under it (${JSON.stringify(first)})`,
    );
    // (The sidebar's buttons are all there, below: nothing hidden.)
    assert((await pp.locator('nav > button', { hasText: 'Sounds' }).count()) === 1, `${w}×${h}: the sidebar keeps 🔊 Sounds and the rest`);
    // 🔊 Sounds (no round yet) and once there's a round: the sidebar is first again.
    await pp.locator('nav > button', { hasText: 'Sounds' }).click();
    await pp.locator('.sound').first().waitFor();
    const sounds = await at();
    assert(sounds.nav < sounds.main, `${w}×${h}: on 🔊 Sounds the sidebar is above the page again (${JSON.stringify(sounds)})`);
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const pp2 = await ctx2.newPage();
    pp2.on('pageerror', (e) => errors.push(e.message));
    await pp2.goto(pathToFileURL(file).href);
    await pp2.getByRole('button', { name: /Try a sample game/ }).click();
    await roundTabsIn(pp2).first().waitFor();
    const rounds = await pp2.evaluate(() => ({
      nav: document.querySelector('nav')?.getBoundingClientRect().top,
      main: document.querySelector('main')?.getBoundingClientRect().top,
    }));
    assert(rounds.nav < rounds.main, `${w}×${h}: with rounds the sidebar is above the page (${JSON.stringify(rounds)})`);
    await ctx2.close();
  }

  // ---------- On a phone (390×844), the sample's pages don't scroll sideways ----------
  // 🔊 Sounds' rows wrap, a 💠 token's row goes on more lines (its boxes clear of each other), the board game's three
  // views wrap, and "Answer slide (hidden until revealed)" gives way (cut short with …) so both slide tabs show, in a
  // round and a clue.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(e.message));
    await pp.goto(pathToFileURL(file).href);
    await pp.getByRole('button', { name: /Try a sample game/ }).click();
    await roundTabsIn(pp).first().waitFor();
    const roundTab = (name) => roundTabsIn(pp).filter({ hasText: name }).first();
    const pageButton = (name) => pp.locator('nav > button', { hasText: name }).first();
    /** <main>'s scroll width and width: the same when nothing sticks out sideways. */
    const sideways = () =>
      pp.evaluate(() => {
        const m = document.querySelector('main');
        return { scroll: m.scrollWidth, width: m.clientWidth };
      });
    const fits = async (what) => {
      const s = await until(async () => {
        const v = await sideways();
        return v.scroll <= v.width && v;
      });
      assert(s, `at 390 wide, ${what} doesn't scroll the page sideways (${JSON.stringify(s || (await sideways()))})`);
    };
    const box = (loc) => loc.evaluate((e) => e.getBoundingClientRect().toJSON());

    await pageButton(/Sounds/).click();
    await pp.locator('.sound').first().waitFor();
    await fits('🔊 Sounds');
    // (And a row with a file chosen, the widest: its name, ⌫ Clear file and Change….)
    await pp.getByRole('button', { name: 'Choose file for Partner clue' }).click();
    const [chosen] = await Promise.all([
      pp.waitForEvent('filechooser'),
      pp
        .locator('.picker')
        .getByRole('button', { name: /Upload sound file/ })
        .click(),
    ]);
    await chosen.setFiles([{ name: 'a-rather-long-name-for-a-partner-sound.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(3000, 1) }]);
    await pp.getByRole('button', { name: 'Change file for Partner clue' }).waitFor();
    // (And one with a short name, for the laptop's check below.)
    await pp.getByRole('button', { name: 'Choose file for Round intro' }).click();
    const [short] = await Promise.all([
      pp.waitForEvent('filechooser'),
      pp
        .locator('.picker')
        .getByRole('button', { name: /Upload sound file/ })
        .click(),
    ]);
    await short.setFiles([{ name: 'a.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(3000, 2) }]);
    await pp.getByRole('button', { name: 'Change file for Round intro' }).waitFor();
    await fits('🔊 Sounds with a file chosen');
    const outside = await pp.locator('.sound').evaluateAll((rows) =>
      rows.flatMap((r) => {
        const right = r.getBoundingClientRect().right;
        return [...r.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().right > right + 0.5).map((b) => b.textContent.trim());
      }),
    );
    assert(!outside.length, `and every sound's buttons are inside its row (${outside.join(', ')})`);

    await pageButton(/Tokens & stats/).click();
    const gold = pp.locator('[data-token]').first();
    await gold.waitFor();
    await fits('💠 Tokens & stats');
    const [who, plates, tools, name] = await Promise.all([
      box(gold.locator('.who')),
      box(gold.locator('label', { has: pp.locator('[data-on-plates]') })),
      box(gold.locator('.row-tools')),
      box(gold.locator('input.name')),
    ]);
    const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    assert(
      !over(who, plates) && !over(who, tools) && !over(plates, tools) && !over(name, tools),
      `a token's Shows, On the plates and ⋯ 🗑 don't overlap (${JSON.stringify([who, plates, tools, name].map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round)))})`,
    );

    await roundTab(/Board game/).click();
    const views = pp.locator('div.tabs[aria-label="Edit"]');
    await views.waitFor();
    // (Two views: the zones are listed in the Spaces view's side panel, MERGES-3-SPEC §Z.2.)
    for (const view of [/Spaces/, /Board backdrop/]) {
      await views.getByRole('button', { name: view }).first().click();
      await fits(`the board game's ${view.source} view`);
    }

    await roundTab(/Final/).click();
    const answer = pp.locator('main [role="tab"]', { hasText: /^Answer slide \(hidden until revealed\)$/ });
    await answer.waitFor();
    await fits("the Final's page");
    const finalTabs = await answer.evaluate((t) => {
      const l = t.closest('[role="tablist"]');
      return { tab: t.getBoundingClientRect().right, list: l.getBoundingClientRect().right, scrolls: l.scrollWidth > l.clientWidth };
    });
    assert(
      finalTabs.tab <= finalTabs.list + 0.5 && finalTabs.tab <= 390 && !finalTabs.scrolls,
      `the Final's Answer slide tab is inside its tab list, which doesn't scroll (${JSON.stringify(finalTabs)})`,
    );

    await roundTab(/^\W*Jeopardy!$/).click();
    await pp.locator('.grid .tile').first().click();
    const clue = pp.getByRole('dialog', { name: 'Edit clue' });
    await clue.waitFor();
    const clueTabs = await clue.getByRole('tab', { name: 'Answer slide (hidden until revealed)' }).evaluate((t) => {
      const l = t.closest('[role="tablist"]');
      const q = l.querySelector('[role="tab"]').getBoundingClientRect();
      return {
        tab: t.getBoundingClientRect().right,
        list: l.getBoundingClientRect().right,
        scrolls: l.scrollWidth > l.clientWidth,
        question: q.left >= l.getBoundingClientRect().left - 0.5,
      };
    });
    assert(
      clueTabs.tab <= clueTabs.list + 0.5 && !clueTabs.scrolls && clueTabs.question,
      `in a clue's window both slide tabs show in their list, which doesn't scroll (${JSON.stringify(clueTabs)})`,
    );
    await pp.keyboard.press('Escape');
    await clue.waitFor({ state: 'detached' });
    // On a laptop a token's row is still one line: name, whose, start, shows, on the plates, ▸ More, ⋯ 🗑.
    await pp.setViewportSize({ width: 1280, height: 720 });
    await pageButton(/Tokens & stats/).click();
    await gold.waitFor();
    const wide = await Promise.all([
      box(gold.locator('input.name')),
      box(gold.locator('.who')),
      box(gold.locator('[data-more]')),
      box(gold.locator('.row-tools')),
    ]);
    assert(
      wide.every((b) => b.bottom > wide[1].top && b.top < wide[1].bottom),
      `at 1280 a token's name, Shows, ▸ More and ⋯ 🗑 are on one line (${wide.map((b) => Math.round(b.top)).join(', ')})`,
    );
    // And a sound's short file name still sits beside its volume (its box grows with the row, its name at its right).
    await pageButton(/Sounds/).click();
    const shortRow = pp.locator('.sound', { has: pp.getByRole('button', { name: 'Change file for Round intro' }) });
    await shortRow.waitFor();
    const gap = await shortRow.evaluate((row) => {
      const r = document.createRange();
      r.selectNodeContents(row.querySelector('.file'));
      return Math.round(row.querySelector('.vol').getBoundingClientRect().left - r.getBoundingClientRect().right);
    });
    assert(gap >= 0 && gap <= 16, `at 1280 a sound's short file name sits beside its volume (${gap}px between them)`);
    await ctx.close();
  }

  // ---------- Narrower windows: the clue window's slide row ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
    const np = await ctx.newPage();
    np.on('pageerror', (e) => errors.push(e.message));
    await np.goto(pathToFileURL(file).href);
    await np.getByRole('button', { name: /Try a sample game/ }).click();
    await roundTabsIn(np)
      .filter({ hasText: /^\W*Jeopardy!$/ })
      .first()
      .click();
    await np.locator('.grid .tile').first().click();
    const clue = np.getByRole('dialog', { name: 'Edit clue' });
    await clue.waitFor();
    const top = async (loc) => Math.round((await loc.boundingBox()).y);
    for (const width of [1024, 1100, 1180, 1280, 1366]) {
      await np.setViewportSize({ width, height: 768 });
      await np.waitForTimeout(150);
      const tab = await top(clue.getByRole('tab', { name: 'Question slide' }));
      const add = await top(clue.getByRole('button', { name: /Add slide/ }));
      const del = await top(clue.getByRole('button', { name: /Delete slide/ }));
      // (The buttons sit a few px below the tabs' top: the tabs are taller.)
      assert(
        add >= tab && Math.abs(add - del) <= 1,
        `at ${width} the slide's buttons are on one line, never above the tabs (tab ${tab}, ＋ Add slide ${add}, 🗑 Delete slide ${del})`,
      );
      if (width >= 1280) assert(add - tab < 20, `at ${width} the slide's buttons stay on the tabs' line (tab ${tab}, ＋ Add slide ${add})`);
    }
    await np.keyboard.press('Escape');
    await clue.waitFor({ state: 'detached' });
    // The round's 📥 Import clues… and 🖼️ Board images… stay together at the right when they wrap under Round name.
    for (const width of [1024, 1100, 1180, 1366]) {
      await np.setViewportSize({ width, height: 768 });
      await np.waitForTimeout(150);
      const imp = await np
        .locator('main')
        .getByRole('button', { name: /Import clues/ })
        .boundingBox();
      const img = await np
        .locator('main')
        .getByRole('button', { name: /Board images/ })
        .boundingBox();
      const name = await np.locator('main [data-round-name]').boundingBox();
      assert(
        Math.abs(imp.y - img.y) <= 1 && img.x > imp.x + imp.width - 1 && imp.x > name.x + name.width,
        `at ${width} 📥 Import clues… and 🖼️ Board images… sit side by side, right of Round name (${[imp, img].map((b) => `${Math.round(b.x)},${Math.round(b.y)}`).join(' and ')})`,
      );
    }
    // 🖼️ Board images and the clue window: however their headers wrap, ✕ stays in the right-hand corner, with Done
    // just before it and ↶ Undo / ↷ Redo (◀ Prev / Next ▶) together.
    const decor = np.getByRole('dialog', { name: 'Board images' });
    for (const width of [390, 800, 1024]) {
      await np.setViewportSize({ width, height: 844 });
      for (const [dialog, open, pair] of [
        [
          decor,
          () =>
            np
              .locator('main')
              .getByRole('button', { name: /Board images/ })
              .click(),
          [/Undo/, /Redo/],
        ],
        [clue, () => np.locator('.grid .tile').first().click(), [/^◀ Prev$/, /^Next ▶$/]],
      ]) {
        await open();
        await dialog.waitFor();
        await np.waitForTimeout(150);
        const box = await dialog.boundingBox();
        const x = await dialog.getByRole('button', { name: 'Close' }).boundingBox();
        const done = await dialog.getByRole('button', { name: /^Done/ }).boundingBox();
        const [a, b] = await Promise.all(pair.map((name) => dialog.getByRole('button', { name }).boundingBox()));
        const fromRight = Math.round(box.x + box.width - x.x - x.width);
        const what = (await dialog.getAttribute('aria-label')) ?? '';
        assert(fromRight <= 24, `at ${width} the ${what} window's ✕ is at its right edge (${fromRight}px from it)`);
        const mid = (r) => Math.round(r.y + r.height / 2);
        assert(
          Math.abs(mid(done) - mid(x)) <= 1 && done.x < x.x && Math.abs(mid(a) - mid(b)) <= 1,
          `at ${width} the ${what} window's Done sits just before ✕, its two step buttons on one line (middles: Done ${mid(done)}, ✕ ${mid(x)}; ${mid(a)} and ${mid(b)})`,
        );
        await np.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached' });
      }
    }
    await ctx.close();
  }

  // ---------- A reload mid-edit comes back where it was ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const rp = await ctx.newPage();
    rp.on('pageerror', (e) => errors.push(e.message));
    await rp.goto(pathToFileURL(file).href);
    await rp.getByRole('button', { name: /Try a sample game/ }).click();
    const roundTab = (name) => roundTabsIn(rp).filter({ hasText: name }).first();
    const current = () => rp.locator('nav button[aria-current="page"]').first().innerText();
    const clue = rp.getByRole('dialog', { name: 'Edit clue' });
    await roundTab(/^\W*Jeopardy!$/).click();
    await rp.locator('.grid .tile').nth(1).click();
    await clue.waitFor();
    const question = clue.locator('[data-field="q"]');
    const asked = await question.inputValue();
    await question.fill(`${asked} TYPED`);
    await rp.waitForTimeout(1200);
    await rp.reload();
    await clue.waitFor();
    assert(
      (await clue.locator('[data-field="q"]').inputValue()) === `${asked} TYPED` && /Jeopardy!/.test(await current()),
      `a reload with a clue open comes back on its round with that clue open again (${await current()})`,
    );
    await rp.keyboard.press('Escape');
    await clue.waitFor({ state: 'detached' });
    await rp.reload();
    await editorReady(rp);
    await rp.locator('.grid .tile').first().waitFor();
    assert((await clue.count()) === 0 && /Jeopardy!/.test(await current()), 'closed, the round comes back without it');
    await rp.locator('nav > button', { hasText: 'Theme' }).first().click();
    await rp.reload();
    await editorReady(rp);
    assert(/Theme/.test(await current()), `on a page such as 🎨 Theme, that page (${await current()})`);
    await ctx.close();
  }

  assert(!errors.length, 'no page errors' + (errors.length ? `: ${errors.join('; ')}` : ''));
  console.log('editorfixes: all passed');
} catch (e) {
  console.error(e);
  await failureShots('editorfixes', page);
  process.exitCode = 1;
} finally {
  await browser.close();
}
