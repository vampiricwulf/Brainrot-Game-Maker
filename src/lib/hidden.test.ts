import { describe, expect, it } from 'vitest';
import { newGame, newImageEl, newShapeEl, newTextEl, type BoardSpace, type ScoreEvent, type Session } from './model';
import { newSession } from './session';
import {
  coverSlidesAgain,
  hiddenLeft,
  hiddenLook,
  hiddenNow,
  hiddenRow,
  isRevealKey,
  nameSecret,
  putShown,
  revealKey,
  revealSlice,
  scoredTiles,
  seeScreen,
  setShown,
  slicePrefix,
  startsHidden,
  valueHidden,
  winHidden,
  type Hideable,
} from './hidden';
import { undoAction } from './toolset';

const session = (): Session => newSession(newGame());
const space = (over: Partial<BoardSpace> = {}): BoardSpace => ({ id: 's1', name: 'Trap', x: 0, y: 0, color: '#fff', next: [], ...over });

describe('hidden.ts: one record of what the host showed', () => {
  it('keys each kind by its scope: items by their id, objects by world, spaces by round', () => {
    const el = newTextEl('Hi');
    expect(revealKey({ kind: 'item', el })).toBe(`item:${el.id}`);
    expect(revealKey({ kind: 'object', world: 'w', el })).toBe(`object:w/${el.id}`);
    expect(revealKey({ kind: 'space', round: 'r', space: space() })).toBe('space:r/s1');
    expect(revealSlice(`item:${el.id}`)).toBe('reveals:items');
    expect(revealSlice('object:w/x')).toBe('reveals:object:w');
    expect(revealSlice('space:r/s1')).toBe('reveals:space:r');
    expect([slicePrefix('reveals:items'), slicePrefix('reveals:object:w'), slicePrefix('reveals:space:r')]).toEqual(['item:', 'object:w/', 'space:r/']);
    expect(['item:a', 'object:w/a', 'space:r/a'].every(isRevealKey)).toBe(true);
    expect(['item:', 'object:w', 'space:/a', 'other:a', 'item:a/b'].some(isRevealKey)).toBe(false);
  });

  it('starts hidden as made, and the record overrides it; what viewers never see always is', () => {
    const s = session();
    const covered = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    const plain = newTextEl('Plain');
    const secret = { ...newTextEl('Chest'), secret: true };
    const hotspot = { ...newShapeEl('rect'), hotspot: true, secret: true };
    const spawn = { ...newShapeEl('rect'), role: { class: 'spawn' as const } };
    const things: [Hideable, boolean][] = [
      [{ kind: 'item', el: covered }, true],
      [{ kind: 'item', el: plain }, false],
      [{ kind: 'object', world: 'w', el: secret }, true],
      [{ kind: 'object', world: 'w', el: plain }, false],
      [{ kind: 'space', round: 'r', space: space({ secret: true }) }, true],
      [{ kind: 'space', round: 'r', space: space() }, false],
    ];
    for (const [h, hidden] of things) {
      expect(startsHidden(h)).toBe(hidden);
      expect(hiddenNow(s, h)).toBe(hidden);
    }
    // Hotspots, arrival points and no-go areas: hidden whatever the record says.
    for (const el of [hotspot, spawn]) {
      const h: Hideable = { kind: 'object', world: 'w', el };
      expect(startsHidden(h)).toBe(false);
      putShown(s, h, true);
      expect(hiddenNow(s, h)).toBe(true);
    }
    // Shown, then hidden again.
    const h: Hideable = { kind: 'object', world: 'w', el: secret };
    putShown(s, h, true);
    expect(hiddenNow(s, h)).toBe(false);
    expect(s.reveals?.[revealKey(h)]).toBe(true);
    // Another world's object of the same id isn't shown by it.
    expect(hiddenNow(s, { ...h, world: 'w2' })).toBe(true);
  });

  it('deletes an entry that equals how the thing was made, so the record keeps only what the host changed', () => {
    const s = session();
    const h: Hideable = { kind: 'space', round: 'r', space: space({ secret: true }) };
    putShown(s, h, true);
    expect(s.reveals).toEqual({ 'space:r/s1': true });
    putShown(s, h, false);
    expect(s.reveals).toBeUndefined();
    // A slide item never takes false: hiding one gives it a cover.
    const item: Hideable = { kind: 'item', el: { ...newImageEl('m1'), cover: { look: 'blur' } } };
    putShown(s, item, true);
    putShown(s, item, false);
    putShown(s, { kind: 'item', el: newTextEl('No cover') }, false);
    expect(s.reveals).toBeUndefined();
  });

  it('hides what was never secret (the bridge collapses): an object, a space', () => {
    const s = session();
    const bridge: Hideable = { kind: 'object', world: 'w', el: newTextEl('Bridge') };
    const road: Hideable = { kind: 'space', round: 'r', space: space() };
    putShown(s, bridge, false);
    putShown(s, road, false);
    expect([hiddenNow(s, bridge), hiddenNow(s, road)]).toEqual([true, true]);
    expect(s.reveals).toEqual({ [revealKey(bridge)]: false, 'space:r/s1': false });
    putShown(s, bridge, true);
    expect(s.reveals).toEqual({ 'space:r/s1': false });
  });

  it('is one undoable step, and its Undo puts back only its own slice', () => {
    const s = session();
    const chest: Hideable = { kind: 'object', world: 'w', el: { ...newTextEl('Chest'), secret: true } };
    const trap: Hideable = { kind: 'space', round: 'r', space: space({ secret: true }) };
    setShown(s, chest, true, ['Show Chest', 'Show a hidden object']);
    setShown(s, trap, true, ['Show Trap', 'Show ? (secret)']);
    expect(s.actionLog?.map((a) => [a.text, a.quiet])).toEqual([
      ['Show Chest', 'Show a hidden object'],
      ['Show Trap', 'Show ? (secret)'],
    ]);
    expect(Object.keys(JSON.parse(s.actionLog![1].before))).toEqual(['reveals:space:r']);
    undoAction(s);
    expect(s.reveals).toEqual({ [revealKey(chest)]: true });
    undoAction(s);
    expect(s.reveals).toBeUndefined();
  });

  it('looks: an item’s cover (hidden is gone), an object’s own (none: gone), a space a “?” tile or blurred', () => {
    expect(hiddenLook({ kind: 'item', el: { ...newImageEl('m'), cover: { look: 'hidden' } } })).toBe('gone');
    expect(hiddenLook({ kind: 'item', el: { ...newImageEl('m'), cover: { look: 'blur' } } })).toBe('blur');
    expect(hiddenLook({ kind: 'object', world: 'w', el: { ...newTextEl('x'), secret: true } })).toBe('gone');
    expect(hiddenLook({ kind: 'object', world: 'w', el: { ...newTextEl('x'), secret: true, cover: { look: 'card' } } })).toBe('card');
    expect(hiddenLook({ kind: 'space', round: 'r', space: space({ secret: true }) })).toBe('tile');
    expect(hiddenLook({ kind: 'space', round: 'r', space: space({ secret: true, hiddenLook: 'blur' }) })).toBe('blur');
  });

  it('one window names a hidden object only when the host made it during the show, or viewers never see it anyway', () => {
    const s = session();
    const el = { ...newTextEl('Chest'), secret: true };
    expect(nameSecret(s, { kind: 'object', world: 'w', el })).toBe(true);
    expect(nameSecret(s, { kind: 'object', world: 'w', el, added: true })).toBe(false);
    expect(nameSecret(s, { kind: 'object', world: 'w', el: { ...newShapeEl('rect'), hotspot: true } })).toBe(false);
    putShown(s, { kind: 'object', world: 'w', el }, true);
    expect(nameSecret(s, { kind: 'object', world: 'w', el })).toBe(false);
  });

  it('the row: the slide’s covered items, then the stage’s own, in order; what’s left hidden of it', () => {
    const s = session();
    const a = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    const b = newTextEl('Plain');
    const c = { ...newImageEl('m2'), cover: { look: 'blur' as const } };
    const own = { ...newTextEl('Stage'), cover: { look: 'card' as const } };
    const row = hiddenRow({ background: {}, elements: [a, b, c] }, [own]);
    expect(row.map((h) => (h.kind === 'item' ? h.el.id : ''))).toEqual([a.id, c.id, own.id]);
    putShown(s, row[0], true);
    expect(hiddenLeft(s, row).map((h) => (h.kind === 'item' ? h.el.id : ''))).toEqual([c.id, own.id]);
    // An RPG screen's hidden objects go between the slide's and the stage's own.
    const chest: Hideable = { kind: 'object', world: 'w', el: { ...newTextEl('Chest'), secret: true } };
    expect(hiddenRow({ background: {}, elements: [a] }, [own], [chest]).map((h) => h.kind)).toEqual(['item', 'object', 'item']);
  });
});

