// What viewers see in single-window mode, and around the game: the honest "viewers can see this" warnings, the stage
// keeping its size (a clue opening, the Final's steps), the in-panel key list, score pops, the stream cards (Starting
// soon with a countdown, back to its own words about 30 s after 0, the cover), the clue caption, the Final's scores and wager ticks, and 📋 Copy standings; a
// crowded 720p game; 12 players with phone buzzers (the join code only where people can buzz, a roll-off for 12,
// the ✔ marks, a long tie heading on the end screen); and wheel and dice tiles in buzzer mode (the question, the buzzers
// and the countdown wait for the tile's own tool, and only for it; Done and Cancel take it down, Esc waits for its spin,
// the keys go back to its main button, a reload keeps it the tile's own), a countdown started under the cover, Undo bringing
// back a countdown, everyone missing, and the stage's size with a long host note, the buzzers' row and a Daily Double;
// TIME'S UP joined partway in a window reloaded during it, and not shown again in one reloaded after it. A reload
// mid-game in one window (the window on stream) opens on the game's cover card, never the editor with the clues still
// to play: Resume game (covered again if it was), or Go to the editor.
// 🎨 Plates Top and Hidden, one window: a score pop inside the bar's band, the Final following the setting, and its
// reveal card one width from a short name to a long one.
// On Pastel, one window: a clue zooming in over the board's background, white tool titles, a long cover text, and no
// lit tile under a still, hidden cursor.
// ⚖ Rules during the game: 📺 On stream at its foot (the cover's words change on stream at once, an editor step), and in
// one window no join code in it. A hint with the controls hidden in one window pulses the Show controls pill.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  addClassicRounds,
  anyway,
  appFile,
  assert,
  boardIn,
  boardTilesIn,
  checkItem,
  confirmStrip,
  failureShots,
  finalControlsIn,
  flowButton,
  flowIs,
  goOnCheck,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  mainButton,
  mainLabel,
  noSelection,
  notYet,
  openGameFile,
  openOnStream,
  playerRowsIn,
  playWithPlayers,
  quick,
  resultsPath,
  revealAnyway,
  roundNavIn,
  section,
  selectedWords,
  showChecklist,
  stageBoxIn,
  startNewGame,
  statusBarIn,
  statusLineIn,
  stored,
  toastsIn,
  until,
} from './helpers.mjs';

/**
 * A row of the end screen or the Scoreboard given a very long name and a negative score (its text set in place, as a
 * wide theme font would make it): the score stays on one line, the name is cut with "…", and the row is as tall as the
 * others. (The score used to wrap, its "−" above "$300", in a row taller than the rest.)
 */
async function scoresStayOneLine(rows, what) {
  const got = await rows.evaluateAll((els) => {
    const row = els.at(-1);
    row.querySelector('.nm').textContent = 'Bartholomew Fitzgerald-Worthington III of House Featherstonehaugh';
    row.querySelector('.sc').textContent = '−$300';
    const lines = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    };
    const nm = row.querySelector('.nm');
    return {
      lines: Math.max(...els.map((e) => lines(e.querySelector('.sc')))),
      cut: nm.scrollWidth > nm.clientWidth,
      heights: [...new Set(els.map((e) => e.offsetHeight))],
    };
  });
  assert(
    got.lines === 1 && got.cut && Math.max(...got.heights) - Math.min(...got.heights) <= 2,
    `${what}: a negative score beside a very long name stays on one line, the name cut, the rows one height (${JSON.stringify(got)})`,
  );
}

const file = appFile();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await context.newPage();
const errors = [];
const dialogs = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => (dialogs.push(d.message()), d.accept()));
const stageSize = async () => {
  await page.waitForTimeout(400);
  const b = await stageBoxIn(page).locator('.stage').boundingBox();
  return `${Math.round(b.width)}x${Math.round(b.height)}`;
};
const nextRound = async () => {
  await page.waitForTimeout(450);
  await roundNavIn(page).locator('button').last().click();
  await page.waitForTimeout(450);
  const yes = leaveAnswer(page);
  if (await yes.isVisible()) await yes.click();
};

/**
 * A light theme (Pastel) in one window at 1280×720: a clue zooms in over the board's own background (no black flash),
 * the tools' titles on their dark pills in white as the Scoreboard's, a short wheel title on one line, a long cover
 * text kept off the stage's edges, and no tile lit under a still, hidden cursor with the controls hidden.
 */
