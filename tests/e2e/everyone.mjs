// @ts-check
// ✍ Everyone answers: a clue where every player types an answer on their phone, against the real buzzer room (buzzer/
// under `wrangler dev`). Only the host sees the answers; the stream sees who has answered (in a single window the host
// panel too, until the answer is up); showing the answer locks them; the host marks each ✔ / ✘. Then, with an audience
// window, a second ✍ clue: the host judges while answers are still open (a judged answer is locked on its phone; Ctrl+Z
// opens it again, and once it's changed ↷ Redo doesn't bring the mark back), and a ✔ leaves the others' countdown going. Then a third, with multiple choice: phones tap one, the host sees each pick and
// how many picked each (in one window only once the answer is up), the stream shows the choices under the question (the
// right one lit with the answer), and ✔ Judge all marks everyone in one step (the first right one picks next), its
// score pops above the choices. Last, a 🔁 Rematch in the same room keeps the phones' 📱 on stream. (In the editor
// first: a ✍ tile with an empty choice says so on the board, and Take the choices off leaves the keys on ＋ Multiple choice;
// the first ✍ clue has a 🎁 reward, 🎟 +1, which its right answer's phone says with the result.)
// Needs `npm ci` in buzzer/.
import { pathToFileURL } from 'node:url';
import {
  appFile,
  addClassicRounds,
  checkItem,
  goOnCheck,
  playWithPlayers,
  quick,
  startRoomOn,
  leaveAnswer,
  failureShots,
  assert,
  launchChromium,
  startBuzzer,
  sleep,
  until,
  awardRowIn,
  boardIn,
  boardTilesIn,
  hostPanelIn,
  stageBoxIn,
  statusLineIn,
  toastsIn,
  giveButtonIn,
  openGameFile,
  stored,
} from './helpers.mjs';

const file = appFile();
const buzzer = await startBuzzer('buzzer-answers-');
const { base } = buzzer;

