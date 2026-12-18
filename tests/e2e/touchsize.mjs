// @ts-check
// Hosting on a touch screen with no mouse (a phone held upright, a tablet either way up): the host panel's fixed bar
// (↶ Undo … 🚪 Exit) and ⋯ Tools are at least 32px to tap, and so is every button in the Final's reveal rows (▲ ▼, the
// name, ½ Halve, 0 Nullify, Show wager, ✔ Right, ✘ Wrong), whose ✔ Right / ✘ Wrong stay clear of ½ Halve, 0 Nullify
// and Show wager where a row wraps; the RPG's and the board game's menus (＋ Screen…, 📍 Send to…, 📍 Spaces…) at least
// 28px. A touch screen shows no tooltips, so the bar keeps the words a sign can't say (▭ Scores window, 📺 Audience,
// ⬛ Be right back, ⛶ Stage only), and all of its words where they fit on one line (1100px wide and up); on an upright
// phone its buttons wrap one by one (three rows from 320 to 390px wide, no more than one more than before), on a tablet
// held upright two lines at 768 and one at 820; on a phone on its side (740×360) the panel is a column beside the stage: signs, wrapping, the
// tools row behind ⋯ Tools, the bar in two rows at most; on a short touch window not 3:2 (720×500) the panel is under
// the stage: signs, one line. The
// tools row keeps 🤫 Cards and 🎭 Deal… in words, but on an upright phone up to 800px tall
// (360×740), a tablet on its side shorter than 768px (1024×700, 1024×600: there the row stays one line) and a phone on
// its side. Each moment's box keeps its room (60px, or all it needs: the RPG's and the board game's at 1024×600 too),
// the stage is the same size as with a mouse (on a tablet held upright, at the top, the screen's width, as on a phone),
// and the fixed bar on screen. A score plate's "+N" list's lines are 32px to tap, and so are an adventure's 📝 Notes, both "＋N more ▾" and ⚖ Compare. With a mouse, nothing changes: the bar's words go to signs at 990–1340px as before, and the
// tools row's at 1040–1240px.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  assert,
  failureShots,
  finalControlsIn,
  gameJson,
  hostPanelIn,
  launchChromium,
  leaveAnswer,
  openGameFile,
  openMenu,
  plateMoreIn,
  resultsPath,
  section,
  sleep,
  stageBoxIn,
  statusLineIn,
  toolsRowIn,
  wagerTileGame,
} from './helpers.mjs';

/** @typedef {import('playwright-core').Page} Page */
/** @typedef {import('playwright-core').BrowserContextOptions} Opts */

const url = pathToFileURL(appFile()).href;
const browser = await launchChromium();
/** @type {string[]} */
const errors = [];

const touch = (/** @type {number} */ width, /** @type {number} */ height) => ({ viewport: { width, height }, hasTouch: true, isMobile: width < 600 });
const mouse = (/** @type {number} */ width, /** @type {number} */ height) => ({ viewport: { width, height } });
const say = (/** @type {Opts} */ o) => `${o.hasTouch ? 'touch' : 'mouse'} ${o.viewport?.width}×${o.viewport?.height}`;

/** @param {Opts} opts */
async function newPage(opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  return { ctx, page };
}

/** @param {Page} page */
const settle = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

/** The sample game, started in one window, past its intro. @param {Opts} opts */
async function sample(opts) {
  const { ctx, page } = await newPage(opts);
  await page.getByRole('button', { name: /Try a sample game/ }).click();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await hostPanelIn(page).waitFor();
  for (let i = 0; i < 4; i++) {
    const skip = page.getByRole('button', { name: /Skip intro/ });
    if (await skip.count()) await skip.first().click();
    await sleep(300);
  }
  await settle(page);
  return { ctx, page };
}

/** @param {Page} page */
const stageOf = async (page) => {
  const b = await stageBoxIn(page).boundingBox();
  return b ? `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}` : 'none';
};

/**
 * The fixed bar now: each button's size and whether its word shows, how many rows it takes, its foot; ⋯ Tools' size;
 * the tools row's buttons and whether their words show.
 * @param {Page} page
 */