async function pastelStage() {
  section('Pastel in one window at 1280×720');
  const slide = (t) => ({
    background: {},
    elements: [
      {
        id: `t${Math.random().toString(36).slice(2)}`,
        kind: 'text',
        text: t,
        x: 120,
        y: 90,
        w: 1680,
        h: 900,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        font: 'Arial',
        size: 110,
        weight: 700,
        italic: false,
        underline: false,
        uppercase: false,
        color: '#4a3b5c',
        align: 'center',
        vAlign: 'middle',
        lineHeight: 1.2,
        letterSpacing: 0,
        autoFit: true,
      },
    ],
  });
  const values = [200, 400];
  const game = {
    id: 'g_pastel',
    version: 2,
    title: 'Pastel',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 30,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      stream: { coverText: 'Technical difficulties — the host is fighting the cat for the keyboard, back in a few minutes!' },
    },
    players: ['Ann', 'Bob'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#56b4e9', '#d55e00'][i] })),
    rounds: [
      {
        id: 'r_b',
        name: 'Board',
        mode: 'board',
        values,
        dailyDoubleCount: 0,
        categories: ['One', 'Two'].map((title, c) => ({
          id: `c${c}`,
          title,
          clues: values.map((v, r) => ({
            id: `q${c}_${r}`,
            value: null,
            type: 'standard',
            questionSlide: slide(`Clue ${c}-${r}`),
            answerSlide: slide(`Answer ${c}-${r}`),
          })),
        })),
      },
    ],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {
      preset: 'pastel',
      tile: '#ffd6e7',
      tileUsed: '#f5ecf1',
      boardGap: '#fff7fb',
      value: '#7a4cff',
      boardText: '#4a3b5c',
      stageText: '#4a3b5c',
      boardFont: "'Comic Neue', 'Comic Sans MS', cursive",
      valueFont: "'Comic Neue', 'Comic Sans MS', cursive",
      glow: 'none',
      scoreBar: 'bottom',
      scoreBarBg: '#fce4ef',
    },
  };
  const gameFile = resultsPath('stream-pastel.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[pastel] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  await host.getByRole('button', { name: '▶ Play' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  const st = (sel) => stageBoxIn(host).locator(sel);
  await st('.board .tile').first().waitFor();
  await host.waitForTimeout(400);
  const boardBg = await st('.board-bg').evaluate((e) => getComputedStyle(e).backgroundColor);
  /** What's painted at the stage's top-left corner (just inside it): the clue, its stage, or something else on it. */
  const corner = () =>
    host.evaluate(() => {
      const stage = document.querySelector('.stage-box .stage');
      const r = stage.getBoundingClientRect();
      const els = document.elementsFromPoint(r.left + 3, r.top + 3).filter((e) => !e.closest('.full'));
      const at = els[0];
      return at === stage ? `the stage, ${getComputedStyle(stage).backgroundColor}` : getComputedStyle(at).backgroundColor;
    });

  // A clue zooming in: the board's background stays behind it while it grows (paused partway), not the stage's black.
  await st('.tile[data-clue="q1_0"]').click();
  await host.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  const small = await host.evaluate(() => {
    const full = document.querySelector('.stage-box .full')?.getBoundingClientRect();
    return !!full && full.width < document.querySelector('.stage-box .stage').getBoundingClientRect().width * 0.9;
  });
  const zooming = await corner();
  await host.evaluate(() => document.getAnimations().forEach((a) => a.play()));
  assert(small && zooming === boardBg, `a clue zooming in on Pastel has the board's background round it (${zooming}), not black`);
  await st('.full[data-slide="1"]').waitFor();
  await host.waitForTimeout(600);
  // And back to the board: it fades in over its own background too (paused partway), not over the stage's black.
  await host.keyboard.press('Escape');
  await host.waitForFunction(() => document.querySelector('.stage-box .board-screen'));
  await host.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  const back = await host.evaluate(() => {
    const stage = document.querySelector('.stage-box .stage');
    const r = stage.getBoundingClientRect();
    const fading = Number(getComputedStyle(document.querySelector('.stage-box .board-screen')).opacity);
    // (What's under the fading board: not the board itself.)
    const at = document.elementsFromPoint(r.left + 3, r.top + 3).filter((e) => !e.closest('.board-screen'))[0];
    return { fading, under: at === stage ? `the stage, ${getComputedStyle(stage).backgroundColor}` : getComputedStyle(at).backgroundColor };
  });
  await host.evaluate(() => document.getAnimations().forEach((a) => a.play()));
  assert(
    back.fading < 1 && back.under === boardBg,
    `back on the board, it fades in over its own background (${back.under}, at opacity ${back.fading}), not black`,
  );
  await st('.board .tile').first().waitFor();
  await host.waitForTimeout(400);

  // The tools' titles: white on their dark pills (Pastel's purple is too dark there), as the Scores heading.
  const pill = () =>
    st('.ov .title').evaluate((e) => {
      const stage = document.querySelector('.stage-box .stage').getBoundingClientRect();
      const k = stage.width / 1920;
      const range = document.createRange();
      range.selectNodeContents(e);
      return { color: getComputedStyle(e).color, lines: range.getClientRects().length, right: Math.round((e.getBoundingClientRect().right - stage.left) / k) };
    });
  await host.getByRole('button', { name: '🎡 Wheel' }).click();
  await host.getByRole('button', { name: '🗂 Pick a category', exact: true }).click();
  await st('.ov .title').waitFor();
  await host.waitForTimeout(800);
  const wheelTitle = await pill();
  assert(wheelTitle.color === 'rgb(255, 255, 255)', `the wheel's title is white on its pill (${wheelTitle.color})`);
  assert(
    wheelTitle.lines === 1 && wheelTitle.right <= 700,
    `“Pick a category” fits on one line, clear of the wheel (${wheelTitle.lines} lines, to x=${wheelTitle.right})`,
  );
  await host.keyboard.press('Escape');
  await st('.ov').waitFor({ state: 'detached' });
  await host.getByRole('button', { name: '🎲 Dice' }).click();
  await host.getByRole('button', { name: 'd6', exact: true }).click();
  await st('.ov .title').waitFor();
  const diceTitle = await pill();
  assert(diceTitle.color === 'rgb(255, 255, 255)', `and so is the dice's (${diceTitle.color})`);
  // (Esc waits for the roll to land.)
  await host.waitForTimeout(2500);
  await host.keyboard.press('Escape');
  await st('.ov').waitFor({ state: 'detached' });

  // A long cover text: next to the ❚❚, kept off the stage's sides, in three lines at most (wide ones: in four, the card
  // ran off the stage with a banner and the join line).
  await host.keyboard.press('k');
  await st('.cover-card').waitFor();
  await host.waitForTimeout(500);
  const cover = await st('.cover-card').evaluate((e) => {
    const stage = document.querySelector('.stage-box .stage').getBoundingClientRect();
    const k = stage.width / 1920;
    // (Its words' line boxes, not the ❚❚.)
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const rects = [];
    while (walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      rects.push(...[...range.getClientRects()].filter((r) => r.width > 0));
    }
    const pause = e.querySelector('.pause').getBoundingClientRect();
    const words = e.querySelector('.cover-text');
    return {
      left: Math.round((pause.left - stage.left) / k),
      right: Math.round((Math.max(...rects.map((r) => r.right)) - stage.left) / k),
      lines: new Set(rects.map((r) => Math.round(r.top))).size,
      size: parseFloat(getComputedStyle(words).fontSize),
    };
  });
  assert(
    cover.left >= 120 && cover.right <= 1800 && cover.lines <= 3 && cover.size >= 100,
    `a long cover text keeps off the stage's sides, ❚❚ to its last word (x=${cover.left} to ${cover.right} of 1920), in ${cover.lines} lines at ${cover.size}px`,
  );
  // With the tallest banner over it and the phones' join card (its QR code, the code, the link) under it, the whole card is still on the stage. (Both
  // put in by hand: a phone room needs the buzzer server.)
  const column = await st('.cover-in').evaluate((e) => {
    const img = document.createElement('div');
    img.style.cssText = 'width: 1400px; height: 300px; flex: none';
    img.className = e.querySelector('.cover-card').className.replace('cover-card', 'card-img');
    e.prepend(img);
    const join = document.createElement('div');
    join.className = e.querySelector('.cover-card').className.replace('cover-card', 'join cover-join');
    join.innerHTML =
      '<svg class="qr" width="200" height="200"></svg><div class="join-text"><div class="join-how">📱 Join on your phone</div>' +
      '<div class="join-code"><b>ABCD</b></div><div class="join-link">buzz.example/ABCD</div></div>';
    e.append(join);
    const stage = document.querySelector('.stage-box .stage').getBoundingClientRect();
    const k = stage.width / 1920;
    const r = e.getBoundingClientRect();
    const said = {
      top: Math.round((r.top - stage.top) / k),
      bottom: Math.round((r.bottom - stage.top) / k),
      joinH: Math.round(join.getBoundingClientRect().height / k),
    };
    img.remove();
    join.remove();
    return said;
  });
  assert(
    column.top >= 0 && column.bottom <= 1080 && column.joinH > 20,
    `and with a 300px banner and the join card it fits the stage (y=${column.top} to ${column.bottom} of 1080)`,
  );
  await host.keyboard.press('k');
  await st('.cover').waitFor({ state: 'detached' });

  // Controls hidden (H), the mouse left still on a tile: its cursor goes, and the tile isn't lit for viewers either.
  await host.keyboard.press('h');
  await host.locator('.play > .panel').waitFor({ state: 'detached' });
  const tile = await st('.tile[data-clue="q0_1"]').boundingBox();
  await host.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
  await host.mouse.move(tile.x + tile.width / 2 + 4, tile.y + tile.height / 2);
  const lit = () => st('.tile[data-clue="q0_1"]').evaluate((e) => getComputedStyle(e).filter);
  await host.locator('.play.still').waitFor({ state: 'detached' });
  await host.waitForTimeout(300);
  const moving = await lit();
  await host.locator('.play.still').waitFor();
  await host.waitForTimeout(300);
  const still = await lit();
  assert(
    moving === 'brightness(1.25)' && still === 'none',
    `a tile under the mouse lights up while it moves (${moving}), not once it's still with the controls hidden (${still})`,
  );
  await host.keyboard.press('h');
  await ctx.close();
}

/**
 * A crowded game on a 720p stream: 12 players with long names and big scores, a board of 10 categories with long
 * names. Nothing viewers need is cut off, shrunk past reading, or covered.
 */
async function crowd() {
  section('A crowded game at 1280×720');
  const NAMES = [
    'xXx_DarkLord_Skibidi_420_xXx',
    'TheRealMcCoy Bartholomew',
    'Cat',
    'Mrs. Featherstonehaugh',
    'EveEveEveEveEveEve',
    'Fay',
    'Gustavo Fring Fan Club',
    'Hal',
    'Ivy-Rose Montgomery',
    'JJ',
    'Kimberly Kardashian',
    'Louis the Fourteenth',
  ];
  const SCORES = [12400, -3200, 800, 0, 25600, 1000000, -400, 600, 200, 1600, 3000, 99999];
  const COLORS = ['#e6194b', '#56b4e9', '#f0e442', '#1f3a93', '#d55e00', '#f2f2f2', '#009e73', '#cc79a7', '#911eb4', '#9a6324', '#bfef45', '#f032e6'];
  const CATS = [
    'Famous Internet Personalities of the 2010s',
    'Skibidi Lore',
    'Minecraft Speedrunning Strategies',
    'Rizz',
    'Things That Happened Only in Ohio',
    'Anime Openings',
    'Supercalifragilisticexpialidocious Words',
    'Gen Alpha Slang Dictionary',
    'Twitch Streamers',
    'Memes',
  ];
  const LONG =
    'This streamer once spent forty-eight consecutive hours playing the same level of a notoriously difficult platformer while chat voted on every single jump he made';
  const text = (t) => ({
    id: `t${Math.random().toString(36).slice(2)}`,
    kind: 'text',
    text: t,
    x: 120,
    y: 90,
    w: 1680,
    h: 900,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    font: 'Arial',
    size: 110,
    weight: 700,
    italic: false,
    underline: false,
    uppercase: true,
    color: '#ffffff',
    align: 'center',
    vAlign: 'middle',
    lineHeight: 1.2,
    letterSpacing: 0,
    shadow: { color: '#000000', x: 6, y: 6, blur: 0 },
    autoFit: true,
  });
  const values = [200, 400, 600, 800, 1000];
  const game = {
    id: 'g_crowd',
    version: 2,
    title: 'Crowded',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 30,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'click' },
      maxPlayers: 12,
      stream: { clueCaption: true },
    },
    players: NAMES.map((name, i) => ({ id: `p${i + 1}`, name, color: COLORS[i], startScore: SCORES[i] })),
    rounds: [
      {
        id: 'r_big',
        name: 'Big board',
        mode: 'board',
        values,
        dailyDoubleCount: 0,
        categories: CATS.map((title, c) => ({
          id: `c${c}`,
          title,
          clues: values.map((v, r) => ({
            id: `q${c}_${r}`,
            value: null,
            type: 'standard',
            questionSlide: {
              background: {},
              elements: [
                c === 2 && r === 0
                  ? { ...text('Top right title'), x: 1000, y: 20, w: 900, h: 200, vAlign: 'top', size: 80 }
                  : text(c + r ? `Clue ${c}-${r}` : LONG),
              ],
            },
            answerSlide: { background: {}, elements: [text(`Answer ${c}-${r}`)] },
            ...(c === 1 && r === 0 ? { timerSeconds: 45 } : {}),
          })),
        })),
      },
    ],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: {},
  };
  const gameFile = resultsPath('stream-crowd.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[crowd] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  await showChecklist(host);
  await host.locator('nav .problem', { hasText: 'Big board' }).waitFor();
  const line = host.locator('nav .problem', { hasText: 'Big board' });
  const tooLong = (await line.getAttribute('title')) ?? (await line.innerText());
  assert(tooLong.includes('too long to read on the board'), 'the editor’s checklist says which category names are too long for the board');
  await host.getByRole('button', { name: '▶ Play' }).click();
  await host.getByRole('button', { name: 'Start game ▶' }).waitFor();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud.on('pageerror', (e) => errors.push(`[crowd audience] ${e.message}`));
  await aud.setViewportSize({ width: 1280, height: 720 });
  await host.getByRole('button', { name: 'Start game ▶' }).click();
  await host.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(aud).locator('.header .title').first().waitFor();
  await aud.waitForTimeout(800);

  // Every score whole on its plate (none cut to "$1,60"), and every name on one line ("…" if it must).
  const clipped = (loc) =>
    loc.evaluateAll(
      (els) =>
        els.filter((e) => {
          const box = e.closest('.plate').getBoundingClientRect();
          const r = e.getBoundingClientRect();
          return e.scrollWidth > e.clientWidth + 1 || r.left < box.left - 1 || r.right > box.right + 1;
        }).length,
    );
  assert((await aud.locator('.plate').count()) === 12 && (await clipped(aud.locator('.plate .score .nm'))) === 0, '12 players at 1280: no score is cut off');
  const nameRows = await aud.locator('.plate .name').evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().height)))]);
  assert(nameRows.length === 1, `every name row is the same height (${nameRows.join(', ')})`);
  const nameSizes = await aud.locator('.plate .name .fit').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  assert(Math.min(...nameSizes) >= 28, `names stay readable (${Math.min(...nameSizes)}px at the smallest, in stage pixels)`);

  // Ten columns of values: all whole, one size for the board, not shrunk to nothing.
  const vals = await boardTilesIn(boardIn(aud))
    .locator('.face')
    .evaluateAll((els) => els.map((e) => ({ size: parseFloat(getComputedStyle(e).fontSize), over: e.firstElementChild.scrollWidth > e.clientWidth + 1 })));
  assert(vals.length === 50 && !vals.some((v) => v.over), '10 categories: every value fits its tile');
  assert(new Set(vals.map((v) => v.size)).size === 1 && vals[0].size >= 40, `one size for every value on the board (${vals[0].size}px)`);
  const cats = await boardIn(aud)
    .locator('.header .title')
    .evaluateAll((els) => els.map((e) => ({ name: e.textContent.replace(/\u00ad/g, ''), px: parseFloat(getComputedStyle(e).fontSize) })));
  // (No more than the editor's checklist called too long for a 10-column board go smaller, and never below 20.)
  const flagged = Number(tooLong.match(/(\d+) category names are too long/)?.[1] ?? 1);
  const small = cats.filter((c) => c.px < 30);
  assert(
    cats.length === 10 && small.length <= flagged && Math.min(...cats.map((c) => c.px)) >= 20,
    `category names stay at 30 stage px or more, but for those the checklist called too long (${flagged}: ${cats.map((c) => `${c.name} ${c.px}`).join(', ')})`,
  );
  // A word is broken only when it can't be whole even at 20 px, and never leaves fewer than 4 letters on a line
  // ("SUPERCALI-FRAGI-…", never "UNIVE-RSE").
  const broken = await boardIn(aud)
    .locator('.header .title > div')
    .evaluateAll((els) =>
      els.flatMap((inner) => {
        const node = inner.firstChild;
        const text = node?.textContent ?? '';
        const tops = [...text].map((_, i) => {
          const r = document.createRange();
          r.setStart(node, i);
          r.setEnd(node, i + 1);
          // (Its last box: a letter just after a break also has an empty one at the end of the line before.)
          const boxes = r.getClientRects();
          return Math.round(boxes[boxes.length - 1]?.top ?? 0);
        });
        const out = [];
        let at = 0;
        for (const word of text.split(' ')) {
          const lines = [];
          [...word].forEach((c, i) => {
            if (c === '\u00ad') return;
            const t = tops[at + i];
            if (!lines.length || lines[lines.length - 1].t !== t) lines.push({ t, s: '' });
            lines[lines.length - 1].s += c;
          });
          at += word.length + 1;
          if (lines.length < 2) continue;
          const probe = document.createElement('span');
          probe.textContent = word.replace(/\u00ad/g, '');
          probe.style.cssText = 'position:absolute;white-space:nowrap;font-size:20px';
          inner.append(probe);
          const whole = probe.offsetWidth <= inner.parentElement.clientWidth;
          probe.remove();
          out.push({ pieces: lines.map((l) => l.s), whole });
        }
        return out;
      }),
    );
  assert(
    broken.length > 0 && broken.every((b) => !b.whole && b.pieces.every((p) => p.length >= 4)),
    `long words on the board break only when they must, at 4 letters or more a piece (${broken.map((b) => b.pieces.join('-')).join(', ')})`,
  );
  const catsOver = await boardIn(aud)
    .locator('.header .title')
    .evaluateAll((els) =>
      els
        .filter((e) => e.firstElementChild.scrollHeight > e.clientHeight + 1)
        .map((e) => `${e.textContent} ${e.firstElementChild.scrollHeight}/${e.clientHeight} ${e.style.fontSize} ${e.style.hyphens}`),
    );
  assert(catsOver.length === 0, `and they all fit their cells ${catsOver.join(' | ')}`);

  // The mouse left still over the board (after the click that allows sound): the cursor goes, over a tile too.
  const t5 = await boardTilesIn(boardIn(aud)).nth(5).boundingBox();
  const at = { x: t5.x + t5.width / 2, y: t5.y + t5.height / 2 };
  await aud.mouse.move(at.x, at.y);
  await aud.locator('.aud.idle').waitFor();
  const idleCursor = await aud.evaluate(({ x, y }) => {
    const e = document.elementFromPoint(x, y);
    return `${e.closest('.tile') ? 'tile' : e.className}: ${getComputedStyle(e).cursor}`;
  }, at);
  assert(idleCursor === 'tile: none', `the audience window hides the cursor over a tile once the mouse is still (${idleCursor})`);

  // The ▭ scores window (a lower third): no score cut off there either, the countdown beside them.
  const [sc] = await Promise.all([host.waitForEvent('popup'), host.keyboard.press('Shift+A')]);
  await sc.setViewportSize({ width: 1280, height: 240 });
  await sc.locator('.plate').first().waitFor();
  await sc.waitForTimeout(500);
  assert((await clipped(sc.locator('.plate .score .nm'))) === 0, 'the ▭ scores window cuts no score off');

  // A countdown on the board sits at the end of the score bar: over no category, tile or score plate.
  await host.bringToFront();
  await host.keyboard.press('t');
  await aud.locator('.timer').waitFor();
  await aud.waitForTimeout(400);
  const covered = await aud.evaluate(() => {
    const t = document.querySelector('.timer').getBoundingClientRect();
    const over = (b) => b.right > t.left && b.left < t.right && b.bottom > t.top && b.top < t.bottom;
    return [...document.querySelectorAll('.board .header, .board .tile, .plate')]
      .filter((e) => over(e.getBoundingClientRect()))
      .map((e) => e.textContent.trim().slice(0, 30));
  });
  assert(!covered.length, `a countdown on the board covers no category, tile or plate (${covered.join(' | ')})`);

  // A long clue with the countdown up: the countdown never covers its first line (the slide moves down under it if its
  // words reach the countdown's corner; else the countdown goes over the empty corner).
  await boardTilesIn(boardIn(stageBoxIn(host)))
    .first()
    .click();
  await aud.locator('.slide-area').waitFor();
  await host.keyboard.press('t');
  await aud.locator('.timer').waitFor();
  await aud.waitForTimeout(600);
  const timer = await aud.locator('.timer').boundingBox();
  const words = await aud.locator('.slide-area .inner').boundingBox();
  assert(
    words.y >= timer.y + timer.height,
    `the countdown doesn’t cover the clue’s first line (timer ends at ${Math.round(timer.y + timer.height)}, the words start at ${Math.round(words.y)})`,
  );
  assert((await sc.locator('.clock .timer').count()) === 1, 'the scores window shows the countdown too');
  const caption = await aud.locator('.caption').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  assert(caption >= 44, `the clue caption is big enough to read on a scaled-down stream (${caption}px)`);
  await host.keyboard.press('t');
  // Two windows: the host's own column selects, to copy into chat, and Ctrl+A doesn't take in the rest of the page. A
  // double-click on the audience window (full screen) turns nothing blue there.
  await host.locator('.info .a').dblclick({ position: { x: 4, y: 8 } });
  await host.keyboard.press('Control+a');
  assert(
    (await selectedWords(host)) === 'Answer',
    `two windows: a word of the answer in the host's column selects, and Ctrl+A selects nothing more (${await selectedWords(host)})`,
  );
  await aud.locator('.slide-area .inner').dblclick();
  assert(await noSelection(aud), `a double-click on the audience window selects nothing (${await selectedWords(aud)})`);
  await aud.locator('.slide-area .inner').dblclick();

  // A pop for the last player (a long name): it stays on the stage, above the caption, and its points always show.
  await playerRowsIn(host).nth(11).locator('.sel').click();
  await host.keyboard.press('Enter');
  await aud.locator('.pop').waitFor();
  // (Once it has flown in.)
  await aud.waitForTimeout(400);
  const pop = await aud.locator('.pop').boundingBox();
  const cap = await aud.locator('.caption').boundingBox();
  assert(
    pop.x >= 0 && pop.x + pop.width <= 1280 && pop.y + pop.height <= cap.y,
    `the score pop stays on the stage, above the caption (${JSON.stringify(pop)})`,
  );
  assert((await aud.locator('.pop .amt').innerText()).includes('$200'), 'with its points shown in full');
  await host.keyboard.press('Escape');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  await aud.waitForTimeout(300);
  // (The pop at the foot fades as the one on the plate comes: the plate's.)
  const onBar = await aud.locator('.pop:not([inert])').boundingBox();
  assert(onBar.x >= 0 && onBar.x + onBar.width <= 1280.5, `back on the board, the pop over the last plate stays on the stage (${JSON.stringify(onBar)})`);
  // It stays on its own plate: never over the next plate's name (12 narrow plates: its long name gives way, the points
  // show whole).
  const popOver = await aud.evaluate(() => {
    const pop = document.querySelector('.pop.anchored');
    const plates = [...document.querySelectorAll('.plate')].map((p) => p.getBoundingClientRect());
    const r = pop.getBoundingClientRect();
    const who = pop.querySelector('.who');
    const amt = pop.querySelector('.amt');
    return {
      left: Math.round(r.left),
      prevRight: Math.round(plates[10].right),
      own: [Math.round(plates[11].left), Math.round(plates[11].right)],
      right: Math.round(r.right),
      nudge: pop.style.getPropertyValue('--nudge'),
      named: !!who && getComputedStyle(who).display !== 'none',
      amtWhole: amt.scrollWidth <= amt.clientWidth + 1 && amt.getBoundingClientRect().right <= r.right + 0.5,
    };
  });
  assert(
    popOver.left >= popOver.prevRight && popOver.amtWhole,
    `a score pop on the board stays off the next plate's name, its points whole (${JSON.stringify(popOver)})`,
  );
  if (process.env.SHOTS) await aud.screenshot({ path: `${process.env.SHOTS}/stream-crowd.png` });

  // TIME'S UP slams in once, when the countdown runs out: an audience window reloaded during its moment joins it where
  // it is by then, and one reloaded after it (or the scores window) shows only the red 0 clock. (On a clue: the board's
  // status line has no ⏱️ box, no clock fits there.)
  const secs = host.getByLabel('Countdown seconds');
  const crowdTile = (id) => boardIn(stageBoxIn(host)).locator(`.tile[data-clue="${id}"]`);
  assert((await secs.count()) === 0, 'the board’s status line has no ⏱️ seconds box');
  await crowdTile('q2_1').click();
  await host.locator('.tc button', { hasText: 'Start 30s' }).waitFor();
  await secs.fill('1');
  await secs.press('Enter');
  await aud.locator('.timesup').waitFor();
  await host.locator('.tc .left.done').waitFor();
  await aud.reload();
  await aud.locator('.timer.done').waitFor();
  // (Its animations start partway, by a negative delay; or it's gone already, if the reload outlasted its moment.)
  const joined = await aud.evaluate(() => {
    const e = document.querySelector('.timesup');
    return e ? getComputedStyle(e).animationDelay : 'gone';
  });
  assert(
    joined === 'gone' || joined.startsWith('-'),
    `an audience window reloaded during TIME'S UP joins it partway, rather than slamming it in again (${joined})`,
  );
  // Its moment is counted from the host's 0, the same in every window: once it's over here, a reload doesn't bring it back.
  await aud.locator('.timesup').waitFor({ state: 'detached' });
  await aud.reload();
  await aud.locator('.timer.done').waitFor();
  assert((await aud.locator('.timesup').count()) === 0, "a reloaded audience window shows the countdown at 0, without TIME'S UP again");
  await sc.reload();
  await sc.locator('.clock .timer.done').waitFor();
  assert((await sc.locator('.timesup').count()) === 0, 'so does a reloaded scores window');

  // Seconds typed in the ⏱️ box are for that moment only: 300 typed on one clue, the next clue's ⏱️ Start (and T) is that
  // clue's own countdown again, not 300.
  await host.getByRole('button', { name: 'Hide countdown' }).click();
  await secs.fill('300');
  await host.locator('.tc button', { hasText: 'Start 300s' }).waitFor();
  await secs.press('Enter');
  // Past a minute it reads m:ss, on the stage and in the host panel: 5:00, then 4:59… (The new countdown's, not the last
  // one's 0 still going away.) On the stage it keeps in its box.
  const started = await aud
    .waitForFunction(() => /^(5:00|4:5\d)$/.test(document.querySelector('.timer:not(.done) .num')?.textContent?.trim() ?? ''), null, { timeout: 3000 })
    .then(
      () => true,
      () => false,
    );
  const panelSays = (await host.locator('.tc .left').innerText()).trim();
  const fits = await aud.locator('.timer:not(.done) .num').evaluate((e) => e.scrollWidth <= e.clientWidth + 1);
  assert(
    started && /^(5:00|4:5\d)$/.test(panelSays) && fits,
    `a countdown of 300 seconds typed on one clue reads 5:00 on the stage and in the host panel (${await aud.locator('.timer .num').innerText()} / ${panelSays}), whole in its box`,
  );
  await playerRowsIn(host).nth(2).locator('.sel').click();
  await host.keyboard.press('Enter');
  await host.keyboard.press('Escape');
  await crowdTile('q1_0').waitFor();
  await crowdTile('q1_0').click();
  await statusLineIn(host, { hasText: 'Answer hidden' }).waitFor();
  if (await host.getByRole('button', { name: 'Hide countdown' }).isVisible()) await host.getByRole('button', { name: 'Hide countdown' }).click();
  await host.locator('.tc button', { hasText: /^Start \d+s$/ }).waitFor();
  assert(
    (await host.locator('.tc button', { hasText: /^Start \d+s$/ }).innerText()) === 'Start 45s' && (await secs.inputValue()) === '',
    `the next clue's ⏱️ Start is its own 45 s, with the box empty (${await host.locator('.tc button', { hasText: /^Start \d+s$/ }).innerText()}, box “${await secs.inputValue()}”)`,
  );
  await host.keyboard.press('t');
  await aud.locator('.timer .num').waitFor();
  const own = +(await aud.locator('.timer .num').innerText());
  assert(own > 40 && own <= 45, `and T starts that clue's own 45 s (${own})`);
  // Its words in the middle: the countdown goes over the slide's empty corner, the slide stays full size and still.
  const slideScale = async () => {
    await aud.waitForTimeout(600);
    return aud.locator('.slide-area').evaluate((e) => getComputedStyle(e).scale);
  };
  const midScale = await slideScale();
  assert(midScale === 'none' || midScale === '1', `a clue with its words in the middle keeps its size under the countdown (scale ${midScale})`);
  await host.keyboard.press('t');
  // A clue whose title runs into the countdown's corner moves down under it, as before.
  await host.keyboard.press('Escape');
  await crowdTile('q2_0').click();
  await aud.locator('.slide-area', { hasText: 'Top right title' }).waitFor();
  await host.keyboard.press('t');
  await aud.locator('.timer .num').waitFor();
  const cornerScale = await slideScale();
  const titleBox = await aud.locator('.slide-area .inner').boundingBox();
  const clock = await aud.locator('.timer').boundingBox();
  assert(
    Math.abs(parseFloat(cornerScale) - 0.824) < 0.01 && titleBox.y >= clock.y + clock.height,
    `a clue with its title in the countdown's corner moves down under it (scale ${cornerScale}; title at ${Math.round(titleBox.y)}, the clock ends at ${Math.round(clock.y + clock.height)})`,
  );
  await host.keyboard.press('t');

  // The builder opened again mid-game in another tab (a bookmark, the file double-clicked): it says a game is being
  // played in this one, and that taking over closes its audience window. Closing it leaves the stream as it was.
  const other = await ctx.newPage();
  other.on('pageerror', (e) => errors.push(`[crowd, second tab] ${e.message}`));
  await other.goto(pathToFileURL(file).href);
  await other.getByRole('heading', { name: 'A game is being played in the other tab' }).waitFor();
  assert(
    (await other.getByText(/stops the game being played there .* and closes the audience window there, so a stream showing it goes dark/).count()) === 1 &&
      (await other.getByRole('button', { name: 'Stop that game and edit here…' }).count()) === 1,
    'a second tab opened mid-game says taking over stops the game and closes its audience window',
  );
  await other.close();
  assert(!aud.isClosed() && (await playerRowsIn(host).count()) === 12, 'closing that tab leaves the game and its audience window as they were');
  // Words selected in the host's column don't stay blue once the audience window closes (this window is the stream then).
  await host.locator('.info .q').dblclick({ position: { x: 4, y: 8 } });
  assert(!(await noSelection(host)), 'two windows: a word in the host’s column selects');
  await aud.close();
  await host.locator('.play:not(.dual)').waitFor();
  assert(await noSelection(host), `the audience window closed: nothing is left selected on the host's screen (${await selectedWords(host)})`);
  await ctx.close();
}

