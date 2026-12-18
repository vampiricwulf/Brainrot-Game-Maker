// @ts-check
// A board game's turn on the blue button (docs/HOST-UX-SPEC.md 3.2), one window at 1280×720, in the built app:
// 1. the turn by three keys: D rolls, Enter moves (the blue button ▶ Move Ann: N), N runs the space's points and goes
//    on; Enter on 🎲 Roll ▶ rolls, as N would; the check never opens (no landing to tick);
// 2. N twice at once makes one step (the second press: Still moving); a press within a second of one that changed the
//    blue button only says what it is now (Now it’s: …. Press again), and the next press goes;
// 3. passing Start owes its bonus with the landing: one press runs both (▶ Run what Ann owes (2) ▶ next turn);
// 4. Skip beside the blue button: the next turn without the space's actions, and a toast says they didn't run; Skip the
//    turn while the dice roll: the roll, the skipped player's, fills nobody's Steps box;
// 5. a fork: its ways glow on the stage and its buttons carry their arrows (← Shop · → Again); an arrow key picks the
//    way that lies that way, one that lies nowhere says so; the blue button then runs the space; a one-space board's
//    turn with two ways on (Pick the way) the same: its buttons carry their arrows, and an arrow key moves;
// 6. a piece put on a space by hand (📍 Send … to…): its buttons are listed (Put on Shop:), not run, and the blue button
//    stays 🎲 Roll ▶; its button runs it;
// 7. the finish: 🏁 Ann wins the race on the stage in her colour, in the turn banner's place; 🏆 Results ▶ wears the
//    ring; N's first press says to click it, Enter's second plays on (Ann still on the finish, the banner stays); the
//    way out never goes by a key. (rounds.mjs: Next: <round> ▶ the same, and its click.)
// 8. Spaces act by themselves (HOST-UX-SPEC 3.3), a board game with the rule, its die always 2: D is a whole move, a
//    "+$200" space runs by itself and the blue button is Next turn ▶ (D, N a whole turn); a question space waits on
//    the blue button; Steps typed wait for Enter; "Back 3" onto the "+$200" space runs both; Ctrl+Z takes each step
//    back, and what it took back stays owed (never runs again by itself). The stage says what a space did ("Ann:
//    +$200", "Bob goes back 3"; a secret space "?"), Ctrl+Z takes the line away with its step, and the move's die sits
//    small in the board's top right while it rolls, the spaces beside it in sight.
//    A landing an Undo brings back after the screen started again (a reload) never runs by itself either.
// 9. A roll's results and zones (HOST-UX-SPEC 3.4): the turn of a player in a zone, its roll is the blue button
//    (🎲 Roll: Shadow Realm ▶), its total's row next (▶ 5 or more: Send to Bonus), the stage says what came of it; out, they
//    then roll and move, unless the zone's Leaving ends the turn; no row: Next ▶, the stage says the roll. In the editor,
//    ＋ Result… adds a row under the roll.
// Each step waits for what it should do; a pause only where the guard's second is the point.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  editorReady,
  failureShots,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  logIn,
  logRowsIn,
  mainButton,
  mainLabel,
  openGameFile,
  resultsPath,
  section,
  sleep,
  stageBoxIn,
  startNewGame,
  statusLineIn,
  toastsIn,
  until,
} from './helpers.mjs';

const file = appFile();

// Ann and Bob on $0; a ring of seven spaces: Start (passing it: +$100 for whoever's turn it is), then Space 1 to
// Space 6, each +$10 for whoever lands there. A six-sided die never reaches Start from Start.
const space = (id, name, x, y, next, more = {}) => ({ id, name, x, y, color: '#4363d8', next, ...more });
const ring = Array.from({ length: 6 }, (_, i) =>
  space(`s${i + 1}`, `Space ${i + 1}`, 300 + 220 * (i % 3), i < 3 ? 250 : 650, [i === 5 ? 's0' : `s${i + 2}`], {
    onLand: [{ id: `l${i + 1}`, do: 'score', amount: 10, who: 'party' }],
  }),
);
const game = {
  id: 'g_boardturn',
  version: 2,
  title: 'Board Turn',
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
  players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b'][i], startScore: 0 })),
  rounds: [
    {
      id: 'r_bg',
      name: 'Board game',
      mode: 'boardgame',
      slide: { background: { color: '#1d5e3a' }, elements: [] },
      spaces: [space('s0', 'Start', 1500, 450, ['s1'], { onPass: [{ id: 'p0', do: 'score', amount: 100, who: 'party' }] }), ...ring],
      mover: { kind: 'dice', dice: 'dp1' },
      zones: [],
    },
  ],
  media: [],
  audio: {},
  theme: {},
  wheels: [],
  dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
};
const ringFile = resultsPath('boardturn-ring.json');
writeFileSync(ringFile, JSON.stringify(game));
// A fork (flows 5 and 6): Start → Fork, then Shop up and to the left (+$25 on landing) or Again to the right (+$50),
// both back to Start.
const raceFile = resultsPath('boardturn-race.json');
writeFileSync(
  raceFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_race',
    title: 'Board Race',
    rounds: [
      {
        ...game.rounds[0],
        spaces: [space('r0', 'Start', 300, 450, ['r1']), space('r1', 'Middle', 700, 450, ['r2']), space('r2', 'Finish', 1100, 450, [])],
      },
    ],
  }),
);
const forkFile = resultsPath('boardturn-fork.json');
writeFileSync(
  forkFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_fork',
    title: 'Board Fork',
    rounds: [
      {
        ...game.rounds[0],
        spaces: [
          space('f0', 'Start', 300, 450, ['f1']),
          space('f1', 'Fork', 700, 450, ['f2', 'f3']),
          space('f2', 'Shop', 350, 150, ['f0'], { onLand: [{ id: 'fl2', do: 'score', amount: 25, who: 'party' }] }),
          space('f3', 'Again', 1100, 450, ['f0'], { onLand: [{ id: 'fl3', do: 'score', amount: 50, who: 'party' }] }),
        ],
      },
    ],
  }),
);

// A one-space board (flow 5): Start, then Left or Right.
const stepFile = resultsPath('boardturn-step.json');
writeFileSync(
  stepFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_step',
    title: 'Board Step',
    rounds: [
      {
        ...game.rounds[0],
        mover: { kind: 'step' },
        spaces: [space('t0', 'Start', 700, 450, ['t1', 't2']), space('t1', 'Left', 300, 450, ['t0']), space('t2', 'Right', 1100, 450, ['t0'])],
      },
    ],
  }),
);

