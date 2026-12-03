import { describe, expect, it } from 'vitest';
import { GAME_OWNER, newGame, ownerKey, type StatField } from './model';
import { newStatField } from './toolset';
import {
  authoredTokenLabel,
  baseGame,
  fitOwnerAudience,
  HOST_VIEWER,
  liveGame,
  MASK,
  maskedStatLabel,
  maskedTokenLabel,
  PANEL_VIEWER,
  panelViewer,
  revealedOnPlates,
  setStatShows,
  setStatWhere,
  shownChoice,
  statShows,
  shownStats,
  STAGE_VIEWER,
  statSeenBy,
  statText,
  statWords,
  tokenFields,
  tokenWords,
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
    { ...newStatField('Potion'), id: 'potion', audience: 'sheet', symbol: '🧪', onPlates: true },
    { ...newStatField('Skeleton key'), id: 'key', audience: 'hidden' },
    { ...newStatField('Treasure map'), id: 'map', audience: 'holder' },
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

  it('an owner-only thing with no owners (a game or opponent token) is the host’s alone', () => {
    expect([HOST_VIEWER, PANEL_VIEWER, STAGE_VIEWER, ANN].map((v) => viewFor({ who: 'owner' }, v, []))).toEqual([true, false, false, false]);
  });

  it('the panel is on stream in one window, and the host’s own with an audience window', () => {
    expect(panelViewer(true)).toEqual(PANEL_VIEWER);
    expect(panelViewer(false)).toEqual(HOST_VIEWER);
  });
});

describe('fail closed: a stat or token that doesn’t say is the host’s', () => {
  it('a stat with no audience, or one the app doesn’t know, is host only', () => {
    for (const audience of [undefined, 'bogus', '', null, 3])
      expect(statSeenBy({ audience } as unknown as StatField, STAGE_VIEWER), String(audience)).toBe(false);
    expect(statSeenBy({ audience: 'hidden' }, HOST_VIEWER)).toBe(true);
  });

  it('a token only its holder sees: their phone and the host, never the stage, the panel or another phone', () => {
    const map = game().statFields!.find((f) => f.id === 'map')!;
    expect([HOST_VIEWER, PANEL_VIEWER, STAGE_VIEWER, ANN, BOB].map((v) => statSeenBy(map, v, 'a'))).toEqual([true, false, false, true, false]);
    // (Nobody's: a game's or an opponent's has no holder, so only the host.)
    expect(statSeenBy({ ...map, owner: 'game' }, ANN, 'a')).toBe(false);
  });

  it('every seat sees an everyone-stat; nobody but the host a host-only one, theirs or not', () => {
    const g = game();
    const doom = g.statFields!.find((f) => f.id === 'doom')!;
    expect([ANN, BOB].map((v) => statSeenBy(doom, v, 'a'))).toEqual([false, false]);
    expect(statSeenBy(g.statFields![0], BOB, 'a')).toBe(true);
  });
});

describe('shownStats: the strip’s and the sheet’s', () => {
  it('the stats strip (hud) and the player sheet (sheet), as StatsStrip and PlayerSheet filter them today', () => {
    const g = game();
    const players = g.statFields!.filter((f) => !f.owner);
    expect(shownStats(g, STAGE_VIEWER, 'hud')).toEqual(players.filter((f) => f.audience === 'hud'));
    expect(shownStats(g, STAGE_VIEWER, 'sheet')).toEqual(players.filter((f) => f.audience === 'hud' || f.audience === 'sheet'));
    expect(shownStats(g, PANEL_VIEWER, 'sheet')).toEqual(players.filter((f) => f.audience === 'hud' || f.audience === 'sheet'));
  });

  it('the host’s own card has the host-only ones too; never a game or opponent token', () => {
    const g = game();
    expect(shownStats(g, HOST_VIEWER, 'sheet').map((f) => f.id)).toEqual(['hp', 'class', 'doom', 'gold', 'potion', 'key', 'map']);
    expect(shownStats(g, HOST_VIEWER, 'hud').map((f) => f.id)).toEqual(['hp', 'gold']);
  });

  it('a holder-only token is on its holder’s own sheet (their phone), never another’s', () => {
    const g = game();
    expect(shownStats(g, ANN, 'sheet', 'a').map((f) => f.id)).toContain('map');
    expect(shownStats(g, ANN, 'sheet', 'b').map((f) => f.id)).not.toContain('map');
    expect(shownStats(g, ANN, 'sheet', 'a').map((f) => f.id)).not.toContain('key');
  });
});

