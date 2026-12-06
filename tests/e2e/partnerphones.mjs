// @ts-check
// 🤝 A partner clue with phone buzzers, end to end (docs/PARTNER-CLUES-SPEC.md §8.2, §12.3, §13.5, §14.9, §19.4): the
// built app hosts a game against the real buzzer room (buzzer/ under `wrangler dev`, local), which takes cards and card
// files. Nobody buzzes: every phone's button greys, with who plays which part as its big line (the picker's, then the
// guesser's, say what's theirs). Nothing of the card reaches the room or a phone until the host sends it: from the tile
// opening through Show question the host's state holds no card and nothing is uploaded; ⇡ Get it ready uploads the
// card's picture with no phone getting it; then 📤 Send and start gives exactly that card to exactly the describer's
// phone, its picture as the room's file. There it waits behind Tap to see; tapped, it shows its words and its picture,
// and the host's panel says ✓ seen. The tile closing takes it away. The guesser's typed guess is in the ✍ answers box
// inside the 🤝 box: their row while they type, then 📨; in this one window the words are absent at ✔ Got it, show once
// the answer is up and go again when it's hidden. A second partner clue's guesser with no phone has a row too, and the
// count says they answer out loud. Needs `npm ci` in buzzer/.
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  appFile,
  assert,
  boxHasAction,
  failureShots,
  hostPanelIn,
  launchChromium,
  playWithPlayers,
  png,
  resultsPath,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
  statusLineIn,
  toastsIn,
  untilWith,
} from './helpers.mjs';

const file = appFile();
const buzzer = await startBuzzer('buzzer-partner-');
const { base } = buzzer;

let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
/**
 * The phone's status line comes to say `text`: on its button (the big line while nobody buzzes, the small one under the
 * player's name or under this player's own result otherwise), or over the card that took the button's place (either
 * line there too).
 */
const says = (p, text) =>
  p
    .waitForFunction(
      (t) =>
        ['buzz-big', 'buzz-small', 'card-status-big', 'card-status-small'].some(
          (id) => document.getElementById(id)?.textContent === t && !!document.getElementById(id)?.getClientRects().length,
        ),
      text,
      { timeout: 8000 },
    )
    .then(
      () => true,
      () => false,
    );
/** Waits (up to 8 s) until pred() holds; false if it never does. */
const until = untilWith({ timeout: 8_000 });
const PIC = 'kzv-ogre-pic.png';