/**
 * A 12-player game with phone buzzers, the way viewers see it: the join code gone where nobody can buzz (a Daily
 * Double, a roll-off), a roll-off for 12 that stays on the stage, the Final's category in the theme's clue text (font and look) and its
 * ✔ marks clear of the scores, and an end screen whose tie heading (two long names) keeps every place on screen.
 */
async function viewers() {
  section('What viewers see, 12 players with phone buzzers');
  const NAMES = [
    'xXx_DarkLord_Skibidi_420_xXx',
    'TheRealMcCoy Bartholomew',
    'Cat',
    'Mrs. Featherstonehaugh',
    'EveEveEveEveEveEve',
    'Fay',
    'Gustavo Fring Fan Club',
    'Hal',
    'Ivy-Rose Montgomery',
    'JJ',
    'Kimberly Kardashian',
    'Louis the Fourteenth',
  ];
  const SCORES = [5000, 5000, 0, 800, 2600, 100, -400, 600, 200, 1600, 3000, 4000];
  const COLORS = ['#e6194b', '#56b4e9', '#f0e442', '#1f3a93', '#d55e00', '#f2f2f2', '#009e73', '#cc79a7', '#911eb4', '#9a6324', '#bfef45', '#f032e6'];
  const slide = (t) => ({
    background: {},
    elements: [
      {
        id: `t${Math.random().toString(36).slice(2)}`,
        kind: 'text',
        text: t,
        x: 120,
        y: 90,
        w: 1680,
        h: 900,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        font: "'Libre Baskerville', Georgia, serif",
        size: 110,
        weight: 700,
        italic: false,
        underline: false,
        uppercase: true,
        color: '#ffffff',
        align: 'center',
        vAlign: 'middle',
        lineHeight: 1.2,
        letterSpacing: 0,
        shadow: { color: '#000000', x: 6, y: 6, blur: 0 },
        autoFit: true,
      },
    ],
  });
  const values = [200, 400, 600, 800, 1000];
  const game = {
    id: 'g_viewers',
    version: 2,
    title: 'Viewers',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 30,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 12,
      stream: {},
    },
    players: NAMES.map((name, i) => ({ id: `p${i + 1}`, name, color: COLORS[i] })),
    rounds: [
      {
        id: 'r_b',
        name: 'Board',
        mode: 'board',
        values,
        dailyDoubleCount: 1,
        categories: ['One', 'Two', 'Three'].map((title, c) => ({
          id: `c${c}`,
          title,
          clues: values.map((v, r) => ({
            id: `q${c}_${r}`,
            value: null,
            type: c + r ? 'standard' : 'dailyDouble',
            questionSlide: slide(`Clue ${c}-${r}`),
            answerSlide: slide(`Answer ${c}-${r}`),
          })),
        })),
      },
      {
        id: 'r_f',
        name: 'Final Round',
        mode: 'final',
        // (Long, in a big look that doesn't shrink to fit: on stream it still fits its box.)
        category: 'Famous Brainrot of the Nineteenth Century and the Great Capitals of the World',
        // (Its words along the top, into the countdown's corner: it moves down under the clock.)
        questionSlide: { ...slide('The final clue'), elements: slide('The final clue').elements.map((e) => ({ ...e, vAlign: 'top' })) },
        answerSlide: slide('The final answer'),
        timerSeconds: 30,
        allowNonPositive: true,
      },
    ],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    // (🎨 Theme → Clue text: Anton, and a look of italic with an outline, big and not shrinking to fit.)
    theme: { clueFont: "'Anton', Impact, sans-serif", clueLook: { italic: true, stroke: { color: '#000000', width: 4 }, size: 160, autoFit: false } },
  };
  const gameFile = resultsPath('stream-viewers.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  // What came in how (the stage's entrances are element.animate calls): each element's first, with its first frame.
  await ctx.addInitScript(() => {
    window.__entrances = [];
    const started = new WeakSet();
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (!started.has(this) && Array.isArray(frames) && frames.length) {
        started.add(this);
        const from = String(frames[0].transform ?? `opacity ${frames[0].opacity}`)
          .trim()
          .replace(/\d*\.\d+/g, (n) => String(+(+n).toFixed(3)));
        window.__entrances.push({ el: `${this.localName}.${String(this.className).trim().split(/\s+/).join('.')}`, from });
      }
      return animate.call(this, frames, options);
    };
  });
  // A fake buzzer room (as in remotebuzz.mjs): room BCDF.
  await ctx.addInitScript(() => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: 'https://buzz.test' }));
    } catch {}
    const realFetch = window.fetch.bind(window);
    window.fetch = async (url, init) =>
      String(url) === 'https://buzz.test/api/rooms' && init?.method === 'POST'
        ? new Response(JSON.stringify({ code: 'BCDF', hostToken: 'secret-token' }), { status: 200, headers: { 'content-type': 'application/json' } })
        : realFetch(url, init);
    window.WebSocket = class {
      static OPEN = 1;
      constructor() {
        this.readyState = 0;
        setTimeout(() => {
          this.readyState = 1;
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ t: 'welcome', code: 'BCDF', protocol: 1, serverNow: Date.now() }) });
        }, 20);
      }
      send() {}
      close() {
        this.readyState = 3;
      }
    };
  });
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[viewers] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  await host.getByRole('button', { name: '▶ Play' }).click();
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code BCDF').waitFor();
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud.on('pageerror', (e) => errors.push(`[viewers audience] ${e.message}`));
  await aud.setViewportSize({ width: 1280, height: 720 });
  /** How the elements matching `cls` came in since the last call (the first frame of each), then forgets them. */
  const cameIn = (cls) =>
    aud.evaluate((cls) => {
      const out = window.__entrances.filter((e) => e.el.split('.').includes(cls)).map((e) => e.from);
      window.__entrances = [];
      return out;
    }, cls);
  await startNewGame(host);
  const skip = host.getByRole('button', { name: 'Skip intro' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await boardTilesIn(boardIn(aud)).first().waitFor();
  for (let i = 0; i < 12; i++) {
    await playerRowsIn(host).nth(i).locator('button.score').click();
    await playerRowsIn(host).locator('.score-edit').fill(String(SCORES[i]));
    await playerRowsIn(host).locator('.score-edit').press('Enter');
  }
  const badge = aud.locator('.join-badge');
  await badge.waitFor();
  assert(true, 'on the board the join code is at the end of the score bar');
  // The window not clicked yet: its “🔊 Click to enable sound” chip (for the host) is in the top left, clear of the code
  // (in the bottom right here, on slides and a clue).
  const [chipAt, badgeAt] = [await aud.locator('.activate').boundingBox(), await badge.boundingBox()];
  assert(
    chipAt.x <= 12 && chipAt.y <= 12 && (chipAt.x + chipAt.width <= badgeAt.x || chipAt.y + chipAt.height <= badgeAt.y),
    `the “Click to enable sound” chip is in the top left, clear of the join code (${Math.round(chipAt.x)},${Math.round(chipAt.y)} and ${Math.round(badgeAt.x)},${Math.round(badgeAt.y)})`,
  );
  const plates = () => aud.locator('.plate').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)).join());
  const before = await plates();

  // 🏁 Roll-off (who goes first) for 12: everything on the stage, the result line's room kept from the start.
  await host.getByRole('button', { name: '🏁 Roll-off', exact: true }).click();
  await host.getByRole('button', { name: /^Roll for 12/ }).click();
  await aud.locator('.ov .title').waitFor();
  await aud.waitForTimeout(300);
  assert((await badge.count()) === 0, 'a roll-off on screen hides the join code (it showed through)');
  const footAt = await aud.locator('.ov .foot').boundingBox();
  await aud.locator('.ov .win').waitFor({ timeout: 15000 });
  await aud.waitForTimeout(500);
  const outside = await aud.evaluate(
    () =>
      [...document.querySelectorAll('.ov .title, .ov .pl, .ov .win')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth;
      }).length,
  );
  assert(outside === 0, 'a roll-off for 12 players stays on the stage: the title, every die and name, the result');
  const footAfter = await aud.locator('.ov .foot').boundingBox();
  assert(
    Math.abs(footAfter.height - footAt.height) < 2,
    `the result line's room is there from the start: the dice don't jump up when it comes (${Math.round(footAt.height)}, then ${Math.round(footAfter.height)} px)`,
  );
  await host.keyboard.press('Escape');
  await aud.locator('.ov').waitFor({ state: 'detached' });
  await badge.waitFor();
  assert((await plates()) === before, 'the code is back after it, and the score plates never moved');

  // A Daily Double: only who found it plays, so no join code. (The computer set to reduce motion: the host's own copy of
  // the stage comes up still, what viewers see keeps to Reduce motion on stream, off here.)
  await host.emulateMedia({ reducedMotion: 'reduce' });
  // (⚖ Game rules › Show the Daily Double wager when the question opens, ticked mid-game: viewers see the wager with it.)
  await hostPanelIn(host).getByRole('button', { name: '⚖ Rules', exact: true }).click();
  await host.getByLabel('Show the Daily Double wager when the question opens').check();
  await host.keyboard.press('Escape');
  await host.getByLabel('Show the Daily Double wager when the question opens').waitFor({ state: 'detached' });
  await host.evaluate(() => (window.__entrances = []));
  await boardTilesIn(boardIn(host)).first().click();
  // (Two windows: a click on the host's copy of the splash with no wager typed says what's missing in the status line,
  // the keys stay in the Wager box, and nothing changes on stream. Past the double-click guard of the tile's click.)
  await stageBoxIn(host).locator('.dd-text').waitFor();
  await host.waitForTimeout(500);
  await stageBoxIn(host).locator('.dd-text').click();
  await statusLineIn(host).locator('[data-click-note]').waitFor();
  assert(
    (await host.evaluate(() => !!document.activeElement?.matches('.dd input[type=number]'))) &&
      (await aud.locator('.dd-text').count()) === 1 &&
      (await aud.locator('.dd-badge').count()) === 0,
    `two windows: a click on the host’s copy of the Daily Double splash says what’s missing (${await statusLineIn(host).locator('[data-click-note]').innerText()}), the keys stay in the Wager box, the splash stays on stream`,
  );
  await host.locator('.dd .chip').nth(2).click();
  await host.locator('.dd input[type=number]').fill('0');
  await host.locator('.dd input[type=number]').press('Enter');
  await aud.locator('.dd-badge').waitFor();
  assert((await badge.count()) === 0, 'no join code over a Daily Double’s question (nobody buzzes)');
  // Its badge: the wager on it at once (the setting), the player's name a filled chip in their color, readable.
  const ddBadge = await aud.locator('.dd-badge').evaluate((b) => {
    const name = /** @type {HTMLElement} */ (b.querySelector('.dd-name'));
    return {
      text: b.textContent.replace(/\s+/g, ' ').trim(),
      bg: getComputedStyle(name).backgroundColor,
      ink: getComputedStyle(name).color,
      border: getComputedStyle(b).borderTopColor,
    };
  });
  assert(
    / · Daily Double · \$0$/.test(ddBadge.text) && ddBadge.bg === ddBadge.border && ddBadge.ink !== ddBadge.bg,
    `with Show the Daily Double wager ticked, viewers see the wager as the question opens, the name a filled chip (${JSON.stringify(ddBadge)})`,
  );
  const ddIn = await aud.evaluate(() =>
    window.__entrances
      .filter((e) => /\.(dd-in|full)\b/.test(e.el))
      .map((e) => `${e.el.split('.')[1]} ${e.from}`)
      .join(', '),
  );
  assert(/dd-in scale\(0\.05\).*full scale\(0\.15\)/.test(ddIn), `the Daily Double splash zooms in, then its question does (${ddIn})`);
  const hostIn = await host.evaluate(() =>
    window.__entrances
      .filter((e) => /\.(dd-in|full)\b/.test(e.el))
      .map((e) => `${e.el.split('.')[1]} ${e.from}`)
      .join(', '),
  );
  assert(hostIn === '', `with the computer set to reduce motion, the host's own copy of the stage doesn't zoom (${hostIn || 'still'})`);
  await host.emulateMedia({ reducedMotion: null });
  await host.keyboard.press('r');
  await aud.waitForTimeout(300);
  assert((await badge.count()) === 0, 'nor its answer');
  await host.keyboard.press('Escape');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  await badge.waitFor();
  // A clue in the usual text box (its frame nearly the whole slide): the code goes in a corner its words leave free.
  await cameIn('full');
  await boardTilesIn(boardIn(host)).nth(1).click();
  await aud.locator('.slide-area').waitFor();
  await badge.waitFor();
  const clueCorner = await badge.getAttribute('data-corner');
  assert(
    clueCorner === 'br' && (await badge.locator('.jb-link').count()) === 1,
    `on a clue the whole join badge goes in the corner its words leave free (${clueCorner})`,
  );
  const opened = await cameIn('full');
  // Its answer, then its question again (R, R): both quietly, the question not zooming in from nothing again.
  await host.keyboard.press('r');
  await aud.locator('[data-slide="answer"]').waitFor();
  assert((await aud.locator('[data-question-recap]').count()) === 0, 'a game saved before the question above the answer existed doesn’t show it');
  await host.keyboard.press('r');
  await aud.locator('[data-slide="1"]').waitFor();
  const again = await cameIn('full');
  assert(
    opened.join() === 'scale(0.15)' && again.join() === 'scale(0.98),scale(0.98)',
    `a clue opened from the board zooms in; its answer and its question again (R, R) come in quietly (${opened} | ${again})`,
  );
  await host.keyboard.press('Escape');
  await boardTilesIn(boardIn(aud)).first().waitFor();
  await badge.waitFor();
  assert((await cameIn('board-screen')).join() === 'opacity 0', 'back on the board, it fades in');

  // The Final: its category in the theme's clue text, its whole look; each ✔ above its plate, never over the score.
  await nextRoundOf(host);
  const start = host.getByRole('button', { name: 'Start the round ▶' });
  if (await start.isVisible().catch(() => false)) await start.click();
  await aud.locator('.final-sub').waitFor();
  const cat = await aud
    .locator('.slide [style*="font-family"]', { hasText: 'Famous Brainrot' })
    .first()
    .evaluate((e) => ({ font: e.style.fontFamily, italic: e.style.fontStyle, stroke: e.style.getPropertyValue('-webkit-text-stroke-width') }));
  assert(/Anton/.test(cat.font), `the Final's category is in the theme's clue font (${cat.font})`);
  assert(cat.italic === 'italic' && cat.stroke === '4px', `and in the clue text's whole look: italic, with its outline (${cat.italic}, ${cat.stroke})`);
  const catFits = () =>
    aud
      .locator('.slide [style*="font-family"]', { hasText: 'Famous Brainrot' })
      .first()
      .evaluate((e) => {
        const box = e.getBoundingClientRect();
        const words = /** @type {HTMLElement} */ (e.querySelector('.inner')).getBoundingClientRect();
        return words.top >= box.top - 1 && words.bottom <= box.bottom + 1;
      });
  assert(await until(catFits, 5000), 'a long category in a big look that doesn’t shrink to fit still fits its box on stream (it shrinks)');
  const boxes = finalControlsIn(host).locator('.wagers input[data-wager]');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).fill('0');
  await finalControlsIn(host).click({ position: { x: 2, y: 2 } });
  await aud.locator('.tick').nth(11).waitFor();
  const overScore = await aud.locator('.plate').evaluateAll(
    (els) =>
      els.filter((p) => {
        const t = p.querySelector('.tick')?.getBoundingClientRect();
        const s = p.querySelector('.score .nm')?.getBoundingClientRect();
        return !t || !s || (t.bottom > s.top && t.top < s.bottom && t.right > s.left && t.left < s.right);
      }).length,
  );
  assert(overScore === 0, 'with 12 players, every dot (wager in) is clear of its plate’s score');
  const overName = await aud.locator('.plate').evaluateAll(
    (els) =>
      els.filter((p) => {
        const t = p.querySelector('.tick')?.getBoundingClientRect();
        const n = p.querySelector('.name')?.getBoundingClientRect();
        return !t || !n || t.bottom > n.top + 0.5;
      }).length,
  );
  assert(overName === 0, 'and of its name: each dot sits wholly above the plate');
  // The question with its countdown, and the answer that stops it, each come as one picture: the slide is drawn at its
  // size from the start (its words along the top: moved down under the clock, not shrinking into it a moment later as
  // its words are measured; nor growing into the answer). Its scale ends where it should, never eased there.
  await aud.evaluate(() => {
    window.__scales = [];
    window.__eased = 0;
    document.addEventListener('transitionrun', (e) => {
      if (e.propertyName === 'scale' && e.target.classList.contains('slide-area')) window.__eased++;
    });
    const note = (el) => window.__scales.push(el.style.scale || '1');
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'attributes' && m.target.classList.contains('slide-area')) note(m.target);
        for (const n of m.addedNodes)
          if (n.nodeType === 1) [n, ...n.querySelectorAll('.slide-area')].filter((e) => e.classList.contains('slide-area')).forEach(note);
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
  });
  const sizes = () => aud.evaluate(() => [...new Set(window.__scales.splice(0))].join(' → '));
  await mainButton(host, 'Show question ▶').click();
  await aud.locator('.slide-area').waitFor();
  await aud.locator('.timer').waitFor();
  await aud.waitForTimeout(500);
  const asked = (await sizes()).split(' → ').pop();
  const eased = await aud.evaluate(() => window.__eased);
  await mainButton(host, '👁 Reveal answer').click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(host);
  await aud.locator('.timer').waitFor({ state: 'detached' });
  const answered = await sizes();
  assert(
    Math.abs(parseFloat(asked) - 0.824) < 0.01 && !eased && answered === '1',
    `the Final's question (its words in the countdown's corner) comes in at its size under the clock, not easing into it; its answer at full size (${asked}, eased ${eased} | ${answered})`,
  );
  await mainButton(host, 'Start player reveals ▶').click();
  const wrongs = await host.getByRole('button', { name: '✘ Wrong' }).count();
  for (let k = 0; k < wrongs; k++) {
    const main = hostPanelIn(host).locator('[data-next]');
    if (/Show their wager/.test(await main.innerText())) await main.click();
    await host.getByRole('button', { name: '✘ Wrong' }).nth(k).click();
    if (/Next player/.test(await main.innerText())) await main.click();
  }
  await host
    .getByRole('button', { name: /🏆 Results/ })
    .first()
    .click();
  const yes = host.getByRole('button', { name: 'Yes', exact: true });
  if (await yes.isVisible().catch(() => false)) await yes.click();

  // The end: a tie of two long names, 12 places: the heading shrinks to fit, every place stays on the stage.
  await aud.locator('.end h1').waitFor();
  const places = await aud.evaluate(() => window.__entrances.filter((e) => e.el.startsWith('li.')).length);
  assert(places === 12, `the end screen's places fly in (${places} of 12)`);
  // (Once the last place has flown in.)
  await aud.waitForTimeout(300 + 12 * 250 + 700);
  const head = await aud.locator('.end h1').innerText();
  assert(head.startsWith('Tie for first: xXx_DarkLord'), `the end screen says who tied (${head.replace(/\s+/g, ' ')})`);
  const last = await aud.locator('.end li').last().boundingBox();
  assert(
    last.y + last.height <= 720,
    `with a long tie heading and 12 players the last place is on screen (it ends at ${Math.round(last.y + last.height)} of 720)`,
  );
  const h1 = await aud
    .locator('.end h1 span')
    .evaluate((e) => ({ over: e.scrollHeight > e.parentElement.clientHeight + 1, size: parseFloat(getComputedStyle(e.parentElement).fontSize) }));
  assert(!h1.over && h1.size >= 28, `and the heading fits its room (${h1.size} stage px)`);
  if (process.env.SHOTS) await aud.screenshot({ path: `${process.env.SHOTS}/stream-viewers-end.png` });
  await scoresStayOneLine(aud.locator('.end li'), 'the end screen');
  await ctx.close();
}

