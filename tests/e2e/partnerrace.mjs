// @ts-check
// 🤝 A partner clue played each for themselves (the picker against everyone, the others racing to guess), with phone
// buzzers against the real buzzer room (buzzer/ under `wrangler dev`, local; needs `npm ci` in buzzer/). The picker's
// phone says what's theirs ("🗣️ You're describing!", their part's word under it) while the racers' say "🎯 Race to guess!",
// each with a ✍ box. The stage's parts badge gets a ✍ dot per racer, filled once their guess is in: names and colours
// only, never the words (nor does the host panel show them before the answer). The host reads the guesses in the ✍
// answers box inside the 🤝 box, a row per racer in order (Dan has no phone: "answers out loud"), Who got it? still at
// its foot, which stays in sight at 1280x720. A ✔ on one racer's score chip gives that phone its own "✔ Right! +$400"
// while the others type on; ✔ Got it then gives the rest "✘ Wrong" on theirs. A second clue played by sides (the
// picker against everyone else, who guess together) has a row for every guesser on that side.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  assert,
  assertEq,
  appFile,
  boardIn,
  boardTilesIn,
  editorReady,
  failureShots,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  openGameFile,
  packGame,
  resultsPath,
  section,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
  untilWith,
} from './helpers.mjs';

const file = appFile();
const buzzer = await startBuzzer('buzzer-race-');
const { base } = buzzer;
const until = untilWith({ timeout: 10_000 });

/** @param {string} id @param {string} t */
const text = (id, t) => ({
  id,
  x: 160,
  y: 300,
  w: 1600,
  h: 300,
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
const game = {
  id: 'g_partner_race',
  version: 2,
  title: 'Partner race',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: true,
    defaultTimerSeconds: 60,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
  },
  // (Dan joins no phone: a racer, and a guesser, who answers out loud.)
  players: ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round 1',
      mode: 'board',
      values: [400],
      dailyDoubleCount: 0,
      categories: [
        {
          id: 'c1',
          title: 'Race',
          clues: [
            {
              id: 'q1',
              value: null,
              type: 'partner',
              partner: {
                game: 'describe',
                giver: 'picker',
                got: { giver: 50, guesser: 100 },
                missed: { giver: 0, guesser: 0 },
                points: 'custom',
                sides: 'everyone',
                rivals: true,
                typeGuess: true,
              },
              questionSlide: { background: {}, elements: [text('q1q', 'Describe a cat')] },
              answerSlide: { background: {}, elements: [text('q1a', 'Cat')] },
              cards: [],
            },
          ],
        },
        {
          id: 'c2',
          title: 'Sides',
          clues: [
            {
              id: 'q2',
              value: null,
              type: 'partner',
              // (The picker against everyone else, who guess together: one side of three guessers.)
              partner: {
                game: 'describe',
                giver: 'picker',
                got: { giver: 100, guesser: 50 },
                missed: { giver: 0, guesser: 0 },
                points: 'custom',
                sides: 'everyone',
                typeGuess: true,
              },
              questionSlide: { background: {}, elements: [text('q2q', 'Describe a dog')] },
              answerSlide: { background: {}, elements: [text('q2a', 'Dog')] },
              cards: [],
            },
          ],
        },
      ],
    },
  ],
  media: [],
  audio: {},
  wheels: [],
  dice: [],
  theme: {},
};
const packPath = resultsPath('partner-race.brainrot');
writeFileSync(packPath, await packGame(game, {}));

let browser;
const errors = [];
/** @param {import('playwright-core').Page} p @param {string} name */
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/** The phone's button (or what's over its cards) comes to say `big`, and `small` under it when given. */
const says = (/** @type {import('playwright-core').Page} */ p, /** @type {string} */ big, /** @type {string} */ small = '') =>
  until(() =>
    p.evaluate(
      ([b, s]) => {
        // (A word joiner keeps a sign on its amount's line: not part of what it says.)
        const t = (/** @type {string} */ id) => (document.getElementById(id)?.textContent ?? '').replace(/⁠/g, '');
        return t('buzz-big') === b && (!s || t('buzz-small') === s);
      },
      [big, small],
    ),
  );
