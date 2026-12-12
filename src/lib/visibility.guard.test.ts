// The guard (Forge Phase 1, B4.5): only visibility.ts reads a stat's or a token's `audience` (or the `secret` of an
// item of a game saved before tokens). Every stage, panel and step text about stats and tokens asks it (statSeenBy,
// shownStats, tokenWords, maskedTokenLabel, statWords…), so who sees what is decided in one place. A sentinel then
// checks the words the stage and the panel get.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGame, type Action } from './model';
import { describeAction, runAction } from './actions';
import { newLive } from './live';
import { goToRound, newSession } from './session';
import { buy, newStatField, plateThings, setShown, setWorn, statFields } from './toolset';
import { giveToken, maskedTokenLabel, moveToken, setToken, spendToken, tokenFields, tokenOf, wornTokens } from './tokens';
import { PANEL_VIEWER, shownStats, STAGE_VIEWER, statWords } from './visibility';
import { sheetsFor } from './phonesheet';

const ROOT = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');

/** The stat and token files: what draws or words a stat or a token for the stage, the panel or a step. */
const FILES = [
  'src/lib/toolset.ts',
  'src/lib/tokens.ts',
  'src/lib/bank.ts',
  'src/lib/actions.ts',
  'src/lib/rewards.ts',
  'src/lib/phonesheet.ts',
  ...readdirSync(new URL('src/play/rpg/', ROOT))
    .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts'))
    .map((f) => `src/play/rpg/${f}`),
  ...readdirSync(new URL('src/play/host/', ROOT))
    .filter((f) => /^Shop.*\.svelte$/.test(f))
    .map((f) => `src/play/host/${f}`),
  'src/play/host/shopops.ts',
  'src/play/host/Bank.svelte',
  'src/play/host/GameTokens.svelte',
  'src/play/platediff.svelte.ts',
  'src/play/host/ToolsControls.svelte',
  'src/editor/StatsItemsEditor.svelte',
  'src/editor/RoundRulesFields.svelte',
  'src/lib/rulesgist.ts',
];

/** A read of `.audience` or `.secret`, whatever it's read on (`f.audience`, `itemDef(game, x)?.secret`, `d.secret`). */
const READ = /\.(audience|secret)\b/;

/** Lines that may read them anyway, each with why. */
const ALLOWED: { file: RegExp; line: RegExp; why: string }[] = [
  {
    file: /^src\/play\/rpg\//,
    line: /\bel\??\.secret\b/,
    why: 'a screen object’s own 🙈 Hidden in play, not a token’s: RPG objects have their own rules (hidden.ts)',
  },
];

/** The file without its <style> block (CSS classes such as `.audience .title` aren't reads). */
const code = (src: string) => src.replace(/<style[\s\S]*?<\/style>/g, '');

describe('the guard: only visibility.ts reads audience or secret', () => {
  it.each(FILES)('%s asks visibility.ts', (file) => {
    const bad = code(read(file))
      .split('\n')
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => READ.test(line) && !ALLOWED.some((a) => a.file.test(file) && a.line.test(line)))
      .map(({ line, n }) => `${file}:${n}: ${line.trim()}`);
    expect(bad).toEqual([]);
  });

  it('covers the files it means to', () => {
    for (const f of ['src/play/rpg/PlayerCard.svelte', 'src/play/rpg/PlayerSheet.svelte', 'src/play/rpg/StatsStrip.svelte', 'src/play/rpg/ShopView.svelte'])
      expect(FILES).toContain(f);
    expect(FILES).toContain('src/play/host/ShopControls.svelte');
    expect(FILES).toContain('src/lib/phonesheet.ts');
    // (And it would catch one: these are the reads it was written for.)
    for (const line of ['f.audience === "hud"', 'itemDef(game, x)?.secret', 'def?.secret', '!d.secret']) expect(READ.test(line)).toBe(true);
  });
});