describe('hidden.ts: an RPG map screen’s place on the viewers’ map (merges spec round 2, §M.3)', () => {
  type ScreenH = Extract<Hideable, { kind: 'screen' }>;
  const scr = (visibility: 'full' | 'discovered' | 'hidden', visited = false, id = 'cave'): ScreenH => ({
    kind: 'screen',
    world: 'w',
    map: { visibility },
    screen: { id },
    visited,
  });

  it('keys a screen by its world, in its world’s own slice (apart from its objects’)', () => {
    expect(revealKey(scr('full'))).toBe('screen:w/cave');
    expect(isRevealKey('screen:w/cave')).toBe(true);
    expect(isRevealKey('screen:w')).toBe(false);
    expect(revealSlice('screen:w/cave')).toBe('reveals:screen:w');
    expect(revealSlice('object:w/cave')).toBe('reveals:object:w');
    expect(slicePrefix('reveals:screen:w')).toBe('screen:w/');
  });

  it('is on the map by the truth table: the map’s setting, the record’s entry, and visited', () => {
    const rows: [ScreenH['map']['visibility'], boolean | undefined, boolean, boolean][] = [
      // visibility, entry, visited, on the viewers' map
      ['hidden', undefined, false, false],
      ['hidden', true, true, false],
      ['full', undefined, false, true],
      ['full', undefined, true, true],
      ['full', true, false, true],
      ['full', false, false, false],
      ['full', false, true, false],
      ['discovered', undefined, false, false],
      ['discovered', undefined, true, true],
      ['discovered', true, false, true],
      ['discovered', true, true, true],
      ['discovered', false, false, false],
      ['discovered', false, true, false],
    ];
    for (const [visibility, entry, visited, on] of rows) {
      const s = session();
      if (entry !== undefined) s.reveals = { 'screen:w/cave': entry };
      const h = scr(visibility, visited);
      expect(startsHidden(h)).toBe(visibility !== 'full');
      expect(hiddenNow(s, h), `${visibility} ${entry} ${visited}`).toBe(!on);
    }
  });

  it('keeps every entry it writes for a screen (an object’s equal-to-start one still goes)', () => {
    const s = session();
    putShown(s, scr('discovered'), false);
    putShown(s, { ...scr('full'), screen: { id: 'field' } }, true);
    expect(s.reveals).toEqual({ 'screen:w/cave': false, 'screen:w/field': true });
    putShown(s, { kind: 'object', world: 'w', el: { ...newTextEl('Sign'), id: 'sign' } }, true);
    expect(s.reveals).toEqual({ 'screen:w/cave': false, 'screen:w/field': true });
  });

  it('walking next to one shows it only where the record says nothing (a host’s Hide stays)', () => {
    const s = session();
    seeScreen(s, scr('discovered'));
    expect(s.reveals).toEqual({ 'screen:w/cave': true });
    s.reveals = { 'screen:w/cave': false };
    seeScreen(s, scr('discovered'));
    expect(s.reveals).toEqual({ 'screen:w/cave': false });
  });

  it('a screen’s name follows visited, not the record', () => {
    const s = session();
    s.reveals = { 'screen:w/cave': true };
    expect([nameSecret(s, scr('discovered')), nameSecret(s, scr('discovered', true))]).toEqual([true, false]);
  });
});

