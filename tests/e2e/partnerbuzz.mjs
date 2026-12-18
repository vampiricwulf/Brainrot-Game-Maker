// @ts-check
// 🤝 Partner clues whose guessers buzz in, races and the guessers losing together (docs/PARTNER-CLUES-SPEC.md §25.9).
// By hand, with no phones: (b) Ann describes, the others each for themselves: a guesser's number then Shift+Enter is a
// wrong guess (their chip "✘ −$200", theirs alone), a second's number then Enter gets it (the board is theirs); Ctrl+Z
// opens the clue again with the first still wrong, Ctrl+Z again takes that back too. (c) Bob, Cat and Dan describe, Ann
// guesses alone: her number then Enter. (a) A race where the guessers lose together: Bob's wrong guess costs Cat and
// Dan the same (no mark of their own), nothing from Ann; then Ann's number and Enter wins it for her. (d) Bob, Cat
// and Dan each describe for themselves to Ann: her Enter asks whose clue it was, Cat's number then Enter says. (e) A
// race's ✔ for a guesser marked wrong before: the race's share.
// On phones (the local room): (b) the racers buzz, the describer reads her own line, a host reload keeps who answers,
// Undo opens the clue again; (c) only
// Ann's buzzer opens, with a 🤫 card she holds put aside; the clue with its buzzers unticked lights no phone and Enter
// gives ✔ Got it; (a) a wrong guess costs each mate, everyone left passes, ✘ Missed wears the ring, Shift+Enter then R.
// Last, ⚖ Buzzers open on the host's key: they stay closed after the question until U.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  assertEq,
  boardTilesIn,
  checkItem,
  editorReady,
  failureShots,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  notYet,
  openGameFile,
  packGame,
  playerRowsIn,
  resultsPath,
  section,
  sleep,
  stageBoxIn,
  startBuzzer,
  startRoomOn,
  until,
} from './helpers.mjs';

