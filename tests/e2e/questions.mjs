// @ts-check
// Question pop-ups and the tiebreaker, typed on the phones (✍), against the real buzzer room (buzzer/ under
// `wrangler dev`), in one window. A board-game space asks a ✍ question, Who answers: Whoever set it off: only the
// lander's phone gets the answer box, its host notes wait while she types, its band names whose turn it is, a countdown
// over it moves its slide down under the band (its first line uncovered), ✔ gives the question's 🎁, and a second
// landing on the same space starts with an empty box (its own round). Then a ✍ tiebreaker: the tied players type, and
// once its answer has been on screen their answers stay locked when it's hidden again. The stage keeps the clue's size
// with each one's answers in the host panel (the pop-up's box under the turn box, the tiebreaker's under its 🏆 row).
// Needs `npm ci` in buzzer/.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  anyway,
  appFile,
  confirmStrip,
  goOnCheck,
  leaveAnswer,
  mainButton,
  openGameFile,
  revealAnyway,
  startBuzzer,
  startRoomOn,
  stepButton,
  failureShots,
  assert,
  launchChromium,
  section,
  sleep,
  until,
  boardIn,
  finalControlsIn,
  hostPanelIn,
  roundNavIn,
  stageBoxIn,
  statusLineIn,
  resultsPath,
} from './helpers.mjs';

const file = appFile();

// ---------- The game: a board, a board game with a ✍ question space, a Final, a ✍ tiebreaker ----------
let n = 0;
/** A text box: across the slide at `y` (the pop-up's question has its first line at the very top). */
const text = (t, y = 340, h = 400) => ({
  id: `t${n++}`,
  kind: 'text',
  text: t,
  x: 40,
  y,
  w: 1840,
  h,
  rotation: 0,
  opacity: 1,
  zIndex: 1,
  font: 'Arial',
  size: 72,
  weight: 700,
  italic: false,
  underline: false,
  uppercase: false,
  color: '#ffffff',
  align: 'center',
  vAlign: y < 100 ? 'top' : 'middle',
  lineHeight: 1.2,
  letterSpacing: 0,
  autoFit: true,
});
const slide = (t, y, h) => ({ background: { color: '#0a1a6b' }, elements: [text(t, y, h)] });
const NOTES = 'Any shade of blue counts';
const QUESTION = 'What colour is the sky?';
const sp = (id, name, x, next, more = {}) => ({ id, name, x, y: 500, color: '#4363d8', next, ...more });
const game = {
  id: 'g_questions',
  version: 2,
  platesVersion: 1,
  title: 'Questions night',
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
    buzzer: true,
  },
  players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i], startScore: 500 })),
  rounds: [
    {
      id: 'r_board',
      name: 'Jeopardy!',
      mode: 'board',
      values: [200],
      dailyDoubleCount: 0,
      categories: [
        { id: 'cat0', title: 'Memes', clues: [{ id: 'c1', value: null, type: 'standard', questionSlide: slide('A clue'), answerSlide: slide('Its answer') }] },
      ],
    },
    {
      id: 'r_bg',
      name: 'Board game',
      mode: 'boardgame',
      slide: { background: { color: '#1d5e3a' }, elements: [] },
      spaces: [
        sp('b0', 'Start', 300, ['b1']),
        sp('b1', 'Quiz', 900, ['b2'], {
          onLand: [
            {
              id: 'a_q',
              do: 'question',
              question: slide(QUESTION, 20, 200),
              answer: slide('Blue'),
              value: 100,
              answers: 'trigger',
              everyone: true,
              hostNotes: NOTES,
              onRight: [{ id: 'rw1', do: 'stat', field: 'f_tix', op: 'add', amount: 1 }],
            },
          ],
        }),
        sp('b2', 'Finish', 1500, []),
      ],
      mover: { kind: 'dice', dice: 'dp1' },
      zones: [],
    },
    {
      id: 'r_final',
      name: 'Final Jeopardy!',
      mode: 'final',
      category: 'Internet History',
      questionSlide: slide('The first video'),
      answerSlide: slide('Me at the zoo'),
      timerSeconds: 30,
      allowNonPositive: true,
      phoneAnswersOff: true,
    },
  ],
  media: [],
  audio: {},
  theme: {},
  wheels: [],
  dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
  statFields: [{ id: 'f_tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true }],
  items: [],
  tiebreaker: { questionSlide: slide('Closest to 100?'), answerSlide: slide('97'), everyone: true },
};
const gameFile = resultsPath('questions.json');
writeFileSync(gameFile, JSON.stringify(game));

const { base, stop } = await startBuzzer('buzzer-questions-');
const browser = await launchChromium();
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => (errors.push(`[${name}] dialog: ${d.message()}`), d.accept()));
  return p;
};

