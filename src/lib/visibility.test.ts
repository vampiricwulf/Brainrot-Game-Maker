import { describe, expect, it } from 'vitest';
import { GAME_OWNER, newGame, ownerKey, type InventoryEntry, type ItemDef, type StatField } from './model';
import { newStatField } from './toolset';
import {
  HOST_VIEWER,
  itemSeenBy,
  itemWords,
  MASK,
  maskedItemLabel,
  maskedItems,
  maskedStatLabel,
  PANEL_VIEWER,
  panelViewer,
  setItemSeenBy,
  setStatShows,
  setStatWhere,
  shownItems,
  statShows,
  shownStats,
  STAGE_VIEWER,
  statSeenBy,
  statText,
  statWords,
  viewFor,
  type Viewer,
  type Visibility,
} from './visibility';

const ANN: Viewer = { kind: 'seat', id: 'a' };
const BOB: Viewer = { kind: 'seat', id: 'b' };

function game() {
  const g = newGame();
  g.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  g.statFields = [
    { ...newStatField('HP'), id: 'hp', audience: 'hud' },
    { ...newStatField('Class', 'text'), id: 'class', audience: 'sheet' },
    { ...newStatField('Doom'), id: 'doom', audience: 'hidden' },
    { ...newStatField('Gold'), id: 'gold', audience: 'hud' },
    { ...newStatField('Pot'), id: 'pot', audience: 'hud', owner: 'game' },
    { ...newStatField('Boss HP'), id: 'boss', audience: 'hidden', owner: 'opponent', opponent: 'The Boss' },
  ];
  g.items = [
    { id: 'potion', name: 'Potion', stackable: true },
    { id: 'key', name: 'Skeleton key', stackable: false, secret: true },
    { id: 'map', name: 'Treasure map', stackable: false, secret: true },
  ];
  return g;
}

describe('viewFor: who sees what', () => {
  const kinds: Visibility['who'][] = ['everyone', 'owner', 'host'];
  const viewers: [string, Viewer][] = [
    ['host', HOST_VIEWER],
    ['panel', PANEL_VIEWER],
    ['stage', STAGE_VIEWER],
    ['owner seat', ANN],
    ['another seat', BOB],
  ];
  const table: Record<Visibility['who'], boolean[]> = {
    everyone: [true, true, true, true, true],
    owner: [true, false, false, true, false],
    host: [true, false, false, false, false],
  };

  for (const who of kinds)
    it.each(viewers.map(([n, v], i) => [n, v, table[who][i]] as const))(`${who}, seen by %s: %s`, (_, viewer, sees) => {
      expect(viewFor({ who }, viewer, ['a'])).toBe(sees);
    });

  it('an owner-only thing with no owners (a game or opponent counter) is the host’s alone', () => {
    expect([HOST_VIEWER, PANEL_VIEWER, STAGE_VIEWER, ANN].map((v) => viewFor({ who: 'owner' }, v, []))).toEqual([true, false, false, false]);
  });

  it('the panel is on stream in one window, and the host’s own with an audience window', () => {
    expect(panelViewer(true)).toEqual(PANEL_VIEWER);
    expect(panelViewer(false)).toEqual(HOST_VIEWER);
  });
});

describe('fail closed: a stat or item that doesn’t say is the host’s', () => {
  it('a stat with no audience, or one the app doesn’t know, is host only', () => {
    for (const audience of [undefined, 'bogus', '', null, 3])
      expect(statSeenBy({ audience } as unknown as StatField, STAGE_VIEWER), String(audience)).toBe(false);
    expect(statSeenBy({ audience: 'hidden' }, HOST_VIEWER)).toBe(true);
  });

  it('an item marked secret in any way but false is the host’s; one made up mid-show is everyone’s', () => {
    for (const secret of [true, 'yes', 1, null]) expect(itemSeenBy({ secret } as never, STAGE_VIEWER), String(secret)).toBe(false);
    expect(itemSeenBy({ secret: false }, STAGE_VIEWER)).toBe(true);
    expect(itemSeenBy({}, STAGE_VIEWER)).toBe(true);
    expect(itemSeenBy(undefined, PANEL_VIEWER)).toBe(true);
  });

  it('every seat sees an everyone-stat; nobody but the host a host-only one, theirs or not', () => {
    const g = game();
    const doom = g.statFields!.find((f) => f.id === 'doom')!;
    expect([ANN, BOB].map((v) => statSeenBy(doom, v, 'a'))).toEqual([false, false]);
    expect(statSeenBy(g.statFields![0], BOB, 'a')).toBe(true);
  });
});

