// @ts-check
// Wagers from phones, end to end: the built app hosts a game against the real buzzer room (buzzer/ under `wrangler dev`,
// local), with the audience window open, and players send their wagers from the real phone page. A Daily Double: its
// player's phone sends the wager (refused over the max: their score, or $2,000 if less; not once the host ticks Ignore
// the limit), the host's box fills in
// marked 📱, the others see who is wagering, and it locks when the question shows. A Final: two phones wager, change
// their minds, one reloads, the host changes one, and Show question locks them; the audience window never has an
// amount on it. Then a team: anyone on it sends the team's wager, and the host sees who; that host keeps one window
// (viewers see it), so the amounts phones send stay hidden in its panel until the reveals show them. The Final's answers
// too: typed on the phones once the question shows, only the host sees them (one window: not until each is revealed),
// and N in the reveals puts each on stream before C / X shows the wager. The team's Final has multiple choice (made in
// its editor): they show on stream under the question (the right one lit with the answer), a member taps one, and the
// reveal says whether it's the right one. Last, a 💰 Everyone wagers tile beside the Final's case, with teams: one wager
// and one typed answer a team, sent by anyone on it, hidden in one window until the reveals, the verdict on every
// member's phone, and no phone ever says "Final". Needs `npm ci` in buzzer/.
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  anyway,
  appFile,
  assert,
  awardRowIn,
  boardIn,
  boardTilesIn,
  checkItem,
  failureShots,
  finalControlsIn,
  flowIs,
  gameJson,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  mainButton,
  noSelection,
  openGameFileAnyway,
  playWithPlayers,
  quick,
  recordSeen,
  revealAnyway,
  roundTabsIn,
  seenWhere,
  selectedWords,
  shownOf,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
  statusLineIn,
  toastsIn,
  openRules,
  wagerTileGame,
} from './helpers.mjs';

const file = appFile();
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const buzzer = await startBuzzer('buzzer-wagers-');
const { base } = buzzer;

let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
const shot = async (name, p) => shots && (await p.screenshot({ path: `${shots}/${name}.png` }));

/**
 * A host window with the buzzer server set, on a new game with a Jeopardy board and a Final. `seen`: it records all it
 * shows and says (recordSeen).
 */
async function newHost(viewport = { width: 1400, height: 900 }, seen = false) {
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  if (seen) await ctx.addInitScript(recordSeen);
  const host = watch(await ctx.newPage(), 'host');
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);
  return host;
}

/** Buzzer mode on (Teams too with `teams`), the room started: its code. */
async function startRoom(host, teams = false) {
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  // (When the buzzers open is in ⚖ Rules › Countdown, with phone buzzers on.)
  await (await openRules(host)).getByLabel('Open the buzzers').selectOption('host');
  if (teams) await card.getByLabel(/Teams: people join a team/).check();
  return await startRoomOn(card);
}

async function phonePage(code, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
  const p = watch(await ctx.newPage(), name);
  await p.goto(`${base}/${code}`);
  return p;
}

const big = (p) => p.locator('#buzz-big');
const small = (p) => p.locator('#buzz-small');
const form = (p) => p.locator('#wager-form');
const answerForm = (p) => p.locator('#answer-form');
/** Type an answer on a phone and send it. */
async function sendAnswer(p, words) {
  await p.locator('#answer-in').fill(words);
  await p.locator('#answer-send').click();
}
/** The score and max line sits between the wager box's label and the box. */
const wagerInfoOverBox = (p) =>
  p.evaluate(() => {
    const y = (id) => document.getElementById(id).getBoundingClientRect();
    return y('wager-label').bottom <= y('wager-info').top && y('wager-info').bottom <= y('wager-in').top && y('wager-in').bottom <= y('wager-send').top;
  });
/** Type a wager on a phone and send it. */
async function sendWager(p, amount) {
  await p.locator('#wager-in').fill(String(amount));
  await p.locator('#wager-send').click();
}
const text = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
/** Every amount in `amounts` is missing from the page's text (in any of the ways it could be written). */
async function noneOf(p, amounts) {
  const t = await text(p);
  return amounts.every((n) => !t.includes(String(n)) && !t.includes(n.toLocaleString('en-US')));
}

