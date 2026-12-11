// @ts-check
// A Final's own 🤫 cards and named tile and Final cards, end to end (docs/PARTNER-CLUES-SPEC.md §12.2, §14.2): the
// built app hosts a game against the real buzzer room (buzzer/ under `wrangler dev`, local), with three phones on the
// real phone page.
// In the editor, a tile's card has a Card name: its tab and its words box say it, typing it is one undo step, a name
// that repeats the answer says so (and the checklist notes it), and F2 on its tab comes back to it (Enter there goes
// back to the tab). A Final takes cards too (＋ 🤫 Card: its words box in focus, Goes to "everyone playing it"), the
// checklist's line about an empty one goes to it, 🗑 Delete card offers ↶ Undo (the last one deleted: the question
// opens, the keys on its tab), 📱 On their phone shows one as a phone gets it, 🔍 Find finds one by its words (its
// words box) or its name (its Card name box), and 🖼️ Media counts a file used only on one as used, where.
// In play, one window: a named tile card is offered by its name; the Final's panel lists its cards under the wager rows
// (above the step's buttons), each starting with everyone playing it (it follows the ticks, and their Undo), and
// 📤 Send puts one on those phones beside the wager box, by a press, with neither its name nor a file name ever reaching
// the room. 🤫 Cards › Send a card lists them once the Final's category is on screen (not from its title card, nor after
// backing out of it, when its card names never were on the host page); a host reload keeps them out under their ids. Two
// windows: the column beside the stage shows what's on them, the cards out say which Final and card each one is, never
// on the audience window. They stay out through the question (a phone's answer box under them) and the answer, and go
// when the Final ends; Ctrl+Z back into its reveals doesn't bring them back. And a 💰 Everyone wagers tile's card: Show
// question ▶ asks about it while it hasn't gone, 🤫 Cards › Send a card lists it once, by its tile, and it stays out
// until the tile closes.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  cardsTool,
  checkItem,
  confirmStrip,
  editorReady,
  flowIs,
  forgetSeen,
  goOnCheck,
  mainButton,
  mainLabel,
  openGameFile,
  packGame,
  png,
  recordSeen,
  roomStored,
  seenWhere,
  shownOf,
  startBuzzer,
  startRoomOn,
  stored,
  leaveAnswer,
  failureShots,
  assert,
  sleep,
  launchChromium,
  untilWith,
  section,
  boardIn,
  finalControlsIn,
  gameJson,
  hostPanelIn,
  inspectorIn,
  quick,
  startNewGame,
  textSlide,
  wagerTileGame,
  roundNavIn,
  roundTabsIn,
  stageBoxIn,
  statusLineIn,
  toolsRowIn,
  resultsPath,
} from './helpers.mjs';

const file = appFile();

// ---------- The game ----------

// Every card's words carry "qkzvx", its picture's file name "zfnqj": neither may ever be on stream, and no file name ever
// leaves this computer. Nor may a card's name ("Clue tip", "Leader hint") reach the room, a phone or the audience window.
const HINT = 'Hint-qkzvx words';
const SIDE = 'Side-qkzvx words';
const SECRETS = ['qkzvx', 'zfnqj'];

let ids = 0;
const box = (y) => ({ id: `e${ids++}`, x: 100, y, w: 800, h: 160, rotation: 0, opacity: 1, zIndex: 1 });
const text = (t, y = 40) => ({
  ...box(y),
  kind: 'text',
  text: t,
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
});
const image = (media, y) => ({ ...box(y), kind: 'image', media, fit: 'contain' });
const slide = (...elements) => ({ background: {}, elements });

/** Waits (up to `ms`: a slow machine takes its time) until pred() holds. */
const until = untilWith({ timeout: 20_000 });
/** An element's words on one line (a row's parts are laid out apart). */
const words = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ').trim();

const buzzer = await startBuzzer('buzzer-finalcards-');
const { base, persist } = buzzer;
let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => (errors.push(`[${name}] dialog: ${d.message()}`), d.accept()));
  return p;
};