try {
  section('One window, two phones');
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const host = watch(await ctx.newPage(), 'host');
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  await host.getByRole('button', { name: '▶ Play' }).click();
  const code = await startRoomOn(host.getByRole('region', { name: 'Phone buzzers' }));
  /** @type {Record<string, import('playwright-core').Page>} */
  const phones = {};
  for (const name of ['Ann', 'Bob']) {
    const p = watch(await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true })).newPage(), name);
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name, exact: true }).click();
    await p.locator('#me').getByText(name).waitFor();
    phones[name] = p;
  }
  const { Ann: ann, Bob: bob } = phones;
  await host.getByRole('region', { name: 'Phone buzzers' }).getByText('2 of 2 players joined').waitFor();
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(stageBoxIn(host)).locator('.tile:not([disabled])').first().waitFor();

  /** The 16:9 stage on screen (what a capture crops), rounded. */
  const stageBox = () =>
    host.evaluate(() => {
      const r = document.querySelector('.stage-box [data-stage]').getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(Math.round).join(',');
    });
  const sizes = {};
  const measure = async (k) => {
    await host.waitForTimeout(250);
    sizes[k] = await stageBox();
  };
  /** Where a box is in the host panel: inside it, under the stage. */
  const underStage = (loc) =>
    loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const panel = document.querySelector('.play > .panel').getBoundingClientRect();
      const stage = document.querySelector('.stage-box').getBoundingClientRect();
      return r.height > 0 && r.top >= stage.bottom - 1 && r.top >= panel.top - 1;
    });
  const blur = () => host.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
  const nextRound = async (status) => {
    await host.waitForTimeout(450);
    await roundNavIn(host).locator('button', { hasText: '▶' }).click();
    await confirmStrip(host).waitFor();
    await host.waitForTimeout(450);
    await leaveAnswer(host).click();
    if (status) await statusLineIn(host, { hasText: status }).waitFor();
  };

  // The clue's stage: what every moment below keeps.
  await boardIn(stageBoxIn(host)).locator('.tile[data-cat="0"][data-row="0"]').click();
  await host.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  await measure('clue');
  await host.keyboard.press('Escape');
  await boardIn(stageBoxIn(host)).waitFor();

  // ---------- A ✍ question pop-up on a board-game space, Whoever set it off ----------
  section('A ✍ question pop-up on a board-game space');
  await nextRound('Board game');
  /** Ann lands on Quiz (one step from Start) and its ❓ Ask the question goes up. */
  const landOnQuiz = async () => {
    await host.getByLabel('Steps').fill('1');
    await host.getByLabel('Steps').blur();
    await stepButton(host, '▶ Move Ann: 1').click();
    await host.locator('.acts', { hasText: 'Landed on Quiz' }).waitFor();
    await host
      .locator('.acts')
      .getByRole('button', { name: /Ask the question/ })
      .click();
    await stageBoxIn(host).locator('[data-asked]').waitFor();
  };
  await landOnQuiz();
  await ann.getByLabel(/Your answer/).waitFor();
  assert((await ann.locator('#clue').innerText()).includes(QUESTION), 'the lander’s phone (Ann’s) shows the question and an answer box');
  await sleep(500);
  assert(
    (await bob.locator('#answer-form').isHidden()) && !(await bob.getByLabel(/Your answer/).isVisible()),
    'Who answers is Whoever set it off: Bob’s phone gets no box',
  );
  // (Its band names whose turn it is: the pop-up covers the board and its turn banner.)
  assert(
    (await stageBoxIn(host).locator('[data-asked] [data-asked-turn]').innerText()).includes('Ann'),
    'the question pop-up’s band names whose turn it is (Ann)',
  );
  // In one window its notes wait while she types (the panel is on stream): 🫣 Peek in their place, the words nowhere.
  const peek = statusLineIn(host).locator('.notes[data-notes-peek]');
  await peek.waitFor();
  assert(
    (await peek.innerText()).replace(/\s+/g, ' ').trim() === '📝 🫣 Peek' &&
      (await statusLineIn(host).locator('[data-asked-notes]').count()) === 0 &&
      !(await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes(NOTES),
    'in one window a ✍ pop-up’s 📝 notes wait while the players type: “📝 🫣 Peek”, the words nowhere in the panel',
  );
  await ann.getByLabel(/Your answer/).fill('Sky blue');
  await ann.getByRole('button', { name: 'Send answer' }).click();
  await ann.locator('#answer-state').getByText('📨 Sent').waitFor();
  const answersBox = hostPanelIn(host).locator('[aria-label="Answers from phones"]');
  await answersBox.locator('[data-answer-in]', { hasText: 'Ann 📨' }).waitFor();
  assert(
    (await answersBox.locator('[data-answer-in]').count()) === 1 && (await underStage(answersBox)),
    'the pop-up’s typed answers are in the host panel (its box, under the turn box), Ann’s only, off the stage',
  );
  await measure('✍ pop-up in a board game');
  // A countdown over it: the slide moves down under the band, so its first line is never under the countdown.
  await blur();
  await host.keyboard.press('t');
  const timer = stageBoxIn(host).locator('.timer');
  await timer.waitFor();
  await host.waitForTimeout(500);
  const band = await host.evaluate(() => {
    const t = document.querySelector('.stage-box .timer').getBoundingClientRect();
    const words = document.querySelector('.stage-box .asked .slide-area').getBoundingClientRect();
    return { timerBottom: Math.round(t.bottom), slideTop: Math.round(words.top) };
  });
  assert(
    band.slideTop >= band.timerBottom - 1,
    `a countdown over a pop-up: its slide moves down under the band, its first line not covered (${JSON.stringify(band)})`,
  );
  await measure('✍ pop-up with the countdown up');
  // 👁 Reveal answer (N): the notes show, Ann's answer locks; ✔ on her gives the points and the question's 🎁. (Its
  // countdown still running, the check may ask first: 👁 anyway.)
  await blur();
  await host.keyboard.press('n');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await statusLineIn(host).locator('[data-asked-notes]').getByText(NOTES).waitFor();
  await ann.locator('#buzz-big').getByText('Answers locked').waitFor();
  assert(true, 'its answer shown: the notes are on the status line, and Ann’s phone is locked');
  const annRow = answersBox.locator('li', { hasText: 'Ann' });
  await annRow.getByText('Sky blue').waitFor();
  await annRow.getByRole('button', { name: /^Right: Ann( |$)/ }).click();
  await annRow.getByText('✔ Right').waitFor();
  await ann
    .locator('#buzz.right #buzz-big')
    .getByText(/^✔ Right!.* · 🎟 \+1$/)
    .waitFor();
  assert(true, '✔ on Ann: her phone says she was right, with the question’s 🎁 (🎟 +1)');
  // Next ▶ puts it away.
  await blur();
  await host.keyboard.press('n');
  await stageBoxIn(host).locator('[data-asked]').waitFor({ state: 'detached' });

  // A second landing on the same space: its own round, Ann's box empty again.
  for (const who of ['Bob', 'Ann']) {
    await mainButton(host, 'Next turn ▶').click({ modifiers: ['Shift'] });
    await host.locator('.stage .turn-banner', { hasText: who }).waitFor();
  }
  await host.getByLabel('Send to').selectOption({ label: 'Start' });
  await landOnQuiz();
  await ann.getByLabel(/Your answer/).waitFor();
  assert(
    (await ann.getByLabel(/Your answer/).inputValue()) === '' && !(await answersBox.locator('[data-answer-in]', { hasText: '📨' }).count()),
    'a second landing on the same space asks it afresh: Ann’s box is empty, nothing in yet',
  );
  await hostPanelIn(host)
    .locator('[data-asked]')
    .getByRole('button', { name: /^✕ Close/ })
    .click();
  await stageBoxIn(host).locator('[data-asked]').waitFor({ state: 'detached' });

  // ---------- The Final, to a tie for first; then the ✍ tiebreaker ----------
  section('A ✍ tiebreaker');
  await nextRound();
  await finalControlsIn(host).locator('.wagers input[data-wager]').first().waitFor();
  // (The scores from the Final's wager rows: a board-game round's panel has no player rows.)
  const pts = await Promise.all(
    ['p1', 'p2'].map(async (id) =>
      Number((await finalControlsIn(host).locator(`.wagers [data-player="${id}"] .check .small`).innerText()).replace('−', '-').replace(/[^\d-]/g, '')),
    ),
  );
  const top = Math.max(...pts);
  // (Wagers that bring both level when both are right: a tie for first.)
  for (const [i, id] of ['p1', 'p2'].entries())
    await finalControlsIn(host)
      .locator(`.wagers input[data-wager="${id}"]`)
      .fill(String(top - pts[i]));
  for (const label of ['Show question ▶', '👁 Reveal answer', 'Start player reveals ▶']) {
    await host.waitForFunction((l) => document.querySelector('.panel [data-next]')?.textContent?.startsWith(l), label);
    await mainButton(host).click();
    // (Its think clock still running: it asks first.)
    if (label === '👁 Reveal answer') await revealAnyway(host);
  }
  await finalControlsIn(host).locator('.pl').first().waitFor();
  for (let i = 0; i < 2; i++) await finalControlsIn(host).locator('.pl').nth(i).getByRole('button', { name: '✔ Right' }).click();
  await mainButton(host).click();
  await statusLineIn(host, { hasText: 'Game over' }).waitFor();
  await hostPanelIn(host).locator('[data-tie]').getByRole('button', { name: '❓ Tiebreaker clue' }).click();
  await stageBoxIn(host, { hasText: 'Closest to 100?' }).waitFor();
  for (const p of [ann, bob]) await p.getByLabel(/Your answer/).waitFor();
  assert(true, 'the ✍ tiebreaker: both tied phones get an answer box');
  const tbWho = hostPanelIn(host).locator('[data-tb-who]');
  await tbWho.waitFor();
  // (Both answer, so nothing is left to ask about before its answer shows.)
  for (const [p, said] of /** @type {const} */ ([
    [ann, '95'],
    [bob, '90'],
  ])) {
    await p.getByLabel(/Your answer/).fill(said);
    await p.getByRole('button', { name: 'Send answer' }).click();
  }
  await answersBox.locator('[data-answer-in]', { hasText: 'Ann 📨' }).waitFor();
  await answersBox.locator('[data-answer-in]', { hasText: 'Bob 📨' }).waitFor();
  const under = await host.evaluate(() => {
    const who = document.querySelector('.panel [data-tb-who]').getBoundingClientRect();
    const box = document.querySelector('.panel [aria-label="Answers from phones"]').getBoundingClientRect();
    return box.top >= who.bottom - 1;
  });
  assert(under && (await underStage(answersBox)), 'the tied players’ typed answers are under the 🏆 row, in the host panel, off the stage');
  await measure('✍ tiebreaker with phones');
  // Its answer shown (R), then hidden again (R): their answers stay locked, as a ✍ clue's.
  await blur();
  await host.keyboard.press('r');
  await ann.locator('#buzz-big').getByText('Answers locked').waitFor();
  await host.keyboard.press('r');
  await host.waitForTimeout(800);
  await answersBox.getByRole('status').getByText('locked (the answer was on screen)').waitFor();
  assert(
    (await ann.locator('#answer-form').isHidden()) && (await bob.locator('#answer-form').isHidden()),
    'the ✍ tiebreaker’s answer shown then hidden: the tied phones stay locked, and its box says the answer was on screen',
  );

  const all = Object.entries(sizes);
  const [, first] = all[0];
  assert(
    all.every(([, s]) => s === first),
    `the stage keeps the clue's size and place with each one's answers in the panel (${all.map(([k, s]) => `${k} ${s}`).join(' · ')})`,
  );
  assert(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  console.log('questions: all passed');
} catch (e) {
  await failureShots('questions', browser);
  throw e;
} finally {
  await browser.close();
  stop();
}