describe('coverSlidesAgain: a question pop-up’s pictures covered again at each firing', () => {
  it('forgets only what the record says of those slides’ covered items', () => {
    const covered = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    const plain = newTextEl('Plain');
    const elsewhere = { ...newImageEl('m2'), cover: { look: 'card' as const } };
    const session = { reveals: { [`item:${covered.id}`]: true, [`item:${elsewhere.id}`]: true } } as Pick<Session, 'reveals'>;
    coverSlidesAgain(session, [{ background: {}, elements: [plain, covered] }, undefined]);
    expect(session.reveals).toEqual({ [`item:${elsewhere.id}`]: true });
    coverSlidesAgain(session, [{ background: {}, elements: [elsewhere] }]);
    expect(session.reveals).toBeUndefined();
  });
});

describe('hidden.ts: a board game’s How to win (MERGES-3-SPEC §W.3)', () => {
  const win = (winPublic?: boolean, id = 'r'): Extract<Hideable, { kind: 'win' }> => ({ kind: 'win', round: { id, winPublic } });

  it('is keyed by its round, with a fixed /rule, and the Undo slices cut it as the rest', () => {
    expect(revealKey(win())).toBe('win:r/rule');
    expect(revealSlice('win:r/rule')).toBe('reveals:win:r');
    expect(slicePrefix('reveals:win:r')).toBe('win:r/');
    expect(isRevealKey('win:r/rule')).toBe(true);
    for (const k of ['win:r', 'win:r/x', 'win:/rule', 'win:r/rule/x']) expect(isRevealKey(k), k).toBe(false);
  });

  it('starts as the tick says; the record overrides it; while hidden it isn’t on the board at all', () => {
    const s = session();
    expect([startsHidden(win(true)), startsHidden(win(false)), startsHidden(win())]).toEqual([false, true, true]);
    expect([hiddenNow(s, win(true)), hiddenNow(s, win())]).toEqual([false, true]);
    expect([winHidden(s, { id: 'r', winPublic: true }), winHidden(s, { id: 'r' })]).toEqual([false, true]);
    putShown(s, win(), true);
    expect(s.reveals).toEqual({ 'win:r/rule': true });
    expect(hiddenNow(s, win())).toBe(false);
    // (Another round's isn't shown by it.)
    expect(hiddenNow(s, win(false, 'r2'))).toBe(true);
    // Hiding a ticked one (the owner's answer (b)); hiding it again as it was made forgets the entry.
    putShown(s, win(true), false);
    expect(s.reveals).toEqual({ 'win:r/rule': false });
    expect(hiddenNow(s, win(true))).toBe(true);
    putShown(s, win(true), true);
    expect(s.reveals).toBeUndefined();
    expect(hiddenLook(win())).toBe('gone');
    expect(nameSecret(s, win())).toBe(true);
  });

  it('one round’s Show is its own slice: Undo takes back only that', () => {
    const s = session();
    const trap: Hideable = { kind: 'space', round: 'r', space: space({ secret: true }) };
    setShown(s, trap, true, ['Show Trap', 'Show ? (secret)']);
    setShown(s, win(), true, ['Show How to win to viewers']);
    expect(Object.keys(JSON.parse(s.actionLog![1].before))).toEqual(['reveals:win:r']);
    undoAction(s);
    expect(s.reveals).toEqual({ 'space:r/s1': true });
  });
});

