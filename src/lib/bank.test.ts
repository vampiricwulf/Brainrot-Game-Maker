// 🏦 The Bank's list (docs/TOKEN-BANK-SPEC.md C.4, C.8): its groups and their order, who holds a one of a kind, the held
// counts, a token made up tonight, and in one window a 🔒 token that says nothing and a prize viewers haven't seen.
import { describe, expect, it } from 'vitest';
import { bankAfter, bankFind, bankHolders, bankList, type BankRow } from './bank';
import { newImageEl, type BoardRound, type StatField } from './model';
import { newSession, removePlayer } from './session';
import { jeopardyGame } from './testgame';
import { makeUpToken } from './tokens';
import { newStatField, setStat } from './toolset';
import { HOST_VIEWER, PANEL_VIEWER } from './visibility';

/**
 * Ann (a), Bob (b), Cy (c). 🎟 Tickets (a count, at most 5), ❤ HP (hearts), a 🧪 Potion (spent), Mario and Luigi (one of
 * a kind), a 🔒 Ring (host only, one of a kind), a 🔒 Amulet (its holder's), a Star a tile's picture gives (one of a
 * kind), and Pot (the game's).
 */
function setup() {
  const game = jeopardyGame();
  game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const tok = (id: string, name: string, more: Partial<StatField> = {}): StatField => ({ ...newStatField(name), id, min: 0, audience: 'sheet', ...more });
  const f = {
    tix: tok('tix', 'Tickets', { symbol: '🎟', max: 5 }),
    hp: tok('hp', 'HP', { display: 'hearts', start: 3 }),
    potion: tok('potion', 'Potion', { symbol: '🧪', spendCost: 1 }),
    mario: tok('mario', 'Mario', { unique: true, max: 1, icon: 'pic-mario' }),
    luigi: tok('luigi', 'Luigi', { unique: true, max: 1 }),
    ring: tok('ring', 'Ring', { unique: true, max: 1, audience: 'hidden' }),
    amulet: tok('amulet', 'Amulet', { audience: 'holder', spendCost: 1 }),
    star: tok('star', 'Star', { unique: true, max: 1, onPlates: true }),
    pot: { ...newStatField('Pot'), id: 'pot', owner: 'game', audience: 'sheet' } as StatField,
  };
  game.statFields = Object.values(f);
  const round = game.rounds[0] as BoardRound;
  round.categories[0].clues[0].questionSlide.elements.push({ ...newImageEl('pic-star'), id: 'el-star', gives: { token: 'star' } });
  const session = newSession(game);
  return { game, session, f };
}

const kinds = (l: ReturnType<typeof bankList>) => l.groups.map((g) => `${g.heading}: ${g.rows.map((r) => r.label).join(', ')}`);
const row = (l: ReturnType<typeof bankList>, id: string) => l.groups.flatMap((g) => g.rows).find((r) => r.id === id) as BankRow;

describe('the groups and their order', () => {
  it('with the host’s eyes: one of a kind, counts, things, made up tonight; never the game’s own tokens', () => {
    const { game, session } = setup();
    makeUpToken(session, 'Sticker');
    const l = bankList(game, session, HOST_VIEWER);
    expect(kinds(l)).toEqual(['One of a kind: Mario, Luigi, Ring, Star', 'Counts: 🎟 Tickets, HP', 'Things: 🧪 Potion, Amulet', 'Made up tonight: Sticker']);
    expect(l.prizesHeld).toBe(false);
    expect(l.hides).toBe(false);
    expect(l.count).toBe(9);
    // (Two windows: a 🔒 one is whole, with 🔒 after its name.)
    expect(row(l, 'ring')).toMatchObject({ label: 'Ring', locked: true, kind: 'unique' });
    expect(row(l, 'tix')).not.toHaveProperty('locked');
  });

  it('a group with nothing in it is left out', () => {
    const { game, session, f } = setup();
    game.statFields = [f.tix, f.hp];
    expect(kinds(bankList(game, session, HOST_VIEWER))).toEqual(['Counts: 🎟 Tickets, HP']);
  });
});