describe('the masked words', () => {
  it('a token: "2 🧪 Potion" (one of a kind: its name alone), or "a token" / "some tokens" for one the viewer doesn’t see', () => {
    const fs = game().statFields!;
    const [potion, key, map] = ['potion', 'key', 'map'].map((id) => fs.find((f) => f.id === id)!);
    expect(tokenWords(potion, 1, PANEL_VIEWER)).toBe('1 🧪 Potion');
    expect(tokenWords(potion, 3, PANEL_VIEWER)).toBe('3 🧪 Potion');
    expect(tokenWords({ ...potion, unique: true }, 1, PANEL_VIEWER)).toBe('🧪 Potion');
    expect(tokenWords(key, 1, PANEL_VIEWER)).toBe('a token');
    // (Never a count: "some tokens".)
    expect(tokenWords(key, 2, STAGE_VIEWER)).toBe('some tokens');
    expect(tokenWords(key, 1, HOST_VIEWER)).toBe('1 Skeleton key');
    expect(tokenWords(map, 1, ANN, 'a')).toBe('1 Treasure map');
    expect(tokenWords(map, 1, BOB, 'a')).toBe('a token');
    expect(tokenWords(undefined, 1, HOST_VIEWER)).toBe('a token');
  });

  it('one masked family: "🔒 Token N", numbered in the catalog’s order among the tokens not everyone sees (stats apart)', () => {
    const fs = game().statFields!;
    expect(fs.map((f) => maskedStatLabel(fs, f, PANEL_VIEWER))).toEqual([
      'HP',
      'Class',
      '🔒 Token 1',
      'Gold',
      'Pot',
      '🔒 Token 2',
      'Potion',
      '🔒 Token 3',
      '🔒 Token 4',
    ]);
    expect(maskedStatLabel(fs, fs[5], HOST_VIEWER, 'The Boss: Boss HP')).toBe('The Boss: Boss HP');
    // Its holder sees their own; a hidden stat (not a token) is numbered apart.
    expect(maskedStatLabel(fs, fs[8], ANN, undefined, 'a')).toBe('Treasure map');
    const secret: StatField = { ...newStatField('Alignment', 'text'), id: 'al', audience: 'hidden' };
    expect(maskedStatLabel([...fs, secret], secret, PANEL_VIEWER)).toBe('🔒 Stat 1');
  });

  it('statWords in one window: a host-only token changed, with no name and no number', () => {
    const g = game();
    const [hp, cls, doom, , pot, boss] = g.statFields!;
    expect(statWords(pot, '+100', PANEL_VIEWER)).toBe('Pot +100');
    expect(statWords(hp, '−1', PANEL_VIEWER, 'Ann', 'a')).toBe('Ann: HP −1');
    expect(statWords(doom, '+1', PANEL_VIEWER, 'Ann', 'a')).toBe('Ann’s tokens changed');
    expect(statWords(boss, '−5', PANEL_VIEWER)).toBe('a token changed');
    expect(statWords({ ...cls, audience: 'hidden' }, '= Bard', PANEL_VIEWER, 'Ann', 'a')).toBe('Ann’s stats changed');
    expect(statWords(boss, '−5', HOST_VIEWER)).toBe('Boss HP −5');
    expect(statText(doom, '7', PANEL_VIEWER)).toBe(MASK);
    expect(statText(hp, '7', PANEL_VIEWER)).toBe('7');
  });
});

