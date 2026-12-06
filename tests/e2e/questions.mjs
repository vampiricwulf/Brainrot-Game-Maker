// @ts-check
// Question pop-ups and the tiebreaker, typed on the phones (✍), against the real buzzer room (buzzer/ under
// `wrangler dev`), in one window, three players. A board-game space asks a ✍ question, Who answers: Whoever set it off:
// only the lander's phone gets the answer box, its host notes wait while she types, its band names whose turn it is, its
// countdown starts on its own (Start the countdown when a question shows) and moves its slide down under the band (its
// first line uncovered), its two question slides step with N and Shift+N (● ○ on stream), ✔ gives the question's 🎁,
// and a second landing on the same space starts with an empty box (its own round). Then a ✍ tiebreaker for the two tied
// players: its countdown starts on its own, only the tied phones get a box, its notes wait while they type, once its
// answer has been on screen their answers stay locked when it's hidden again, its 🤫 card goes to the tied players only
// (never its words in the panel) and comes off the phones at ↩ Back to results, ✘ marks a tied player wrong, and ✔ in
// the answers box crowns the other, whose phone says so. The stage keeps the clue's size with each one's answers in the
// host panel (the pop-up's box under the turn box, the tiebreaker's under its 🏆 row).
// The Question on air (round 3 merges, Area Q): a token's ▶ Spend asks a multiple-choice question over an open clue,
// played out loud there (no strip, pill or dots on its layer; screen readers hear it, not the clue; one window's Choices
// line waits for its answer), then in the board game typed on the phones: its strip of choices in its own layer (in
// sight with its slide and its one pill, the turn with ✍ and a dot per player, at 1280×720), 👁 Reveal answer asking
// while one is still coming, the question above its answer, 📺 Show their answers (off until its answer is up, then
// "×N" on its choices, down when it's put away). The tiebreaker's multiple choices show on stream with
// "✍ Ann and Bob answer" and the tied players' dots only.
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
  checkItem,
  openMenu,
  playerRowsIn,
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
const QUESTION_2 = 'Hint: look up';
const TB_NOTES = 'Closest wins, over or under';
const TB_CARD = 'Tb-qzxw hint';
const ORB_Q = 'Which one has no keys?';
const ORB_CHOICES = [
  { id: 'o1', text: 'A piano' },
  { id: 'o2', text: 'A map', right: true },
];
const TB_CHOICES = [
  { id: 'tb1', text: '95' },
  { id: 'tb2', text: '90' },
  { id: 'tb3', text: '97', right: true },
];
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
    timerAutoStart: true,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
    maxPlayers: 8,
    buzzer: true,
    // (The question above the answer: the tiebreaker's and a pop-up's too.)
    stream: { questionOnAnswer: true },
  },
  // (Cy plays too, and isn't in the tiebreaker: Ann's ✔ on the question puts her ahead, Bob's Final wager levels them.)
  players: ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i], startScore: 500 })),
  rounds: [
    {
      id: 'r_board',
      name: 'Jeopardy!',
      mode: 'board',
      values: [200],
      dailyDoubleCount: 0,
      categories: [
        {
          id: 'cat0',
          title: 'Memes',
          clues: [{ id: 'c1', value: null, type: 'standard', questionSlide: slide('A clue'), answerSlide: slide('Its answer'), timerSeconds: 0 }],
        },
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
              extraSlides: [{ id: 'x_q2', ...slide(QUESTION_2, 20, 200) }],
              answer: slide('Blue'),
              timerSeconds: 90,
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
  statFields: [
    { id: 'f_tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true },
    // (Spending one asks a ✍ multiple-choice question: out loud over an open clue, typed on the phones in the board game.)
    {
      id: 'f_orb',
      name: 'Orb',
      type: 'number',
      start: 2,
      symbol: '🔮',
      audience: 'sheet',
      display: 'counter',
      onUse: [{ id: 'a_orb', do: 'question', question: slide(ORB_Q), answer: slide('A map'), value: 100, everyone: true, choices: ORB_CHOICES }],
    },
  ],
  items: [],
  tiebreaker: {
    questionSlide: slide('Closest to 100?'),
    answerSlide: slide('97'),
    everyone: true,
    choices: TB_CHOICES,
    hostNotes: TB_NOTES,
    timerSeconds: 120,
    cards: [{ id: 'k_tb', to: 'playing', ...slide(TB_CARD) }],
  },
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
  for (const name of ['Ann', 'Bob', 'Cy']) {
    const p = watch(await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true })).newPage(), name);
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name, exact: true }).click();
    await p.locator('#me').getByText(name).waitFor();
    phones[name] = p;
  }
  const { Ann: ann, Bob: bob, Cy: cy } = phones;
  await host.getByRole('region', { name: 'Phone buzzers' }).getByText('3 of 3 players joined').waitFor();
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

  // ---------- A question pop-up over the open clue (Ann's 🔮 Orb spent): played out loud ----------
  section('A question pop-up over an open clue');
  const askedLayer = stageBoxIn(host).locator('[data-asked]');
  /** Ann's 🔮 Orb spent from her menu (`at`: what opens it), and its question up. */
  const spendOrb = async (at) => {
    await at.click({ button: 'right' });
    await openMenu(host).getByRole('menuitem', { name: '🔮 Orb', exact: true }).click();
    await openMenu(host).getByRole('menuitem', { name: '▶ Spend 1' }).click();
    await askedLayer.getByText(ORB_Q).waitFor();
  };
  await spendOrb(playerRowsIn(host).first().locator('.sel'));
  await sleep(400);
  assert(
    (await askedLayer.locator('[data-choices]').count()) === 0 && (await askedLayer.locator('[data-everyone], .dots').count()) === 0,
    'over an open clue the ✍ pop-up is played out loud: no strip of choices, no ✍ pill and no dots on its layer',
  );
  const said = async () => (await host.locator('#live-region').getAttribute('data-said')) ?? '';
  await until(async () => (await said()).includes(ORB_Q), { what: 'the pop-up’s question in the live region' });
  assert(!(await said()).includes('A clue'), `screen readers hear the pop-up’s question, not the clue under it (“${await said()}”)`);
  const choicesLine = statusLineIn(host).locator('[data-choices-line]');
  assert((await choicesLine.count()) === 0, 'one window: its Choices line waits behind the answer (it marks the right one)');
  await blur();
  await host.keyboard.press('n');
  await choicesLine.waitFor();
  assert(
    (await choicesLine.innerText()).includes('Choices: A A piano · B A map ✔') &&
      (await askedLayer.locator('[data-question-recap]').innerText()).includes(ORB_Q),
    `its answer up: the Choices line on the status line (${await choicesLine.innerText()}), and its question above its answer in its layer`,
  );
  await blur();
  await host.keyboard.press('n');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await askedLayer.waitFor({ state: 'detached' });
  assert((await choicesLine.count()) === 0, 'Next ▶ puts it away, its Choices line with it');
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
  for (const [p, who] of /** @type {const} */ ([
    [bob, 'Bob'],
    [cy, 'Cy'],
  ]))
    assert(
      (await p.locator('#answer-form').isHidden()) && !(await p.getByLabel(/Your answer/).isVisible()),
      `Who answers is Whoever set it off: ${who}’s phone gets no box`,
    );
  // (Its band names whose turn it is: the pop-up covers the board and its turn banner. Only Ann answers: her dot alone.)
  const quizPill = stageBoxIn(host).locator('[data-asked] [data-asked-turn][data-everyone]');
  await quizPill.waitFor();
  assert(
    (await quizPill.innerText()).includes('Ann') &&
      (await quizPill.locator('.dot').count()) === 1 &&
      (await quizPill.locator('.dot').getAttribute('title')) === 'Ann' &&
      ((await quizPill.getAttribute('aria-label')) ?? '').includes('Ann answers, 0 of 1 answers in'),
    `the question pop-up’s band names whose turn it is (Ann), with ✍ and only her dot (Whoever set it off: none for Bob or Cy) (${await quizPill.getAttribute('aria-label')})`,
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
  // Its countdown started on its own as it showed (Start the countdown when a question shows), and over it the slide
  // moves down under the band, so its first line is never under the countdown.
  const timer = stageBoxIn(host).locator('.timer');
  await timer.waitFor();
  assert(true, 'the pop-up’s own countdown started on its own as it showed (Start the countdown when a question shows)');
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
  // Its two question slides: viewers see ● ○; N shows the second, Shift+N goes back a slide, N again.
  const pips = stageBoxIn(host).locator('[data-asked] [data-slide-pips]');
  const pipsAt = (n) =>
    host.waitForFunction((n) => document.querySelector('.stage-box [data-asked] [data-slide-pips]')?.getAttribute('aria-label') === `Slide ${n} of 2`, n);
  await pipsAt(1);
  assert(
    (await stageBoxIn(host).locator('[data-asked]').innerText()).includes(QUESTION),
    'a pop-up with two question slides opens on its first (viewers see ● ○)',
  );
  await blur();
  await host.keyboard.press('n');
  await pipsAt(2);
  await stageBoxIn(host).locator('[data-asked]').getByText(QUESTION_2).waitFor();
  assert(true, 'N shows its second question slide');
  await host.keyboard.press('Shift+N');
  await pipsAt(1);
  await stageBoxIn(host).locator('[data-asked]').getByText(QUESTION).waitFor();
  assert(true, 'Shift+N goes back a slide');
  await host.keyboard.press('n');
  await pipsAt(2);
  // 👁 Reveal answer (N): the dots go, the notes show, Ann's answer locks; ✔ on her gives the points and the question's
  // 🎁. (Its countdown still running, the check may ask first: 👁 anyway.)
  await host.keyboard.press('n');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await statusLineIn(host).locator('[data-asked-notes]').getByText(NOTES).waitFor();
  await pips.waitFor({ state: 'detached' });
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
  // 📺 Show their answers on a typed pop-up (no choices): its wall in its own layer, grouped and marked.
  await answersBox.getByRole('button', { name: '📺 Show their answers' }).click();
  const quizWall = stageBoxIn(host).locator('[data-asked] [data-answer-wall] [data-wall-row]');
  await quizWall.first().waitFor();
  assert(
    (await quizWall.count()) === 1 &&
      (await quizWall.first().innerText()).includes('Sky blue') &&
      (await stageBoxIn(host).locator('[data-asked] [data-answer-wall] [data-wall-row].right').count()) === 1,
    `📺 Show their answers on a typed pop-up: its wall in its own layer, Ann’s answer marked ✔ (${(await quizWall.allInnerTexts()).join(' | ').replace(/\s+/g, ' ')})`,
  );
  // Next ▶ puts it away (the check may ask first: go on anyway), its wall with it.
  await blur();
  await host.keyboard.press('n');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await stageBoxIn(host).locator('[data-asked]').waitFor({ state: 'detached' });
  assert((await stageBoxIn(host).locator('[data-answer-wall]').count()) === 0, 'put away, its typed wall comes down with it');

  // A second landing on the same space: its own round, Ann's box empty again.
  for (const who of ['Bob', 'Cy', 'Ann']) {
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

  // ---------- A ✍ multiple-choice pop-up typed on the phones (Ann's other 🔮 Orb, in the board game) ----------
  section('A ✍ multiple-choice question pop-up on the phones');
  await spendOrb(stageBoxIn(host).locator('.on-board[data-player="Ann"]'));
  for (const p of [ann, bob, cy]) await p.locator('#answer-choices .choice').nth(1).waitFor();
  const strip = askedLayer.locator('[data-choices]');
  await strip.locator('.choice').nth(1).waitFor();
  const askPill = askedLayer.locator('[data-asked-turn][data-everyone]');
  await askPill.waitFor();
  assert(
    (await strip.locator('.choice').count()) === 2 &&
      (await askPill.innerText()).includes('Ann') &&
      (await askPill.innerText()).includes('✍') &&
      (await askPill.locator('.dot').count()) === 3 &&
      (await askedLayer.locator('[data-everyone]').count()) === 1,
    `its choices along the foot of its layer, and one pill: Ann’s turn with ✍ and a dot per player (${(await askPill.innerText()).replace(/\s+/g, ' ')})`,
  );
  // (At 1280×720: the strip, the slide drawn smaller over it and the pill, all in sight on the stage.)
  await host.setViewportSize({ width: 1280, height: 720 });
  await host.waitForTimeout(600);
  const fits = await host.evaluate(() => {
    const at = (q) => document.querySelector(`.stage-box [data-asked] ${q}`)?.getBoundingClientRect();
    const stage = document.querySelector('.stage-box [data-stage]').getBoundingClientRect();
    const [stripBox, slideBox, pillBox] = [at('[data-choices]'), at('.slide-area'), at('[data-everyone]')];
    const inside = (r) => !!r && r.height > 0 && r.top >= stage.top - 1 && r.bottom <= stage.bottom + 1;
    return {
      strip: inside(stripBox),
      pill: inside(pillBox),
      slide: !!slideBox && !!stripBox && !!pillBox && slideBox.top >= pillBox.bottom - 2 && slideBox.bottom <= stripBox.top + 2,
    };
  });
  assert(fits.strip && fits.pill && fits.slide, `at 1280×720 the pop-up’s strip, its slide over it and its pill are all in sight (${JSON.stringify(fits)})`);
  await host.setViewportSize({ width: 1400, height: 900 });
  await host.waitForTimeout(400);
  const choice = (p, words) => p.locator('#answer-choices .choice', { hasText: words });
  await choice(ann, 'A map').click();
  await ann.locator('#answer-state').getByText('📨 Sent: B').waitFor();
  await choice(bob, 'A piano').click();
  await bob.locator('#answer-state').getByText('📨 Sent: A').waitFor();
  await host.waitForFunction(
    () => document.querySelector('.stage-box [data-asked] [data-everyone] [role="img"]')?.getAttribute('aria-label') === '2 of 3 answers in',
  );
  assert(true, 'two picks in: two of its three dots fill (never what they picked)');
  // (📺 Show their answers is in its box, unseen and off until its answer is up.)
  const popWallRow = answersBox.locator('.wall-row');
  assert(
    (await popWallRow.count()) === 1 && (await popWallRow.getAttribute('inert')) !== null && (await popWallRow.getAttribute('aria-hidden')) === 'true',
    'the pop-up’s box has 📺 Show their answers, off (inert, unseen) before its answer is up',
  );
  // 👁 Reveal answer with Cy's still coming: it asks first, naming the pop-up and who hasn't answered.
  await blur();
  await host.keyboard.press('n');
  await goOnCheck(host).waitFor();
  const coming = await checkItem(host, 'answers').innerText();
  assert(coming.includes('❓') && coming.includes('Cy hasn’t yet'), `👁 Reveal answer asks while Cy’s answer is still coming (${coming.replace(/\s+/g, ' ')})`);
  await anyway(host).click();
  await goOnCheck(host).waitFor({ state: 'detached' });
  await strip.locator('.choice.right').waitFor();
  await choicesLine.waitFor();
  assert(
    (await strip.locator('.choice.right').innerText()).includes('A map') &&
      (await choicesLine.innerText()).includes('Choices: A A piano · B A map ✔') &&
      (await askedLayer.locator('[data-question-recap]').innerText()).includes(ORB_Q) &&
      (await askedLayer.locator('[data-everyone]').count()) === 0,
    'its answer up: the right choice lit, the Choices line on the status line, the question above its answer; the ✍ dots gone',
  );
  // 📺 Show their answers on the pop-up: how many picked each, on its strip in its own layer (never who, without names).
  assert((await popWallRow.getAttribute('inert')) === null, 'its answer up: 📺 Show their answers can be pressed');
  const popCounts = () => strip.locator('.choice').evaluateAll((els) => els.map((e) => e.getAttribute('data-choice-pick')));
  await answersBox.getByRole('button', { name: '📺 Show their answers' }).click();
  await until(async () => (await popCounts()).every((n) => n !== null), { timeout: 3000, what: 'the counts on the pop-up’s choices' });
  assert(
    JSON.stringify(await popCounts()) === JSON.stringify(['1', '1']) &&
      (await strip.locator('.choice.right').innerText()).includes('×1') &&
      (await stageBoxIn(host).locator('[data-answer-wall]').count()) === 0,
    `📺 Show their answers on a multiple-choice pop-up: “×N” on each of its choices (${await popCounts()}), the right one still lit`,
  );
  await blur();
  await host.keyboard.press('n');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await askedLayer.waitFor({ state: 'detached' });
  assert(
    (await stageBoxIn(host).locator('[data-choice-pick], [data-answer-wall]').count()) === 0,
    'put away, its wall comes down with it (none left on the board)',
  );

  /** The stage's TIEBREAKER label is in sight and clear of what's drawn along the top (`sel`, in the stage). */
  const tbLabelClear = (/** @type {string} */ sel) =>
    host.evaluate((sel) => {
      const l = document.querySelector('.stage-box .final-label')?.getBoundingClientRect();
      const o = document.querySelector(`.stage-box ${sel}`)?.getBoundingClientRect();
      return !!l && !!o && l.height > 0 && (l.bottom <= o.top || l.top >= o.bottom || l.right <= o.left || l.left >= o.right);
    }, sel);

  // ---------- The Final, to a tie for first; then the ✍ tiebreaker ----------
  section('A ✍ tiebreaker');
  await nextRound();
  await finalControlsIn(host).locator('.wagers input[data-wager]').first().waitFor();
  // (The scores from the Final's wager rows: a board-game round's panel has no player rows.)
  const pts = await Promise.all(
    ['p1', 'p2', 'p3'].map(async (id) =>
      Number((await finalControlsIn(host).locator(`.wagers [data-player="${id}"] .check .small`).innerText()).replace('−', '-').replace(/[^\d-]/g, '')),
    ),
  );
  const top = Math.max(pts[0], pts[1]);
  assert(pts[2] < top, `Cy is behind (${pts.join(', ')})`);
  // (Wagers that bring Ann and Bob level when both are right: a tie for first, Cy behind. Cy wagers nothing.)
  for (const [i, id] of ['p1', 'p2', 'p3'].entries())
    await finalControlsIn(host)
      .locator(`.wagers input[data-wager="${id}"]`)
      .fill(String(i < 2 ? top - pts[i] : 0));
  for (const label of ['Show question ▶', '👁 Reveal answer', 'Start player reveals ▶']) {
    await host.waitForFunction((l) => document.querySelector('.panel [data-next]')?.textContent?.startsWith(l), label);
    await mainButton(host).click();
    // (Its think clock still running: it asks first.)
    if (label === '👁 Reveal answer') await revealAnyway(host);
  }
  await finalControlsIn(host).locator('.pl').first().waitFor();
  for (let i = 0; i < 3; i++) await finalControlsIn(host).locator('.pl').nth(i).getByRole('button', { name: '✔ Right' }).click();
  await mainButton(host).click();
  await statusLineIn(host, { hasText: 'Game over' }).waitFor();
  assert((await stageBoxIn(host).locator('.timer').count()) === 0, 'no countdown on the end screen (the Final’s is gone)');
  await hostPanelIn(host).locator('[data-tie]').getByRole('button', { name: '❓ Tiebreaker clue' }).click();
  await stageBoxIn(host, { hasText: 'Closest to 100?' }).waitFor();
  await stageBoxIn(host).locator('.timer').waitFor();
  // (Its own 120 s, read as m:ss or seconds: more than the Final's 30.)
  const tbClock = (await stageBoxIn(host).locator('.timer').innerText()).trim();
  const tbLeft = tbClock.includes(':') ? Number(tbClock.split(':')[0]) * 60 + Number(tbClock.split(':')[1]) : Number(tbClock);
  assert(tbLeft > 30, `the tiebreaker’s own countdown starts on its own as it opens (Start the countdown when a question shows): ${tbClock}`);
  for (const p of [ann, bob]) await p.locator('#answer-choices .choice').nth(2).waitFor();
  await sleep(500);
  assert(
    (await cy.locator('#answer-form').isHidden()) && !(await cy.getByLabel(/Your answer/).isVisible()),
    'the ✍ tiebreaker: both tied phones get an answer box, Cy’s (not tied) none',
  );
  const tbWho = hostPanelIn(host).locator('[data-tb-who]');
  await tbWho.waitFor();
  // In one window its notes wait while the tied players type: 🫣 Peek in their place, the words nowhere in the panel.
  await peek.waitFor();
  assert(
    !(await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes(TB_NOTES),
    'in one window the ✍ tiebreaker’s 📝 notes wait while the tied players type (“📝 🫣 Peek”, the words nowhere in the panel)',
  );
  // (Both answer, so nothing is left to ask about before its answer shows.)
  for (const [p, picked] of /** @type {const} */ ([
    [ann, '95'],
    [bob, '90'],
  ])) {
    await choice(p, picked).click();
    await p.locator('#answer-state').getByText('📨 Sent').waitFor();
  }
  await answersBox.locator('[data-answer-in]', { hasText: 'Ann 📨' }).waitFor();
  await answersBox.locator('[data-answer-in]', { hasText: 'Bob 📨' }).waitFor();
  assert((await answersBox.locator('[data-answer-in]').count()) === 2, 'the answers box lists the tied players only (not Cy)');
  // On stream: its choices, and a pill naming the tied players with only their dots; no 📺 Show their answers for it.
  const tbPill = stageBoxIn(host).locator('[data-everyone]');
  await host.waitForFunction(() => document.querySelector('.stage-box [data-everyone] [role="img"]')?.getAttribute('aria-label') === '2 of 2 answers in');
  assert(
    (await stageBoxIn(host).locator('[data-choices] .choice').count()) === 3 &&
      (await tbPill.innerText()).includes('✍ Ann and Bob answer') &&
      (await tbPill.locator('.dot').count()) === 2 &&
      (await answersBox.locator('[data-box="wall"]').count()) === 0 &&
      (await choicesLine.count()) === 0,
    `the ✍ tiebreaker: its 3 choices on stream, “✍ Ann and Bob answer” with their 2 dots, no wall button, its Choices line not yet (${(await tbPill.innerText()).replace(/\s+/g, ' ')})`,
  );
  assert(
    await until(() => tbLabelClear('[data-everyone]'), { timeout: 2000 }),
    'its TIEBREAKER label sits under the ✍ pill (over the slide drawn smaller), never under it',
  );
  const under = await host.evaluate(() => {
    const who = document.querySelector('.panel [data-tb-who]').getBoundingClientRect();
    const box = document.querySelector('.panel [aria-label="Answers from phones"]').getBoundingClientRect();
    return box.top >= who.bottom - 1;
  });
  assert(under && (await underStage(answersBox)), 'the tied players’ typed answers are under the 🏆 row, in the host panel, off the stage');
  await measure('✍ tiebreaker with phones');
  // Its answer shown (R; its countdown still running, the check may ask first: 👁 anyway): the notes show. Then hidden
  // again (R): their answers stay locked, as a ✍ clue's.
  await blur();
  await host.keyboard.press('r');
  if (await until(async () => (await goOnCheck(host, { ready: true }).count()) > 0, { timeout: 1500 })) {
    await anyway(host).click();
    await goOnCheck(host).waitFor({ state: 'detached' });
  }
  await ann.locator('#buzz-big').getByText('Answers locked').waitFor();
  await statusLineIn(host)
    .locator('.notes', { hasText: `📝 ${TB_NOTES}` })
    .waitFor();
  assert(true, 'its answer shown: the tiebreaker’s notes are on the status line');
  await choicesLine.waitFor();
  assert(
    (await choicesLine.innerText()).includes('Choices: A 95 · B 90 · C 97 ✔') &&
      (await stageBoxIn(host).locator('[data-question-recap]').innerText()).includes('Closest to 100?'),
    'its answer up: its Choices line on the status line, and its question above its answer',
  );
  assert(
    await until(() => tbLabelClear('[data-question-recap]'), { timeout: 2000 }),
    'its TIEBREAKER label sits under the question above its answer, never under it',
  );
  await blur();
  await host.keyboard.press('r');
  await host.waitForTimeout(800);
  await answersBox.getByRole('status').getByText('locked (the answer was on screen)').waitFor();
  assert(
    (await ann.locator('#answer-form').isHidden()) && (await bob.locator('#answer-form').isHidden()),
    'the ✍ tiebreaker’s answer shown then hidden: the tied phones stay locked, and its box says the answer was on screen',
  );

  // Its 🤫 card: to the tied players only (Ann and Bob, never Cy), by 📤 Send; never its words in the panel.
  const tbCards = hostPanelIn(host).locator('[data-tb-cards]');
  await tbCards.waitFor();
  const chips = (await tbCards.locator('[data-tile-card] .chip').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  assert(
    chips.join('|') === 'Ann ✓|Bob ✓' && !(await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes(TB_CARD),
    `the tiebreaker’s card offers the tied players only, both ticked (${chips.join(', ')}), and its words are nowhere in the panel`,
  );
  await tbCards.getByRole('button', { name: /^Send / }).click();
  for (const p of [ann, bob]) {
    const cover = p.getByRole('button', { name: 'Tap to see' });
    await cover.waitFor();
    await cover.tap();
    await p.getByText(TB_CARD).waitFor();
  }
  await sleep(500);
  assert((await cy.locator('.card').count()) === 0 && !(await cy.getByText(TB_CARD).count()), '📤 Send: Ann’s and Bob’s phones get it, Cy’s nothing');
  // ✘ Bob in the answers box: a 0 mark, no points. ✔ Ann crowns her, as her 🏆 would, and her phone says she won it.
  const tbRow = (who) => answersBox.locator(`[data-answer-row]`, { hasText: who });
  await tbRow('Bob')
    .getByRole('button', { name: /^Wrong: Bob/ })
    .click();
  await tbRow('Bob').getByText('✘ Wrong').waitFor();
  assert((await statusLineIn(host).innerText()).includes('Who won the tiebreaker?'), '✘ on Bob marks him wrong, and nobody has won yet');
  await tbRow('Ann')
    .getByRole('button', { name: /^Right: Ann/ })
    .click();
  await statusLineIn(host, { hasText: '🏆 Ann won' }).waitFor();
  await tbRow('Ann').getByText('✔ Right').waitFor();
  assert(
    (await tbWho.locator('button[aria-pressed="true"]').innerText()) === '🏆 Ann',
    '✔ on Ann in the answers box crowns her, the same as her 🏆 (pressed in the Who won? row)',
  );
  // (Its card open on her phone, the line is above it, not in the big buzzer.)
  await ann.getByText('🏆 You won the tiebreaker!').filter({ visible: true }).first().waitFor();
  assert(true, 'Ann’s phone says “🏆 You won the tiebreaker!”');
  // ↩ Back to results (its answer hidden again, N would show it first): the tiebreaker's card comes off the tied phones.
  await hostPanelIn(host)
    .getByRole('button', { name: /^↩ Back to results/ })
    .click();
  await statusLineIn(host, { hasText: 'Game over' }).waitFor();
  for (const p of [ann, bob]) await until(async () => !(await p.getByText(TB_CARD).count()), { what: 'the tiebreaker’s card off the phone' });
  assert(true, '↩ Back to results: the tiebreaker’s card comes off the tied phones');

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
