// The guard (Forge Phase 1, B4.5): only visibility.ts reads a stat's `audience` or an item's `secret`. Every stage,
// panel and step text about stats and items asks it (statSeenBy, itemSeenBy, shownStats, shownItems, itemWords,
// statWords…), so who sees what is decided in one place. A sentinel then checks the words the stage and the panel get.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGame, type Action } from './model';
import { describeAction, runAction } from './actions';
import { newLive } from './live';
import { goToRound, newSession } from './session';
import { buy, giveItem, newStatField, statFields, wornItems } from './toolset';
import { maskedItemLabel, maskedItems, PANEL_VIEWER, shownItems, shownStats, STAGE_VIEWER, statWords } from './visibility';

const ROOT = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');

/** The stat and item files: what draws or words a stat or an item for the stage, the panel or a step. */
const FILES = [
  'src/lib/toolset.ts',
  'src/lib/actions.ts',
  ...readdirSync(new URL('src/play/rpg/', ROOT))
    .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts'))
    .map((f) => `src/play/rpg/${f}`),
  ...readdirSync(new URL('src/play/host/', ROOT))
    .filter((f) => /^Shop.*\.svelte$/.test(f))
    .map((f) => `src/play/host/${f}`),
  'src/play/host/shopops.ts',
  'src/play/host/ToolsControls.svelte',
  'src/editor/StatsItemsEditor.svelte',
];

/** A read of `.audience` or `.secret`, whatever it's read on (`f.audience`, `itemDef(game, x)?.secret`, `d.secret`). */
const READ = /\.(audience|secret)\b/;

/** Lines that may read them anyway, each with why. */
const ALLOWED: { file: RegExp; line: RegExp; why: string }[] = [
  {
    file: /^src\/play\/rpg\//,
    line: /\bel\??\.secret\b/,
    why: 'a screen object’s own 🤫 Secret (hidden until revealed), not an item’s: RPG objects have their own rules',
  },
  {
    file: /^src\/editor\/StatsItemsEditor\.svelte$/,
    line: /bind:value=\{f\.audience\}|bind:checked=\{it\.secret\}/,
    why: 'the editor’s own boxes for them (until B7.1 sets them through visibility.ts’s setters)',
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
    // (And it would catch one: these are the reads it was written for.)
    for (const line of ['f.audience === "hud"', 'itemDef(game, x)?.secret', 'def?.secret', '!d.secret']) expect(READ.test(line)).toBe(true);
  });
});

describe('the sentinel: a host-only stat and a secret item never reach the stage or the panel’s words', () => {
  const SECRET = 'Zorblax';
  function setup() {
    const game = newGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.statFields = [
      { ...newStatField('HP'), id: 'hp', audience: 'hud' },
      { ...newStatField(`${SECRET} meter`), id: 'doom', audience: 'hidden' },
    ];
    game.items = [
      { id: 'sword', name: 'Sword', stackable: false, wearable: { slot: 'hand' } },
      { id: 'ring', name: `${SECRET} ring`, stackable: true, secret: true, wearable: { slot: 'hand' }, price: 5 },
    ];
    game.shops = [
      {
        id: 'shop',
        name: 'Shop',
        stock: [
          { item: 'ring', qty: null },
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

  it('says neither name in one window’s words', () => {
    const { game, session } = setup();
    giveItem(game, session, 'a', 'ring', 2);
    giveItem(game, session, 'a', 'sword', 1);
    for (const e of session.inventories!.a) e.equipped = true;
    const give: Action = { id: '1', do: 'item', item: 'ring', qty: 2, op: 'give', who: 'selected' };
    const bump: Action = { id: '2', do: 'stat', field: 'doom', op: 'add', amount: 3, who: 'selected' };
    const ctx = { game, session, live: newLive(), selected: ['a'], hide: true };
    const said = [
      describeAction(game, give, undefined, false, undefined, true),
      describeAction(game, bump, undefined, false, undefined, true),
      runAction(ctx, give),
      runAction(ctx, bump),
      ...session.actionLog!.map((a) => a.quiet ?? a.text),
      ...shownStats(game, STAGE_VIEWER, 'sheet', 'a').map((f) => f.name),
      ...wornItems(game, session, 'a').map((d) => d.name),
      ...maskedItems(game, session.inventories!.a, PANEL_VIEWER, 'a').map((m) => m.label),
      ...shownItems(game, session.inventories!.a, STAGE_VIEWER, 'a').map((e) => e.item ?? ''),
      maskedItemLabel(game, game.items![1], STAGE_VIEWER),
      statWords(statFields(game)[1], '+3', PANEL_VIEWER, 'Ann', 'a'),
    ];
    const bought = buy(game, session, game.shops![0], 'b', 'ring');
    if (bought.ok) said.push(bought.quiet ?? bought.text);
    said.push(...session.scoreLog.map((e) => e.quiet ?? e.reason ?? ''));
    expect(said.filter((s) => s.includes(SECRET) || s === 'ring')).toEqual([]);
    expect(said.join(' | ')).toContain('an item');
  });
});