describe('shownStats and shownItems: today’s filters for the everyone-stats', () => {
  it('the stats strip (hud) and the player sheet (sheet), as StatsStrip and PlayerSheet filter them today', () => {
    const g = game();
    const players = g.statFields!.filter((f) => !f.owner);
    expect(shownStats(g, STAGE_VIEWER, 'hud')).toEqual(players.filter((f) => f.audience === 'hud'));
    expect(shownStats(g, STAGE_VIEWER, 'sheet')).toEqual(players.filter((f) => f.audience !== 'hidden'));
    expect(shownStats(g, PANEL_VIEWER, 'sheet')).toEqual(players.filter((f) => f.audience !== 'hidden'));
  });

  it('the host’s own card has the host-only ones too; never a game or opponent counter', () => {
    const g = game();
    expect(shownStats(g, HOST_VIEWER, 'sheet').map((f) => f.id)).toEqual(['hp', 'class', 'doom', 'gold']);
    expect(shownStats(g, HOST_VIEWER, 'hud').map((f) => f.id)).toEqual(['hp', 'gold']);
  });

  it('a secret item is left out for viewers, as PlayerSheet does today; kept for the host', () => {
    const g = game();
    const held: InventoryEntry[] = [
      { id: '1', item: 'potion', qty: 2 },
      { id: '2', item: 'key', qty: 1 },
      { id: '3', item: null, name: 'Lucky sock', qty: 1 },
    ];
    expect(shownItems(g, held, STAGE_VIEWER, 'a')).toEqual(held.filter((e) => !g.items!.find((d) => d.id === e.item)?.secret));
    expect(shownItems(g, held, HOST_VIEWER, 'a')).toEqual(held);
  });
});

describe('the masked words', () => {
  it('an item: its name, or "an item" / "N items" for one the viewer doesn’t see', () => {
    const g = game();
    expect(itemWords(g, 'potion', 1, PANEL_VIEWER)).toBe('Potion');
    expect(itemWords(g, 'potion', 3, PANEL_VIEWER)).toBe('3 Potion');
    expect(itemWords(g, 'key', 1, PANEL_VIEWER)).toBe('an item');
    expect(itemWords(g, 'key', 2, STAGE_VIEWER)).toBe('2 items');
    expect(itemWords(g, 'key', 1, HOST_VIEWER)).toBe('Skeleton key');
    expect(itemWords(g, null, 1, PANEL_VIEWER, 'Lucky sock')).toBe('Lucky sock');
  });

  it('held entries read "🔒 an item"; the game’s list reads "🔒 Item N", numbered among the ones not seen', () => {
    const g = game();
    const held: InventoryEntry[] = [
      { id: '1', item: 'key', qty: 1 },
      { id: '2', item: 'potion', qty: 1 },
    ];
    expect(maskedItems(g, held, PANEL_VIEWER).map((m) => [m.label, m.masked])).toEqual([
      ['🔒 an item', true],
      ['Potion', false],
    ]);
    expect(maskedItems(g, held, HOST_VIEWER)[0].label).toBe('Skeleton key');
    expect(g.items!.map((d) => maskedItemLabel(g, d, PANEL_VIEWER))).toEqual(['Potion', '🔒 Item 1', '🔒 Item 2']);
    expect(g.items!.map((d) => maskedItemLabel(g, d, HOST_VIEWER))).toEqual(['Potion', 'Skeleton key', 'Treasure map']);
  });

  it('a host-only stat is "🔒 Counter N" to the one-window panel, numbered among the host-only ones', () => {
    const fs = game().statFields!;
    expect(fs.map((f) => maskedStatLabel(fs, f, PANEL_VIEWER))).toEqual(['HP', 'Class', '🔒 Counter 1', 'Gold', 'Pot', '🔒 Counter 2']);
    expect(maskedStatLabel(fs, fs[5], HOST_VIEWER, 'The Boss: Boss HP')).toBe('The Boss: Boss HP');
  });

  it('statWords in one window: a host-only counter changed, with no name and no number', () => {
    const g = game();
    const [hp, , doom, , pot, boss] = g.statFields!;
    expect(statWords(pot, '+100', PANEL_VIEWER)).toBe('Pot +100');
    expect(statWords(hp, '−1', PANEL_VIEWER, 'Ann', 'a')).toBe('Ann: HP −1');
    expect(statWords(doom, '+1', PANEL_VIEWER, 'Ann', 'a')).toBe('Ann: a counter changed');
    expect(statWords(boss, '−5', PANEL_VIEWER)).toBe('a counter changed');
    expect(statWords(boss, '−5', HOST_VIEWER)).toBe('Boss HP −5');
    expect(statText(doom, '7', PANEL_VIEWER)).toBe(MASK);
    expect(statText(hp, '7', PANEL_VIEWER)).toBe('7');
  });
});