const bar = (page) =>
  hostPanelIn(page).evaluate((panel) => {
    const fixed = /** @type {HTMLElement} */ (panel.querySelector(':scope > .fixed'));
    const seen = (/** @type {Element} */ e) => e.getClientRects().length > 0;
    const word = (/** @type {Element} */ b) => {
      const w = b.querySelector('.word, .txt, .name');
      return !!w && w.getBoundingClientRect().width > 2;
    };
    const rows = (/** @type {Element[]} */ els) => {
      const tops = els.map((e) => e.getBoundingClientRect().top).sort((a, b) => a - b);
      return tops.filter((t, i) => i === 0 || t - tops[i - 1] > 10).length;
    };
    const name = (/** @type {Element} */ b) => (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ');
    const bs = [...fixed.querySelectorAll('button')].filter(seen);
    const fold = panel.querySelector('.toolsfold');
    const tools = [...(panel.querySelector('[data-tools-row]')?.querySelectorAll('button') ?? [])].filter(seen);
    return {
      buttons: bs.map((b) => {
        const r = b.getBoundingClientRect();
        return { name: name(b), w: Math.round(r.width), h: Math.round(r.height), word: word(b) };
      }),
      rows: rows(bs),
      foot: Math.round(fixed.getBoundingClientRect().bottom),
      fold: fold && seen(fold) ? { w: Math.round(fold.getBoundingClientRect().width), h: Math.round(fold.getBoundingClientRect().height) } : null,
      tools: tools.map((b) => ({ name: name(b), word: word(b) })),
      toolRows: rows(tools),
    };
  });

/**
 * The moment's boxes in the panel (the action part, a round's or a tool's box) with less than 60px of room, or less
 * than all they need where that's less, as phonepanel.mjs measures them.
 * @param {Page} page
 */
const roomless = (page) =>
  hostPanelIn(page).evaluate((panel) =>
    [...panel.querySelectorAll(':scope > .act > .action, .mode-host')]
      .filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none')
      .filter((e) => e.scrollHeight > 0 && e.clientHeight < Math.min(60, e.scrollHeight) - 1)
      .map((e) => `${[...e.classList].filter((c) => !c.startsWith('svelte-')).join('.')} ${e.clientHeight} of ${e.scrollHeight}`),
  );
/** @param {Awaited<ReturnType<typeof bar>>} b @param {RegExp} re */
const wordOf = (b, re) => b.buttons.find((x) => re.test(x.name))?.word;
/** @param {Awaited<ReturnType<typeof bar>>} b @param {RegExp} re */
const toolWord = (b, re) => b.tools.find((x) => re.test(x.name))?.word;

try {
  section('The fixed bar and ⋯ Tools on a touch screen: 32px to tap, the words a sign can’t say');
  /**
   * Rows the bar took before (all signs but ⬛ Cover and 🚪 Exit), at most one more now, and three at most (at 320px
   * ⬛ Be right back is its sign, so its words don't take a fourth).
   */
  const before = { 320: 3, 360: 2, 390: 2 };
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1280, 800],
    [1024, 700],
    [740, 360],
    [720, 500],
  ]) {
    const t = touch(w, h);
    const { ctx, page } = await sample(t);
    const b = await bar(page);
    // (A phone on its side, one window: the host panel is a column beside the stage, its bar a wrapping row of signs and
    // its tools row folded behind ⋯ Tools.)
    // (Play.svelte's phoneSide: landscape, 500px tall or less, at least 560px wide and 3:2.)
    const column = w > h && h <= 500 && w >= 560 && w / h >= 1.5;
    const small = b.buttons.filter((x) => x.w < 32 || x.h < 32);
    assert(
      small.length === 0,
      `${say(t)}: every fixed-bar button at least 32×32 (${small.length ? small.map((x) => `${x.name} ${x.w}×${x.h}`).join(', ') : b.buttons.map((x) => x.h).join('/')})`,
    );
    if (h <= 700 && w < 600) {
      assert(!!b.fold && b.fold.w >= 32 && b.fold.h >= 32, `${say(t)}: ⋯ Tools at least 32×32 (${b.fold ? `${b.fold.w}×${b.fold.h}` : 'none'})`);
      // (It grows into the room above and under the status line: a tap 2px inside its top or foot still lands on it.)
      const edges = await hostPanelIn(page)
        .locator('.toolsfold')
        .evaluate((f) => {
          const r = f.getBoundingClientRect();
          const x = r.left + r.width / 2;
          return [r.top + 2, r.bottom - 2].map((y) => f.contains(document.elementFromPoint(x, y)));
        });
      assert(edges.every(Boolean), `${say(t)}: a tap at ⋯ Tools' top or foot reaches it (${edges})`);
    }
    assert(b.foot <= h, `${say(t)}: the fixed bar on screen (its foot at ${b.foot} of ${h})`);
    const three = [/^Scores window/, /^📺/, /^⛶/].map((re) => wordOf(b, re));
    // (A phone on its side: the column's too narrow for the words, so there they're signs too.)
    if (h > 500) assert(three.every(Boolean), `${say(t)}: ▭ Scores window, 📺 Audience and ⛶ Stage only keep their words (${three})`);
    else
      assert(
        three.every((x) => x === false),
        `${say(t)}: on its side, ▭ 📺 ⛶ as their signs (${three})`,
      );
    const rest = [/^↶/, /^↷/, /^📜/, /^👥/, /^⚖/, /^🔊/, /^❔/].map((re) => wordOf(b, re));
    if (w >= 1100) assert(rest.every(Boolean) && b.rows === 1, `${say(t)}: every word shows, on one line (${b.rows} rows)`);
    else
      assert(
        rest.every((x) => x === false),
        `${say(t)}: ↶ ↷ 📜 👥 ⚖ 🔊 ❔ as their signs (${rest})`,
      );
    if (w in before) {
      const was = before[/** @type {320 | 360 | 390} */ (w)];
      assert(b.rows <= was + 1 && b.rows <= 3, `${say(t)}: the bar takes ${b.rows} rows, at most one more than its ${was}`);
    } else if (column) assert(b.rows <= 2, `${say(t)}: the column's bar wraps button by button, two rows at most (${b.rows} rows)`);
    // (A tablet held upright under about 820px: ⬛ Be right back's and ⛶ Stage only's words take the bar a second line, the
    // stage its size.)
    else if (w < 820 && h > w) assert(b.rows <= 2, `${say(t)}: the bar on two lines at most (${b.rows} rows)`);
    else assert(b.rows === 1, `${say(t)}: the bar on one line (${b.rows} rows)`);
    // (On a phone up to 700px tall the row is folded behind ⋯ Tools. On a phone up to 800px tall, a tablet on its side
    // shorter than 768px (1024×700, its panel at its shortest) or a phone on its side, the words would take it a line
    // more, out of the moment's room: signs there, and on a tablet so the row stays one line.)
    if (b.tools.length) {
      const tw = [/^🤫 Cards/, /^🎭 Deal/].map((re) => toolWord(b, re));
      const signs = (w <= 560 && h <= 800) || (w <= 1240 && h < 768) || h <= 500;
      if (!signs) assert(tw.every(Boolean), `${say(t)}: the tools row keeps 🤫 Cards and 🎭 Deal… in words (${tw})`);
      else
        assert(
          tw.every((x) => x === false),
          `${say(t)}: the tools row's 🤫 🎭 as their signs, a line less (${tw})`,
        );
      if (w > 560 && h > 500 && h < 768) assert(b.toolRows === 1, `${say(t)}: a short tablet's tools row on one line (${b.toolRows} rows)`);
    } else
      assert(
        (w < 600 && h <= 700) || (column && !!b.fold && b.fold.w >= 32 && b.fold.h >= 32),
        `${say(t)}: the tools row out (not folded) but on a small phone, or in a phone on its side's column behind a ⋯ Tools at least 32×32 (${b.fold ? `${b.fold.w}×${b.fold.h}` : 'none'})`,
      );
    const tight = await roomless(page);
    assert(tight.length === 0, `${say(t)}: the moment's box has room (60px, or all it needs)${tight.length ? ` (not: ${tight.join(', ')})` : ''}`);
    // The stage as with a mouse at the same size: the bigger buttons and the words come out of the panel. A touch
    // tablet held upright is laid out as a phone is instead (the stage at the top, the screen's width, the panel in the
    // black that was around it): there it's the screen's width at 16:9, at the top. A phone on its side: the stage on
    // the left, the panel a column on its right, the window's height.
    const stage = await stageOf(page);
    const panel = await hostPanelIn(page).boundingBox();
    await ctx.close();
    if (column) {
      const [x, , sw] = stage.split(/[ ,×]/).map(Number);
      assert(
        x === 0 && !!panel && panel.x >= sw - 1 && panel.height >= h - 1 && Math.abs(panel.width - Math.min(380, Math.max(300, 0.4 * w))) <= 2,
        `${say(t)}: on its side, the panel a column beside the stage (${stage}, panel ${JSON.stringify(panel)})`,
      );
    } else if (h > w && w > 600) {
      const [x, y, sw, sh] = stage.split(/[ ,×]/).map(Number);
      assert(
        x === 0 && y === 0 && sw === w && Math.abs(sh - (w * 9) / 16) <= 1,
        `${say(t)}: a tablet held upright: the stage at the top, the screen's width at 16:9 (${stage})`,
      );
      // (The panel in the black that was under it: from the stage's foot to the screen's.)
      assert(
        !!panel && panel.y >= y + sh - 1 && Math.abs(panel.y + panel.height - h) <= 1,
        `${say(t)}: a tablet held upright: the panel under the stage, to the screen's foot (${JSON.stringify(panel)})`,
      );
    } else {
      const m = await sample(mouse(w, h));
      const mStage = await stageOf(m.page);
      assert(stage === mStage, `${say(t)}: the stage as with a mouse (${stage}, ${mStage})`);
      await m.ctx.close();
    }
  }

  section('With a mouse the bar and the tools row are as they were');
  for (const [w, h] of [
    [900, 800],
    [1024, 768],
    [1280, 800],
  ]) {
    const o = mouse(w, h);
    const { ctx, page } = await sample(o);
    const b = await bar(page);
    const sw = wordOf(b, /^Scores window/);
    const undo = wordOf(b, /^↶/);
    const help = wordOf(b, /^❔/);
    const want = { sw: false, undo: w > 990, help: w > 1040 };
    assert(
      sw === want.sw && undo === want.undo && help === want.help,
      `${say(o)}: ▭ ${sw ? 'with' : 'without'} its word, ↶ Undo ${undo ? 'with' : 'without'}, ❔ Help ${help ? 'with' : 'without'}`,
    );
    assert(b.rows === 1, `${say(o)}: the bar on one line (${b.rows} rows)`);
    const send = toolWord(b, /^🤫 Cards/);
    assert(send === w > 1240, `${say(o)}: 🤫 Cards ${send ? 'with' : 'without'} its word`);
    const small = b.buttons.filter((x) => x.h >= 32);
    assert(small.length === 0, `${say(o)}: its buttons keep their size (${b.buttons.map((x) => x.h).join('/')})`);
    await ctx.close();
  }

  section('The Final’s reveal rows on a touch screen: 32px to tap, ✔ Right and ✘ Wrong clear of the wager’s tools');
  const finalFile = resultsPath('touchsize-final.json');
  writeFileSync(finalFile, JSON.stringify(finalGame()));
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [1024, 768],
  ]) {
    const t = touch(w, h);
    const { ctx, page } = await finalReveals(t, finalFile);
    const rows = await finalControlsIn(page)
      .locator('.order .pl')
      .evaluateAll((pls) =>
        pls.map((pl) => {
          const r = (/** @type {Element | null} */ e) => {
            const b = e?.getBoundingClientRect();
            return b && b.width
              ? { name: (e?.getAttribute('aria-label') ?? e?.textContent ?? '').split(':')[0].trim(), l: b.left, r: b.right, t: b.top, b: b.bottom }
              : null;
          };
          const by = (/** @type {string} */ re) => [...pl.querySelectorAll('button')].find((b) => new RegExp(re).test(b.getAttribute('aria-label') ?? ''));
          const small = [...pl.querySelectorAll('button')]
            .filter((b) => b.getClientRects().length)
            .map((b) => ({ name: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim(), ...r(b) }))
            .filter((b) => b.r - b.l < 32 || b.b - b.t < 32)
            .map((b) => `${b.name} ${Math.round(b.r - b.l)}×${Math.round(b.b - b.t)}`);
          const tools = ['^Halve', '^Nullify', '^Show wager'].map((x) => r(by(x) ?? null)).filter((x) => !!x);
          const verdicts = ['^✔ Right', '^✘ Wrong'].map((x) => r(by(x) ?? null)).filter((x) => !!x);
          // (Each pair clear: 8px down where one is under the other (a wrapped row), or 6px across, as the columns are.)
          const near = [];
          for (const a of tools)
            for (const v of verdicts) {
              const dx = Math.round(Math.max(a.l, v.l) - Math.min(a.r, v.r));
              const dy = Math.round(Math.max(a.t, v.t) - Math.min(a.b, v.b));
              if (dy < 8 && dx < 6) near.push(`${a.name} / ${v.name}: ${dx}px across, ${dy}px down`);
            }
          return { small, near, halve: !!by('^Halve') };
        }),
      );
    assert(rows.length === 3 && rows.every((r) => r.halve), `${say(t)}: three reveal rows, each with ½ Halve (${rows.map((r) => r.halve)})`);
    const small = rows.flatMap((r) => r.small);
    assert(small.length === 0, `${say(t)}: every button in the reveal rows at least 32×32${small.length ? ` (not: ${small.join(', ')})` : ''}`);
    const near = rows.flatMap((r) => r.near);
    assert(
      near.length === 0,
      `${say(t)}: ✔ Right and ✘ Wrong clear of ½ Halve, 0 Nullify and Show wager (8px under them or 6px beside)${near.length ? ` (not: ${near.join('; ')})` : ''}`,
    );
    const b = await bar(page);
    assert(b.foot <= h, `${say(t)}: the fixed bar on screen in the reveals (its foot at ${b.foot} of ${h})`);
    const tight = await roomless(page);
    assert(tight.length === 0, `${say(t)}: the reveals' box has room (60px, or all it needs)${tight.length ? ` (not: ${tight.join(', ')})` : ''}`);
    const stage = await stageOf(page);
    await ctx.close();
    const m = await finalReveals(mouse(w, h), finalFile);
    const mStage = await stageOf(m.page);
    assert(stage === mStage, `${say(t)}: the stage in the reveals as with a mouse (${stage}, ${mStage})`);
    await m.ctx.close();
  }

  section('The RPG’s and the board game’s menus on a touch screen: 28px to tap; their boxes keep their room on a short tablet');
  const roundsFile = resultsPath('touchsize-rounds.json');
  writeFileSync(roundsFile, JSON.stringify(roundsGame()));
  for (const o of [touch(1024, 768), mouse(1024, 768), touch(1024, 600)]) {
    const { ctx, page } = await newPage(o);
    await openGameFile(page, roundsFile);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(page).waitFor();
    for (const [round, names] of [
      ['RPG', ['Add a screen']],
      ['board game', ['Send to', "Open a space's card"]],
    ]) {
      if (round === 'board game') {
        // (Next: <round> ▶ and its answer each ignore a click in their first moment.)
        await sleep(450);
        await toolsRowIn(page)
          .getByRole('button', { name: /^Next: .+ ▶$/ })
          .click();
        await sleep(450);
        const yes = leaveAnswer(page);
        if (await yes.isVisible()) await yes.click();
      }
      const start = hostPanelIn(page).getByRole('button', { name: /^Start the round ▶/ });
      if (await start.count()) await start.click();
      for (const n of names) {
        const sel = hostPanelIn(page).getByRole('combobox', { name: n, exact: true });
        await sel.waitFor();
        const b = await sel.boundingBox();
        const hh = Math.round(b?.height ?? 0);
        // (Every control of these rounds at least 28px, 32 on a touch screen: HOST-UX-SPEC 4.2, Sizes.)
        if (o.hasTouch) assert(hh >= 32, `${say(o)}: the ${round}’s “${n}” menu at least 32px tall (${hh}px)`);
        else assert(hh >= 28, `${say(o)}: the ${round}’s “${n}” menu at least 28px tall (${hh}px)`);
      }
      // (On a tablet on its side 600px tall the panel's at its shortest: the tools row stays one line, so the round's
      // box keeps its 60px.)
      await settle(page);
      const tight = await roomless(page);
      assert(tight.length === 0, `${say(o)}: the ${round}’s box has room (60px, or all it needs)${tight.length ? ` (not: ${tight.join(', ')})` : ''}`);
    }
    await ctx.close();
  }

  section('An adventure in one window on a touch screen: 📝 Notes, both “＋N more ▾” and ⚖ Compare 32px to tap');
  {
    const advFile = resultsPath('touchsize-adventure.json');
    writeFileSync(advFile, JSON.stringify(adventureGame()));
    const { ctx, page } = await newPage(touch(1024, 768));
    await openGameFile(page, advFile);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.locator('.mode', { hasText: 'Single window' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(page).locator('.rh').waitFor();
    await settle(page);
    // (A "＋N more ▾" may be hidden, nothing folded: the rule that sizes it is what's read.)
    const least = await hostPanelIn(page).evaluate((panel) =>
      ['[data-screen-notes] button', '[data-chips-more]', '[data-objects-more]'].map((q) => {
        const b = panel.querySelector(q);
        return b ? `${q} ${getComputedStyle(b).minHeight}` : `${q} missing`;
      }),
    );
    assert(
      least.every((l) => l.endsWith(' 32px')),
      `${say(touch(1024, 768))}: 📝 Notes and both “＋N more ▾” at least 32px tall (${least.join(', ')})`,
    );
    await hostPanelIn(page).locator('[data-screen-notes] button').click();
    await page.locator('[data-screen-notes-box]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[data-screen-notes-box]').waitFor({ state: 'detached' });
    const npc = hostPanelIn(page).locator('[data-objects-line] .obj', { hasText: 'Guard' });
    if (await npc.isVisible()) await npc.click();
    else {
      await hostPanelIn(page).locator('[data-objects-more]').click();
      await page.locator('[data-objects-more-list] .obj', { hasText: 'Guard' }).click();
    }
    const fold = page.locator('[data-over-tools] [data-compare-fold]');
    await fold.waitFor();
    const hh = Math.round((await fold.boundingBox())?.height ?? 0);
    assert(hh >= 32, `${say(touch(1024, 768))}: ⚖ Compare at least 32px tall (${hh}px)`);
    await ctx.close();
  }

  section('The RPG and the board game with the audience window: no control under 28px (32 on a touch screen)');
  for (const o of [mouse(1280, 800), touch(1280, 800)]) {
    const { ctx, page } = await newPage(o);
    await openGameFile(page, roundsFile);
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(page).waitFor();
    const least = o.hasTouch ? 32 : 28;
    for (const round of ['RPG', 'board game']) {
      if (round === 'board game') {
        await sleep(450);
        await toolsRowIn(page)
          .getByRole('button', { name: /^Next: .+ ▶$/ })
          .click();
        await sleep(450);
        const yes = leaveAnswer(page);
        if (await yes.isVisible()) await yes.click();
        await statusLineIn(page, { hasText: 'Board game' }).waitFor();
      }
      const start = hostPanelIn(page).getByRole('button', { name: /^Start the round ▶/ });
      if (await start.count()) await start.click();
      // A player picked too (the Amount row's ✕, the box's selection line).
      await page.locator('body').press('2');
      await settle(page);
      // (The round's box, its cards, the owed list, the Amount row and the chips: the tools row and the fixed bar keep their
      // own sizes, checked above.)
      const small = await hostPanelIn(page).evaluate((panel, least) => {
        const sel =
          ':scope > .act :is(button, select, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"])), :scope > [data-host-players] button';
        return [...panel.querySelectorAll(sel)]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.width > 0 &&
              r.height > 0 &&
              getComputedStyle(b).visibility !== 'hidden' &&
              !b.closest('[inert], [aria-hidden="true"]') &&
              r.height < least - 0.5
            );
          })
          .map((b) => `${(b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 24)} ${Math.round(b.getBoundingClientRect().height)}`);
      }, least);
      assert(small.length === 0, `${say(o)}, audience window: no control of the ${round} under ${least}px${small.length ? ` (not: ${small.join(', ')})` : ''}`);
      await page.keyboard.press('Escape');
    }
    await ctx.close();
  }

  section('A score plate’s “+N” on a touch screen: its list’s lines 32px to tap, and a tap on one gives its menu');
  {
    const game = /** @type {any} */ (wagerTileGame({ settings: { maxPlayers: 20 }, title: 'Touch plates' }));
    game.players = Array.from({ length: 20 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, color: `hsl(${i * 18}, 70%, 50%)` }));
    game.statFields = ['🎟', '❤', '⭐', '💎'].map((symbol, i) => ({
      id: `f${i}`,
      name: `C${i}`,
      type: 'number',
      start: 12,
      symbol,
      audience: 'hud',
      display: 'counter',
      onPlates: true,
    }));
    const t = touch(1024, 768);
    const { ctx, page } = await newPage(t);
    await openGameFile(page, gameJson(game));
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    const plus = stageBoxIn(page).locator('[data-plate-more]').first();
    await plus.tap();
    const lines = plateMoreIn(page).locator('[data-plate-more-line]');
    await lines.first().waitFor();
    const hs = await lines.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
    assert(hs.length === 4 && hs.every((h) => h >= 32), `${say(t)}: the “+N” list’s four lines at least 32px tall (${hs.join(', ')})`);
    const how = (await plateMoreIn(page).innerText()).replace(/\s+/g, ' ');
    assert(how.includes('Tap one for Give to…') && !how.includes('Drag'), `${say(t)}: it says to tap one, not drag (${how})`);
    await lines.first().tap();
    await openMenu(page).getByRole('menuitem', { name: 'Give to P2…' }).waitFor();
    assert(true, `${say(t)}: a tap on a line gives its token menu, with Give to P2…`);
    await ctx.close();
  }

  section('The 🏦 Bank on a touch screen: its names and its tokens 32px to tap, and it says to tap');
  {
    const game = /** @type {any} */ (wagerTileGame({ title: 'Touch bank' }));
    game.statFields = [
      { id: 'f_tix', name: 'Tickets', type: 'number', start: 0, min: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true },
      { id: 'f_mario', name: 'Mario', type: 'number', start: 0, min: 0, max: 1, unique: true, audience: 'sheet', display: 'counter' },
    ];
    const t = touch(1024, 768);
    const { ctx, page } = await newPage(t);
    await openGameFile(page, gameJson(game));
    await page.getByText(/^Opened “/).waitFor();
    await page.getByRole('button', { name: '▶ Play' }).click();
    await page.getByRole('button', { name: 'Start game ▶' }).click();
    await hostPanelIn(page).locator('[data-bank-chip]').tap();
    const bankBox = hostPanelIn(page).getByRole('dialog', { name: 'Bank' });
    await bankBox.waitFor();
    const hs = await bankBox
      .locator('[data-bank-name], [data-bank-token] button')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
    assert(hs.length >= 5 && hs.every((h) => h >= 32), `${say(t)}: the Bank’s names and tokens at least 32px tall (${hs.join(', ')})`);
    const how = (await bankBox.locator('[data-bank-hint]').innerText()).trim();
    assert(how === 'tap who gets it', `${say(t)}: it says “tap who gets it” (${how})`);
    await ctx.close();
  }

  assert(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  console.log('Touch sizes E2E passed.');
} catch (e) {
  await failureShots('touchsize', browser);
  throw e;
} finally {
  await browser.close();
}