// Spaces act by themselves (flow 8): a ring of eight, its die's faces all "2"; Coin gives +$200, Quiz asks a question,
// Back goes back 3 (onto Coin).
const selfFile = resultsPath('boardturn-self.json');
writeFileSync(
  selfFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_self',
    title: 'Board Self',
    rounds: [
      {
        ...game.rounds[0],
        selfRun: true,
        mover: { kind: 'dice', dice: 'Two die', diceId: 'dp2' },
        spaces: [
          space('e0', 'Start', 300, 250, ['e1']),
          space('e1', 'Space 1', 600, 250, ['e2']),
          space('e2', 'Coin', 900, 250, ['e3'], { onLand: [{ id: 'el2', do: 'score', amount: 200, who: 'party' }] }),
          space('e3', 'Space 3', 1200, 250, ['e4']),
          space('e4', 'Quiz', 1500, 450, ['e5'], {
            onLand: [{ id: 'el4', do: 'question', question: { background: {}, elements: [] }, answer: { background: {}, elements: [] }, value: 100 }],
          }),
          space('e5', 'Back', 1200, 650, ['e6'], { onLand: [{ id: 'el5', do: 'steps', steps: -3 }] }),
          space('e6', 'Space 6', 900, 650, ['e7'], { secret: true, onLand: [{ id: 'el6', do: 'score', amount: 10, who: 'party' }] }),
          space('e7', 'Space 7', 600, 650, ['e0']),
        ],
      },
    ],
    dice: [
      ...game.dice,
      { id: 'dp2', name: 'Two die', dice: [{ id: 'd2', sides: 6, count: 1, customFaces: Array.from({ length: 6 }, () => ({ label: '2' })) }], showTotal: true },
    ],
  }),
);

// A roll's results and zones (flow 9): the Shadow Realm's d6 sends to Bonus on 5 or more; the Pit's too, and leaving it
// ends the turn. The move die's faces are all "2".
const zoneRoll = (id) => ({
  id,
  do: 'dice',
  dice: 'd6',
  results: [{ id: `${id}r`, min: 5, actions: [{ id: `${id}g`, do: 'goto', space: 'z3' }] }],
});
const zoneFile = resultsPath('boardturn-zone.json');
writeFileSync(
  zoneFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_zone',
    title: 'Board Zone',
    rounds: [
      {
        ...game.rounds[0],
        mover: { kind: 'dice', dice: 'Two die', diceId: 'dp2' },
        spaces: [
          space('z0', 'Start', 300, 450, ['z1']),
          space('z1', 'Space 1', 600, 450, ['z2']),
          space('z2', 'Space 2', 900, 450, ['z3']),
          space('z3', 'Bonus', 1200, 450, ['z4'], { onLand: [{ id: 'zl3', do: 'score', amount: 100, who: 'party' }] }),
          space('z4', 'Space 4', 1500, 450, ['z0']),
        ],
        zones: [
          { id: 'zs', name: 'Shadow Realm', slide: { background: { color: '#220033' }, elements: [] }, actions: [zoneRoll('zr1')] },
          { id: 'zp', name: 'Pit', slide: { background: { color: '#332200' }, elements: [] }, actions: [zoneRoll('zr2')], leaveEndsTurn: true },
        ],
      },
    ],
    dice: [
      ...game.dice,
      { id: 'dp2', name: 'Two die', dice: [{ id: 'd2', sides: 6, count: 1, customFaces: Array.from({ length: 6 }, () => ({ label: '2' })) }], showTotal: true },
    ],
    // (Boots: spending one moves you 2 on, HOST-UX-SPEC 3.4.)
    statFields: [
      { id: 'boots', name: 'Boots', type: 'number', start: 1, min: 0, spendCost: 1, audience: 'sheet', onUse: [{ id: 'bu', do: 'steps', steps: 2 }] },
    ],
  }),
);

// Move by while hosting (flow 10): the ring, moving by a typed d6, with a Steps wheel of 1 to 3 that lands in a second.
const moveByFile = resultsPath('boardturn-moveby.json');
writeFileSync(
  moveByFile,
  JSON.stringify({
    ...game,
    id: 'g_boardturn_moveby',
    title: 'Board Move by',
    rounds: [{ ...game.rounds[0], mover: { kind: 'dice', dice: 'd6' } }],
    dice: [],
    wheels: [
      {
        id: 'w_steps',
        name: 'Steps wheel',
        segments: ['1', '2', '3'].map((label, i) => ({ id: `ws${i}`, label, color: ['#e6194b', '#3cb44b', '#4363d8'][i], weight: 1 })),
        spinDurationMs: 1000,
        removeAfterLanding: false,
      },
    ],
  }),
);
const browser = await launchChromium();
const errors = [];

/**
 * A window at 1280×720 hosting the game in `from`, its board game started.
 * @param {string} name
 * @param {string} from
 */
async function host(name, from) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (Whether the check was ever on the page.)
  await ctx.addInitScript(() => {
    /** @type {any} */ (window).__goonSeen = 0;
    new MutationObserver(() => {
      if (document.querySelector('[data-goon]')) /** @type {any} */ (window).__goonSeen++;
    }).observe(document, { subtree: true, childList: true });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  page.on('dialog', (d) => (errors.push(`[${name}] dialog: ${d.message()}`), d.accept()));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, from);
  await page.getByText(/^Opened “/).waitFor();
  await editorReady(page);
  await page.getByRole('button', { name: '▶ Play' }).click();
  await startNewGame(page);
  return { ctx, page };
}