try {
  browser = await launchChromium();

  // ---------- The host: a Daily Double on the board, 3 players, the audience window ----------
  const host = await newHost();
  await host.locator('.tile').nth(3).click();
  await host.getByRole('combobox', { name: /^Type/ }).selectOption('dailyDouble');
  // Its question, for the phones once it shows.
  await host.getByRole('button', { name: /Text/ }).first().click();
  await host.keyboard.type('Which meme dog says doge?');
  await host.getByRole('button', { name: 'Done' }).click();
  await playWithPlayers(host, 3);
  const code = await startRoom(host);
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  watch(aud, 'audience');

  // Ann and Bo join from their phones (Player 3 has none).
  const join = async (name, seat) => {
    const p = await phonePage(code, name);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name: seat }).click();
    await p.locator('#me').getByText(seat).waitFor();
    return p;
  };
  const ann = await join('ann', 'Player 1');
  const bo = await join('bo', 'Player 2');
  await startNewGame(host);
  await host.getByRole('button', { name: 'Skip intro' }).click();

  // ---------- A Daily Double ----------
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .nth(3)
    .click();
  const dd = hostPanelIn(host).locator('.dd', { hasText: 'Who picked it?' });
  await dd.waitFor();
  assert((await form(ann).isHidden()) && (await form(bo).isHidden()), 'nobody picked for the Daily Double yet: no phone has a wager box');
  assert((await dd.innerText()).includes('Who picked it? Pick a player.'), 'the host is asked “Who picked it? Pick a player.”');
  // The blue Show question ▶ is never greyed: pressed with nobody picked, the question waits and the status line says why.
  assert(
    (await mainButton(host, 'Show question ▶').isEnabled()) && (await dd.getByRole('button', { name: 'Show question ▶' }).count()) === 0,
    'nobody picked: the blue Show question ▶ is not greyed (and the box has no copy of it)',
  );
  await mainButton(host, 'Show question ▶').click();
  await statusLineIn(host).locator('[data-click-note]', { hasText: 'Who picked it? Click their name (the keys stay in the Wager box)' }).waitFor();
  assert(
    (await dd.count()) === 1 && !(await toastsIn(host, { hasText: 'Who picked it?' }).count()),
    'pressed with nobody picked: the question waits, and the status line (not a toast at the foot) says to click who picked it',
  );
  assert(await dd.getByRole('button', { name: 'True Daily Double' }).isDisabled(), 'True Daily Double is off (with no amount) until a player is picked');
  assert(
    (await dd.locator('[data-dd-phones]').innerText()).includes('Once you pick them'),
    'the phones’ line is there from the start (the box doesn’t grow as a wager comes in)',
  );
  const key1 = dd.locator('.chip .key', { hasText: '1' });
  assert(await key1.isVisible(), 'nobody picked yet: the chips show their number keys (1–9 pick who picked it)');
  const ddBox = async () => Math.round((await dd.boundingBox()).height);
  const ddH = await ddBox();
  await dd.locator('.chip', { hasText: 'Player 1' }).click();
  await form(ann).waitFor();
  assert(await key1.isHidden(), 'picked: the number keys go from the chips (they type the wager now)');
  assert(
    (await ann.locator('#wager-label').innerText()) === 'Your wager (shown on stream if the host shows it)' && (await ann.locator('#wager-head').count()) === 0,
    'the player who found it gets a wager box on their phone, under “Daily Double — you’re up!”: one label, “Your wager (shown on stream if the host shows it)”, no heading saying it again',
  );
  assert(await wagerInfoOverBox(ann), 'their score and max are over the box (in sight while they type), not under Send wager');
  assert(
    (await ann.locator('#wager-info').innerText()) === 'Score $0 · Tied for 1st of 3 · Max $2,000',
    `with their score, where they stand and their max: $2,000 at $0 (${await ann.locator('#wager-info').innerText()})`,
  );
  await big(bo).getByText('Player 1 is wagering…').waitFor();
  assert(true, 'the other phones see "Player 1 is wagering…"');
  // What's on screen over it: the category and "Daily Double" (not the tile's value), no question yet.
  const caption = async (p) => ((await p.locator('#clue-cap').isVisible()) ? await p.locator('#clue-cap').innerText() : '');
  const clueWords = (p) => p.locator('#clue').innerText();
  for (const [p, who] of [
    [ann, 'her phone'],
    [bo, 'the others'],
  ])
    assert(
      /^\S.* · Daily Double$/.test(await caption(p)) && !(await caption(p)).includes('$') && !(await clueWords(p)).includes('doge'),
      `the Daily Double’s wager, on ${who}: its category and “Daily Double” over it, no question yet (“${await caption(p)}”, “${await clueWords(p)}”)`,
    );
  assert((await clueWords(ann)) === 'Daily Double — you’re up!', `her wager box still says “Daily Double — you’re up!” (${await clueWords(ann)})`);
  await dd.getByText('📱 waiting…').waitFor();
  assert(true, 'the host sees the phone can send it ("📱 waiting…")');
  // Show question ▶ with the wager still to come: the keys stay in the Wager box, and the status line says whose phone.
  await mainButton(host, 'Show question ▶').click();
  await statusLineIn(host).locator('[data-click-note]', { hasText: 'Waiting on Player 1’s phone: type their wager here if it doesn’t come' }).waitFor();
  await host.waitForFunction(() => document.activeElement?.matches('.dd input[type=number]'));
  assert(
    (await dd.count()) === 1 && (await mainButton(host, 'Show question ▶').isEnabled()),
    'Show question ▶ with the wager to come: the question waits, the keys in the Wager box (never greyed)',
  );

  // The limit is on (the default): over the max is refused, with a clear message, and nothing reaches the host.
  assert(!(await dd.getByLabel('Ignore the limit').isChecked()), 'a Daily Double starts with Ignore the limit unticked');
  assert(
    (await dd.locator('.max').innerText()) === 'Max $2,000 (their score, or $2,000 if they have less)',
    `the box says the max and the rule (${await dd.locator('.max').innerText()})`,
  );
  // Typed, the line under the box already says what to type instead; tapped, it's refused with that one line (no red
  // “over your max” beside it).
  await ann.locator('#wager-in').fill('5000');
  await ann
    .locator('#wager-state')
    .getByText(/^Type \$2,000 or less, then (tap|click) Send wager\.$/)
    .waitFor();
  await ann.locator('#wager-send').click();
  await sleep(300);
  assert(
    (await dd.locator('input[type=number]').inputValue()) === '' &&
      /^Type \$2,000 or less, then (tap|click) Send wager\.$/.test(await ann.locator('#wager-state').innerText()) &&
      (await ann.locator('#wager-err').innerText()) === '',
    `the limit on: a wager over the max is refused on the phone, one line says what to type (${await ann.locator('#wager-state').innerText()} | ${await ann.locator('#wager-err').innerText()})`,
  );
  // Ticked, the phone has no max; unticked again, it's back.
  await dd.getByLabel('Ignore the limit').check();
  await ann.waitForFunction(() => document.getElementById('wager-info').textContent === 'Score $0 · Tied for 1st of 3 · No limit');
  assert(
    (await dd.locator('.max').innerText()).startsWith('No max now (it would be $2,000'),
    'Ignore the limit ticked: the phone says “No limit”, the box “No max now”',
  );
  await dd.getByLabel('Ignore the limit').uncheck();
  await ann.waitForFunction(() => document.getElementById('wager-info').textContent === 'Score $0 · Tied for 1st of 3 · Max $2,000');
  // A refusal of what was typed goes as soon as the box is fixed.
  await sendWager(ann, '');
  await ann.locator('#wager-err').getByText('Type a whole number, 0 or more.').waitFor();
  await ann.locator('#wager-in').fill('777');
  assert((await ann.locator('#wager-err').innerText()) === '', 'the red “Type a whole number” goes once an amount is typed');
  // (While it says what's wrong with the box, no “Not sent yet: tap Send wager” under it: they just did.)
  await sendWager(ann, '-5');
  await ann.locator('#wager-err').getByText('Type a whole number, 0 or more.').waitFor();
  assert(
    (await ann.locator('#wager-state').innerText()) === '',
    `a wager the phone can't send (-5): only the red reason, no “Not sent yet” (${await ann.locator('#wager-state').innerText()})`,
  );
  await shot('wager-invalid', ann);
  await ann.locator('#wager-in').fill('77');
  assert(/^Not sent yet/.test(await ann.locator('#wager-state').innerText()), 'once the box changes, “Not sent yet” is back');
  await sendWager(ann, 777);
  await ann.locator('#wager-state').getByText('You can change it until the question shows.', { exact: true }).waitFor();
  // (The quiet “📨 Sent” button says it's in, and the box shows the amount: the line under it doesn't say either again.)
  assert(
    (await ann.locator('#wager-state').innerText()) === 'You can change it until the question shows.' &&
      (await ann.locator('#wager-state').evaluate((e) => e.classList.contains('plain-note'))),
    'sent: the line under the box says only until when it can change, quietly (no second “📨 Sent”, no amount)',
  );
  // The box holds what was sent: the button is a quiet “📨 Sent” (pressing it sends nothing), the blue Change wager as
  // soon as the box differs.
  const wagerBtn = async (p) => [await p.locator('#wager-send').innerText(), await p.locator('#wager-send').evaluate((e) => e.className)].join(' | ');
  assert((await wagerBtn(ann)) === '📨 Sent | sent', `sent: the button is a quiet “📨 Sent”, not blue (${await wagerBtn(ann)})`);
  await ann.locator('#wager-send').dblclick();
  await sleep(150);
  assert(
    (await ann.locator('#wager-state').innerText()) === 'You can change it until the question shows.',
    'a double press of “📨 Sent” sends nothing (no “Sending…”)',
  );
  await ann.locator('#wager-in').fill('778');
  assert((await wagerBtn(ann)) === 'Change wager | primary', `the box changed: the blue Change wager (${await wagerBtn(ann)})`);
  await sendWager(ann, '12.5');
  await ann.locator('#wager-err').getByText('Type a whole number, 0 or more.').waitFor();
  assert(
    (await ann.locator('#wager-state').innerText()) === 'What the host has: $777',
    `a change the phone can't send (12.5): the red reason, and what the host has, without “Not sent yet” (${await ann.locator('#wager-state').innerText()})`,
  );
  await ann.locator('#wager-in').fill('777');
  assert((await wagerBtn(ann)) === '📨 Sent | sent', 'back to what was sent: “📨 Sent” again');
  await host.waitForFunction(() => /** @type {HTMLInputElement | null} */ (document.querySelector('.dd input[type=number]'))?.value === '777');
  await dd.getByText('📱 from phone').waitFor();
  assert(true, 'sent from the phone: the host’s wager box fills in (777) marked “📱 from phone”, and the phone’s button says “📨 Sent”');
  await host.locator('.info .dd', { hasText: '⭐ Daily Double · Player 1’s wager is in ($777)' }).waitFor();
  assert(true, 'the host’s right column says the wager is in ($777), no longer “waiting for the wager”');
  const said = (who) =>
    host
      .waitForFunction((w) => document.getElementById('live-region')?.dataset.said?.includes(`${w}’s wager is in (from their phone)`), who)
      .then(() => host.evaluate(() => document.getElementById('live-region').dataset.said));
  assert(!/777/.test(await said('Player 1')), 'a screen reader hears that the wager is in, not how much');
  assert((await ddBox()) === ddH, `the Daily Double box keeps its height from the pick to the phone’s wager (${ddH}px)`);
  await shot('pw-1-dd-host', host);
  await shot('pw-2-dd-phone', ann);
  assert(await noneOf(aud, [777]), 'the audience window has no sign of the amount');
  assert(await noneOf(bo, [777]), 'nor does the other phone');
  // The host types over it: it's the host's.
  await dd.locator('input[type=number]').fill('600');
  await dd.getByText('📱 from phone').waitFor({ state: 'detached' });
  await ann.locator('#wager-state').getByText('The host has your wager as $600').waitFor();
  assert(true, 'the host types over it: the 📱 mark goes, and the phone shows the host’s amount');
  await sendWager(ann, 700);
  await host.waitForFunction(() => /** @type {HTMLInputElement | null} */ (document.querySelector('.dd input[type=number]'))?.value === '700');
  await mainButton(host).click();
  await big(ann).getByText("You're answering!").waitFor();
  assert(
    (await small(ann).innerText()) === 'Your wager: $700 · say your answer' && (await ann.locator('#buzz').getAttribute('class')) === 'first',
    `Show question locks it: she's on the spot, so her phone says “You're answering!” in her colour, her wager under it (${await small(ann).innerText()})`,
  );
  // The question is on screen now: on every phone too, under its category, as on any clue.
  for (const [p, who] of [
    [ann, 'her phone'],
    [bo, 'the others'],
  ]) {
    await p.locator('#clue', { hasText: 'Which meme dog says doge?' }).waitFor();
    assert(/ · Daily Double$/.test(await caption(p)), `the question shows on ${who}, under “… · Daily Double” (${await caption(p)})`);
  }
  const clueOverBuzz = await ann.evaluate(() => {
    const c = document.getElementById('clue').getBoundingClientRect();
    const b = document.getElementById('buzz').getBoundingClientRect();
    return c.height > 0 && c.bottom <= b.top + 1 && b.bottom <= innerHeight + 1;
  });
  assert(clueOverBuzz, 'her phone: the question over “You’re answering!”, all of it on the screen');
  await shot('pw-2b-dd-question-phone', ann);
  // The host fixes it in the Amount box (the question is up): the phone has the host's amount, not the one it sent.
  const amountBox = awardRowIn(host).getByLabel('Amount');
  await amountBox.fill('500');
  await small(ann).getByText('Your wager: $500').waitFor();
  assert(true, 'the host fixes the wager in the Amount box: the phone says “Your wager: $500”, not the $700 it sent');
  await amountBox.fill('700');
  await small(ann).getByText('Your wager: $700').waitFor();
  await big(bo).getByText('Player 1 is answering').waitFor();
  assert((await small(bo).innerText()) === 'Daily Double', 'and the other phones say “Player 1 is answering · Daily Double” (no longer “wagering…”)');
  assert(await noneOf(aud, [700, 777]), 'the audience window still has no amount (until the host shows the wager)');
  // Shift+Tab to the ✔ on her chip, then Shift+Enter: wrong (− Deduct), as Shift+Enter is anywhere, not a press of the
  // ✔ the keys are on. Ctrl+Z takes it back. (Past the second after the question in which the keys don't judge.)
  await host.waitForTimeout(1100);
  await host.getByRole('button', { name: 'Wrong: Player 1 −$700' }).focus();
  await host.keyboard.press('Shift+Tab');
  assert(await host.getByRole('button', { name: 'Right: Player 1 +$700' }).evaluate((e) => e === document.activeElement), 'Shift+Tab takes the keys to her ✔');
  await host.keyboard.press('Shift+Enter');
  await hostPanelIn(host).locator('.mark.wrong').waitFor();
  assert((await hostPanelIn(host).locator('.mark.right').count()) === 0, 'Shift+Enter there marks her wrong (− Deduct), not right');
  await host.keyboard.press('Control+z');
  await hostPanelIn(host).locator('.mark.wrong').waitFor({ state: 'detached' });
  // Right: Player 1 has 700 to wager in the Final.
  await host.getByRole('button', { name: 'Right: Player 1 +$700' }).click();
  await ann.locator('#me').getByText('Player 1 · $700').waitFor();
  // Judged: the phones say how it went (the question still up), not “Wager locked” or “is answering”.
  await small(bo).getByText('Player 1 got the Daily Double').waitFor();
  await big(ann)
    .getByText(/^✔ Right! \+\u2060?\$700$/)
    .waitFor();
  assert(
    (await small(ann).innerText()) === 'Your Daily Double' && (await ann.locator('#buzz.right').count()) === 1,
    `judged: her phone says “✔ Right! +$700” in green over “Your Daily Double”, the others “Player 1 got the Daily Double” (${await small(ann).innerText()})`,
  );
  await host.keyboard.press('Escape');

  // ---------- The Final: both phones wager ----------
  await host.waitForTimeout(450);
  await host.locator('.rn > button').last().click();
  await host.waitForTimeout(450);
  await leaveAnswer(host).click();
  await host.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await statusLineIn(host).innerText()).includes('Title card')) await host.keyboard.press('n');
  const rows = finalControlsIn(host).locator('.wagers');
  await rows.waitFor();
  const row = (name) => rows.locator('.wrow', { hasText: name });
  const box = (name) => row(name).locator('input[data-wager]');
  await form(ann).waitFor();
  await form(bo).waitFor();
  assert(
    (await ann.locator('#wager-label').innerText()) === 'Your wager (shown on stream at the reveals)' && (await wagerInfoOverBox(bo)),
    'the Final’s wager screen (under the Final’s name): every phone in it gets its wager box, “Your wager (shown on stream at the reveals)”, score and max over the box',
  );
  assert(
    (await bo.locator('#wager-info').innerText()) === 'Score $0 · Tied for 2nd of 3 · $700 behind · Max $2,000',
    `a player at $0 can wager up to $2,000, and their phone says so, with where they stand and how far behind the leader (${await bo.locator('#wager-info').innerText()})`,
  );
  await row('Player 1').locator('[data-phone-wager]', { hasText: '📱 … waiting' }).waitFor();
  const tagW = (name) =>
    row(name)
      .locator('[data-phone-wager]')
      .evaluate((e) => e.getBoundingClientRect().width);
  const [waitW, rowsH] = [await tagW('Player 1'), await rows.evaluate((e) => e.getBoundingClientRect().height)];
  assert(
    !(await host.evaluate(() => !!document.activeElement?.matches('input[data-wager]'))),
    'phones send the wagers: no wager box takes the focus (the keys stay the host’s)',
  );
  // The blue Show question ▶ is never greyed: N with wagers still to come puts the keys in the first box to fill (no
  // check opens: they're typed), the status line says what to do, and the box's first line under it says whose, a
  // phone's on its way. (Players 2 and 3 at $0 can wager up to $2,000: nothing is filled in for them.)
  assert(await mainButton(host, 'Show question ▶').isEnabled(), 'the Final’s wagers: the blue Show question ▶ is not greyed while some are missing');
  // (On a narrower window, here 700 wide, it doesn't fit the status line: cut off there, it's said in full at the foot.)
  await host.setViewportSize({ width: 700, height: 900 });
  await host.keyboard.press('n');
  const waitNote = 'Type their wagers in the boxes below, or untick them to sit out';
  await statusLineIn(host).locator('[data-click-note]', { hasText: waitNote }).waitFor();
  assert(
    (await finalControlsIn(host).locator('[data-wagers-line]').innerText()) === 'Waiting on Player 1’s phone, Player 2’s phone & Player 3',
    'the box’s first line says whose, a phone’s on its way',
  );
  const noteCut = await statusLineIn(host)
    .locator('[data-click-note] .nt')
    .evaluate((e) => e.scrollWidth > e.clientWidth + 1);
  await toastsIn(host, { hasText: waitNote }).waitFor({ timeout: 2000 });
  assert(noteCut, 'a note cut off in the status line (a narrow window) is said in full at the foot too');
  await host.setViewportSize({ width: 1400, height: 900 });
  assert(
    (await box('Player 3').inputValue()) === '' && (await box('Player 3').getAttribute('title')) === 'Max $2,000 (their score, or $2,000 if they have less)',
    'Player 3 at $0 has no 0 filled in: waited on, up to $2,000',
  );
  assert(!(await host.getByLabel('Ignore the limit').isChecked()), 'the Final starts with Ignore the limit unticked');
  await host.waitForFunction(() => document.activeElement?.closest('.wrow')?.textContent?.includes('Player 1'));
  assert(
    (await goOnCheck(host).count()) === 0 && (await statusLineIn(host).innerText()).includes('taking wagers'),
    'N there: the keys in Player 1’s wager box, no check, the question not up',
  );
  // (The keys back to the host, as phones send.)
  await statusLineIn(host).click();
  assert(
    (await row('Player 2').locator('[data-phone-wager]', { hasText: '📱 … waiting' }).count()) === 1 && (await row('Player 3').getByText('📱').count()) === 0,
    'the host sees whose phone can send one (“📱 …”); a player without a phone has no 📱',
  );

  // Ticked out: their phone says so; back in, the box is back.
  await row('Player 2').locator('input[data-plays]').uncheck();
  await big(bo).getByText('You sit this one out').waitFor();
  await row('Player 2').locator('input[data-plays]').check();
  await form(bo).waitFor();
  assert(true, 'a player ticked out sees “You sit this one out” on their phone (ticked back in, the box is back)');
  await sendWager(ann, 1234);
  await row('Player 1').locator('[data-phone-wager]', { hasText: '📱 📨 $1,234 from phone' }).waitFor();
  assert((await box('Player 1').inputValue()) === '1234', 'Player 1’s wager comes in from their phone: “📱 📨”, in their box');
  // Over Player 2's max ($2,000 at $0): refused on the phone.
  await sendWager(bo, 2222);
  await bo
    .locator('#wager-state')
    .getByText(/^Type \$2,000 or less/)
    .waitFor();
  assert((await box('Player 2').inputValue()) === '', 'over the max: refused on the phone, nothing reaches the host');
  await sendWager(bo, 1999);
  await row('Player 2').locator('[data-phone-wager]', { hasText: '📱 📨 $1,999 from phone' }).waitFor();
  const [inW, rowsH2] = [await tagW('Player 1'), await rows.evaluate((e) => e.getBoundingClientRect().height)];
  assert(
    Math.abs(inW - waitW) < 0.5 && Math.abs(rowsH2 - rowsH) < 0.5,
    `a wager coming in changes no row: its 📱 tag keeps its width (${waitW} → ${inW}px), the wagers box its height (${rowsH} → ${rowsH2}px)`,
  );
  assert(!/1,?999/.test(await said('Player 2')), 'and in the Final too');
  await host.waitForTimeout(300);
  assert(await noneOf(aud, [1234, 1999]), 'the audience window never has the amounts (only the dot in their colour that a wager is in)');
  assert((await noneOf(ann, [1999])) && (await noneOf(bo, [1234])), 'each phone has its own amount only');
  await shot('pw-3-final-host', host);
  await shot('pw-4-final-audience', aud);

  // A change of mind before the host locks: the host's box follows, as a named step. Its name leaves the amounts out (a
  // step keeps its name: with the audience window closed, viewers would see ↶ Undo's toast and the 📜 Log).
  await sendWager(ann, 1300);
  await row('Player 1').locator('[data-phone-wager]', { hasText: '📱 📨 $1,300 from phone' }).waitFor();
  const undo = await host.getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  assert(
    undo.startsWith('Undo: Player 1’s wager (from their phone) (Ctrl+Z') && !undo.includes('$'),
    `a late change before the lock: the host's box follows, one step, named without the amounts even with the audience window open (${undo})`,
  );
  // ↶ Undo puts the one before back: the phone says the host has that one (not the $1,300 it sent last); ↷ Redo, its own.
  await host.getByRole('button', { name: '↶ Undo' }).click();
  await row('Player 1').locator('[data-phone-wager]', { hasText: '📱 📨 $1,234 from phone' }).waitFor();
  await ann.locator('#wager-state').getByText('The host has your wager as $1,234').waitFor();
  assert(true, '↶ Undo of a phone’s change: its phone says the host has the one before ($1,234), not the $1,300 it sent');
  await host.getByRole('button', { name: '↷ Redo' }).click();
  await row('Player 1').locator('[data-phone-wager]', { hasText: '📱 📨 $1,300 from phone' }).waitFor();
  // (Then whom the question waits on: Player 3, with no phone, has no wager yet.)
  const wagerSentLine = 'You can change it until the question shows. Waiting on Player 3…';
  await ann.locator('#wager-state').getByText(wagerSentLine, { exact: true }).waitFor();
  // A phone reload shows its own wager again.
  await ann.reload();
  await ann.locator('#wager-state').getByText(wagerSentLine, { exact: true }).waitFor();
  assert((await ann.locator('#wager-in').inputValue()) === '1300', 'a phone reload comes back to its own wager');
  // The host changes Player 2's: it's the host's now (the phone says so).
  await box('Player 2').fill('2000');
  await box('Player 3').fill('5');
  await box('Player 3').press('Tab');
  assert(
    (await row('Player 2').getByText('from phone').count()) === 0 &&
      (await row('Player 2').locator('[data-phone-wager]', { hasText: '📱 … can still send' }).count()) === 1,
    'the host changes a wager a phone sent: it’s the host’s now (no “from phone”)',
  );
  await bo.locator('#wager-state').getByText('The host has your wager as $2,000').waitFor();
  assert(true, 'and that phone shows the host’s amount');
  await shot('pw-5-final-phone', ann);

  // Show question (N, even from a wager box, once every wager is in): locked, and each phone gets its answer box.
  await box('Player 3').focus();
  await host.keyboard.press('n');
  await answerForm(ann).waitFor();
  await answerForm(bo).waitFor();
  assert(
    (await ann.locator('#answer-sub').innerText()) === 'Your wager: $1,300 (locked)' && (await form(ann).isHidden()),
    'Show question locks the wagers: the phone has no box to change it, its answer box instead, under “Your wager: $1,300 (locked)”',
  );
  assert((await bo.locator('#answer-sub').innerText()) === 'Your wager: $2,000 (locked)', 'the host’s change is what was locked in');
  assert((await ann.locator('#clue-cap').innerText()) === 'Final Jeopardy!', `over the question, what’s on (${await ann.locator('#clue-cap').innerText()})`);
  assert(await noneOf(aud, [1234, 1300, 2000, 1999]), 'the audience window still has no amount once the question is up');
  // The stream: ✍ and who has answered (the Final's three players), never what.
  const pill = aud.locator('[data-everyone]');
  await pill.waitFor();
  assert(
    (await pill.innerText()).includes('✍ Answers on phones') && (await pill.getByRole('img').getAttribute('aria-label')) === '0 of 3 answers in',
    'the audience window shows “✍ Answers on phones”, 0 of 3 in',
  );
  // On the phone only its boxes select: a double-click on the question turns nothing blue, one in the answer box takes
  // the word typed.
  await ann.locator('#clue').dblclick();
  assert(await noSelection(ann), `a double-click on the phone's question selects nothing (${await selectedWords(ann)})`);
  // Nothing typed: refused, and the red line goes once there's an answer in the box.
  await ann.locator('#answer-send').click();
  await ann.locator('#answer-err').getByText('Type an answer first.').waitFor();
  const errAt = await ann.evaluate(() => {
    const y = (id) => document.getElementById(id).getBoundingClientRect();
    return { box: y('answer-in').bottom, top: y('answer-err').top, bottom: y('answer-err').bottom, send: y('answer-send').top };
  });
  assert(
    errAt.box <= errAt.top && errAt.top - errAt.box < 20 && errAt.bottom <= errAt.send,
    `the answer's red line sits right under its box, above Send answer, as a wager's does (${JSON.stringify(errAt)})`,
  );
  await ann.locator('#answer-in').fill('Fleming');
  assert((await ann.locator('#answer-err').innerText()) === '', 'the red “Type an answer first.” goes once something is typed');
  await ann.locator('#answer-in').dblclick();
  assert(
    (await ann.locator('#answer-in').evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))) === 'Fleming',
    'its answer box still selects what’s typed',
  );
  // Two lines: on a phone (a touch screen) its keyboard's Enter starts a new line, and Send answer sends. The box grows
  // with them.
  const ansBox = ann.locator('#answer-in');
  const boxH = () => ansBox.evaluate((e) => Math.round(e.getBoundingClientRect().height));
  // As many lines as the host gets (8) and no more: Enter there makes none. Nine pasted in send as the room keeps
  // them (the last two on one line), and the phone says 📨 Sent, not “Not sent yet”, though the box still has nine.
  await ansBox.fill('1\n2\n3\n4\n5\n6\n7\n8');
  await ansBox.press('End');
  await ansBox.press('Enter');
  assert((await ansBox.inputValue()) === '1\n2\n3\n4\n5\n6\n7\n8', `at 8 lines a phone's Enter makes no 9th (${JSON.stringify(await ansBox.inputValue())})`);
  await ansBox.fill('1\n2\n3\n4\n5\n6\n7\n8\n9');
  await ansBox.press('Control+Enter');
  const sentLine = '📨 Sent. You can change it until the host shows the answer.';
  await ann.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  assert(
    (await ansBox.evaluate((e) => document.activeElement === e)) && (await ann.locator('#answer-send').innerText()) === '📨 Sent',
    `nine lines sent from the box (still in it): 📨 Sent, not “Not sent yet” (${await ann.locator('#answer-state').innerText()})`,
  );
  await ansBox.fill('Alexander');
  const oneLineH = await boxH();
  await ansBox.press('Enter');
  await ann.keyboard.insertText('Fleming');
  await ansBox.press('Enter');
  await ann.keyboard.insertText('(penicillin)');
  assert(
    (await ansBox.inputValue()) === 'Alexander\nFleming\n(penicillin)' &&
      (await boxH()) > oneLineH &&
      (await ansBox.getAttribute('enterkeyhint')) === 'enter' &&
      (await ann.locator('#answer-keys').isHidden()),
    `a phone's Enter starts a new line (nothing sent: its keyboard's Enter key says so), no keys hint, and the box grows with the lines (${oneLineH}px, then ${await boxH()}px)`,
  );
  await shot('pw-6-answer-lines', ann);
  await ann.locator('#answer-send').click();
  await ann.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  assert(
    !(await ann.locator('#answer-state').innerText()).includes('Fleming'),
    `the phone's 📨 Sent line doesn't say the lines again: the box has them (${await ann.locator('#answer-state').innerText()})`,
  );
  // Edited: what the host has, on one line.
  await ansBox.fill('Fleming');
  assert(
    (await ann.locator('#answer-state').innerText()).endsWith('What the host has: “Alexander / Fleming / (penicillin)”'),
    `edited, the line says what the host has, its lines on one (${await ann.locator('#answer-state').innerText()})`,
  );
  await ansBox.fill('Alexander\nFleming\n(penicillin)');
  await ann.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  const answers = finalControlsIn(host).locator('[aria-label="Answers from phones"]');
  await answers.locator('[data-answer-row]', { hasText: 'Fleming' }).waitFor();
  assert(
    (await answers.locator('[data-answer-row] .text bdi').first().innerText()) === 'Alexander\nFleming\n(penicillin)',
    `the host's answers list shows its lines (${JSON.stringify(await answers.locator('[data-answer-row] .text bdi').first().innerText())})`,
  );
  await shot('pw-6-answers-host-lines', host);
  // Two windows: the host can select the typed answer, to paste it in chat.
  await answers.locator('[data-answer-row] .text', { hasText: 'Fleming' }).dblclick({ position: { x: 12, y: 8 } });
  assert((await selectedWords(host)) === 'Alexander', `two windows: the host's copy of a typed answer selects (${await selectedWords(host)})`);
  assert(
    (await answers.getByRole('status').innerText()).startsWith('1 of 2 phones answered · Player 3 answers out loud · only you see them'),
    'Player 1 types “Fleming” and sends it: the host’s panel has it (only the host sees it)',
  );
  assert(
    (await ann.locator('#answer-label').innerText()) === 'Your answer (shown on stream at the reveals)',
    `the Final’s answer box says the reveals put it on stream, not that only the host sees it (${await ann.locator('#answer-label').innerText()})`,
  );
  await aud.waitForFunction(() => document.querySelector('[data-everyone] [role="img"]')?.getAttribute('aria-label') === '1 of 3 answers in');
  assert(
    !(await text(aud)).includes('Fleming') && !(await text(bo)).includes('Fleming'),
    'the stream says 1 of 3 in, never the words; nor does the other phone have them',
  );
  await shot('pw-6-answer-phone', ann);
  // Back to the wagers (↶ Undo), to the round before and to the Final again: the question was seen, the phones stay locked.
  await host.getByRole('button', { name: '↶ Undo' }).click();
  await finalControlsIn(host).locator('button', { hasText: '◀ Previous round' }).click();
  await boardIn(stageBoxIn(host)).waitFor();
  await host.waitForTimeout(450);
  await host.locator('.rn > button').last().click();
  await host.waitForTimeout(450);
  await leaveAnswer(host).click();
  await finalControlsIn(host).getByText('📱 The question was on screen: phones can’t send wagers any more').waitFor();
  await big(ann).getByText('Wager locked').waitFor();
  assert(
    (await small(ann).innerText()) === 'Your wager: $1,300' && (await form(ann).isHidden()),
    'back at the wagers after a trip to the round before, the phones stay locked (the question was seen)',
  );
  // The question again: her answer came back with the Final, on her phone and in the host's panel.
  await mainButton(host).filter({ hasText: 'Show question ▶' }).click();
  await ann.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  assert((await ansBox.inputValue()) === 'Alexander\nFleming\n(penicillin)', 'her answer is back in her box');
  await answers.locator('[data-answer-row]', { hasText: 'Fleming' }).waitFor();
  assert(true, 'Show question again: Player 1’s phone still says “📨 Sent.”, and the host still has it');
  // The answer on screen: answers lock, each phone keeping its own (after the wager it was locked with). Player 2's
  // phone sent none: 👁 Reveal answer asks first (⏱️ 10 more seconds, Enter). Once the clock has run out, N shows the
  // answer: it doesn't ask again (its ⏱️ would only start the countdown over, and the answer would never go up but by R).
  await mainButton(host).filter({ hasText: '👁 Reveal answer' }).click();
  await checkItem(host, 'answers').waitFor();
  assert(
    (await checkItem(host, 'answers').innerText()).includes('1 of 2 phones answered (Player 2 hasn’t yet) · Player 3 answers out loud'),
    '👁 Reveal answer with an answer still to come: “1 of 2 phones answered (Player 2 hasn’t yet) · Player 3 answers out loud”',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await host.keyboard.press('Enter');
  await goOnCheck(host).waitFor({ state: 'detached' });
  // The countdown on and his answer still missing, 👁 Reveal answer asks again: ⇧T gives 10 more seconds, and T pauses
  // the clock (as in the clock's own check), closing it; T outside starts it again.
  await hostPanelIn(host).locator('.tc button[aria-label="Pause countdown"]').waitFor();
  await mainButton(host).filter({ hasText: '👁 Reveal answer' }).click();
  await checkItem(host, 'answers').waitFor();
  assert(
    (await quick(host, '⏸️ Pause the countdown').innerText()).includes('T'),
    'the countdown on, the answers check offers ⏸️ Pause the countdown, its key T',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await host.keyboard.press('t');
  await goOnCheck(host).waitFor({ state: 'detached', timeout: 3000 });
  await hostPanelIn(host).locator('.tc button[aria-label="Start countdown"]').waitFor({ timeout: 3000 });
  assert((await big(ann).getByText('Answers locked').count()) === 0, 'T in it pauses the clock and closes it, the answers still open');
  await host.keyboard.press('t');
  await hostPanelIn(host).locator('.tc button[aria-label="Pause countdown"]').waitFor();
  const less = hostPanelIn(host).getByRole('button', { name: '10 seconds less' });
  // (−10 until it's run out.)
  await less.waitFor();
  await less.evaluate(async (/** @type {HTMLButtonElement} */ b) => {
    while (!b.disabled && b.isConnected) {
      b.click();
      await new Promise((r) => setTimeout(r, 50));
    }
  });
  await host.keyboard.press('n');
  await big(ann).getByText('Answers locked').waitFor({ timeout: 5000 });
  assert((await goOnCheck(host).count()) === 0, 'his answer never came and the clock ran out: N shows the answer (no check again, no R needed)');
  assert(
    (await small(ann).innerText()) === 'Your wager: $1,300 · Yours: “Alexander / Fleming / (penicillin)”',
    `the answer shows: “Answers locked”, with her wager and her answer (${await small(ann).innerText()})`,
  );
  await big(bo).getByText('Answers locked').waitFor();
  assert((await small(bo).innerText()) === 'Your wager: $2,000 · None sent', 'and one who sent none: “None sent”');
  await answers.locator('[data-answer-row]', { hasText: 'Player 2' }).getByText('no answer', { exact: true }).waitFor();
  assert(true, 'the host’s answers box says “no answer” for him once the answers are locked (not “waiting…”)');
  await shot('pw-6-locked-phone', ann);
  // The reveals: N puts Player 1's answer on stream, then C judges her and her wager goes up with it.
  await mainButton(host).filter({ hasText: 'Start player reveals ▶' }).click();
  const rev = (name) => finalControlsIn(host).locator('.pl', { hasText: name });
  await rev('Player 1').locator('[data-typed]').waitFor();
  assert(
    (await rev('Player 1').locator('[data-typed]').innerText()) === '“Alexander / Fleming / (penicillin)”' &&
      (await rev('Player 2').innerText()).includes('no typed answer'),
    'the reveal rows: Player 1’s typed answer on one line (two windows: in sight), Player 2 “no typed answer”',
  );
  await rev('Player 1').locator('button.name').click();
  await mainButton(host).filter({ hasText: 'Show their answer ▶' }).waitFor();
  await host.keyboard.press('n');
  await aud.locator('.spot-answer', { hasText: 'Fleming' }).waitFor();
  assert((await aud.locator('.spot-wager').innerText()).includes('???'), 'N on Player 1: her answer goes on the audience window, her wager not yet');
  const spotLines = await aud.locator('.spot-answer').evaluate((e) => {
    const r = e.getBoundingClientRect();
    const t = e.querySelector('.lines').getBoundingClientRect();
    const card = e.closest('.spot').getBoundingClientRect();
    return {
      text: e.innerText,
      fits: t.height <= r.height + 1 && t.width <= r.width + 1,
      h: Math.round(r.height),
      px: parseFloat(getComputedStyle(e).fontSize),
      card: Math.round(card.height),
    };
  });
  assert(
    spotLines.text === '“Alexander\nFleming\n(penicillin)”' && spotLines.fits,
    `the reveal card shows its three lines, fitted in the answer's line (${JSON.stringify(spotLines)})`,
  );
  // The answer is what viewers wait for: three lines stay big on the 1920 stage (40px or more), not the smallest size.
  assert(spotLines.px >= 40, `the three lines are big enough to read on stream (${spotLines.px}px on the 1920 stage)`);
  await shot('pw-6c-reveal-lines', aud);
  // N again: her verdict first (the check, with no “anyway”); C there judges her and closes it, the spotlight staying.
  await host.keyboard.press('n');
  await checkItem(host, 'verdict').waitFor();
  assert(
    (await checkItem(host, 'verdict').innerText()).includes('Player 1 isn’t judged yet') && (await anyway(host).count()) === 0,
    'N again: the check asks for Player 1’s verdict first (✔ Right C / ✘ Wrong X), with no “anyway”',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  assert((await big(ann).innerText()) === 'Answers locked', 'not judged yet: her phone still says “Answers locked” (no verdict before the stream has one)');
  const scoreWas = await ann.locator('#me').innerText();
  await host.keyboard.press('c');
  await goOnCheck(host).waitFor({ state: 'detached' });
  await aud.locator('.spot-result', { hasText: '✔ CORRECT' }).waitFor();
  assert((await aud.locator('.spot-wager').innerText()).includes('$1,300'), 'C: CORRECT, and her wager ($1,300) goes up with it');
  await ann.waitForFunction((was) => document.getElementById('me').innerText !== was, scoreWas);
  // (A word joiner keeps the sign with the amount.)
  await big(ann).getByText('✔ Right! +\u2060$1,300', { exact: true }).waitFor();
  assert(
    (await small(ann).innerText()) === 'Your wager: $1,300 · Yours: “Alexander / Fleming / (penicillin)”' && (await big(bo).innerText()) === 'Answers locked',
    `judged, on stream: her phone says “✔ Right! +$1,300”, her wager and answer under it; his, not judged, still “Answers locked” (${await small(ann).innerText()})`,
  );
  assert(
    (await ann.locator('#buzz').getAttribute('class')) === 'right' && (await bo.locator('#buzz').getAttribute('class')) === 'off',
    'and in green (right), not the grey of “Answers locked” his still has',
  );
  await shot('pw-6d-verdict-phone', ann);
  // (Its fly-in done:) the card, with the answer's line, still fits above the scores.
  await aud.waitForFunction(
    () => document.querySelector('.spot')?.getBoundingClientRect().bottom <= document.querySelector('.score-area')?.getBoundingClientRect().top,
  );
  assert(true, 'the spotlight card, answer line and all, fits above the scores');
  // Player 2 sent no answer: N spotlights him, and the blue button is Show their wager ▶. His row's own Show wager stays (the
  // rows with an answer keep theirs while the blue button shows the answer: his was left with no button at all) and
  // does what the blue button does.
  await host.keyboard.press('n');
  await aud.locator('.spot-name', { hasText: 'Player 2' }).waitFor();
  const hisShow = rev('Player 2').getByRole('button', { name: 'Show wager: Player 2' });
  assert(
    (await flowIs(host, 'Show their wager ▶')) && (await hisShow.isVisible()) && (await hisShow.isEnabled()),
    'Player 2 spotlit, no typed answer: the blue button is Show their wager ▶, and his row keeps its own Show wager',
  );
  await hisShow.click();
  await aud.locator('.spot-wager', { hasText: '$2,000' }).waitFor();
  assert(
    (await aud.locator('.spot-answer').innerText()).trim() === '',
    'his row’s Show wager puts his wager on the audience window (his answer line stays empty)',
  );
  await shot('pw-6b-reveal-audience', aud);
  assert((await big(bo).innerText()) === 'Answers locked', 'his wager shown, not judged yet: still “Answers locked”');
  await host.keyboard.press('x');
  await aud.locator('.spot-result', { hasText: '✘ WRONG' }).waitFor();
  await big(bo)
    .getByText(/^✘ Wrong/)
    .waitFor();
  assert((await bo.locator('#buzz').getAttribute('class')) === 'wrong', 'his “✘ Wrong” in red, not grey');
  assert(
    (await small(bo).innerText()) === 'Your wager: $2,000 · None sent',
    `X: WRONG on stream, and his phone says “${await big(bo).innerText()}” over his wager`,
  );

  // ---------- Teams: one wager per team, anyone on it sends it (one window: viewers see the host's panel) ----------
  const host2 = await newHost(undefined, true);
  await host2.locator('.tile').nth(3).click();
  await host2.getByRole('combobox', { name: /^Type/ }).selectOption('dailyDouble');
  await host2.getByRole('button', { name: 'Done' }).click();
  // Its Final has multiple choice, made in its editor under the ✍ switch: B is right.
  const CHOICES = ['Alpha-wqz', 'Bravo-wqz', 'Charlie-wqz', 'Delta-wqz'];
  await roundTabsIn(host2).nth(1).click();
  await host2.getByRole('button', { name: '＋ Multiple choice' }).click();
  await host2.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Choice A');
  // (Its box: the row around it is named for it too.)
  for (const [i, words] of CHOICES.entries()) await host2.getByRole('textbox', { name: `Choice ${'ABCD'[i]}`, exact: true }).fill(words);
  await host2.locator('[data-choice-row]').nth(1).getByRole('button', { name: 'Mark right' }).click();
  await host2.locator('[data-choice-row]').nth(1).locator('button[aria-pressed="true"]').waitFor();
  const choiceUndo = await host2.locator('.editor > header button[aria-label="Undo (Ctrl+Z)"]').getAttribute('title');
  await shot('pw-10-final-choices-editor', host2);
  assert(
    choiceUndo === 'Undo: Marked B right on Final Jeopardy! (Ctrl+Z)',
    `the Final's editor: ＋ Multiple choice under the ✍ switch, ✔ Right on B a step of its own (${choiceUndo})`,
  );
  await playWithPlayers(host2, 2);
  const code2 = await startRoom(host2, true);
  const member = async (name, team) => {
    const p = await phonePage(code2, name);
    await p.getByRole('heading', { name: 'Pick your team' }).waitFor();
    await p.getByRole('button', { name: team }).click();
    await p.getByRole('textbox', { name: 'Your name (everyone sees it)' }).fill(name);
    await p.getByRole('button', { name: 'Join the team' }).click();
    await p.locator('#me').getByText(`${name} · ${team}`).waitFor();
    return p;
  };
  const al = await member('Al', 'Player 1');
  const amy = await member('Amy', 'Player 1');
  const cy = await member('Cy', 'Player 2');
  await host2.getByRole('button', { name: 'Start game ▶' }).click();
  await host2.getByRole('button', { name: 'Skip intro' }).click();
  /** The host panel's text has none of these amounts (as "$300"). */
  const panelHides = async (amounts) => {
    const t = await hostPanelIn(host2).innerText();
    return amounts.every((n) => !t.includes(`$${n.toLocaleString('en-US')}`));
  };
  // A Daily Double in one window: the box doesn't show the amount the phone sent (typed over, it's the host's).
  await boardTilesIn(boardIn(stageBoxIn(host2)))
    .nth(3)
    .click();
  const dd2 = hostPanelIn(host2).locator('.dd', { hasText: 'Who picked it?' });
  await dd2.locator('.chip', { hasText: 'Player 1' }).click();
  await form(al).waitFor();
  assert(
    (await dd2.locator('[data-dd-phones]').innerText()).includes('A phone on the team can send its wager'),
    'teams: the phones’ line says a phone on the team can send its wager',
  );
  await sendWager(al, 345);
  await dd2.getByText('📱 from phone · sent by Al').waitFor();
  const ddIn = dd2.locator('input[type=number]');
  assert(
    (await ddIn.inputValue()) === '' && (await ddIn.getAttribute('placeholder')) === 'hidden' && (await panelHides([345])),
    'one window: a Daily Double wager sent from a phone stays hidden in the host’s box (“hidden”), viewers see the panel',
  );
  assert((await dd2.innerText()).includes('its amount stays hidden (viewers see this window)'), 'and the phones’ line says so (not “only you see it”)');
  await shot('pw-10-dd-one-window', host2);
  await ddIn.fill('400');
  await dd2.getByText('📱 from phone').waitFor({ state: 'detached' });
  assert((await ddIn.inputValue()) === '400', 'the host types over it: it’s the host’s, shown as typed');
  // The phone sends it again, and the question shows with it: still hidden in the panel (the tag, the Amount box, the
  // award buttons and their tooltips) until Show wager.
  await al.locator('#wager-state').getByText('The host has your team’s wager as $400').waitFor();
  await sendWager(al, 345);
  await dd2.getByText('📱 from phone · sent by Al').waitFor();
  await hostPanelIn(host2).locator('[data-next]').click();
  await host2.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('DD'));
  const amountIn = awardRowIn(host2).locator('input');
  const named345 = () => hostPanelIn(host2).locator('[title*="345"], [aria-label*="345"]').count();
  assert(
    (await panelHides([345])) &&
      (await hostPanelIn(host2).locator('.ddtag').innerText()) === 'DD 📱' &&
      (await amountIn.inputValue()) === '' &&
      (await amountIn.getAttribute('placeholder')) === 'hidden' &&
      (await named345()) === 0,
    'one window: once its question shows, the phone’s wager stays hidden in the panel (“DD 📱”, the Amount box “hidden”, no amount on the buttons)',
  );
  // The answer up, the blue button (▦ Done ▶ board) asks first, its player not judged: the check names no amount either.
  await host2.keyboard.press('r');
  await stageBoxIn(host2).locator('[data-slide="answer"]').waitFor();
  await host2.keyboard.press('n');
  await checkItem(host2, 'dd').waitFor();
  assert(
    (await quick(host2, '✔ Right').innerText()).includes('(wager hidden)') && (await panelHides([345])) && (await named345()) === 0,
    'one window: ▦ Done ▶ board with the Daily Double not judged asks first, “✔ Right … (wager hidden) ▶ board”, never the amount',
  );
  await host2.keyboard.press('Escape');
  await goOnCheck(host2).waitFor({ state: 'detached' });
  await host2.getByRole('button', { name: 'Show wager' }).click();
  await hostPanelIn(host2).locator('.ddtag', { hasText: '$345' }).waitFor();
  assert((await amountIn.inputValue()) === '345', 'Show wager shows it in the panel too');
  await host2.waitForTimeout(700); // past Not yet's bounce guard: an Esc right after it does nothing
  await host2.keyboard.press('Escape');
  await form(al).waitFor({ state: 'hidden' });
  await host2.waitForTimeout(450);
  await host2.locator('.rn > button').last().click();
  await host2.waitForTimeout(450);
  await leaveAnswer(host2).click();
  await host2.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await statusLineIn(host2).innerText()).includes('Title card')) await host2.keyboard.press('n');
  const rows2 = finalControlsIn(host2).locator('.wagers');
  await rows2.waitFor();
  await form(al).waitFor();
  // Phones send the wagers: the list holds the keys (not the next button, the panel's box scrolled to it), so the box
  // stays at its top and its first line (“Waiting on Player 1’s phone…”) reads whole, on stream.
  const keysHeld = await host2
    .waitForFunction(() => document.activeElement?.matches('.fj .wagers'), null, { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  const cut = await finalControlsIn(host2)
    .locator('[data-wagers-line]')
    .evaluate((e) => {
      for (let p = e.parentElement; p; p = p.parentElement)
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return Math.round(p.getBoundingClientRect().top - e.getBoundingClientRect().top);
      return 0;
    });
  assert(
    keysHeld && cut <= 0,
    `one window, phones sending the wagers: the wager list holds the keys and the box's first line reads whole (on ${await host2.evaluate(() => document.activeElement?.className)}, cut ${cut}px)`,
  );
  assert(
    (await al.locator('#wager-label').innerText()) === 'Your team’s wager (shown on stream at the reveals)',
    'teams: every member’s phone gets the team’s wager box',
  );
  await sendWager(al, 300);
  const team1 = rows2.locator('.wrow', { hasText: 'Player 1' });
  await team1.locator('[data-phone-wager]', { hasText: '📱 📨 from phone, sent by Al' }).waitFor();
  assert(
    (await team1.locator('input[data-wager]').inputValue()) === '' &&
      (await team1.locator('input[data-wager]').getAttribute('placeholder')) === 'hidden' &&
      (await panelHides([300])),
    'one window: the Final wager a phone sent stays hidden in the host’s panel (“📱 📨”, sent by Al in its tooltip, the box “hidden”)',
  );
  const undo2 = await host2.getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  assert(undo2.startsWith('Undo: Player 1’s wager (from Al’s phone)') && !undo2.includes('$'), `and ↶ Undo names the step without the amount (${undo2})`);
  await amy.locator('#wager-state').getByText('📨 Al sent $300 for your team').waitFor();
  assert((await amy.locator('#wager-in').inputValue()) === '300', 'his teammate’s box fills in with it (it had the focus as it opened, but she typed nothing)');
  assert(
    (await amy.locator('#wager-label').innerText()) === 'Your team’s wager (shown on stream at the reveals)',
    'teams: the box says when the wager goes on stream (the reveals)',
  );
  assert(await noneOf(cy, [300]), 'Al sends the team’s wager: the host sees “sent by Al”, his teammate sees it, the other team doesn’t');
  await sendWager(amy, 450);
  await team1.locator('[data-phone-wager]', { hasText: '📱 📨 from phone, sent by Amy' }).waitFor();
  assert(await panelHides([300, 450]), 'a teammate changes it: still hidden in the host’s panel');
  await al.locator('#wager-state').getByText('📨 Amy sent $450 for your team').waitFor();
  assert((await al.locator('#wager-in').inputValue()) === '450', 'a teammate changes it: still one wager for the team, and every member sees the new one');
  await shot('pw-7-team-phone', al);
  await shot('pw-8-team-host', host2);
  // The host types over the hidden wager: in one window the step's name leaves out both amounts (the one it replaced and
  // the one typed). ↶ Undo puts the phone's back, hidden again.
  const box1 = team1.locator('input[data-wager]');
  await box1.fill('500');
  await al.locator('#wager-state').getByText('The host has your team’s wager as $500').waitFor();
  await box1.blur();
  await host2.waitForFunction(() => document.querySelector('button[title^="Undo:"]')?.getAttribute('title')?.includes('wager changed'));
  const undo3 = await host2.getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  assert(
    undo3.startsWith('Undo: Player 1’s wager changed (Ctrl+Z') && !undo3.includes('$'),
    `the host types over it: ↶ Undo names the step with no amount in one window (${undo3})`,
  );
  await host2.getByRole('button', { name: '↶ Undo' }).click();
  await team1.locator('[data-phone-wager]', { hasText: '📱 📨 from phone, sent by Amy' }).waitFor();
  await al.locator('#wager-state').getByText('📨 Amy sent $450 for your team').waitFor();
  assert((await box1.inputValue()) === '' && (await panelHides([300, 450])), '↶ Undo puts the phone’s wager back, hidden again');

  // Cy (Player 2) changes name and joins Player 1 to read their wager: his phone is told one is in, not how much.
  await cy.locator('#leave').click();
  await cy.getByRole('button', { name: 'Leave Player 2', exact: true }).click();
  await cy.getByRole('heading', { name: 'Pick your team' }).waitFor();
  await cy.getByRole('button', { name: 'Player 1' }).click();
  await cy.getByRole('textbox', { name: 'Your name (everyone sees it)' }).fill('Spy');
  await cy.getByRole('button', { name: 'Join the team' }).click();
  await form(cy).waitFor();
  await cy.locator('#wager-state').getByText('wager is in with the host (not shown').waitFor();
  assert(
    (await noneOf(cy, [450])) && (await cy.locator('#wager-in').inputValue()) === '',
    'someone who joins a team after the wagers began is told one is in, never the amount',
  );
  await shot('pw-9-late-joiner-phone', cy);
  // Back on Player 2, he'll pick for it (not the one marked ✔ Right).
  await cy.locator('#leave').click();
  await cy.getByRole('button', { name: 'Leave Player 1', exact: true }).click();
  await cy.getByRole('button', { name: 'Player 2' }).click();
  await cy.getByRole('textbox', { name: 'Your name (everyone sees it)' }).fill('Cy');
  await cy.getByRole('button', { name: 'Join the team' }).click();
  await cy.locator('#me').getByText('Cy · Player 2').waitFor();

  // The reveals, still one window: Player 1's row keeps the phone's amount hidden until the host shows it.
  await rows2.locator('.wrow', { hasText: 'Player 2' }).locator('input[data-wager]').fill('0');
  await mainButton(host2).filter({ hasText: 'Show question ▶' }).click();
  // The team's answer: anyone on it taps one of the Final's choices; in one window the host's panel says who has
  // answered, never what.
  const PICKED = `B · ${CHOICES[1]}`;
  await answerForm(amy).waitFor();
  const amyChoices = amy.locator('#answer-choices .choice');
  await amyChoices.nth(3).waitFor();
  assert(
    (await amyChoices.count()) === 4 &&
      (await amy.locator('#answer-in').isHidden()) &&
      (await amy.locator('#answer-sub').innerText()) === 'Your team’s wager: $450 (locked)',
    'the Final’s multiple choice: every member’s phone has its 4 choices (no box to type in), under the team’s locked wager',
  );
  await amyChoices.filter({ hasText: CHOICES[1] }).click();
  await al.locator('#answer-state').getByText('📨 Amy picked B for your team').waitFor();
  await shot('pw-11-final-choices-phone', al);
  const answers2 = finalControlsIn(host2).locator('[aria-label="Answers from phones"]');
  await answers2.locator('[data-answer-in]', { hasText: 'Player 1 📨' }).waitFor();
  const head2 = await answers2.getByRole('status').innerText();
  const chips2 = await answers2.locator('[data-answer-in]').allInnerTexts();
  assert(
    head2.includes('1 of 2 teams answered · viewers see this window') &&
      head2.includes('Open the 📺 audience window to read them before they go on screen') &&
      JSON.stringify(chips2) === JSON.stringify(['Player 1 📨', 'Player 2 …']),
    `one window: Amy taps B for her team, the panel shows “Player 1 📨” (no letter) and says to open the audience window to read them first (${JSON.stringify(chips2)}; ${head2})`,
  );
  await cy.locator('#answer-choices .choice').filter({ hasText: CHOICES[2] }).click();
  await answers2.locator('[data-answer-in]', { hasText: 'Player 2 📨' }).waitFor();
  /**
   * The host page never showed (nor said) the team's pick: not as “B · …”, nor its words anywhere but the stage's
   * choices under the question (every choice's words are there for all to see). With where, if it did.
   */
  const typedHidden = async (when) => {
    const found = await shownOf(host2, [PICKED]);
    const panel = await hostPanelIn(host2).innerText();
    const elsewhere = await host2.evaluate(
      (w) =>
        (window.__seen ?? [])
          .map((s, i) => [String(s), window.__seenWhere?.[i]?.path ?? '?'])
          .filter(([s, p]) => s.includes(w) && !p.includes('div.choices'))
          .map(([s, p]) => `${p}: ${s}`),
      CHOICES[1],
    );
    assert(
      !found.length && !elsewhere.length && !panel.includes(CHOICES[1]) && !(await answers2.locator('[data-choice-counts]').count()),
      `${when}: the host page never showed the team’s pick, nor its panel how many picked each${found.length ? `:\n    ${(await seenWhere(host2, found)).join('\n    ')}` : ''}${elsewhere.length ? `\n    its words: ${elsewhere.join('\n    ')}` : ''}`,
    );
  };
  await typedHidden('the question');
  // The stream (one window: the host's stage) has the 4 choices under the question, none lit; with the answer, B.
  const stageStrip = stageBoxIn(host2).locator('[data-choices]');
  assert(
    (await stageStrip.locator('.choice').count()) === 4 && (await stageStrip.locator('.choice.right').count()) === 0,
    'the stage shows the Final’s 4 choices under the question, none lit',
  );
  await mainButton(host2).filter({ hasText: '👁 Reveal answer' }).click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(host2);
  await stageStrip.locator('.choice.right', { hasText: CHOICES[1] }).waitFor();
  assert(true, 'with the answer, the one marked ✔ Right (B) lights up');
  await mainButton(host2).filter({ hasText: 'Start team reveals ▶' }).click();
  await stageStrip.waitFor({ state: 'detached' });
  const rev1 = finalControlsIn(host2).locator('.pl', { hasText: 'Player 1' });
  const revIn = rev1.locator('input[data-reveal-wager]');
  await revIn.waitFor();
  assert(
    (await revIn.inputValue()) === '' && (await revIn.getAttribute('placeholder')) === 'hidden' && (await panelHides([450])),
    'the reveals in one window: the row’s box keeps the phone’s amount hidden',
  );
  await shot('pw-11-reveal-one-window', host2);
  // A change refused (not a whole number) or nothing typed: the box goes back as it was, hidden (not to the phone's amount).
  for (const [typed, what] of [
    ['1.5', 'refused'],
    ['', 'left empty'],
  ]) {
    await revIn.fill(typed);
    await revIn.press('Enter');
    assert(
      (await revIn.inputValue()) === '' && (await panelHides([450])),
      `a change in the reveals ${what}: the box goes back to hidden, not to the phone’s $450`,
    );
  }
  await rev1.getByRole('button', { name: 'Show wager: Player 1' }).click();
  await rev1.getByText('wager $450').waitFor();
  assert(true, 'Show wager: the row has the amount (“wager $450”) once the stage shows it');
  assert(
    (await rev1.locator('[data-typed]').innerText()) === '✍ hidden' && !(await rev1.locator('[data-pick-hint]').count()),
    'the row’s answer: “✍ hidden” (one window) until it’s on screen, and nothing yet of whether it’s right',
  );
  assert((await hostPanelIn(host2).locator('button.ring').count()) === 0, 'nor a ring on the verdict its pick points to (viewers see this panel)');
  await typedHidden('the reveals, before Show answer');
  // C before N showed it: judging puts the answer up too, with the wager (never a blank line under ✔ CORRECT).
  await host2.keyboard.press('c');
  const spotAnswer = stageBoxIn(host2).locator('.spot-answer');
  await spotAnswer.filter({ hasText: CHOICES[1] }).waitFor();
  assert(
    (await spotAnswer.locator('.pick-letter').innerText()) === 'B' && (await stageBoxIn(host2).locator('.spot-result').innerText()) === '✔ CORRECT',
    'C before the answer is up: the stage’s spotlight has the team’s pick (its letter and its words) with ✔ CORRECT',
  );
  assert(
    (await rev1.locator('[data-typed]').innerText()) === PICKED && (await rev1.locator('[data-pick-hint]').innerText()) === '✔ right choice',
    `and the row: “${PICKED}”, “✔ right choice”`,
  );
  await shot('pw-12-pick-reveal-one-window', host2);
  // N, N: Player 2's pick (C) goes up; the row says it isn't B, and its ✔ Right / ✘ Wrong (in that order, neither
  // blue) ring ✘ Wrong; the blue button is 🏆 Results ▶ (theirs is the last verdict), nothing in it ✔ or ✘. Its
  // Show answer was empty while the blue button did it.
  await host2.keyboard.press('n');
  await mainButton(host2).filter({ hasText: 'Show their answer ▶' }).waitFor();
  const rev2 = finalControlsIn(host2).locator('.pl', { hasText: 'Player 2' });
  assert(
    await rev2.locator('button[aria-label="Show answer: Player 2"]').evaluate((b) => getComputedStyle(b).visibility === 'hidden'),
    'the spotlit row’s Show answer is empty while the blue button is Show their answer ▶',
  );
  await host2.keyboard.press('n');
  await rev2.locator('[data-pick-hint]', { hasText: '✘ not B' }).waitFor();
  const [hintLines, pickCut] = [
    await rev2.locator('[data-pick-hint]').evaluate((e) => e.getClientRects().length),
    await rev2.locator('[data-typed]').evaluate((e) => e.scrollWidth - e.clientWidth),
  ];
  assert(hintLines === 1 && pickCut <= 0, `the row's pick reads whole and “✘ not B” stays on one line beside it (${hintLines} line, cut ${pickCut}px)`);
  const rowRings = await rev2.locator('button.ring').allInnerTexts();
  assert(
    (await flowIs(host2, '🏆 Results ▶')) && rowRings.join() === '✘ Wrong' && (await hostPanelIn(host2).locator('button.ring').count()) === 1,
    `a pick that isn't the ✔ Right one: the row's ✔ Right and ✘ Wrong stay in their places, neither blue, ✘ Wrong ringed (one ring), and the blue button 🏆 Results ▶ (the row: ${rowRings.join()})`,
  );

  // ---------- A team sitting the Final out (a 🔁 Rematch in the same room): its phones name the Final once ----------
  await host2.keyboard.press('x');
  await host2.waitForFunction(
    () =>
      !(/** @type {HTMLButtonElement | null} */ (document.querySelector('.panel [data-next]'))?.disabled) &&
      !/wrong|right/i.test(document.querySelector('.panel [data-next]')?.textContent ?? ''),
  );
  await mainButton(host2).click();
  await host2.getByRole('button', { name: '🔁 Rematch' }).click();
  await host2.getByText('Start a rematch? Scores go back to 0.').waitFor();
  await host2.waitForTimeout(450);
  await host2.getByRole('button', { name: '🔁 Rematch' }).click();
  await host2.getByRole('button', { name: 'Start game ▶' }).click();
  await host2.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(stageBoxIn(host2)).waitFor();
  await host2.waitForTimeout(450);
  await host2.locator('.rn > button').last().click();
  await host2.waitForTimeout(450);
  await leaveAnswer(host2).click();
  await host2.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Final'));
  if ((await statusLineIn(host2).innerText()).includes('Title card')) await host2.keyboard.press('n');
  await rows2.locator('.wrow', { hasText: 'Player 2' }).locator('input[data-plays]').uncheck();
  await big(cy).getByText('You sit this one out').waitFor();
  // Player 1 is at $0 after the rematch: they can still wager up to $2,000, so their phone sends one.
  await form(al).waitFor();
  assert(
    (await al.locator('#wager-info').innerText()).endsWith('Max $2,000'),
    `a team at $0 can wager up to $2,000 (${await al.locator('#wager-info').innerText()})`,
  );
  await sendWager(al, 2000);
  await rows2.locator('.wrow', { hasText: 'Player 1' }).locator('[data-phone-wager]', { hasText: '📱 📨 from phone, sent by Al' }).waitFor();
  // (Every wager in first: the blue button is never greyed, so wait for that.)
  await host2.waitForFunction(
    () => ![...document.querySelectorAll('.fj .row .muted')].some((e) => /^(Waiting on|Not a whole number|Over the max)/.test(e.textContent ?? '')),
  );
  await mainButton(host2).filter({ hasText: 'Show question ▶' }).click();
  await cy.locator('#clue-cap').getByText('Final Jeopardy!').waitFor();
  await small(cy).getByText('Your team isn’t in this one').waitFor();
  assert(
    (await big(cy).innerText()) === 'You sit this one out',
    'a team out of the Final: under the question (the Final’s name over it), its phone says “Your team isn’t in this one”, not the Final’s name again',
  );
  // (The team in it typed no answer: 👁 Reveal answer asks first, and R reveals anyway.)
  await mainButton(host2).filter({ hasText: '👁 Reveal answer' }).click();
  await checkItem(host2, 'answers').waitFor();
  assert(
    (await checkItem(host2, 'answers').innerText()).includes('0 of 1 team answered (Player 1 hasn’t yet)'),
    '👁 Reveal answer with the one team in it yet to answer asks first: “0 of 1 team answered (Player 1 hasn’t yet)”',
  );
  await goOnCheck(host2, { ready: true }).waitFor();
  await host2.keyboard.press('r');
  await mainButton(host2).filter({ hasText: 'Start team reveals ▶' }).click();
  // (The reveals change nothing there: the same two lines as under the question.)
  await finalControlsIn(host2).locator('.pl').first().waitFor();
  assert(
    (await big(cy).innerText()) === 'You sit this one out' && (await small(cy).innerText()) === 'Your team isn’t in this one',
    `and through the reveals (${await big(cy).innerText()} · ${await small(cy).innerText()})`,
  );

  // ---------- A 💰 Everyone wagers tile with teams: one wager and one answer a team (one window) ----------
  const host3 = await newHost(undefined, true);
  await openGameFileAnyway(
    host3,
    gameJson(wagerTileGame({ settings: { buzzer: true }, tile: { everyone: true }, title: 'Teams at a wager tile' })),
    'Teams at a wager tile',
  );
  await host3.getByRole('button', { name: '▶ Play' }).click();
  await host3.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const code3 = await startRoom(host3, true);
  const onTeam = async (name, team) => {
    const p = await phonePage(code3, name);
    await p.getByRole('heading', { name: 'Pick your team' }).waitFor();
    await p.getByRole('button', { name: team }).click();
    await p.getByRole('textbox', { name: 'Your name (everyone sees it)' }).fill(name);
    await p.getByRole('button', { name: 'Join the team' }).click();
    await p.locator('#me').getByText(`${name} · ${team}`).waitFor();
    return p;
  };
  const deb = await onTeam('Deb', 'Ann');
  const eli = await onTeam('Eli', 'Ann');
  const fay = await onTeam('Fay', 'Bob');
  await startNewGame(host3);
  /** No phone says “Final” (a tile's a tile). */
  const neverFinal = async (when) => {
    for (const [p, who] of [
      [deb, 'Deb'],
      [eli, 'Eli'],
      [fay, 'Fay'],
    ])
      assert(!/\bfinal\b/i.test(await text(p)), `${when}: ${who}’s phone never says “Final” (${await text(p)})`);
  };
  const WOW = 'Doge-wqz';
  /** One window: neither a team's amounts nor what it typed is in the host's panel. */
  const keptQuiet = async (when) => {
    const t = await hostPanelIn(host3).innerText();
    const found = await shownOf(host3, [WOW]);
    assert(!/\$(310|460)\b/.test(t) && !found.length, `${when}: one window, the panel has no amount and the page nothing of the team’s answer`);
  };
  await boardTilesIn(boardIn(stageBoxIn(host3)))
    .and(host3.locator('[data-cat="0"][data-row="0"]'))
    .click();
  for (const p of [deb, eli, fay]) await form(p).waitFor();
  assert(
    (await deb.locator('#wager-label').innerText()) === 'Your team’s wager (shown on stream at the reveals)',
    'a wager tile with teams: every member’s phone gets the team’s wager box',
  );
  await neverFinal('the wagers');
  const rows3 = finalControlsIn(host3).locator('.wagers');
  const annTag = rows3.locator('[data-phone-wager="p1"]');
  await sendWager(deb, 310);
  await annTag.filter({ hasText: 'from phone, sent by Deb' }).waitFor();
  await eli.locator('#wager-state').getByText('📨 Deb sent $310 for your team').waitFor();
  await sendWager(eli, 460);
  await annTag.filter({ hasText: 'from phone, sent by Eli' }).waitFor();
  await deb.locator('#wager-state').getByText('📨 Eli sent $460 for your team').waitFor();
  assert(
    (await rows3.locator('[data-phone-wager]', { hasText: 'sent by' }).count()) === 1 && (await noneOf(fay, [310, 460])),
    'one wager for the team, the last one sent; the other team never sees it',
  );
  await keptQuiet('the wagers');
  for (const id of ['p2', 'p3']) await rows3.locator(`input[data-wager="${id}"]`).fill('0');
  await finalControlsIn(host3).locator('[data-wagers-in]').waitFor();
  await mainButton(host3, 'Show question ▶').click();
  for (const p of [deb, eli, fay]) await answerForm(p).waitFor();
  await sendAnswer(deb, WOW);
  await eli.locator('#answer-state').getByText('📨 Deb sent it for your team').waitFor();
  await finalControlsIn(host3).locator('[data-answer-in]', { hasText: 'Ann 📨' }).waitFor();
  assert(await noneOf(fay, [WOW]), 'one answer for the team too: Eli’s phone says Deb sent it, the other team’s nothing of it');
  await keptQuiet('its question');
  await neverFinal('its question');
  // (Bob's team hasn't answered: R shows the answer at once.)
  await statusLineIn(host3).click({ position: { x: 4, y: 4 } });
  await host3.keyboard.press('r');
  await mainButton(host3, 'Start team reveals ▶').click();
  const annRow = finalControlsIn(host3).locator('.pl', { hasText: 'Ann' });
  await annRow.waitFor();
  await keptQuiet('the reveals, before hers');
  await annRow.getByRole('button', { name: '✔ Right: Ann' }).click();
  for (const p of [deb, eli])
    await big(p)
      .getByText(/^✔ Right! \+\u2060?\$460$/)
      .waitFor();
  assert(true, 'judged right: both phones of the team say “✔ Right! +$460”');
  await neverFinal('the reveals');

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Phone wagers E2E passed.');
} catch (e) {
  await failureShots('phonewager', browser);
  throw e;
} finally {
  await browser?.close();
  buzzer.stop();
}