/**
 * Wheel and dice tiles with questions, in a single window with buzzer mode on (a fake room that keeps what it's sent):
 * while the tile's own wheel is up nobody can buzz, the phones get no question, and 👁 Reveal answer waits for its
 * question (R asks in the check: spin or close it first, R again there shows it anyway; N with the controls hidden spins it, never shows
 * the answer); dice rolled over a dice tile's question
 * leave it on stream and its countdown going; a wheel closed over the answer starts no countdown; once dice replace a
 * wheel tile's wheel, a wheel opened later isn't taken for it. Also: the stage keeps its size with a long host note and
 * the buzzers' row, and on a Daily Double's question; Undo of a right answer brings back its countdown, everyone missing
 * makes 👁 Reveal answer the main button, and a tile opened under the cover keeps its countdown paused. Then: ▦ Done ▶ board
 * and ↩ Put back (keep tile) take the tile's own wheel or dice down with it (Put back waits for an Undo of its score effect),
 * Esc while it spins waits for it, the keys go back to its main button once it lands, and after a reload closing a dice
 * tile's dice still finishes the tile.
 */
/**
 * A reload mid-game in one window: that window is the one on stream, so it opens on the game's cover card, never the
 * editor (every clue still to play, its ⭐ DD and 🤝 badges). Again on a reload of the cover; Resume game goes back in
 * (covered again if ⬛ Cover was on); Go to the editor shows it, the game kept to resume. Keep & leave, then a reload:
 * the editor, as before; and so with an audience window, which is the one on stream.
 */