try {
  const { ctx, page } = await host('ring', ringFile);
  const banner = stageBoxIn(page).locator('.turn-banner');
  /** @param {number} n */
  const score = (n) => stageBoxIn(page).locator('.strip .card').nth(n).innerText();
  const seen = () => page.evaluate(() => /** @type {any} */ (window).__goonSeen);
  /** @param {string | RegExp} label */
  const blueIs = async (label) => {
    await mainButton(page, label).waitFor();
    return mainLabel(page);
  };
  await banner.filter({ hasText: 'Ann' }).waitFor();
  const before = await seen();

  section('The turn by three keys: D, Enter, N');
  assert((await blueIs('🎲 Roll ▶')) === '🎲 Roll ▶', 'Ann’s turn: the blue button is 🎲 Roll ▶');
  await page.keyboard.press('d');
  const move = await blueIs(/^▶ Move Ann: [1-6]$/);
  assert(true, `D rolls: the blue button is ${move}`);
  // (Past the guard's second: the roll changed the blue button, but D isn't the blue button's key.)
  await page.keyboard.press('Enter');
  const land = await blueIs(/^▶ Space [1-6]: \+\$10 ▶ next turn$/);
  assert(land.startsWith(`▶ Space ${move.slice(-1)}:`), `Enter moves her ${move.slice(-1)}: the blue button runs the space (${land})`);
  await sleep(1100);
  await page.keyboard.press('n');
  await banner.filter({ hasText: 'Bob' }).waitFor();
  assert((await score(0)).includes('$10'), 'N runs Space’s +$10 for Ann and goes on to Bob’s turn');
  assert((await blueIs('🎲 Roll ▶')) === '🎲 Roll ▶', 'Bob’s turn: 🎲 Roll ▶ again');
  const annAt = Number(move.slice(-1));

  section('N twice at once makes one step; a press just after one that changed the blue button says what it is now');
  await page.getByLabel('Steps').fill('1');
  await page.getByLabel('Steps').blur();
  await blueIs('▶ Move Bob: 1');
  // (A second past the N that ended Ann's turn: the steps typed by fill() press no key, which would end the guard.)
  await sleep(1100);
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await toastsIn(page, { hasText: 'Still moving' }).waitFor();
  assert(true, 'N, N at once: the second press, the piece still moving, says so');
  await blueIs('▶ Space 1: +$10 ▶ next turn');
  // (The second press ran nothing: the guard counts from the first, which moved him.)
  await page.keyboard.press('n');
  const guarded = await until(async () => (await toastsIn(page).allInnerTexts()).find((t) => t.startsWith('Now it’s:')), 3000).catch(() => '');
  assert(
    guarded === 'Now it’s: ▶ Space 1: +$10 ▶ next turn. Press again' && (await score(1)).includes('$0') && (await banner.innerText()).includes('Bob'),
    `N within a second of the move, the blue button changed: it only says what it is now (${guarded})`,
  );
  await page.keyboard.press('n');
  await banner.filter({ hasText: 'Ann' }).waitFor();
  assert((await score(1)).includes('$10'), 'pressed again, it goes: Bob’s +$10, Ann’s turn');

  section('Passing Start: its bonus and the landing in one press');
  await page.getByLabel('Steps').fill(String(7 - annAt + 1));
  await page.getByLabel('Steps').blur();
  await blueIs(`▶ Move Ann: ${7 - annAt + 1}`);
  await sleep(1100);
  await page.keyboard.press('Enter');
  const owes = await blueIs(/^▶ Run what Ann owes/);
  assert(owes === '▶ Run what Ann owes (2) ▶ next turn', `past Start onto Space 1: the blue button owes both (${owes})`);
  await sleep(1100);
  await page.keyboard.press('n');
  await banner.filter({ hasText: 'Bob' }).waitFor();
  assert((await score(0)).includes('$120'), `N runs Start’s +$100 and Space 1’s +$10 for Ann (${(await score(0)).replace(/\s+/g, ' ')})`);

  section('Skip beside the blue button; Enter on 🎲 Roll ▶ rolls');
  await page.getByLabel('Steps').fill('1');
  await page.getByLabel('Steps').blur();
  await blueIs('▶ Move Bob: 1');
  await sleep(1100);
  await page.keyboard.press('Enter');
  await blueIs('▶ Space 2: +$10 ▶ next turn');
  const skip = hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Space 2' });
  assert(await skip.isVisible(), 'beside the blue button: Skip Space 2');
  await skip.click();
  await banner.filter({ hasText: 'Ann' }).waitFor();
  await toastsIn(page, { hasText: 'Space 2’s actions didn’t run' }).waitFor();
  assert((await score(1)).includes('$10') && !(await score(1)).includes('$20'), 'Skip Space 2: Ann’s turn, Bob’s +$10 not given, a toast says so');
  await blueIs('🎲 Roll ▶');
  await sleep(1100);
  await page.keyboard.press('Enter');
  const rolled = await blueIs(/^▶ Move Ann: [1-6]$/);
  assert(true, `Enter on 🎲 Roll ▶ rolls, as N would (${rolled})`);
  assert((await seen()) === before && !(await goOnCheck(page).count()), 'the check never opened: a board game’s turn is the blue button');
  // Skip the turn while the dice still roll: the roll was the skipped player's, so it fills nobody's Steps box.
  await page.keyboard.press('Enter');
  await blueIs(/next turn/i);
  await sleep(1100);
  await page.keyboard.press('n');
  await banner.filter({ hasText: 'Bob' }).waitFor();
  await blueIs('🎲 Roll ▶');
  await sleep(1100);
  await page.keyboard.press('d');
  await blueIs('🎲 Rolling…');
  await hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip the turn' }).click();
  await banner.filter({ hasText: 'Ann' }).waitFor();
  await sleep(2000);
  const after = { steps: await page.getByLabel('Steps').inputValue(), blue: await mainLabel(page) };
  assert(
    after.steps === '' && after.blue === '🎲 Roll ▶',
    `Skip the turn while Bob's dice roll: Ann's Steps box stays empty, the blue button doesn't move her by his roll (${JSON.stringify(after)})`,
  );

  await ctx.close();

  section('A fork by the arrow keys, its ways lit on the stage');
  {
    const { ctx, page } = await host('fork', forkFile);
    const banner = stageBoxIn(page).locator('.turn-banner');
    /** @param {number} n */
    const score = async (n) => (await stageBoxIn(page).locator('.strip .card').nth(n).innerText()).replace(/\s+/g, ' ');
    const lit = stageBoxIn(page).locator('.space.marked');
    const forkRow = page.locator('.bh .fork');
    const toFork = async () => {
      await page.getByLabel('Steps').fill('2');
      await page.getByLabel('Steps').blur();
      await sleep(1100);
      await page.keyboard.press('Enter');
      await mainButton(page, 'Pick the way').waitFor();
    };
    await banner.filter({ hasText: 'Ann' }).waitFor();
    await toFork();
    const buttons = (await forkRow.getByRole('button').allInnerTexts()).map((t) => t.trim());
    assert(buttons.join(' · ') === '← Shop · → Again', `the fork's buttons carry their arrows (${buttons.join(' · ')})`);
    assert((await lit.count()) === 2, `its two ways glow on the stage (${await lit.count()})`);
    await page.keyboard.press('ArrowDown');
    await toastsIn(page, { hasText: 'No way lies that way' }).waitFor();
    assert(!!(await forkRow.count()), 'an arrow no way lies along says so, and the fork still waits');
    await page.keyboard.press('ArrowRight');
    await mainButton(page, '▶ Again: +$50 ▶ next turn').waitFor();
    assert((await lit.count()) === 0 && !(await forkRow.count()), '→ goes on to Again: the glow and the fork are gone, the blue button runs Again');
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Bob' }).waitFor();
    assert((await score(0)).includes('$50'), `N runs Again’s +$50 for Ann (${await score(0)})`);
    await toFork();
    await page.keyboard.press('ArrowLeft');
    await mainButton(page, '▶ Shop: +$25 ▶ next turn').waitFor();
    assert(true, '← goes on to Shop, up and to the left');
    await hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Shop' }).click();
    await banner.filter({ hasText: 'Ann' }).waitFor();

    section('A piece put on a space by hand: its buttons listed, not run');
    await mainButton(page, '🎲 Roll ▶').waitFor();
    await page.getByLabel('Send to').selectOption({ label: 'Shop' });
    const list = hostPanelIn(page).locator('[data-landing]');
    await list.filter({ hasText: 'Put on Shop' }).waitFor();
    assert(
      (await mainLabel(page)) === '🎲 Roll ▶' && (await score(0)).includes('$50') && !(await score(0)).includes('$75'),
      `📍 Send Ann to Shop: “Put on Shop” is listed by the blue button, which stays 🎲 Roll ▶, and nothing ran (${await score(0)})`,
    );
    await list.getByRole('button', { name: '+$25' }).click();
    await until(async () => (await score(0)).includes('$75'), 5000);
    assert((await mainLabel(page)) === '🎲 Roll ▶', 'its +$25 button gives Ann $25, and the blue button is still 🎲 Roll ▶');
    await ctx.close();
  }

  section('A one-space board, two ways on: Pick the way, by an arrow key too');
  {
    const { ctx, page } = await host('step', stepFile);
    await stageBoxIn(page).locator('.turn-banner').filter({ hasText: 'Ann' }).waitFor();
    await mainButton(page, 'Pick the way').waitFor();
    const ways = page.locator('.bh [data-turn-box] button.good');
    const texts = (await ways.allInnerTexts()).map((t) => t.trim());
    assert(texts.join(' · ') === '← Left · → Right', `the ways' buttons carry their arrows (${texts.join(' · ')})`);
    await page.keyboard.press('ArrowDown');
    await toastsIn(page, { hasText: 'No way lies that way' }).waitFor();
    assert((await mainLabel(page)) === 'Pick the way', 'an arrow no way lies along says so, and the turn still waits');
    await page.keyboard.press('ArrowRight');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert(true, '→ moves Ann to Right: the blue button is Next turn ▶');
    await ctx.close();
  }

  section('The finish: a banner on the stage, and the way out wears the ring');
  {
    const { ctx, page } = await host('race', raceFile);
    const banner = stageBoxIn(page).locator('.turn-banner');
    const won = stageBoxIn(page).locator('[data-race-won]');
    const out = page.locator('[data-round-nav] button.next');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    assert(!(await won.count()), 'nobody on the finish: the turn banner, no race banner');
    await page.getByLabel('Steps').fill('2');
    await page.getByLabel('Steps').blur();
    await mainButton(page, '▶ Move Ann: 2').waitFor();
    await sleep(1100);
    await page.keyboard.press('n');
    await won.waitFor();
    const look = await won.evaluate((b) => ({
      text: b.textContent?.trim(),
      bg: getComputedStyle(b).backgroundColor,
      n: b.parentElement?.querySelectorAll('.turn-banner').length,
    }));
    assert(
      look.text === '🏁 Ann wins the race' && look.bg === 'rgb(230, 25, 75)' && look.n === 1,
      `Ann on Finish: “🏁 Ann wins the race” in her colour, in the turn banner's place (${JSON.stringify(look)})`,
    );
    await until(async () => out.evaluate((b) => b.classList.contains('ring')), 'and 🏆 Results ▶ wears the ring');
    assert(true, 'and 🏆 Results ▶ wears the ring');
    await mainButton(page, 'Next turn ▶').waitFor();
    await sleep(1100);
    await page.keyboard.press('n');
    await toastsIn(page, { hasText: 'Ann has won: click 🏆 Results ▶' }).waitFor();
    assert((await banner.count()) === 1 && (await won.count()) === 1, 'N’s first press after the win runs nothing and says to click 🏆 Results ▶');
    await page.keyboard.press('Enter');
    await until(async () => (await mainLabel(page)) === '🎲 Roll ▶', 'Enter, the second press, plays on: Bob’s turn');
    assert(true, 'Enter, the second press, plays on: Bob’s turn');
    assert(
      (await won.count()) === 1 && !(await statusLineIn(page, { hasText: 'Game over' }).count()),
      'Ann still on Finish: the banner stays, and no key left the round',
    );
    await ctx.close();
  }

  section('Spaces act by themselves: D is the move, the space runs, a question waits, Ctrl+Z takes each back');
  {
    const { ctx, page } = await host('self', selfFile);
    const banner = stageBoxIn(page).locator('.turn-banner');
    /** @param {number} n */
    const score = async (n) => (await stageBoxIn(page).locator('.strip .card').nth(n).innerText()).replace(/\s+/g, ' ');
    const said = stageBoxIn(page).locator('[data-stage-said]');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    await mainButton(page, '🎲 Roll ▶').waitFor();
    await page.keyboard.press('d');
    await stageBoxIn(page).locator('[data-corner-die]').waitFor();
    const corner = await page.evaluate(() => {
      const stage = /** @type {HTMLElement} */ (document.querySelector('.stage-box'));
      const die = /** @type {HTMLElement} */ (stage.querySelector('[data-corner-die]')).getBoundingClientRect();
      // (The board's own frame: the stage box may be wider than the 16:9 stage.)
      const box = /** @type {HTMLElement} */ (stage.querySelector('.bg')).getBoundingClientRect();
      const quiz = /** @type {HTMLElement} */ (stage.querySelector('[data-space="e4"]')).getBoundingClientRect();
      const hit = document.elementFromPoint(quiz.x + quiz.width / 2, quiz.y + quiz.height / 2);
      return {
        h: Math.round((die.height / box.height) * 100),
        right: Math.round(box.right - die.right),
        top: Math.round(die.top - box.top),
        quiz: /** @type {HTMLElement | null} */ (hit?.closest('[data-space]'))?.dataset.space ?? null,
      };
    });
    assert(
      corner.h >= 18 && corner.h <= 22 && corner.right < 30 && corner.top < 60 && corner.quiz === 'e4',
      `the move's die sits in the board's top right, a fifth of its height, and Quiz beside it isn't covered (${JSON.stringify(corner)})`,
    );
    await mainButton(page, 'Next turn ▶').waitFor();
    assert((await score(0)).includes('$200'), `D: the die says 2, Ann moves onto Coin by herself and its +$200 runs (${await score(0)})`);
    assert((await said.innerText()) === 'Ann: +$200', `the stage says what Coin did (${await said.innerText()})`);
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Bob' }).waitFor();
    await page.keyboard.press('d');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert((await score(1)).includes('$200'), 'D, N is a whole turn: Bob too, onto Coin, +$200');
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    await page.keyboard.press('d');
    await mainButton(page, '▶ Start Quiz').waitFor();
    assert(
      !(await stageBoxIn(page).locator('[data-everyone], .ov').count()),
      'Ann onto Quiz: its question waits on the blue button (▶ Start Quiz), nothing put up',
    );
    await hostPanelIn(page).locator('[data-next-also]', { hasText: 'Skip Quiz' }).click();
    await banner.filter({ hasText: 'Bob' }).waitFor();
    await page.getByLabel('Steps').fill('3');
    await page.getByLabel('Steps').blur();
    await sleep(800);
    assert((await mainLabel(page)) === '▶ Move Bob: 3', 'Steps typed: the move waits for Enter');
    await page.keyboard.press('Enter');
    await until(async () => (await score(1)).includes('$400'), 'Bob onto Back: it takes him back 3, onto Coin, whose +$200 runs too');
    assert(true, 'Steps 3, Enter: Bob onto Back, back 3 onto Coin, +$200: both by themselves');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert((await said.innerText()) === 'Bob: +$200', `the stage says what the last space did (${await said.innerText()})`);
    await page.keyboard.press('Control+z');
    await mainButton(page, '▶ Coin: +$200 ▶ next turn').waitFor();
    assert((await score(1)).includes('$200') && !(await score(1)).includes('$400'), 'Ctrl+Z takes Coin’s +$200 back: it’s owed on the blue button');
    assert((await said.innerText()) === 'Bob goes back 3', `and the stage's line goes back with it: what Back did (${await said.innerText()})`);
    await sleep(1500);
    assert((await mainLabel(page)) === '▶ Coin: +$200 ▶ next turn', 'and it doesn’t run again by itself');
    await page.keyboard.press('Control+z');
    // (A move: where it lands is owed next, so no “▶ next turn”.)
    await mainButton(page, '▶ Back: Back 3 spaces').waitFor();
    assert(!(await said.count()), 'Ctrl+Z again takes the move back: Bob is on Back, its move owed, and the stage says nothing');
    // N runs Back: its move lands on Coin, whose +$200 runs by itself.
    await sleep(1100);
    await page.keyboard.press('n');
    await until(async () => (await score(1)).includes('$400'), 'N runs Back: onto Coin, whose +$200 runs by itself');
    await mainButton(page, 'Next turn ▶').waitFor();
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    // Ann (on Quiz) onto Space 6, secret: one window, the stage's line is "?".
    await page.getByLabel('Steps').fill('2');
    await page.getByLabel('Steps').press('Enter');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert(
      (await said.innerText()) === '?' && (await score(0)).includes('$210'),
      `a secret space runs by itself and the stage's line is "?" (${await said.innerText()} · ${await score(0)})`,
    );
    // Ctrl+Z takes its +$10 back, owed; Skip it: Bob's turn. The screen starts again (a reload), and Ctrl+Z of that turn
    // brings Ann's landing back, which it never saw arrive: owed on the blue button, never run by itself.
    await page.getByLabel('Steps').blur();
    await page.keyboard.press('Control+z');
    const owedNow = async () => (await mainLabel(page)).endsWith('▶ next turn');
    await until(owedNow, 'Ctrl+Z takes Space 6’s +$10 back: owed on the blue button');
    await hostPanelIn(page)
      .locator('[data-next-also]', { hasText: /^Skip (the space|Space 6)$/ })
      .click();
    await banner.filter({ hasText: 'Bob' }).waitFor();
    await sleep(500);
    await page.reload();
    await page.getByRole('button', { name: 'Resume game' }).click();
    await page.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
    await banner.filter({ hasText: 'Bob' }).waitFor();
    await page.keyboard.press('Control+z');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    // (Waited for, but not past the beat a space takes to run by itself: the assert says what came of it.)
    await until(owedNow, 3000);
    await sleep(1500);
    assert(
      (await score(0)).includes('$200') && !(await score(0)).includes('$210') && (await mainLabel(page)).endsWith('▶ next turn'),
      `reloaded, Ctrl+Z of the next turn brings Ann's landing back owed, and it doesn't run by itself (${await score(0)} · ${await mainLabel(page)})`,
    );
    assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }
  {
    section('A roll’s results and zones: the zone’s roll is the blue button, its total’s row next, Leaving ends the turn');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[zone] ${e.message}`));
    await page.goto(pathToFileURL(file).href);
    await openGameFile(page, zoneFile);
    await page.getByText(/^Opened “/).waitFor();
    await editorReady(page);
    // The editor: the Shadow Realm's roll has its row; ＋ Result… adds one after it (6 or more), Ctrl+Z takes it back.
    await page
      .locator('[data-zone-list]')
      .getByRole('button', { name: /^🌀 Shadow Realm/ })
      .click();
    const results = page.locator('[data-zone-panel] [data-roll-results]');
    await results.waitFor();
    const rowOf = (i) => results.locator(`[data-result="${i}"]`);
    assert(
      (await rowOf(0).getByLabel('Result 1: total').inputValue()) === '5' &&
        (await rowOf(0).getByLabel('Result 1: which totals').inputValue()) === 'more' &&
        (await rowOf(0).locator('[data-action]').count()) === 1,
      'the editor: the zone’s roll shows its result, 5 or more, with its own button (Send to Bonus)',
    );
    await results.locator('[data-add-result]').click();
    assert(
      (await rowOf(1).getByLabel('Result 2: total').inputValue()) === '6' &&
        (await rowOf(1).getByLabel('Result 2: which totals').inputValue()) === 'more' &&
        !(await rowOf(1).locator('[data-add-result]').count()),
      '＋ Result… adds a row after it, from the next total (6 or more), whose own roll could have no results',
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    await until(async () => (await results.locator('[data-result]').count()) === 1 || !(await results.count()), 'Ctrl+Z takes the row back');
    await page.getByRole('button', { name: '▶ Play' }).click();
    await startNewGame(page);
    const banner = stageBoxIn(page).locator('.turn-banner');
    const said = stageBoxIn(page).locator('[data-stage-said]');
    /** @param {number} n */
    const score = (n) => stageBoxIn(page).locator('.strip .card').nth(n).innerText();
    // (The next d6 comes up `v`: the page's random numbers, as the dice read them.)
    await page.evaluate(() => {
      const real = crypto.getRandomValues.bind(crypto);
      /** @type {any} */ (crypto).getRandomValues = (/** @type {any} */ a) => {
        const v = /** @type {any} */ (window).__die;
        if (!v || !(a instanceof Uint32Array) || a.length !== 1) return real(a);
        a[0] = Math.floor(((v - 0.5) / 6) * 2 ** 32);
        return a;
      };
    });
    /** @param {number} v */
    const nextDie = (v) => page.evaluate((x) => /** @type {any} */ (window.__die = x), v);
    /** @param {string} to */
    const sendTurn = (to) => page.locator('[data-turn-box]').getByLabel('Send to').selectOption(to);
    await banner.filter({ hasText: 'Ann' }).waitFor();
    await sendTurn('z:zs');
    await mainButton(page, '🎲 Roll: Shadow Realm ▶').waitFor();
    assert(
      (await mainButton(page, '🎲 Roll: Shadow Realm ▶').getAttribute('title'))?.startsWith('Roll the zone’s dice for Ann') &&
        !(await page.locator('[data-turn-box]').getByLabel('Steps').count()),
      'Ann in the Shadow Realm: the blue button is its roll (“Roll the zone’s dice for Ann”), and the move roll isn’t shown',
    );
    await nextDie(5);
    await sleep(1100);
    await page.keyboard.press('n');
    await mainButton(page, '🎲 Rolling…').waitFor();
    await mainButton(page, '▶ 5 or more: Send to Bonus').waitFor();
    assert(true, 'N rolls it: 🎲 Rolling… (greyed, nothing of the total) till they land on 5, then the blue button is its row: ▶ 5 or more: Send to Bonus');
    // (A second after the press that rolled: the key guard.)
    await sleep(1100);
    await page.keyboard.press('n');
    await mainButton(page, '🎲 Roll ▶').waitFor();
    // (The dice fade out.)
    await stageBoxIn(page).locator('.ov').waitFor({ state: 'detached', timeout: 3000 });
    assert(
      (await said.innerText()) === 'Ann rolled 5: Send to Bonus',
      `N runs it: the dice go, Ann is on Bonus and the stage says so (${await said.innerText()}); out of the zone she then rolls and moves (🎲 Roll ▶)`,
    );
    await page.keyboard.press('d');
    await mainButton(page, /^▶ Move Ann: 2$/).waitFor();
    await page.keyboard.press('Enter');
    await mainButton(page, 'Next turn ▶').waitFor();
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Bob' }).waitFor();
    // Bob into the Pit, whose Leaving ends the turn: out on a 6, his turn is played.
    await sendTurn('z:zp');
    await mainButton(page, '🎲 Roll: Pit ▶').waitFor();
    await nextDie(6);
    await page.keyboard.press('d');
    await mainButton(page, '▶ 5 or more: Send to Bonus').waitFor();
    await sleep(1600);
    await page.keyboard.press('n');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert(
      (await said.innerText()) === 'Bob rolled 6: Send to Bonus' && !(await score(1)).includes('$100'),
      `D rolls the Pit’s dice too; out on a 6, Leaving ends the turn: Next turn ▶, Bonus’s +$100 not run (${await said.innerText()} · ${await score(1)})`,
    );
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    assert(!(await said.count()), 'a new turn: the stage’s line goes');
    // No row: Next ▶ puts the dice away, the stage says the roll, the turn is over.
    await sendTurn('z:zs');
    await mainButton(page, '🎲 Roll: Shadow Realm ▶').waitFor();
    await nextDie(3);
    await page.keyboard.press('d');
    await mainButton(page, 'Next ▶').waitFor();
    await sleep(1600);
    await page.keyboard.press('n');
    await mainButton(page, 'Next turn ▶').waitFor();
    assert((await said.innerText()) === 'Ann rolled 3', `a total with no row: Next ▶, the stage says the roll (${await said.innerText()}), then Next turn ▶`);
    // Bob (on Bonus) spends Boots from his menu before his roll: 2 on, onto Start; the turn's roll is still his.
    await sleep(1100);
    await page.keyboard.press('n');
    await banner.filter({ hasText: 'Bob' }).waitFor();
    await stageBoxIn(page).locator('.strip .card').nth(1).click({ button: 'right' });
    // (Its line on his menu, “Boots ×1”, has ▶ Spend on it: HOST-UX-SPEC 4.4.)
    await page.getByRole('menuitem', { name: 'Boots ×1: ▶ Spend', exact: true }).click();
    await mainButton(page, '🎲 Roll ▶').waitFor();
    await page.keyboard.press('d');
    await mainButton(page, /^▶ Move Bob: 2$/).waitFor();
    assert(true, 'Boots’ ▶ Spend 1 on Bob’s menu moves him, then D still rolls: ▶ Move Bob: 2');
    assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }
  {
    section('Move by while hosting: other dice, your own, one space a turn, a wheel; Ctrl+Z; nothing else moves');
    const { ctx, page } = await host('moveby', moveByFile);
    const banner = stageBoxIn(page).locator('.turn-banner');
    await banner.filter({ hasText: 'Ann' }).waitFor();
    const box = hostPanelIn(page).locator('[data-move-by]');
    const moveBy = box.getByRole('combobox', { name: 'Move by' });
    const says = () => moveBy.evaluate((s) => /** @type {HTMLSelectElement} */ (s).selectedOptions[0]?.text);
    const slot = hostPanelIn(page).locator('.bh [data-step]');
    const slotSays = () => slot.innerText().then((t) => t.replace(/\s+/g, ' ').trim());
    const dice = stageBoxIn(page).locator('.die');
    const wheelUp = stageBoxIn(page).locator('.wheel');
    const undoSays = () => hostPanelIn(page).locator('.fixed').getByRole('button', { name: /Undo/ }).first().getAttribute('title');
    const pieces = () =>
      stageBoxIn(page)
        .locator('.tok.on-board')
        .evaluateAll((ts) =>
          ts.map((t) => `${t.getAttribute('data-player-id')}@${/** @type {HTMLElement} */ (t).style.left},${/** @type {HTMLElement} */ (t).style.top}`).join(),
        );
    const stageBox = () => stageBoxIn(page).evaluate((s) => JSON.stringify(s.getBoundingClientRect()));
    const stageAtFirst = await stageBox();

    assert((await says()) === '🎲 d6', `the turn box has Move by, saying 🎲 d6 (${await says()})`);
    await moveBy.selectOption('std:2d6');
    await until(async () => (await slotSays()).startsWith('🎲 Roll 2d6'));
    const told = await toastsIn(page).allInnerTexts();
    assert(
      told.some((t) => t.includes('Move by: 🎲 2d6 (was 🎲 d6)') && t.includes('tonight only')),
      `🎲 2d6: the slot says 🎲 Roll 2d6, and a toast says tonight only (${told.join(' | ')})`,
    );
    await page.keyboard.press('l');
    await logRowsIn(logIn(page)).first().waitFor();
    const lastStep = await logRowsIn(logIn(page)).first().locator('.words').innerText();
    assert(lastStep.includes('Move by: 🎲 2d6 (was 🎲 d6)'), `📜 Log's last step is the change (${lastStep})`);
    await page.keyboard.press('l');
    await logIn(page).waitFor({ state: 'detached' });

    await page.keyboard.press('d');
    await until(async () => (await dice.count()) === 2);
    assert(true, 'D rolls two dice');
    await until(async () => (await slotSays()).startsWith('▶ Move'), 6000);
    // (The roll put away for what follows: Move by puts the round's own landed roll away.)
    await moveBy.selectOption('std:d6');
    await until(async () => (await dice.count()) === 0);
    await page.getByLabel('Steps').fill('');
    await page.getByLabel('Steps').blur();

    // Your own dice: refused text stays in the box with the reason; good dice are taken; typing is never the show's keys.
    const stepsBefore = await undoSays();
    const at = await pieces();
    await moveBy.selectOption('type');
    const own = box.getByLabel('Your own dice');
    await own.waitFor();
    await own.pressSequentially('banana');
    await own.press('Enter');
    await box.locator('[role="status"]', { hasText: 'Use dice like d20 or 2d6: 1–20 dice of 2–1000 sides' }).waitFor();
    assert(
      (await slotSays()).startsWith('🎲 Roll d6') && (await undoSays()) === stepsBefore,
      '“banana” is refused, with the reason: the slot unchanged, no step',
    );
    const stageTyping = await stageBox();
    await own.fill('');
    await own.pressSequentially('3d4');
    await own.press('Enter');
    await until(async () => (await slotSays()).startsWith('🎲 Roll 3d4'));
    assert(
      (await says()) === '🎲 3d4' && (await own.count()) === 0 && (await dice.count()) === 0 && (await pieces()) === at,
      `“3d4” and Enter: 🎲 Roll 3d4, Move by says 🎲 3d4; typing it rolled nothing and moved nobody (${await says()})`,
    );
    assert(!(await hostPanelIn(page).locator('[data-host-players] [aria-pressed="true"]').count()), 'and selected nobody');

    // One space a turn, then a wheel, then back to a d6.
    await moveBy.selectOption('step');
    await until(async () => !(await slot.count()));
    const bannerStep = await banner.innerText();
    assert(
      !bannerStep.includes('🎲') && !(await page.getByLabel('Steps').count()),
      `👣 One space a turn: no slot, no Steps, no 🎲 on the banner (${bannerStep})`,
    );
    await moveBy.selectOption({ label: '🎡 Steps wheel' });
    await until(async () => (await slotSays()).startsWith('🎡 Spin'));
    assert(true, '🎡 Steps wheel: the slot says 🎡 Spin');
    await moveBy.selectOption('std:d6');
    await until(async () => (await says()) === '🎲 d6');

    // Ctrl+Z, a step at a time: each Move by back in turn, to the first.
    const back = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Control+z');
      await sleep(150);
      back.push(await says());
    }
    assert(
      back.join(' | ') === '🎡 Steps wheel | 👣 One space a turn (pick the way) | 🎲 3d4 | 🎲 d6 | 🎲 2d6 | 🎲 d6',
      `Ctrl+Z takes each back in turn, to the first (${back.join(' | ')})`,
    );

    // While the round's dice roll, Move by can't be changed.
    await page.keyboard.press('d');
    await until(async () => (await dice.count()) === 1);
    assert(await moveBy.isDisabled(), 'while the dice roll, Move by is greyed');
    await until(async () => (await moveBy.isEnabled()) && (await slotSays()).startsWith('▶ Move Ann'), 6000);
    const rolled = (await slotSays()).match(/: (\d+)/)?.[1];
    await moveBy.selectOption({ label: '🎡 Steps wheel' });
    await until(async () => (await dice.count()) === 0);
    assert((await page.getByLabel('Steps').inputValue()) === rolled, `a landed d6, then 🎡 Steps wheel: the dice go, Steps keeps ${rolled}`);
    await page.getByLabel('Steps').fill('9');
    await page.getByLabel('Steps').blur();
    await moveBy.selectOption('std:d20');
    assert((await slotSays()).startsWith('▶ Move Ann: 9'), `then 🎲 d20 with 9 typed: the slot still moves Ann 9 (${await slotSays()})`);
    await moveBy.selectOption('step');
    await until(async () => !(await page.getByLabel('Steps').count()));
    await hostPanelIn(page).locator('[data-next]').click({ button: 'right' });
    await page.getByRole('menu').getByRole('menuitem').first().waitFor();
    const menu = (await page.getByRole('menu').getByRole('menuitem').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    await page.keyboard.press('Escape');
    // (The blue button's one space is “▶ Move Ann: 1”: what's gone is the 9 typed.)
    assert(
      menu.some((t) => t.startsWith('▶ Move')) && !menu.some((t) => t.includes('Ann: 9')),
      `then one space a turn: Steps goes, and the keys no longer say the count typed (${menu.join(' | ')})`,
    );

    // A d6, then a wheel spun, then Ctrl+Z: the wheel goes with the step, and D rolls the d6 again.
    await moveBy.selectOption('std:d6');
    await until(async () => (await says()) === '🎲 d6');
    await moveBy.selectOption({ label: '🎡 Steps wheel' });
    await until(async () => (await says()) === '🎡 Steps wheel');
    await page.keyboard.press('w');
    await wheelUp.first().waitFor();
    await until(async () => (await slotSays()).startsWith('▶ Move Ann'), 6000);
    await page.keyboard.press('Control+z');
    await until(async () => (await says()) === '🎲 d6');
    assert(
      await until(async () => !(await wheelUp.count()), 3000),
      `Ctrl+Z after the wheel landed: back to 🎲 d6, and the wheel is gone from the stage (${await wheelUp.count()})`,
    );
    await page.keyboard.press('d');
    await until(async () => (await dice.count()) === 1);
    const waits = await toastsIn(page).allInnerTexts();
    assert(!waits.some((t) => t.includes('away first')), `and D rolls the d6, nothing waiting on a wheel (${waits.join(' | ')})`);
    await until(async () => (await slotSays()).startsWith('▶ Move Ann'), 6000);

    // The select focused: Enter and → are its, not the show's.
    const still = await pieces();
    await moveBy.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await sleep(600);
    assert((await pieces()) === still, 'with Move by focused, Enter and → move nobody');

    // Shift+D opens Move by (focused, its list open) and rolls nothing; D still rolls. An arrow then is the list's, not a
    // Move by change nor the show's.
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
    await moveBy.selectOption('std:d6');
    await until(async () => (await says()) === '🎲 d6');
    const rolling = stageBoxIn(page).locator('.die.rolling');
    const focused = () => moveBy.evaluate((e) => e === document.activeElement);
    // Shift+D, then Enter on the option it already shows: nothing changes, and the keys are the show's again (D rolls).
    const undoBefore = await undoSays();
    await page.keyboard.press('Shift+D');
    await until(focused);
    await sleep(300);
    await page.keyboard.press('Enter');
    assert(await until(async () => !(await focused()), 2000), 'Shift+D, Enter on 🎲 d6 as it is: Move by is left, the keys are the show’s');
    assert((await says()) === '🎲 d6' && (await undoSays()) === undoBefore, `and nothing changed (${await says()})`);
    await page.keyboard.press('d');
    assert(await until(async () => (await rolling.count()) > 0, 2000), 'then D rolls');
    await until(async () => (await slotSays()).startsWith('▶ Move Ann'), 6000);

    const undoWas = await undoSays();
    await page.keyboard.press('Shift+D');
    await until(() => moveBy.evaluate((e) => e === document.activeElement));
    await sleep(400);
    assert(!(await rolling.count()), 'Shift+D focuses Move by, and rolls nothing');
    await page.keyboard.press('ArrowDown');
    await sleep(300);
    const afterArrow = [await says(), await undoSays()];
    await page.keyboard.press('Escape');
    assert(afterArrow[0] === '🎲 d6' && afterArrow[1] === undoWas, `with its list open, ↓ changes nothing until Enter (${afterArrow.join(' · ')})`);
    // (Esc closes the list; on the select, its list closed, Esc hands the keys back to the show.)
    await moveBy.focus();
    await page.keyboard.press('Escape');
    assert(await until(async () => !(await focused()), 2000), 'Esc on Move by, its list closed, leaves it: the keys are the show’s again');
    await sleep(200);
    await page.keyboard.press('d');
    await until(async () => (await rolling.count()) > 0);
    assert(true, 'D still rolls');
    await until(async () => (await slotSays()).startsWith('▶ Move Ann'), 6000);
    // The controls hidden (H, one window): Shift+D shows them, and focuses Move by.
    await page.keyboard.press('h');
    await until(async () => !(await moveBy.isVisible()));
    await page.keyboard.press('Shift+D');
    await until(async () => (await moveBy.isVisible()) && (await moveBy.evaluate((e) => e === document.activeElement)));
    assert(true, 'with the controls hidden (H), Shift+D shows them and focuses Move by');
    await page.keyboard.press('Escape');
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
    // The stage's menu has 🎲 Move by…, which does the same.
    await hostPanelIn(page).locator('[data-next]').click({ button: 'right' });
    const menuMoveBy = page.getByRole('menu').getByRole('menuitem', { name: /🎲 Move by…/ });
    await menuMoveBy.waitFor();
    await menuMoveBy.click();
    await until(() => moveBy.evaluate((e) => e === document.activeElement));
    assert(true, 'the stage’s menu has 🎲 Move by… (Shift+D), and it focuses Move by');
    await page.keyboard.press('Escape');
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());

    // The 📜 Log over the panel (one window): Shift+D doesn't open Move by unseen under it.
    await page.keyboard.press('l');
    await logIn(page).waitFor();
    await page.keyboard.press('Shift+D');
    await sleep(400);
    assert(
      !(await focused()) && !(await moveBy.evaluate((e) => e.matches(':open'))),
      'with the 📜 Log open, Shift+D leaves Move by alone: not focused, its list not opened',
    );
    await page.keyboard.press('l');
    await logIn(page).waitFor({ state: 'detached' });

    // A side spin of the Steps wheel, then Ctrl+Z back to moving by it: the spin goes, it isn't made the move.
    await moveBy.selectOption({ label: '🎡 Steps wheel' });
    await until(async () => (await says()) === '🎡 Steps wheel');
    await moveBy.selectOption('std:d6');
    await until(async () => (await says()) === '🎲 d6');
    await page.keyboard.press('w');
    await wheelUp.first().waitFor();
    await page.keyboard.press('w');
    await sleep(1500);
    assert(!!(await wheelUp.count()), 'W: the Steps wheel spins, as a side wheel');
    await page.keyboard.press('Control+z');
    await until(async () => (await says()) === '🎡 Steps wheel');
    assert(
      await until(async () => !(await wheelUp.count()), 3000),
      `Ctrl+Z back to 🎡 Steps wheel: the side spin goes from the stage, not made the move (${await slotSays()})`,
    );
    await page.keyboard.press('Control+y');
    await until(async () => (await says()) === '🎲 d6');

    const stageAfter = await stageBox();
    assert(stageAtFirst === stageTyping && stageTyping === stageAfter, `the stage keeps its size (${stageAtFirst} · ${stageTyping} · ${stageAfter})`);
    assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('boardturn: all passed');
} catch (e) {
  await failureShots('boardturn', browser);
  throw e;
} finally {
  await browser.close();
}
