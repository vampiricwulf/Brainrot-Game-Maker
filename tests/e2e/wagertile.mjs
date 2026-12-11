// @ts-check
// A 💰 Everyone wagers tile, made and played, end to end (docs/MERGES-4-SPEC.md, area W). The editor: the Type box and the
// tile menu's Make it a… make one (one tick there; Standard takes it off), with one 💰 badge, No Pass fixed, the ✍ tick and
// the cards of a Final, and its own 🎁 reward. Then in a show. One window: picked, it asks everyone for
// a wager under its category; N with one missing puts the keys in its box; with nobody ticked the blue button is ▦ Done ▶
// board; ↩ Back to the board leaves it to play with its wagers kept; its question (two slides), Ctrl+Z back to the
// wagers, its answer and the reveals; the judged get its 🎁 reward (a token on the plates and a 🔒 one never named), taken
// back and given again by Ctrl+Z, a new verdict and the 📜 Log; closed, its board is back with the next seat's pick, the
// same pick after an Undo of the close and after ↶ Reopen; ↩ Put back on the board names who keeps what. A tile with no
// Countdown starts no clock and no think music, one with 20 starts both, on a Redo too; a reload comes back to its step.
// At no step does the panel, a toast, the stage's menu or the 📜 Log say "Final" or name the next round. The game's own
// Final gives no reward. Two windows: the host's board marks the tile 💰, the audience window's never, nor does it have a
// wager before the reveals. And with a phone (a local buzzer room): a wager and a typed answer, then a verdict that says
// the reward too. (A team's one wager: phonewager.mjs. Its 🤫 cards: finalcards.mjs.)
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  boardIn,
  confirmStrip,
  editorReady,
  failureShots,
  finalControlsIn,
  flowIs,
  forgetSeen,
  hostPanelIn,
  keepAndLeave,
  launchChromium,
  leaveAnswer,
  logIn,
  logRowsIn,
  mainButton,
  mainLabel,
  menuLines,
  openGameFile,
  openMenu,
  packGame,
  recordSeen,
  resultsPath,
  revealAnyway,
  section,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
  statusLineIn,
  stored,
  textSlide,
  untilWith,
} from './helpers.mjs';
import { wav } from './mediafixtures.mjs';

const file = appFile();
const until = untilWith({ timeout: 10_000, every: 50 });

// ---------- The game ----------

/** A tile. @param {string} id @param {string} q @param {string} a @param {object} [more] */
const tile = (id, q, a, more = {}) => ({ id, value: null, type: 'standard', questionSlide: textSlide(q), answerSlide: textSlide(a), ...more });
/** A right answer gives 1 of this token. @param {string} field */
const give = (field) => ({ id: `rw_${field}`, do: 'stat', field, op: 'add', amount: 1 });

/** The round after the board, and the Final's: names found nowhere else. */
const NEXT = 'Zebracorn';
const LAST = 'Quokkadown';
/** A 🔒 token: never named in one window. */
const SECRET = 'Wyrmgild';
/** The think music is this long, so it can be told from the game's other sounds. */
const THINK_S = 30;
const think = wav(THINK_S, { rate: 8000, channels: 1 });

/**
 * Memes $200: a wager tile with two question slides, no Countdown and a 🎁 reward. Memes $400: one with a Countdown of 20.
 * @param {object} [settings] more settings
 * @param {object} [first] more for the first tile
 */
const showGame = (settings = {}, first = {}) => ({
  id: 'g_wager_tile',
  version: 2,
  title: 'Wager tiles',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: null,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    picker: 'seat',
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
    stream: { clueCaption: true },
    buzzer: false,
    ...settings,
  },
  players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
  statFields: [
    { id: 'f_tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true },
    { id: 'f_sec', name: SECRET, type: 'number', start: 0, audience: 'hidden', display: 'counter' },
  ],
  rounds: [
    {
      id: 'r1',
      name: 'Round one',
      mode: 'board',
      values: [200, 400],
      dailyDoubleCount: 0,
      partnerCount: 0,
      categories: [
        {
          id: 'c0',
          title: 'Memes',
          clues: [
            tile('q1', 'The first slide', 'The doge', {
              wager: true,
              extraSlides: [{ id: 'q1b', ...textSlide('The second slide') }],
              onRight: [give('f_tix'), give('f_sec')],
              ...first,
            }),
            tile('q2', 'The quick one', 'A fox', { wager: true, timerSeconds: 20 }),
          ],
        },
        { id: 'c1', title: 'Cheese', clues: [tile('q3', 'A plain one', 'Brie'), tile('q4', 'Another plain one', 'Edam')] },
      ],
    },
    { id: 'r2', name: NEXT, mode: 'slides', questionSlide: textSlide('Halfway there') },
    {
      id: 'f1',
      name: LAST,
      mode: 'final',
      category: 'Rivers',
      timerSeconds: 30,
      allowNonPositive: true,
      phoneAnswersOff: true,
      questionSlide: textSlide('The last question'),
      answerSlide: textSlide('The last answer'),
    },
  ],
  media: [{ id: 'm_think', name: 'think.wav', mime: 'audio/wav', size: think.length, kind: 'audio' }],
  audio: { finalThink: 'm_think' },
  wheels: [],
  dice: [],
  theme: {},
});
/** The game packed into a file: its path. @param {string} name @param {ReturnType<typeof showGame>} game */
async function pack(name, game) {
  const path = resultsPath(name);
  writeFileSync(path, await packGame(game, { m_think: think }));
  return path;
}

