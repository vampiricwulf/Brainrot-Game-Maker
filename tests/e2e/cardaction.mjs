// @ts-check
// 🤫 Cards from actions and the 🪟 card window, end to end (docs/PARTNER-CLUES-SPEC.md §11, §12.2, §13.6, §14, milestone
// P3): the built app hosts an RPG round against the real buzzer room (buzzer/ under `wrangler dev`, local), with phones
// for Ann and Bob (Cat has none). In the editor, a token's Spending one does… offers 🤫 Send a card, with who gets it, and its card's Edit card… 📱 On their phone. In play, an
// object's 🤫 button and a wheel slice's only offer their card in the host panel: nothing reaches the room until the
// host presses 📤 Send there, and Skip sends nothing. The 🪟 card window shows only its player's cards (a picture from
// this computer included), "Nothing private right now" between them, and the audience window never gets one of its
// messages, nor a card's words. With no phone buzzers, 🪟 Show puts an offered card in the card window, and so it does a
// standard tile's card (the stream then says "Cat has a private question") and a partner clue's, until the tile closes,
// with more cards out than the phones' 8 (that limit is the buzzer room's). In one window, a slice's button for a 🔒 token
// says "a token changed". A button can hand out one of the 🤫 Cards (MERGES-2-SPEC §K): offered by name, sent by
// reference (the 🤫 Cards list marks it · out), never twice to the same player, and after the card is changed in the
// editor (▶ Resume with my edits), Out now offers ↻ Send again. A question button's picture (round 3 merges, Area Q,
// Q4): ✎ Question… offers 🙈 Hidden in play on it; in play, spending the 🔮 Orb puts it up covered on stream, the 🙈
// Hidden here row lists it, a click on the stage uncovers it (one step: Ctrl+Z covers it again), Q uncovers it too,
// and the next firing starts with it covered again.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  cardsTool,
  editorReady,
  keepAndLeave,
  assert,
  confirmStrip,
  failureShots,
  flowButton,
  flowIs,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  mainButton,
  openGameFile,
  packGame,
  png,
  recordSeen,
  resultsPath,
  shownOf,
  sleep,
  stageBoxIn,
  startBuzzer,
  startNewGame,
  startRoomOn,
  stepButton,
  toolsRowIn,
  until,
} from './helpers.mjs';
import { wav } from './mediafixtures.mjs';

const file = appFile();

// Every card's words carry "wqzpk", its picture's file name "jhxvb": never on stream, and no file name leaves this computer.
const MISSION = 'Mission-wqzpk words';
const WHISPER = 'Whisper-wqzpk words';
const SCROLL = 'Scroll-wqzpk words';
const TIP = 'Tip-wqzpk words'; // a standard tile's card (no phones: shown in the card window)
const DESCRIBE = 'Describe-wqzpk words'; // a partner clue's card (the same)
const TREASURE = 'Treasure-wqzpk words'; // the 🤫 Card “Treasure map”, handed out by the Old chest's button
const TREASURE2 = 'Treasure2-wqzpk words'; // …changed in the editor mid-show
const SECRETS = ['wqzpk', 'jhxvb'];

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

const buzzer = await startBuzzer('buzzer-cardaction-');
const { base } = buzzer;
let browser;
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  p.on('dialog', (d) => (errors.push(`[${name}] dialog: ${d.message()}`), d.accept()));
  return p;
};