try {
  browser = await launchChromium();

  // ---------- The host: Category 1 $400 a partner clue with a card, 3 players, a room ----------
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const host = watch(await ctx.newPage(), 'host');
  // Everything the host tells the room, and every card file it uploads.
  const states = [];
  const uploads = [];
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
  host.on('request', (r) => r.method() === 'POST' && /\/files$/.test(new URL(r.url()).pathname) && uploads.push(r.url()));
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);
  await host.locator('[data-tile="0,1"]').click();
  const dialog = host.getByRole('dialog', { name: 'Edit clue' });
  await dialog.locator('select').first().selectOption('partner');
  await dialog.locator('[data-field="q"]').fill('Describe this movie quietly-qq');
  await dialog.locator('[data-field="a"]').fill('Shrek');
  await dialog.locator('[data-field="card"]').fill('Card-only-zz words');
  // (Under ▸ More rules, folded at first.)
  await dialog.locator('[data-more-rules]').click();
  await dialog.getByLabel('The guesser types their guess on their phone').check();
  // A picture from this computer on the card.
  await dialog.getByRole('tab', { name: '🤫 Card 1' }).click();
  await dialog.getByRole('button', { name: '🖼️ Picture', exact: true }).click();
  const [chooser] = await Promise.all([
    host.waitForEvent('filechooser'),
    host.getByRole('dialog', { name: 'Choose image' }).getByRole('button', { name: '⬆ Upload image file…' }).click(),
  ]);
  await chooser.setFiles({ name: PIC, mimeType: 'image/png', buffer: png(200, 60, 20, 640, 480) });
  await dialog.locator('.slide .el img').first().waitFor();
  await dialog.getByRole('button', { name: '📱 On their phone' }).click();
  const preview = dialog.getByRole('complementary', { name: 'Card on their phone' });
  const previewText = await preview.innerText();
  await host.screenshot({ path: resultsPath('partner-phone-preview.png') });
  assert(
    previewText.includes('Card-only-zz words') && (await preview.locator('img').count()) === 1,
    'the card tab’s 📱 preview shows the card as a phone gets it: its words, then its picture',
  );
  // Beside the slide editor, never over its toolbar or its Layers' buttons.
  const [pBox, seBox] = [await preview.boundingBox(), await dialog.locator('.se').boundingBox()];
  assert(
    pBox.x >= seBox.x + seBox.width - 1,
    `the preview sits beside the slide editor, not over it (preview at x ${Math.round(pBox.x)}, the editor ends at ${Math.round(seBox.x + seBox.width)})`,
  );
  await host.getByRole('button', { name: 'Done' }).click();
  // A second partner clue (Category 2 for $400), its card in words, its guesser typing: played by Player 3, who has no phone here.
  await host.locator('[data-tile="1,1"]').click();
  await dialog.locator('select').first().selectOption('partner');
  await dialog.locator('[data-field="q"]').fill('Describe this animal');
  await dialog.locator('[data-field="a"]').fill('Cat');
  await dialog.locator('[data-field="card"]').fill('Second card words');
  // (▸ More rules is left open on this computer now.)
  const more = dialog.locator('[data-more-rules]');
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  await dialog.getByLabel('The guesser types their guess on their phone').check();
  await host.getByRole('button', { name: 'Done' }).click();
  await playWithPlayers(host, 3);
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  const code = await startRoomOn(card);
  /** What each phone heard from the room. */
  const heard = {};
  const join = async (name, seat) => {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const p = watch(await ctx2.newPage(), name);
    heard[name] = [];
    p.on('websocket', (ws) => ws.on('framereceived', (f) => heard[name].push(String(f.payload))));
    await p.goto(`${base}/${code}`);
    await p.getByRole('heading', { name: 'Tap your name' }).waitFor();
    await p.getByRole('button', { name: seat }).click();
    await p.locator('#me').getByText(seat).waitFor();
    return p;
  };
  const ann = await join('ann', 'Player 1');
  const bob = await join('bob', 'Player 2');
  // Start with a player's phone not in the room asks first, naming them; Not yet leaves things as they are.
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  const ask = host.locator('.actions [data-start-ask]');
  await ask.waitFor();
  assert(
    (await ask.innerText()).includes('Player 3 hasn’t joined on their phone. Start anyway?') &&
      (await ask.getByRole('button', { name: 'Start anyway' }).count()) === 1,
    `Start with Player 3's phone not in the room asks first: “Player 3 hasn’t joined on their phone. Start anyway?” (${await ask.innerText()})`,
  );
  await ask.getByRole('button', { name: 'Not yet' }).click();
  await ask.waitFor({ state: 'detached' });
  assert((await host.locator('main.play').count()) === 0, 'Not yet: the game hasn’t started');
  await startNewGame(host);
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await host.keyboard.press('p');
  await host.keyboard.press('1');

  /** Nothing of the card has reached the room or a phone, and nothing went up. */
  const nothingSent = (when) => {
    const all = JSON.stringify(states);
    const phones = JSON.stringify(heard);
    assert(
      !all.includes('"cards"') && !all.includes('Card-only-zz') && !phones.includes('Card-only-zz') && !uploads.length,
      `${when}: no card in the room’s state or on a phone, and no file uploaded`,
    );
  };

  // ---------- PARTNER UP! ----------
  // (The room takes cards, so its phones get the spec's lines for it, greyed: the status line is the button's big line.)
  await stageBoxIn(host).locator('.tile[aria-label^="Category 1 for $400"]').click();
  await stageBoxIn(host).locator('[data-partner-up]').waitFor();
  assert(await says(ann, '🤝 Your partner clue!'), 'the picker’s phone: “🤝 Your partner clue!”');
  assert(await says(bob, '🤝 Partner clue'), 'the others: “🤝 Partner clue”');
  assert(
    (await bob.locator('#buzz-big').innerText()) === '🤝 Partner clue' &&
      (await bob.locator('#buzz-small').innerText()) === 'Player 1 needs a partner…' &&
      (await bob.locator('#buzz').getAttribute('aria-disabled')) === 'true',
    'every phone’s button greyed and disabled, the small line under it',
  );
  const last = () => states.at(-1);
  assert(
    last()?.status?.off === true && last().status.sub === 'Player 1 needs a partner…' && last().status.seatsSub === 'Your partner is being picked…',
    'every phone greyed (off), with the small lines under them',
  );
  assert((await stageBoxIn(host).locator('.join-badge').count()) === 0, 'no join code over PARTNER UP! (nobody buzzes)');
  const panel = host.locator('[data-partner-panel]');
  // The card's details fold into one quiet line; it opens by itself when there's something to see first (the partner
  // has no phone here), and on a click.
  const fold = panel.locator('[data-partner-cards-fold]');
  const folded = async () => ({ open: await fold.evaluate((d) => d.open), says: (await fold.locator('summary').innerText()).trim() });
  let f = await folded();
  assert(!f.open && f.says === '🤫 1 card · 📱 phones get it when you send', `PARTNER UP!: the card's details fold into one line (${f.says})`);
  await host.keyboard.press('3');
  await host.waitForFunction(() => /** @type {HTMLDetailsElement | null} */ (document.querySelector('[data-partner-cards-fold]'))?.open);
  f = await folded();
  assert(
    f.says === '🤫 1 card · 📵 Player 3 has no phone here: you’ll copy theirs',
    `Player 3 the partner, with no phone here: it opens by itself and says so (${f.says})`,
  );
  await host.screenshot({ path: resultsPath('partner-phones-up.png') });
  nothingSent('the tile open');
  await host.keyboard.press('2');
  assert(
    (await says(ann, '🤝 You two play this one!')) && (await says(bob, '🤝 You two play this one!')),
    'paired: both phones say “🤝 You two play this one!”',
  );
  f = await folded();
  assert(f.open && f.says === '🤫 1 card · 📱 phones get it when you send', `Player 2 instead: it stays open, its line back to how the card goes (${f.says})`);
  assert(
    (await panel.locator('[data-partner-files]').innerText()).includes('1 picture goes up when you send its card'),
    'it counts the card’s picture that goes up when its card is sent (never names it)',
  );
  assert((await panel.locator('[data-partner-readiness]').innerText()).includes('📱 Player 2: phone here'), 'the readiness line: “📱 Player 2: phone here”');
  nothingSent('paired');
  // Before the question shows, no phone gets its words (nor a ✍ box), though the guesser types their guess later.
  for (const [p, name] of [
    [ann, 'the picker'],
    [bob, 'the partner'],
  ]) {
    const words = await p.locator('body').innerText();
    assert(
      !words.includes('quietly-qq') && !words.includes('Card-only-zz') && !(await p.getByLabel(/Your answer/).isVisible()),
      `before the question, ${name}’s phone has no question words, no card and no ✍ box`,
    );
  }

  // ---------- The question ----------
  await host.keyboard.press('Enter');
  await stageBoxIn(host).locator('[data-partner-badge]').waitFor();
  assert(await says(bob, '🤝 Player 2 describes → Player 1 guesses'), 'the describer’s phone: who plays which part');
  assert(
    last()?.status?.seatsText === '🎯 You’re guessing!' && last().status.seatsSub === 'Player 2 is describing: type your guess',
    'the guesser’s lines: “🎯 You’re guessing!” · “Player 2 is describing: type your guess”',
  );
  assert(
    (await hostPanelIn(host).locator('[data-next]').innerText()).includes('👁 Reveal answer') && (await boxHasAction(panel, '📤 Send and start')) === '',
    'the blue button: 👁 Reveal answer; 📤 Send and start (Enter) is the 🤝 box’s, at its foot',
  );
  await sleep(300);
  nothingSent('the question up');
  // A tap does nothing: nobody buzzes on a partner clue. (The greyed button is disabled to a screen reader too, so
  // Playwright taps it only when made to.)
  await bob.locator('#buzz').tap({ force: true });
  await sleep(600);
  assert(
    (await statusLineIn(host).innerText()).includes('hand out the cards') &&
      (await stageBoxIn(host)
        .getByText(/is answering/)
        .count()) === 0,
    'a tap on a phone does nothing (nobody is answering)',
  );
  // The guesser types their guess (from the question on): their phone only.
  await ann.getByLabel(/Your answer/).waitFor();
  assert(!(await bob.getByLabel(/Your answer/).isVisible()), 'the guesser’s phone has a ✍ box for their guess, the describer’s none');
  // The host reads it in the ✍ answers box, inside the 🤝 box: the guesser's row while they type.
  const guessBox = panel.locator('[data-partner-answers]');
  const guessIn = guessBox.locator('[data-answer-in]', { hasText: 'Player 1' });
  await guessIn.waitFor();
  assert(
    (await guessIn.getAttribute('title')) === 'Waiting…' &&
      (await guessIn.innerText()).trim().endsWith('…') &&
      (await guessBox.getByText('✍ Guesser', { exact: true }).count()) === 1 &&
      (await guessBox.locator('[role="status"]').innerText()).startsWith('0 of 1 phone answered'),
    `the guesser still typing has their row in the ✍ Guesser box (…), counted (${await guessBox.innerText()})`,
  );
  await ann.getByLabel(/Your answer/).fill('Shrek-ish');
  await ann.getByRole('button', { name: 'Send answer' }).click();
  await ann.locator('#answer-state').getByText('📨 Sent').waitFor();
  await guessBox.locator('[data-answer-in]', { hasText: 'Player 1 📨' }).waitFor();
  assert(
    !(await panel.innerText()).includes('Shrek-ish') && (await guessBox.locator('[role="status"]').innerText()).startsWith('1 of 1 phone answered'),
    'the host hears the guess: in one window, that it came (📨), never the words before the answer is up',
  );
  assert(!(await bob.locator('body').innerText()).includes('Card-only-zz'), 'the describer’s phone has no card yet');

  // ---------- ⇡ Get it ready: the picture goes up, and no phone gets anything ----------
  await panel.getByRole('button', { name: '⇡ Get it ready now' }).click();
  assert(await until(() => uploads.length === 1), 'the picture goes up to the buzzer room (one upload)');
  assert(
    await until(async () => (await panel.locator('[data-partner-files]').innerText()).includes('ready in the buzzer room')),
    'the panel says it’s ready, counted (never named)',
  );
  await sleep(300);
  assert(
    !JSON.stringify(states).includes('"cards"') && !JSON.stringify(heard).includes('Card-only-zz'),
    'got ready: still no card in the room’s state, nor on a phone',
  );

  // ---------- 📤 Send and start (Enter, a moment after the question), and a double Enter that judges nothing ----------
  await sleep(1100);
  await host.keyboard.press('Enter');
  await host.keyboard.press('Enter');
  await stageBoxIn(host).locator('.timer').waitFor();
  await toastsIn(host, { hasText: 'The cards just went out: press Enter again to give ✔ Got it' }).waitFor();
  assert(
    (await panel.locator('[data-judged]').count()) === 0,
    'a double Enter on 📤 Send and start sends the cards and starts the clock, and its second Enter judges nothing (it says so)',
  );
  assert(
    await until(() => last()?.cards?.length === 1 && last().cards[0].media?.[0]?.file),
    'the room’s state now holds the card, its picture as the room’s file',
  );
  const sent = last().cards[0];
  assert(
    sent.to.length === 1 && sent.to[0].seat === last().seats[1].id && sent.text === 'Card-only-zz words' && sent.role === 'Describer' && /^pc:/.test(sent.id),
    'exactly one card, to exactly the describer’s seat: its words and part, under its send’s id',
  );
  assert(!JSON.stringify(sent).includes(PIC), 'the picture’s file name never goes to the room');
  assert(uploads.length === 1, 'and nothing was uploaded again');
  assert(await until(() => heard.bob.some((m) => m.includes('Card-only-zz'))), 'the describer’s phone gets the card');
  const view = JSON.parse(heard.bob.filter((m) => m.includes('Card-only-zz')).at(-1)).view;
  assert(
    view.cards.list[0].media[0].file === sent.media[0].file && !('to' in view.cards.list[0]),
    'with its picture as a file to fetch, and never who else it went to',
  );
  assert(!JSON.stringify(heard.ann).includes('Card-only-zz'), 'the guesser’s phone never gets it');
  assert((await panel.locator('[data-card="1"] [data-card-state]').innerText()).includes('sent'), 'its row says it’s sent');
  await host.screenshot({ path: resultsPath('partner-phones-sent.png') });
  // On the describer's phone: in the button's place, behind Tap to see.
  const cover = bob.getByRole('button', { name: 'Tap to see' });
  await cover.waitFor();
  assert(
    (await bob.locator('#buzz').isHidden()) && !(await bob.getByText('Card-only-zz words').isVisible()),
    'the describer’s phone shows the card in the button’s place, covered',
  );
  await cover.tap();
  await bob.getByText('Card-only-zz words').waitFor();
  const pic = bob.locator('.card img');
  await bob.waitForFunction(() => {
    const img = /** @type {HTMLImageElement | null} */ (document.querySelector('.card img'));
    return !!img && img.src.startsWith('blob:') && img.complete && img.naturalWidth === 640;
  });
  assert(
    (await pic.getAttribute('alt')) === 'Picture' && !(await bob.locator('body').innerText()).includes(PIC),
    'tapped: its words and its picture, fetched from the room (never its file name)',
  );
  await bob.screenshot({ path: resultsPath('partner-phones-card.png') });
  assert(await until(async () => (await panel.locator('[data-card="1"] [data-card-state]').innerText()).includes('✓ seen')), 'the host’s row says ✓ seen');
  assert(
    !(await ann.locator('.card').count()) && (await ann.getByLabel(/Your answer/).isVisible()),
    'the guesser’s phone has no card, only its box for the guess',
  );
  await sleep(1100);
  await host.keyboard.press('Enter');
  assert(
    (await says(bob, '✔ Got it! Player 2 +$400 · Player 1 +$200')) &&
      last()?.status?.text === '✔ Got it! Player 2 +$400 · Player 1 +$200' &&
      !last().status.seats,
    'judged: every phone says “✔ Got it! Player 2 +$400 · Player 1 +$200”',
  );
  // Each of the two has their own result too, over it (or over the guess): how the pair did, with their own share.
  assert(
    (await says(bob, '✔ Got it! +\u2060$400')) &&
      (await bob.locator('#card-status.right').count()) === 1 &&
      (await says(ann, '✔ Got it! +\u2060$200')) &&
      (await says(ann, 'Your guess: “Shrek-ish”')),
    'and each one’s own, in green: “✔ Got it! +$400” on the describer’s phone (over its card), “✔ Got it! +$200” over the guess',
  );
  assert(last()?.cards?.length === 1 && last().answers?.open === false, 'the card stays out after judging, and the guess box is locked');
  assert(
    !(await panel.innerText()).includes('Shrek-ish') &&
      (await guessBox.locator('[data-answer-in]', { hasText: 'Player 1' }).count()) === 1 &&
      !(await guessBox.locator('[role="status"]').innerText()).includes('locked'),
    'at ✔ Got it, the answer not up: still no words in the ✍ box (one window), and its head never says “locked”',
  );
  await host.keyboard.press('r');
  assert(await says(bob, '🤝 Player 2 described → Player 1 guessed'), 'the answer up: “🤝 Player 2 described → Player 1 guessed”');
  const guessRow = guessBox.locator('[data-answer-row]', { hasText: 'Player 1' });
  await guessRow.waitFor();
  assert((await guessRow.innerText()).includes('“Shrek-ish”'), 'and the guess shows in the ✍ box once the answer is up');
  // Whole: not capped to the one row's height it had while hidden (the 🤝 box scrolls instead), the lone row as wide as the box.
  const guessFit = await guessRow.evaluate((li) => {
    const ul = /** @type {HTMLElement} */ (li.parentElement);
    return {
      cap: ul.style.maxHeight,
      scroll: ul.scrollHeight,
      client: ul.clientHeight,
      li: Math.round(li.getBoundingClientRect().width),
      ul: Math.round(ul.clientWidth),
    };
  });
  assert(
    guessFit.cap === '' && guessFit.scroll <= guessFit.client && guessFit.li >= guessFit.ul - 1,
    `a lone guesser's guess shows whole, its row the box's width (${JSON.stringify(guessFit)})`,
  );
  // 🙈 Hide answer (R): the words go again, the row back to who is in.
  await host.keyboard.press('r');
  await guessBox.locator('[data-answer-in]', { hasText: 'Player 1 📨' }).waitFor();
  assert(
    !(await panel.innerText()).includes('Shrek-ish') && !(await guessBox.locator('[role="status"]').innerText()).includes('locked'),
    'the answer hidden again: the guess’s words are gone from the panel, and nothing says “locked”',
  );
  await host.keyboard.press('r');
  await guessRow.waitFor();
  await host.keyboard.press('Escape');
  assert(
    (await says(ann, 'Your pick!')) && (await says(ann, 'Tell the host which clue')),
    'back on the board, the phones are as before (the picker’s: “Your pick!”, what to do under it)',
  );
  assert(await until(() => !('cards' in (last() ?? {}))), 'and the room’s state has no card any more');
  assert(
    await until(async () => !(await bob.locator('.card').count()) && (await bob.locator('#buzz').isVisible())),
    'and the describer’s phone drops it, its button back',
  );

  // ---------- A guesser with no phone: their row in the ✍ box, counted as answering out loud ----------
  // (Player 3 picks Category 2's partner clue, Player 1 the partner who describes: Player 3 guesses.)
  await host.keyboard.press('p');
  await host.keyboard.press('3');
  await stageBoxIn(host).locator('.tile[aria-label^="Category 2 for $400"]').click();
  await stageBoxIn(host).locator('[data-partner-up]').waitFor();
  await host.keyboard.press('1');
  await sleep(300);
  await host.keyboard.press('Enter');
  await stageBoxIn(host).locator('[data-partner-badge]').waitFor();
  const noPhone = guessBox.locator('[data-answer-in]', { hasText: 'Player 3' });
  await noPhone.waitFor();
  assert(
    (await noPhone.getAttribute('title')) === 'No phone connected' &&
      (await guessBox.locator('[role="status"]').innerText()).startsWith('No phones here · Player 3 answers out loud') &&
      (await guessBox.locator('[data-player-id]').count()) === 1,
    `a guesser with no phone has their row (“No phone connected”), and the count says they answer out loud (${await guessBox.innerText()})`,
  );

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Partner clue phones E2E passed.');
} catch (e) {
  await failureShots('partnerphones', browser);
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  buzzer.stop();
}
