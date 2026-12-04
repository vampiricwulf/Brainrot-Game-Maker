import { describe, expect, it } from 'vitest';
import type { PlayerTemplate } from '../lib/model';
import { fixedPlayers, keptRoster, ownStartsSet, playerFixes, rosterDiff, setOwnStart } from './roster';

const t = (id: string, extra: object = {}) => ({ id, name: id.toUpperCase(), color: '#111', ...extra });

describe('the game players the pre-game screen keeps', () => {
  it('takes the list’s order, names and colors, keeping stats only the game has', () => {
    const old = [t('a', { stats: { hp: 5 } }), t('b')];
    const next = keptRoster(old, [
      { id: 'b', name: 'Bo', color: '#222' },
      { id: 'a', name: 'Al', color: '#333' },
      { id: 'c', name: 'Cy', color: '#444' },
    ]);
    expect(next).toEqual([
      { id: 'b', name: 'Bo', color: '#222' },
      { id: 'a', name: 'Al', color: '#333', stats: { hp: 5 } },
      { id: 'c', name: 'Cy', color: '#444' },
    ]);
  });

  it('keeps a picture the list has no word on (a rematch from an older copy)', () => {
    const next = keptRoster([t('a', { avatar: 'm1' })], [{ id: 'a', name: 'Al', color: '#111' }]);
    expect(next[0].avatar).toBe('m1');
  });

  it('takes off a picture taken off on the list, and sets a new one', () => {
    const before = [
      { id: 'a', name: 'A', color: '#111', avatar: 'm1' },
      { id: 'b', name: 'B', color: '#111' },
    ];
    const next = keptRoster(
      [t('a', { avatar: 'm1' }), t('b')],
      [
        { id: 'a', name: 'A', color: '#111' },
        { id: 'b', name: 'B', color: '#111', avatar: 'm2' },
      ],
      before,
    );
    expect('avatar' in next[0]).toBe(false);
    expect(next[1].avatar).toBe('m2');
  });

  it('never changes the game’s own copy', () => {
    const old = [t('a', { stats: { hp: 5 } })];
    const next = keptRoster(old, [{ id: 'a', name: 'Al', color: '#111' }]);
    (next[0].stats as Record<string, number>).hp = 9;
    expect((old[0] as { stats?: Record<string, number> }).stats?.hp).toBe(5);
  });
});

describe('a player’s own starting values (± Starting values)', () => {
  it('sets one, takes it away (no stats left: none at all), and leaves a player the game doesn’t keep alone', () => {
    const players: PlayerTemplate[] = [t('a'), t('b', { stats: { hp: 5 } })];
    setOwnStart(players, 'a', 'gold', 4);
    expect(players[0].stats).toEqual({ gold: 4 });
    setOwnStart(players, 'b', 'tags', ['poisoned']);
    expect(players[1].stats).toEqual({ hp: 5, tags: ['poisoned'] });
    setOwnStart(players, 'a', 'gold', undefined);
    expect(players[0]).toEqual(t('a'));
    setOwnStart(players, 'sample', 'gold', 1);
    expect(players).toHaveLength(2);
  });

  it('says whether any player has one of these stats’ own', () => {
    const players: PlayerTemplate[] = [t('a'), t('b', { stats: { hp: 5 } })];
    expect(ownStartsSet(players, [{ id: 'hp' }])).toBe(true);
    expect(ownStartsSet(players, [{ id: 'gold' }])).toBe(false);
    // (A Yes/no at "no" is a value of its own too.)
    expect(ownStartsSet([t('c', { stats: { brave: false } })], [{ id: 'brave' }])).toBe(true);
  });
});

describe('player fixes made during the show', () => {
  it('finds only what changed during the step, for players in both looks', () => {
    const before = [
      { id: 'a', name: 'A', color: '#111' },
      { id: 'b', name: 'B', color: '#111', avatar: 'm1' },
      { id: 'c', name: 'C', color: '#111' },
    ];
    const now = [
      { id: 'b', name: 'B', color: '#111' },
      { id: 'a', name: 'Ann', color: '#111' },
      { id: 'c', name: 'C', color: '#111' },
      { id: 'd', name: 'Dee', color: '#444' },
    ];
    expect(playerFixes(before, now)).toEqual([
      { id: 'b', avatar: null },
      { id: 'a', name: 'Ann' },
    ]);
  });
  it('writes only what was fixed to the game’s own players, in the game’s order, the rest of theirs kept', () => {
    const old: PlayerTemplate[] = [t('a', { stats: { hp: 5 } }), t('b', { avatar: 'm1' }), t('c', { color: '#999' })];
    const next = fixedPlayers(old, [
      { id: 'b', avatar: null, color: '#222' },
      { id: 'a', name: 'Ann', avatar: 'm2' },
      { id: 'd', name: 'Dee' },
    ]);
    expect(next).toEqual([
      { id: 'a', name: 'Ann', color: '#111', avatar: 'm2', stats: { hp: 5 } },
      { id: 'b', name: 'B', color: '#222' },
      { id: 'c', name: 'C', color: '#999' },
    ]);
    expect(old[0]).toEqual(t('a', { stats: { hp: 5 } }));
  });
  it('nothing fixed (or the game has it so already): null, no step', () => {
    expect(fixedPlayers([t('a')], [{ id: 'z', name: 'Zed' }])).toBeNull();
    expect(fixedPlayers([t('a')], [{ id: 'a', name: 'A' }])).toBeNull();
  });
  it('says who keeping tonight’s list adds and leaves out', () => {
    expect(
      rosterDiff(
        [t('a'), t('c')],
        [
          { id: 'a', name: 'Ann' },
          { id: 'd', name: 'Dee' },
        ],
      ),
    ).toEqual({ added: ['Dee'], removed: ['C'] });
    expect(rosterDiff([t('a')], [{ id: 'a', name: 'Ann' }])).toEqual({ added: [], removed: [] });
  });
});