describe('the editor’s buttons in play (one window: viewers see them)', () => {
  it('every ActionListEditor in play says who reads it, and its token picker masks by it', () => {
    const files = readdirSync(new URL('src/play/', ROOT), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.svelte'));
    // (A file URL takes a Windows path's backslashes as slashes.)
    const uses = files.flatMap((f) => (code(read(`src/play/${f}`)).match(/<ActionListEditor\b[^>]*>/g) ?? []).map((tag) => ({ f, tag })));
    expect(uses.length).toBeGreaterThan(0);
    expect(uses.filter(({ tag }) => !/\bviewer=/.test(tag))).toEqual([]);
    // (Its token picker is a TokenSelect, which words each token by its labelOf.)
    expect(read('src/editor/rpg/ActionListEditor.svelte')).toMatch(/labelOf=\{\(f\) => maskedTokenLabel\(game, f, viewer, tokenHeading\(f\)\)\}/);
    expect(read('src/editor/TokenSelect.svelte')).toMatch(/<option value=\{f\.id\}>\{labelOf\(f\)\}<\/option>/);
    // (A 👁 Show aimed at a covered picture says only its card when masked: never its `where`, which may name a secret
    // space, a 🔒 token or an RPG object.)
    expect(read('src/editor/rpg/ActionListEditor.svelte')).toMatch(/<option value=\{t\}>\{masked \? itemCard\(game, t\.slice\(2\)\) : /);
  });
});

describe('the sentinel: a host-only token never reaches the stage or the panel’s words', () => {
  const SECRET = 'Zorblax';
  function setup() {
    const game = newGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.statFields = [
      { ...newStatField('HP'), id: 'hp', audience: 'sheet', onPlates: true },
      { ...newStatField(`${SECRET} meter`), id: 'doom', audience: 'hidden' },
      { ...newStatField('Sword'), id: 'sword', min: 0, audience: 'sheet', wearable: { slot: 'hand' }, spendCost: 0 },
      { ...newStatField(`${SECRET} ring`), id: 'ring', min: 0, audience: 'hidden', wearable: { slot: 'hand' }, price: 5, spendCost: 1 },
      {
        ...newStatField(`${SECRET} letter`),
        id: 'letter',
        min: 0,
        audience: 'holder',
        price: 2,
        onUse: [{ id: 'u', do: 'stat', field: 'doom', op: 'add', amount: 1 }],
      },
    ];
    game.shops = [
      {
        id: 'shop',
        name: 'Shop',
        stock: [
          { item: 'ring', qty: null },
          { item: 'letter', qty: null },
          { item: 'sword', price: 3, qty: null },
        ],
        currency: 'score',
      },
    ];
    const session = newSession(game);
    goToRound(session, game, 0);
    session.players.forEach((p) => (p.startScore = 100));
    return { game, session };
  }

  it('says no name in one window’s words', () => {
    const { game, session } = setup();
    const give: Action = { id: '1', do: 'stat', field: 'ring', op: 'add', amount: 2, who: 'selected' };
    const bump: Action = { id: '2', do: 'stat', field: 'doom', op: 'add', amount: 3, who: 'selected' };
    const legacy: Action = { id: '3', do: 'item', item: 'ring', qty: 1, op: 'give', who: 'selected' };
    const ctx = { game, session, live: newLive(), selected: ['a'], hide: true };
    const [ring, letter] = ['ring', 'letter'].map((id) => tokenOf(game, session, id)!);
    const said = [
      describeAction(game, give, undefined, false, undefined, true),
      describeAction(game, bump, undefined, false, undefined, true),
      describeAction(game, legacy, undefined, false, undefined, true),
      runAction(ctx, give),
      runAction(ctx, bump),
      runAction(ctx, legacy),
      giveToken(game, session, 'a', letter, 2) ?? '',
      moveToken(game, session, 'a', 'b', ring, 1) ?? '',
      moveToken(game, session, 'a', 'b', letter, 5) ?? '',
      setToken(game, session, 'b', ring, 9) ?? '',
      spendToken(game, session, 'a', letter, { live: ctx.live, selected: [], hide: true, viewer: PANEL_VIEWER }) ?? '',
    ];
    setWorn(session, 'a', 'ring', 1);
    setShown(game, session, 'ring', true);
    setShown(game, session, 'ring', false);
    said.push(
      ...session.actionLog!.map((a) => a.quiet ?? a.text),
      ...shownStats(game, STAGE_VIEWER, 'a').map((f) => f.name),
      ...plateThings(game, session, 'a').map((t) => t.text),
      ...wornTokens(game, session, 'a').map((f) => f.name),
      ...tokenFields(game, session).map((f) => maskedTokenLabel(game, f, PANEL_VIEWER, f.name, 'a')),
      statWords(statFields(game)[1], '+3', PANEL_VIEWER, 'Ann', 'a'),
    );
    for (const item of ['ring', 'letter']) {
      const bought = buy(game, session, game.shops![0], 'b', item);
      said.push(bought.quiet ?? (bought.ok ? bought.text : bought.error));
    }
    said.push(...session.scoreLog.map((e) => e.quiet ?? e.reason ?? ''));
    expect(said.filter((s) => s.includes(SECRET) || s === 'ring')).toEqual([]);
    expect(said.join(' | ')).toContain('a token');
    expect(said.join(' | ')).toContain('🔒 Token');
  });

  it('sends no phone a host-only token, and a holder-only one to its holder’s phone alone', () => {
    const { game, session } = setup();
    const letter = tokenOf(game, session, 'letter')!;
    giveToken(game, session, 'a', letter, 2);
    setToken(game, session, 'a', tokenOf(game, session, 'doom')!, 5);
    setToken(game, session, 'b', tokenOf(game, session, 'ring')!, 1);
    const sheets = sheetsFor(game, session, ['a', 'b'])!;
    expect(JSON.stringify(sheets.a)).not.toMatch(/meter|ring/);
    expect(sheets.a.some((r) => r.name === `${SECRET} letter`)).toBe(true);
    expect(JSON.stringify(sheets.b)).not.toContain(SECRET);
  });
});