const file = appFile();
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
/** @param {string} id @param {object} rules */
const partnerClue = (id, rules) => ({
  id,
  value: null,
  type: 'partner',
  partner: { game: 'describe', giver: 'partner', got: { giver: 100, guesser: 50 }, missed: { giver: 0, guesser: -50 }, points: 'game', ...rules },
  questionSlide: { background: {}, elements: [text(`${id}q`, 'Describe a cat')] },
  answerSlide: { background: {}, elements: [text(`${id}a`, 'Cat')] },
  cards: [],
});
const game = {
  id: 'g_partner_buzz',
  version: 2,
  title: 'Partner buzz',
  settings: {
    allowNegativeScores: true,
    deductOnWrong: false,
    defaultTimerSeconds: 30,
    finalTimerSeconds: 30,
    currencySymbol: '$',
    rollOffDie: 20,
    pickerFollowsAward: true,
    timerAutoStart: false,
    roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
    maxPlayers: 8,
  },
  players: ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] })),
  rounds: [
    {
      id: 'r1',
      name: 'Round 1',
      mode: 'board',
      values: [400],
      dailyDoubleCount: 0,
      categories: [
        { id: 'c1', title: 'Racers', clues: [partnerClue('q1', { sides: 'everyone', rivals: true, giver: 'picker', buzz: true, wrong: 50 })] },
        { id: 'c2', title: 'One guesses', clues: [partnerClue('q2', { sides: 'everyone', buzz: true })] },
        {
          id: 'c3',
          title: 'Race',
          clues: [
            partnerClue('q3', {
              sides: 'everyone',
              race: true,
              together: true,
              wrong: 50,
              got: { giver: 0, guesser: 100 },
              missed: { giver: 0, guesser: 0 },
              points: 'custom',
            }),
          ],
        },
        { id: 'c4', title: 'Others describe', clues: [partnerClue('q4', { sides: 'everyone', rivals: true, giver: 'partner', buzz: true })] },
        {
          id: 'c5',
          title: 'Half race',
          clues: [
            partnerClue('q5', {
              sides: 'everyone',
              race: true,
              wrong: 50,
              got: { giver: 0, guesser: 50 },
              missed: { giver: 0, guesser: 0 },
              points: 'custom',
            }),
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
const packPath = resultsPath('partner-buzz.brainrot');
writeFileSync(packPath, await packGame(game, {}));
const [c1, c2, c3] = /** @type {any[]} */ (game.rounds[0].categories);
/** (c) with a 🤫 card for Ann, the guesser. */
const carded = { ...c2.clues[0], cards: [{ id: 'k1', to: 'guesser', background: {}, elements: [text('k1t', 'Psst')] }] };
/** (c) with its guessers' buzzers unticked. */
const unticked = { ...c2.clues[0], id: 'q2b', partner: { ...c2.clues[0].partner, buzz: undefined } };
/** The same game with phone buzzers on: (b), (c) with a card, (c) unticked, (a). */
const phoneGame = {
  ...game,
  id: 'g_partner_buzz_phones',
  settings: { ...game.settings, buzzer: true },
  rounds: [{ ...game.rounds[0], categories: [c1, { ...c2, clues: [carded] }, { ...c2, id: 'c2b', title: 'No buzz', clues: [unticked] }, c3] }],
};
const phonePath = resultsPath('partner-buzz-phones.brainrot');
writeFileSync(phonePath, await packGame(phoneGame, {}));
/** (c) alone, the buzzers opening on the host's key (⚖ Buzzers open: U). */
const armGame = {
  ...game,
  id: 'g_partner_buzz_arm',
  settings: { ...game.settings, buzzer: true, buzzArm: 'host' },
  rounds: [{ ...game.rounds[0], categories: [c2] }],
};
const armPath = resultsPath('partner-buzz-arm.brainrot');
writeFileSync(armPath, await packGame(armGame, {}));

const browser = await launchChromium();
/** @type {string[]} */
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => (errors.push(`dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, packPath);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play').waitFor();
  const panel = hostPanelIn(page);
  const stage = stageBoxIn(page);
  const box = panel.locator('[data-partner-panel]');
  const rows = async () => (await playerRowsIn(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  /** @param {string} row */
  const money = (row) => {
    const m = /(-?)\$([\d,]+)/.exec(row.replace(/[−–]/g, '-'));
    return m ? Number(m[1] + m[2].replace(/,/g, '')) : NaN;
  };
  const totals = async () => (await rows()).map(money);
  /** Open a tile, Ann picking it, and show its question. @param {number} n */
  const open = async (n) => {
    await boardTilesIn(page).nth(n).click();
    await box.waitFor();
    const ann = box.getByRole('button', { name: 'Ann picked it' });
    if (await ann.count()) await ann.click();
    await page.keyboard.press('n');
    await until(async () => (await stage.locator('[data-partner-badge]').count()) === 1, 'the parts badge');
    // (A moment after the question went up: Enter right behind it judges nothing.)
    await page.waitForTimeout(1100);
  };

  section('(b) By hand: Ann describes, the others each for themselves');
  await open(0);
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ Ann describes → 🔔 everyone buzzes to guess', 'the badge: they buzz to guess');
  const start = await totals();
  await page.keyboard.press('2');
  await until(async () => (await panel.locator('[data-partner-answering]').count()) === 1, 'Bob is answering');
  assertEq((await panel.locator('[data-partner-answering]').innerText()).trim(), 'Bob is answering:', 'the foot says who is answering');
  assertEq((await panel.locator('[data-judge-wrong-shares]').innerText()).trim(), 'Bob −$200', 'what a wrong guess costs, Bob alone');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await rows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
  assertEq(
    (await totals()).map((t, i) => t - start[i]),
    [0, -200, 0, 0],
    'only Bob loses',
  );
  assertEq(await panel.locator('[data-judged]').count(), 0, 'the clue goes on');
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - start[i]),
    [400, -200, 200, 0],
    'Cat gets the guesser’s share, Ann the describer’s, Dan 0, Bob keeps his −$200',
  );
  await page.keyboard.press('Control+z');
  await until(async () => (await panel.locator('[data-judged]').count()) === 0, 'open again after Ctrl+Z');
  assert((await rows())[1].includes('✘ −$200'), 'Bob still ✘ −$200');
  await page.keyboard.press('Control+z');
  await until(async () => !(await rows())[1].includes('✘'), 'Bob’s ✘ taken back by the second Ctrl+Z');
  assertEq(await totals(), start, 'everyone back where they were');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, '✘ Missed');
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(c) By hand: Bob, Cat and Dan describe, Ann guesses alone');
  const before = await totals();
  await open(1);
  assertEq((await stage.locator('[data-partner-badge]').innerText()).trim(), '🗣️ everyone else describes → 🔔 Ann buzzes to guess', 'the badge');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - before[i]),
    [200, 400, 400, 400],
    'Ann gets the guesser’s share, each describer theirs',
  );
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(a) By hand: a race, the guessers losing together');
  const pre = await totals();
  // (Ann picks: after (c) she kept the board.)
  await open(2);
  assertEq(
    (await stage.locator('[data-partner-badge]').innerText()).trim(),
    '⚔ Ann vs everyone else: first right answer wins · they lose together',
    'the race’s badge',
  );
  assert((await panel.locator('[data-partner-parts]').innerText()).includes('⚔ A race: Ann vs everyone else'), 'the box says it’s a race');
  assertEq(await box.getByRole('button', { name: '⇄ Swap' }).count(), 0, 'no ⇄ Swap in a race');
  // ▦ Done ▶ board before anyone got it: the check offers a ✔ for each racer, not one ✔ Got it that gives nobody points.
  await page.keyboard.press('r');
  await stage.locator('[data-slide="answer"]').waitFor();
  await page.keyboard.press('n');
  await checkItem(page, 'judged').waitFor();
  {
    const labels = (await goOnCheck(page).locator('[data-quick]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    assert(
      ['Ann', 'Bob', 'Cat', 'Dan'].every((n) => labels.some((l) => l.startsWith(`✔ ${n} got it ▶ board`))) && !labels.some((l) => l.startsWith('✔ Got it')),
      `▦ Done's check offers a ✔ for each racer (${labels.join(' | ')})`,
    );
  }
  await notYet(page).click();
  await goOnCheck(page).waitFor({ state: 'detached' });
  await page.keyboard.press('r');
  await stage.locator('[data-slide="answer"]').waitFor({ state: 'detached' });
  await page.waitForTimeout(1100);
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await rows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
  assertEq(
    (await totals()).map((t, i) => t - pre[i]),
    [0, -200, -200, -200],
    'Bob’s wrong guess costs his side, nothing from Ann',
  );
  assert(!(await rows())[2].includes('✘'), 'Cat has no mark of her own');
  assertEq(await playerRowsIn(page).nth(2).locator('[data-shared-lost]').count(), 1, 'her chip shows what she lost, muted');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - pre[i]),
    [400, -200, -200, -200],
    'Ann wins the race: +$400, the other side 0 more',
  );
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(d) By hand: each for themselves, the others describing, Ann guessing: whose clue got it?');
  const pre4 = await totals();
  await open(3);
  await page.keyboard.press('1');
  await until(async () => (await panel.locator('[data-partner-answering]').count()) === 1, 'Ann is answering');
  await page.keyboard.press('Enter');
  await sleep(400);
  assertEq(await panel.locator('[data-judged]').count(), 0, 'Ann’s Enter alone asks whose clue it was, judging nothing');
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await until(async () => (await panel.locator('[data-judged]').count()) === 1, 'judged');
  assertEq(
    (await totals()).map((t, i) => t - pre4[i]),
    [200, 0, 400, 0],
    'Cat’s number then Enter: Cat’s clue got it, Ann the guesser’s share, Cat the describer’s, not a plain award to both',
  );
  await page.keyboard.press('Escape');
  await boardTilesIn(page).first().waitFor();

  section('(e) By hand: a race whose share is half the tile, a guesser marked wrong then right');
  const pre5 = await totals();
  await open(4);
  await page.keyboard.press('2');
  await page.keyboard.press('Shift+Enter');
  await until(async () => (await rows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await until(async () => (await rows())[1].includes('✔'), 'Bob marked right');
  assertEq(
    (await totals()).map((t, i) => t - pre5[i]),
    [0, 200, 0, 0],
    'Bob’s ✔ takes the place of his ✘: the race’s share (+$200), not the tile’s $400',
  );
  await page.context().close();

  // ---------- With phones (the local room) ----------
  const buzzer = await startBuzzer('buzzer-partnerbuzz-');
  try {
    /** The host's window on `path`, a room started, and a phone sat as each player. @param {string} path */
    const hostRoom = async (path) => {
      const hctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
      await hctx.addInitScript((srv) => {
        try {
          const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
          if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: srv }));
        } catch {}
      }, buzzer.base);
      const hp = await hctx.newPage();
      hp.on('pageerror', (e) => errors.push(`[host] ${e.message}`));
      hp.on('dialog', (d) => (errors.push(`[host] dialog: ${d.message()}`), d.accept()));
      await hp.goto(pathToFileURL(file).href);
      await openGameFile(hp, path);
      await hp.getByText(/^Opened “/).waitFor();
      await editorReady(hp);
      await hp.getByRole('button', { name: '▶ Play' }).click();
      await hp.getByRole('button', { name: 'Start game ▶' }).waitFor();
      const code = await startRoomOn(hp.getByRole('region', { name: 'Phone buzzers' }));
      /** A phone sat as `name`. @param {string} name */
      const phone = async (name) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
        const p = await ctx.newPage();
        p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
        await p.goto(`${buzzer.base}/${code}`);
        await p.locator('#seat-list button.seat', { hasText: name }).first().click();
        await p.locator('#me').getByText(name).waitFor();
        return p;
      };
      const phones = [await phone('Ann'), await phone('Bob'), await phone('Cat'), await phone('Dan')];
      await hp.getByRole('button', { name: 'Start game ▶' }).click();
      await hp.locator('main.play').waitFor();
      const hpanel = hostPanelIn(hp);
      const hbox = hpanel.locator('[data-partner-panel]');
      /** Open tile `n`, Ann picking it, and show its question; then wait out the key guard. @param {number} n */
      const openTile = async (n) => {
        await boardTilesIn(hp).nth(n).click();
        await hbox.waitFor();
        const annPicked = hbox.getByRole('button', { name: 'Ann picked it' });
        if (await annPicked.count()) await annPicked.click();
        await hp.keyboard.press('n');
        await until(async () => (await stageBoxIn(hp).locator('[data-partner-badge]').count()) === 1, 'the question is up');
        // (A moment after the question went up: a key right behind it judges nothing.)
        await hp.waitForTimeout(1100);
      };
      const close = async () => {
        for (const p of phones) await p.context().close();
        await hctx.close();
      };
      return { hp, hpanel, hbox, phones, openTile, close };
    };
    /** Which phones' buzzers are open, by name. @param {import('playwright-core').Page[]} phones */
    const armedOf = async (phones) => {
      const out = [];
      for (const [i, p] of phones.entries()) if (await p.locator('#buzz.armed').count()) out.push(['Ann', 'Bob', 'Cat', 'Dan'][i]);
      return out;
    };

    const { hp, hpanel, phones, openTile, close } = await hostRoom(phonePath);
    const [ann, bob, cat, dan] = phones;
    const hrows = async () => (await playerRowsIn(hp).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    const htotals = async () => (await hrows()).map(money);
    const buzzWords = async (/** @type {import('playwright-core').Locator} */ panel) =>
      (await panel.locator('[data-partner-buzzers]').count()) ? (await panel.locator('[data-partner-buzzers]').innerText()).trim() : '';

    section('(b) On phones: the racers buzz in, the describer can’t');
    await openTile(0);
    // (No cards: the countdown's moment is the question's, so the buzzers open at once.)
    for (const [p, who] of [
      [bob, 'Bob'],
      [cat, 'Cat'],
      [dan, 'Dan'],
    ])
      await until(async () => (await /** @type {import('playwright-core').Page} */ (p).locator('#buzz.armed').count()) === 1, `${who}’s buzzer is open`);
    assertEq(await ann.locator('#buzz.armed').count(), 0, 'Ann describes: her buzzer stays shut');
    assert(
      await until(async () => (await ann.locator('#buzz-big').innerText()) === '🗣️ You’re describing!'),
      `the describer’s phone reads its own line, not “You’re not in this one” (${await ann.locator('#buzz-big').innerText()} · ${await ann
        .locator('#buzz-small')
        .innerText()})`,
    );
    assert(await until(async () => (await bob.locator('#pass').isVisible()) === true), 'a racer can pass');
    assert(
      await until(async () => (await buzzWords(hpanel)) === 'Buzzers open for Bob, Cat & Dan:'),
      `the 🤝 box's foot says who the buzzers are open for (${await buzzWords(hpanel)})`,
    );
    await bob.locator('#buzz').dispatchEvent('pointerdown');
    await until(async () => (await hpanel.locator('[data-partner-answering]').count()) === 1, 'Bob’s buzz: he is answering');
    assertEq((await hpanel.locator('[data-partner-answering]').innerText()).trim(), 'Bob is answering:', 'the 🤝 box says so');
    {
      // (The foot keeps one line: the shares give way, never wrapping.)
      const [fb, rb] = [await hpanel.locator('[data-partner-foot]').boundingBox(), await hpanel.locator('[data-judge-right]').boundingBox()];
      assert(!!fb && !!rb && fb.height < rb.height * 1.8, `the 🤝 box's foot keeps one line (${fb?.height} high, its ✔ ${rb?.height})`);
      if (process.env.SHOT) await hp.screenshot({ path: process.env.SHOT });
    }
    const plate = stageBoxIn(hp).locator('.plate', { hasText: 'Bob' });
    await plate.waitFor();
    await sleep(400);
    const [pb, bb] = [await plate.boundingBox(), await stageBoxIn(hp).locator('[data-partner-badge]').boundingBox()];
    assert(
      !!pb && !!bb && (bb.x + bb.width <= pb.x || pb.x + pb.width <= bb.x || bb.y + bb.height <= pb.y || pb.y + pb.height <= bb.y),
      `the stage shows Bob answering, his plate clear of the parts badge (${JSON.stringify([pb, bb])})`,
    );
    await hp.keyboard.press('Shift+Enter');
    await until(async () => (await hrows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
    await until(async () => (await cat.locator('#buzz.armed').count()) === 1, 'the others’ buzzers open again');
    await sleep(300);
    assertEq(await bob.locator('#buzz.armed').count(), 0, 'Bob can’t buzz again');
    assert(
      await until(async () => (await buzzWords(hpanel)) === 'Buzzers open for Cat & Dan:'),
      `the foot: open for the two left (${await buzzWords(hpanel)})`,
    );
    await cat.locator('#buzz').dispatchEvent('pointerdown');
    await until(async () => (await hpanel.locator('[data-partner-answering]').innerText()).includes('Cat'), 'Cat is answering');
    // A host reload mid-clue: Cat still answering, Bob still out, nobody's buzzer opened afresh.
    await hp.waitForTimeout(800); // (the game is saved, debounced)
    await hp.reload();
    await hp.getByRole('button', { name: 'Resume game' }).click();
    const oneWindow = hp.locator('.mode-ask .mode', { hasText: 'Single window' });
    await oneWindow.or(hpanel).first().waitFor();
    if (await oneWindow.count()) await oneWindow.click();
    await cat.locator('#host-note').waitFor({ state: 'hidden' });
    assert(
      await until(async () => (await hpanel.locator('[data-partner-answering]').count()) === 1),
      'after a reload, the 🤝 box still says someone is answering',
    );
    assertEq((await hpanel.locator('[data-partner-answering]').innerText()).trim(), 'Cat is answering:', 'Cat, as before the reload');
    await sleep(1500);
    assertEq(await armedOf(phones), [], 'no buzzer opened afresh');
    assertEq((await cat.locator('#buzz-big').innerText()).trim(), "You're answering!", 'Cat’s phone: still answering');
    assert((await hrows())[1].includes('✘ −$200'), 'Bob still ✘ −$200 after the reload');
    await hp.waitForTimeout(1100);
    await hp.keyboard.press('Enter');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 1, 'judged');
    assert((await hrows())[2].includes('✔'), 'Cat gets it');
    await hp.keyboard.press('Control+z');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 0, 'Ctrl+Z: open again');
    await until(
      async () => (await cat.locator('#buzz.armed').count()) === 1 && (await dan.locator('#buzz.armed').count()) === 1,
      'the two who haven’t guessed may buzz',
    );
    assert((await hrows())[1].includes('✘ −$200'), 'Bob still ✘ −$200');
    assertEq(await bob.locator('#buzz.armed').count(), 0, 'Bob still out');
    await hp.keyboard.press('Shift+Enter');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 1, '✘ Missed');
    await hp.keyboard.press('Escape');
    await boardTilesIn(hp).first().waitFor();

    section('(c) On phones: only Ann’s buzzer opens, her 🤫 card aside');
    await openTile(1);
    // (A card to send: the buzzers open with the countdown, 📤 Send and start.)
    await sleep(500);
    assertEq(await armedOf(phones), [], 'nobody buzzes while the cards are handed out');
    assertEq(await buzzWords(hpanel), 'Buzzers open with the countdown:', 'the foot says when the buzzers open');
    const sendTitle = (await hpanel.locator('[data-partner-foot] button', { hasText: '📤 Send and start' }).getAttribute('title')) ?? '';
    assert(sendTitle.endsWith('the countdown starts and the buzzers open for Ann'), `📤 Send and start's tooltip says so (${sendTitle})`);
    await hp.keyboard.press('Enter');
    await until(async () => (await ann.locator('#buzz.armed').count()) === 1, 'Ann’s buzzer opens with the countdown');
    await until(async () => (await ann.locator('#s-buzz.cards-aside').count()) === 1, 'Ann holds the card, put aside');
    assertEq((await ann.locator('#buzz-big').innerText()).trim(), 'BUZZ!', 'Ann holding her 🤫 card still sees BUZZ!');
    await sleep(500);
    assertEq(await armedOf(phones), ['Ann'], 'only Ann’s phone lights, the describers’ don’t');
    // (The key guard after the cards went out.)
    await hp.waitForTimeout(1100);
    await ann.locator('#buzz').dispatchEvent('pointerdown');
    await until(async () => (await hpanel.locator('[data-partner-answering]').count()) === 1, 'Ann’s buzz: she is answering');
    assertEq((await hpanel.locator('[data-partner-answering]').innerText()).trim(), 'Ann is answering:', 'the 🤝 box says so');
    const pre1 = await htotals();
    await hp.keyboard.press('Enter');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 1, 'judged');
    assertEq(
      (await htotals()).map((t, i) => t - pre1[i]),
      [200, 400, 400, 400],
      'Ann gets it: the guesser’s share hers, each describer theirs',
    );
    await hp.keyboard.press('Escape');
    await boardTilesIn(hp).first().waitFor();

    section('(c) On phones, buzz unticked: no phone lights, Enter gives ✔ Got it');
    await openTile(2);
    await sleep(800);
    assertEq(await armedOf(phones), [], 'no phone lights');
    const pre2 = await htotals();
    await hp.keyboard.press('Enter');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 1, 'Enter: ✔ Got it');
    assertEq(
      (await htotals()).map((t, i) => t - pre2[i]),
      [200, 400, 400, 400],
      '✔ Got it as before',
    );
    await hp.keyboard.press('Escape');
    await boardTilesIn(hp).first().waitFor();

    section('(a) On phones: a race, the guessers losing together, everyone left passes');
    await openTile(3);
    await until(async () => (await armedOf(phones)).length === 4, 'everyone in the race can buzz');
    const pre3 = await htotals();
    await bob.locator('#buzz').dispatchEvent('pointerdown');
    await until(async () => (await hpanel.locator('[data-partner-answering]').count()) === 1, 'Bob is answering');
    await hp.keyboard.press('Shift+Enter');
    await until(async () => (await hrows())[1].includes('✘ −$200'), 'Bob’s chip: ✘ −$200');
    assertEq(
      (await htotals()).map((t, i) => t - pre3[i]),
      [0, -200, -200, -200],
      'Bob’s wrong guess takes the same from each mate, nothing from Ann',
    );
    await until(async () => (await armedOf(phones)).join() === 'Ann,Cat,Dan', 'the rest can still buzz');
    await ann.locator('#pass').click();
    await ann.locator('#pass.passed').waitFor();
    // (Of the four guessers, Bob's miss counted: the host's row and the phones the same.)
    await hpanel.locator('.passed', { hasText: 'Passed 1 of 4: Ann' }).waitFor();
    await cat.locator('#pass-who', { hasText: 'Passed 1 of 4: Ann' }).waitFor();
    assert(true, 'the host and the phones read “Passed 1 of 4: Ann”, Bob who missed counted');
    for (const p of [cat, dan]) {
      await p.locator('#pass').click();
      await p.locator('#pass.passed').waitFor();
    }
    const missed = hpanel.locator('[data-partner-missed]');
    await until(async () => (await missed.getAttribute('class'))?.split(/\s+/).includes('ring') === true, 'everyone passed: ✘ Missed wears the ring');
    assert(
      (await hpanel.locator('.passed-all').innerText()).startsWith('Everyone passed: ✘ Missed in the 🤝 box'),
      `the buzz row says so (${await hpanel.locator('.passed-all').innerText()})`,
    );
    assertEq(await buzzWords(hpanel), 'Everyone passed:', 'the foot says so first');
    await hp.keyboard.press('Shift+Enter');
    await until(async () => (await hpanel.locator('[data-judged]').count()) === 1, 'Shift+Enter: ✘ Missed');
    await hp.keyboard.press('r');
    await stageBoxIn(hp).locator('[data-slide="answer"]').waitFor();
    await close();

    section('On phones: ⚖ Buzzers open on the host’s key, U opens them');
    const late = await hostRoom(armPath);
    await late.openTile(0);
    await sleep(800);
    assertEq(await armedOf(late.phones), [], 'the buzzers stay closed after the question');
    assertEq(await buzzWords(late.hpanel), 'U opens the buzzers:', 'the foot says U opens them');
    await late.hp.keyboard.press('u');
    await until(async () => (await late.phones[0].locator('#buzz.armed').count()) === 1, 'U opens Ann’s');
    assertEq(await armedOf(late.phones), ['Ann'], 'only the guesser’s');
    await late.close();
  } finally {
    buzzer.stop();
  }

  assertEq(errors, [], 'no errors');
  console.log('Partner buzz passed.');
} catch (e) {
  await failureShots('partnerbuzz', browser);
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