const browser = await launchChromium();
/** @type {string[]} */
const errors = [];
/** @param {import('playwright-core').Page} p @param {string} name */
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/** Opens the game in this file and presses ▶ Play. @param {import('playwright-core').Page} page @param {string} path */
async function openPlay(page, path) {
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, path);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
}

/** @type {Awaited<ReturnType<typeof startBuzzer>> | undefined} */
let buzzer;
try {
  // =====================================================================================================================
  section('The editor: the Type box makes a tile 💰 Everyone wagers, with a Final’s ✍ tick and cards');
  const ctx0 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const ed = watch(await ctx0.newPage(), 'editor');
  await ed.goto(pathToFileURL(file).href);
  await openGameFile(ed, await pack('wager-tile-editor.brainrot', showGame()));
  await ed.getByText(/^Opened “/).waitFor();
  await editorReady(ed);
  /** Cheese $200, a plain tile with a question and an answer: on the board page, and in the editor's saved game. */
  const cheese = ed.locator('.grid [data-tile="1,0"]');
  const saved = async () => (await stored(ed, 'editorDraft'))?.rounds?.[0]?.categories?.[1]?.clues?.[0];
  const undoTitle = () => ed.getByRole('button', { name: 'Undo (Ctrl+Z)' }).first().getAttribute('title');
  /** The last step is this one. @param {string} words */
  const lastStep = async (words) => {
    const ok = await until(async () => ((await undoTitle()) ?? '').startsWith(`Undo: ${words}`));
    assert(ok, `one step: “${words}” (${await undoTitle()})`);
  };
  const clueDlg = ed.getByRole('dialog', { name: 'Edit clue' });
  const closeClue = async () => {
    await clueDlg.getByRole('button', { name: /^Done/ }).click();
    await clueDlg.waitFor({ state: 'detached' });
  };
  await cheese.click();
  await clueDlg.waitFor();
  const type = clueDlg.getByRole('combobox', { name: /^Type/ });
  assert((await clueDlg.locator('[data-no-answer]').count()) === 1, 'a Standard tile: No answer is offered');
  await type.selectOption({ label: '💰 Everyone wagers' });
  await clueDlg
    .locator('[data-wager-hint]', {
      hasText: "Everyone wagers in private, then the question, then each player's answer and wager are shown. The board comes back after it",
    })
    .waitFor();
  assert((await type.locator('option:checked').innerText()) === '💰 Everyone wagers', 'its Type box says so, with a line on how it plays');
  assert((await clueDlg.locator('[data-no-answer]').count()) === 0, 'No answer isn’t offered on it');
  const noPass = clueDlg.getByLabel('🚫 No Pass (everyone must play)');
  const whyNoPass = (await noPass.locator('xpath=ancestor::label').getAttribute('title')) ?? '';
  assert(
    (await noPass.isChecked()) && (await noPass.isDisabled()) && whyNoPass.includes('everyone plays an Everyone wagers tile'),
    `🚫 No Pass is ticked and fixed, saying why (${whyNoPass})`,
  );
  const typedTick = clueDlg.getByLabel('✍ Players type their answers on their phones');
  assert(!(await typedTick.isChecked()) && !(await clueDlg.getByText('Everyone answers').count()), 'its ✍ tick has a Final’s words, off to start with');
  await typedTick.check();
  await clueDlg.getByRole('button', { name: '＋ Multiple choice' }).click();
  const markRight = clueDlg.getByRole('button', { name: 'Mark right: choice B' });
  await markRight.waitFor();
  const rightWords = (await markRight.getAttribute('title')) ?? '';
  assert(
    rightWords.includes('the reveals say whether each pick is it') && !rightWords.includes('Judge all'),
    `ticked, its choices are a Final’s (${rightWords})`,
  );
  await clueDlg.getByRole('button', { name: 'Take the choices off' }).click();
  await clueDlg.getByRole('button', { name: '＋ 🤫 Card' }).click();
  const goesTo = clueDlg.getByLabel('Goes to');
  await goesTo.waitFor();
  const goes = await goesTo.locator('option').allInnerTexts();
  assert(
    (await goesTo.inputValue()) === 'playing' && goes.join(' | ') === 'everyone playing it (ticked on the wager screen) | nobody (I’ll choose when playing)',
    `a new card goes to everyone playing, or nobody (${goes.join(' | ')})`,
  );
  await clueDlg.locator('[data-field="card"]').fill('A nudge');

  section('The editor: its 🎁 chip, as any tile’s, for every player judged right');
  const chip = clueDlg.locator('[data-clue-reward]');
  const chipWords = (await chip.getAttribute('title')) ?? '';
  assert(
    chipWords === 'What every player judged right also gets (tokens), with the wager they win. Blank: its category’s, else its row’s',
    `its tooltip says who gets it (${chipWords})`,
  );
  await chip.click();
  const rewardDlg = ed.locator('[data-reward-dialog]');
  await rewardDlg.getByLabel('Its own…').check();
  await rewardDlg.getByRole('button', { name: '＋ Tokens' }).click();
  await rewardDlg.getByRole('button', { name: 'Done' }).click();
  await rewardDlg.waitFor({ state: 'detached' });
  assert((await chip.innerText()).includes('🎟'), `a reward set there shows on it (${await chip.innerText()})`);
  await closeClue();

  section('The editor: one 💰 badge on the board page, and the tile’s menu');
  /** The badges on the tile, in order. */
  const badges = async () => (await cheese.locator('.val .dd').allInnerTexts()).map((t) => t.trim()).join(' ');
  const said = async () => (await cheese.getAttribute('aria-label')) ?? '';
  assert((await badges()) === '🎁 💰', `its reward and one 💰, no ✍ nor 🚫 (${await badges()})`);
  assert((await cheese.locator('[title="Everyone wagers"]').count()) === 1, 'the 💰’s tooltip: Everyone wagers');
  assert((await said()).includes(', everyone wagers') && !(await said()).includes('everyone answers'), `and its name says the same (${await said()})`);
  /** The lines of the tile's menu that say what it is. */
  const kinds = async () => {
    await cheese.click({ button: 'right' });
    return (await menuLines(ed)).filter((l) => /Standard|Everyone|Players type|No Pass/.test(l)).join(' | ');
  };
  /** Press a line of the open menu. @param {string} name */
  const pick = async (name) => {
    await openMenu(ed).getByRole('menuitem', { name, exact: true }).click();
    await openMenu(ed).waitFor({ state: 'detached' });
  };
  const asWager = await kinds();
  assert(
    asWager === 'Standard | ✓ 💰 Everyone wagers | ✓ ✍ Players type their answers | ✓ 🚫 No Pass (off)',
    `its menu: 💰 alone is ticked among the kinds, ✍ in a Final’s words, No Pass fixed (${asWager})`,
  );
  await pick('✓ ✍ Players type their answers');
  await lastStep('Typed answers off for Cheese $200');
  await ed.keyboard.press('Control+z');
  if (!(await until(async () => !(await undoTitle())?.includes('Typed answers off')))) throw new Error(`Ctrl+Z took nothing back (${await undoTitle()})`);
  const again = await kinds();
  assert(again === asWager, `Ctrl+Z ticks it again (${again})`);
  await pick('Standard');
  await lastStep('Made Cheese $200 a standard tile');
  const plain = await until(
    async () => {
      const c = await saved();
      return !!c && !('wager' in c) && c.cards?.[0]?.to === 'nobody' && c.onRight?.[0]?.field === 'f_tix';
    },
    { timeout: 10_000, every: 100 },
  );
  assert(
    plain,
    `Standard takes it off: its card goes to nobody, its 🎁 stays (${JSON.stringify({ ...(await saved()), questionSlide: 0, answerSlide: 0, cards: 0 })})`,
  );
  assert((await badges()) === '🎁 ✍', `and its ✍ tick is Everyone answers again (${await badges()})`);
  const asPlain = await kinds();
  assert(asPlain === '✓ Standard | 💰 Everyone wagers | ✓ ✍ Everyone answers | ✓ 🚫 No Pass (off)', `in its menu Standard is ticked, 💰 not (${asPlain})`);
  await pick('💰 Everyone wagers');
  await lastStep('Made Cheese $200 an Everyone wagers tile');
  assert((await badges()) === '🎁 💰', `Make it a… 💰 Everyone wagers makes it one again, its 🎁 kept (${await badges()})`);

  section('A tile made in the editor plays as one');
  // (Cheese $400 gets No answer first, for the section after this one.)
  await ed.locator('.grid [data-tile="1,1"]').click();
  await clueDlg.locator('[data-no-answer]').check();
  await closeClue();
  await ed.getByRole('button', { name: '▶ Play' }).click();
  await startNewGame(ed);
  await boardIn(stageBoxIn(ed)).locator('.tile[data-cat="1"][data-row="0"]').click();
  await finalControlsIn(ed).locator('.wagers').waitFor();
  await statusLineIn(ed).getByText('Everyone wagers · Cheese $200').waitFor();
  await stageBoxIn(ed).locator('.final-label', { hasText: 'EVERYONE WAGERS' }).waitFor();
  assert(true, 'picked in a show, everyone wagers on it');

  section('A No answer tile open in a show, made one in the editor: it plays on as a plain clue, its answer there to reveal');
  await finalControlsIn(ed).locator('[data-wager-back]').click();
  await boardIn(stageBoxIn(ed)).locator('.tile[data-cat="1"][data-row="1"]').click();
  await stageBoxIn(ed).getByText('Another plain one').waitFor();
  assert(await until(() => flowIs(ed, '▦ Done ▶ board')), `No answer: the blue button is ▦ Done ▶ board (${await mainLabel(ed)})`);
  await ed.getByRole('button', { name: 'Exit' }).click();
  await keepAndLeave(ed);
  await editorReady(ed);
  await ed.locator('.grid [data-tile="1,1"]').click();
  await type.selectOption({ label: '💰 Everyone wagers' });
  await closeClue();
  await ed.getByRole('button', { name: 'Resume with my edits' }).click();
  await ed.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await hostPanelIn(ed).waitFor();
  await stageBoxIn(ed).getByText('Another plain one').waitFor();
  assert(await until(() => flowIs(ed, '👁 Reveal answer')), `the blue button offers its answer (${await mainLabel(ed)})`);
  await mainButton(ed).click();
  await stageBoxIn(ed).getByText('Edam').waitFor();
  assert((await ed.getByText('Nothing to reveal').count()) === 0, 'and shows it');
  await ctx0.close();

  // =====================================================================================================================
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(recordSeen);
  const page = watch(await ctx.newPage(), 'one window');
  const packed = await pack('wager-tile.brainrot', showGame());
  await openPlay(page, packed);
  await startNewGame(page);

  const stage = stageBoxIn(page);
  const board = boardIn(stage);
  const fc = finalControlsIn(page);
  /** @param {number} cat @param {number} row */
  const tileAt = (cat, row) => board.locator(`.tile[data-cat="${cat}"][data-row="${row}"]`);
  const line = () => statusLineIn(page).innerText();
  /** @param {string} words */
  const lineSays = async (words) => {
    if (!(await until(async () => (await line()).includes(words)))) throw new Error(`the status line never said “${words}” (${await line()})`);
  };
  /** The blue button says this. @param {string} label */
  const mainIs = async (label) => {
    if (!(await until(() => flowIs(page, label)))) throw new Error(`the blue button never said “${label}” (${await mainLabel(page)})`);
  };
  /** The keys back to the host (out of any box). */
  const keysBack = () => statusLineIn(page).click({ position: { x: 4, y: 4 } });
  /** @param {Record<string, number>} wagers */
  const typeWagers = async (wagers) => {
    for (const [id, n] of Object.entries(wagers)) await fc.locator(`input[data-wager="${id}"]`).fill(String(n));
    await fc.locator('[data-wagers-in]').waitFor();
    await keysBack();
  };
  /** Each player's 🎟 on their plate (the stage's, at 0 too). */
  const tix = async () => {
    /** @type {number[]} */
    const out = [];
    for (const id of ['p1', 'p2', 'p3']) {
      const chip = stage.locator(`.plate[data-player-id="${id}"] [data-plate-chip="token"][data-token="f_tix"]`);
      out.push((await chip.count()) === 1 ? Number((await chip.innerText()).replace(/\D/g, '')) : -1);
    }
    return out.join(' ');
  };
  /** Each player's score, as the game in progress is saved. */
  const points = async () => {
    const s = (await stored(page))?.session;
    /** @type {Record<string, number>} */
    const of = { p1: 0, p2: 0, p3: 0 };
    for (const e of s?.scoreLog ?? []) if (!e.undone) of[e.playerId] += e.delta;
    return [of.p1, of.p2, of.p3].join(' ');
  };
  /** @param {string} tokens the 🎟 on the plates @param {string} scores @param {string} what */
  const have = async (tokens, scores, what) => {
    const ok = await until(async () => (await tix()) === tokens && (await points()) === scores);
    assert(ok, `${what}: 🎟 ${tokens}, scores ${scores} (🎟 ${await tix()}, scores ${await points()})`);
  };
  // (Its name goes on with the reward it gives: "✔ Right: Ann, also gives 🎟 1 · a token".)
  /** @param {string} who */
  const right = (who) => fc.locator('.pl').getByRole('button', { name: `✔ Right: ${who}` });
  /** @param {string} who */
  const wrong = (who) => fc.locator('.pl').getByRole('button', { name: `✘ Wrong: ${who}` });
  /** @param {string} who */
  const rightTitle = async (who) => (await right(who).getAttribute('title')) ?? '';
  /**
   * Nothing on the host's side says now, or said since the tile was picked, "Final", the next round's name, the Final's
   * or the 🔒 token's. (The board's ◀ ▶ row names the next round, as on any board: left out. It isn't there while a tile
   * is up.)
   * @param {string} when
   */
  const quiet = async (when) => {
    const found = await page.evaluate(
      (names) => {
        const bad = new RegExp(`\\bfinals?\\b|${names.join('|')}`, 'i');
        /** @type {string[]} */
        const out = [];
        const nav = '[data-round-nav]';
        for (const root of document.querySelectorAll('[data-host-panel], [data-toast], .cm, [data-log], #live-region')) {
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let t = walk.nextNode(); t; t = walk.nextNode())
            if (bad.test(t.textContent ?? '') && !t.parentElement?.closest(`${nav}, style, script`)) out.push(`text “${t.textContent?.trim()}”`);
          for (const el of [root, ...root.querySelectorAll('*')])
            if (!el.closest(nav))
              for (const a of ['title', 'aria-label', 'placeholder', 'data-said'])
                if (bad.test(el.getAttribute(a) ?? '')) out.push(`${a} “${el.getAttribute(a)}”`);
        }
        const w = /** @type {any} */ (window);
        (w.__seen ?? []).forEach((/** @type {unknown} */ s, /** @type {number} */ i) => {
          const path = w.__seenWhere?.[i]?.path ?? '';
          if (bad.test(String(s)) && !/\.rn\b/.test(path)) out.push(`seen “${s}” (${path})`);
        });
        return out;
      },
      [NEXT, LAST, SECRET],
    );
    assert(!found.length, `${when}: nothing says “Final”, names another round or the 🔒 token${found.length ? `:\n    ${found.join('\n    ')}` : ''}`);
  };

  section('Picked: everyone’s wagers, under its category');
  await lineSays('Ann picks (in seat order: Bob next)');
  await tileAt(0, 0).click();
  await fc.locator('.wagers').waitFor();
  await forgetSeen(page);
  await lineSays('Everyone wagers · Memes $200');
  assert((await line()).includes('taking wagers'), `the status line names the tile and says it's taking wagers (${await line()})`);
  assert(
    (await stage.locator('.final-label').innerText()) === 'EVERYONE WAGERS' && (await stage.locator('.final-cat').innerText()).toLowerCase().includes('memes'),
    'the stage: EVERYONE WAGERS over its category, no question yet',
  );
  assert((await fc.locator('input[data-wager]').count()) === 3, 'all three players wager, at $0 too');
  // N with the wagers still to type: the keys go to the first box, the question waits.
  await keysBack();
  await page.keyboard.press('n');
  await statusLineIn(page).locator('[data-click-note]', { hasText: 'Type their wagers in the boxes below, or untick them to sit out' }).waitFor();
  await page.waitForFunction(() => document.activeElement?.matches('input[data-wager]'));
  assert((await stage.getByText('The first slide').count()) === 0, 'N with wagers missing: the keys in the first box, the question not up');
  await quiet('at the wagers');

  section('Nobody ticked: the blue button is ▦ Done ▶ board');
  for (const id of ['p1', 'p2', 'p3']) await fc.locator(`[data-plays="${id}"]`).uncheck();
  await mainIs('▦ Done ▶ board');
  await fc.getByText('Nobody is playing this tile: tick a player to play it, or go back to the board.').waitFor();
  await keysBack();
  await page.keyboard.press('n');
  const nobody = 'Nobody plays this tile: press N again to go back to the board (or click ▦ Done ▶ board)';
  assert(await until(async () => (await page.locator('body').innerText()).includes(nobody)), 'N there says what a second N does');
  assert((await fc.locator('.wagers').count()) === 1, 'and the tile is still up');
  await quiet('with nobody playing');
  for (const id of ['p1', 'p2', 'p3']) await fc.locator(`[data-plays="${id}"]`).check();
  await mainIs('Show question ▶');

  section('↩ Back to the board, and picked again');
  await typeWagers({ p1: 100, p2: 200, p3: 300 });
  // (One window: what's typed leaves its box as the keys do.)
  const typedNow = await fc.locator('input[data-wager]').evaluateAll((els) => els.map((e) => /** @type {HTMLInputElement} */ (e).value).join(''));
  assert(typedNow === '' && !/\$[123]00/.test(await fc.innerText()), `one window: no wager is left to read in the panel (${typedNow})`);
  const back = fc.locator('[data-wager-back]');
  assert((await back.innerText()).trim() === '↩ Back to the board', `its way out (${await back.innerText()})`);
  await back.click();
  await board.waitFor();
  await lineSays('Ann picks (in seat order: Bob next)');
  assert(!(await tileAt(0, 0).evaluate((e) => e.classList.contains('used'))), 'the tile is still to play, and Ann still picks');
  await tileAt(0, 0).click();
  await fc.locator('[data-wagers-in]', { hasText: '✓ All 3 wagers in' }).waitFor();
  assert(true, 'picked again: the three wagers are kept');
  // (The board in between named the next round, in its own row.)
  await forgetSeen(page);

  section('Its question, with no clock and no think music; Ctrl+Z back to the wagers');
  await keysBack();
  await page.keyboard.press('n');
  await lineSays('Question on screen');
  await stage.getByText('The first slide').waitFor();
  /** The think music (known by its length) is playing. */
  const thinks = () =>
    page.evaluate((s) => [...document.querySelectorAll('audio')].some((a) => Math.abs(a.duration - s) < 0.5 && !a.paused && !a.ended), THINK_S);
  const pause = statusLineIn(page).getByRole('button', { name: 'Pause countdown' });
  await sleep(600); // (For something not to come: there's no state to wait on.)
  assert((await pause.count()) === 0 && !(await thinks()), 'no Countdown on the tile nor in the game: no clock, no think music');
  await statusLineIn(page).getByRole('button', { name: 'Start 30s', exact: true }).click();
  await pause.waitFor();
  assert(true, 'the host’s own ⏱️ Start still starts 30 s');
  await statusLineIn(page).getByRole('button', { name: 'Hide countdown' }).click();
  await pause.waitFor({ state: 'detached' });
  await quiet('its question');
  await keysBack();
  await page.keyboard.press('Control+z');
  await lineSays('taking wagers');
  await fc.locator('[data-wagers-in]', { hasText: '✓ All 3 wagers in' }).waitFor();
  assert(true, 'Ctrl+Z goes back to the wagers, all still in');
  await page.keyboard.press('Control+y');
  await lineSays('Question on screen');
  await sleep(600); // (As above.)
  assert((await pause.count()) === 0 && !(await thinks()), 'and Ctrl+Y to the question: still no clock and no music');

  section('The stage’s menu, its answer and the reveals');
  await stage.locator('.slide-area').first().click({ button: 'right' });
  const items = await menuLines(page);
  assert(items.includes('# Everyone wagers · Memes $200'), `the stage’s menu is headed by the tile (${items.join(' | ')})`);
  await quiet('the stage’s menu');
  await page.keyboard.press('Escape');
  await openMenu(page).waitFor({ state: 'detached' });
  await mainIs('Next slide ▶');
  await mainButton(page).click();
  await stage.getByText('The second slide').waitFor();
  await mainIs('👁 Reveal answer');
  await mainButton(page).click();
  await lineSays('Answer on screen');
  await stage.getByText('The doge').waitFor();
  await quiet('its answer');
  await mainIs('Start player reveals ▶');
  await mainButton(page).click();
  await fc.locator('.pl').first().waitFor();
  assert((await fc.locator('.pl').count()) === 3 && !/\$[123]00/.test(await fc.innerText()), 'the reveals: three rows, no wager in the panel yet');
  await quiet('the reveals');

  section('🎁 Its reward: each player judged right, on their plate');
  for (const who of ['Ann', 'Bob', 'Cat'])
    assert(/[Aa]lso gives 🎟 1 · a token$/.test(await rightTitle(who)), `✔ Right on ${who}’s row says the reward (${await rightTitle(who)})`);
  await have('0 0 0', '0 0 0', 'before anyone is judged');
  await right('Ann').click();
  await have('1 0 0', '100 0 0', 'Ann judged right');
  assert(!(await rightTitle('Ann')).includes('gives'), `and her ✔ Right says no reward any more (${await rightTitle('Ann')})`);
  await keysBack();
  await page.keyboard.press('Control+z');
  await have('0 0 0', '0 0 0', 'Ctrl+Z takes the points and the token together');
  await quiet('after an Undo');
  await page.keyboard.press('Control+y');
  await have('1 0 0', '100 0 0', 'Ctrl+Y gives both back');
  await right('Bob').click();
  await wrong('Cat').click();
  await have('1 1 0', '100 200 -300', 'Bob right, Cat wrong');
  assert(/gives 🎟 1 · a token$/.test(await rightTitle('Cat')), `✔ Right on Cat’s row, judged wrong, still says it (${await rightTitle('Cat')})`);
  await wrong('Bob').click();
  await have('1 0 0', '100 -200 -300', 'Bob judged again, wrong: his token goes');
  await right('Bob').click();
  await have('1 1 0', '100 200 -300', 'and right again: it’s back');

  section('📜 Log: the judgment says the reward; ✕ Don’t count and ↩ Count again take it along');
  await keysBack();
  await page.keyboard.press('l');
  const log = logIn(page);
  const annRow = logRowsIn(log, { hasText: '+$100' }).first();
  await annRow.waitFor();
  const words = await annRow.locator('.words').innerText();
  assert(words.includes('Memes $200') && words.includes('🎁 🎟 1'), `Ann’s row names the tile and the 🎁 (${words})`);
  await quiet('the 📜 Log');
  await annRow.click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '✕ Don’t count' }).click();
  await have('0 1 0', '0 200 -300', '✕ Don’t count takes her points and her token');
  await annRow.click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '↩ Count again' }).click();
  await have('1 1 0', '100 200 -300', '↩ Count again gives both back');
  await page.keyboard.press('Escape');
  await log.waitFor({ state: 'detached' });

  section('Closed: its board is back, the next seat picks, and the same one once it’s closed again');
  await mainIs('▦ Done ▶ board');
  await keysBack();
  await page.keyboard.press('n');
  await fc.getByText('Everyone is judged: press N again (or the button) to go back to the board.').waitFor();
  await quiet('“press N again”');
  await page.keyboard.press('n');
  await board.waitFor();
  assert(await tileAt(0, 0).evaluate((e) => e.classList.contains('used')), 'the tile is played');
  await lineSays('Bob picks (in seat order: Cat next)');
  await quiet('after the close');
  await keysBack();
  await page.keyboard.press('Control+z');
  await fc.locator('.pl').first().waitFor();
  await have('1 1 0', '100 200 -300', 'Ctrl+Z on the close: the reveals again, the judgments and rewards as they were');
  await mainIs('▦ Done ▶ board');
  await mainButton(page).click();
  await board.waitFor();
  await lineSays('Bob picks (in seat order: Cat next)');
  await statusLineIn(page).getByRole('button', { name: '↶ Reopen Memes $200' }).click();
  await fc.locator('.pl').first().waitFor();
  await have('1 1 0', '100 200 -300', '↶ Reopen: the same');
  await mainIs('▦ Done ▶ board');
  await mainButton(page).click();
  await board.waitFor();
  await lineSays('Bob picks (in seat order: Cat next)');
  assert(true, 'closed three times, the pick is Bob’s each time');

  section('A tile with a Countdown of 20: the clock and the think music, on a Redo too; a reload mid-tile');
  await tileAt(0, 1).click();
  await fc.locator('.wagers').waitFor();
  await typeWagers({ p1: 10, p2: 20, p3: 30 });
  await page.keyboard.press('n');
  await lineSays('Question on screen');
  const left = statusLineIn(page).locator('.tc .left');
  const runs = async () => (await pause.count()) === 1 && /^(1\d|20)s$/.test((await left.innerText()).trim()) && (await thinks());
  assert(await until(runs), `its question starts 20 s and the think music (clock ${await pause.count()}, music ${await thinks()})`);
  await keysBack();
  await page.keyboard.press('Control+z');
  await lineSays('taking wagers');
  assert(await until(async () => (await pause.count()) === 0 && !(await thinks())), 'Ctrl+Z back to the wagers stops both');
  await page.keyboard.press('Control+y');
  await lineSays('Question on screen');
  assert(await until(runs), `and Ctrl+Y onto the question starts both again (clock ${await pause.count()}, music ${await thinks()})`);
  assert(await until(async () => (await stored(page))?.session?.finalStep === 'question'), 'the question is saved');
  await page.reload();
  await page.getByRole('button', { name: 'Resume game' }).click();
  await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await hostPanelIn(page).waitFor();
  await lineSays('Question on screen');
  const resumed = (await stored(page)).session;
  assert(
    (await line()).includes('Everyone wagers · Memes $400') &&
      ['p1', 'p2', 'p3'].map((id) => resumed.final.wagers[id]).join() === '10,20,30' &&
      (await stage.getByText('The quick one').count()) > 0,
    `a reload comes back to its question, with the same wagers (${await line()}; ${JSON.stringify(resumed.final.wagers)})`,
  );
  // (A clock may still be counting: R shows the answer at once.)
  await keysBack();
  await page.keyboard.press('r');
  await lineSays('Answer on screen');
  await mainIs('Start player reveals ▶');
  await mainButton(page).click();
  await fc.locator('.pl').first().waitFor();
  assert(!(await rightTitle('Cat')).includes('gives'), `a tile with no reward: ✔ Right says none (${await rightTitle('Cat')})`);
  for (const who of ['Ann', 'Bob', 'Cat']) await right(who).click();
  await mainIs('▦ Done ▶ board');
  await mainButton(page).click();
  await board.waitFor();
  await have('1 1 0', '110 220 -270', 'all three right on it: the points, no token');
  await lineSays('Cat picks');

  section('↩ Put back on the board: who keeps what, and ↶ Take them back');
  await tileAt(0, 0).click({ button: 'right' });
  await openMenu(page).getByRole('menuitem', { name: '↩ Put back on the board' }).click();
  // (In the order of the judgments that count: Bob’s was given again, after Cat’s.)
  await confirmStrip(page).getByText('Memes $200 is back on the board: Ann keeps +$100, Cat keeps −$300, Bob keeps +$200.').waitFor();
  await have('1 1 0', '110 220 -270', 'put back: everyone keeps theirs so far');
  await sleep(450); // (The strip takes no click in its first moment.)
  await confirmStrip(page).getByRole('button', { name: '↶ Take them back' }).click();
  await have('0 0 0', '10 20 30', '↶ Take them back: the points and the tokens');

  section('Picked again it opens at its reveals; 📜 Log, ↶ Undo to here on the step that put it back: its board, the tile to play');
  await tileAt(0, 0).click();
  await fc.locator('.pl').first().waitFor();
  for (const who of ['Ann', 'Bob', 'Cat']) await right(who).click();
  await have('1 1 1', '110 220 330', 'judged afresh');
  await mainIs('▦ Done ▶ board');
  await mainButton(page).click();
  await board.waitFor();
  await keysBack();
  await page.keyboard.press('l');
  const putBack = logRowsIn(log, { hasText: 'Memes $200 back on the board' });
  await putBack.hover();
  await putBack.getByRole('button', { name: '↶ Undo to here' }).click();
  await sleep(450); // (The question under the list takes no click in its first moment.)
  await log.getByRole('button', { name: /^Undo \d+ steps$/ }).click();
  await have('0 0 0', '10 20 30', 'undone to there');
  await page.keyboard.press('Escape');
  await log.waitFor({ state: 'detached' });
  await board.waitFor();
  assert(
    (await fc.locator('.pl').count()) === 0 && !(await tileAt(0, 0).evaluate((e) => e.classList.contains('used'))),
    'the tile is off the stage, still to play',
  );

  section('The game’s own Final gives no reward');
  await sleep(450); // (The round's buttons ignore a click right after they appear.)
  await page.getByRole('combobox', { name: 'Go to round' }).selectOption('2');
  await leaveAnswer(page).waitFor();
  await sleep(450);
  await leaveAnswer(page).click();
  await fc.locator('.wagers').waitFor();
  await lineSays(LAST);
  await typeWagers({ p1: 1, p2: 2, p3: 3 });
  await mainIs('Show question ▶');
  await mainButton(page).click();
  await lineSays('Question on screen');
  await mainIs('👁 Reveal answer');
  await mainButton(page).click();
  // (Its think clock still counts: it asks first.)
  await revealAnyway(page);
  await mainIs('Start player reveals ▶');
  await mainButton(page).click();
  await fc.locator('.pl').first().waitFor();
  for (const who of ['Ann', 'Bob', 'Cat']) {
    assert(!(await rightTitle(who)).includes('gives'), `✔ Right on ${who}’s row says no reward (${await rightTitle(who)})`);
    await right(who).click();
  }
  await have('0 0 0', '11 22 33', 'all three right in the Final: their wagers, and no token');
  assert((await mainLabel(page)) === '🏆 Results ▶', `and it ends in its own words (${await mainLabel(page)})`);
  await ctx.close();

  // =====================================================================================================================
  section('Two windows: 💰 on the host’s board only, no wager on the audience window before the reveals');
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const host = watch(await ctx2.newPage(), 'host');
  await openPlay(host, packed);
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  watch(aud, 'audience');
  await startNewGame(host);
  const hostTile = boardIn(stageBoxIn(host)).locator('.tile[data-cat="0"][data-row="0"]');
  await hostTile.waitFor();
  await aud.locator('.tile').first().waitFor();
  const hostName = (await hostTile.getAttribute('aria-label')) ?? '';
  assert(
    (await hostTile.innerText()).includes('💰') && hostName.includes('everyone wagers'),
    `the host’s board marks it 💰, its name saying “everyone wagers” (${hostName})`,
  );
  const audWords = () => aud.locator('body').innerText();
  assert(
    !(await audWords()).includes('💰') && (await aud.locator('[aria-label*="everyone wagers"], [title*="everyone wagers"]').count()) === 0,
    'the audience window’s board says nothing of it',
  );
  await hostTile.click();
  const hc = finalControlsIn(host);
  await hc.locator('.wagers').waitFor();
  for (const [id, n] of Object.entries({ p1: 1111, p2: 1222, p3: 1333 })) await hc.locator(`input[data-wager="${id}"]`).fill(String(n));
  await hc.locator('[data-wagers-in]').waitFor();
  await aud.getByText('Make your wagers…').waitFor();
  /** The audience window has none of the wagers. @param {string} when */
  const noWagers = async (when) => assert(!/1,?111|1,?222|1,?333/.test(await audWords()), `${when}: no wager on the audience window`);
  await noWagers('the wagers typed');
  await statusLineIn(host).click({ position: { x: 4, y: 4 } });
  await host.keyboard.press('n');
  await aud.getByText('The first slide').waitFor();
  await noWagers('the question up');
  await host.keyboard.press('r');
  await aud.getByText('The doge').waitFor();
  await host.keyboard.press('n');
  await aud.locator('.reveal').waitFor();
  await noWagers('the reveals, nobody’s shown yet');
  const annRight = (await hc.locator('.pl').getByRole('button', { name: '✔ Right: Ann' }).getAttribute('title')) ?? '';
  assert(/gives 🎟 1 · /.test(annRight), `✔ Right says the reward there too (${annRight})`);
  await ctx2.close();

  // =====================================================================================================================
  section('With a phone: a wager and a typed answer, and the verdict with its reward');
  buzzer = await startBuzzer('buzzer-wagertile-');
  const { base } = buzzer;
  const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx3.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const h3 = watch(await ctx3.newPage(), 'phones’ host');
  await openPlay(h3, await pack('wager-tile-phones.brainrot', showGame({ buzzer: true }, { everyone: true, extraSlides: [] })));
  const code = await startRoomOn(h3.getByRole('region', { name: 'Phone buzzers' }));
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
  const ann = watch(await phoneCtx.newPage(), 'Ann’s phone');
  await ann.goto(`${base}/${code}`);
  await ann.getByRole('heading', { name: 'Tap your name' }).waitFor();
  await ann.getByRole('button', { name: 'Ann', exact: true }).click();
  await ann.locator('#me').getByText('Ann').waitFor();
  await startNewGame(h3);
  await boardIn(stageBoxIn(h3)).locator('.tile[data-cat="0"][data-row="0"]').click();
  const c3 = finalControlsIn(h3);
  await ann.locator('#wager-form').waitFor();
  const annWords = await ann.locator('body').innerText();
  assert(
    (await ann.locator('#wager-label').innerText()) === 'Your wager (shown on stream at the reveals)' && !/\bfinal\b/i.test(annWords),
    `Ann’s phone has the wager box, and never says “Final” (${annWords.replace(/\s+/g, ' ')})`,
  );
  await ann.locator('#wager-in').fill('1200');
  await ann.locator('#wager-send').click();
  await c3.locator('[data-phone-wager="p1"]', { hasText: 'from phone' }).waitFor();
  assert(!/1,?200/.test(await hostPanelIn(h3).innerText()), 'one window: the panel says it’s in, never the amount');
  for (const id of ['p2', 'p3']) await c3.locator(`input[data-wager="${id}"]`).fill('0');
  await c3.locator('[data-wagers-in]').waitFor();
  await mainButton(h3, 'Show question ▶').click();
  await ann.locator('#answer-form').waitFor();
  await ann.locator('#clue', { hasText: 'The first slide' }).waitFor();
  assert(true, 'its question is on her phone, over her answer box');
  await ann.locator('#answer-in').fill('A doge-qkz');
  await ann.locator('#answer-send').click();
  await c3.locator('[data-answer-in]', { hasText: 'Ann 📨' }).waitFor();
  assert(!(await hostPanelIn(h3).innerText()).includes('doge-qkz'), 'the panel says she answered, never what');
  await statusLineIn(h3).click({ position: { x: 4, y: 4 } });
  await h3.keyboard.press('r');
  await mainButton(h3, 'Start player reveals ▶').click();
  const annVerdict = c3.locator('.pl').getByRole('button', { name: '✔ Right: Ann' });
  await annVerdict.waitFor();
  assert(!(await hostPanelIn(h3).innerText()).includes('doge-qkz'), 'nor in the reveals, before it’s on screen');
  await annVerdict.click();
  // (A word joiner keeps each sign with its amount.)
  await ann
    .locator('#buzz-big')
    .getByText(/^✔ Right! \+⁠?\$1,200 · 🎟 \+⁠?1$/)
    .waitFor();
  assert(true, 'judged right: her phone says “✔ Right! +$1,200 · 🎟 +1”');

  assert(!errors.length, `no page errors (${errors.join('; ')})`);
  console.log('Wager tile E2E passed.');
} catch (e) {
  await failureShots('wagertile', browser);
  throw e;
} finally {
  await browser.close();
  buzzer?.stop();
}