let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => d.accept());
  return p;
};
try {
  browser = await launchChromium();

  const hostCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await hostCtx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  const host = watch(await hostCtx.newPage(), 'host');
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);

  // ---------- The editor: the first clue is a ✍ one ----------
  await host.locator('.tile').first().click();
  const editor = host.getByRole('dialog', { name: 'Edit clue' });
  await editor.locator('[data-field="q"]').fill('Name a dog breed');
  // (Its host notes: in one window they wait for the answer, as the Final's do.)
  // (A long one: held, its 🫣 Peek mustn't push the status line onto a second line.)
  await editor
    .locator('[data-field="notes"]')
    .fill(
      'Any breed counts, mixed breeds too, and a breed’s nickname (a Frenchie, a Doxie, a Lab), but not a made-up one: if they name a cross like a Labradoodle or a Cockapoo, take it, and if two players name the same breed, both are right.',
    );
  await editor.getByLabel(/Everyone answers/).check();
  await editor.getByRole('button', { name: /Done/ }).click();
  // (And the next one along, for the audience window's part.)
  await host.locator('.tile').nth(1).click();
  await editor.locator('[data-field="q"]').fill('Name a cat breed');
  await editor.getByLabel(/Everyone answers/).check();
  await editor.getByRole('button', { name: /Done/ }).click();
  // (And a third, with multiple choice: B is right.)
  await host.locator('.tile').nth(2).click();
  await editor.locator('[data-field="q"]').fill('The capital of Sweden?');
  await editor.getByLabel(/Everyone answers/).check();
  await editor.getByRole('button', { name: '＋ Multiple choice' }).click();
  await host.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Choice A');
  // The board marks the tile while a choice is empty, as the checklist warns of it.
  const tile3 = host.locator('.tile').nth(2);
  assert(
    (await tile3.locator('.missing', { hasText: 'Empty choice' }).count()) === 1 && (await tile3.getAttribute('aria-label')).endsWith(', empty choice'),
    'with a choice still empty, its tile on the board says “Empty choice”',
  );
  // (A choice's words box, not its row: the row is a group of the same name, for its keys and menu.)
  const choiceBox = (l) => editor.getByRole('textbox', { name: `Choice ${l}`, exact: true });
  for (const [l, words] of [
    ['A', 'Paris'],
    ['B', 'Stockholm'],
    ['C', 'Oslo'],
    ['D', 'Bern'],
  ])
    await choiceBox(l).fill(words);
  await tile3.getByText('Empty choice').waitFor({ state: 'detached' });
  // Take the choices off by keyboard: the keys go to ＋ Multiple choice (not the header's Next ▶), with words gone a
  // note says so (as deleting a card does), and Ctrl+Z puts them back.
  await editor.getByRole('button', { name: 'Take the choices off' }).focus();
  await host.keyboard.press('Enter');
  await host.waitForFunction(() => document.activeElement?.textContent?.trim() === '＋ Multiple choice');
  await toastsIn(host, { hasText: /^Took the choices off .+ \$200/ }).waitFor();
  await host.keyboard.press('Control+z');
  await choiceBox('D').waitFor();
  assert(
    (await choiceBox('D').inputValue()) === 'Bern',
    'Take the choices off: the keys land on ＋ Multiple choice, a note says so, and Ctrl+Z puts them back',
  );
  await editor.locator('[data-choice-row]').nth(1).getByRole('button', { name: 'Mark right' }).click();
  await editor.locator('[data-choice-row]').nth(1).locator('button[aria-pressed="true"]').waitFor();
  const choiceUndo = await host.locator('.editor > header button[aria-label="Undo (Ctrl+Z)"]').getAttribute('title');
  assert(
    /^Undo: Marked B right on .+ \$200 \(Ctrl\+Z\)$/.test(choiceUndo),
    `＋ Multiple choice gives a ✍ clue A to D, and ✔ Right on B is a step of its own (${choiceUndo})`,
  );
  await editor.getByRole('button', { name: /Done/ }).click();
  // (The dog-breed clue gives a 🎁 reward, 🎟 +1 on the plates: the game as the editor saved it, with Tickets and the
  // reward on that clue, opened from a file.)
  /** @type {any} */
  let draft = null;
  await until(
    async () => {
      draft = await stored(host, 'editorDraft');
      // (Saved up to the last change: B marked right on the third clue.)
      return !!draft?.rounds?.[0]?.categories?.some((/** @type {any} */ c) =>
        c.clues.some((/** @type {any} */ cl) => cl.choices?.some((/** @type {any} */ x) => x.text === 'Stockholm' && x.right)),
      );
    },
    { timeout: 10_000, every: 100, what: 'the editor’s draft with all three ✍ clues' },
  );
  draft.statFields = [{ id: 'f_tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true }];
  const dogClue = draft.rounds[0].categories
    .flatMap((/** @type {any} */ c) => c.clues)
    .find((/** @type {any} */ cl) => JSON.stringify(cl).includes('Name a dog breed'));
  dogClue.onRight = [{ id: 'rw1', do: 'stat', field: 'f_tix', op: 'add', amount: 1 }];
  await openGameFile(host, { name: 'Everyone.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(draft)) });
  await host.getByRole('button', { name: 'Open anyway' }).click();
  await host.getByText(/^Opened “/).waitFor();

  await playWithPlayers(host, 2);
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  const code = await startRoomOn(card);
  const phone = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const p = watch(await ctx.newPage(), name);
    await p.goto(`${base}/${code}`);
    await p.getByRole('button', { name }).click();
    await p.locator('#me').getByText(name).waitFor();
    return p;
  };
  const p1 = await phone('Player 1');
  const p2 = await phone('Player 2');
  await card.getByText('2 of 2 players joined').waitFor();

  // ---------- Playing the ✍ clue ----------
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .first()
    .click();
  for (const p of [p1, p2]) await p.getByLabel(/Your answer/).waitFor();
  assert(
    (await p1.locator('#clue').innerText()).includes('Name a dog breed') && (await p1.locator('#buzz').isHidden()),
    'the phones show the clue and an answer box instead of the buzzer',
  );
  const pill = stageBoxIn(host).locator('[data-everyone]');
  await pill.waitFor();
  assert((await pill.getByRole('img').getAttribute('aria-label')) === '0 of 2 answers in', 'the stream says everyone answers (0 of 2 in)');

  // (On a phone, its keyboard's Enter starts a new line: Send answer sends. The room drops a blank last line.)
  await p1.getByLabel(/Your answer/).fill('Shiba Inu');
  await p1.getByLabel(/Your answer/).press('Enter');
  await p1.locator('#answer-state').getByText('Not sent yet').waitFor();
  assert((await p1.getByLabel(/Your answer/).inputValue()) === 'Shiba Inu\n', 'on a phone, Enter in the answer box starts a new line (it sends nothing)');
  await p1.getByRole('button', { name: 'Send answer' }).click();
  // (The box holds the words: the line under it doesn't say them again.)
  const sentLine = '📨 Sent. You can change it until the host shows the answer.';
  await p1.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  // (Player 2 types a long one over three lines: in a single window the words go up in the room the box kept for them,
  // scrolling.)
  const longLines = ['Corgi, the short-legged herding dog from Wales', 'with a fox face, big ears and a fluffy bottom', 'kept by the Queen'];
  const long = longLines.join('\n');
  await p2.getByLabel(/Your answer/).fill(longLines[0]);
  for (const line of longLines.slice(1)) {
    await p2.getByLabel(/Your answer/).press('Enter');
    await p2.keyboard.insertText(line);
  }
  await p2.getByRole('button', { name: 'Send answer' }).click();
  await p2.locator('#answer-state').getByText('📨 Sent').waitFor();
  const sendBtn = (p) => p.locator('#answer-send');
  const sendLook = async (p) => [await sendBtn(p).innerText(), await sendBtn(p).evaluate((e) => e.className)].join(' | ');
  assert(
    (await sendLook(p1)) === '📨 Sent | sent' && (await sendLook(p2)) === '📨 Sent | sent' && (await p2.locator('#answer-state').innerText()) === sentLine,
    `a phone sends its answer (the button): with the box holding what's in, the button is a quiet “📨 Sent” (not blue), and the line under it says “📨 Sent.” without the words again, long ones too (${await sendLook(p1)} / ${await p2.locator('#answer-state').innerText()})`,
  );
  // Pressed again, twice, with nothing changed: nothing is sent (no "Sending…").
  await sendBtn(p1).dblclick();
  await p1.waitForTimeout(150);
  assert((await p1.locator('#answer-state').innerText()) === sentLine, 'pressing the quiet “📨 Sent” (a double-click too) sends nothing again');
  // Edited and not sent: it says so (not "📨 Sent"), the button is the blue Change answer, and back as it was, it's sent again.
  await p1.getByLabel(/Your answer/).fill('Shiba Inu dog');
  await p1.locator('#answer-state').getByText('Not sent yet').waitFor();
  assert((await sendLook(p1)) === 'Change answer | primary', `edited: the blue Change answer again (${await sendLook(p1)})`);
  // The phone reloads before it's sent (a pull down, the tab reloaded in the background): the words come back, not sent.
  await p1.reload();
  await p1.locator('#answer-state').getByText('Not sent yet').waitFor();
  assert(
    (await p1.getByLabel(/Your answer/).inputValue()) === 'Shiba Inu dog',
    'a phone that reloads keeps the words typed and not sent, and says “Not sent yet”',
  );
  assert(
    /^Not sent yet: (tap|click) Change answer to send it\. What the host has: “Shiba Inu”$/.test(await p1.locator('#answer-state').innerText()),
    `the line says what the host has, on one line (${await p1.locator('#answer-state').innerText()})`,
  );
  await p1.getByLabel(/Your answer/).fill('Shiba Inu');
  await p1.locator('#answer-state').getByText(sentLine, { exact: true }).waitFor();
  assert(
    (await sendLook(p1)) === '📨 Sent | sent',
    'an answer edited on the phone and not sent says “Not sent yet”; back as sent, “📨 Sent.” and the quiet button',
  );
  // A single window (the default) is on stream, host panel and all: there it says who has answered, never the words.
  const answersBox = host.locator('[aria-label="Answers from phones"]');
  await answersBox.locator('[data-answer-in]', { hasText: 'Player 1 📨' }).waitFor();
  await answersBox.locator('[data-answer-in]', { hasText: 'Player 2 📨' }).waitFor();
  const panelText = await hostPanelIn(host).innerText();
  assert(
    !panelText.includes('Shiba') &&
      !panelText.includes('Corgi') &&
      (await statusLineIn(host).locator('[data-viewers]').textContent()).includes('Viewers can see this window: it says who has answered'),
    'in a single window the host panel shows who has answered (📨), not the words, and its ⚠ Viewers see this chip says viewers see it',
  );
  if (process.env.SCREENSHOTS) {
    await host.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-host.png` });
    await p1.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-phone.png` });
  }
  await host.waitForFunction(() => document.querySelector('.stage-box [data-everyone] [role="img"]')?.getAttribute('aria-label') === '2 of 2 answers in');
  const stageText = await stageBoxIn(host).innerText();
  assert(!stageText.includes('Shiba') && !stageText.includes('Corgi'), 'the stream shows who has answered (2 of 2), never the words');
  assert(!(await p2.content()).includes('Shiba') && !(await p1.content()).includes('Corgi'), 'no phone sees another’s answer');

  const stageH = () => stageBoxIn(host).evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const typedH = await stageH();
  // 📺 Show their answers: never before the reveal (its buttons keep their room, unseen).
  const showAnswers = answersBox.getByRole('button', { name: '📺 Show their answers' });
  const withNames = answersBox.getByRole('button', { name: '📺 With names' });
  const stageWall = stageBoxIn(host).locator('[data-answer-wall]');
  assert(
    (await showAnswers.isHidden()) && (await stageWall.count()) === 0,
    'before the reveal there’s no 📺 Show their answers to press, and no answers on the stage',
  );
  const notes = statusLineIn(host).locator('.notes');
  const waiting = notes.and(host.locator('[data-notes-peek]'));
  assert(
    (await notes.count()) === 1 &&
      (await waiting.innerText()).replace(/\s+/g, ' ').trim() === '📝 🫣 Peek' &&
      !(await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes('Any breed counts'),
    'in a single window a ✍ clue’s 📝 host notes stay off the status line while the players write (they may give the answer away): “📝 🫣 Peek” instead, the words nowhere in the panel, not even a tooltip',
  );
  // (Held, 🫣 Peek reads them, ⚠ Viewers see this beside it and on the status line's chip; let go, they're gone again.)
  const notesPeek = waiting.getByRole('button', { name: /Peek/ });
  await notesPeek.hover();
  await host.mouse.down();
  await waiting.getByText('Any breed counts').waitFor();
  assert(
    (await waiting.locator('[data-peek-warn]').isVisible()) &&
      (await statusLineIn(host).locator('[data-viewers]').getAttribute('title'))?.includes('🫣 Peeking'),
    'holding the notes’ 🫣 Peek shows them, with ⚠ Viewers see this beside it and 🫣 Peeking on the status line’s chip',
  );
  await host.mouse.up();
  await until(async () => !(await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes('Any breed counts'), 'the notes go once 🫣 Peek is let go');
  assert(true, '…and let go, they’re gone again');
  // (Let go, the keys stay on the Peek, where the browser put them for the press: Space there (a video's pause) or Enter
  // (the box's job) does its own job, never holding it. Reached with the keys, not a press, Space holds it.)
  const notesShown = async () =>
    (await notesPeek.getAttribute('aria-pressed')) === 'true' || (await hostPanelIn(host).evaluate((el) => el.outerHTML)).includes('Any breed counts');
  const keysOnPeek = await notesPeek.evaluate((el) => document.activeElement === el);
  await host.keyboard.down(' ');
  await sleep(200);
  const spaceAfterPress = await notesShown();
  await host.keyboard.up(' ');
  assert(
    keysOnPeek && !spaceAfterPress,
    `pressed with the mouse and let go, the keys stay on the Peek, and Space there never shows the notes (${keysOnPeek}, ${spaceAfterPress})`,
  );
  await notesPeek.evaluate((el) => el.blur());
  await notesPeek.focus();
  await host.keyboard.down(' ');
  await sleep(200);
  const spaceHolds = await notesShown();
  await host.keyboard.up(' ');
  await until(async () => !(await notesShown()), 'the notes go once Space is let go');
  assert(spaceHolds, 'given the keys without a press, Space held holds the Peek');
  // (The stage keeps its size: the long note, waiting and held, keeps the status line to one line, cut short, and the
  // Peek stays under the pointer, so holding it doesn't flicker.)
  const oneLine = () =>
    statusLineIn(host).evaluate((line) => {
      // (Each part's middle, those with a size: the spacer has none.)
      const mids = [...line.children]
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.height > 0)
        .map((r) => r.top + r.height / 2);
      return Math.max(...mids) - Math.min(...mids) < 12;
    });
  for (const size of [
    { width: 1280, height: 720 },
    { width: 800, height: 700 },
  ]) {
    await host.setViewportSize(size);
    await sleep(200);
    const stageBefore = JSON.stringify(await stageBoxIn(host).boundingBox());
    const idle = await oneLine();
    await notesPeek.hover();
    await host.mouse.down();
    await waiting.getByText('Any breed counts').waitFor();
    await sleep(300);
    const held = (await notesPeek.getAttribute('aria-pressed')) === 'true' && (await waiting.getByText('Any breed counts').isVisible());
    const heldLine = await oneLine();
    const stageHeld = JSON.stringify(await stageBoxIn(host).boundingBox());
    await host.mouse.up();
    assert(
      idle && held && heldLine && stageHeld === stageBefore,
      `${size.width}×${size.height}: a long waiting note keeps the status line to one line, and held it stays shown (cut short) with the stage its size (${stageBefore} / ${stageHeld})`,
    );
  }
  await host.setViewportSize({ width: 1400, height: 900 });
  await host.keyboard.press('r');
  await notes.getByText('📝 Any breed counts').waitFor();
  assert(true, '…and show there once the answer is up, as the Final’s do');
  await p1.locator('#buzz-big').getByText('Answers locked').waitFor();
  assert((await p1.locator('#buzz-small').innerText()) === 'Yours: “Shiba Inu”', 'showing the answer locks them: the phone keeps its own in sight');
  const row = (id) => answersBox.locator('li', { hasText: id });
  await row('Player 1').getByText('“Shiba Inu”').waitFor();
  await row('Player 2').getByText('Corgi, the short-legged').waitFor();
  const rows = await answersBox
    .locator('ul')
    .evaluate((e, long) => ({ scrolls: e.scrollHeight > e.clientHeight + 1, all: e.textContent.includes(long) }), long);
  const typedShownH = await stageH();
  if (process.env.SCREENSHOTS) await host.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-host-shown.png` });
  assert(
    typedShownH === typedH && rows.scrolls && rows.all && (await row('Player 2').locator('bdi').innerText()) === long,
    `then the host sees each player’s answer, a long one whole and on its three lines (the rows scroll), and the stage keeps its size (${typedH}px, then ${typedShownH}px)`,
  );
  await p2.locator('#buzz-big').getByText('Answers locked').waitFor();
  assert(
    (await p2.locator('#buzz-small').innerText()) === `Yours: “${longLines.join(' / ')}”`,
    `a phone's own locked answer is on one line (" / " between its lines: ${await p2.locator('#buzz-small').innerText()})`,
  );
  // On a short window (a 1366×768 laptop at 150% zoom) the answers box keeps its rows in sight: each ✔, and ＋ Award.
  await host.setViewportSize({ width: 911, height: 438 });
  const inSight = (loc) =>
    loc.evaluate((b) => {
      const r = b.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
  const sightLines = [
    row('Player 1').getByRole('button', { name: /^Right: Player 1( |$)/ }),
    row('Player 2').getByRole('button', { name: /^Right: Player 2( |$)/ }),
    giveButtonIn(host),
  ];
  let seen = [];
  await until(async () => !(seen = await Promise.all(sightLines.map(inSight))).includes(false), { timeout: 2_000, every: 100 });
  assert(!seen.includes(false), `at 911×438 both answers' ✔ and ＋ Award are in sight (${seen})`);
  await host.setViewportSize({ width: 1400, height: 900 });

  await row('Player 1')
    .getByRole('button', { name: /^Right: Player 1( |$)/ })
    .click();
  await row('Player 1').getByText('✔ Right').waitFor();
  await row('Player 2')
    .getByRole('button', { name: /^Wrong: Player 2( |$)/ })
    .click();
  await row('Player 2').getByText('✘ Wrong').waitFor();
  await p1
    .locator('#me')
    .getByText(/\$[1-9]/)
    .waitFor();
  assert(true, '✔ / ✘ on each: Player 1 gets the clue’s points');
  // Each phone says how it went, in green or red, over the answer it sent.
  await p1
    .locator('#buzz.right #buzz-big')
    .getByText(/^✔ Right! \+/)
    .waitFor();
  await p2
    .locator('#buzz.wrong #buzz-big')
    .getByText(/^✘ Wrong/)
    .waitFor();
  assert(
    (await p1.locator('#buzz-small').innerText()) === 'Yours: “Shiba Inu”',
    'judged: Player 1’s phone says ✔ Right! (green), Player 2’s ✘ Wrong (red), each over its own answer',
  );
  // The clue's 🎁 reward is in the result too: "✔ Right! +$200 · 🎟 +1"; nothing of it on Player 2's.
  await p1
    .locator('#buzz.right #buzz-big')
    .getByText(/^✔ Right! \+.* · 🎟 \+1$/)
    .waitFor();
  assert(
    !(await p2.locator('#buzz-big').innerText()).includes('🎟'),
    'a ✍ clue with a 🎁 reward: Player 1’s result says “· 🎟 +1”, Player 2’s (✘) nothing of it',
  );
  // 📺 Show their answers, after the reveal: the stage shows them grouped with the marks, and keeps its size.
  const stageRect = () => stageBoxIn(host).evaluate((e) => JSON.stringify(e.getBoundingClientRect()));
  const rectBefore = await stageRect();
  await showAnswers.click();
  await stageWall.locator('[data-wall-row]').nth(1).waitFor();
  const wallRows = (await stageWall.locator('[data-wall-row]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  assert(
    wallRows[0] === '✔ Shiba Inu' && wallRows[1].startsWith('✘ Corgi, the short-legged') && (await showAnswers.getAttribute('aria-pressed')) === 'true',
    `📺 Show their answers puts the typed answers on the stage, with ✔ / ✘ as judged, no names (${JSON.stringify(wallRows)})`,
  );
  assert((await stageRect()) === rectBefore, `and the stage keeps its size and place (${rectBefore})`);

  await host.keyboard.press('r');
  await host.waitForTimeout(800);
  assert(
    (await p1.locator('#buzz-big').innerText()).startsWith('✔ Right!') && (await p1.locator('#answer-form').isHidden()),
    'hiding the answer again doesn’t open them: nobody changes theirs after seeing it',
  );
  assert((await stageWall.count()) === 0, 'R hides the answer: the answers come off the stage with it');
  // Still locked: the stream's ✍ pill doesn't come back (nobody is answering), and the box says the answer was up.
  await answersBox.getByRole('status').getByText('locked (the answer was on screen)').waitFor();
  assert((await pill.count()) === 0, 'hidden again: no ✍ pill on stream, and the box says “locked (the answer was on screen)”');

  // ---------- With an audience window: the host panel is off stream ----------
  await host.keyboard.press('Escape');
  await boardIn(stageBoxIn(host)).waitFor();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.keyboard.press('a')]);
  watch(aud, 'audience');
  await boardIn(aud).waitFor();
  await boardIn(stageBoxIn(host)).locator('.tile[data-row="0"][data-cat="1"]').click();
  for (const p of [p1, p2]) await p.getByLabel(/Your answer/).waitFor();
  // A countdown (T): this game has none of its own.
  await host.keyboard.press('t');
  await aud.locator('.timer').waitFor();
  // The phones show it too, over the answer box (a player looking down needn't look up at a stream behind them).
  const clock = (p) => p.locator('#answer-clock');
  await clock(p1)
    .getByText(/^⏱️ \d+ s left$/)
    .waitFor();
  const secs = async (p) => Number((await clock(p).innerText()).match(/\d+/)?.[0]);
  const first = await secs(p1);
  await p1.waitForFunction((n) => Number(document.getElementById('answer-clock').textContent.match(/\d+/)?.[0]) < n, first);
  assert(first > 0 && first <= 30 && (await clock(p2).isVisible()), `the phones count it down over the answer box (⏱️ ${first} s left, then less)`);
  // T pauses it, Shift+T gives it 10 more seconds, T lets it go on: the phones follow.
  await host.keyboard.press('t');
  await clock(p1)
    .getByText(/· paused$/)
    .waitFor();
  const paused = await secs(p1);
  await host.keyboard.press('Shift+t');
  await p1.waitForFunction((n) => Number(document.getElementById('answer-clock').textContent.match(/\d+/)?.[0]) === n + 10, paused);
  await host.keyboard.press('t');
  await clock(p1)
    .getByText(/^⏱️ \d+ s left$/)
    .waitFor();
  assert(true, `paused (⏱️ ${paused} s left · paused), 10 more seconds (${paused + 10}), and going again: the phones follow`);
  await p1.getByLabel(/Your answer/).fill('Siamese');
  await p1.getByRole('button', { name: 'Send answer' }).click();
  await p2.getByLabel(/Your answer/).fill('persian!');
  await p2.getByRole('button', { name: 'Send answer' }).click();
  await row('Player 1').getByText('“Siamese”').waitFor();
  await row('Player 2').getByText('“persian!”').waitFor();
  assert(
    (await answersBox.getByRole('status').innerText()).includes('only you see them') &&
      (await row('Player 1')
        .getByRole('button', { name: /^Right: Player 1( |$)/ })
        .count()) === 1 &&
      (await row('Player 2')
        .getByRole('button', { name: /^Wrong: Player 2( |$)/ })
        .count()) === 1,
    'with an audience window, the host sees the words with ✔ / ✘ while answers are still open',
  );
  // By keyboard: ✔ reached with Tab, pressed with Enter (the keys then go to the next answer's ✔).
  await row('Player 1')
    .getByRole('button', { name: /^Right: Player 1( |$)/ })
    .focus();
  await host.keyboard.press('Tab');
  await host.keyboard.press('Shift+Tab');
  await host.keyboard.press('Enter');
  await row('Player 1').getByText('✔ Right').waitFor();
  await host.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Right: Player 2 '));
  // Judged, Player 1's answer is final: the phone says how it went at once, while Player 2 can still change theirs.
  await p1
    .locator('#buzz.right #buzz-big')
    .getByText(/^✔ Right! \+/)
    .waitFor();
  assert(
    (await p1.locator('#buzz-small').innerText()) === 'Yours: “Siamese”' && (await p2.locator('#answer-form').isVisible()),
    'an answer judged while answers are open is locked on its phone, which says ✔ Right! over “Yours: “Siamese””; the others stay open',
  );
  // (Its score pop on stream: the audience window has the state after the ✔.)
  await aud.locator('.pop', { hasText: 'Player 1' }).first().waitFor();
  assert((await aud.locator('.timer').count()) === 1, '✔ on one answer leaves the countdown going for the others');
  // Ctrl+Z takes the ✔ back and opens Player 1's answer again. Changed, ↷ Redo has nothing left: that ✔ was for the
  // words before, so it never lands beside the new ones.
  await host.keyboard.press('Control+z');
  await p1.getByLabel(/Your answer/).waitFor();
  assert(!(await p1.getByText(/✔ Right!/).isVisible()), 'Ctrl+Z takes the verdict off the phone with the ✔ (its answer box is back)');
  await p1.getByLabel(/Your answer/).fill('Persian');
  await p1.getByRole('button', { name: /^(Send|Change) answer$/ }).click();
  await row('Player 1').getByText('“Persian”').waitFor();
  await host.locator('button[title="Nothing to redo"]').waitFor();
  await host.keyboard.press('Control+Shift+z');
  assert(
    (await row('Player 1').getByText('✔ Right').count()) === 0 && (await p1.locator('#answer-form').isVisible()),
    'an answer changed after Ctrl+Z took its ✔ back: ↷ Redo doesn’t put that ✔ beside the new words, and the answer stays open',
  );
  // (Judged again, by keyboard as before: the keys go on to Player 2's ✔.)
  await row('Player 1')
    .getByRole('button', { name: /^Right: Player 1( |$)/ })
    .focus();
  await host.keyboard.press('Tab');
  await host.keyboard.press('Shift+Tab');
  await host.keyboard.press('Enter');
  await row('Player 1').getByText('✔ Right').waitFor();
  await host.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Right: Player 2 '));
  await host.keyboard.press('Enter');
  await row('Player 2').getByText('✔ Right').waitFor();
  assert(true, '✔ reached with Tab and pressed with Enter: the keys go to the next ✔, and Enter marks Player 2 right (not “Select a player first”)');
  // (What the audience window is sent from here on: never who on a team typed an answer.)
  await aud.evaluate(() => {
    /** @type {any} */ (window).__walls = [];
    window.addEventListener('message', (e) => e.data?.live?.wall && /** @type {any} */ (window).__walls.push(JSON.stringify(e.data.live.wall)));
  });
  assert((await aud.locator('[data-answer-wall]').count()) === 0, 'nothing on the audience window’s stage before the reveal');
  await host.keyboard.press('r');
  await aud.locator('.timer').waitFor({ state: 'detached' });
  await clock(p1).waitFor({ state: 'hidden' });
  await clock(p2).waitFor({ state: 'hidden' });
  assert(true, 'showing the answer ends it (on the phones too)');
  // 📺 Show their answers: one group for the same answer however it was typed ("Persian ×2", as the first wrote it), then with names.
  const audWall = aud.locator('[data-answer-wall]');
  const audRows = async () => (await audWall.locator('[data-wall-row]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  await showAnswers.click();
  await audWall.locator('[data-wall-row]').first().waitFor();
  assert(
    JSON.stringify(await audRows()) === JSON.stringify(['✔ Persian ×2']),
    `the audience window shows “Persian ×2”, ✔ (${JSON.stringify(await audRows())})`,
  );
  await withNames.click();
  await audWall.getByText('Player 1, Player 2').waitFor();
  assert(
    (await withNames.getAttribute('aria-pressed')) === 'true' && (await showAnswers.getAttribute('aria-pressed')) === 'false',
    '📺 With names adds who wrote each (the players’ names, in seat order)',
  );
  // Each press is one step: Ctrl+Z takes the names off, then the wall; Ctrl+Y puts it back, and it stays.
  await host.keyboard.press('Control+z');
  await audWall.getByText('Player 1, Player 2').waitFor({ state: 'detached' });
  assert((await audRows()).length === 1, 'Ctrl+Z: the wall without names');
  await host.keyboard.press('Control+z');
  await audWall.waitFor({ state: 'detached' });
  await host.keyboard.press('Control+y');
  await audWall.locator('[data-wall-row]').first().waitFor();
  await host.waitForTimeout(600);
  assert(
    (await audWall.count()) === 1 && (await showAnswers.getAttribute('aria-pressed')) === 'true',
    'Ctrl+Z takes the wall down and Ctrl+Y puts it back, where it stays (nothing takes it down again)',
  );
  const walls = await aud.evaluate(() => /** @type {any} */ (window).__walls);
  assert(
    walls.length > 0 && walls.every((w) => !w.includes('"by"')),
    `what the audience window is sent has the words, counts, marks and names, never who on a team typed one (${walls.at(-1)})`,
  );

  // ---------- Multiple choice: phones tap one; the host sees the picks, how many picked each, and ✔ Judge all ----------
  // (At 1024×768: up to 1180px wide the host panel's buttons are a size bigger, ✔ Judge all's kept room too.)
  await host.setViewportSize({ width: 1024, height: 768 });
  await host.keyboard.press('Escape');
  await boardIn(stageBoxIn(host)).waitFor();
  await boardIn(aud).waitFor();
  await boardIn(stageBoxIn(host)).locator('.tile[data-row="0"][data-cat="2"]').click();
  for (const p of [p1, p2]) await p.locator('#answer-choices .choice').nth(3).waitFor();
  assert(
    (await p1.locator('#answer-choices .choice').count()) === 4 &&
      (await p1.locator('#answer-in').isHidden()) &&
      (await p1.locator('#answer-choices .choice').first().innerText()).replace(/\s+/g, ' ') === 'A Paris' &&
      (await p1.evaluate(() => document.querySelector('#answer-choices .choice:last-child').getBoundingClientRect().bottom <= innerHeight)),
    'the phones show the 4 choices as buttons, lettered A to D, in place of the box to type in, the last one on screen',
  );
  // (Player 2 taps the right one and Player 1 another: ✔ Judge all then gives Player 2 the next pick.)
  const choice = (p, words) => p.locator('#answer-choices .choice', { hasText: words });
  await choice(p2, 'Stockholm').click();
  await p2.locator('#answer-state').getByText('📨 Sent: B').waitFor();
  await choice(p1, 'Oslo').click();
  await p1.locator('#answer-state').getByText('📨 Sent: C').waitFor();
  await choice(p1, 'Paris').click();
  await p1.locator('#answer-state').getByText('📨 Sent: A').waitFor();
  assert(
    (await choice(p1, 'Paris').getAttribute('aria-pressed')) === 'true' && (await choice(p1, 'Oslo').getAttribute('aria-pressed')) === 'false',
    'a tap sends a choice at once, and another tap changes it',
  );
  await row('Player 1').getByText('A · Paris').waitFor();
  await row('Player 2').getByText('B · Stockholm').waitFor();
  const counts = answersBox.locator('[data-choice-counts]');
  await counts.getByText('A 1 · B 1 · C 0 · D 0').waitFor();
  assert(
    !(await answersBox.getByRole('status').innerText()).includes('A 1'),
    'with an audience window the host sees each pick by its letter, and how many picked each (not in the head’s status line)',
  );
  assert((await answersBox.getByRole('button', { name: /Judge all/ }).count()) === 0, 'no ✔ Judge all while the picks can still change');
  if (process.env.SCREENSHOTS) {
    await host.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-choices-host.png` });
    await p1.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-choices-phone.png` });
  }
  // The stream: the 4 choices under the question, lettered as the phones letter them, none lit yet.
  const strip = aud.locator('[data-choices]');
  await strip.locator('.choice').nth(3).waitFor();
  assert(
    (await strip.locator('.choice').count()) === 4 &&
      (await strip.locator('.choice').nth(1).innerText()).replace(/\s+/g, ' ') === 'B Stockholm' &&
      (await strip.locator('.choice.right, .choice.dim').count()) === 0,
    'the audience window shows the 4 choices under the question, A to D, none lit before the answer',
  );
  const audText = await aud.locator('body').innerText();
  assert(
    !audText.includes('B · Stockholm') && !audText.includes('A · Paris') && !audText.includes('A 1 ·'),
    'the audience window shows none of the picks or the counts',
  );
  assert(!(await p2.content()).includes('A · Paris') && !(await p1.content()).includes('B · Stockholm'), 'no phone sees another’s pick');
  // A single window: the host panel is on stream again, and shows only who has answered.
  await aud.close();
  await answersBox.locator('[data-answer-in]', { hasText: 'Player 1 📨' }).waitFor();
  const oneWindow = await hostPanelIn(host).innerText();
  const chips = (await answersBox.locator('[data-answer-in]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  assert(
    !oneWindow.includes('Stockholm') &&
      !oneWindow.includes('Paris') &&
      !oneWindow.includes('A 1 ·') &&
      !oneWindow.includes('Judge all') &&
      (await counts.count()) === 0 &&
      JSON.stringify(chips) === JSON.stringify(['Player 1 📨', 'Player 2 📨']),
    `in a single window, before the answer is up: names ✔ only, no picks, no letters, no counts, no ✔ Judge all (${JSON.stringify(chips)})`,
  );
  // (The stage on stream keeps its size as the answer goes up: the answers box keeps the words' room till then.)
  const hiddenH = await stageH();
  // While the picks can still change, Enter with nobody picked judges nobody (as before).
  await host.keyboard.press('Enter');
  await toastsIn(host, { hasText: 'Select a player first' }).waitFor();
  await host.keyboard.press('r');
  await p1.locator('#buzz-big').getByText('Answers locked').waitFor();
  await p2.locator('#buzz-big').getByText('Answers locked').waitFor();
  assert(
    (await p1.locator('#buzz-small').innerText()) === 'Yours: A · Paris' && (await p2.locator('#buzz-small').innerText()) === 'Yours: B · Stockholm',
    'showing the answer locks the picks: each phone keeps its own in sight',
  );
  await row('Player 2').getByText('B · Stockholm').waitFor();
  await counts.getByText('A 1 · B 1 · C 0 · D 0').waitFor();
  await answersBox.getByRole('button', { name: '✔ Judge all: B is right' }).waitFor();
  const shownH = await stageH();
  assert(shownH === hiddenH, `then the panel shows each pick, the counts and ✔ Judge all, and the stage keeps its size (${hiddenH}px, then ${shownH}px)`);
  const stageStrip = stageBoxIn(host).locator('[data-choices]');
  await stageStrip.locator('.choice.right').waitFor();
  assert(
    (await stageStrip.locator('.choice.right').innerText()).replace(/\s+/g, ' ') === '✔ Stockholm' && (await stageStrip.locator('.choice.dim').count()) === 3,
    'with the answer, the stage’s choices light the one marked ✔ Right (B), the others dimmed',
  );
  if (process.env.SCREENSHOTS) await host.screenshot({ path: `${process.env.SCREENSHOTS}/everyone-choices-locked.png` });
  // 📺 Show their answers on choices: the A–F strip stays (no wall of typed answers), each choice with how many picked it, the
  // right one still lit; with names, who; pressed again, the counts go. The stage keeps its size.
  const pickCounts = () => stageStrip.locator('.choice').evaluateAll((els) => els.map((e) => e.getAttribute('data-choice-pick')));
  await answersBox.getByRole('button', { name: '📺 Show their answers' }).click();
  await until(async () => (await pickCounts()).every((n) => n !== null), { timeout: 3000, what: 'the counts on the stage’s choices' });
  const shownCounts = await pickCounts();
  assert(
    JSON.stringify(shownCounts) === JSON.stringify(['1', '1', '0', '0']) &&
      (await stageBoxIn(host).locator('[data-answer-wall]').count()) === 0 &&
      (await stageStrip.locator('.choice.right').innerText()).replace(/\s+/g, ' ') === '✔ Stockholm ×1' &&
      (await stageStrip.locator('.choice.dim').count()) === 3 &&
      !(await stageStrip.innerText()).includes('Player'),
    `📺 Show their answers on a multiple-choice clue: the A–D strip stays with "×N" on each (${shownCounts}), the right one lit, no names`,
  );
  await answersBox.getByRole('button', { name: '📺 With names' }).click();
  await stageStrip.locator('.choice.right .names').getByText('Player 2').waitFor();
  assert(
    (await stageStrip.locator('.choice').first().locator('.names').innerText()) === 'Player 1' &&
      (await stageStrip.locator('.choice').nth(2).locator('.names').count()) === 0 &&
      (await stageH()) === hiddenH,
    '📺 With names: who picked each under it (none under a choice nobody picked), and the stage keeps its size',
  );
  await answersBox.getByRole('button', { name: '📺 With names' }).click();
  await until(async () => (await pickCounts()).every((n) => n === null), { timeout: 3000, what: 'the counts gone' });
  assert((await stageStrip.locator('.choice.right').count()) === 1, 'pressed again, the counts go and the strip stays as it was, the right one lit');
  // N (▦ Done ▶ board) with the answers in and none judged asks first ("Before you go on", names and counts, never
  // the words), ✔ Judge all ▶ board in it; Esc (Not yet) leaves the tile open.
  await host.keyboard.press('n');
  await checkItem(host, 'judge').waitFor();
  const asked = await goOnCheck(host).innerText();
  assert(
    (await goOnCheck(host).getAttribute('data-goon')) === 'loss' &&
      asked.includes('Nobody’s answer is judged yet (2 are in)') &&
      (await quick(host, '✔ Judge all ▶ board').isVisible()) &&
      !/Paris|Stockholm/.test(asked),
    `N with the answers in and none judged asks first, with ✔ Judge all ▶ board (names and counts only: ${asked.replace(/\s+/g, ' ')})`,
  );
  await host.keyboard.press('Escape');
  await goOnCheck(host).waitFor({ state: 'detached' });
  assert((await boardIn(stageBoxIn(host)).count()) === 0, 'Not yet (Esc) leaves the clue open');
  const before = await p2.locator('#me').innerText();
  const picker = (name) => hostPanelIn(host).locator('.p.picker', { hasText: name });
  await picker('Player 1').waitFor();
  // Locked, with nobody picked: Enter is ✔ Judge all (its button shows ⏎, gone while a player is picked, when Enter
  // awards them), and one Ctrl+Z takes it all back.
  const judgeAll = answersBox.getByRole('button', { name: '✔ Judge all: B is right' });
  assert((await judgeAll.locator('kbd').innerText()) === '⏎', '✔ Judge all shows ⏎ with nobody picked');
  await host.keyboard.press('1');
  await judgeAll.locator('kbd').waitFor({ state: 'detached' });
  await host.keyboard.press('1');
  await judgeAll.locator('kbd').waitFor();
  await host.keyboard.press('Enter');
  await row('Player 1').getByText('✘ Wrong').waitFor();
  await row('Player 2').getByText('✔ Right').waitFor();
  await picker('Player 2').waitFor();
  await host.keyboard.press('Control+z');
  await row('Player 1')
    .getByRole('button', { name: /^Wrong: Player 1( |$)/ })
    .waitFor();
  await row('Player 2')
    .getByRole('button', { name: /^Right: Player 2( |$)/ })
    .waitFor();
  await picker('Player 1').waitFor();
  assert(true, 'Enter with nobody picked does ✔ Judge all (Player 2 right, Player 1 wrong), and one Ctrl+Z un-judges both');
  await judgeAll.click();
  await row('Player 1').getByText('✘ Wrong').waitFor();
  await row('Player 2').getByText('✔ Right').waitFor();
  await picker('Player 2').waitFor();
  await p1
    .locator('#buzz.wrong #buzz-big')
    .getByText(/^✘ Wrong/)
    .waitFor();
  await p2
    .locator('#buzz.right #buzz-big')
    .getByText(/^✔ Right!/)
    .waitFor();
  assert(true, '✔ Judge all: each phone says how it went (✘ Wrong in red, ✔ Right! in green)');
  // Everyone judged: the keys go on to the main button (not 🙈 Hide answer), where Enter says so.
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  await host.keyboard.press('Enter');
  await toastsIn(host, { hasText: 'Everyone is judged: Esc goes back to the board' }).waitFor();
  assert(true, 'after ✔ Judge all the keys are on the main button, and Enter there says everyone is judged');
  assert((await stageH()) === hiddenH, `and once judged too (${await stageH()}px)`);
  // Its score pops come in above the choices, not over them: the line they stand on (their box's foot; a pop is there
  // only a moment, so it's the box that's measured) is above the strip.
  const [popsFoot, stripTop] = await host.evaluate(() =>
    ['.stage-box .pops', '.stage-box [data-choices]'].map((q, i) => document.querySelector(q)?.getBoundingClientRect()[i ? 'top' : 'bottom'] ?? NaN),
  );
  assert(
    popsFoot <= stripTop,
    `✔ Judge all’s score pops sit above the stage’s choices (their foot at ${Math.round(popsFoot)}px, the choices’ top at ${Math.round(stripTop)}px)`,
  );
  await p2.waitForFunction((was) => document.querySelector('#me')?.textContent !== was, before);
  const judgedUndo = await host.getByRole('button', { name: '↶ Undo' }).getAttribute('title');
  assert(
    !judgedUndo.includes('Stockholm') && !judgedUndo.includes('Paris'),
    `✔ Judge all marks Player 2 right and Player 1 wrong, as one step that names no pick, and Player 2 (the first right) picks next (${judgedUndo})`,
  );
  await host.getByRole('button', { name: '↶ Undo' }).click();
  await row('Player 1')
    .getByRole('button', { name: /^Wrong: Player 1( |$)/ })
    .waitFor();
  await row('Player 2')
    .getByRole('button', { name: /^Right: Player 2( |$)/ })
    .waitFor();
  await answersBox.getByRole('button', { name: '✔ Judge all: B is right' }).waitFor();
  await p2.locator('#me').getByText(before).waitFor();
  await picker('Player 1').waitFor();
  await host.getByRole('button', { name: '↷ Redo' }).click();
  await row('Player 1').getByText('✘ Wrong').waitFor();
  await row('Player 2').getByText('✔ Right').waitFor();
  await picker('Player 2').waitFor();
  assert(true, 'one ↶ Undo un-judges both and gives Player 1 the pick back, and ↷ Redo judges both again');

  // ---------- 🔁 Rematch in the same room: the phones still in it keep their 📱 on stream ----------
  await host.keyboard.press('Escape');
  await boardIn(stageBoxIn(host)).waitFor();
  for (const next of ['Next: Final', '🏆 Results']) {
    const go = host.locator('.rn > button.next', { hasText: next });
    await go.waitFor();
    // (Each takes clicks only after a moment: the second half of a double-click doesn't count.)
    await host.waitForTimeout(450);
    await go.click();
    await host.waitForTimeout(450);
    await leaveAnswer(host).click();
  }
  await host.getByRole('button', { name: '🔁 Rematch' }).click();
  await host.getByText('Start a rematch? Scores go back to 0.').waitFor();
  await host.waitForTimeout(450);
  await host.getByRole('button', { name: '🔁 Rematch' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(stageBoxIn(host)).waitFor();
  await stageBoxIn(host).locator('.plate .phone').nth(1).waitFor();
  assert((await stageBoxIn(host).locator('.plate .phone').count()) === 2, 'after 🔁 Rematch in the same room, both plates still show 📱');

  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('Everyone answers E2E passed.');
} catch (e) {
  await failureShots('everyone', browser);
  throw e;
} finally {
  await browser?.close();
  buzzer.stop();
}
