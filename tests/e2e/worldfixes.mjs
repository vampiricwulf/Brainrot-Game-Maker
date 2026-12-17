// RPG and board-game rounds at 1280×720, from the editor's templates: what opens in the round's box comes into sight in
// it, and the box says when there's more below. Only that box moves, never the stage.
// 1. Race to the finish, one window: the box under the stage, taller than its room, fades at its foot while there's
//    more below (data-more), not once scrolled to the end.
// 2. Race to the finish, two windows: the turn box's long first line wraps to two lines beside the stage, not cut
//    short; the go-on card's long "Next turn anyway: …" button stays inside the card.
// 3. Mini quest, in two windows and in one: the Shopkeeper's card scrolled into sight never leaves the top row cut in
//    half; short of gold in the shop, the question comes into sight with the keys on Cancel, and the toast names the
//    token for sale; 👥 by the first name in the players' line opens 👥 Players with that player's tokens and stats in
//    sight.
// 4. 3 × 3 dungeon, one window: ⤢ Full map opens with the party's screen (the bottom row) in sight.
// 5. Mini quest, two windows: the Boss's card opens over the host notes under the stage copy, and the box holds what it
//    held before (the round's part takes the empty main-button row, so the box has that room too).
// 6. Mini quest, one window: the screen's 📝 Notes button has a slot of its own in the top row (the notes in its
//    tooltip, and whole in the box it opens), one width with a note or none, so the parties, 🗺️ Map on stream, the pad
//    and the minimap stay put from a screen with a note to one without.
// 7. The slide editor in its host's words: objects on a screen in the RPG screen editor, pictures on the board in a
//    board game's backdrop, items on a slide in a slides round (a screen's 💠 Tokens ▾ puts down tokens, not items).
// 8. Race to the finish, 🖼️ Board backdrop: the spaces and links show faint over it (clicks go through to the backdrop's
//    pictures), and ⬤ Spaces over it hides them (remembered).
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  appFile,
  openMenu,
  addPlayers,
  editorReady,
  hostPanelIn,
  failureShots,
  assert,
  launchChromium,
  section,
  inspectorIn,
  roundTabsIn,
  toastsIn,
} from './helpers.mjs';

const file = appFile();
const browser = await launchChromium();
const errors = [];
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

/**
 * A new game with one round from a template, started with 3 players (in two windows, with the audience window open).
 * `confirm`: a board game's Spaces act by themselves off (HOST-UX-SPEC 3.3), so a landing waits on the blue button.
 */
async function host(template, two, confirm = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (The update check: never the real GitHub.)
  await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${template}] ${e.message}`));
  await page.goto(pathToFileURL(file).href);
  await editorReady(page);
  await page.getByRole('button', { name: '＋ Add round' }).click();
  await page.getByRole('menuitem', { name: new RegExp(template) }).click();
  await roundTabsIn(page).first().waitFor();
  // Its undo step names the template only when the round's name doesn't already ("Added round “Mini quest”").
  const undo = await page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
  assert(/^Undo: Added round “.+”/.test(undo) && !/“([^”]+)” \(\1\)/.test(undo), `the template's undo step says its name once (${undo})`);
  if (confirm) {
    assert(await page.locator('[data-self-run]').isChecked(), `${template}: its spaces act by themselves, as a new board game's do`);
    await page.locator('[data-self-run]').uncheck();
  }
  await page.getByRole('button', { name: '▶ Play' }).click();
  await page.getByRole('button', { name: 'Start game ▶' }).waitFor();
  await addPlayers(page, 3);
  if (two) {
    const [aud] = await Promise.all([page.waitForEvent('popup'), page.locator('.mode', { hasText: 'Separate audience window' }).click()]);
    aud.on('pageerror', (e) => errors.push(`[${template} audience] ${e.message}`));
    await aud.setViewportSize({ width: 1280, height: 720 });
  }
  await page.getByRole('button', { name: 'Start game ▶' }).click();
  await page.locator('main.play .mode-host').waitFor();
  return { ctx, page };
}

/** The stage's place and size, and how far the page and the play area are scrolled. */
const stageAt = (page) =>
  page.evaluate(() => {
    const r = document.querySelector('.stage-box').getBoundingClientRect();
    return [r.left, r.top, r.width, r.height, document.querySelector('main.play').scrollTop, scrollY].map(Math.round).join();
  });