try {
  browser = await launchChromium();

  const files = { pic: png(40, 200, 90, 300, 200), riddle: png(200, 40, 90, 300, 200) };
  const media = [
    { id: 'pic', name: 'jhxvb-map.png', mime: 'image/png', size: files.pic.length, kind: 'image' },
    { id: 'riddle', name: 'riddle.png', mime: 'image/png', size: files.riddle.length, kind: 'image' },
  ];
  const spy = {
    ...box(300),
    x: 900,
    w: 200,
    h: 200,
    id: 'el_spy',
    name: 'Spy master',
    kind: 'shape',
    shape: 'rect',
    fill: '#aa5500',
    stroke: '#000',
    strokeWidth: 0,
    radius: 0,
    role: {
      class: 'npc',
      actions: [
        { id: 'a_mission', do: 'card', slide: slide(text(MISSION), image('pic', 400)), to: 'trigger' },
        // 🔊 Sounds' Right cue (no file of its own: the built-in sound).
        { id: 'a_bell', do: 'sound', media: '', cue: 'right' },
      ],
    },
  };
  // (Its 🤫 button points at the 🤫 Card “Treasure map”: the button holds no copy of it, only an empty placeholder.)
  const chest = {
    ...spy,
    ...box(300),
    x: 300,
    w: 200,
    h: 200,
    id: 'el_chest',
    name: 'Old chest',
    fill: '#775522',
    role: { class: 'interactable', actions: [{ id: 'a_map', do: 'card', slide: slide(), saved: 'sc_map', to: 'ask' }] },
  };
  const game = {
    id: 'g_card_action',
    version: 2,
    title: 'Cards from actions',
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
      buzzer: true,
    },
    players: ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] })),
    rounds: [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Map',
            cols: 1,
            rows: 1,
            visibility: 'full',
            showExits: true,
            revealNeighbors: true,
            diagonals: true,
            wrap: false,
            transition: 'cut',
            screens: [{ id: 's1', name: 'Village', col: 0, row: 0, slide: { background: { color: '#234' }, elements: [spy, chest] } }],
          },
        ],
      },
    ],
    items: [{ id: 'i_scroll', name: 'Secret scroll', stackable: false }],
    // (Spending a 🔮 Orb asks a question with a picture: ✎ Question… covers it, 🙈 Hidden in play.)
    statFields: [
      {
        id: 'f_orb',
        name: 'Orb',
        type: 'number',
        start: 2,
        symbol: '🔮',
        audience: 'sheet',
        display: 'counter',
        onUse: [
          {
            id: 'a_riddle',
            do: 'question',
            question: slide(text('Riddle-orb question'), { ...image('riddle', 400), id: 'el_riddle_pic' }),
            answer: slide(text('Riddle-orb answer')),
          },
        ],
      },
    ],
    wheels: [
      {
        id: 'w_whisper',
        name: 'Whisper wheel',
        spinDurationMs: 300,
        removeAfterLanding: false,
        segments: [
          {
            id: 'sw',
            label: 'Whisper',
            color: '#e6194b',
            weight: 1,
            // (As an older version saved it: opening it puts the countdown first in its When it lands list.)
            timerSeconds: 20,
            actions: [{ id: 'a_whisper', do: 'card', slide: slide(text(WHISPER)), to: 'others' }],
          },
        ],
      },
      {
        id: 'w_list',
        name: 'List wheel',
        spinDurationMs: 300,
        removeAfterLanding: false,
        segments: [
          {
            id: 'sl',
            label: 'Prize',
            color: '#3cb44b',
            weight: 1,
            // When it lands: a +$100 card the host confirms, a plain +$50 button, a countdown.
            actions: [
              { id: 'a_card', do: 'score', amount: 100, card: true },
              { id: 'a_plain', do: 'score', amount: 50, who: 'ask' },
              { id: 'a_timer', do: 'timer', seconds: 10 },
            ],
          },
        ],
      },
    ],
    media,
    audio: {},
    dice: [],
    theme: {},
    cards: [{ id: 'sc_map', name: 'Treasure map', ...slide(text(TREASURE)) }],
  };
  const packPath = resultsPath('card-action.brainrot');
  writeFileSync(packPath, await packGame(game, files));

  // ---------- The host ----------
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  await ctx.addInitScript((server) => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: server }));
    } catch {}
  }, base);
  await ctx.addInitScript(recordSeen);
  // Which sounds each window plays (a built-in one's link ends in #its-name).
  await ctx.addInitScript(() => {
    window.__plays = [];
    const real = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__plays.push(this.src);
      return real.call(this);
    };
  });
  const host = watch(await ctx.newPage(), 'host');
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
  const cards = () => last()?.cards ?? [];
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, packPath);
  await host.getByText(/^Opened “/).waitFor();

  // ---------- In the editor: a token's 🤫 Send a card button (Spending one does…; the old item came in as a token) ----------
  await host.getByRole('button', { name: '💠 Tokens & stats' }).click();
  await host
    .locator('[data-token]', { has: host.getByRole('button', { name: 'Delete Secret scroll' }) })
    .getByRole('button', { name: /^▸ More/ })
    .click();
  await host.getByRole('button', { name: '＋ Add button' }).last().click();
  await host.getByRole('menuitem', { name: '🤫 Send a card' }).click();
  // (The game has a 🤫 Card: the row starts with which card, its own (the words box) or one of them.)
  const whichCard = host.getByLabel('Which card').last();
  const cardChoices = await whichCard.locator('option').allInnerTexts();
  assert(
    JSON.stringify(cardChoices) === JSON.stringify(['Its own card', 'Hand out: Treasure map']) && (await whichCard.inputValue()) === '',
    `a 🤫 Send a card button holds its own card, or hands out one of the 🤫 Cards (${cardChoices.join(' | ')})`,
  );
  const words = host.getByLabel('Card words').last();
  await words.fill(SCROLL);
  // Its own card's Edit card…: 📱 On their phone in the window's head (off at first, as in 🤫 Cards) shows the card as
  // a phone gets it, beside the slide editor or above its inspector (MERGES-2-SPEC §K.5, K3).
  await host.getByRole('button', { name: 'Edit card…' }).last().click();
  const cardWin = host.getByRole('dialog', { name: '🤫 Card (on the phones of whoever gets it)' });
  const onPhone = cardWin.getByRole('button', { name: '📱 On their phone' });
  const phoneAside = cardWin.getByRole('complementary', { name: 'Card on their phone' });
  assert(
    (await onPhone.getAttribute('aria-pressed')) === 'false' && !(await phoneAside.count()),
    'a button’s own card in Edit card… offers 📱 On their phone, off at first',
  );
  await onPhone.click();
  await phoneAside.waitFor();
  assert(
    (await onPhone.getAttribute('aria-pressed')) === 'true' && (await phoneAside.innerText()).includes(SCROLL),
    `📱 On their phone shows the card’s words as a phone gets them (“${(await phoneAside.innerText()).replace(/\s+/g, ' ').slice(0, 80)}”)`,
  );
  // Laid out as 🤫 Cards lay it out: with room for the slide, its inspector and a phone (1400 wide), beside the whole
  // slide editor; on a smaller window above the inspector, so the slide keeps the size it has with 📱 off.
  const cardSlide = cardWin.locator('.se .canvas').first();
  const inEditor = cardWin.locator('.se').getByRole('complementary', { name: 'Card on their phone' });
  {
    const p = await phoneAside.boundingBox();
    const se = await cardWin.locator('.se').first().boundingBox();
    assert(
      !(await inEditor.count()) && p.x >= se.x + se.width,
      `1400×950: 📱 On their phone beside the whole slide editor (editor's right ${Math.round(se.x + se.width)}, phone at x ${Math.round(p.x)})`,
    );
  }
  await host.setViewportSize({ width: 1000, height: 800 });
  await until(async () => (await inEditor.count()) === 1, '1000×800: 📱 On their phone moves above the inspector');
  const slideOn = await cardSlide.boundingBox();
  const p1000 = await phoneAside.boundingBox();
  const inspector = cardWin.locator('.se .sidecol > .side');
  const insp1000 = await inspector.boundingBox();
  assert(
    p1000.height <= 281 && insp1000.height >= 150 && insp1000.y >= p1000.y + p1000.height && insp1000.y + insp1000.height <= 800,
    `1000×800: 📱 On their phone no taller than 🤫 Cards have it, the inspector under it and in sight (phone ${Math.round(p1000.height)}px tall, inspector ${Math.round(insp1000.y)}–${Math.round(insp1000.y + insp1000.height)})`,
  );
  await onPhone.click();
  await phoneAside.waitFor({ state: 'detached' });
  const slideOff = await cardSlide.boundingBox();
  assert(
    p1000.x >= slideOn.x + slideOn.width && Math.abs(slideOn.width - slideOff.width) < 2,
    `1000×800: 📱 On their phone above the inspector, beside the slide, which keeps its size (${Math.round(slideOn.width)}px with it, ${Math.round(slideOff.width)}px without)`,
  );
  // A narrow window (under 900px): the slide, 📱 On their phone and the inspector one under another, the window's body
  // scrolling down to the inspector's foot.
  await host.setViewportSize({ width: 800, height: 700 });
  await onPhone.click();
  await inEditor.waitFor();
  const reach = await cardWin.evaluate((d) => {
    const body = /** @type {HTMLElement} */ (d.querySelector(':scope > .body'));
    body.scrollTop = body.scrollHeight;
    const side = /** @type {HTMLElement} */ (d.querySelector('.se .sidecol > .side')).getBoundingClientRect();
    const phone = /** @type {HTMLElement} */ (d.querySelector('.phone-preview')).getBoundingClientRect();
    const box = body.getBoundingClientRect();
    return { scrolls: body.scrollHeight > body.clientHeight, phone: phone.height, side: side.height, foot: side.bottom, bottom: box.bottom };
  });
  assert(
    reach.scrolls && reach.phone > 50 && reach.side > 100 && reach.foot <= reach.bottom + 1,
    `800×700: the window scrolls to its inspector's foot, 📱 On their phone above it (${JSON.stringify(reach)})`,
  );
  await host.setViewportSize({ width: 1400, height: 950 });
  await cardWin.getByRole('button', { name: 'Done' }).click();
  await cardWin.waitFor({ state: 'detached' });
  // A ❓ Ask a question button's ✎ Question… dialog: its 🤫 card's bar has 📱 On their phone (off at first), which shows
  // the card's words as a phone gets them, laid out as 🤫 Cards lay it out (at 1280×720: beside the slide editor, the
  // slide keeping its size), gone with another tab open and when pressed again. (The button goes again after.)
  {
    await host.getByRole('button', { name: '＋ Add button' }).last().click();
    await host.getByRole('menuitem', { name: '❓ Ask a question' }).click();
    const askRow = host.locator('[data-action]').last();
    await askRow.getByRole('button', { name: '✎ Question…' }).click();
    const qDialog = host.locator('[data-question-dialog]');
    await qDialog.waitFor();
    await qDialog.getByRole('button', { name: '＋ 🤫 Card' }).click();
    await qDialog.getByRole('tab', { name: '🤫 Card 1' }).waitFor();
    const askWords = 'Ask-card-wqzpk hint';
    await qDialog.locator('textarea[data-field="card"]').fill(askWords);
    const qPhone = qDialog.locator('.cardbar').getByRole('button', { name: '📱 On their phone' });
    const qAside = qDialog.getByRole('complementary', { name: 'Card on their phone' });
    assert(
      (await qPhone.getAttribute('aria-pressed')) === 'false' && !(await qAside.count()),
      '✎ Question…: a 🤫 card’s bar offers 📱 On their phone, off at first',
    );
    await host.setViewportSize({ width: 1280, height: 720 });
    const qSlide = qDialog.locator('.se .canvas').first();
    await sleep(200);
    const qOff = await qSlide.boundingBox();
    await qPhone.click();
    await qAside.waitFor();
    assert(
      (await qPhone.getAttribute('aria-pressed')) === 'true' && (await qAside.innerText()).includes(askWords),
      `✎ Question…: 📱 On their phone shows the card’s words as a phone gets them (“${(await qAside.innerText()).replace(/\s+/g, ' ').slice(0, 80)}”)`,
    );
    {
      const p = await qAside.boundingBox();
      const se = await qDialog.locator('.se').first().boundingBox();
      const d = await qDialog.boundingBox();
      const qOn = await qSlide.boundingBox();
      assert(
        p.x >= se.x + se.width - 1 &&
          p.x + p.width <= d.x + d.width + 1 &&
          p.y + p.height <= d.y + d.height + 1 &&
          Math.abs(qOn.width - qOff.width) < 2 &&
          Math.abs(qOn.height - qOff.height) < 2,
        `1280×720: ✎ Question…'s 📱 On their phone beside the slide editor, in the dialog, the slide keeping its size (editor's right ${Math.round(se.x + se.width)}, phone ${Math.round(p.x)}–${Math.round(p.x + p.width)}, dialog's right ${Math.round(d.x + d.width)}; slide ${Math.round(qOn.width)}×${Math.round(qOn.height)} with it, ${Math.round(qOff.width)}×${Math.round(qOff.height)} without)`,
      );
    }
    await qDialog.getByRole('tab', { name: 'Question slide', exact: true }).click();
    await qAside.waitFor({ state: 'detached' });
    await qDialog.getByRole('tab', { name: '🤫 Card 1' }).click();
    await qAside.waitFor();
    await qPhone.click();
    await qAside.waitFor({ state: 'detached' });
    assert((await qPhone.getAttribute('aria-pressed')) === 'false', '✎ Question…: 📱 On their phone goes with another tab open, and when pressed again');
    // A smaller window (1000×800): above the inspector, no taller than 🤫 Cards have it, the inspector under it with room
    // to use, and the slide keeping the size it has with 📱 off.
    await host.setViewportSize({ width: 1000, height: 800 });
    const qInEditor = qDialog.locator('.se').getByRole('complementary', { name: 'Card on their phone' });
    await sleep(200);
    const q1000Off = await qSlide.boundingBox();
    await qPhone.click();
    await qInEditor.waitFor();
    {
      const p = await qAside.boundingBox();
      const insp = await qDialog.locator('.se .sidecol > .side').boundingBox();
      const qOn = await qSlide.boundingBox();
      assert(
        p.height <= 281 &&
          insp.height >= 150 &&
          insp.y >= p.y + p.height &&
          p.x >= qOn.x + qOn.width &&
          Math.abs(qOn.width - q1000Off.width) < 2 &&
          Math.abs(qOn.height - q1000Off.height) < 2,
        `1000×800: ✎ Question…'s 📱 On their phone above the inspector, which keeps room, the slide keeping its size (phone ${Math.round(p.height)}px tall, inspector ${Math.round(insp.y)}–${Math.round(insp.y + insp.height)}; slide ${Math.round(qOn.width)}×${Math.round(qOn.height)} with it, ${Math.round(q1000Off.width)}×${Math.round(q1000Off.height)} without)`,
      );
    }
    await qPhone.click();
    await qAside.waitFor({ state: 'detached' });
    // A narrow window (under 900px): the slide editor as wide as the dialog's body, never wider (the dialog doesn't
    // scroll sideways), with 📱 off and on, and the dialog scrolls down to the inspector's foot.
    const narrow = () =>
      qDialog.evaluate((d) => {
        const body = /** @type {HTMLElement} */ (d.querySelector(':scope > .body')).getBoundingClientRect();
        const se = /** @type {HTMLElement} */ (d.querySelector('.body > .se')).getBoundingClientRect();
        d.scrollTop = d.scrollHeight;
        const side = /** @type {HTMLElement} */ (d.querySelector('.body > .se aside.side')).getBoundingClientRect();
        const box = d.getBoundingClientRect();
        const r = {
          body: Math.round(body.width),
          se: Math.round(se.width),
          scrollW: d.scrollWidth,
          clientW: d.clientWidth,
          foot: side.bottom,
          bottom: box.bottom,
        };
        d.scrollTop = 0;
        return r;
      });
    for (const [w, h] of [
      [880, 700],
      [600, 800],
    ]) {
      await host.setViewportSize({ width: w, height: h });
      await sleep(200);
      const off = await narrow();
      await qPhone.click();
      await qInEditor.waitFor();
      const on = await narrow();
      await qPhone.click();
      await qAside.waitFor({ state: 'detached' });
      assert(
        [off, on].every((m) => Math.abs(m.se - m.body) <= 1 && m.scrollW <= m.clientW + 1 && m.foot <= m.bottom + 1),
        `${w}×${h}: ✎ Question…'s slide editor as wide as the dialog's body, never wider, nothing scrolling sideways, the inspector's foot in reach, with 📱 off and on (${JSON.stringify({ off, on })})`,
      );
    }
    await host.setViewportSize({ width: 1400, height: 950 });
    await qDialog.getByRole('button', { name: 'Done' }).click();
    await qDialog.waitFor({ state: 'detached' });
    await askRow.getByRole('button', { name: /^Delete button/ }).click();
    await until(
      async () => !(await host.locator('[data-question-dialog]').count()) && !(await askRow.getByRole('button', { name: '✎ Question…' }).count()),
      'the question button goes again',
    );
  }
  const whoGets = host.getByLabel('Who gets it').last();
  const options = await whoGets.locator('option').allInnerTexts();
  assert(
    JSON.stringify(options) === JSON.stringify(['Whoever spent it', 'The party here', 'A player you pick then', 'Everyone else']),
    `a token’s 🤫 Send a card: who gets it is whoever spent it, the party, a player picked then, or everyone else (${options.join(' | ')})`,
  );
  assert((await whoGets.inputValue()) === 'trigger', 'it starts with whoever spent it');
  assert((await host.getByLabel('How long it lasts').last().inputValue()) === 'round', 'and lasts until the round ends');
  // 🔊 Play a sound: a file, or one of the game's sounds (🔊 Sounds' cues), which needs no file.
  await host.getByRole('button', { name: '＋ Add button' }).last().click();
  await host.getByRole('menuitem', { name: '🔊 Play a sound' }).click();
  const sound = host.getByLabel('Sound', { exact: true }).last();
  const choices = await sound.locator('option').allInnerTexts();
  assert(
    choices[0] === 'A sound file' && choices.includes('Right') && choices.includes('Wheel lands'),
    `🔊 Play a sound offers a file or the game’s sounds (${choices.join(' | ')})`,
  );
  assert((await host.getByRole('button', { name: 'Choose sound…' }).count()) === 1, 'a file first: Choose sound…');
  // (Its own step: changes a moment apart aren't joined into one.)
  await sleep(2400);
  await sound.selectOption({ label: 'Right' });
  await until(async () => !(await host.getByRole('button', { name: 'Choose sound…' }).count()), 'Right chosen: no file to choose');
  await host.keyboard.press('Control+z');
  await until(async () => (await sound.inputValue()) === '', 'Ctrl+Z takes the choice back (a file again)');
  await host.keyboard.press('Control+y');
  await until(async () => (await sound.inputValue()) === 'right', 'Ctrl+Y: Right again');

  // ---------- A question button's picture: 🙈 Hidden in play, in ✎ Question… ----------
  {
    const orbRow = host.locator('[data-token]', { has: host.getByRole('button', { name: 'Delete Orb' }) });
    await orbRow.getByRole('button', { name: /^▸ More/ }).click();
    await orbRow.getByRole('button', { name: '✎ Question…' }).click();
    const rq = host.locator('[data-question-dialog]');
    await rq.waitFor();
    const pic = rq.locator('.slide .el[data-el="el_riddle_pic"]').first();
    await pic.waitFor();
    const b = await pic.boundingBox();
    await host.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    const hiddenInPlay = rq.locator('select[aria-label="🙈 Hidden in play"]');
    await hiddenInPlay.waitFor();
    await hiddenInPlay.selectOption('card');
    assert((await hiddenInPlay.inputValue()) === 'card', '✎ Question…: a picture on its question can be 🙈 Hidden in play, under a numbered card');
    await rq.getByRole('button', { name: 'Done' }).click();
    await rq.waitFor({ state: 'detached' });
  }

  // ---------- Play, with phones for Ann and Bob ----------
  await host.getByRole('button', { name: '▶ Play' }).click();
  const roomCard = host.getByRole('region', { name: 'Phone buzzers' });
  const code = await startRoomOn(roomCard);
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
  await startNewGame(host);
  await host.locator('.rh').waitFor();
  assert(await until(() => !!last()?.seats?.length), 'the room has the players');
  const seat = Object.fromEntries(last().seats.map((x) => [x.name, x.id]));
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.keyboard.press('a')]);
  watch(aud, 'audience');
  await aud.locator('.rpg').waitFor();
  const offStream = async (when) => {
    const found = await shownOf(aud, SECRETS);
    assert(!found.length, `${when}: the audience window holds no card’s words or file name${found.length ? ` (found ${found.join(', ')})` : ''}`);
  };

  // ---------- An object's 🤫 button only offers its card ----------
  await host.locator('.rpg .hit[data-object="el_spy"]').click();
  const objCard = host.getByRole('dialog', { name: 'Object: Spy master' });
  await objCard.waitFor();
  // (Its 🔊 button plays 🔊 Sounds' Right cue on stream: the audience window plays the built-in sound.)
  await objCard.getByRole('button', { name: 'Play the Right sound' }).click();
  await aud.waitForFunction(() => window.__plays.some((s) => s.endsWith('#right')));
  assert(true, 'a 🔊 button with the Right cue plays the built-in Right sound in the audience window');
  await objCard.locator('.who').getByRole('button', { name: 'Bob', exact: true }).click();
  await objCard.getByRole('button', { name: '🤫 Card for whoever set it off' }).click();
  const offer = hostPanelIn(host).locator('[data-card-offer]');
  await offer.waitFor();
  const chip = (o, name) => o.getByRole('button', { name: new RegExp(`^${name}( \\(no phone here\\))?$`) });
  assert(
    (await offer.evaluate((o) => o.previousElementSibling?.getAttribute('aria-label'))) === 'Object: Spy master',
    'it shows right under the object’s card, where its button was pressed',
  );
  assert(
    (await offer.locator('[data-offer-card]').innerText()).includes('1 line of words, 1 picture') && !(await offer.innerText()).includes('wqzpk'),
    'it counts what’s on the card, never says it',
  );
  await offer.getByRole('button', { name: '📤 Send' }).click();
  await until(() => !!cards()[0]?.media?.[0]?.file);
  assert(!JSON.stringify(states).includes('jhxvb'), 'no file name goes to the room');
  await bob.getByRole('button', { name: 'Tap to see' }).waitFor();
  await until(async () => !(await offer.count()));
  const tools = toolsRowIn(host);
  const ct = cardsTool(host);
  assert((await ct.button.innerText()).trim() === '🤫 Cards · 1 out', 'it is in 🤫 Cards’ Out now, counted');
  await host.keyboard.press('Escape');

  // ---------- A question pop-up's covered picture (🙈 Hidden in play on a question button's slide) ----------
  {
    const spendOrb = async () => {
      await host.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
      await host.keyboard.press('i');
      const players = host.getByRole('dialog', { name: 'Players' });
      await players.waitFor();
      await players.getByRole('group', { name: "Ann's card" }).getByRole('button', { name: 'Orb: more' }).click();
      await host.locator('.cm[role="menu"]').getByRole('menuitem', { name: '▶ Spend 1' }).click();
      await stageBoxIn(host).locator('[data-asked]').getByText('Riddle-orb question').waitFor();
      // (👥 Players closed once the question is up, if it's still open: its own Esc, never the pop-up's.)
      await sleep(300);
      if (await players.isVisible()) {
        await host.keyboard.press('Escape');
        await players.waitFor({ state: 'detached' });
      }
      assert((await stageBoxIn(host).locator('[data-asked]').count()) === 1, 'the question is still up once 👥 Players is closed');
    };
    const audPic = aud.locator('[data-asked] [data-el="el_riddle_pic"]');
    const audCovered = async () => (await audPic.locator('.cover-card').count()) === 1 && (await audPic.locator('img').count()) === 0;
    const coverButton = host.locator('[data-cover-row] [data-cover="el_riddle_pic"]');
    await spendOrb();
    await audPic.waitFor();
    assert(
      (await audCovered()) && (await coverButton.count()) === 1 && (await coverButton.getAttribute('aria-label')) === 'Show 1 to viewers',
      'spent, its question pops up with the picture covered on stream (its card, never the picture), and 🙈 Hidden here lists it',
    );
    // A click on it on the stage uncovers it, without revealing the answer; one step: Ctrl+Z covers it again.
    await stageBoxIn(host).locator('[data-asked] [data-uncover="el_riddle_pic"]').click();
    await until(async () => (await audPic.locator('.cover-card').count()) === 0, 'a click on the stage uncovers it');
    assert(
      (await stageBoxIn(host).locator('[data-asked] [data-slide="answer"]').count()) === 0 && (await coverButton.getAttribute('aria-label')) === 'Hide 1 again',
      'a click on the covered picture uncovers it, the question still up (not its answer)',
    );
    await host.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.());
    await host.keyboard.press('Control+z');
    await until(audCovered, 'Ctrl+Z covers it again');
    // Q uncovers the next covered picture on the slide on stage: the pop-up's.
    await host.keyboard.press('q');
    await until(async () => (await audPic.locator('.cover-card').count()) === 0, 'Q uncovers the pop-up’s picture');
    // Put away, and asked again: covered again.
    const askedBox = hostPanelIn(host).locator('[data-tool-controls][data-asked]');
    await askedBox.getByRole('button', { name: /Close/ }).click();
    await stageBoxIn(host).locator('[data-asked]').waitFor({ state: 'detached' });
    await spendOrb();
    await audPic.waitFor();
    assert(await audCovered(), 'the next firing starts with its picture covered again');
    await askedBox.getByRole('button', { name: /Close/ }).click();
    await stageBoxIn(host).locator('[data-asked]').waitFor({ state: 'detached' });
  }

  // ---------- A wheel slice's: Skip sends nothing; 📤 Send to everyone else ----------
  await tools.getByRole('button', { name: '🎡 Wheel' }).click();
  await host.getByRole('button', { name: 'Whisper wheel', exact: true }).click();
  const tc = host.locator('[data-tool-controls]');
  // (A wheel from the tools row: its box's Spin!; the blue button is Next ▶, which only puts it away.)
  assert(await flowIs(host, 'Next ▶'), 'a wheel from the tools row: the blue button is Next ▶');
  await stepButton(tc, '🎡 Spin!').click();
  await tc.getByText('Who was it for?').waitFor({ timeout: 10000 });
  // Its slice's countdown: ⏱️ Start 20 s, seconds written as everywhere but the status line's own compact Start.
  assert((await tc.getByRole('button', { name: '⏱️ Start 20 s', exact: true }).count()) === 1, 'the slice’s countdown button says ⏱️ Start 20 s');
  // (Saved before When it lands: its countdown moved into the list first, so it comes before the card's button, in one row.)
  const whisperRow = tc.locator('.row', { has: host.getByRole('button', { name: '⏱️ Start 20 s', exact: true }) });
  const whisperButtons = (await whisperRow.getByRole('button').allInnerTexts()).map((t) => t.trim());
  assert(
    JSON.stringify(whisperButtons) === JSON.stringify(['⏱️ Start 20 s', '🤫 Card for everyone else']),
    `the old countdown is in the slice’s row of buttons, first (${whisperButtons.join(' · ')})`,
  );
  await tc.getByRole('button', { name: 'Bob', exact: true }).click();
  const slice = tc.getByRole('button', { name: '🤫 Card for everyone else' });
  await slice.click();
  await offer.waitFor();
  assert(
    (await chip(offer, 'Ann').getAttribute('aria-pressed')) === 'true' &&
      (await chip(offer, 'Cat').getAttribute('aria-pressed')) === 'true' &&
      (await chip(offer, 'Bob').getAttribute('aria-pressed')) === 'false',
    'a slice’s card for everyone else starts with everyone but the player the spin was for',
  );
  assert((await tc.locator('[data-card-offer]').count()) === 1, 'it shows in the wheel’s box, under what it landed on');
  assert((await offer.innerText()).includes('Cat has no phone here'), 'it says Cat has no phone here (copy, or the card window)');
  await offer.getByRole('button', { name: 'Skip' }).click();
  await offer.waitFor({ state: 'detached' });
  await slice.click();
  await offer.getByRole('button', { name: '📤 Send' }).click();
  assert(await until(() => cards().length === 2), 'pressed again and sent: two cards out');
  assert(
    JSON.stringify(cards()[1].to) === JSON.stringify([{ seat: seat.Ann }, { seat: seat.Cat }]) && cards()[1].text === WHISPER,
    'Card 2 goes to Ann’s and Cat’s seats',
  );
  await ann.getByRole('button', { name: 'Tap to see' }).waitFor();
  assert(!heard.bob.join('').includes('Whisper-'), 'Bob’s phone gets nothing of it');
  await host.keyboard.press('Escape');
  await offStream('cards from actions sent');

  // ---------- A slice's When it lands list: its buttons in its order, its score card apart ----------
  await tools.getByRole('button', { name: '🎡 Wheel' }).click();
  await host.getByRole('button', { name: 'List wheel', exact: true }).click();
  await stepButton(tc, '🎡 Spin!').click();
  await tc.getByText('Who was it for?').waitFor({ timeout: 10000 });
  const listRow = tc.locator('.row', { has: host.getByRole('button', { name: '⏱️ Start 10 s', exact: true }) });
  const listButtons = (await listRow.getByRole('button').allInnerTexts()).map((t) => t.trim());
  assert(
    JSON.stringify(listButtons) === JSON.stringify(['+$50', '⏱️ Start 10 s']),
    `the plain +$50 and the countdown are buttons, in the list’s order (${listButtons.join(' · ')})`,
  );
  const scoreCard = tc.locator('[data-score-card]');
  assert((await scoreCard.count()) === 1, 'the +$100 is one card the host confirms, not a button');
  await tc.locator('.row', { hasText: 'Who was it for?' }).getByRole('button', { name: 'Bob', exact: true }).click();
  // (Bob's score on the RPG stage's player cards, in the audience window.)
  const bobScore = aud.locator('.strip .card', { hasText: 'Bob' }).first().locator('.score');
  await scoreCard.getByRole('button', { name: 'Confirm' }).click();
  await scoreCard.waitFor({ state: 'detached' });
  assert(await until(async () => /\b100\b/.test(await bobScore.innerText())), 'Confirm gives the card’s +$100 to whoever the spin was for (Bob), once');
  await listRow.getByRole('button', { name: '+$50', exact: true }).click();
  await listRow.getByRole('button', { name: '+$50', exact: true }).click();
  assert(await until(async () => /\b200\b/.test(await bobScore.innerText())), 'the plain +$50 is a button, pressed twice: twice');
  await host.keyboard.press('Escape');

  // ---------- 🪟 The card window: Cat's cards (she has no phone) ----------
  assert(!(await tools.getByRole('button', { name: /🪟/ }).count()), 'the tools row has no 🪟 button while no card window is open');
  const sendMenu = await ct.openSend();
  const [win] = await Promise.all([host.waitForEvent('popup'), sendMenu.getByRole('button', { name: 'Card window for Cat' }).click()]);
  watch(win, 'card window');
  await win.getByText('For Cat only').waitFor();
  await win.getByText(WHISPER).waitFor();
  assert(!(await win.getByText(MISSION).count()), 'the card window shows Cat’s card, not Bob’s');
  assert((await tools.getByRole('button', { name: /🪟 Card window: Cat/ }).count()) === 1, 'the tools row says whose cards it shows');
  // Switched to Bob: his card, with its picture from this computer.
  await tools.getByRole('button', { name: /🪟 Card window: Cat/ }).click();
  await host.getByRole('dialog', { name: 'Card window' }).getByRole('button', { name: 'Card window for Bob' }).click();
  await win.getByText('For Bob only').waitFor();
  await win.getByText(MISSION).waitFor();
  assert(
    await until(() =>
      win
        .locator('img')
        .evaluate((i) => i.complete && i.naturalWidth > 0 && i.src.startsWith('blob:'))
        .catch(() => false),
    ),
    'its picture shows, from this computer’s file',
  );
  assert(!(await win.getByText(WHISPER).count()), 'and not Cat’s card');
  // ↩ Take back: the window drops it.
  await (await ct.openOutNow()).getByRole('button', { name: 'Take Card 1 back' }).click();
  await win.getByText('Nothing private right now').waitFor();
  assert(
    await until(() =>
      win
        .locator('img')
        .count()
        .then((n) => n === 0),
    ),
    'taken back: “Nothing private right now”, its picture gone',
  );
  assert(await until(async () => !(await bob.locator('.card').count())), 'Bob’s phone drops it too');
  await host.keyboard.press('Escape');

  // ---------- Nothing of it in the audience window ----------
  await offStream('the card window open');

  // ✕ Close it from the menu.
  await tools.getByRole('button', { name: /🪟 Card window: Bob/ }).click();
  await host.getByRole('dialog', { name: 'Card window' }).getByRole('button', { name: '✕ Close the card window' }).click();
  assert(await until(() => win.isClosed()), 'Close the card window closes it');
  assert(
    !(await tools.locator('[data-card-window-warn]').count()) && !(await tools.getByRole('button', { name: /🪟/ }).count()),
    'and the ⚠ line and its button go',
  );

  // ---------- A button handing out one of the 🤫 Cards (MERGES-2-SPEC §K) ----------
  // (The card window's menu put away first, if it stayed open: the stage takes the click.)
  const winMenu = host.getByRole('dialog', { name: 'Card window' });
  if (await winMenu.isVisible()) {
    await host.keyboard.press('Escape');
    await winMenu.waitFor({ state: 'detached' });
  }
  await host.locator('.rpg .hit[data-object="el_chest"]').click();
  const chestCard = host.getByRole('dialog', { name: 'Object: Old chest' });
  await chestCard.waitFor();
  const handOut = chestCard.getByRole('button', { name: '🤫 Card for a player you pick' });
  await handOut.click();
  await offer.waitFor();
  const offered = (await offer.locator('[data-offer-card]').innerText()).trim();
  assert(
    offered.startsWith('Treasure map · 1 line of words') && !offered.includes('wqzpk'),
    `the offer names the 🤫 Card and counts what's on it, never says it (${offered})`,
  );
  await chip(offer, 'Ann').click();
  await offer.getByRole('button', { name: '📤 Send' }).click();
  assert(await until(() => cards().some((c) => c.text === TREASURE)), '📤 Send: the 🤫 Card goes to Ann’s phone');
  await until(async () => !(await offer.count()));
  const mapOption = (await ct.openSend()).locator('option[value="saved:sc_map"]');
  assert((await mapOption.innerText()).includes(' · out'), `the 🤫 Cards list marks it · out (${await mapOption.innerText()})`);
  await host.keyboard.press('Escape');
  await ct.dialog.waitFor({ state: 'detached' });
  // The same button again, to the same player: it's out to her already, so 📤 Send is off and says where to go instead.
  if (!(await chestCard.isVisible())) await host.locator('.rpg .hit[data-object="el_chest"]').click();
  await handOut.click();
  await offer.waitFor();
  await chip(offer, 'Ann').click();
  const twice = offer.locator('[data-card-already]');
  await twice.waitFor();
  assert(
    (await offer.getByRole('button', { name: '📤 Send' }).isDisabled()) &&
      /Card \d+ is out to them already: ↻ Send it again in Out now/.test(await twice.innerText()),
    `a second 📤 Send to Ann is refused, pointing at Out now (${await twice.innerText()})`,
  );
  await offer.getByRole('button', { name: 'Skip' }).click();
  await offer.waitFor({ state: 'detached' });
  await offStream('a 🤫 Card handed out by a button');
  await aud.close();
  // Changed in the editor mid-show: it's off Ann's phone until ↻ Send again in Out now.
  await host.getByRole('button', { name: 'Exit' }).click();
  await host.waitForTimeout(450);
  await keepAndLeave(host);
  await editorReady(host);
  await host.locator('nav > button', { hasText: '🤫 Cards' }).click();
  await host.getByRole('list', { name: 'Cards' }).getByRole('button', { name: 'Treasure map', exact: true }).click();
  await host.locator('main [data-field="card"]').fill(TREASURE2);
  const resumeEdits = host.getByRole('button', { name: 'Resume with my edits' });
  await resumeEdits.waitFor();
  // (Once the typing is an undo step.)
  await sleep(1200);
  await resumeEdits.click();
  await host.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await hostPanelIn(host).waitFor();
  assert(await until(() => !cards().some((c) => c.text === TREASURE)), 'the 🤫 Card changed in the editor: the room no longer has it');
  const outMap = await ct.openOutNow();
  const changedRow = outMap.locator('[data-card-out]', { has: host.locator('[data-card-state]', { hasText: 'changed in the editor' }) });
  await changedRow.waitFor();
  const mapLabel = await changedRow.getAttribute('data-card-out');
  await outMap.getByRole('button', { name: `Send ${mapLabel} again` }).click();
  assert(await until(() => cards().some((c) => c.text === TREASURE2)), `↻ Send again (${mapLabel}): its new words go`);
  await host.keyboard.press('Escape');

  // ---------- No phone buzzers: 🪟 Show puts an offered card in the card window ----------
  const plain = (id, q, a, extra = {}) => ({ id, value: null, type: 'standard', questionSlide: slide(text(q)), answerSlide: slide(text(a)), ...extra });
  const board = {
    id: 'r_board',
    name: 'Round 2',
    mode: 'board',
    values: [200, 400],
    dailyDoubleCount: 0,
    categories: [
      {
        id: 'cat0',
        title: 'Movies',
        clues: [
          plain('q_tip', 'A plain question', 'Plain answer', { cards: [{ id: 't1', to: 'picker', ...slide(text(TIP)) }] }),
          plain('q_partner', 'Describe it', 'Shrek', {
            type: 'partner',
            timerSeconds: 60,
            partner: {
              game: 'describe',
              giver: 'partner',
              got: { giver: 100, guesser: 50 },
              missed: { giver: 0, guesser: -50 },
              partnerSafe: true,
              points: 'game',
            },
            cards: [{ id: 'p1', to: 'giver', ...slide(text(DESCRIBE)) }],
          }),
        ],
      },
      { id: 'cat1', title: 'Songs', clues: [plain('q_s1', 'A song', 'Song'), plain('q_s2', 'Another song', 'Song')] },
    ],
  };
  // (Here the Spy master's card has a sound too, of which it plays 1 s to 3 s: the card window keeps to that part.)
  const offlineWorlds = structuredClone(game.worlds);
  offlineWorlds[0].maps[0].screens[0].slide.elements[0].role.actions[0].slide.elements.push({
    ...box(600),
    kind: 'audio',
    media: 'part',
    startAt: 1,
    endAt: 3,
    autoplay: false,
    loop: false,
    muted: false,
    volume: 1,
    visible: true,
  });
  const part = wav(4, { rate: 8000, channels: 1 });
  const offline = {
    ...game,
    id: 'g_card_action_offline',
    settings: { ...game.settings, buzzer: false },
    rounds: [...game.rounds, board],
    worlds: offlineWorlds,
    media: [...media, { id: 'part', name: 'part.wav', mime: 'audio/wav', size: part.length, kind: 'audio' }],
    // (A 🔒 host-only token, and a wheel whose slice gives one to whoever the spin was for: in one window its button
    // never says which token, nor how many.)
    statFields: [{ id: 't_ring', name: 'Cursed ring', type: 'number', start: 0, audience: 'hidden', display: 'counter' }],
    wheels: [
      ...game.wheels,
      {
        id: 'w_ring',
        name: 'Ring wheel',
        spinDurationMs: 300,
        removeAfterLanding: false,
        segments: [
          { id: 'sr', label: 'Ring', color: '#911eb4', weight: 1, actions: [{ id: 'a_ring', do: 'stat', field: 't_ring', op: 'add', amount: 1, who: 'ask' }] },
        ],
      },
    ],
  };
  const offlinePath = resultsPath('card-action-offline.brainrot');
  writeFileSync(offlinePath, await packGame(offline, { ...files, part }));
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  await ctx2.grantPermissions(['clipboard-read', 'clipboard-write']);
  const solo = watch(await ctx2.newPage(), 'host, no phones');
  let sockets = 0;
  solo.on('websocket', () => sockets++);
  await solo.goto(pathToFileURL(file).href);
  await openGameFile(solo, offlinePath);
  await solo.getByText(/^Opened “/).waitFor();
  await solo.getByRole('button', { name: '▶ Play' }).click();
  await solo.getByRole('button', { name: 'Start game ▶' }).click();
  await solo.locator('.rh').waitFor();
  const tools2 = toolsRowIn(solo);
  const ct2 = cardsTool(solo);
  await ct2.openSend();
  const soloSend = ct2.dialog;
  const [win2] = await Promise.all([solo.waitForEvent('popup'), soloSend.getByRole('button', { name: 'Card window for Cat' }).click()]);
  watch(win2, 'card window, no phones');
  await win2.getByText('Nothing private right now').waitFor();
  // (🤫 Cards stays open, so a card can go to the window next: Esc closes it.)
  assert(await soloSend.isVisible(), 'opening the card window from 🤫 Cards leaves its box open');
  await solo.keyboard.press('Escape');
  await soloSend.waitFor({ state: 'detached' });
  await solo.locator('.rpg .hit[data-object="el_spy"]').click();
  const spyCard = solo.getByRole('dialog', { name: 'Object: Spy master' });
  await spyCard.locator('.who').getByRole('button', { name: 'Cat', exact: true }).click();
  await spyCard.getByRole('button', { name: '🤫 Card for whoever set it off' }).click();
  const offer2 = hostPanelIn(solo).locator('[data-card-offer]');
  await offer2.waitFor();
  assert(
    !(await offer2.getByRole('button', { name: '📤 Send' }).count()) && (await offer2.getByRole('button', { name: '📋 Copy words' }).count()) === 1,
    'no phones: the offer has no 📤 Send, and copies the card (📋)',
  );
  await offer2.getByRole('button', { name: '🪟 Show Cat' }).click();
  await win2.getByText(MISSION).waitFor();
  assert(
    await until(() =>
      win2
        .locator('img')
        .evaluate((i) => i.complete && i.naturalWidth > 0)
        .catch(() => false),
    ),
    'with the card window open for Cat, 🪟 Show puts the card there, its picture included',
  );
  // Its sound plays its part only: from 1 s, and at 3 s it stops and goes back to 1 s, as on a phone.
  const partSound = win2.locator('audio');
  const waits = await win2
    .waitForFunction(() => {
      const a = document.querySelector('audio');
      return !!a && a.readyState >= 1 && Math.abs(a.currentTime - 1) < 0.05;
    })
    .then(
      () => true,
      () => false,
    );
  assert(waits, 'its sound waits at its Start at (1 s)');
  // (A click there first, as Cat's: the window may play sound.)
  await win2.locator('.head').click();
  await partSound.evaluate((a) => a.play());
  await win2.waitForFunction(() => document.querySelector('audio').currentTime > 1.5);
  const partEnd = await win2
    .waitForFunction(
      () => {
        const a = document.querySelector('audio');
        return a.paused && a.currentTime < 1.2;
      },
      null,
      { timeout: 8000 },
    )
    .then(
      () => true,
      () => false,
    );
  const partAt = await partSound.evaluate((a) => ({ t: +a.currentTime.toFixed(2), paused: a.paused }));
  assert(partEnd, `played, it stops at its Stop at (3 s) and goes back to 1 s, as on a phone (${JSON.stringify(partAt)})`);
  assert(
    (await ct2.button.innerText()).trim() === '🤫 Cards · 1 out' && sockets === 0,
    'it is in 🤫 Cards’ Out now (to take back), and nothing went anywhere else',
  );

  await solo.keyboard.press('Escape');
  await sleep(600);

  // ---------- One window: a slice's 🔒 token button says "a token changed" ----------
  await tools2.getByRole('button', { name: '🎡 Wheel' }).click();
  await solo.getByRole('button', { name: 'Ring wheel', exact: true }).click();
  const tc2 = solo.locator('[data-tool-controls]');
  await stepButton(tc2, '🎡 Spin!').click();
  await tc2.getByText('Who was it for?').waitFor({ timeout: 10000 });
  const ringButtons = await tc2.getByRole('button', { name: 'a token changed', exact: true }).count();
  const ringText = await tc2.innerText();
  assert(
    ringButtons === 1 && !ringText.includes('Cursed ring'),
    `one window: a slice’s 🔒 token button says “a token changed”, not its name nor how many (${ringButtons} button(s))`,
  );
  await solo.keyboard.press('Escape');
  await sleep(600);

  // ---------- No phone buzzers, a board round: 🪟 Show a standard tile's card, then a partner clue's ----------
  await tools2.getByRole('button', { name: /^Next: .+ ▶$/ }).click();
  await leaveAnswer(solo).waitFor();
  await sleep(600);
  await leaveAnswer(solo).click();
  await stageBoxIn(solo).locator('.tile').first().waitFor();
  await win2.getByText('Nothing private right now').waitFor();
  assert(true, 'the next round: the offered card (until the round ends) goes from the card window');
  // The buzzer room's limit (8 cards at once) is for phones: with none, the card window takes more.
  await ct2.openSend();
  const fillSend = ct2.dialog;
  await fillSend.getByRole('radio', { name: 'A quick card' }).check();
  await fillSend.getByRole('button', { name: 'Cat', exact: true }).click();
  for (let i = 1; i <= 9; i++) {
    await fillSend.getByRole('textbox', { name: 'The card’s words' }).fill(`Extra card ${i}`);
    const show = fillSend.getByRole('button', { name: '🪟 Show Cat' });
    assert(await until(() => show.isEnabled()), `no phones: 🪟 Show Cat can show card ${i}`);
    await show.click();
    await fillSend.locator('[data-card-said]').getByText(`Card ${i} sent to Cat`).waitFor();
  }
  await win2.getByText('Extra card 9').waitFor();
  assert(
    !(await fillSend.locator('[data-cards-full]').count()) && (await ct2.button.innerText()).trim() === '🤫 Cards · 9 out',
    'all nine are in the card window, and nothing says the phones are full',
  );
  // A quick card for Ann and Cat: 🪟 Show shows it to Cat alone, and the line under it copies it to Ann (its words are
  // gone from the form once it went).
  await fillSend.getByRole('button', { name: 'Ann', exact: true }).click();
  const FOR_BOTH = 'Extra card for two';
  await fillSend.getByRole('textbox', { name: 'The card’s words' }).fill(FOR_BOTH);
  await fillSend.getByRole('button', { name: '🪟 Show Cat' }).click();
  const fillSaid = fillSend.locator('[data-card-said]');
  await fillSaid.getByText('Card 10 sent to Cat').waitFor();
  await win2.getByText(FOR_BOTH).waitFor();
  assert(
    (await fillSaid.innerText()) === '✓ Card 10 sent to Cat · copy it to Ann (📋)',
    `shown to Cat: the line under it says to copy it to Ann (${await fillSaid.innerText()})`,
  );
  assert(
    !(await fillSend.getByRole('button', { name: '📋 Copy words', exact: true }).count()),
    'and the form’s 📋 Copy words, with nothing on the card now, is gone',
  );
  await fillSend.getByRole('button', { name: 'Copy Card 10’s words for Ann' }).click();
  const forAnn = `🤫 For Ann only (Card 10): ${FOR_BOTH}`;
  assert(
    await until(async () => (await solo.evaluate(() => navigator.clipboard.readText())) === forAnn, 5000),
    `its 📋 Copy words copies what went, for Ann (“${forAnn}”)`,
  );
  await solo.keyboard.press('Escape');
  await fillSend.waitFor({ state: 'detached' });
  await solo.keyboard.press('p');
  await solo.keyboard.press('3');
  await stageBoxIn(solo).locator('.tile[aria-label^="Movies for $200"]').click();
  const soloTile = hostPanelIn(solo).locator('[data-tile-cards] [data-tile-card="1"]');
  await soloTile.waitFor();
  assert(!(await soloTile.getByRole('button', { name: 'Send card 1' }).count()), 'no phones: a tile’s card has no 📤 Send');
  await soloTile.getByRole('button', { name: 'Show card 1 to Cat' }).click();
  await win2.getByText(TIP).waitFor();
  assert(
    (await soloTile.innerText()).includes('in the 🪟 card window'),
    'with the card window open for Cat (who picked it), 🪟 Show puts the tile’s card there, and its row says so',
  );
  const soloBadge = stageBoxIn(solo).locator('[data-private-badge]');
  assert(
    await until(
      async () =>
        (await soloBadge.count()) === 1 && (await soloBadge.innerText()).includes('Cat') && (await soloBadge.innerText()).includes('has a private question'),
    ),
    'the stream says Cat has a private question',
  );
  assert(!(await shownOf(solo, SECRETS)).length, 'one window: the host page holds none of the card’s words');
  // 🤫 Cards › Send a card with that card, to Cat, to last the round: it can go (the one out lasts only until the tile
  // closes), once. With no phones there's no ↻ Send again in Out now, so the box never sends the host there.
  await ct2.openSend();
  const tileSend = ct2.dialog;
  await tileSend.waitFor();
  await tileSend.getByRole('radio', { name: 'One made in the editor' }).check();
  await tileSend.getByRole('combobox', { name: 'The card to send' }).selectOption('q_tip/t1');
  await tileSend.getByRole('button', { name: 'Cat', exact: true }).click();
  await tileSend.getByRole('radio', { name: 'until the round ends' }).check();
  const showCat = tileSend.getByRole('button', { name: '🪟 Show Cat' });
  assert(await until(() => showCat.isEnabled()), 'out to Cat until the tile closes: 🪟 Show Cat can still make it last the round');
  await showCat.click();
  const said = await tileSend.locator('[data-card-said]').innerText();
  const label = said.match(/Card \d+/)?.[0];
  assert(!!label && said.includes('sent to Cat'), `it goes (${said})`);
  assert(await until(() => showCat.isDisabled()), 'and then 🪟 Show Cat is off: it’s out to her for as long');
  const already = await tileSend.locator('[data-card-already]').innerText();
  assert(
    already.includes(`${label} is out to them already`) && already.includes('↩ Take it back') && !already.includes('↻'),
    `it says to ↩ take it back first, never ↻ Send again, which isn’t there (${already})`,
  );
  await solo.keyboard.press('Escape');
  await tileSend.waitFor({ state: 'detached' });
  const soloOut = await ct2.openOutNow();
  assert(!(await soloOut.getByRole('button', { name: /^Send .* again$/ }).count()), 'the cards out offer no ↻ Send again');
  await soloOut.getByRole('button', { name: `Take ${label} back` }).click();
  await soloOut.locator(`[data-card-out="${label}"]`).waitFor({ state: 'detached' });
  // (The card window hears it a moment after the host page: until then it still shows both copies, and looking for the
  // card's words would find two.)
  assert(await until(async () => (await win2.getByText(TIP).count()) === 1), `${label} taken back: the card window shows the tile’s card alone`);
  await solo.keyboard.press('Escape');
  await soloOut.waitFor({ state: 'detached' });
  // Shift+Esc asks first (Cat saw the tile's card); left unanswered, ▦ Done ▶ board closes the tile.
  await solo.keyboard.press('Shift+Escape');
  await confirmStrip(solo).getByText('Put the tile back anyway?').waitFor();
  await flowButton(solo, 'done', '▦ Done ▶ board').click();
  await win2.getByText(TIP).waitFor({ state: 'detached' });
  assert(await win2.getByText('Extra card 9').isVisible(), 'the tile closed: its card goes from the card window (the round’s stay)');
  assert(!(await confirmStrip(solo).count()), 'and the question left unanswered goes with the tile');
  // (↶ Reopen opens it again as it was: its card went with it.)
  await solo.getByRole('button', { name: '↶ Reopen Movies $200' }).click();
  await soloTile.waitFor();
  assert(!(await confirmStrip(solo).count()), 'opened again, the tile asks nothing by itself');
  await solo.keyboard.press('Shift+Escape');
  await soloTile.waitFor({ state: 'detached' });

  await solo.keyboard.press('p');
  await solo.keyboard.press('1');
  await stageBoxIn(solo).locator('.tile[aria-label^="Movies for $400"]').click();
  const soloPartner = hostPanelIn(solo).locator('[data-partner-panel]');
  await soloPartner.getByText('Ann picked it.').waitFor();
  await solo.keyboard.press('3');
  await mainButton(solo).click();
  const pRow = soloPartner.locator('[data-card="1"]');
  await pRow.waitFor();
  assert(
    (await pRow.getByRole('button', { name: 'Card 1 to Cat', exact: true }).getAttribute('aria-pressed')) === 'true',
    'the partner clue’s card goes to Cat, the describer',
  );
  await pRow.getByRole('button', { name: 'Show card 1 to Cat' }).click();
  await win2.getByText(DESCRIBE).waitFor();
  assert(
    (await pRow.innerText()).includes('in the 🪟 card window'),
    'from the 📤 Hand out the cards row, 🪟 Show puts it in Cat’s card window, and the row says so',
  );
  assert(!(await shownOf(solo, SECRETS)).length && sockets === 0, 'the host page holds none of its words, and nothing went anywhere else');
  await win2.getByText('You’re the Describer').waitFor();
  assert(await win2.getByText('Describe it to Ann: don’t say what’s on it!').isVisible(), 'the card window says Cat’s part and what to do, as a phone does');
  // 🤫 Cards › Out now: it's a Card N row of its own (its buttons there), listed under the tile's 🤝 group too, as the
  // 🤝 box says it (its name and who), nothing more.
  const shownOut = await ct2.openOutNow();
  const shownLine = shownOut.locator('[data-partner-group] [data-partner-shown]');
  assert(await until(async () => (await shownLine.count()) === 1), 'Out now: the 🤝 group lists the card shown in the 🪟 card window');
  const shownLabel = (await shownLine.getAttribute('data-partner-shown')) ?? '';
  assert(
    /^Card \d+$/.test(shownLabel) &&
      (await shownOut.locator(`[data-card-out="${shownLabel}"]`).count()) === 1 &&
      (await shownLine.innerText()).includes('Cat') &&
      (await shownLine.innerText()).includes('🪟 card window') &&
      !(await shownLine.getByRole('button').count()),
    `its own row stays (${shownLabel}), and the group's line only says it (${await shownLine.innerText()})`,
  );
  await solo.keyboard.press('Escape');
  await shownOut.waitFor({ state: 'detached' });
  // Cat saw it: ↩ Put back (keep tile) asks first, as with phones, in the panel (nothing goes over the stage).
  await solo.keyboard.press('Shift+Escape');
  const keepAsk = confirmStrip(solo);
  await keepAsk.waitFor();
  assert(
    /went to Cat\. Put the tile back anyway\?/.test(await keepAsk.innerText()) && !(await solo.getByRole('alertdialog').count()),
    `Shift+Esc asks first, in the panel (${(await keepAsk.innerText()).replace(/\s+/g, ' ')})`,
  );
  await keepAsk.getByRole('button', { name: 'Keep playing' }).click();
  await keepAsk.waitFor({ state: 'detached' });
  assert((await soloPartner.count()) === 1 && (await win2.getByText(DESCRIBE).count()) === 1, 'Keep playing: the tile stays open, its card in the card window');
  await solo.keyboard.press('r');
  await solo.keyboard.press('Escape');
  await win2.getByText(DESCRIBE).waitFor({ state: 'detached' });
  assert(true, 'the tile closed: the partner clue’s card goes from the card window');

  assert(!errors.length, `no page errors (${errors.join('; ')})`);
  console.log('Card action tests passed');
} catch (e) {
  await failureShots('cardaction', browser);
  throw e;
} finally {
  await browser?.close();
  buzzer.stop();
}