describe('hidden.ts: a tile’s value (🙈 Hidden in play)', () => {
  const tile = (hideValue?: true, id = 'c1'): Extract<Hideable, { kind: 'value' }> => ({ kind: 'value', round: 'r', clue: { id, hideValue } });
  const points = (over: Partial<ScoreEvent>): ScoreEvent => ({ id: 'e', ts: 1, playerId: 'p', delta: 100, reason: 'x', ...over });

  it('is keyed by its round and tile, and the Undo slices cut it by the round', () => {
    expect(revealKey(tile(true))).toBe('value:r/c1');
    expect(isRevealKey('value:r/c1')).toBe(true);
    for (const k of ['value:c1', 'value:r/', 'value:/c1', 'value:r/c1/x']) expect(isRevealKey(k), k).toBe(false);
    expect(revealSlice('value:r/c1')).toBe('reveals:value:r');
    expect(slicePrefix('reveals:value:r')).toBe('value:r/');
    expect(hiddenLook(tile(true))).toBe('tile');
  });

  it('starts hidden when ticked, is shown by the record, and hidden again leaves no entry; a tile not ticked never is', () => {
    const s = session();
    expect([startsHidden(tile(true)), startsHidden(tile())]).toEqual([true, false]);
    expect([hiddenNow(s, tile(true)), nameSecret(s, tile(true)), hiddenNow(s, tile())]).toEqual([true, true, false]);
    setShown(s, tile(true), true, ['Show value: Memes $777', 'Show value: Memes ? (row 3)']);
    expect(s.reveals).toEqual({ 'value:r/c1': true });
    expect([hiddenNow(s, tile(true)), hiddenNow(s, tile(true, 'c2'))]).toEqual([false, true]);
    expect(Object.keys(JSON.parse(s.actionLog![0].before))).toEqual(['reveals:value:r']);
    undoAction(s);
    expect([s.reveals, hiddenNow(s, tile(true))]).toEqual([undefined, true]);
    putShown(s, tile(true), true);
    putShown(s, tile(true), false);
    expect(s.reveals).toBeUndefined();
    // (Whatever the record says: the tick taken off in an edit.)
    s.reveals = { 'value:r/c1': false };
    expect(hiddenNow(s, tile())).toBe(false);
  });

  it('points that count for the tile show it, and an Undo of them hides it again', () => {
    const s = session();
    const { clue } = tile(true);
    expect(valueHidden(s, 'r', clue)).toBe(true);
    s.scoreLog = [points({ clueId: 'c1' })];
    expect(valueHidden(s, 'r', clue)).toBe(false);
    s.scoreLog[0].undone = true;
    expect(valueHidden(s, 'r', clue)).toBe(true);
    // A miss that cost nothing, and a 💰 wager tile's judgment.
    s.scoreLog = [points({ clueId: 'c1', delta: 0, right: false })];
    expect(valueHidden(s, 'r', clue)).toBe(false);
    s.scoreLog = [points({ clueId: 'final:c1' })];
    expect(valueHidden(s, 'r', clue)).toBe(false);
    // Not its wheel's own points, another tile's, nor a question pop-up's.
    s.scoreLog = [points({ toolTile: 'c1' }), points({ clueId: 'c2' }), points({ clueId: 'ask:c1' }), points({})];
    expect([...scoredTiles(s.scoreLog)]).toEqual(['c2', 'ask:c1']);
    expect(valueHidden(s, 'r', clue)).toBe(true);
    // Nor a 💠 Prize given on it: a token isn't points.
    s.scoreLog = [];
    s.prizes = { el1: [{ clue: 'c1', to: 'p', token: 't', n: 1, at: 1 }] };
    expect(valueHidden(s, 'r', clue)).toBe(true);
    // Never one not ticked; and a set read once says the same.
    expect(valueHidden(s, 'r', tile().clue)).toBe(false);
    expect([valueHidden(s, 'r', clue, new Set(['c1'])), valueHidden(s, 'r', clue, new Set())]).toEqual([false, true]);
  });
});