async function reloadMidGame() {
  section('A reload mid-game in one window');
  const slide = (t) => ({
    background: {},
    elements: [
      {
        id: `t${Math.random().toString(36).slice(2)}`,
        kind: 'text',
        text: t,
        x: 120,
        y: 90,
        w: 1680,
        h: 900,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        font: 'Arial',
        size: 110,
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
      },
    ],
  });
  const clue = (id, q) => ({ id, value: null, type: 'standard', questionSlide: slide(q), answerSlide: slide(`${q}: the answer`) });
  const game = {
    id: 'g_reload',
    version: 2,
    title: 'Reload show',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 20,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      stream: { coverText: 'Back in a sec' },
    },
    players: [
      ['Ann', '#e6194b'],
      ['Bob', '#3cb44b'],
    ].map(([name, color], i) => ({ id: `p${i + 1}`, name, color })),
    rounds: [
      {
        id: 'r_b',
        name: 'Board',
        mode: 'board',
        values: [200, 400],
        dailyDoubleCount: 0,
        categories: [{ id: 'c0', title: 'Facts', clues: [clue('qa', 'Secret question one'), clue('qb', 'Secret question two')] }],
      },
      // (Questions that buttons ask, on a secret space: for the 🖨 Answer key and ✅ Before you start only, as the show
      // stays on the first board. The second has a choice left empty.)
      {
        id: 'r_race',
        name: 'Race',
        mode: 'boardgame',
        slide: { background: {}, elements: [] },
        spaces: [
          { id: 's1', name: 'Start', x: 500, y: 540, color: '#4363d8', next: ['s2'] },
          {
            id: 's2',
            name: 'Trap Door',
            x: 1400,
            y: 540,
            color: '#e6194b',
            next: ['s1'],
            secret: true,
            onLand: [
              { id: 'k1', do: 'question', question: slide('Trap riddle'), answer: slide('Trap riddle: the answer'), value: 100, answers: 'trigger' },
              {
                id: 'k2',
                do: 'question',
                question: slide('Trap pick'),
                answer: slide('Trap pick: the answer'),
                everyone: true,
                choices: [
                  { id: 'k2a', text: 'Rope ladder', right: true },
                  { id: 'k2b', text: '' },
                ],
              },
            ],
          },
        ],
        mover: { kind: 'dice', dice: 'd6' },
        zones: [],
      },
    ],
    media: [],
    audio: {},
    dice: [],
    theme: {},
    wheels: [],
  };
  const gameFile = resultsPath('stream-reload.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (Whether the editor was ever on the page since it loaded: a cover shown after a moment of editor would be too late.)
  await ctx.addInitScript(() => {
    window.__editorSeen = 0;
    new MutationObserver(() => {
      if (document.querySelector('nav[aria-label="Editor"]')) window.__editorSeen++;
    }).observe(document, { subtree: true, childList: true });
  });
  let page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[reload] ${e.message}`));
  await page.goto(pathToFileURL(file).href);
  await openGameFile(page, gameFile);
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  // One window: the host doesn't see the answers before revealing them either, and the Single window card, the Going
  // live note and the status line say so (a first-time host would only find out on the first clue).
  const singleCard = await page.locator('.mode', { hasText: 'Single window' }).innerText();
  const goingLive = await page.locator('.pregame .exposed').innerText();
  assert(
    singleCard.includes('You won’t see the answers before you reveal them') && goingLive.includes('You won’t see the answers before you reveal them'),
    `the Single window card and the Going live note say the host won't see the answers before revealing them (${singleCard.replace(/\s+/g, ' ')})`,
  );
  // 🖨 Answer key: every clue and its answer on a sheet in a window of its own, never on this page (it's on stream).
  const keySheet = async (button) => {
    const [sheet] = await Promise.all([ctx.waitForEvent('page'), button.click()]);
    await sheet.waitForLoadState();
    const text = await sheet.locator('body').innerText();
    await sheet.close();
    return text;
  };
  const keyBefore = await keySheet(page.locator('[data-answer-key]').getByRole('button', { name: '🖨 Answer key' }));
  assert(
    keyBefore.includes('Reload show · Answer key') &&
      keyBefore.includes('Secret question one') &&
      keyBefore.includes('Secret question one: the answer') &&
      keyBefore.includes('Secret question two: the answer') &&
      !(await page.locator('body').innerText()).includes(': the answer'),
    `the pre-game screen's 🖨 Answer key opens every clue and answer in a window of its own, not on this page (${keyBefore.slice(0, 300)})`,
  );
  // The questions that buttons ask too, by where each button is: a secret space's by its name (the sheet is off stream).
  const keyPage = await page.locator('body').innerText();
  assert(
    /Race\s+Where\s+Question\s+Answer\s+Notes\s+Trap Door\s+worth 100 · whoever set it off answers\s+Trap riddle\s+Trap riddle: the answer/.test(keyBefore) &&
      !/Trap Door|Trap riddle|Trap pick|Rope ladder/.test(keyPage),
    `and a board game's question, by its space, what it's worth and who answers; none of it on this page (${keyBefore.slice(-300)})`,
  );
  // ✅ Before you start is on stream here: what's off with that space's question is said of "a secret space", never by
  // its name, in its line and its tooltip, and nothing of the question.
  const raceLine = page.locator('[data-checks] li', { hasText: 'Race:' });
  await raceLine.waitFor();
  const raceSays = `${await raceLine.innerText()} / ${(await raceLine.locator('span').first().getAttribute('title')) ?? ''}`;
  assert(
    raceSays.includes('Race: a question on a secret space has an empty choice') && !/Trap|Rope/.test(raceSays),
    `one window: the check about a secret space's question doesn't name the space (${raceSays})`,
  );
  await page.locator('.mode', { hasText: 'Single window' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await boardIn(stageBoxIn(page)).locator('.tile[data-clue="qa"]').click();
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  const hiddenSaid = await statusLineIn(page).innerText();
  assert(
    hiddenSaid.includes('Answer hidden (one window: check your 🖨 answer key)'),
    `in one window the status line says why the answer is hidden (${hiddenSaid})`,
  );
  // Its "🖨 answer key" is a link to the sheet (in a window of its own), with 📄 Save beside it.
  const keyLinked = await keySheet(statusLineIn(page).locator('[data-answer-key-link]'));
  assert(
    keyLinked.includes('Secret question one: the answer') && !(await page.locator('body').innerText()).includes(': the answer'),
    `the status line's 🖨 answer key opens the sheet in a window of its own, never on this page (${keyLinked.slice(0, 200)})`,
  );
  assert((await statusLineIn(page).getByRole('button', { name: '📄 Save' }).count()) === 1, 'and 📄 Save beside it saves the sheet as a file');
  // Enter on the link, with a player picked (when Enter would award them), opens the sheet and gives nobody points.
  await page.keyboard.press('1');
  await hostPanelIn(page).locator('[data-player-row].on').first().waitFor();
  const scoresBefore = await playerRowsIn(hostPanelIn(page)).allInnerTexts();
  await statusLineIn(page).locator('[data-answer-key-link]').focus();
  const [byEnter] = await Promise.all([ctx.waitForEvent('page'), page.keyboard.press('Enter')]);
  await byEnter.waitForLoadState();
  const keyEntered = await byEnter.locator('body').innerText();
  await byEnter.close();
  await page.waitForTimeout(300);
  assert(
    keyEntered.includes('Secret question one: the answer') &&
      JSON.stringify(await playerRowsIn(hostPanelIn(page)).allInnerTexts()) === JSON.stringify(scoresBefore),
    'Enter on the 🖨 answer key link (a player picked) opens the sheet, and awards nobody',
  );
  // Clicked with the mouse, the link doesn't keep the keys: the host checks the sheet, then 1, Enter awards as ever
  // (Enter doesn't open the sheet again).
  await keySheet(statusLineIn(page).locator('[data-answer-key-link]'));
  assert(
    await page.evaluate(() => !document.activeElement?.matches('[data-answer-key-link]')),
    'the 🖨 answer key link, clicked with the mouse, gives the keys back (Enter after it awards, not the sheet again)',
  );
  await page.keyboard.press('1');
  // During the game it's in ❔ Help (in the host panel's box), and the page still never shows an answer.
  await hostPanelIn(page).locator('button.help').click();
  const keyDuring = await keySheet(page.getByRole('dialog').getByRole('button', { name: '🖨 Answer key' }));
  const pageNow = await page.locator('body').innerText();
  assert(
    keyDuring.includes('Secret question one: the answer') && !pageNow.includes(': the answer'),
    `❔ Help's 🖨 Answer key opens the sheet mid-game, and the answer is still nowhere on the page (${keyDuring.slice(0, 200)})`,
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  let cover = page.getByRole('region', { name: 'Game paused' });
  const editorSeen = () => page.evaluate(() => window.__editorSeen);
  const reloadToCover = async () => {
    await page.reload();
    await cover.waitFor();
    await page.waitForTimeout(300);
  };
  await reloadToCover();
  const said = await cover.innerText();
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
  assert(
    (await editorSeen()) === 0 &&
      said.includes('Back in a sec') &&
      !said.includes('Secret question') &&
      focused === 'Resume game' &&
      (await cover.getByRole('button', { name: 'Go to the editor' }).count()) === 1,
    `reloaded mid-game in one window, it opens on the game's cover card (“Back in a sec”), never the editor; Resume game has the keys (${focused})`,
  );
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/stream-reload-cover.png` });
  await reloadToCover();
  assert((await editorSeen()) === 0, 'reloaded again on the cover, it opens on the cover again');
  // Resume game asks how it's shown, as from the editor; Enter picks one window, used last.
  await cover.getByRole('button', { name: 'Resume game' }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/stream-reload-ask.png` });
  await page.keyboard.press('Enter');
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  assert((await cover.count()) === 0 && (await editorSeen()) === 0, 'Resume game goes back into the game, the clue still open');
  // ⬛ Cover on (K), then a reload: Resume game comes back covered.
  await page.keyboard.press('k');
  await stageBoxIn(page).locator('.cover').waitFor();
  await reloadToCover();
  await cover.getByRole('button', { name: 'Resume game' }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  await page.keyboard.press('Enter');
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  assert(
    (await stageBoxIn(page).locator('.cover').count()) === 1 && (await editorSeen()) === 0,
    'with ⬛ Cover on, a reload and Resume game come back covered, the editor never shown',
  );
  // Go to the editor: the editor, the game kept to resume.
  await reloadToCover();
  await cover.getByRole('button', { name: 'Go to the editor' }).click();
  await page.locator('nav[aria-label="Editor"]').waitFor();
  assert((await statusBarIn(page).locator('.kept').innerText()).includes('Kept to resume'), 'Go to the editor shows the editor, the game kept to resume');
  // Keep & leave in one window: the cover card too, never the editor (every clue still to play) on stream.
  await statusBarIn(page).locator('.kept').getByRole('button', { name: 'Resume game' }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  await page.keyboard.press('Enter');
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  await page.getByRole('button', { name: '🚪 Exit' }).click();
  // (Past the question's guard against a double click.)
  await page.waitForTimeout(450);
  const exitSaid = await confirmStrip(page).innerText();
  assert(exitSaid.includes('Back in a sec'), `in one window, Exit's question says viewers see the cover card once it's kept (${exitSaid})`);
  await page.evaluate(() => (window.__editorSeen = 0));
  await page.getByRole('button', { name: 'Keep & leave', exact: true }).click();
  await cover.waitFor();
  await page.waitForTimeout(300);
  const leftSaid = await cover.innerText();
  assert(
    (await editorSeen()) === 0 && leftSaid.includes('Back in a sec') && !leftSaid.includes('Secret question'),
    `Keep & leave in one window: the game's cover card, never the editor (${leftSaid.replace(/\s+/g, ' ')})`,
  );
  await reloadToCover();
  assert((await editorSeen()) === 0, 'Keep & leave, then a reload: the cover card again');
  // The tab closed mid-game (not a reload: its session storage is gone) and the app opened again: the cover card too.
  await cover.getByRole('button', { name: 'Resume game' }).click();
  await page.waitForFunction(() => !!document.activeElement?.matches('.mode-ask .mode.on'));
  await page.keyboard.press('Enter');
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  const reopen = async () => {
    await page.close();
    page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[reopened] ${e.message}`));
    cover = page.getByRole('region', { name: 'Game paused' });
    await page.goto(pathToFileURL(file).href);
  };
  await reopen();
  await cover.waitFor();
  await page.waitForTimeout(300);
  const reopenSaid = await cover.innerText();
  assert(
    (await editorSeen()) === 0 && reopenSaid.includes('Back in a sec') && !reopenSaid.includes('Secret question'),
    `the tab closed mid-game in one window, the app opened again: the game's cover card, never the editor (${reopenSaid.replace(/\s+/g, ' ')})`,
  );
  // Go to the editor: closed and opened again, the editor (the host picked it), the game still kept to resume.
  await cover.getByRole('button', { name: 'Go to the editor' }).click();
  await page.locator('nav[aria-label="Editor"]').waitFor();
  await reopen();
  await page.locator('nav[aria-label="Editor"]').waitFor();
  await page.waitForTimeout(300);
  assert(
    (await cover.count()) === 0 && (await statusBarIn(page).locator('.kept').innerText()).includes('Kept to resume'),
    'after Go to the editor, the app closed and opened again: the editor, the game kept to resume',
  );
  // With a separate audience window (the one on stream), a reload mid-game opens the editor, as before.
  await statusBarIn(page).locator('.kept').getByRole('button', { name: 'Resume game' }).click();
  const [aud] = await Promise.all([ctx.waitForEvent('page'), page.locator('.mode-ask .mode', { hasText: 'Separate audience window' }).click()]);
  await statusLineIn(page, { hasText: 'Answer hidden' }).waitFor();
  assert(!(await statusLineIn(page).innerText()).includes('one window'), 'with the audience window, the status line says only “Answer hidden”');
  await page.reload();
  await page.locator('nav[aria-label="Editor"]').waitFor();
  assert((await cover.count()) === 0, 'with an audience window, a reload mid-game opens the editor, as before');
  await aud.close();
  await ctx.close();
}

async function tileTools() {
  section('Wheel and dice tiles, the countdown and the buzzers (single window, buzzer mode)');
  const slide = (t) => ({
    background: {},
    elements: [
      {
        id: `t${Math.random().toString(36).slice(2)}`,
        kind: 'text',
        text: t,
        x: 120,
        y: 90,
        w: 1680,
        h: 900,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        font: 'Arial',
        size: 110,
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
      },
    ],
  });
  const NOTE =
    'Accept Shiba or Shiba Inu. If they say Akita, ask them to be more specific; if they say Corgi, it is wrong. The picture on the next slide is of the same dog, taken in 2010 by its owner in Japan.';
  const clue = (id, type, q, extra = {}) => ({ id, value: null, type, questionSlide: slide(q), answerSlide: slide(`${q}: the answer`), ...extra });
  const game = {
    id: 'g_tools',
    version: 2,
    title: 'Tile tools',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 20,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: true,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      maxPlayers: 12,
      stream: {},
    },
    players: [
      ['Ann', '#e6194b'],
      ['Bob', '#3cb44b'],
      ['Cy', '#4363d8'],
    ].map(([name, color], i) => ({ id: `p${i + 1}`, name, color })),
    rounds: [
      {
        id: 'r_t',
        name: 'Tools',
        mode: 'board',
        values: [200, 400, 600],
        dailyDoubleCount: 1,
        categories: [
          {
            id: 'c0',
            title: 'Spin',
            clues: [
              clue('qw', 'wheel', 'Wheel question', { wheelId: 'w1' }),
              clue('qd', 'dice', 'Dice question', { diceId: 'std:d6' }),
              clue('qc', 'standard', 'Covered question'),
            ],
          },
          {
            id: 'c1',
            title: 'Plain',
            clues: [
              clue('qn', 'standard', 'Noted question', { hostNotes: NOTE }),
              clue('qp', 'standard', 'Plain question'),
              clue('qe', 'standard', 'Spare question'),
            ],
          },
          {
            id: 'c2',
            title: 'More',
            clues: [
              clue('qx', 'wheel', 'Second wheel question', { wheelId: 'w1' }),
              clue('qdd', 'dailyDouble', 'Double question'),
              { ...clue('qo', 'wheel', '', { wheelId: 'w1' }), questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } },
            ],
          },
          {
            id: 'c3',
            title: 'Extra',
            clues: [
              clue('qy', 'wheel', 'Third wheel question', { wheelId: 'w2' }),
              { ...clue('qs', 'wheel', '', { wheelId: 'w2' }), questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } },
              {
                ...clue('qz', 'dice', '', { diceId: 'std:d6' }),
                questionSlide: { background: {}, elements: [] },
                answerSlide: { background: {}, elements: [] },
              },
            ],
          },
        ],
      },
    ],
    media: [],
    audio: {},
    dice: [],
    theme: {},
    wheels: [
      {
        id: 'w1',
        name: 'Spinner',
        spinDurationMs: 500,
        removeAfterLanding: false,
        segments: [
          { id: 's1', label: 'Go', color: '#e6194b', weight: 1 },
          { id: 's2', label: 'Stop', color: '#3cb44b', weight: 1 },
        ],
      },
      // (Slow enough to press Esc while it spins.)
      {
        id: 'w2',
        name: 'Points',
        spinDurationMs: 3000,
        removeAfterLanding: false,
        segments: ['Plus', 'Bonus'].map((label, i) => ({
          id: `ps${i}`,
          label,
          color: i ? '#3cb44b' : '#e6194b',
          weight: 1,
          scoreAction: { kind: 'addPoints', amount: 100 },
        })),
      },
    ],
  };
  const gameFile = resultsPath('stream-tools.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // A fake buzzer room (as in remotebuzz.mjs): room BCDF, keeping every state the host sends it.
  await ctx.addInitScript(() => {
    try {
      const p = JSON.parse(localStorage.getItem('jb.prefs') || '{}');
      if (!p.buzzerServer) localStorage.setItem('jb.prefs', JSON.stringify({ ...p, v: 2, buzzerServer: 'https://buzz.test' }));
    } catch {}
    const realFetch = window.fetch.bind(window);
    window.fetch = async (url, init) =>
      String(url) === 'https://buzz.test/api/rooms' && init?.method === 'POST'
        ? new Response(JSON.stringify({ code: 'BCDF', hostToken: 'secret-token' }), { status: 200, headers: { 'content-type': 'application/json' } })
        : realFetch(url, init);
    window.__states = [];
    window.WebSocket = class {
      static OPEN = 1;
      constructor() {
        this.readyState = 0;
        setTimeout(() => {
          this.readyState = 1;
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ t: 'welcome', code: 'BCDF', protocol: 1, serverNow: Date.now() }) });
        }, 20);
      }
      send(d) {
        const m = JSON.parse(d);
        if (m.t === 'state') window.__states.push(m.state);
      }
      close() {
        this.readyState = 3;
      }
    };
  });
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[tools] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await openGameFile(host, gameFile);
  await host.getByText(/^Opened “/).waitFor();
  await host.getByRole('button', { name: '▶ Play' }).click();
  const card = host.getByRole('region', { name: 'Phone buzzers' });
  await card.getByLabel(/Buzzer mode/).check();
  await card.getByRole('button', { name: '▶ Start the room' }).click();
  await card.getByLabel('Room code BCDF').waitFor();
  await startNewGame(host);
  const skip = host.getByRole('button', { name: 'Skip intro' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  const stage = (sel) => stageBoxIn(host).locator(sel);
  const tileOf = (id) => stage(`.board .tile[data-clue="${id}"]`);
  const clueOpen = () => host.waitForFunction(() => document.querySelector('.panel .status')?.textContent?.includes('Answer hidden'));
  const timerNum = async () => +(await stage('.timer .num').innerText());
  /** Until the countdown on stage is at `n` seconds or less. */
  const timerAtMost = (n) => host.waitForFunction((n) => +(document.querySelector('.stage-box .timer .num')?.textContent ?? 99) <= n, n);
  const stageH = async () => {
    await host.waitForTimeout(400);
    return Math.round((await stage('.stage').boundingBox()).height);
  };
  await tileOf('qn').waitFor();
  // One window, ⚖ Rules is on stream: its 📺 On stream has the join code's corner tick, never the code.
  await hostPanelIn(host).getByRole('button', { name: '⚖ Rules', exact: true }).click();
  const rulesWin = host.getByRole('dialog', { name: 'Rules', exact: true });
  await rulesWin
    .locator('[data-rules-stream]')
    .getByLabel(/Show the phone buzzers' join code in a corner/)
    .waitFor();
  assert(!(await rulesWin.innerText()).includes('BCDF'), 'one window: ⚖ Rules (its 📺 On stream with the join code’s corner tick) shows no join code');
  await host.keyboard.press('Escape');
  await rulesWin.waitFor({ state: 'detached' });
  // A buzzer setting changed in the 📱 pop-up mid-show is a step of the show: Ctrl+Z takes it back, named in plain words.
  const phoneChip = hostPanelIn(host).locator('button.chip[aria-controls="phone-pop"]');
  const phonePop = host.getByRole('region', { name: 'Phone buzzers' });
  const colors = phonePop.getByLabel('Players can pick their color on their phone');
  await phoneChip.click();
  const colorsWere = await colors.isChecked();
  await colors.click();
  await host.keyboard.press('Escape');
  await phonePop.waitFor({ state: 'detached' });
  await host.keyboard.press('Control+z');
  await toastsIn(host, { hasText: `Undid 📱 Players pick their color on their phone: ${colorsWere ? 'off' : 'on'}` }).waitFor();
  await phoneChip.click();
  assert((await colors.isChecked()) === colorsWere, 'mid-show, Ctrl+Z takes back a buzzer setting changed in the 📱 pop-up, its toast naming it');
  await host.keyboard.press('Escape');
  await phonePop.waitFor({ state: 'detached' });

  // A long host note, and the buzzers' row: the stage keeps its size when the clue opens.
  const onBoard = await stageH();
  await tileOf('qn').click();
  await clueOpen();
  const noted = await stageH();
  assert(
    noted === onBoard && (await statusLineIn(host).locator('.notes').getAttribute('title')).includes(NOTE),
    `single window in buzzer mode, a clue with a long host note keeps the stage's size (${onBoard} / ${noted} px; the note on one line, all of it in its tooltip)`,
  );
  // Undo of a right answer: its countdown comes back with the time it had left.
  await timerAtMost(18);
  const left = await timerNum();
  await host.keyboard.press('1');
  await host.keyboard.press('Enter');
  await stage('.timer').waitFor({ state: 'detached' });
  await host.keyboard.press('Control+z');
  await stage('.timer .num').waitFor();
  const back = await timerNum();
  assert(back > 0 && back <= left, `Ctrl+Z on a right answer brings back the countdown it stopped, with the time it had left (${left} → ${back})`);
  await host.keyboard.press('Escape');
  await tileOf('qp').waitFor();

  // Everyone misses: the answer is next (not a 🔔 Open the buzzers that does nothing).
  await tileOf('qp').click();
  await clueOpen();
  for (const [key, missed] of [
    ['1', 'Ann'],
    ['2', 'Ann, Bob'],
    ['3', 'Ann, Bob, Cy'],
  ]) {
    await host.keyboard.press(key);
    await host.keyboard.press('Shift+Enter');
    await hostPanelIn(host)
      .locator('[data-buzzrow]', { hasText: `Missed: ${missed}` })
      .waitFor();
  }
  assert(
    (await mainLabel(host)) === '👁 Reveal answer' && (await hostPanelIn(host).locator('button', { hasText: '🔔 Open the buzzers' }).count()) === 0,
    `everyone missed: the main button is 👁 Reveal answer, with no 🔔 Open the buzzers (${await mainLabel(host)})`,
  );
  await host.keyboard.press('Escape');
  await tileOf('qw').waitFor();

  // A wheel tile: its question, the buzzers and the countdown wait for the wheel.
  const sentBefore = await host.evaluate(() => window.__states.length);
  await tileOf('qw').click();
  await stage('.ov .wheel').waitFor();
  await hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'The buzzers wait for the question (after the wheel)' }).waitFor();
  // Enter with the keys on its blue Show question ▶ (where the tile put them) judges nobody: it names the key that spins.
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  assert((await mainLabel(host)) === 'Show question ▶', `a wheel tile's blue button is Show question ▶ (${await mainLabel(host)})`);
  await host.keyboard.press('Enter');
  await toastsIn(host, { hasText: 'Spin the wheel first: W' }).waitFor();
  assert(!(await host.locator('.tc .result').count()), 'Enter on a wheel tile not spun yet says to spin it first (W), not “Select a player first”');
  // Before the spin there's no 👁 Reveal answer (it would skip the question), and R asks in the check: spin first.
  const revealBtn = flowButton(host, 'reveal', '👁 Reveal answer');
  assert((await revealBtn.count()) === 0, 'a wheel tile’s wheel not spun yet: no 👁 Reveal answer in the panel');
  await host.keyboard.press('r');
  await checkItem(host, 'toolgate').waitFor();
  assert(
    (await stage('[data-slide="answer"]').count()) === 0 &&
      (await checkItem(host, 'toolgate').innerText()).includes('Spin first (W)') &&
      (await quick(host, '🎡 Spin!').isVisible()) &&
      (await anyway(host).innerText()).startsWith('👁 Reveal anyway'),
    'and R asks in the check, “Spin first (W)” with 🎡 Spin! (R again: 👁 Reveal anyway), the answer still hidden',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await notYet(host).click();
  await goOnCheck(host).waitFor({ state: 'detached' });
  // With the scores (S) over the wheel, R asks the same (it showed the answer at once, the wheel still under them).
  await host.keyboard.press('s');
  await stage('.ov .sb').waitFor();
  await host.keyboard.press('r');
  await checkItem(host, 'toolgate').waitFor();
  assert(
    (await stage('[data-slide="answer"]').count()) === 0 && (await quick(host, '🎡 Spin!').isVisible()),
    'with the scores over the wheel, R asks in the check too (🎡 Spin!), the answer still hidden',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await notYet(host).click();
  await goOnCheck(host).waitFor({ state: 'detached' });
  await host.keyboard.press('s');
  await stage('.ov .sb').waitFor({ state: 'detached' });
  const toolSizes = [await stageH()];
  // With the controls hidden, N does what a click on the wheel does: it spins it (not the answer, behind the wheel).
  await host.keyboard.press('h');
  await host.locator('.play > .panel').waitFor({ state: 'detached' });
  await host.keyboard.press('n');
  await host.waitForFunction(() => {
    const ov = document.querySelector('.stage-box .ov');
    return !!ov?.querySelector('.wheel') && !ov.textContent.includes('Get ready to spin');
  });
  assert((await stage('[data-slide="answer"]').count()) === 0, 'controls hidden, N before the spin spins the wheel, the answer still hidden');
  await host.keyboard.press('h');
  await host.locator('.tc .result').waitFor();
  // Landed, the wheel still up: no 👁 Reveal answer yet (its question is next), and R asks in the check: close it first.
  await host.keyboard.press('r');
  await checkItem(host, 'toolgate').waitFor();
  assert(
    (await revealBtn.count()) === 0 &&
      (await stage('[data-slide="answer"]').count()) === 0 &&
      (await checkItem(host, 'toolgate').innerText()).includes('Close the wheel first (Esc): the question’s next') &&
      (await quick(host, 'Show question ▶').isVisible()),
    'landed with the wheel still up: no 👁 Reveal answer, and R asks to close the wheel first (Show question ▶), the answer still hidden',
  );
  await goOnCheck(host, { ready: true }).waitFor();
  await notYet(host).click();
  await goOnCheck(host).waitFor({ state: 'detached' });
  await host.waitForTimeout(700); // past Not yet's bounce guard: an Esc right after it does nothing
  toolSizes.push(await stageH());
  assert(
    (await stage('.slide-area').count()) === 0 &&
      (await host.evaluate((n) => window.__states.slice(n).filter((s) => s.clue || s.phase !== 'lobby').length, sentBefore)) === 0,
    'a wheel tile: while its wheel is up nobody can buzz and the phones get no question (the host panel says they wait for it)',
  );
  await host.keyboard.press('Escape');
  await stage('.slide-area').waitFor();
  await revealBtn.waitFor();
  assert(true, 'closed, its question is up and 👁 Reveal answer with it');
  toolSizes.push(await stageH());
  assert(
    toolSizes.every((x) => x === toolSizes[0]),
    `a wheel tile keeps one stage size from its wheel to its landing to its question (${toolSizes.join(' / ')})`,
  );
  await host.waitForFunction(() => {
    const s = window.__states.at(-1);
    return s?.phase === 'armed' && s.clue?.text === 'Wheel question';
  });
  await stage('.timer').waitFor();
  assert(true, 'closed, its question comes up with its countdown, and the buzzers open (the phones get the words then)');
  await host.keyboard.press('r');
  await stage('[data-slide="answer"]').waitFor();
  await stage('.timer').waitFor({ state: 'detached' });
  // Nobody buzzed: the answer closed the buzzers, and their row says so (not "✔ Answered: reveal the answer").
  await hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'Answer on screen: the buzzers stay closed' }).waitFor();
  assert(
    (await hostPanelIn(host).locator('button', { hasText: '🔔 Open the buzzers' }).count()) === 0 &&
      (await hostPanelIn(host).locator('button', { hasText: '↺ Reset buzzers' }).count()) === 0,
    'the answer shown with the buzzers open: the buzzers’ row says they stay closed, with no 🔔 Open the buzzers or ↺ Reset buzzers (both would refuse)',
  );
  // The saved wheel (W), over the answer: closing it starts no countdown over the answer.
  await host.keyboard.press('w');
  await stage('.ov .wheel').waitFor();
  await host.keyboard.press('Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  assert(
    (await stage('.timer').count()) === 0 && (await stage('[data-slide="answer"]').count()) === 1,
    'a wheel opened over the answer and closed starts no countdown over it',
  );
  // 🙈 Hide answer (R): the buzzers are just closed again, not "answered" (🔔 Open the buzzers is back in their row; phones:
  // not Clue over).
  await host.keyboard.press('r');
  await stage('[data-slide="answer"]').waitFor({ state: 'detached' });
  await hostPanelIn(host).locator('[data-buzzrow] button[data-box="buzzers"]', { hasText: '🔔 Open the buzzers' }).waitFor();
  await host.waitForFunction(() => {
    const s = window.__states.at(-1);
    return s && !s.answerShown && !s.done;
  });
  assert(
    !(await hostPanelIn(host).locator('[data-buzzrow]').innerText()).includes('Answered') && (await flowIs(host, '👁 Reveal answer')),
    'the answer hidden again: 🔔 Open the buzzers is back in the buzzers’ row (the blue button 👁 Reveal answer), and the phones aren’t told the clue is over',
  );
  await host.keyboard.press('Escape');
  await tileOf('qd').waitFor();

  // Dice rolled over a wheel tile's wheel (D after the spin), then closed: the question is up. A wheel opened later (W)
  // isn't the tile's own: the question stays on stream, the buzzers stay as they are, and closing it starts no countdown.
  await tileOf('qx').click();
  await stage('.ov .wheel').waitFor();
  await host.keyboard.press('w');
  await host.locator('.tc .result').waitFor();
  // (D puts the dice up ready in the wheel's place, D again rolls them.)
  await host.keyboard.press('d');
  await host.locator('.tc [data-step]', { hasText: 'Roll!' }).waitFor();
  await host.keyboard.press('d');
  // (Landed: the box's Roll again, greyed while they roll, can be pressed.)
  await host.locator('.tc [data-step]:not(:disabled)', { hasText: 'Roll again' }).waitFor();
  await host.keyboard.press('Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  await stage('.slide-area').waitFor();
  await host.keyboard.press('1');
  await host.keyboard.press('Shift+Enter');
  const missedAnn = hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'Missed: Ann' });
  await missedAnn.waitFor();
  await host.keyboard.press('w');
  await stage('.ov .wheel').waitFor();
  assert(
    (await stage('.slide-area').count()) === 1 &&
      (await missedAnn.count()) === 1 &&
      (await hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'The buzzers wait' }).count()) === 0 &&
      (await host.evaluate(() => window.__states.at(-1)?.phase)) !== 'lobby',
    'dice rolled over a wheel tile’s wheel: a wheel opened later isn’t the tile’s own (the question stays on stream, Ann stays missed)',
  );
  await host.keyboard.press('Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  assert((await stage('.timer').count()) === 0 && (await missedAnn.count()) === 1, 'closing that wheel starts no countdown (nor clears who missed)');
  await host.keyboard.press('Escape');
  await tileOf('qd').waitFor();

  // A Daily Double's question has no buzzers: their row keeps its room, so the stage keeps the board's size there too.
  // (Its wager box: the status line's ⚠ Viewers see this chip says viewers see the wager as it's typed, its sentence for
  // screen readers and in its tooltip, and the line stays one line.)
  const boardH = await stageH();
  const statusH = async () => Math.round((await statusLineIn(host).boundingBox()).height);
  const boardStatus = await statusH();
  await tileOf('qdd').click();
  const wager = host.locator('.dd input[type=number]');
  await wager.waitFor();
  const viewers = statusLineIn(host).locator('[data-viewers]');
  assert(
    (await viewers.locator('.sr-only').textContent()) === '⚠ Viewers can see this: they see this window, the wager as you type it too.' &&
      (await viewers.getAttribute('title')).includes('the wager as you type it too') &&
      !(await hostPanelIn(host).locator('.dd').innerText()).includes('Viewers can see') &&
      (await statusH()) === boardStatus,
    'single window, a Daily Double’s wager: the status line’s ⚠ Viewers see this chip says viewers see the wager as it’s typed (for screen readers and in its tooltip), on the line’s one line',
  );
  await host.locator('.dd .chip', { hasText: 'Ann' }).click();
  await wager.fill('100');
  await wager.press('Enter');
  await clueOpen();
  const ddH = await stageH();
  assert(ddH === boardH, `single window in buzzer mode, a Daily Double's question keeps the stage's size too (${boardH} / ${ddH} px)`);
  assert((await viewers.count()) === 0, 'its question up, the wager box and its chip are gone');
  await host.keyboard.press('Escape');
  await tileOf('qd').waitFor();

  // A wheel tile with nothing to ask: no question to wait for while its wheel is up.
  await tileOf('qo').click();
  await stage('.ov .wheel').waitFor();
  await hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'Nothing to buzz on: this tile is just its wheel' }).waitFor();
  assert(
    (await hostPanelIn(host).locator('button', { hasText: '↺ Reset buzzers' }).count()) === 0,
    'a wheel tile with nothing to ask: the buzzers’ row says there’s nothing to buzz on, with no ↺ Reset buzzers',
  );
  // R and U there: nothing to reveal and nothing to buzz on (no "Answer is showing", no "Clue over" on the phones).
  await host.keyboard.press('r');
  await toastsIn(host, { hasText: 'Nothing to reveal: this tile is just its wheel' }).waitFor();
  assert(
    !(await statusLineIn(host).innerText()).includes('Answer is showing') &&
      (await hostPanelIn(host).locator('[data-buzzrow]', { hasText: 'Nothing to buzz on' }).count()) === 1 &&
      (await host.evaluate(() => window.__states.at(-1)?.phase)) === 'lobby',
    'R on a wheel tile with nothing to ask says there’s nothing to reveal (no "Answer is showing", the phones stay in the lobby)',
  );
  await host.keyboard.press('u');
  await toastsIn(host, { hasText: 'Nothing to buzz on: this tile is just its wheel' }).waitFor();
  assert(true, 'and U says there’s nothing to buzz on (not "Close the wheel first: the question isn’t on screen yet")');
  await host.keyboard.press('Escape');
  await tileOf('qd').waitFor();

  // A dice tile: dice rolled over its question (D) leave it on stream, and its countdown going. (Rolled with the
  // controls hidden, Enter doesn't say to roll first: the panel's gone, its Roll! with it.)
  await tileOf('qd').click();
  await stage('.ov').waitFor();
  await host.keyboard.press('h');
  await host.locator('.play > .panel').waitFor({ state: 'detached' });
  await host.keyboard.press('d');
  // (Rolled and landed: not "Get ready to roll…", no die still rolling.)
  await host.waitForFunction(() => {
    const ov = document.querySelector('.stage-box .ov');
    return !!ov?.querySelector('.die') && !ov.textContent.includes('Get ready to roll') && !ov.querySelector('.die.rolling');
  });
  await host.evaluate(() => (document.getElementById('live-region').dataset.said = ''));
  await host.keyboard.press('Enter');
  await host.waitForFunction(() => !!document.getElementById('live-region').dataset.said);
  const saidNow = await host.evaluate(() => document.getElementById('live-region').dataset.said);
  assert(!saidNow.includes('first: D'), `controls hidden, the dice rolled: Enter doesn't say to roll them first (${saidNow})`);
  await host.keyboard.press('h');
  await host.locator('.tc .result').waitFor();
  await host.keyboard.press('Escape');
  await stage('.timer .num').waitFor();
  await timerAtMost(18);
  await host.keyboard.press('d');
  await host.locator('.tc [data-step]', { hasText: 'Roll!' }).waitFor();
  await host.keyboard.press('d');
  await host.locator('.tc .result').waitFor();
  assert((await stage('.slide-area').count()) === 1, 'dice rolled over a dice tile’s question leave the question on stream');
  await host.keyboard.press('Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  const after = await timerNum();
  assert(after <= 18, `closing them leaves its countdown going, not started again (${after} s left)`);
  await host.keyboard.press('Escape');
  await tileOf('qc').waitFor();

  // Under the cover (K): a tile opened meanwhile keeps its countdown paused until the cover comes off.
  await host.keyboard.press('k');
  await stage('.cover').waitFor();
  await tileOf('qc').dispatchEvent('click');
  await stage('.timer.paused').waitFor();
  await host.waitForTimeout(1300);
  assert((await timerNum()) === 20 && (await stage('.timer.paused').count()) === 1, 'a tile opened under the cover: its countdown waits, paused at 20');
  await host.keyboard.press('k');
  await stage('.cover').waitFor({ state: 'detached' });
  await timerAtMost(19);
  assert(true, 'uncovered, it runs');
  await host.keyboard.press('Escape');
  await tileOf('qy').waitFor();

  // Shift+Esc (↩ Cancel's key) while a wheel tile's own wheel waits to spin: the wheel goes with the tile, which stays
  // playable, and its question never shows.
  const used = (id) => tileOf(id).evaluate((e) => e.classList.contains('used'));
  await tileOf('qy').click();
  await stage('.ov .wheel').waitFor();
  await host.keyboard.press('Shift+Escape');
  await tileOf('qy').waitFor();
  await stage('.ov').waitFor({ state: 'detached' });
  const question = stageBoxIn(host).getByText('Third wheel question').first();
  assert(
    (await used('qy')) === false && (await question.count()) === 0,
    'Shift+Esc with a wheel tile’s wheel up puts the tile back and takes the wheel down, without its question',
  );
  // Its score effect given and the wheel closed (the question up): ↩ Put back waits for an Undo all the same.
  await tileOf('qy').click();
  await stage('.ov .wheel').waitFor();
  await host.keyboard.press('w');
  await host.locator('.ac').waitFor({ timeout: 8000 });
  await host.locator('.tc > .row .chip', { hasText: 'Cy' }).click();
  await host.locator('.ac .delta', { hasText: 'Cy: +$100' }).waitFor();
  await host.locator('.ac').getByRole('button', { name: 'Confirm' }).click();
  await host.locator('.ac').waitFor({ state: 'detached' });
  await host.keyboard.press('Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  await question.waitFor();
  const cancel = flowButton(host, 'putback');
  assert(await cancel.isDisabled(), 'its points given and its wheel closed: ↩ Put back (keep tile) still waits for an Undo');
  await host.keyboard.press('Control+z');
  await hostPanelIn(host).locator('[data-flow="putback"]:enabled').waitFor();
  await cancel.click();
  await tileOf('qy').waitFor();
  assert((await used('qy')) === false, 'undone, it puts the tile back');
  // R twice before the spin: the second, in the check, is 👁 Reveal anyway (a wheel that won't spin). Shift+Esc puts the
  // tile back.
  await tileOf('qy').click();
  await stage('.ov .wheel').waitFor();
  await host.keyboard.press('r');
  await checkItem(host, 'toolgate').waitFor();
  await goOnCheck(host, { ready: true }).waitFor();
  await host.keyboard.press('r');
  await stage('[data-slide="answer"]').waitFor();
  assert(true, 'R again before the spin shows the answer anyway');
  await host.keyboard.press('Shift+Escape');
  await stage('.ov').waitFor({ state: 'detached' });
  await tileOf('qy').waitFor();
  // ▦ Done ▶ board while a wheel tile's own wheel waits to spin: the wheel goes with the tile.
  await tileOf('qy').click();
  await stage('.ov .wheel').waitFor();
  await hostPanelIn(host).locator('button.done-board').click();
  await tileOf('qy').waitFor();
  await stage('.ov').waitFor({ state: 'detached' });
  assert(await used('qy'), '▦ Done ▶ board with a wheel tile’s wheel still up takes the wheel off the stage with the tile');
  // Esc while its wheel spins: it lands first, and offers its score effect (as W, D and a click wait for it).
  await tileOf('qs').click();
  await stage('.ov .wheel').waitFor();
  const wheelSaid = () => statusLineIn(host).locator('.say').innerText();
  assert(
    (await wheelSaid()) === '🎡 Wheel tile · spin it (W)',
    `a wheel tile with nothing to ask: the status line says “${await wheelSaid()}”, not “No question on this tile”`,
  );
  await host.keyboard.press('w');
  await hostPanelIn(host).locator('[data-next]:disabled').waitFor();
  assert((await wheelSaid()) === '🎡 Wheel tile · spun', `spinning, it says “${await wheelSaid()}”`);
  await host.keyboard.press('Escape');
  await toastsIn(host, { hasText: 'Still spinning: wait for it to land' }).waitFor();
  assert(
    (await stage('.ov .wheel').count()) === 1 && (await stage('.board').count()) === 0,
    'Esc while a wheel tile’s wheel spins says to wait for it to land, and the wheel stays',
  );
  await host.locator('.ac').waitFor({ timeout: 8000 });
  // Landed: the keys go back to its blue button (not to the side button they fell to while Spin! was off).
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  assert((await mainLabel(host)) === '▦ Done ▶ board', 'it lands with its score effect to give, and the keys on its blue ▦ Done ▶ board');
  // Its points given: ↩ Put back (keep tile) waits for an Undo, as after an award; then it takes the wheel down with it.
  await host.locator('.tc > .row .chip', { hasText: 'Cy' }).click();
  await host.locator('.ac .delta', { hasText: 'Cy: +$100' }).waitFor();
  await host.locator('.ac').getByRole('button', { name: 'Confirm' }).click();
  await host.locator('.ac').waitFor({ state: 'detached' });
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  assert(await cancel.isDisabled(), 'its score effect given: the keys go back to ▦ Done ▶ board, and ↩ Put back (keep tile) waits for an Undo');
  await host.keyboard.press('Shift+Escape');
  await toastsIn(host, { hasText: 'Points were given for this clue' }).waitFor();
  assert((await stage('.ov .wheel').count()) === 1 && (await stage('.board').count()) === 0, 'and so does Shift+Esc (the wheel stays, the tile open)');
  await host.keyboard.press('Control+z');
  await host.locator('.ac').waitFor();
  await cancel.click();
  await tileOf('qs').waitFor();
  await stage('.ov').waitFor({ state: 'detached' });
  assert((await used('qs')) === false, 'undone, ↩ Put back (keep tile) puts the tile back and takes its wheel off the stage');
  // A dice tile with nothing to ask: rolled, the keys are on ▦ Done ▶ board; ↩ Put back takes the dice down too.
  await tileOf('qz').click();
  await stage('.ov').waitFor();
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  // The status line says what the tile is and what's next, not "No question on this tile".
  const said = () => statusLineIn(host).locator('.say').innerText();
  assert((await said()) === '🎲 Dice tile · roll it (D)', `the status line: “${await said()}”`);
  await host.keyboard.press('d');
  await host.locator('.tc .result').waitFor();
  await host.waitForFunction(() => document.activeElement?.matches('.panel [data-next]'));
  assert((await mainLabel(host)) === '▦ Done ▶ board', 'a dice tile rolled: the keys are on its blue ▦ Done ▶ board');
  assert((await said()) === '🎲 Dice tile · rolled', `and the status line: “${await said()}”`);
  await cancel.click();
  await tileOf('qz').waitFor();
  await stage('.ov').waitFor({ state: 'detached' });
  assert((await used('qz')) === false, '↩ Put back (keep tile) on a rolled dice tile takes the dice off the stage');
  // Rolled, then a reload: closing the dice still finishes the tile (no empty slide left in the clue).
  await tileOf('qz').click();
  await stage('.ov').waitFor();
  await host.keyboard.press('d');
  await host.locator('.tc .result').waitFor();
  await until(async () => (await stored(host))?.toolTile === 'qz', { timeout: 10_000, every: 100 });
  await host.reload();
  await host.getByRole('button', { name: 'Resume game' }).click();
  await host.locator('.mode-ask .mode', { hasText: 'Single window' }).click();
  await host.locator('.tc .result').waitFor();
  assert((await mainLabel(host)) === '▦ Done ▶ board', 'after a reload the rolled dice are back, with ▦ Done ▶ board');
  await host.keyboard.press('Escape');
  await tileOf('qz').waitFor();
  assert(
    (await used('qz')) && (await statusLineIn(host, { hasText: '🎲 Dice tile' }).count()) === 0,
    'and closing them finishes the tile, as before the reload',
  );
  await ctx.close();
}

/**
 * The "Starting soon" countdown past 0 (on a fake clock): "Starting now!" for about 30 s, then the card has its own
 * words again and the host's ▶ Start countdown is back (never "Starting now!" for as long as the host takes).
 */
async function soonOver() {
  section('The “Starting soon” countdown past 0');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.clock.install();
  const host = await ctx.newPage();
  host.on('pageerror', (e) => errors.push(`[soon] ${e.message}`));
  await host.goto(pathToFileURL(file).href);
  await addClassicRounds(host);
  await playWithPlayers(host, 2);
  const [aud] = await Promise.all([host.waitForEvent('popup'), host.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  aud.on('pageerror', (e) => errors.push(`[soon audience] ${e.message}`));
  await aud.locator('.soon-text').waitFor();
  await openOnStream(host);
  await host.getByLabel('Countdown minutes').fill('1');
  await host.getByRole('button', { name: '▶ Start countdown' }).click();
  await ctx.clock.runFor(2000);
  const early = await aud.locator('.soon-count').innerText();
  assert(/^0:5\d$/.test(early), `the countdown runs on the Starting soon card (${early})`);
  await ctx.clock.runFor(60_000);
  assert(
    (await aud.locator('.soon-count').innerText()) === 'Starting now!' && (await host.getByRole('timer').innerText()) === 'Starting now!',
    'at 0 the card says “Starting now!”, and so does the host’s line',
  );
  await ctx.clock.runFor(31_000);
  await aud.locator('.soon-count').waitFor({ state: 'detached' });
  assert(
    (await aud.locator('.soon-text').innerText()) === 'Starting soon…',
    'about 30 s later the card goes back to its own words (no “Starting now!” for as long as the host takes)',
  );
  assert(
    (await host.getByRole('button', { name: '▶ Start countdown' }).count()) === 1 && (await host.getByRole('timer').count()) === 0,
    'and the host’s line is ▶ Start countdown again',
  );
  await ctx.close();
}

/**
 * 🎨 Theme › Plates in one window at 1280×720 (Top, then Hidden): on the board a score pop stays inside the bar's
 * band (never over a row of tiles); the Final follows the setting (plates at the top over its wagers and reveals, or
 * none at all); and the reveal card keeps one width from a short name to a long one and back.
 */
async function finalBar() {
  const slide = (id, t) => ({
    background: {},
    elements: [
      {
        id,
        kind: 'text',
        text: t,
        x: 120,
        y: 90,
        w: 1680,
        h: 900,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        font: 'Arial',
        size: 110,
        weight: 700,
        italic: false,
        underline: false,
        uppercase: false,
        color: '#fff',
        align: 'center',
        vAlign: 'middle',
        lineHeight: 1.2,
        letterSpacing: 0,
        autoFit: true,
      },
    ],
  });
  for (const scoreBar of ['top', 'hidden']) {
    section(`Plates ${scoreBar}, from the board to the Final's reveals`);
    const game = {
      id: `g_bar_${scoreBar}`,
      version: 2,
      title: 'Bar',
      settings: {
        allowNegativeScores: true,
        deductOnWrong: true,
        defaultTimerSeconds: 30,
        finalTimerSeconds: 30,
        currencySymbol: '$',
        rollOffDie: 20,
        pickerFollowsAward: true,
        timerAutoStart: false,
        roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      },
      players: ['Ann', 'Bartholomew Montgomery', 'Cy'].map((name, i) => ({
        id: `p${i + 1}`,
        name,
        color: ['#56b4e9', '#d55e00', '#009e73'][i],
        startScore: 0,
      })),
      rounds: [
        {
          id: 'r_b',
          name: 'Board',
          mode: 'board',
          values: [200, 400],
          dailyDoubleCount: 0,
          categories: ['One', 'Two'].map((title, c) => ({
            id: `c${c}`,
            title,
            clues: [0, 1].map((r) => ({
              id: `q${c}_${r}`,
              value: null,
              type: 'standard',
              questionSlide: slide(`qs${c}${r}`, `Clue ${c}-${r}`),
              answerSlide: slide(`as${c}${r}`, 'Answer'),
            })),
          })),
        },
        {
          id: 'r_f',
          name: 'Final Jeopardy!',
          mode: 'final',
          category: 'Movies',
          questionSlide: slide('fq', 'The question'),
          answerSlide: slide('fa', 'The answer'),
          timerSeconds: 30,
          allowNonPositive: true,
          phoneAnswersOff: true,
        },
      ],
      media: [],
      audio: {},
      wheels: [],
      dice: [],
      theme: { scoreBar },
    };
    const gameFile = resultsPath(`stream-bar-${scoreBar}.json`);
    writeFileSync(gameFile, JSON.stringify(game));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const host = await ctx.newPage();
    host.on('pageerror', (e) => errors.push(`[bar ${scoreBar}] ${e.message}`));
    await host.goto(pathToFileURL(file).href);
    await openGameFile(host, gameFile);
    await host.getByText(/^Opened “/).waitFor();
    await host.getByRole('button', { name: '▶ Play' }).click();
    await host.getByRole('button', { name: 'Start game ▶' }).click();
    const st = (sel) => stageBoxIn(host).locator(sel);
    /** An element's box in stage pixels (1920×1080), or null. */
    const box = (sel, i = 0) =>
      host.evaluate(
        ([sel, i]) => {
          const s = document.querySelector('.stage-box .stage').getBoundingClientRect();
          const k = s.width / 1920;
          const b = document.querySelectorAll(`.stage-box ${sel}`)[i]?.getBoundingClientRect();
          return b ? { top: (b.top - s.top) / k, bottom: (b.bottom - s.top) / k, width: b.width / k } : null;
        },
        [sel, i],
      );
    await st('.board .tile').first().waitFor();
    await host.waitForTimeout(400);

    if (scoreBar === 'top') {
      // A pop over Bartholomew's plate at the top: inside the bar's band, clear of the category row under it.
      await st('.tile[data-clue="q1_1"]').click();
      await host.keyboard.press('2');
      await host.keyboard.press('Enter');
      await host.keyboard.press('Escape');
      // (The pop at the foot fades as the one on the plate comes: the plate's.)
      await st('.pop:not([inert])').waitFor();
      await host.waitForTimeout(400);
      const [pop, bar, row] = [await box('.pop:not([inert])'), await box('.board-screen .score-area'), await box('.board .tile')];
      assert(
        bar.top < 1 && pop.top >= bar.top && pop.bottom <= bar.bottom + 0.5 && pop.bottom <= row.top,
        `the pop stays in the top bar's band, off the tiles (pop ${Math.round(pop.top)}–${Math.round(pop.bottom)}, bar to ${Math.round(bar.bottom)}, tiles from ${Math.round(row.top)})`,
      );
      // Its long name gives way ("…") so it's no wider than its plate (and a little): the points show whole.
      const onPlate = await host.evaluate(() => {
        const k = document.querySelector('.stage-box .stage').getBoundingClientRect().width / 1920;
        const p = document.querySelector('.stage-box .pop.anchored');
        const r = p.getBoundingClientRect();
        const plate = document.querySelectorAll('.stage-box .plate')[1].getBoundingClientRect();
        const who = p.querySelector('.who');
        const amt = p.querySelector('.amt');
        const mark = p.querySelector('.mark');
        return {
          over: Math.round(Math.max(plate.left - r.left, r.right - plate.right) / k),
          cut: who.offsetWidth > 0 && who.scrollWidth > who.clientWidth,
          whole: amt.scrollWidth <= amt.clientWidth + 1 && amt.getBoundingClientRect().right <= r.right + 0.5,
          mark: mark && mark.offsetWidth > 0 ? mark.textContent : null,
        };
      });
      assert(
        onPlate.over <= 10 && onPlate.cut && onPlate.whole && onPlate.mark === '✔',
        `a pop over Bartholomew Montgomery's plate cuts the name with "…" to stay on the plate, its points whole and its ✔ in sight (${JSON.stringify(onPlate)})`,
      );
    } else assert(!(await st('.board-screen .score-area').count()), 'no score bar on the board');

    await nextRoundOf(host);
    await st('.final-sub').waitFor();
    await host.waitForTimeout(400);
    if (scoreBar === 'top') {
      const [bar, label, sub] = [await box('.score-area'), await box('.final-label'), await box('.final-sub')];
      assert(
        bar.top < 1 && label.top >= bar.bottom && sub.bottom <= 1080,
        `the wagers: plates at the top, the Final's name under them and “Make your wagers…” on the stage (bar to ${Math.round(bar.bottom)}, name from ${Math.round(label.top)}, words to ${Math.round(sub.bottom)})`,
      );
    } else assert(!(await st('.score-area').count()), 'the wagers: no plates');
    const wagers = finalControlsIn(host).locator('.wagers input[data-wager]');
    for (let i = 0; i < 3; i++) await wagers.nth(i).fill('0');
    await finalControlsIn(host).click({ position: { x: 2, y: 2 } });
    if (scoreBar === 'top') {
      // Each wager's dot on the stage, whole: under its plate (over it, the stage's top edge would cut it off).
      await st('.score-area .tick').nth(2).waitFor();
      const ticks = await Promise.all([0, 1, 2].map((i) => box('.score-area .tick', i)));
      const score = await box('.score-area .plate .score');
      assert(
        ticks.every((t) => t.top >= score.bottom - 0.5 && t.bottom <= 1080),
        `the wagers in: each dot whole on the stage, under its plate's score (from ${ticks.map((t) => Math.round(t.top)).join(', ')}; the score to ${Math.round(score.bottom)})`,
      );
    }
    await mainButton(host, 'Show question ▶').click();
    await mainButton(host, '👁 Reveal answer').click();
    await revealAnyway(host);
    await mainButton(host, 'Start player reveals ▶').click();
    const widths = [];
    for (const n of ['1', '2', '3']) {
      await host.keyboard.press(n);
      await host.waitForTimeout(600);
      const card = await box('.spot');
      widths.push(Math.round(card.width));
      if (scoreBar === 'top') {
        const bar = await box('.score-area');
        assert(
          bar.top < 1 && card.top >= bar.bottom && card.bottom <= 1080,
          `reveal ${n}: the card under the top plates, on the stage (${Math.round(card.top)}–${Math.round(card.bottom)})`,
        );
      } else assert(!(await st('.score-area').count()) && card.bottom <= 1080, `reveal ${n}: no plates, the card on the stage`);
    }
    assert(new Set(widths).size === 1 && widths[0] <= 1920, `the reveal card keeps one width for Ann, Bartholomew Montgomery and Cy (${widths.join(', ')})`);
    const hint = await hostPanelIn(host).locator('details.how').textContent();
    assert(
      hint.includes('or on the stage') === (scoreBar !== 'hidden'),
      `the panel's how-to says the stage's plates spotlight only when they're there (${scoreBar})`,
    );
    await ctx.close();
  }
}

/** ⚖ Rules during the game: 📺 On stream at its foot, each change counting at once, an editor step. */
async function onStreamDuring() {
  section('📺 On stream in ⚖ Rules during the game (one window)');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(pathToFileURL(file).href);
  await addClassicRounds(p);
  await playWithPlayers(p, 3);
  await openOnStream(p);
  // (The pre-game field is named for the button: ⬛ Be right back card (K).)
  await p.getByLabel('⬛ Be right back card (K)').fill('Snack break');
  await p.getByLabel('⬛ Be right back card (K)').press('Tab');
  await p.getByRole('button', { name: 'Start game ▶' }).click();
  await p.getByRole('button', { name: 'Skip intro' }).click();
  await boardIn(stageBoxIn(p)).waitFor();
  const cover = stageBoxIn(p).locator('.cover-text');
  await p.keyboard.press('k');
  await cover.filter({ hasText: 'Snack break' }).waitFor();
  await hostPanelIn(p).getByRole('button', { name: '⚖ Rules', exact: true }).click();
  const win = p.getByRole('dialog', { name: 'Rules', exact: true });
  const onStream = win.locator('[data-rules-stream]');
  await onStream.waitFor();
  const words = onStream.getByPlaceholder('Be right back');
  assert(
    (await onStream.locator('h3').innerText()) === '📺 On stream' &&
      (await win.locator('[data-every-round-rules]').boundingBox()).y < (await onStream.boundingBox()).y &&
      (await onStream.getByPlaceholder('Starting soon…').count()) === 0 &&
      (await onStream.getByRole('button', { name: '▶ Start countdown' }).count()) === 0 &&
      (await words.inputValue()) === 'Snack break' &&
      (await onStream.getByLabel(/Show the category and value on clue screens/).count()) === 1 &&
      (await onStream.getByLabel(/Reduce motion on stream/).count()) === 1,
    '⚖ Rules during the game has 📺 On stream at its foot, after Every round: the cover card’s words as typed before the game, the captions, Reduce motion (no “Starting soon” card, a pre-game screen)',
  );
  await words.fill('Pizza is here');
  await words.press('Tab');
  await cover.filter({ hasText: 'Pizza is here' }).waitFor();
  assert(true, 'the cover card’s words changed there while it’s up change the card on stream at once');
  await win.getByRole('button', { name: 'Done' }).click();
  await win.waitFor({ state: 'detached' });
  await p.keyboard.press('k');
  await stageBoxIn(p).locator('.cover').waitFor({ state: 'detached' });
  const brb = hostPanelIn(p).locator('.fixed .cover-toggle');
  assert(
    (await brb.getAttribute('title')) === 'K: viewers see only your “Pizza is here” card',
    `and ⬛ Be right back's tooltip quotes the new words (${await brb.getAttribute('title')})`,
  );
  // A step of the show too: Ctrl+Z on the game screen takes the new words back, its toast naming the change, and
  // Ctrl+Shift+Z brings them back.
  await p.keyboard.press('Control+z');
  await toastsIn(p, { hasText: 'Undid 📺 Be right back card text “Pizza is here”' }).waitFor();
  await until(async () => (await brb.getAttribute('title'))?.includes('“Snack break”'), {
    what: 'mid-game, Ctrl+Z takes back the cover card’s new words (⬛’s tooltip quotes “Snack break” again)',
  });
  assert(true, 'mid-game, Ctrl+Z takes back the cover card’s new words: “Undid 📺 Be right back card text “Pizza is here””');
  await p.keyboard.press('Control+Shift+z');
  await toastsIn(p, { hasText: 'Redid 📺 Be right back card text “Pizza is here”' }).waitFor();
  await until(async () => (await brb.getAttribute('title'))?.includes('“Pizza is here”'), { what: 'Ctrl+Shift+Z brings the new words back' });
  assert(true, 'and Ctrl+Shift+Z brings them back');
  // Reduce motion on stream is this computer's setting, not the game's: no step, and the next Ctrl+Z says so rather
  // than take back something older unseen.
  const reduceMotion = async () => {
    await hostPanelIn(p).getByRole('button', { name: '⚖ Rules', exact: true }).click();
    await onStream.getByLabel(/Reduce motion on stream/).click();
    await win.getByRole('button', { name: 'Done' }).click();
    await win.waitFor({ state: 'detached' });
  };
  await reduceMotion();
  await p.keyboard.press('Control+z');
  await toastsIn(p, { hasText: 'this computer’s setting, which Ctrl+Z doesn’t undo' }).waitFor();
  assert(
    (await brb.getAttribute('title'))?.includes('“Pizza is here”'),
    'Reduce motion changed mid-show: Ctrl+Z says it doesn’t undo this computer’s setting, and takes nothing older back',
  );
  await reduceMotion();
  // Right-click ⬛ › ✎ The card’s words… opens ⚖ Rules at 📺 On stream, the keys in the card's words.
  await brb.click({ button: 'right' });
  await p.getByRole('menuitem', { name: /✎ The card’s words…/ }).click();
  await win.waitFor();
  await p.waitForFunction(() => document.activeElement?.matches('[data-rules-stream] [data-cover-words]'));
  assert(
    (await onStream.getByLabel('⬛ Be right back card (K)').inputValue()) === 'Pizza is here' && (await onStream.isVisible()),
    'right-click ⬛ › ✎ The card’s words… opens ⚖ Rules at 📺 On stream, the keys in the ⬛ Be right back card’s words',
  );
  await p.keyboard.press('Escape');
  await win.waitFor({ state: 'detached' });
  // An editor step: in the editor, Ctrl+Z puts the old words back.
  await hostPanelIn(p).getByRole('button', { name: '🚪 Exit' }).click();
  await p.waitForTimeout(450);
  await p.getByRole('button', { name: 'Keep & leave', exact: true }).click();
  // (One window: the game's cover card first, then the editor.)
  await p.getByRole('button', { name: 'Go to the editor' }).click();
  await p.getByRole('button', { name: '▶ Play' }).waitFor();
  await p.keyboard.press('Control+z');
  await p.getByRole('button', { name: '▶ Play' }).click();
  await openOnStream(p);
  const back = await p.getByPlaceholder('Be right back').inputValue();
  assert(back === 'Snack break', `the change is a step in the editor: Ctrl+Z there puts the old words back (${back})`);
  await ctx.close();
}

/** The controls hidden in one window (no toast is drawn): a hint pulses the Show controls pill instead. */
async function hintsHidden() {
  section('A hint with the controls hidden in one window');
  const blank = { background: {}, elements: [] };
  const board = (id, name, clue) => ({
    id,
    name,
    mode: 'board',
    values: [200],
    dailyDoubleCount: 0,
    categories: [{ id: `c_${id}`, title: 'Facts', clues: [{ id: clue, value: null, type: 'standard', questionSlide: blank, answerSlide: blank }] }],
  });
  const game = {
    id: 'g_hidden',
    version: 2,
    title: 'Hidden controls',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: 20,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      pickerFollowsAward: true,
      timerAutoStart: false,
      roundIntro: { titleCard: false, tileFill: false, categoryReveal: 'off' },
      stream: {},
    },
    players: [
      ['Ann', '#e6194b'],
      ['Bob', '#3cb44b'],
    ].map(([name, color], i) => ({ id: `p${i + 1}`, name, color })),
    rounds: [board('r_one', 'One', 'qa'), board('r_two', 'Two', 'qb')],
    media: [],
    audio: {},
    dice: [],
    theme: {},
    wheels: [],
  };
  const gameFile = resultsPath('stream-hidden.json');
  writeFileSync(gameFile, JSON.stringify(game));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`[hidden] ${e.message}`));
  await p.goto(pathToFileURL(file).href);
  await openGameFile(p, gameFile);
  await p.getByText(/^Opened “/).waitFor();
  await p.getByRole('button', { name: '▶ Play' }).click();
  await p.getByRole('button', { name: 'Start game ▶' }).click();
  const skipIntro = p.getByRole('button', { name: 'Skip intro' });
  if (await skipIntro.isVisible().catch(() => false)) await skipIntro.click();
  const tile = stageBoxIn(p).locator('.board .tile[data-clue="qa"]');
  await tile.waitFor();
  // Played out: the blue button is Next: Two ▶, which only a click takes.
  await tile.click({ button: 'right' });
  await p.getByRole('menuitem', { name: /Mark as played/ }).click();
  await mainButton(p, 'Next: Two ▶').waitFor();
  await p.keyboard.press('h');
  const pill = p.locator('.show-controls');
  await pill.waitFor();
  assert((await pill.getAttribute('data-hint-pulse')) === null, 'controls hidden: the Show controls pill is still');
  await p.keyboard.press('n');
  await p.locator('.show-controls[data-hint-pulse]').waitFor();
  await p.waitForTimeout(300);
  assert(
    (await toastsIn(p).count()) === 0 && (await tile.count()) === 1 && (await stageBoxIn(p).locator('.board .tile[data-clue="qb"]').count()) === 0,
    'H, then N on a played-out board: no toast on stream, the Show controls pill pulses (“click Next: Two ▶ to go on”), and nothing goes',
  );
  await p.keyboard.press('h');
  await mainButton(p, 'Next: Two ▶').waitFor();
  assert(true, 'H brings the controls back, the round still the same');
  await ctx.close();
}