describe('the setters and whose value it is', () => {
  it('a stat set host only leaves the plates; an item set everyone’s loses its secret', () => {
    const f: StatField = { ...newStatField('Tickets'), onPlates: true };
    setStatWhere(f, 'sheet');
    expect(f.onPlates).toBe(true);
    setStatWhere(f, 'hidden');
    expect([f.audience, f.onPlates]).toEqual(['hidden', undefined]);
    const def: ItemDef = { id: 'x', name: 'X', stackable: false };
    setItemSeenBy(def, 'host');
    expect(itemSeenBy(def, STAGE_VIEWER)).toBe(false);
    setItemSeenBy(def, 'everyone');
    expect(def).toEqual({ id: 'x', name: 'X', stackable: false });
  });

  it('a game or opponent counter is kept under GAME_OWNER, a player’s stat under the player', () => {
    expect(ownerKey({ owner: 'game' }, 'a')).toBe(GAME_OWNER);
    expect(ownerKey({ owner: 'opponent' }, 'a')).toBe(GAME_OWNER);
    expect(ownerKey({}, 'a')).toBe('a');
  });
});

describe('a stat’s one “Shows” choice (the editor’s): its audience and onPlates together', () => {
  const stat = (x: Partial<StatField> = {}): StatField => ({ ...newStatField('Tickets'), ...x });

  it('every saved state reads as one of the choices, a host-only one never on the plates', () => {
    expect(statShows(stat({ audience: 'hud', onPlates: true }))).toBe('plates');
    expect(statShows(stat({ audience: 'sheet', onPlates: true }))).toBe('plates-sheet');
    expect(statShows(stat({ audience: 'hud' }))).toBe('hud');
    expect(statShows(stat({ audience: 'sheet' }))).toBe('sheet');
    expect(statShows(stat({ audience: 'hidden' }))).toBe('hidden');
    // (Not known: fail closed, as statWhere does.)
    expect(statShows(stat({ audience: 'nope' as StatField['audience'], onPlates: true }))).toBe('hidden');
    // A game's or an opponent's counter: its own plate, everyone, or host only (an older copy's 'sheet' is everyone's).
    expect(statShows(stat({ owner: 'game', audience: 'hud', onPlates: true }))).toBe('plates');
    expect(statShows(stat({ owner: 'game', audience: 'sheet' }))).toBe('hud');
    expect(statShows(stat({ owner: 'opponent', audience: 'sheet', onPlates: true }))).toBe('plates');
  });

  it('setting a choice writes both fields, and reads back as itself', () => {
    for (const shows of ['plates', 'plates-sheet', 'hud', 'sheet', 'hidden'] as const) {
      const f = stat({ audience: 'hidden' });
      setStatShows(f, shows);
      expect(statShows(f)).toBe(shows);
    }
    const f = stat({ audience: 'hud', onPlates: true });
    setStatShows(f, 'sheet');
    expect([f.audience, f.onPlates]).toEqual(['sheet', undefined]);
    setStatShows(f, 'hidden');
    expect([f.audience, f.onPlates]).toEqual(['hidden', undefined]);
  });

  it('a text or tags stat is never put on the plates', () => {
    const f = stat({ type: 'text', audience: 'hud' });
    setStatShows(f, 'plates');
    expect([f.audience, f.onPlates]).toEqual(['hud', undefined]);
  });

  it('a game’s counter keeps the audience it had; host only and back makes it everyone’s', () => {
    const pot = stat({ owner: 'game', audience: 'sheet' });
    setStatShows(pot, 'plates');
    expect([pot.audience, pot.onPlates]).toEqual(['sheet', true]);
    setStatShows(pot, 'hidden');
    setStatShows(pot, 'plates');
    expect([pot.audience, pot.onPlates]).toEqual(['hud', true]);
    setStatShows(pot, 'hud');
    expect([pot.audience, pot.onPlates]).toEqual(['hud', undefined]);
  });
});