/** The round's box: its top and bottom on screen. */
const boxOf = (page) =>
  page.locator('.mode-host:not(.tools)').evaluate((e) => ({ top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom }));
/** Steps until `cond` holds in the page (false if it never does). */
const until = (page, fn, arg) =>
  page.waitForFunction(fn, arg, { timeout: 5000 }).then(
    () => true,
    () => false,
  );

try {
  {
    section('Race to the finish, one window');
    const { ctx, page } = await host('Race to the finish', false);
    const box = page.locator('.mode-host.bgame');
    const info = () =>
      box.evaluate((e) => ({
        more: e.hasAttribute('data-more'),
        over: e.scrollHeight > e.clientHeight + 1,
        fade: getComputedStyle(e, '::after').content !== 'none',
        side: !!e.closest('.panel.side'),
      }));
    const stage = await stageAt(page);
    const first = await info();
    assert(!first.side && first.over, `the board game's box is under the stage and has more than fits (${JSON.stringify(first)})`);
    assert(first.more && first.fade, `so its foot fades: there's more below (${JSON.stringify(first)})`);
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-bgame-more.png` });
    await box.evaluate((e) => (e.scrollTop = e.scrollHeight));
    assert(await until(page, () => !document.querySelector('.mode-host.bgame').hasAttribute('data-more')), 'scrolled to its end, the fade goes');
    assert((await info()).fade === false, 'and nothing is drawn over its last row');
    assert((await stageAt(page)) === stage, 'the stage keeps its place and size');
    await ctx.close();
  }
  {
    section('Race to the finish, two windows');
    // (Its landing waits on the blue button: the tick off.)
    const { ctx, page } = await host('Race to the finish', true, true);
    await page.keyboard.press('n');
    await page.locator('.bh [data-turn-next]', { hasText: 'Roll' }).waitFor();
    // Start + 9 is Roll again: its landing button not pressed.
    await page.getByLabel('Steps').fill('9');
    await page.getByLabel('Steps').press('Enter');
    await page.locator('[data-host-panel] [data-landing]').getByRole('button', { name: 'Roll again' }).waitFor();
    // Beside the stage the turn box's first line wraps where it's long, not cut short (its room is there).
    const line = await page.locator('.bh [data-turn-next]').evaluate((e) => ({
      side: !!e.closest('.bh.side'),
      text: e.textContent,
      cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1,
      lines: (() => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.bottom))).size;
      })(),
    }));
    assert(
      // (Its words are shorter since the blue button runs the landing, HOST-UX-SPEC 3.2: one line or two, never cut.)
      line.side && line.text.endsWith('the blue button runs what it does (N).') && !line.cut && line.lines <= 2,
      `beside the stage, the turn box's first line is whole, wrapping where it's long (${JSON.stringify(line)})`,
    );
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-turnline-side.png` });
    // (HOST-UX-SPEC 3.2: a landing is the blue button's, ▶ Roll again: Roll again ▶ next turn, with Skip Roll again beside
    // it and the owed list above, all inside the column beside the stage; the check no longer asks about it.)
    const blue = hostPanelIn(page).locator('[data-next]');
    await blue.filter({ hasText: '▶ Roll again: Roll again ▶ next turn' }).waitFor();
    const fit = await hostPanelIn(page).evaluate((panel) => {
      const col = panel.getBoundingClientRect();
      const box = (sel) => {
        const r = panel.querySelector(sel).getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.right)];
      };
      return {
        side: panel.classList.contains('side'),
        col: [Math.round(col.left), Math.round(col.right)],
        owed: box('[data-landing]'),
        blue: box('[data-next]'),
        skip: box('[data-next-also]:last-of-type'),
        cut: [...panel.querySelectorAll('[data-next], [data-next-also]')].some((b) => b.scrollWidth > b.clientWidth + 1),
      };
    });
    const inside = ([l, r]) => l >= fit.col[0] && r <= fit.col[1];
    assert(
      fit.side && inside(fit.owed) && inside(fit.blue) && inside(fit.skip) && !fit.cut,
      `beside the stage, the owed list, the blue button and Skip are inside the column, whole (${JSON.stringify(fit)})`,
    );
    assert((await blue.locator('kbd').evaluate((k) => k.getClientRects().length)) === 1, 'its key stays on one line');
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-goon-side.png` });
    await ctx.close();
  }
  for (const two of [true, false]) {
    section(`Mini quest, ${two ? 'two windows' : 'one window'}`);
    const { ctx, page } = await host('Mini quest', two);
    await page.keyboard.press('n');
    const rh = page.locator('.rh');
    await rh
      .getByRole('button', { name: /Shopkeeper/ })
      .first()
      .click();
    // The card comes into sight with the box scrolled to a row's edge: the top row (where, the parties, 🗺️ Map on
    // stream) all out of sight or all in it, never cut in half under the selection line.
    await rh.getByRole('button', { name: '🛒 Shop' }).waitFor();
    await page.waitForTimeout(300);
    const top = await rh.evaluate((r) => {
      const box = r.closest('.mode-host').getBoundingClientRect();
      const row = r.querySelector('.row.top').getBoundingClientRect();
      return { box: Math.round(box.top), row: [Math.round(row.top), Math.round(row.bottom)], scrolled: r.closest('.mode-host').scrollTop };
    });
    assert(
      top.row[1] <= top.box + 1 || top.row[0] >= top.box - 1,
      `the Shopkeeper's card open, the top row isn't cut at the box's top (${JSON.stringify(top)})`,
    );
    await rh.getByRole('button', { name: '🛒 Shop' }).click();
    // (Nobody picked or selected, no turns: the shop's box asks who's buying first, HOST-UX-SPEC 4.3. Player 1 is.)
    await page.locator('[data-buyer-ask]').waitFor();
    await page.locator('[data-tool-controls] .chip[data-player-id]').first().click();
    await page.locator('[data-buyer-ask]').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /^Potion · / }).click();
    await toastsIn(page, { hasText: 'Potion' }).waitFor();
    const stage = await stageAt(page);
    await page.getByRole('button', { name: /^Sword · / }).click();
    const ask = page.getByRole('group', { name: /^Short by .+ for Sword\.$/ });
    await ask.waitFor();
    // (Read at once: a toast goes after 3 seconds.)
    const said = await toastsIn(page, { hasText: /^Short by/ }).innerText();
    assert(/^Short by .+ for Sword: choose in the shop’s box$/.test(said), `the toast names the token for sale (${said})`);
    const sell = ask.getByRole('button', { name: 'Sell anyway' });
    const inSight = await until(
      page,
      () => {
        // (In one window the shop's box rides at the top of the Shopkeeper's card, which opens over the tools row,
        // HOST-UX-SPEC 4.2: in sight there, and that card in the window; with the audience window, in the round's box.)
        const btn = [...document.querySelectorAll('.mode-host button')].find((x) => x.textContent.trim() === 'Sell anyway');
        const b = btn?.getBoundingClientRect();
        const card = btn?.closest('[data-over-tools]');
        const m = (card ?? [...document.querySelectorAll('.mode-host')].at(-1)).getBoundingClientRect();
        return b && b.bottom <= m.bottom + 1 && b.top >= m.top && m.bottom <= innerHeight + 0.5;
      },
      undefined,
    );
    assert(
      inSight,
      `short of gold, the question's answers come into sight in the round's box (Sell anyway ${JSON.stringify(await sell.boundingBox())}, box ${JSON.stringify(await boxOf(page))})`,
    );
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
    assert(focused === 'Cancel', `the keys are on Cancel, not on the ware clicked (${focused})`);
    assert((await stageAt(page)) === stage, 'the stage keeps its place and size');
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-short-${two ? 2 : 1}.png` });
    // A price typed in that's still short: the question is asked again with the keys on its Cancel (not on a buyer's
    // chip at the top of the box), and the Enter that answered the price didn't press it.
    await page.locator('[data-ask][data-ready]').waitFor();
    await ask.getByRole('button', { name: 'Other price…' }).click();
    await ask.getByLabel('Price').fill('7');
    await ask.getByLabel('Price').press('Enter');
    await ask.getByRole('button', { name: 'Sell anyway' }).waitFor();
    await page.waitForTimeout(300);
    const again = await page.evaluate(() => ({ text: document.activeElement?.textContent?.trim(), inAsk: !!document.activeElement?.closest('[data-ask]') }));
    assert(
      again.text === 'Cancel' && again.inAsk && (await ask.count()) === 1,
      `still short at a typed price: asked again, the keys on its Cancel (${JSON.stringify(again)})`,
    );
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await ask.waitFor({ state: 'detached' });
    await page.keyboard.press('Escape');

    // The players' chips in the box (HOST-UX-SPEC 4.2): 👥 Their sheet on the first one's menu opens 👥 Players with that
    // player's tokens and stats in sight. (The card closed first: in one window it covers the box.)
    await page.locator('[data-over-tools] [aria-label="Close"]').click();
    await page.locator('[data-over-tools]').waitFor({ state: 'detached' });
    await page.locator('.mode-host:not(.tools)').evaluate((e) => (e.scrollTop = 0));
    await rh.locator('[data-host-players] [data-player-row]').first().click({ button: 'right' });
    await openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' }).click();
    const dlg = page.getByRole('dialog', { name: /^(Players|Teams)$/ });
    const sheet = dlg.locator('.pc').first();
    await sheet.waitFor();
    const seen = await until(page, () => {
      const d = document.querySelector('[role="dialog"][aria-label="Players"], [role="dialog"][aria-label="Teams"]').getBoundingClientRect();
      const c = document.querySelector('[role="dialog"][aria-label="Players"] .pc, [role="dialog"][aria-label="Teams"] .pc').getBoundingClientRect();
      const shown = Math.min(c.bottom, d.bottom, innerHeight) - Math.max(c.top, d.top, 0);
      return shown >= Math.min(c.height, 40) - 1;
    });
    const at = await page.evaluate(() => ({
      dialog: document.querySelector('[role="dialog"][aria-label="Players"], [role="dialog"][aria-label="Teams"]').getBoundingClientRect().toJSON(),
      sheet: document.querySelector('[role="dialog"][aria-label="Players"] .pc, [role="dialog"][aria-label="Teams"] .pc').getBoundingClientRect().toJSON(),
    }));
    assert(seen, `👥 opens 👥 Players with the first player's tokens and stats in sight (${JSON.stringify(at)})`);
    assert((await stageAt(page)) === stage, 'and the stage keeps its place and size');
    await page.keyboard.press('Escape');
    await dlg.waitFor({ state: 'detached' });
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-sheets-${two ? 2 : 1}.png` });
    await ctx.close();
  }
  {
    section('3 × 3 dungeon, one window');
    const { ctx, page } = await host('3 × 3 dungeon', false);
    await page.keyboard.press('n');
    await page.locator('.rh').waitFor();
    const stage = await stageAt(page);
    await page.getByRole('button', { name: '⤢ Full map' }).click();
    const dialog = page.getByRole('dialog', { name: 'Full map' });
    await dialog.locator('.grid .cell.cur').waitFor();
    const inSight = await until(page, () => {
      const g = document.querySelector('[role="dialog"] .grid').getBoundingClientRect();
      const c = document.querySelector('[role="dialog"] .grid .cell.cur').getBoundingClientRect();
      return c.top >= g.top - 1 && c.bottom <= g.bottom + 1;
    });
    const at = await dialog.evaluate((d) => ({
      grid: d.querySelector('.grid').getBoundingClientRect().toJSON(),
      scrolls: d.querySelector('.grid').scrollHeight > d.querySelector('.grid').clientHeight,
      here: d.querySelector('.grid .cell.cur').getBoundingClientRect().toJSON(),
    }));
    assert(at.scrolls && inSight, `⤢ Full map opens with the party's screen in sight, though the map is taller than its box (${JSON.stringify(at)})`);
    assert((await stageAt(page)) === stage, 'the stage keeps its place and size');
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-fullmap.png` });
    await ctx.close();
  }
  {
    section('Mini quest, two windows: the Boss’s card');
    const { ctx, page } = await host('Mini quest', true);
    await page.keyboard.press('n');
    const rh = page.locator('.rh');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.rh .where')?.textContent.includes('Boss lair'));
    const stage = await stageAt(page);
    const held = await rh.evaluate((r) => r.closest('.mode-host').scrollHeight);
    await rh.getByRole('button', { name: /^Boss · / }).click();
    await page.locator('[data-over-tools]').getByRole('button', { name: '▶ Run all' }).waitFor();
    await page.waitForTimeout(300);
    const at = await rh.evaluate((r) => {
      const host = r.closest('.mode-host');
      const act = host.closest('.act').getBoundingClientRect();
      const action = host.closest('.action').getBoundingClientRect();
      const info = document.querySelector('[data-host-info]').getBoundingClientRect();
      const card = document.querySelector('[data-over-tools]').getBoundingClientRect();
      return {
        holds: host.scrollHeight,
        act: Math.round(act.bottom),
        action: Math.round(action.bottom),
        info: [info.left, info.top, info.right, info.bottom].map(Math.round),
        card: [card.left, card.top, card.right, card.bottom].map(Math.round),
      };
    });
    assert(
      at.action === at.act,
      `beside the stage with no main button, the round's part reaches the column's foot (no empty row under it) (${JSON.stringify(at)})`,
    );
    assert(
      at.card[0] >= at.info[0] && at.card[1] >= at.info[1] && at.card[2] <= at.info[2] && at.card[3] <= at.info[3],
      `the card opens over the host notes under the stage copy (${JSON.stringify(at)})`,
    );
    assert(at.holds === held, `and the box holds what it held before it opened (${at.holds} vs ${held})`);
    assert((await stageAt(page)) === stage, 'the stage keeps its place and size');
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-bosscard.png` });
    await ctx.close();
  }
  {
    section('Mini quest, one window: the top row from screen to screen');
    const { ctx, page } = await host('Mini quest', false);
    await page.keyboard.press('n');
    const rh = page.locator('.rh');
    await rh.waitFor();
    /** Where the top row's buttons, the pad and the minimap are, and what the note slot says. */
    const layout = () =>
      page.evaluate(() => {
        const at = (el) => (el ? [Math.round(el.getBoundingClientRect().left), Math.round(el.getBoundingClientRect().top)].join(',') : null);
        const btn = (t) => [...document.querySelectorAll('.rh button')].find((b) => b.textContent.includes(t));
        const slot = document.querySelector('.rh [data-screen-notes]');
        return {
          where: document.querySelector('.rh .where').textContent.trim(),
          places: {
            party: at(document.querySelector('.rh .party')),
            map: at(btn('Map on stream')),
            pad: at(document.querySelector('.rh .pad')),
            minimap: at(document.querySelector('.rh .mapbox')),
          },
          note: slot && {
            text: slot.textContent.trim(),
            shown: getComputedStyle(slot.querySelector('button')).visibility !== 'hidden',
            title: slot.title,
            width: Math.round(slot.getBoundingClientRect().width),
          },
        };
      });
    const village = await layout();
    assert(
      village.where.endsWith('Village') &&
        village.note?.shown &&
        village.note.text === '📝 Notes' &&
        village.note.title.startsWith('Everyone starts with 10 gold'),
      `in the Village its slot holds 📝 Notes, the screen's note in its tooltip (${JSON.stringify(village)})`,
    );
    assert(village.note.title.includes('Then walk east.'), `its whole text is in its tooltip (${village.note.title})`);
    await rh.locator('[data-screen-notes]').getByRole('button', { name: '📝 Notes' }).click();
    const box = page.locator('[data-screen-notes-box]');
    assert((await box.innerText()).includes('Then walk east.'), `📝 Notes opens the notes whole (${await box.innerText()})`);
    await page.keyboard.press('Escape');
    await box.waitFor({ state: 'detached' });
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-note-village.png` });
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.rh .where')?.textContent.includes('Forest'));
    const forest = await layout();
    assert(
      forest.note && !forest.note.shown && forest.note.width === village.note.width,
      `in the Forest (no note) the slot is there, as wide, its button unseen (${JSON.stringify(forest.note)})`,
    );
    assert(
      JSON.stringify(forest.places) === JSON.stringify(village.places),
      `the parties, 🗺️ Map on stream, the pad and the minimap stay put (${JSON.stringify(village.places)} → ${JSON.stringify(forest.places)})`,
    );
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-note-forest.png` });
    await ctx.close();
  }

  {
    section('The slide editor in its host’s words');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[nouns] ${e.message}`));
    await page.goto(pathToFileURL(file).href);
    await editorReady(page);
    const addRound = async (name) => {
      await page.getByRole('button', { name: '＋ Add round' }).click();
      await page.getByRole('menuitem', { name }).first().click();
      await page.waitForTimeout(500);
    };
    /** Everything the slide editor says (its text, tooltips and labels, its Tips folded or not). */
    const says = () =>
      page
        .locator('.se')
        .evaluate((se) =>
          [
            se.textContent,
            ...[...se.querySelectorAll('[aria-label], [title]')].flatMap((e) => [e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '']),
          ].join('\n'),
        );
    // (Entrance animations “Slide from left” are a way in: not its nouns. Its 💠 Tokens ▾ puts down a pile of tokens,
    // so nothing on a screen is an “item” any more, not even a catalog one.)
    const strays = (t) => t.replace(/Slide from \w+/g, '').match(/[^\n.]*\b(items?|slides?|slide['’]s)\b[^\n.]*/gi) ?? [];
    // An RPG screen: objects on a screen.
    await addRound(/Mini quest/);
    await page.getByRole('button', { name: 'Screen Forest' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: '◀ Back to the map' }).waitFor();
    let t = await says();
    assert(
      t.includes('Click an object to edit it') &&
        t.includes('copy objects between screens') &&
        t.includes('More for this screen') &&
        t.includes('💠 Tokens ▾') &&
        !t.includes('📦 Item'),
      'the RPG screen editor says objects and screens, and its 💠 Tokens ▾ puts down a pile of tokens (no 📦 Item ▾)',
    );
    await page.locator('.layers-box .row').filter({ hasText: 'Gold coins' }).locator('.name').click();
    t = await says();
    assert(t.includes("Move to the screen's left edge"), 'an object goes to the screen’s edges');
    await page
      .locator('.layers-box .row')
      .filter({ hasNotText: 'Gold coins' })
      .first()
      .locator('.name')
      .click({ modifiers: ['Shift'] });
    t = await says();
    assert(t.includes('2 objects selected') && t.includes('Line up the selected objects'), 'two of them are “2 objects”');
    assert(!strays(t).length, `nothing in it says item or slide (${strays(t).join(' | ')})`);
    // Its steps and notes too: the two dragged together are “Moved 2 objects”, ▶ Preview previews the screen, and one
    // moved off it is “off the screen”.
    const undoTip = () => page.locator('.editor > header').getByRole('button', { name: 'Undo (Ctrl+Z)' }).getAttribute('title');
    const coinsId = await page.locator('.layers-box .row').filter({ hasText: 'Gold coins' }).getAttribute('data-layer');
    const cb = await page.locator(`.se .slide .el[data-el="${coinsId}"]`).boundingBox();
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(cb.x + cb.width / 2 + i * 6, cb.y + cb.height / 2 + i * 3);
    await page.mouse.up();
    assert((await undoTip()).includes('Moved 2 objects'), `two objects dragged: “Moved 2 objects” (${await undoTip()})`);
    await page.keyboard.press('Control+z');
    await page.locator('.se').getByRole('button', { name: '▶ Preview' }).click();
    t = await says();
    assert(t.includes('Previewing the screen') && !strays(t).length, `▶ Preview says the screen (${strays(t).join(' | ')})`);
    await page.keyboard.press('Escape');
    await page.locator('.layers-box .row').filter({ hasText: 'Gold coins' }).locator('.name').click();
    await inspectorIn(page).locator('section:has(h4:text("Position"))').getByLabel('X', { exact: true }).fill('5000');
    await page.keyboard.press('Enter');
    t = await says();
    assert(t.includes('off the screen') && !strays(t).length, `one off it is “off the screen” (${strays(t).join(' | ')})`);
    await page.keyboard.press('Control+z');
    // A board game's backdrop: pictures on the board.
    await addRound(/Race to the finish/);
    await page.getByRole('button', { name: /Board backdrop/ }).click();
    t = await says();
    assert(
      t.includes('Click a picture to edit it') && t.includes('More for this board') && !strays(t).length,
      `the board backdrop says pictures and the board (${strays(t).join(' | ')})`,
    );
    // A slides round keeps items on slides.
    await addRound(/Slides/);
    await page.locator('.se').waitFor();
    t = await says();
    assert(
      t.includes('Click an item to edit it') && t.includes('copy items between slides') && t.includes('More for this slide'),
      'a slides round still says items and slides',
    );
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-nouns.png` });
    await ctx.close();
  }
  {
    section('Race to the finish, 🖼️ Board backdrop: the path faint over it');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[backdrop] ${e.message}`));
    await page.goto(pathToFileURL(file).href);
    await editorReady(page);
    await page.getByRole('button', { name: '＋ Add round' }).click();
    await page.getByRole('menuitem', { name: /Race to the finish/ }).click();
    const n = Number((await page.getByRole('button', { name: /⬤ Spaces \(\d+\)/ }).innerText()).match(/\d+/)[0]);
    await page.getByRole('button', { name: /Board backdrop/ }).click();
    const path = page.locator('.se [data-backdrop-path]');
    const toggle = page.locator('[data-path-toggle]');
    await path.waitFor();
    const look = await path.evaluate((p) => ({
      spaces: p.querySelectorAll('[data-space]').length,
      links: p.querySelectorAll('line.link').length,
      opacity: Number(getComputedStyle(p).opacity),
    }));
    assert(
      look.spaces === n && look.links > 0 && look.opacity < 0.6 && (await toggle.getAttribute('aria-pressed')) === 'true',
      `the board's ${n} spaces and their links show faint over the backdrop, ⬤ Spaces over it on (${JSON.stringify(look)})`,
    );
    // A picture over the whole board: pressed where a space is drawn, it's the picture that's dragged.
    await page.getByRole('button', { name: '◼ Shape ▾' }).click();
    await page.getByRole('button', { name: '▭ Rectangle' }).click();
    const pos = inspectorIn(page);
    for (const [k, v] of [
      ['X', 0],
      ['Y', 0],
      ['W', 1920],
      ['H', 1080],
    ])
      await pos.getByLabel(k, { exact: true }).fill(String(v));
    await pos.getByLabel('X', { exact: true }).press('Tab');
    const c = await path.locator('[data-space]').nth(2).boundingBox();
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
    const through = await page.evaluate(([x, y]) => !document.elementFromPoint(x, y)?.closest('[data-backdrop-path]'), [x, y]);
    // (Drawn over the picture, not under it: were it to take the pointer, it's what would be found there.)
    const over = await page.evaluate(
      ([x, y]) => {
        const g = document.querySelector('.se .guide');
        g.inert = false;
        g.style.pointerEvents = 'auto';
        const all = document.elementsFromPoint(x, y);
        const path = all.findIndex((e) => e.closest('[data-backdrop-path]'));
        const pic = all.findIndex((e) => e.closest('.canvas .slide .el'));
        const top = path >= 0 && pic >= 0 && path < pic;
        g.inert = true;
        g.style.pointerEvents = '';
        return top;
      },
      [x, y],
    );
    assert(over, 'the path is drawn over the backdrop’s pictures, not hidden under them');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20, { steps: 5 });
    await page.mouse.up();
    const moved = Number(await pos.getByLabel('X', { exact: true }).inputValue());
    assert(through && moved > 0, `a press over a drawn space goes through to the picture, which drags (x 0 → ${moved})`);
    if (shots) await page.screenshot({ path: `${shots}/worldfixes-backdrop-path.png` });
    await toggle.click();
    assert((await path.count()) === 0 && (await toggle.getAttribute('aria-pressed')) === 'false', '⬤ Spaces over it again hides them');
    assert((await page.locator('.layers-box .row').count()) === 1, 'the backdrop holds only its own picture (the path is never part of it)');
    // Remembered on this computer: the next board's backdrop opens with them hidden too.
    await page
      .getByRole('button', { name: /⬤ Spaces/ })
      .first()
      .click();
    await page.getByRole('button', { name: /Board backdrop/ }).click();
    assert((await path.count()) === 0 && (await toggle.getAttribute('aria-pressed')) === 'false', 'and stays so when the backdrop is opened again');
    await ctx.close();
  }
  assert(errors.length === 0, `no page errors (${errors.join(' | ')})`);
  console.log('worldfixes: all passed');
} catch (e) {
  await failureShots('worldfixes', browser);
  throw e;
} finally {
  await browser.close();
}