const GUESS = 'Kitty-zz-words';

try {
  browser = await launchChromium();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const host = watch(await ctx.newPage(), 'host');
  /** Everything the host tells the room. @type {any[]} */
  const states = [];
  host.on('websocket', (ws) =>
    ws.on('framesent', (f) => {
      try {
        const m = JSON.parse(String(f.payload));
        if (m.t === 'state') states.push(m.state);
      } catch {
        // not JSON
      }
    }),
  );
  const last = () => states.at(-1);
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, packPath);
  await host.getByText(/^Opened “/).waitFor();
  await editorReady(host);
  await host.getByRole('button', { name: '▶ Play' }).click();
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  const code = await startRoomOn(card);
  /** @param {string} name @param {string} seat */
  const join = async (name, seat) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const p = watch(await c.newPage(), name);
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name: seat }).click();
    await p.locator('#me').getByText(seat).waitFor();
    return p;
  };
  const ann = await join('ann', 'Ann');
  const bob = await join('bob', 'Bob');
  const cat = await join('cat', 'Cat');
  await startNewGame(host);
  const panel = hostPanelIn(host);
  const stage = stageBoxIn(host);
  const box = panel.locator('[data-partner-panel]');

  section('The question: the picker’s own line, the racers’ race');
  await boardTilesIn(host).first().click();
  await box.waitFor();
  const picked = box.getByRole('button', { name: 'Ann picked it' });
  if (await picked.count()) await picked.click();
  await host.keyboard.press('n');
  await stage.locator('[data-partner-badge]').waitFor();
  const annSeat = last()?.seats.find((/** @type {any} */ s) => s.name === 'Ann')?.id;
  assert(
    await until(() => last()?.status?.also?.seats?.join() === annSeat && last().status.seatsText === '🎯 Race to guess! First right answer scores'),
    `the room is told the racers’ line and the picker’s, a second group (${JSON.stringify(last()?.status)})`,
  );
  assert(
    await says(ann, '🗣️ You’re describing!', 'You’re the describer: the others race to guess'),
    'the picker’s phone: “🗣️ You’re describing!”, their part’s word under it',
  );
  assert(!(await ann.getByLabel(/Your answer/).isVisible()), 'the picker has no ✍ box');
  for (const [p, name] of /** @type {const} */ ([
    [bob, 'Bob'],
    [cat, 'Cat'],
  ]))
    assert(await until(() => p.getByLabel(/Your answer/).isVisible()), `${name}’s phone: a ✍ box for their guess`);
  const dots = stage.locator('[data-race-guesses] .dot');
  assert(await until(async () => (await dots.count()) === 3), 'the stage’s badge: a ✍ dot per racer');
  assert((await stage.locator('[data-race-guesses] .dot.in').count()) === 0, 'none filled before a guess is in');
  assert(
    (await stage.locator('[data-race-guesses] .dots').getAttribute('aria-label')) === '0 of 3 guesses in',
    'and in words for a screen reader: “0 of 3 guesses in”',
  );

  section('The ✍ answers box: a row per racer, in order, Who got it? still at the foot');
  const guessBox = box.locator('[data-partner-answers]');
  await guessBox.waitFor();
  const rowNames = async () => (await guessBox.locator('[data-player-id] .who').allInnerTexts()).map((t) => t.trim());
  assertEq(JSON.stringify(await rowNames()), JSON.stringify(['Bob', 'Cat', 'Dan']), 'the box has every racer’s row, in order');
  assert((await guessBox.getByText('✍ Guessers', { exact: true }).count()) === 1, 'headed in the game’s guesser word, for several: “✍ Guessers”');
  const tallyNow = () => guessBox.locator('[role="status"]').innerText();
  assert(
    (await tallyNow()).startsWith('0 of 2 phones answered · Dan answers out loud') && !(await tallyNow()).includes('locked'),
    `its count: the racers with a phone, and Dan out loud (${await tallyNow()})`,
  );
  assertEq(
    await guessBox.locator('[data-answer-in]', { hasText: 'Dan' }).getAttribute('title'),
    'No phone connected',
    'Dan, with no phone, has his row: “No phone connected”',
  );
  assertEq(await guessBox.locator('[data-answer-in]', { hasText: 'Bob' }).getAttribute('title'), 'Waiting…', 'Bob, still typing, has his row: “Waiting…”');
  for (const name of ['Bob', 'Cat', 'Dan'])
    assert((await box.getByRole('button', { name: `${name} got it` }).count()) === 1, `Who got it?: ${name}’s chip is still there, beside the box`);
  // A laptop's 1280x720: the 🤝 box with three guessers keeps its foot (Who got it?, ✘ Missed) in sight.
  await host.setViewportSize({ width: 1280, height: 720 });
  await sleep(400);
  const foot = box.locator('[data-partner-foot]');
  const footSeen = await foot.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + Math.min(40, r.width / 2), r.top + r.height / 2);
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight, mine: !!hit && el.contains(hit) };
  });
  assert(
    footSeen.top >= 0 && footSeen.bottom <= footSeen.h && footSeen.mine,
    `1280x720, three guessers: the 🤝 box's foot is in sight, nothing over it (${JSON.stringify(footSeen)})`,
  );
  await host.screenshot({ path: resultsPath('partner-race-box-720.png') });
  await host.setViewportSize({ width: 1400, height: 900 });

  section('A guess comes in: its dot fills, its words show nowhere');
  await bob.getByLabel(/Your answer/).fill(GUESS);
  await bob.getByRole('button', { name: 'Send answer' }).click();
  await bob.locator('#answer-state').getByText('📨 Sent').waitFor();
  assert(await until(async () => (await stage.locator('[data-race-guesses] .dot.in').count()) === 1), 'Bob’s dot fills on the stage');
  assert((await stage.locator('[data-race-guesses] .dot.in').getAttribute('title')) === 'Bob', 'the filled dot is Bob’s (his name, never his words)');
  assert(
    !(await stage.innerText()).includes(GUESS) && !(await panel.innerText()).includes(GUESS),
    'the guess’s words are on neither the stage nor the host panel',
  );
  assert(
    await until(async () => (await guessBox.locator('[data-answer-in]', { hasText: 'Bob 📨' }).count()) === 1),
    'the ✍ box: Bob’s row says his guess is in (📨), never its words',
  );
  assert((await tallyNow()).startsWith('1 of 2 phones answered'), `its count: 1 of 2 (${await tallyNow()})`);
  await host.screenshot({ path: resultsPath('partner-race-dots.png') });

  section('One racer judged: their phone says how, the other types on');
  await host.getByRole('button', { name: /^Right: Cat( |$)/ }).click();
  assert(await says(cat, '✔ Right! +$400'), 'Cat’s phone: “✔ Right! +$400”');
  assert(!(await cat.getByLabel(/Your answer/).isVisible()), 'Cat’s ✍ box has closed');
  const catIn = guessBox.locator('[data-answer-in]', { hasText: 'Cat' });
  assert(
    await until(async () => (await catIn.getAttribute('title')) === 'No answer' && (await catIn.locator('.text').innerText()).trim() === '—'),
    `the ✍ box: Cat’s row says no guess came (“—”, “No answer”), not that he’s still typing (${await catIn.innerText()})`,
  );
  assert(
    (await guessBox.locator('[data-answer-in]', { hasText: 'Bob 📨' }).count()) === 1 &&
      (await tallyNow()).startsWith('1 of 1 phone answered · Dan answers out loud'),
    `Bob’s row still says his guess is in, and the count no longer waits for Cat (${await tallyNow()})`,
  );
  assert(
    await until(async () => (await dots.count()) === 2 && (await stage.locator('[data-race-guesses] .dot.in').count()) === 1),
    'the stage keeps Bob’s filled dot and Dan’s hollow one, and none for Cat (judged, no guess in)',
  );
  assert(
    await until(async () => (await bob.getByLabel(/Your answer/).isVisible()) || (await bob.locator('#answer-state').isVisible())),
    'Bob’s phone still has his ✍ box: he races on',
  );
  assert(
    await until(() => !last()?.status?.seats?.includes(last()?.seats.find((/** @type {any} */ s) => s.name === 'Cat')?.id)),
    'Cat is out of the race’s line now (his phone says how it went)',
  );

  section('✔ Got it: the rest get ✘ on their phones, the picker their own share and how it went');
  await sleep(1100);
  await host.keyboard.press('Enter');
  await panel.locator('[data-judged]').waitFor();
  assert(await says(bob, '✘ Wrong', `Your guess: “${GUESS}”`), 'Bob’s phone: “✘ Wrong”, his own guess under it');
  assert(await says(ann, '✔ Got it! +$200', '✔ Cat got it! Cat +$400 · Ann +$200'), 'the picker’s phone: their own share, “✔ Got it! +$200”, over how it went');
  assert(await says(cat, '✔ Right! +$400'), 'Cat’s phone still says his own');
  assert(await until(async () => (await stage.locator('[data-race-guesses]').count()) === 0), 'judged: the dots go');
  assert(
    !(await panel.innerText()).includes(GUESS) && !(await tallyNow()).includes('locked'),
    'judged, the answer not up: still no words in the ✍ box (one window), and its head never says “locked”',
  );
  await bob.screenshot({ path: resultsPath('partner-race-phone.png') });

  section('A clue played by sides: a row for every guesser on the side');
  // (The answer up, then back to the board.)
  await host.keyboard.press('r');
  await sleep(300);
  if (await goOnCheck(host).count()) {
    await goOnCheck(host, { ready: true }).waitFor();
    await host.keyboard.press('r');
  }
  await host.keyboard.press('Escape');
  await boardIn(stage).waitFor();
  await host.keyboard.press('p');
  await host.keyboard.press('1');
  await stage.locator('.tile[aria-label^="Sides for $400"]').click();
  await box.waitFor();
  const picked2 = box.getByRole('button', { name: 'Ann picked it' });
  // (A chip click on the spot of "Ann picked it" within a second would be taken for the rest of that click: wait it out.)
  if (await picked2.count()) {
    await picked2.click();
    await sleep(1100);
  }
  // Bob off the side and back on: Cat leads it now, Bob last ("Cat, Dan, Bob"), not the players' order.
  const sidesLine = box.locator('[data-partner-sides-line]');
  const bobChip = box.locator('[data-partner-sides] button', { hasText: 'Bob' });
  await bobChip.click();
  assert(await until(async () => (await sidesLine.innerText()).trim() === 'Ann vs Cat, Dan'), `Bob is off the side (${await sidesLine.innerText()})`);
  await bobChip.click();
  assert(
    await until(async () => (await sidesLine.innerText()).trim() === 'Ann vs everyone else' && (await bobChip.getAttribute('aria-pressed')) === 'true'),
    `and back on it, last (${await sidesLine.innerText()})`,
  );
  await host.keyboard.press('n');
  await stage.locator('[data-partner-badge]').waitFor();
  await guessBox.waitFor();
  assertEq(
    JSON.stringify(await rowNames()),
    JSON.stringify(['Cat', 'Dan', 'Bob']),
    'the box has every guesser on the side, in the side’s order (its lead first), not the players’',
  );
  assert((await guessBox.getByText('✍ Guessers', { exact: true }).count()) === 1, 'headed “✍ Guessers”');
  for (const [p, name] of /** @type {const} */ ([
    [bob, 'Bob'],
    [cat, 'Cat'],
  ]))
    assert(await until(() => p.getByLabel(/Your answer/).isVisible()), `${name}’s phone: a ✍ box for the side’s guess`);
  await cat.getByLabel(/Your answer/).fill('Doggo-zz');
  await cat.getByRole('button', { name: 'Send answer' }).click();
  assert(await until(async () => (await guessBox.locator('[data-answer-in]', { hasText: 'Cat 📨' }).count()) === 1), 'Cat’s guess is in: his row says so (📨)');
  assert(!(await panel.innerText()).includes('Doggo-zz'), 'one window: never the words before the answer');

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Partner race phones E2E passed.');
} catch (e) {
  await failureShots('partnerrace', browser);
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  buzzer.stop();
}