describe('who holds what', () => {
  it('a one of a kind: its holder, “not held”, or “(out)” for one taken out of the game', () => {
    const { game, session, f } = setup();
    setStat(session, 'b', f.mario, 1);
    let l = bankList(game, session, HOST_VIEWER);
    expect(bankAfter(row(l, 'mario'))).toBe('· Bob');
    expect(bankAfter(row(l, 'luigi'))).toBe('· not held');
    expect(bankHolders(row(l, 'mario'))).toBe('Bob');
    removePlayer(session, 'b', game);
    l = bankList(game, session, HOST_VIEWER);
    expect(bankAfter(row(l, 'mario'))).toBe('· Bob (out)');
    expect(row(l, 'mario')).toMatchObject({ holders: [{ id: 'b', name: 'Bob', n: 1, out: true }], held: 0 });
  });

  it('a count: how many the players in the game hold, not those taken out of it', () => {
    const { game, session, f } = setup();
    setStat(session, 'a', f.tix, 3);
    setStat(session, 'c', f.tix, 1);
    setStat(session, 'b', f.tix, 2);
    removePlayer(session, 'b', game);
    const r = row(bankList(game, session, HOST_VIEWER), 'tix');
    expect(bankAfter(r)).toBe('· 4 held');
    expect(bankHolders(r)).toBe('Ann 3, Cy 1, Bob (out) 2');
    expect(r).toMatchObject({ max: 5, kind: 'count' });
    // (None held: nothing after its name.)
    expect(bankAfter(row(bankList(game, session, HOST_VIEWER), 'potion'))).toBe('');
  });

  it('a token made up tonight is listed with what it’s held', () => {
    const { game, session } = setup();
    const m = makeUpToken(session, 'Sticker');
    setStat(session, 'a', m, 2);
    const r = row(bankList(game, session, HOST_VIEWER), m.id);
    expect(r).toMatchObject({ label: 'Sticker', kind: 'madeUp', held: 2 });
  });
});

describe('one window: a 🔒 token says nothing', () => {
  it('in panel eyes a 🔒 row has no kind, holder, count or max, and every 🔒 row looks the same', () => {
    const { game, session, f } = setup();
    setStat(session, 'a', f.ring, 1);
    setStat(session, 'b', f.amulet, 4);
    const l = bankList(game, session, PANEL_VIEWER);
    const locked = l.groups.find((g) => g.kind === 'locked')!;
    expect(locked.heading).toBe('🔒 Kept off stream');
    expect(locked.rows).toEqual([
      { masked: true, id: 'ring', label: '🔒 Token 1' },
      { masked: true, id: 'amulet', label: '🔒 Token 2' },
    ]);
    expect(JSON.stringify(l)).not.toMatch(/Ring|Amulet/);
    expect(bankAfter(locked.rows[0])).toBe('');
    expect(bankHolders(locked.rows[1])).toBe('');
    expect(l.hides).toBe(true);
  });

  it('with 🫣 Peek they are whole, where they stood', () => {
    const { game, session, f } = setup();
    setStat(session, 'a', f.ring, 1);
    const l = bankList(game, session, PANEL_VIEWER, { peek: true });
    const locked = l.groups.find((g) => g.kind === 'locked')!;
    expect(locked.rows.map((r) => r.label)).toEqual(['Ring', 'Amulet']);
    expect(row(l, 'ring')).toMatchObject({ kind: 'unique', locked: true, holders: [{ id: 'a', name: 'Ann', n: 1 }] });
    expect(l.hides).toBe(true);
  });

  it('Find never matches a masked token’s real name, only its “🔒 Token N”', () => {
    const { game, session } = setup();
    const rows = bankList(game, session, PANEL_VIEWER).groups.flatMap((g) => g.rows);
    expect(bankFind(rows, 'ring')).toEqual([]);
    expect(bankFind(rows, 'token 1').map((r) => r.id)).toEqual(['ring']);
    expect(bankFind(rows, 'TICK').map((r) => r.id)).toEqual(['tix']);
    expect(bankFind(rows, '  ').length).toBe(rows.length);
  });
});

describe('one window: a prize viewers haven’t seen', () => {
  it('is held back, only “prizes not out yet”; 🫣 Peek lists it; two windows list it', () => {
    const { game, session } = setup();
    const l = bankList(game, session, PANEL_VIEWER);
    expect(row(l, 'star')).toBeUndefined();
    expect(l.prizesHeld).toBe(true);
    expect(JSON.stringify(l)).not.toContain('Star');
    const peek = bankList(game, session, PANEL_VIEWER, { peek: true });
    expect(peek.prizesHeld).toBe(false);
    expect(peek.groups.at(-1)).toMatchObject({ kind: 'prizes', rows: [{ id: 'star', label: 'Star' }] });
    expect(row(bankList(game, session, HOST_VIEWER), 'star')).toMatchObject({ kind: 'unique' });
  });

  it('once someone holds it, it is listed like any other', () => {
    const { game, session, f } = setup();
    setStat(session, 'c', f.star, 1);
    const l = bankList(game, session, PANEL_VIEWER);
    expect(l.prizesHeld).toBe(false);
    expect(bankAfter(row(l, 'star'))).toBe('· Cy');
  });
});