describe('the setters and whose value it is', () => {
  it('a token set host only, or only its holder’s, leaves the plates; a game’s is never only its holder’s', () => {
    const f: StatField = { ...newStatField('Tickets'), onPlates: true };
    setStatWhere(f, 'sheet');
    expect(f.onPlates).toBe(true);
    setStatWhere(f, 'hidden');
    expect([f.audience, f.onPlates]).toEqual(['hidden', undefined]);
    f.onPlates = true;
    setStatWhere(f, 'holder');
    expect([f.audience, f.onPlates]).toEqual(['holder', undefined]);
    f.owner = 'game';
    fitOwnerAudience(f);
    expect(f.audience).toBe('hidden');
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
    expect(statShows(stat({ audience: 'holder' }))).toBe('holder');
    // (Not known: fail closed, as statWhere does.)
    expect(statShows(stat({ audience: 'nope' as StatField['audience'], onPlates: true }))).toBe('hidden');
    // A game's or an opponent's counter: its own plate, everyone, or host only (an older copy's 'sheet' is everyone's).
    expect(statShows(stat({ owner: 'game', audience: 'hud', onPlates: true }))).toBe('plates');
    expect(statShows(stat({ owner: 'game', audience: 'sheet' }))).toBe('hud');
    expect(statShows(stat({ owner: 'opponent', audience: 'sheet', onPlates: true }))).toBe('plates');
  });

  it('setting a choice writes both fields, and reads back as itself', () => {
    for (const shows of ['plates', 'plates-sheet', 'hud', 'sheet', 'holder', 'hidden'] as const) {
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

describe('a show’s tokens (liveGame): made up during it, shown on the plates or hidden from them', () => {
  const session = (x: { shown?: Record<string, boolean>; madeUp?: StatField[] } = {}) => x;

  it('is the game itself while the show changes nothing', () => {
    const g = game();
    expect(liveGame(g, session())).toBe(g);
    expect(liveGame(g, null)).toBe(g);
  });

  it('a reveal: a host-only or holder-only token is on the plates and the sheet for the show, the game left as it is', () => {
    const g = game();
    const live = liveGame(g, session({ shown: { key: true, map: true } }));
    const key = live.statFields!.find((f) => f.id === 'key')!;
    expect([key.audience, key.onPlates]).toEqual(['sheet', true]);
    expect(statSeenBy(key, STAGE_VIEWER)).toBe(true);
    expect(live.statFields!.find((f) => f.id === 'map')).toMatchObject({ audience: 'sheet', onPlates: true });
    // (Written nowhere: the game's own fields are as they were, and only the changed ones are copies.)
    expect(g.statFields!.find((f) => f.id === 'key')).toMatchObject({ audience: 'hidden' });
    expect(g.statFields!.find((f) => f.id === 'key')!.onPlates).toBeUndefined();
    expect(live.statFields![0]).toBe(g.statFields![0]);
    expect(live.rounds).toBe(g.rounds);
    expect(baseGame(live)).toBe(g);
  });

  it('a hide takes one off the plates and leaves who sees it as it was', () => {
    const g = game();
    const potion = liveGame(g, session({ shown: { potion: false } })).statFields!.find((f) => f.id === 'potion')!;
    expect([potion.audience, potion.onPlates]).toEqual(['sheet', undefined]);
  });

  it('the tokens made up during the show come after the game’s (stats are left out of tokenFields)', () => {
    const g = game();
    const sock: StatField = { id: 'mu_1', name: 'Lucky sock', type: 'number', audience: 'sheet' };
    const fields = tokenFields(g, session({ madeUp: [sock] }));
    expect(fields.map((f) => f.id)).toEqual(['hp', 'doom', 'gold', 'pot', 'boss', 'potion', 'key', 'map', 'mu_1']);
  });

  it('is the same object for the same choices, a live game given again included; new choices make a new one', () => {
    const g = game();
    const s = session({ shown: { key: true } });
    const live = liveGame(g, s);
    expect(liveGame(g, s)).toBe(live);
    expect(liveGame(live, s)).toBe(live);
    expect(liveGame(live, s).statFields).toHaveLength(g.statFields!.length);
    s.shown!.key = false;
    expect(liveGame(g, s)).not.toBe(live);
    expect(liveGame(g, s).statFields!.find((f) => f.id === 'key')!.audience).toBe('hidden');
  });

  it('a field the game replaced since (an edit sent to the audience window) is read anew, never from the one kept', () => {
    const g = game();
    const s = session({ shown: { key: true } });
    const live = liveGame(g, s);
    const i = g.statFields!.findIndex((f) => f.id === 'potion');
    expect(statSeenBy(live.statFields![i], STAGE_VIEWER)).toBe(true);
    // (Made 🔒 Host only in the editor: the patch puts a new object in its place, under the same id.)
    g.statFields![i] = { ...g.statFields![i], audience: 'hidden' };
    const now = liveGame(g, s);
    expect(now).not.toBe(live);
    expect(statSeenBy(now.statFields![i], STAGE_VIEWER)).toBe(false);
    expect(liveGame(g, s)).toBe(now);
    // (Anything else of the game's put in its place: the same.)
    g.settings = { ...g.settings };
    expect(liveGame(g, s).settings).toBe(g.settings);
  });

  it('kept for a game with no fields of its own and a token made up during the show', () => {
    const g = game();
    delete g.statFields;
    const s = session({ madeUp: [{ id: 'mu_1', name: 'Lucky sock', type: 'number', audience: 'sheet' }] });
    expect(liveGame(g, s)).toBe(liveGame(g, s));
  });

  it('a reveal renumbers none of the masked others, and its quiet words keep the game’s own mask', () => {
    const g = game();
    const live = liveGame(g, session({ shown: { key: true } }));
    const labels = (x: typeof g) => x.statFields!.map((f) => maskedTokenLabel(x, f, PANEL_VIEWER));
    expect(labels(g)).toEqual(['HP', 'Class', '🔒 Token 1', 'Gold', 'Pot', '🔒 Token 2', 'Potion', '🔒 Token 3', '🔒 Token 4']);
    expect(labels(live)).toEqual(['HP', 'Class', '🔒 Token 1', 'Gold', 'Pot', '🔒 Token 2', 'Potion', 'Skeleton key', '🔒 Token 4']);
    const key = live.statFields!.find((f) => f.id === 'key')!;
    expect(authoredTokenLabel(live, key, PANEL_VIEWER)).toBe('🔒 Token 3');
    expect(authoredTokenLabel(live, live.statFields![0], PANEL_VIEWER)).toBe('HP');
  });

  it('what to keep for a show or hide: nothing when that’s what the game says anyway', () => {
    const fs = game().statFields!;
    const [hp, potion, key] = ['hp', 'potion', 'key'].map((id) => fs.find((f) => f.id === id)!);
    expect([shownChoice(hp, true), shownChoice(hp, false)]).toEqual([true, undefined]);
    expect([shownChoice(potion, true), shownChoice(potion, false)]).toEqual([undefined, false]);
    expect(shownChoice(key, true)).toBe(true);
    // (Of a live token too: by the game's own.)
    const live = liveGame(game(), session({ shown: { key: true } })).statFields!.find((f) => f.id === 'key')!;
    expect(shownChoice(live, false)).toBeUndefined();
  });

  it('revealedOnPlates: the tokens a reveal just put on the plates (so they count from there, with no pop)', () => {
    const g = game();
    expect(revealedOnPlates(g, session({ shown: { key: true, potion: false } }), undefined)).toEqual(['key']);
    expect(revealedOnPlates(g, session({ shown: { key: true } }), { key: true })).toEqual([]);
    expect(revealedOnPlates(g, session(), { potion: false })).toEqual(['potion']);
    expect(revealedOnPlates(g, session(), { key: true })).toEqual([]);
  });
});