try {
  browser = await launchChromium();

  const files = { hint: png(200, 60, 20, 300, 200) };
  const media = [{ id: 'hint', name: 'zfnqj-hint.png', mime: 'image/png', size: files.hint.length, kind: 'image' }];
  const plain = (id, q, a, extra = {}) => ({ id, value: null, type: 'standard', questionSlide: slide(text(q)), answerSlide: slide(text(a)), ...extra });
  const game = {
    id: 'g_final_cards',
    version: 2,
    title: 'Final cards',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: false,
      defaultTimerSeconds: 30,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: true, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 8,
      stream: { clueCaption: true },
      buzzer: true,
    },
    players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
    rounds: [
      {
        id: 'r1',
        name: 'Round 1',
        mode: 'board',
        values: [200, 400],
        dailyDoubleCount: 0,
        categories: [
          {
            id: 'cat0',
            title: 'Movies',
            clues: [
              plain('q_tip', 'A movie question', 'Shrek', {
                cards: [
                  { id: 't1', name: 'Clue tip', to: 'picker', ...slide(text('Tip-qkzvx words')) },
                  { id: 't2', to: 'nobody', ...slide(text('Tip2-qkzvx words')) },
                ],
              }),
              plain('q_plain', 'Another question', 'Another answer'),
            ],
          },
        ],
      },
      {
        id: 'f1',
        name: 'Final Jeopardy!',
        mode: 'final',
        category: 'Movies',
        timerSeconds: 30,
        allowNonPositive: true,
        questionSlide: slide(text('The final question')),
        answerSlide: slide(text('The final answer')),
        cards: [
          { id: 'fc1', name: 'Leader hint', to: 'playing', ...slide(text(HINT), image('hint', 400)) },
          { id: 'fc2', to: 'nobody', ...slide(text(SIDE)) },
        ],
      },
    ],
    media,
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
  };
  const packPath = resultsPath('final-cards.brainrot');
  writeFileSync(packPath, await packGame(game, files));

  // ---------- The host ----------
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  await ctx.addInitScript(recordSeen);
  const host = watch(await ctx.newPage(), 'host');
  // Everything the host tells the room.
  const states = [];
  host.on('websocket', (ws) =>
    ws.on('framesent', (f) => {
      try {
        const m = JSON.parse(f.payload);
        if (m.t === 'state') states.push(m.state);
      } catch {
        // not JSON
      }
    }),
  );
  const last = () => states.at(-1);
  /** The cards in the room's state now. */
  const cards = () => last()?.cards ?? [];
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, packPath);
  await host.getByText(/^Opened “/).waitFor();
  await editorReady(host);

  const header = host.locator('.editor > header');
  const undoTitle = () => header.getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  const undoSays = async (start) => {
    const ok = await until(async () => ((await undoTitle()) ?? '').startsWith(start));
    assert(ok, `↶ says “${start}…” (${await undoTitle()})`);
  };
  /** The checklist's lines, with what a line that sums up several holds (its tooltip). */
  const checklist = () => host.locator('nav .problem').evaluateAll((ls) => ls.map((l) => `${l.textContent} ${l.getAttribute('title') ?? ''}`).join('\n'));
  const focused = (sel) => host.waitForFunction((sel) => !!document.activeElement?.matches(sel), sel);

  // =====================================================================================================================
  // A. The editor
  // =====================================================================================================================
  section('A tile’s card names');
  await host.locator('[data-tile="0,0"]').click();
  const dialog = host.getByRole('dialog', { name: 'Edit clue' });
  await dialog.waitFor();
  const tabsOf = (where) =>
    where
      .getByRole('tablist', { name: 'Slides' })
      .getByRole('tab')
      .allInnerTexts()
      .then((t) => t.map((s) => s.trim()));
  const tabsAre = async (where, want, what) => {
    const ok = await until(async () => JSON.stringify(await tabsOf(where)) === JSON.stringify(want));
    assert(ok, `${what} (${(await tabsOf(where)).join(' | ')})`);
  };
  await tabsAre(dialog, ['Question slide', '🤫 Clue tip', '🤫 Card 2', 'Answer'], 'a named card’s tab says its name, an unnamed one its place');
  await dialog.getByRole('tab', { name: '🤫 Clue tip' }).click();
  const nameBox = dialog.getByLabel('Card name');
  assert(await until(async () => (await nameBox.inputValue()) === 'Clue tip'), 'its Card name box holds its name');
  const wordsLabel = dialog.locator('label.field', { has: host.locator('[data-field="card"]') });
  assert((await wordsLabel.innerText()).includes('🤫 Clue tip words'), 'and its words box is named for it');

  await nameBox.fill('Bonus tip');
  await tabsAre(dialog, ['Question slide', '🤫 Bonus tip', '🤫 Card 2', 'Answer'], 'renamed: its tab follows');
  await undoSays('Undo: Renamed card “Bonus tip”');
  await dialog.locator('header .value').click();
  await host.keyboard.press('Control+z');
  await tabsAre(dialog, ['Question slide', '🤫 Clue tip', '🤫 Card 2', 'Answer'], 'Ctrl+Z: its name as it was');

  // A name that gives the answer away ("Shrek").
  await nameBox.fill('Shrek tip');
  await dialog.locator('[data-name-repeats]').waitFor();
  assert(
    await until(async () => (await checklist()).includes('the name of card “Shrek tip” repeats')),
    'a name that repeats the answer says so, and the checklist notes it',
  );
  await undoSays('Undo: Renamed card “Shrek tip”');
  await dialog.locator('header .value').click();
  await host.keyboard.press('Control+z');
  assert(
    await until(async () => (await nameBox.inputValue()) === 'Clue tip' && (await dialog.locator('[data-name-repeats]').count()) === 0),
    'Ctrl+Z: Clue tip again, and the line is gone',
  );

  await dialog.getByRole('tab', { name: '🤫 Clue tip' }).focus();
  await host.keyboard.press('F2');
  await focused('[data-field="card-name"]');
  assert(true, 'F2 on its tab puts the focus in its Card name');
  await host.keyboard.press('Enter');
  await focused('[role="dialog"] [role="tab"][aria-selected="true"][data-card="1"]');
  assert(true, 'Enter there: the keys are back on its tab');
  await host.keyboard.press('F2');
  await focused('[data-field="card-name"]');
  await host.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert(true, 'Esc from the Card name box closes the clue');

  // ---------- A Final's cards ----------
  section('A Final’s cards');
  const finalTab = roundTabsIn(host, { hasText: 'Final' });
  await finalTab.click();
  const main = host.getByRole('main');
  await tabsAre(main, ['Question slide', '🤫 Leader hint', '🤫 Card 2', 'Answer'], 'the Final’s card tabs, after its question slide');
  await main.getByRole('button', { name: '＋ 🤫 Card' }).click();
  const card3 = main.getByRole('tab', { name: '🤫 Card 3' });
  await card3.waitFor();
  assert(await until(async () => (await card3.getAttribute('aria-selected')) === 'true'), '＋ 🤫 Card: 🤫 Card 3, open');
  await focused('main [data-field="card"]');
  assert(true, 'with its words box in focus');
  await undoSays('Undo: Added card 3 to Final Jeopardy!');
  const goesTo = main.getByLabel('Goes to');
  assert((await goesTo.inputValue()) === 'playing', 'it starts with everyone playing the Final');
  const goesOptions = await goesTo.locator('option').allInnerTexts();
  assert(
    JSON.stringify(goesOptions) === JSON.stringify(['everyone playing it (ticked on the wager screen)', 'nobody (I’ll choose when playing)']),
    `its Goes to: everyone playing it, or nobody (${goesOptions.join(' | ')})`,
  );

  // The checklist's line about it goes to it.
  assert(await until(async () => (await checklist()).includes('Final Jeopardy!: card 3 is empty')), 'the checklist: Final Jeopardy!: card 3 is empty');
  await host.locator('nav > button', { hasText: '🔊 Sounds' }).click();
  await card3.waitFor({ state: 'detached' });
  await host.locator('nav .problem', { hasText: 'card 3 is empty' }).click();
  await card3.waitFor();
  assert(await until(async () => (await card3.getAttribute('aria-selected')) === 'true'), 'its line opens the Final at 🤫 Card 3');
  await focused('main [data-field="card"]');
  assert(true, 'with its words box in focus');
  // The Final has an answer: the line has ⧉ beside it, a copy of the answer on that card in one undo step.
  const cardWords = () => main.locator('[data-field="card"]').inputValue();
  await host.locator('nav [data-checklist-same]').click();
  assert(await until(async () => (await cardWords()) === 'The final answer'), 'the line’s ⧉ puts a copy of the Final’s answer on card 3');
  await undoSays('Undo: Copied the answer onto card 3 of Final Jeopardy!');
  await host.keyboard.press('Control+z');
  assert(await until(async () => (await cardWords()) === ''), 'Ctrl+Z takes the copy back');

  // 🗑 Delete card, with ↶ Undo in the note.
  await main.getByRole('button', { name: '🗑 Delete card' }).click();
  await card3.waitFor({ state: 'detached' });
  const notice = host.locator('.history-notice');
  await notice.waitFor();
  assert((await words(notice)).startsWith('Deleted card 3 of Final Jeopardy!'), `🗑 Delete card: the note says so (${await words(notice)})`);
  await notice.getByRole('button', { name: /Undo/ }).click();
  await card3.waitFor();
  assert(await until(async () => (await card3.getAttribute('aria-selected')) === 'true'), 'its ↶ Undo brings it back, open');
  await main.getByRole('button', { name: '🗑 Delete card' }).click();
  await tabsAre(main, ['Question slide', '🤫 Leader hint', '🤫 Card 2', 'Answer'], 'deleted again');

  // Its last card deleted (the Answer open before it): the question opens, the keys on its tab, not at the page's top.
  await main.getByRole('tab', { name: 'Answer' }).click();
  await main.getByRole('tab', { name: '🤫 Card 2' }).click();
  await main.getByRole('button', { name: '🗑 Delete card' }).click();
  await tabsAre(main, ['Question slide', '🤫 Leader hint', 'Answer'], 'Card 2 deleted: Leader hint, beside it, opens');
  await main.getByRole('button', { name: '🗑 Delete card' }).click();
  await tabsAre(main, ['Question slide', 'Answer slide (hidden until revealed)'], 'and then the last one');
  assert(
    (await main.getByRole('tab', { name: 'Question slide' }).getAttribute('aria-selected')) === 'true',
    'the question opens, not the Answer open before the card',
  );
  await focused('main [role="tab"][aria-selected="true"][data-qslide="1"]');
  assert(true, 'with the keys on its tab');
  await host.keyboard.press('Control+z');
  await tabsAre(main, ['Question slide', '🤫 Leader hint', 'Answer'], 'Ctrl+Z: Leader hint back');
  await host.keyboard.press('Control+z');
  await tabsAre(main, ['Question slide', '🤫 Leader hint', '🤫 Card 2', 'Answer'], 'Ctrl+Z again: Card 2 back');

  // 📱 On their phone.
  await main.getByRole('tab', { name: '🤫 Leader hint' }).click();
  await main.getByRole('button', { name: '📱 On their phone' }).click();
  const phone = host.getByRole('complementary', { name: 'Card on their phone' });
  await phone.locator('img').waitFor();
  assert((await phone.innerText()).includes(HINT), '📱 On their phone: its words and its picture, as a phone gets them');
  await main.getByRole('tab', { name: '🤫 Leader hint' }).focus();
  await host.keyboard.press('F2');
  await focused('main [data-field="card-name"]');
  await host.keyboard.press('Enter');
  await focused('main [role="tab"][aria-selected="true"][data-card="1"]');
  assert(true, 'a Final’s card: F2 on its tab goes to its Card name, Enter back to its tab');

  // Use this style elsewhere › Everything in the whole game, from the Final's question, reaches its 🤫 cards: an outline
  // put on the question's text is on the Leader hint's text after it. Then Ctrl+Z twice (the push, the outline). (Each
  // main text is the slide's lowest item, and the Leader hint's picture sits below it, apart.)
  {
    const insp = inspectorIn(host);
    const outline = insp.getByRole('checkbox', { name: 'Outline', exact: true });
    await main.getByRole('tab', { name: 'Question slide' }).click();
    await main.locator('.canvas .hit').first().click();
    await outline.check();
    await host.getByRole('combobox', { name: 'Which slides get this style' }).selectOption('game-qa');
    await insp.getByRole('button', { name: 'Apply', exact: true }).click();
    await host.locator('.notice').filter({ hasText: "the game's clue text now" }).waitFor();
    await main.getByRole('tab', { name: '🤫 Leader hint' }).click();
    await main.locator('.canvas .hit').first().click();
    await outline.waitFor();
    assert(
      await outline.isChecked(),
      'Everything in the whole game, from the Final’s question, reaches its 🤫 card (the Leader hint’s text takes the outline)',
    );
    await host.keyboard.press('Control+z');
    await host.keyboard.press('Control+z');
    await main.getByRole('tab', { name: 'Question slide' }).click();
    await main.locator('.canvas .hit').first().click();
    await outline.waitFor();
    assert(await until(async () => !(await outline.isChecked())), 'Ctrl+Z twice: the push and the outline are gone');
  }

  // 🔍 Find: by its words (its words box), by its name (its Card name box).
  const findIt = async (q) => {
    // (From another page: Find has to open the Final, at the card.)
    await host.locator('nav > button', { hasText: '🔊 Sounds' }).click();
    await main.getByRole('tablist', { name: 'Slides' }).waitFor({ state: 'detached' });
    await host.keyboard.press('Control+f');
    const find = host.getByRole('combobox', { name: 'Find' });
    await find.fill(q);
    const hit = host.getByRole('listbox', { name: 'Found' }).getByRole('option').first();
    await hit.waitFor();
    const where = await words(hit);
    await find.press('Enter');
    return where;
  };
  const leaderTab = main.getByRole('tab', { name: '🤫 Leader hint' });
  let where = await findIt('Hint-qkzvx');
  assert(where.includes('Final Jeopardy! › Leader hint'), `Find finds a Final’s card by its words, at Final Jeopardy! › Leader hint (${where})`);
  await focused('main [data-field="card"]');
  assert((await leaderTab.getAttribute('aria-selected')) === 'true', 'Enter opens it, its words box in focus');
  where = await findIt('Leader');
  assert(where.includes('Final Jeopardy! › Leader hint'), `and by its name (${where})`);
  await focused('main [data-field="card-name"]');
  assert((await leaderTab.getAttribute('aria-selected')) === 'true', 'Enter opens it, its Card name box in focus');

  // 🖼️ Media: a file used only on a Final's card is used, there.
  await host.locator('nav > button', { hasText: '🖼️ Media' }).click();
  const usedBtn = host.locator('[data-place="media:hint"] [data-used]');
  await usedBtn.waitFor();
  assert((await main.getByRole('button', { name: /^🗑 Delete unused/ }).count()) === 0, '🖼️ Media: no 🗑 Delete unused, as nothing is unused');
  await usedBtn.click();
  const usedAt = (await host.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.split('\n')[0]);
  assert(
    (await usedBtn.innerText()).trim() === 'used 1× ▾' && usedAt.some((t) => t.startsWith('Final Jeopardy! › Leader hint')),
    `zfnqj-hint.png is used 1×, on the Final’s card (${usedAt.join(' | ')})`,
  );
  await host.keyboard.press('Escape');

  // =====================================================================================================================
  // B. Play, one window, against the real buzzer room
  // =====================================================================================================================
  section('Play, one window');
  await host.getByRole('button', { name: '▶ Play' }).click();
  const roomCard = host.getByRole('region', { name: 'Phone buzzers' });
  await roomCard.waitFor();
  // (What the editor showed doesn't count, nor what it still changed on its way out (↷ Redo's tooltip names a card),
  // nor what it was still to say: its last notices ("Deleted card “Leader hint”…" and their Ctrl+Z) go to the screen
  // reader in one batch 430 ms after the last, which can be after ▶ Play and the editor gone (it was on CI). The live
  // region is drawn nowhere. From here on the host page is on stream.)
  await host.locator('.editor').waitFor({ state: 'detached' });
  await forgetSeen(host);
  const code = await startRoomOn(roomCard);

  // ---------- Three phones ----------
  const heard = {};
  const join = async (label, seat) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const p = watch(await c.newPage(), label);
    heard[label] = [];
    p.on('websocket', (ws) => ws.on('framereceived', (f) => heard[label].push(String(f.payload))));
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name: seat, exact: true }).click();
    await p.locator('#me').getByText(seat).waitFor();
    return p;
  };
  const ann = await join('ann', 'Ann');
  const bob = await join('bob', 'Bob');
  const cat = await join('cat', 'Cat');
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  // (Round 1's title card first.)
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await stageBoxIn(host).locator('.tile').first().waitFor();
  const seat = Object.fromEntries(last().seats.map((x) => [x.name, x.id]));
  const cardsOn = (p) => p.locator('.card').count();
  /** For a check's message: where a page showed or said each of `found` (seenWhere), so a failure says what drew it. */
  const whereFound = async (p, found) => (found.length ? `:\n    ${(await seenWhere(p, found)).join('\n    ')}` : '');
  const offStream = async (p, name, when, more = []) => {
    const found = await shownOf(p, [...SECRETS, ...more]);
    assert(
      !found.length,
      `${when}: ${name} holds no card’s words or file name${more.length ? ', nor its name' : ''}${found.length ? ` (found ${found.join(', ')})` : ''}${await whereFound(p, found)}`,
    );
  };

  // ---------- A named tile card, offered by its name ----------
  // (Ann picks: P, then her number.)
  await host.keyboard.press('p');
  await host.keyboard.press('1');
  await stageBoxIn(host).locator('.tile[aria-label^="Movies for $200"]').click();
  const tileRow = hostPanelIn(host).locator('[data-tile-cards] [data-tile-card="1"]');
  await tileRow.waitFor();
  assert((await words(tileRow)).startsWith('Clue tip ·'), `the tile’s panel names its card (${await words(tileRow)})`);
  assert((await tileRow.getByRole('button', { name: 'Send card “Clue tip”', exact: true }).count()) === 1, 'its 📤 Send says which: Send card “Clue tip”');
  assert((await tileRow.getByRole('button', { name: 'Card “Clue tip” to Ann' }).getAttribute('aria-pressed')) === 'true', 'and it starts with the picker, Ann');
  await host.keyboard.press('Shift+Escape');
  await boardIn(stageBoxIn(host)).waitFor();
  assert(!(await host.getByRole('alertdialog').count()) && !(await confirmStrip(host).count()), 'nothing went: Shift+Esc puts the tile back without asking');

  // ---------- The Final's title card: its category isn't on screen, nor are its cards' names ----------
  const tools = toolsRowIn(host);
  const ct = cardsTool(host);
  const toFinal = async () => {
    await sleep(450);
    await roundNavIn(host).locator('button', { hasText: '▶' }).click();
    await confirmStrip(host).waitFor();
    await sleep(450);
    await leaveAnswer(host).click();
  };
  /** 🤫 Cards › Send a card has nothing made in the editor to pick: none of the Final's cards (and no tile played). */
  const noneFromEditor = async (when) => {
    const d = await ct.openSend();
    assert(await d.getByRole('radio', { name: 'One made in the editor' }).isDisabled(), `${when}: 🤫 Cards › Send a card lists none of the Final’s cards`);
    await host.keyboard.press('Escape');
    await d.waitFor({ state: 'detached' });
  };
  await toFinal();
  await statusLineIn(host, { hasText: 'Title card' }).waitFor();
  await noneFromEditor('the Final’s title card');
  // ◀ Previous round from its title card: its category never went on screen.
  await sleep(450);
  await roundNavIn(host).locator('button', { hasText: 'Previous round' }).click();
  await boardIn(stageBoxIn(host)).waitFor();
  await noneFromEditor('back on the board from its title card');
  const named = await shownOf(host, ['Leader hint']);
  assert(!named.length, `nor were its cards’ names ever on the host page${await whereFound(host, named)}`);

  // ---------- The Final's wager screen (no title card the second time): its cards, under the wager rows ----------
  await toFinal();
  await finalControlsIn(host).locator('.wagers input[data-wager]').first().waitFor();
  const panel = host.locator('[data-final-cards]');
  await panel.waitFor();
  const row1 = panel.locator('[data-tile-card="1"]');
  const row2 = panel.locator('[data-tile-card="2"]');
  assert(
    (await words(row1)).includes('Leader hint · 1 line of words, 1 picture'),
    `the Final’s panel: Leader hint, counted, never said (${await words(row1)})`,
  );
  const chipOn = (row, name, who) =>
    row
      .getByRole('button', { name: `${name} to ${who}`, exact: true })
      .getAttribute('aria-pressed')
      .then((a) => a === 'true');
  const allOn = async () =>
    (await chipOn(row1, 'Card “Leader hint”', 'Ann')) && (await chipOn(row1, 'Card “Leader hint”', 'Bob')) && (await chipOn(row1, 'Card “Leader hint”', 'Cat'));
  assert(await until(allOn), 'it starts with everyone playing: Ann, Bob and Cat');
  assert(
    (await words(row2)).startsWith('Card 2 ·') && (await words(row2)).includes('nobody yet'),
    `an unnamed card set to nobody: Card 2, nobody yet (${await words(row2)})`,
  );
  const order = await host.evaluate(() => {
    const [w, c, s] = [document.querySelector('.fj .wagers'), document.querySelector('[data-final-cards]'), document.querySelector('.fj > .row:last-child')];
    return !!(
      w &&
      c &&
      s &&
      w.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING &&
      c.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
  assert(order, 'the panel comes after the wager rows, before the step’s buttons');

  // Who plays, ticked and unticked: the card follows (and its Undo).
  await host.locator('[data-plays="p3"]').click();
  assert(await until(async () => !(await chipOn(row1, 'Card “Leader hint”', 'Cat'))), 'Cat unticked: she’s off the card');
  await statusLineIn(host).click();
  await host.keyboard.press('Control+z');
  assert(await until(async () => (await host.locator('[data-plays="p3"]').isChecked()) && (await allOn())), 'Ctrl+Z: Cat plays again, and she’s back on it');
  await offStream(host, 'the host page in one window', 'the Final’s cards listed');
  assert(
    (await statusLineIn(host).locator('[data-viewers]').textContent()).includes('never what’s on it'),
    'the status line’s ⚠ Viewers see this chip says viewers can read a card’s name here, never what’s on it',
  );

  // ---------- 📤 Send: to everyone playing, beside the wager box ----------
  assert(!cards().length, 'nothing went by itself');
  await row1.getByRole('button', { name: 'Send card “Leader hint”', exact: true }).click();
  await host.waitForFunction(() => /Card “Leader hint” sent to Ann, Bob, Cat/.test(document.getElementById('live-region')?.dataset.said ?? ''));
  assert(true, 'a screen reader hears Card “Leader hint” sent to Ann, Bob, Cat');
  assert(await until(() => cards().length === 1), 'sent: the room’s state holds one card');
  const c1 = cards()[0];
  assert(
    /^sc:/.test(c1.id) && JSON.stringify(c1.to) === JSON.stringify([{ seat: seat.Ann }, { seat: seat.Bob }, { seat: seat.Cat }]) && c1.text === HINT,
    'to Ann’s, Bob’s and Cat’s seats, with its words',
  );
  assert(!['Leader hint', 'Clue tip', 'zfnqj'].some((w) => JSON.stringify(states).includes(w)), 'neither a card’s name nor a file name ever goes to the room');
  assert(await until(async () => /listed as Card 1/.test(await words(row1))), `its row says it went, listed as Card 1 (${await words(row1)})`);
  assert(!(await roomStored(persist, 'Leader hint')), 'nor does the room ever store its name');

  const cover = ann.getByRole('button', { name: 'Tap to see' });
  await cover.waitFor();
  await ann.locator('#wager-form').waitFor();
  assert((await ann.locator('.card').isVisible()) && (await ann.locator('#wager-form').isVisible()), 'Ann’s phone: the card and her wager box, both');
  await cover.tap();
  await ann.getByText(HINT).waitFor();
  assert(true, 'tapped: its words');
  await ann.locator('#wager-in').fill('300');
  await ann.locator('#wager-send').click();
  await host.locator('[data-phone-wager="p1"]', { hasText: 'from phone' }).waitFor();
  // (Bob and Cat, on $0, can wager up to $2,000: nothing is filled in for them, so the wagers wait on them.)
  const bobBox = finalControlsIn(host).locator('input[data-wager="p2"]');
  const catBox = finalControlsIn(host).locator('input[data-wager="p3"]');
  assert((await bobBox.inputValue()) === '' && (await catBox.inputValue()) === '', 'Bob and Cat on $0 have no 0 filled in: they can wager up to $2,000');
  await finalControlsIn(host).locator('[data-wagers-line]', { hasText: 'Waiting on Bob’s phone & Cat’s phone' }).waitFor();
  // A click on the stage never shows the Final's question: the status line says what to do (the box's first line, under
  // it, says whose: names only).
  const note = statusLineIn(host).locator('[data-click-note]');
  await stageBoxIn(host).click();
  const clickedAt = Date.now();
  await note.filter({ hasText: 'Type their wagers in the boxes below, or untick them to sit out' }).waitFor();
  assert(
    !(await note.innerText()).includes('300') && (await statusLineIn(host, { hasText: 'Question on screen' }).count()) === 0,
    `a click on the wagers says what to do, never Ann’s amount, and the question stays off (${await note.innerText()})`,
  );
  await finalControlsIn(host).locator('input[data-wager="p2"]').fill('200');
  await finalControlsIn(host).locator('input[data-wager="p3"]').fill('100');
  assert(true, 'Ann wagers from her phone, the host types Bob’s and Cat’s');
  // All in: the box's line says so, and a click on the stage says the blue button is next (the keys stay in Cat's box).
  await finalControlsIn(host).locator('[data-wagers-in]', { hasText: '✓ All 3 wagers in' }).waitFor();
  // (Past the stage's double-click guard: a click on it under half a second after the last one is that one's rest.)
  await sleep(Math.max(0, 500 - (Date.now() - clickedAt)));
  await stageBoxIn(host).click();
  await note.filter({ hasText: 'All wagers in: Show question ▶ (N)' }).waitFor();
  assert(
    (await host.evaluate(() => document.activeElement?.matches('.fj input[data-wager="p3"]'))) &&
      (await statusLineIn(host, { hasText: 'Question on screen' }).count()) === 0,
    'all in: the wagers box says “✓ All 3 wagers in”, a click on the stage “All wagers in: Show question ▶ (N)”, the question still off and the keys still in Cat’s box',
  );

  // ---------- Card 2: nobody at first, to Bob by his chip ----------
  await row2.getByRole('button', { name: 'Card 2 to Bob', exact: true }).click();
  await row2.getByRole('button', { name: 'Send card 2', exact: true }).click();
  assert(await until(() => cards().length === 2), 'Card 2 to Bob: the room holds two cards');
  const c2 = cards()[1];
  assert(
    JSON.stringify(c2.to) === JSON.stringify([{ seat: seat.Bob }]) && c2.text === SIDE && cards()[0].id === c1.id,
    'Card 2 goes to Bob’s seat only, Card 1 keeps its id',
  );
  assert(await until(async () => (await cardsOn(bob)) === 2), 'Bob’s phone has both');
  assert(!heard.ann.join('').includes('Side-qkzvx') && !heard.cat.join('').includes('Side-qkzvx'), 'Ann’s and Cat’s phones never get anything of it');

  // ---------- 🤫 Cards › Send a card: the Final's cards, once its category is on screen ----------
  const openSend = async () => {
    const d = await ct.openSend();
    await d.getByRole('radio', { name: 'One made in the editor' }).check();
    return d;
  };
  let send = await openSend();
  let pick = send.getByRole('combobox', { name: 'The card to send' });
  const options = await pick.locator('option').allInnerTexts();
  assert(
    JSON.stringify(options) === JSON.stringify(['Final Jeopardy! · Leader hint · 1 line of words, 1 picture', 'Final Jeopardy! · Card 2 · 1 line of words']),
    `🤫 Cards › Send a card lists the Final’s cards by name, counted (no tile played: none of a tile’s) (${options.join(' | ')})`,
  );
  await offStream(host, 'the host page in one window', '🤫 Cards › Send a card open');
  await host.keyboard.press('Escape');
  await send.waitFor({ state: 'detached' });

  // ---------- A host reload: both stay out, under their ids ----------
  // (Autosaved before the reload.)
  await until(async () => ((await stored(host))?.session?.cards ?? []).length === 2);
  const n = states.length;
  await host.reload();
  await host.getByRole('button', { name: 'Resume game' }).click();
  await host.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await hostPanelIn(host).waitFor();
  assert(
    await until(() => states.length > n && JSON.stringify(cards().map((c) => c.id)) === JSON.stringify([c1.id, c2.id])),
    'reloaded: both cards are out under the same ids',
  );
  await panel.waitFor();
  assert(
    await until(async () => /listed as Card 1/.test(await words(row1)) && /listed as Card 2/.test(await words(row2))),
    'and the Final’s panel says both went',
  );

  // =====================================================================================================================
  // C. Two windows
  // =====================================================================================================================
  section('Two windows');
  // (From the panel, not a box the focus may be in: A would be typed there.)
  await statusLineIn(host).click();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.keyboard.press('a')]);
  watch(aud, 'audience');
  await aud.waitForLoadState('domcontentloaded');
  await aud.locator('.final-sub, .slide-area').first().waitFor();
  const info = host.locator('[data-final-cards-info]');
  await info.waitFor();
  const infoText = await words(info);
  assert(
    ['Leader hint', HINT, 'zfnqj-hint.png'].every((w) => infoText.includes(w)),
    `the column beside the stage shows what’s on the Final’s cards (${infoText})`,
  );
  const outList = await ct.openOutNow();
  const outRow = outList.locator('[data-card-out="Card 1"]');
  assert(
    (await outRow.locator('[data-card-from]').innerText()).trim() === '· Final Jeopardy! · Leader hint',
    `the cards out: Card 1 is the Final’s Leader hint (${await words(outRow)})`,
  );
  assert((await words(outRow)).includes('until the Final ends'), 'and it lasts until the Final ends');
  await host.keyboard.press('Escape');
  await outList.waitFor({ state: 'detached' });
  send = await openSend();
  pick = send.getByRole('combobox', { name: 'The card to send' });
  const groups = await pick.locator('optgroup').evaluateAll((gs) => gs.map((g) => /** @type {HTMLOptGroupElement} */ (g).label));
  assert(JSON.stringify(groups) === JSON.stringify(['On tiles', 'In Finals']), `two windows: On tiles, then In Finals (${groups.join(' | ')})`);
  const onTiles = await send.locator('optgroup[label="On tiles"] option').allInnerTexts();
  assert(onTiles.includes('Movies $200 · Clue tip · 1 line of words'), `On tiles: a tile’s card by its name (${onTiles.join(' | ')})`);
  await host.keyboard.press('Escape');
  await send.waitFor({ state: 'detached' });
  await offStream(aud, 'the audience window', 'the Final’s cards out and looked at', ['Leader hint', 'Clue tip']);
  await aud.close();

  // =====================================================================================================================
  // D. Through the Final, and its end
  // =====================================================================================================================
  section('Through the Final');
  const next = async (label) => {
    await host.waitForFunction(
      (l) =>
        document.querySelector('.panel [data-next]')?.textContent?.startsWith(l) &&
        !(/** @type {HTMLButtonElement | null} */ (document.querySelector('.panel [data-next]'))?.disabled),
      label,
    );
    await mainButton(host).click();
  };
  await next('Show question ▶');
  await statusLineIn(host, { hasText: 'Question on screen' }).waitFor();
  // (The question locks the phones' wagers: the room is told, the cards with it.)
  assert(await until(() => last()?.wager?.open === false && cards().length === 2), 'the question: both cards stay out');
  assert(await until(async () => (await cardsOn(bob)) === 2), 'and on Bob’s phone');
  // Players type their answers (on by default): Bob's answer box comes under his two cards, and he sends from it.
  await bob.locator('#answer-form').waitFor();
  const [cardsBox, answerBox] = [await bob.locator('#cards').boundingBox(), await bob.locator('#answer-form').boundingBox()];
  assert(
    cardsBox.y + cardsBox.height <= answerBox.y + 1,
    `Bob’s answer box is under both cards (cards end at ${Math.round(cardsBox.y + cardsBox.height)}px, the box starts at ${Math.round(answerBox.y)}px)`,
  );
  assert(
    (await bob.locator('#clue').innerText()) === 'The final question' && (await bob.locator('#clue-cap').innerText()) === 'Final Jeopardy! · Movies',
    'over them, the question and what’s on (“Final Jeopardy! · Movies”)',
  );
  // (Short lines over a long one, 197 characters in all, near the 200 a phone takes.)
  const BOB_LONG =
    'Bob-answer it was the one with the dog that drove the bus across the bridge in the rain and then the whole town came out to watch it go by that grey afternoon, and nobody ever forgot that day';
  const BOB_ANSWER = `Yes\nNo\n${BOB_LONG}`;
  if (!(BOB_ANSWER.length > 190 && BOB_ANSWER.length <= 200))
    throw new Error(`Bob's answer is ${BOB_ANSWER.length} characters: it should be just under the 200 a phone takes`);
  await bob.locator('#answer-in').fill(BOB_ANSWER);
  await bob.locator('#answer-send').click();
  assert(
    await until(() => last()?.answers?.seats?.find((x) => x.id === seat.Bob)?.got === 1),
    'Bob sends his answer: the host took it (the room is told it has it)',
  );
  // Ann's and Cat's answers aren't in: 👁 Reveal answer asks first (⏱️ 10 more seconds). (On a phone's width, 390×844:
  // its lines and its “Don't ask” tick get the card's whole width, and a tap where the blue button was presses nothing.)
  await host.setViewportSize({ width: 390, height: 844 });
  // (A phone has no mouse: its keys and the “Next time: …” line go, as app.css's (hover: none) does.)
  const touchLook = await host.addStyleTag({ content: 'kbd:not(td > kbd), .not-touch { display: none !important; }' });
  await host.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('👁 Reveal answer'));
  const mainAt = await mainButton(host).boundingBox();
  await next('👁 Reveal answer');
  await checkItem(host, 'answers').waitFor();
  const coming = await checkItem(host, 'answers').innerText();
  assert(
    coming.includes('1 of 3 phones answered') && !coming.includes('Bob-answer'),
    `👁 Reveal answer with answers still coming asks first, names and counts only (${coming})`,
  );
  await goOnCheck(host, { ready: true }).waitFor();
  const narrow = await goOnCheck(host).evaluate((card, r) => {
    const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button, label, input');
    // (Taller than its room, what's left scrolls: at its end, the tick is whole, one line at the card's width.)
    const sc = card.querySelector('.scroll');
    sc.scrollTop = sc.scrollHeight;
    const box = sc.getBoundingClientRect();
    const tick = card.querySelector('.tick-row')?.getBoundingClientRect();
    return {
      pad: getComputedStyle(sc).paddingRight,
      tick: !!tick && tick.top >= box.top - 1 && tick.bottom <= box.bottom + 1 && tick.right <= box.right + 1 && tick.height < 40,
      under: t ? t.textContent.trim() : '',
    };
  }, mainAt);
  assert(narrow.pad === '0px' && narrow.tick, `a phone's width: the answers check's lines and tick take its whole width (${JSON.stringify(narrow)})`);
  // (Its tick's words lie where the blue button was: a nervous second tap there ticks nothing, it only flashes the card.)
  await host.mouse.click(mainAt.x + mainAt.width / 2, mainAt.y + mainAt.height / 2);
  await host.waitForTimeout(200);
  assert(
    (await goOnCheck(host).locator('.tick-row input').isChecked()) === false && (await checkItem(host, 'answers').count()) === 1,
    `a phone's width: a tap where the blue button was ticks nothing, the check still asks (under it: ${narrow.under || 'nothing'})`,
  );
  // Ann's and Cat's come in with the check open: its line says they're all in (not the count from before).
  for (const [p, a] of [
    [ann, 'Ann-answer'],
    [cat, 'Cat-answer'],
  ]) {
    await p.locator('#answer-in').fill(a);
    await p.locator('#answer-send').click();
  }
  await checkItem(host, 'answers').filter({ hasText: 'All phones answered' }).waitFor({ timeout: 10000 });
  assert(
    !(await checkItem(host, 'answers').innerText()).includes('1 of 3'),
    `the last answer in with the check open: “All phones answered” (${(await checkItem(host, 'answers').innerText()).replace(/\s+/g, ' ')})`,
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await host.keyboard.press('r');
  await statusLineIn(host, { hasText: 'Answer on screen' }).waitFor();
  await touchLook.evaluate((el) => el.remove());
  await host.setViewportSize({ width: 1400, height: 900 });
  await next('Start player reveals ▶');
  await finalControlsIn(host).locator('.pl').first().waitFor();
  // (The reveals keep the wagers locked on the phones: the room is told, the cards with it.)
  assert(
    await until(() => last()?.wager?.open === false && cards().length === 2 && last()?.answers?.open === false),
    'the answer, then the reveals: both cards stay out (and the answers and wagers are locked)',
  );
  const marked = states.flatMap((s) => (s.cards ?? []).filter((c) => !c.open));
  assert(
    !marked.length && !(await bob.locator('body').innerText()).includes('answer’s on screen'),
    'never marked “the answer’s on screen”: not to the room, not on Bob’s phone',
  );
  await panel.waitFor();
  assert(/listed as Card 1/.test(await words(row1)), 'the reveals: the Final’s panel is still there, under the rows');
  // The first one's answer or wager up (a click on the spotlit card, as N): their verdict is due, in their row only
  // (✔ Right then ✘ Wrong, neither blue); the blue button is Next player ▶, and nothing in the main cell is ✔ or ✘.
  await stageBoxIn(host).locator('.spot').click();
  const spot = finalControlsIn(host).locator('.pl.cur');
  await host.waitForFunction(
    () =>
      document.querySelector('.fj .pl.cur [aria-label^="✔ Right"]') &&
      !document.querySelector('.fj .pl.cur [aria-pressed="true"]') &&
      document.querySelector('.panel [data-next]')?.textContent?.startsWith('Next player ▶'),
  );
  const verdicts = await spot
    .locator('button.good, button.bad')
    .evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}${b.classList.contains('primary') ? ' (blue)' : ''}`));
  assert(
    (await flowIs(host, 'Next player ▶')) && verdicts.join(' | ') === '✔ Right | ✘ Wrong' && !/[✔✘]/.test(await mainLabel(host)),
    `the reveals, a verdict due: ✔ Right and ✘ Wrong in the spotlit row, in that order, neither blue, and the blue button Next player ▶ (${verdicts.join(' | ')}; ${await mainLabel(host)})`,
  );
  // A click on the card again never judges: the check asks for the verdict (a must, no “anyway”).
  await host.waitForTimeout(500);
  await stageBoxIn(host).locator('.spot').click();
  await checkItem(host, 'verdict').waitFor();
  assert(
    (await finalControlsIn(host).locator('.pl button[aria-pressed="true"]').count()) === 0,
    'a click on the spotlit card with their verdict due asks for it, and judges nobody',
  );
  await host.keyboard.press('Escape');
  await goOnCheck(host).waitFor({ state: 'detached' });
  await spot.locator('button.good').click();
  await finalControlsIn(host).locator('.pl button[aria-pressed="true"]').first().waitFor();
  const judgedNow = await finalControlsIn(host).locator('.pl button[aria-pressed="true"]').count();
  assert(
    judgedNow === 1 && (await mainLabel(host)) === 'Next player ▶',
    `the row's ✔ Right judges one player (${judgedNow} judged; the main button: ${await mainLabel(host)})`,
  );
  // Bob's typed answer on the stage: two short lines over a long one, near the most a phone takes, fit the answer's room
  // on their own lines (every word in sight, never cut off at the top and bottom); the card keeps its size.
  const spotBox = () =>
    stageBoxIn(host)
      .locator('.spot')
      .evaluate((e) => Math.round(e.getBoundingClientRect().height));
  await finalControlsIn(host).locator('.pl', { hasText: 'Bob' }).locator('button.name').click();
  await stageBoxIn(host).locator('.spot-name', { hasText: 'Bob' }).waitFor();
  await host.waitForTimeout(450);
  const cardH = await spotBox();
  await host.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('Show their answer ▶'));
  await mainButton(host).click();
  await stageBoxIn(host).locator('.spot-answer', { hasText: 'nobody ever forgot' }).waitFor();
  const bobSpot = await stageBoxIn(host)
    .locator('[data-spot-answer]')
    .evaluate((/** @type {HTMLElement} */ e) => ({
      text: e.innerText,
      fits: e.scrollHeight <= e.clientHeight && e.querySelector('.lines').getBoundingClientRect().height <= e.getBoundingClientRect().height + 1,
      size: e.style.fontSize,
    }));
  assert(
    bobSpot.fits && bobSpot.text === `“Yes\nNo\n${BOB_LONG}”` && parseFloat(bobSpot.size) > 28 && (await spotBox()) === cardH,
    `Bob's answer (two short lines over a long one, near the most a phone takes) goes up on its own lines, every word in sight above the smallest size, the card keeping its size (${JSON.stringify(bobSpot)}, card ${cardH}px)`,
  );
  // (The others judged without Show answer, as a rude one may be: it ends all the same.)
  for (const who of ['Ann', 'Bob', 'Cat']) {
    const right = host.getByRole('button', { name: `✔ Right: ${who}` });
    if ((await right.getAttribute('aria-pressed')) !== 'true') await right.click();
  }
  // (Everyone judged: the blue button finishes, at a click.)
  await host.waitForFunction(() => document.querySelector('.panel [data-next]')?.textContent?.startsWith('🏆 Results ▶'));
  await mainButton(host).click();
  const ended = statusLineIn(host, { hasText: 'Game over' });
  await ended.waitFor();
  assert(await until(async () => !cards().length && (await stored(host))?.session?.phase === 'end'), 'the Final ends: its cards go with it');
  assert(await until(async () => !(await cardsOn(ann)) && !(await cardsOn(bob)) && !(await cardsOn(cat))), 'and every phone drops them');
  await statusLineIn(host).click();
  await host.keyboard.press('Control+z');
  await finalControlsIn(host).locator('.pl').first().waitFor();
  await panel.waitFor();
  assert(
    await until(async () => (await row1.getByRole('button', { name: 'Send card “Leader hint”', exact: true }).count()) === 1),
    'Ctrl+Z back into its reveals: its cards don’t come back, 📤 Send is offered again',
  );
  assert(!cards().length, 'and the room holds none');

  // =====================================================================================================================
  // E. A 💰 Everyone wagers tile's card
  // =====================================================================================================================
  section('A 💰 Everyone wagers tile’s card lasts until the tile closes');
  const tctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await tctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  await tctx.addInitScript(recordSeen);
  const th = watch(await tctx.newPage(), 'the tile’s host');
  const TILE_HINT = 'Meme-qkzvx words';
  await th.goto(pathToFileURL(file).href);
  await openGameFile(
    th,
    gameJson(wagerTileGame({ settings: { buzzer: true }, tile: { cards: [{ id: 'wc1', name: 'Meme hint', to: 'playing', ...textSlide(TILE_HINT) }] } })),
  );
  await th.getByText(/^Opened “/).waitFor();
  await editorReady(th);
  await th.getByRole('button', { name: '▶ Play' }).click();
  await th.locator('.editor').waitFor({ state: 'detached' });
  const tcode = await startRoomOn(th.getByRole('region', { name: 'Phone buzzers' }));
  const tphone = watch(await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true })).newPage(), 'ann at the tile');
  await tphone.goto(`${base}/${tcode}`);
  await tphone.getByRole('heading', { name: 'Tap your name' }).waitFor();
  await tphone.getByRole('button', { name: 'Ann', exact: true }).click();
  await tphone.locator('#me').getByText('Ann').waitFor();
  await startNewGame(th);
  await forgetSeen(th);
  /** The cards out, as the game in progress is saved. */
  const tout = async () => ((await stored(th))?.session?.cards ?? []).length;
  const tfc = finalControlsIn(th);
  await boardIn(stageBoxIn(th)).locator('.tile[data-cat="0"][data-row="0"]').click();
  for (const id of ['p1', 'p2', 'p3']) await tfc.locator(`input[data-wager="${id}"]`).fill('50');
  await tfc.locator('[data-wagers-in]').waitFor();
  const trow = tfc.locator('[data-final-cards] [data-tile-card="1"]');
  assert((await words(trow)).includes('Meme hint · 1 line of words'), `its card is under the wager rows, counted, never said (${await words(trow)})`);
  // Not sent yet: Show question ▶ asks first, naming the tile's card; its 📤 Send it sends it, and the question waits.
  await mainButton(th, 'Show question ▶').click();
  const tleft = checkItem(th, 'card:wc1');
  await tleft.waitFor();
  assert(
    /The tile’s card “Meme hint” hasn’t gone to .*Ann/.test(await words(tleft)) && !/final/i.test(await goOnCheck(th).innerText()),
    `Show question ▶ asks about it first, as the tile’s (${await words(tleft)})`,
  );
  await goOnCheck(th, { ready: true }).waitFor();
  await quick(th, '📤 Send it').click();
  await goOnCheck(th).waitFor({ state: 'detached' });
  await tphone.getByRole('button', { name: 'Tap to see' }).waitFor();
  assert(await until(async () => (await tout()) === 1), '📤 Send it there: it’s on Ann’s phone');
  const tsend = await cardsTool(th).openSend();
  await tsend.getByRole('radio', { name: 'One made in the editor' }).check();
  const toptions = await tsend.getByRole('combobox', { name: 'The card to send' }).locator('option').allInnerTexts();
  assert(
    JSON.stringify(toptions) === JSON.stringify(['Memes $200 · Meme hint · 1 line of words']),
    `🤫 Cards › Send a card lists it once, by its tile (${toptions.join(' | ')})`,
  );
  await th.keyboard.press('Escape');
  await tsend.waitFor({ state: 'detached' });
  for (const [label, then] of [
    ['Show question ▶', 'Question on screen'],
    ['👁 Reveal answer', 'Answer on screen'],
    ['Start player reveals ▶', 'Player reveals'],
  ]) {
    await mainButton(th, label).click();
    await statusLineIn(th, { hasText: then }).waitFor();
    assert((await tout()) === 1 && (await tphone.locator('.card').count()) === 1, `${then}: it’s still out`);
  }
  for (const who of ['Ann', 'Bob', 'Cat'])
    await tfc
      .locator('.pl')
      .getByRole('button', { name: `✔ Right: ${who}` })
      .click();
  await until(() => flowIs(th, '▦ Done ▶ board'), { what: 'everyone judged: ▦ Done ▶ board' });
  await mainButton(th).click();
  await boardIn(stageBoxIn(th)).waitFor();
  assert(await until(async () => !(await tout()) && !(await tphone.locator('.card').count())), 'the tile closes: its card goes with it, from the phone too');
  const tfound = await shownOf(th, SECRETS);
  assert(!tfound.length, `what’s on it was never on the host page${await whereFound(th, tfound)}`);
  await tctx.close();

  assert(!errors.length, `no page errors (${errors.join('; ')})`);
  console.log('Final card tests passed');
} catch (e) {
  await failureShots('finalcards', browser);
  throw e;
} finally {
  await browser?.close();
  buzzer.stop();
}