/** The next round, from a host page. */
async function nextRoundOf(p) {
  await p.waitForTimeout(450);
  await roundNavIn(p).locator('button').last().click();
  await p.waitForTimeout(450);
  const yes = leaveAnswer(p);
  if (await yes.isVisible()) await yes.click();
}

try {
  await page.goto(pathToFileURL(file).href);
  await addClassicRounds(page);
  // (The second clue has a question, for the question above its answer.)
  await page.locator('.tile').nth(1).click();
  const clueEditor = page.getByRole('dialog', { name: 'Edit clue' });
  await clueEditor.locator('[data-field="q"]').fill('Name a dog breed');
  await clueEditor.getByRole('button', { name: /Done/ }).click();
  await playWithPlayers(page, 3);

  // Pre-game: single window says what viewers see, and the audience window is recommended.
  const warn = await page.locator('.pregame .exposed').innerText();
  assert(
    (await page.locator('.pregame .exposed').count()) === 1 &&
      warn.includes('everything on it is on stream') &&
      warn.includes('a wager you type shows as dots'),
    'single-window mode warns once (in ✅ Before you start) that viewers see everything',
  );
  assert(!(await page.locator('.modes').innerText()).includes('Recommended'), 'neither display mode is tagged “Recommended” (single window is the default)');

  // The stream cards' words, the caption, and a countdown on the Starting soon card (in the audience window), all under
  // 📺 On stream's fold, whose line then says what's set.
  const streamFold = await openOnStream(page);
  await page.getByPlaceholder('Starting soon…').fill('Back in a sec, chat');
  await page.getByPlaceholder('Starting soon…').press('Tab');
  await page.getByPlaceholder('Be right back').fill('Snack break');
  await page.getByPlaceholder('Be right back').press('Tab');
  await page.getByLabel(/Show the category and value on clue screens/).check();
  await page.getByLabel('Countdown minutes').fill('2');
  await page.getByRole('button', { name: '▶ Start countdown' }).click();
  assert(/^Starting in [12]:\d\d$/.test(await page.getByRole('timer').innerText()), 'the host sees the countdown’s time left');
  assert((await page.getByRole('button', { name: 'Stop countdown' }).count()) === 1, 'next to ■ Stop');
  const streamLine = await streamFold.locator('summary').innerText();
  assert(
    /“Back in a sec, chat” · 📺 Show it · countdown [12]:\d\d · cover “Snack break” · captions on/.test(streamLine),
    `📺 On stream’s line says what’s set, with 📺 Show it in one window (${streamLine})`,
  );
  // A new game shows the question above the answer (an older one doesn't, until this is ticked); the line says so.
  const qOnA = page.getByLabel(/Show the question above the answer/);
  assert(
    (await qOnA.isChecked()) && streamLine.endsWith(' · question over answers'),
    `a new game has Show the question above the answer ticked (${streamLine})`,
  );
  await qOnA.uncheck();
  assert(!(await streamFold.locator('summary').innerText()).includes('question over answers'), 'unticked, the line no longer says it');
  await qOnA.check();
  // Reduce motion on stream is here too (the same setting as ⚙ Settings).
  await page.getByLabel(/Reduce motion on stream/).check();
  assert(await page.evaluate(() => document.documentElement.classList.contains('reduce-stream')), 'the pre-game screen has Reduce motion on stream');
  await page.getByLabel(/Reduce motion on stream/).uncheck();
  const [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
  await aud.locator('.soon-text').waitFor();
  assert((await aud.locator('.soon-text').innerText()) === 'Back in a sec, chat', 'the Starting soon card says what the host typed');
  const titlePx = await aud.locator('.soon .round-name').evaluate((e) => parseFloat(e.style.fontSize));
  assert(titlePx >= 100, `a short game title on the Starting soon card is big, not shrunk to the smallest size (${titlePx}px)`);
  assert(/^[12]:\d\d$/.test(await aud.locator('.soon-count').innerText()), 'and counts down to the start');
  assert(!(await page.locator('.pregame .exposed').count()), 'with the audience window open, no single-window warning');
  // 🖥 Display's line for the audience window: open, with Bring it forward, and Close it apart, asking first.
  const audLine = page.locator('[data-audience-line]');
  await audLine.getByText('📺 Audience window open ✓').waitFor();
  assert(
    (await audLine.getByRole('button', { name: 'Bring it forward' }).count()) === 1,
    'with the audience window open, 🖥 Display says so, with Bring it forward',
  );
  await audLine.getByRole('button', { name: 'Close it' }).click();
  await audLine.getByText('Close the audience window? Your stream capture goes black.').waitFor();
  // (A question's buttons ignore a click right after it shows.)
  await page.waitForTimeout(450);
  await audLine.getByRole('button', { name: 'Keep it' }).click();
  await audLine.getByRole('button', { name: 'Bring it forward' }).waitFor();
  assert(!aud.isClosed(), 'its Close it asks first, and Keep it keeps it open');
  await audLine.getByRole('button', { name: 'Close it' }).click();
  await page.waitForTimeout(450);
  await audLine.getByRole('button', { name: 'Close it' }).click();
  if (!aud.isClosed()) await aud.waitForEvent('close', { timeout: 3000 });
  await audLine.getByText('📺 Audience window: not open yet (Start opens it)').waitFor();
  assert((await audLine.getByRole('button', { name: '📺 Open it now' }).count()) === 1, 'closed, the line says it isn’t open yet, with 📺 Open it now');
  // A opens it again before the game, as in the game.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  const [aud2] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('a')]);
  await aud2.waitForLoadState('domcontentloaded');
  await audLine.getByText('📺 Audience window open ✓').waitFor();
  assert(true, 'A opens the audience window before the game too');
  await page.locator('.mode', { hasText: 'Single window' }).click();
  if (!aud2.isClosed()) await aud2.waitForEvent('close', { timeout: 3000 });

  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click();
  // The bar's ⬛ Be right back quotes the card's words typed above, and the status line says them while it's up.
  const brb = hostPanelIn(page).locator('.fixed .cover-toggle');
  assert(
    (await brb.getAttribute('title')) === 'K: viewers see only your “Snack break” card',
    `⬛ Be right back's tooltip quotes the card's words (${await brb.getAttribute('title')})`,
  );
  await page.keyboard.press('k');
  await statusLineIn(page).getByText('⬛ Viewers see “Snack break”').waitFor();
  assert((await brb.getAttribute('aria-label')) === 'Back on (K)', 'K: the status line says viewers see “Snack break”, the button reads ▶ Back on');
  await page.keyboard.press('k');
  await statusLineIn(page).getByText('⬛ Viewers see “Snack break”').waitFor({ state: 'detached' });

  // The host's mouse on the board or a score plate (on stream in one window): the tile keeps its own color (only
  // brighter), the plate its own, not the buttons' grey under the mouse.
  const hovered = async (loc) => {
    await loc.hover();
    return loc.evaluate(
      (e) =>
        new Promise((done) => {
          const look = () => (e.matches(':hover') ? done(getComputedStyle(e).backgroundColor) : requestAnimationFrame(look));
          look();
        }),
    );
  };
  const hoverTile = boardTilesIn(boardIn(stageBoxIn(page))).nth(4);
  const tileBg = await hoverTile.evaluate((e) => getComputedStyle(e).backgroundColor);
  const hoverPlate = stageBoxIn(page).locator('.plate').first();
  const plateBg = await hoverPlate.evaluate((e) => getComputedStyle(e).backgroundColor);
  const onTile = await hovered(hoverTile);
  const onPlate = await hovered(hoverPlate);
  assert(
    onTile === tileBg && onPlate === plateBg,
    `one window: a tile or plate under the mouse keeps its color on stream (${tileBg} → ${onTile}, ${plateBg} → ${onPlate})`,
  );

  // A clue opening keeps the stage's size (the ✔ / ✘ buttons don't wrap the player row).
  const board = await stageSize();
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(0)
    .click();
  assert((await stageSize()) === board, `opening a clue keeps the stage at ${board}`);
  assert((await page.locator('.stage .caption').innerText()).includes('$200'), 'the clue screen has its category and value caption');
  await page.keyboard.press('1');
  assert((await stageSize()) === board, 'selecting a player keeps it too');

  // Score pops: over the score bar once back on the board, gone when the next clue opens.
  await page.keyboard.press('Enter');
  await page.locator('.stage .pop:not([inert])').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // (The pop at the foot fades as the one on the plate comes: the plate's.)
  const pop = await page.locator('.stage .pop:not([inert])').boundingBox();
  const bar = await page.locator('.stage .board-screen .score-area').boundingBox();
  const plate = await page.locator('.stage .plate').first().boundingBox();
  const num = await page.locator('.stage .plate').first().locator('.score').boundingBox();
  assert(
    pop && pop.x + pop.width / 2 > plate.x && pop.x + pop.width / 2 < plate.x + plate.width && pop.y >= bar.y && pop.y + pop.height <= num.y + 1,
    `back on the board, the score pop sits on its player’s plate, above the score, inside the score bar (off the tiles) (${JSON.stringify({ pop, bar: bar.y, num: num.y })})`,
  );
  await boardTilesIn(boardIn(stageBoxIn(page)))
    .nth(1)
    .click();
  // (Well before the pop's own 2.2 s, after its fade-out.)
  await page.waitForTimeout(700);
  assert(!(await page.locator('.stage .pop').count()), 'a new clue clears the score pops');
  // The answer, with the question above it: its words in a band across the top, the slide smaller under it, the stage
  // its size.
  const asked = 'Name a dog breed';
  const recap = page.locator('.stage [data-question-recap]');
  assert((await recap.count()) === 0, 'no question band over the question itself');
  await page.keyboard.press('r');
  await recap.waitFor();
  const band = await recap.boundingBox();
  const answerArea = await page.locator('.stage [data-slide="answer"] .slide-area').boundingBox();
  const stageBox = await page.locator('.stage').boundingBox();
  assert(
    (await recap.innerText()).replace(/\s+/g, ' ').trim() === asked &&
      (await stageSize()) === board &&
      band.y + band.height <= answerArea.y + 1 &&
      answerArea.height < stageBox.height - 1,
    `the answer slide has the question above it (“${asked}”), the slide drawn smaller under it, the stage still ${board}`,
  );
  await page.keyboard.press('r');
  await recap.waitFor({ state: 'detached' });

  // B covers (as K does) in a Jeopardy round too, instead of leaving the clue; the card says what the host typed.
  await page.keyboard.press('b');
  await page.locator('.stage .cover-card').waitFor();
  assert((await page.locator('.stage .cover-card').innerText()).includes('Snack break'), 'B covers the screen with the cover text');
  assert((await statusLineIn(page).innerText()).includes('Category 2'), 'B does not leave the clue');
  await page.keyboard.press('b');
  await page.keyboard.press('Escape');

  // The key list stays over the host panel in single-window mode: the stage is not covered. (With the controls hidden
  // by H, they come back for it, and go again after.)
  await page.keyboard.press('h');
  await page.locator('.play > .panel').waitFor({ state: 'detached' });
  // (No cursor over the stage while the mouse is still; it's back once it moves.)
  const stillCursor = await boardIn(stageBoxIn(page))
    .locator('.tile:not(.used)')
    .first()
    .evaluate((e) => getComputedStyle(e).cursor);
  await page.mouse.move(300, 200);
  await page.mouse.move(310, 210);
  // (Read while "Show controls" shows: the mouse counts as moving for a moment only.)
  const movedCursor = await (
    await page.waitForFunction(
      () => document.querySelector('.show-controls.shown') && getComputedStyle(document.querySelector('.stage-box .board .tile:not(.used)')).cursor,
    )
  ).jsonValue();
  assert(
    stillCursor === 'none' && movedCursor === 'pointer',
    `one window with the controls hidden: no cursor over the stage while the mouse is still (${stillCursor}), until it moves (${movedCursor})`,
  );
  await page.keyboard.press('?');
  // (It moves there once the host panel's box is measured, a frame after it opens.)
  await page
    .locator('.in-panel [role="dialog"]')
    .waitFor({ timeout: 3000 })
    .catch(() => {});
  const keys = await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).boundingBox();
  const stage = await stageBoxIn(page).boundingBox();
  assert(keys.y >= stage.y + stage.height - 1, 'the keyboard shortcuts show under the stage, not over it');
  assert((await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).innerText()).includes('RPG'), 'the shortcuts are grouped by round');
  await page.keyboard.press('Escape');
  await page.locator('.play > .panel').waitFor({ state: 'detached' });
  assert(true, 'H had hidden the controls: closing the list hides them again');
  // A touch screen (no mouse to move): a tap on a tile shows Show controls, and does nothing on stream.
  await page.locator('.show-controls.shown').waitFor({ state: 'detached' });
  const touch = await context.newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const tile = await boardIn(stageBoxIn(page)).locator('.tile:not(.used)').first().boundingBox();
  await page.evaluate(() => ((window.__clicks = 0), addEventListener('click', () => window.__clicks++, true)));
  const at = { x: Math.round(tile.x + tile.width / 2), y: Math.round(tile.y + tile.height / 2) };
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => window.__clicks > 0);
  await page.locator('.show-controls.shown').waitFor();
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await touch.detach();
  await page.keyboard.press('h');
  assert(
    /pick a tile|Who picks first/i.test(await statusLineIn(page).innerText()),
    'controls hidden, a tap on the touch screen shows Show controls, and the tile it landed on stays shut',
  );

  // 📊 Standings (S), headed Standings: copy them.
  await page.keyboard.press('s');
  await stageBoxIn(page).locator('.sb .line').first().waitFor();
  assert((await stageBoxIn(page).locator('.sb h1').innerText()).trim() === 'Standings', 'S’s overlay is headed Standings');
  await page.waitForTimeout(600);
  await scoresStayOneLine(stageBoxIn(page).locator('.sb .line'), 'the Standings');
  await page.getByRole('button', { name: '📋 Copy standings' }).click();
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert(clip.includes('🥇') && clip.includes('Player 1'), `Copy standings puts the standings on the clipboard (${clip})`);
  await page.keyboard.press('Escape');

  // The Final: the stage keeps one size through its steps; the wager boxes say viewers can see them.
  await nextRound();
  // Its title card comes first: the stage already has the Final's size, and the status line says what's on screen.
  await page.locator('.title-card .round-name').waitFor();
  const finalSize = await stageSize();
  const status = await statusLineIn(page).innerText();
  assert(status.includes('Title card') && !status.includes('Category on screen'), `the status line says the title card is up (${status})`);
  await page.getByRole('button', { name: 'Start the round ▶' }).click();
  await page.locator('.title-card .round-name').waitFor({ state: 'detached' });
  assert((await stageSize()) === finalSize, `starting the Final keeps the stage at ${finalSize}`);
  assert((await statusLineIn(page).innerText()).includes('Category on screen'), 'then the category is on screen');
  assert(!(await page.locator('.stage .final-label').count()), 'a Final without a category shows its name once');
  assert((await stageSize()) === finalSize, `taking wagers keeps the stage at ${finalSize}`);
  assert(
    (await hostPanelIn(page).locator('[data-viewers]').getAttribute('title')).includes('a wager you type shows as dots'),
    'the status line’s ⚠ Viewers see this chip says viewers see the wager boxes, a typed wager as dots',
  );
  assert((await statusLineIn(page).innerText()).includes('show as dots'), 'so does the status line');
  assert((await page.locator('.stage .score-area .plate').count()) === 3, 'the scores stay on screen while wagers are taken');
  const ticks = await page.locator('.stage .score-area .tick').count();
  const boxes = finalControlsIn(page).locator('.wagers input[data-wager]');
  for (let i = 0; i < 3; i++) await boxes.nth(i).fill('0');
  // One window: a wager the host types shows as dots while it's typed, and the box is empty once it's left ("hidden");
  // holding 👁 shows the wagers typed (viewers see them then too), letting go hides them again.
  const typing = await boxes.nth(2).evaluate((el) => getComputedStyle(el).getPropertyValue('-webkit-text-security'));
  await finalControlsIn(page).click({ position: { x: 2, y: 2 } });
  await page.waitForTimeout(200);
  const left = await boxes.evaluateAll((els) => els.map((el) => `${el.value}|${el.placeholder}`).join());
  assert(
    typing === 'disc' && left === '|hidden,|hidden,|hidden',
    `one window: a typed wager shows as dots, and once it's in the box is empty, “hidden” (${typing}; ${left})`,
  );
  const peek = finalControlsIn(page).getByRole('button', { name: /Hold to see the wagers/ });
  await peek.hover();
  await page.mouse.down();
  // (Held a while with the pointer still: the ⚠ coming beside it moves the Peek, and it stays held.)
  await page.waitForTimeout(400);
  const held = await boxes.evaluateAll((els) => els.map((el) => el.value).join());
  const stillHeld = await peek.getAttribute('aria-pressed');
  const heldChip = (await statusLineIn(page).locator('[data-viewers]').getAttribute('title')) ?? '';
  await page.mouse.up();
  const after = await boxes.evaluateAll((els) => els.map((el) => el.value).join());
  assert(
    (await peek.innerText()) === '🫣 Peek' && stillHeld === 'true' && held === '0,0,0' && after === ',,',
    `holding 🫣 Peek shows the typed wagers, still after a while, letting go hides them (${stillHeld}: ${held} / ${after})`,
  );
  assert(heldChip.includes('🫣 Peeking'), `while it's held the status line's ⚠ Viewers see this says so (${heldChip})`);
  assert((await page.locator('.stage .score-area .tick').count()) === 3 && ticks < 3, 'a ✔ shows on each plate once that wager is in');
  // The ▭ scores window shows them too; its 3 plates stay put when the question's countdown comes beside them.
  const [sc] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Shift+A')]);
  await sc.setViewportSize({ width: 1280, height: 180 });
  await sc.locator('.plate .tick').nth(2).waitFor();
  const scPlates = () => sc.locator('.plate').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)).join());
  const scBefore = await scPlates();
  await mainButton(page, 'Show question ▶').click();
  await sc.locator('.clock .timer').waitFor();
  await sc.locator('.plate .tick').first().waitFor({ state: 'detached' });
  const scAfter = await scPlates();
  assert(scAfter === scBefore, `the scores window: a ✔ for each wager in, and 3 plates that stay put when the countdown comes (${scBefore} / ${scAfter})`);
  assert((await stageSize()) === finalSize, 'the question keeps it');
  await mainButton(page, '👁 Reveal answer').click();
  // (Its think clock still running: it asks first.)
  await revealAnyway(page);
  await mainButton(page, 'Start player reveals ▶').click();
  assert((await stageSize()) === finalSize, 'and so do the reveals');
  const spot = await page.locator('.stage .spot-name').innerText();
  assert((await page.locator('.stage .score-area .plate.picker').innerText()).includes(spot), 'the score bar lights up the spotlit player');

  await soonOver();
  await finalBar();
  await pastelStage();
  await crowd();
  await viewers();
  await tileTools();
  await reloadMidGame();
  await onStreamDuring();
  await hintsHidden();

  assert(!dialogs.length, 'no browser dialogs' + (dialogs.length ? ': ' + dialogs.join(' | ') : ''));
  assert(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Stream E2E passed.');
} catch (e) {
  await failureShots('stream', page);
  console.error(e);
  if (errors.length) console.error('page errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