/**
 * The Final's reveals in a fresh `opts` context: three players' wagers in, the question and answer shown, the first
 * player spotlit with their wager on screen.
 * @param {Opts} opts
 * @param {string} file
 */
async function finalReveals(opts, file) {
  const { ctx, page } = await newPage(opts);
  await openGameFile(page, file);
  await page.getByText(/^Opened “/).waitFor();
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await finalControlsIn(page).locator('.wagers').waitFor();
  const boxes = finalControlsIn(page).locator('.wagers input[data-wager]');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).fill('1000');
  for (const step of ['Question on screen', 'Answer on screen', 'Player reveals']) {
    await page.keyboard.press(step === 'Answer on screen' ? 'r' : 'n');
    await statusLineIn(page, { hasText: step }).waitFor();
  }
  await page.keyboard.press('n');
  await finalControlsIn(page).locator('.pl.cur', { hasText: 'wager $1,000' }).waitFor();
  await settle(page);
  return { ctx, page };
}

function text(/** @type {string} */ id, /** @type {string} */ t) {
  return {
    id,
    type: 'text',
    text: t,
    x: 160,
    y: 340,
    w: 1600,
    h: 400,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    font: 'Arial',
    size: 72,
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
  };
}
function slide(/** @type {string} */ id, /** @type {string} */ t) {
  return { background: { color: '#0a1a6b' }, elements: [text(id, t)] };
}
/** @param {string} id @param {any[]} rounds @param {object} [more] */
function base(id, rounds, more = {}) {
  return {
    id,
    version: 2,
    title: 'Touch Night',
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
    players: ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['#e6194b', '#3cb44b', '#4363d8'][i], startScore: 5000 })),
    rounds,
    media: [],
    audio: {},
    theme: {},
    wheels: [],
    dice: [],
    statFields: [],
    items: [],
    worlds: [],
    ...more,
  };
}
function finalGame() {
  return base('g_touch_final', [
    {
      id: 'r_final',
      name: 'Final Jeopardy!',
      mode: 'final',
      category: 'Internet History',
      questionSlide: slide('fq', 'The first video'),
      extraSlides: [],
      answerSlide: slide('fa', 'Me at the zoo'),
      timerSeconds: 30,
      allowNonPositive: true,
      cards: [],
    },
  ]);
}
/** One adventure: a screen with a host note and a guard with stats (⚖ Compare), eight players (some chips folded). */
function adventureGame() {
  const g = base('g_touch_adventure', [{ id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' }], {
    statFields: [{ id: 'f_str', name: 'Strength', type: 'number', start: 3, audience: 'hud', display: 'counter' }],
    worlds: [
      {
        id: 'w1',
        name: 'World',
        maps: [
          {
            id: 'm1',
            name: 'Overworld',
            cols: 1,
            rows: 1,
            screens: [
              {
                id: 'sc_0',
                name: 'Gate',
                col: 0,
                row: 0,
                hostNotes: 'The guard wants a password.',
                slide: {
                  background: { color: '#553322' },
                  elements: [
                    {
                      id: 'el_guard',
                      name: 'Guard',
                      kind: 'shape',
                      shape: 'rect',
                      x: 1400,
                      y: 500,
                      w: 140,
                      h: 140,
                      rotation: 0,
                      opacity: 1,
                      zIndex: 1,
                      fill: '#887755',
                      stroke: '#000',
                      strokeWidth: 0,
                      radius: 0,
                      role: { class: 'npc', stats: [{ name: 'Strength', value: 5 }], statsShown: true },
                    },
                  ],
                },
              },
            ],
            visibility: 'discovered',
            showExits: true,
            revealNeighbors: true,
            diagonals: true,
            wrap: false,
            transition: 'cut',
          },
        ],
      },
    ],
  });
  g.players = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'].map((name, i) => ({ id: `p${i + 1}`, name, color: '#4363d8', startScore: 0 }));
  return g;
}
function roundsGame() {
  const sp = (/** @type {string} */ id, /** @type {string} */ name, /** @type {number} */ x, /** @type {string[]} */ next) => ({
    id,
    name,
    x,
    y: 300,
    color: '#4363d8',
    next,
  });
  const screens = [0, 1].map((c) => ({ id: `sc_${c}`, name: `Field ${c}`, col: c, row: 0, slide: { background: { color: '#553322' }, elements: [] } }));
  return base(
    'g_touch_rounds',
    [
      { id: 'r_rpg', name: 'Adventure', mode: 'rpg', world: 'w1' },
      {
        id: 'r_bg',
        name: 'Board game',
        mode: 'boardgame',
        slide: { background: { color: '#1d5e3a' }, elements: [] },
        spaces: [sp('b0', 'Start', 300, ['b1']), sp('b1', 'Middle', 900, ['b2']), sp('b2', 'Finish', 1500, [])],
        mover: { kind: 'dice', dice: 'dp1' },
        zones: [],
      },
    ],
    {
      dice: [{ id: 'dp1', name: 'Move die', dice: [{ id: 'd1', sides: 6, count: 1 }], showTotal: true }],
      worlds: [
        {
          id: 'w1',
          name: 'World',
          maps: [
            {
              id: 'm1',
              name: 'Overworld',
              cols: 3,
              rows: 1,
              screens,
              visibility: 'discovered',
              showExits: true,
              revealNeighbors: true,
              diagonals: true,
              wrap: false,
              transition: 'cut',
            },
          ],
        },
      ],
    },
  );
}
