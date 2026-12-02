import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPlay,
  debounce,
  loadPlay,
  playUnsure,
  rescuePlay,
  retryWrites,
  roomTeams,
  savePlay,
  unstored,
  watchWrites,
  write,
  type SavedRoom,
} from './persist';
import type { Overlay, TimerState } from './live';
import { newGame, type Session } from './model';

vi.spyOn(console, 'warn').mockImplementation(() => {});

// Storage as IndexedDB holds it, in memory. `io.full`: writes fail as when storage is full; `io.hold`: they wait for it.
const db = vi.hoisted(() => new Map<string, unknown>());
const io = vi.hoisted(() => ({ full: false, hold: null as Promise<void> | null }));
vi.mock('idb-keyval', () => ({
  get: async (k: string) => db.get(k),
  set: async (k: string, v: unknown) => {
    if (io.hold) await io.hold;
    if (io.full) throw new DOMException('Quota exceeded', 'QuotaExceededError');
    db.set(k, v);
  },
  del: async (k: string) => void db.delete(k),
  delMany: async (ks: string[]) => ks.forEach((k) => db.delete(k)),
  getMany: async (ks: string[]) => ks.map((k) => db.get(k)),
  setMany: async (es: [string, unknown][]) => es.forEach(([k, v]) => db.set(k, v)),
  keys: async () => [...db.keys()],
}));

describe('writes while storage is full', () => {
  it('tries failed writes again, and says autosave works only once they all went through', async () => {
    const heard: (string | null)[] = [];
    watchWrites((err) => heard.push(err ? 'failed' : null));
    let full = true;
    const stored: string[] = [];
    const put = (what: string) => async () => {
      if (full) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      stored.push(what);
    };
    expect(await write('media:a', put('a'))).toBe(false);
    expect(await write('editor', put('draft 1'))).toBe(false);
    expect(unstored('media:a') && unstored('editor')).toBe(true);
    // Still full: trying again changes nothing.
    expect(await retryWrites()).toBe(false);
    full = false;
    // A newer write of the draft replaces the failed one; the file is written again too, then all is well.
    expect(await write('editor', put('draft 2'))).toBe(true);
    expect(stored).toEqual(['draft 2', 'a']);
    expect(unstored('media:a') || unstored('editor')).toBe(false);
    expect(heard).toEqual(['failed', 'failed', 'failed', null]);
    // Nothing left to try: nothing to say.
    expect(await retryWrites()).toBe(true);
    expect(heard).toHaveLength(4);
    watchWrites(() => {});
  });

  it('says what failed to be written', async () => {
    const heard: unknown[] = [];
    watchWrites((err, key) => heard.push(err ? key : null));
    expect(await write('media:b', async () => Promise.reject(new Error('full')))).toBe(false);
    expect(await write('media:b', async () => {})).toBe(true);
    expect(heard).toEqual(['media:b', null]);
    watchWrites(() => {});
  });
});

describe('the game in progress cleared while storage is full', () => {
  const game = newGame();
  const session = { gameId: game.id } as unknown as Session;
  afterEach(() => {
    io.full = false;
    io.hold = null;
    db.clear();
  });

  it('its failed write goes with it: no longer waited for, never written back once there is room', async () => {
    io.full = true;
    expect(await savePlay(game, session)).toBe(false);
    expect(unstored('play') && playUnsure()).toBe(true);
    await clearPlay();
    expect(unstored('play') || playUnsure()).toBe(false);
    io.full = false;
    expect(await retryWrites()).toBe(true);
    expect(db.has('playSession')).toBe(false);
  });

  it('with nothing else waiting, a write after it says how writes go now (no "use Save" left up)', async () => {
    const heard: (string | null)[] = [];
    watchWrites((err, key) => heard.push(err ? (key ?? 'failed') : null));
    io.full = true;
    expect(await savePlay(game, session)).toBe(false);
    // Room again by the time it's cleared: the write after it goes through, and says so.
    io.full = false;
    await clearPlay();
    expect(heard).toEqual(['play', null]);
    // Still full when it's cleared: that write is kept and tried again until it goes through.
    heard.length = 0;
    io.full = true;
    expect(await savePlay(game, session)).toBe(false);
    await clearPlay();
    expect(heard).toEqual(['play', 'probe']);
    io.full = false;
    expect(await retryWrites()).toBe(true);
    expect(heard.at(-1)).toBe(null);
    watchWrites(() => {});
  });

  it('a write of it under way as it is cleared, failing then, is not kept to try again', async () => {
    let release = () => {};
    io.hold = new Promise((r) => (release = r));
    const writing = savePlay(game, session);
    // (Under way: the page going away keeps a copy of it, see rescuePlay.)
    expect(playUnsure()).toBe(true);
    io.full = true;
    const cleared = clearPlay();
    release();
    await Promise.all([writing, cleared]);
    expect(unstored('play') || playUnsure()).toBe(false);
  });
});

describe('debounce', () => {
  it('says when a call waits to run', () => {
    vi.useFakeTimers();
    const ran: number[] = [];
    const soon = debounce((n: number) => void ran.push(n), 300);
    expect(soon.pending()).toBe(false);
    soon(1);
    soon(2);
    expect(soon.pending()).toBe(true);
    vi.advanceTimersByTime(300);
    expect(ran).toEqual([2]);
    expect(soon.pending()).toBe(false);
    soon(3);
    soon.flush();
    expect(ran).toEqual([2, 3]);
    expect(soon.pending()).toBe(false);
    vi.useRealTimers();
  });

  it('with a longest wait, a run of calls can’t put it off for ever', () => {
    vi.useFakeTimers();
    const ran: number[] = [];
    const soon = debounce((n: number) => void ran.push(n), 300, 1000);
    for (let n = 1; n <= 8; n++) {
      soon(n);
      vi.advanceTimersByTime(200);
    }
    // (Called every 200 ms from 0 to 1400: it ran at 1000 with the call from 800, then once the calls stopped.)
    expect(ran).toEqual([5]);
    vi.advanceTimersByTime(300);
    expect(ran).toEqual([5, 8]);
    vi.useRealTimers();
  });
});

describe('a buzzer room kept for the next game', () => {
  const room = (teams: boolean, players = 2): SavedRoom => ({
    gameId: 'last',
    remote: { code: 'BCDF', base: 'https://buzz.example' } as SavedRoom['remote'],
    players: [
      { id: 'a', name: 'Sharks', color: '#e6194b', startScore: 0 },
      { id: 'b', name: 'Jets', color: '#56b4e9', startScore: 0 },
    ].slice(0, players),
    screen: 'editor',
    savedAt: 1,
    settings: { ...newGame().settings, buzzer: true, ...(teams ? { buzzTeams: true } : {}) },
  });
  it('keeps the team mode its phones joined with, whichever game is open', () => {
    const next = newGame().settings;
    expect(roomTeams(room(true), next)).toBe(true);
    expect(roomTeams(room(false), { ...next, buzzTeams: true })).toBeUndefined();
  });
  it('with nobody in it (or from an older save), goes by the game', () => {
    const teams = { ...newGame().settings, buzzTeams: true };
    expect(roomTeams(room(false, 0), teams)).toBe(true);
    expect(roomTeams(room(true, 0), newGame().settings)).toBeUndefined();
    expect(roomTeams({ ...room(true), settings: undefined }, teams)).toBe(true);
  });
});

describe('the game in progress as the page goes away', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('a copy written at once comes back when its stored write never finished, and goes once a newer one is stored', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const local = new Map<string, string>();
    /** How long a value localStorage takes (a big game doesn't fit). */
    let room = Infinity;
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (v.length > room) throw new DOMException('Quota exceeded', 'QuotaExceededError');
        local.set(k, v);
      },
      removeItem: (k: string) => void local.delete(k),
    };
    const game = newGame();
    const at = (scores: number[]) => ({ gameId: game.id, scoreLog: scores }) as unknown as Session;
    vi.setSystemTime(1000);
    await savePlay(game, at([300]));
    // A host click, then the page went away before its write: the copy is newer.
    vi.setSystemTime(2000);
    rescuePlay(game, at([300, 500]), true);
    expect(await loadPlay()).toEqual({ game, session: at([300, 500]), savedAt: 2000, cover: true });
    // Too big with its game: the session alone, with the stored game.
    room = 200;
    vi.setSystemTime(3000);
    rescuePlay(game, at([300, 500, 200]));
    expect(await loadPlay()).toEqual({ game, session: at([300, 500, 200]), savedAt: 3000 });
    // Stored since: the copy is gone.
    vi.setSystemTime(4000);
    await savePlay(game, at([300, 500, 200]));
    expect(local.size).toBe(0);
    expect((await loadPlay())?.savedAt).toBe(4000);
    // Discarding the game in progress discards its copy too.
    rescuePlay(game, at([100]));
    await clearPlay();
    expect(await loadPlay()).toBeUndefined();
  });

  it('the tab’s own copy is used when localStorage lost its one, and both go once a newer one is stored', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const fake = () => {
      const m = new Map<string, string>();
      return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    };
    const local = fake();
    const tab = fake();
    Object.assign(globalThis, { localStorage: local, sessionStorage: tab });
    try {
      const game = newGame();
      const at = (scores: number[]) => ({ gameId: game.id, scoreLog: scores }) as unknown as Session;
      vi.setSystemTime(1000);
      await savePlay(game, at([300]));
      vi.setSystemTime(2000);
      rescuePlay(game, at([300, 500]));
      expect(local.m.size + tab.m.size).toBe(2);
      // The reload found no localStorage copy (its write as the page went away never landed): the tab's is used.
      local.m.clear();
      expect(await loadPlay()).toEqual({ game, session: at([300, 500]), savedAt: 2000 });
      // Both copies: the newest one.
      vi.setSystemTime(3000);
      rescuePlay(game, at([300, 500, 200]));
      local.setItem([...local.m.keys()][0], JSON.stringify({ game, session: at([300, 500]), savedAt: 2500 }));
      expect((await loadPlay())?.savedAt).toBe(3000);
      vi.setSystemTime(4000);
      await savePlay(game, at([300, 500, 200]));
      expect(local.m.size + tab.m.size).toBe(0);
      expect((await loadPlay())?.savedAt).toBe(4000);
      await clearPlay();
    } finally {
      delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    }
  });

  it('a wheel or dice on screen is kept with the game in progress, in the stored write and in the copy', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const local = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
      removeItem: (k: string) => void local.delete(k),
    };
    const game = newGame();
    const session = { gameId: game.id, scoreLog: [] } as unknown as Session;
    const dice: Overlay = {
      kind: 'dice',
      nonce: 'n1',
      name: 'd6',
      preset: { id: 'd6', name: 'd6', dice: [], showTotal: true },
      roll: null,
      startedAt: 500,
      duration: 1000,
      mover: true,
    };
    vi.setSystemTime(1000);
    await savePlay(game, session, false, dice);
    expect((await loadPlay())?.overlay).toEqual(dice);
    vi.setSystemTime(2000);
    rescuePlay(game, session, false, { ...dice, nonce: 'n2' });
    expect((await loadPlay())?.overlay).toEqual({ ...dice, nonce: 'n2' });
    // A dice tile's own dice: which tile it is goes with it (closing it after a reload finishes that tile).
    vi.setSystemTime(3000);
    await savePlay(game, session, false, dice, 'q1');
    expect((await loadPlay())?.toolTile).toBe('q1');
    vi.setSystemTime(4000);
    rescuePlay(game, session, false, dice, 'q2');
    expect((await loadPlay())?.toolTile).toBe('q2');
    // (Never without its tool.)
    vi.setSystemTime(5000);
    await savePlay(game, session, false, undefined, 'q1');
    expect((await loadPlay())?.toolTile).toBeUndefined();
    await clearPlay();
  });

  it('the countdown is kept with the game in progress, in the stored write and in the copy', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const local = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
      removeItem: (k: string) => void local.delete(k),
    };
    const game = newGame();
    const session = { gameId: game.id, scoreLog: [] } as unknown as Session;
    const timer: TimerState = { total: 30, startedAt: 500, elapsed: 0, expired: false, start: 30 };
    vi.setSystemTime(1000);
    await savePlay(game, session, false, undefined, undefined, timer);
    expect((await loadPlay())?.timer).toEqual(timer);
    // Written as the page went away (a reload mid-countdown): the copy has it.
    vi.setSystemTime(2000);
    rescuePlay(game, session, true, undefined, undefined, { ...timer, elapsed: 4 });
    expect(await loadPlay()).toEqual({ game, session, savedAt: 2000, cover: true, timer: { ...timer, elapsed: 4 } });
    // None: none kept.
    vi.setSystemTime(3000);
    await savePlay(game, session);
    expect(await loadPlay()).toEqual({ game, session, savedAt: 3000 });
    await clearPlay();
  });

  it('a copy it can’t use is left out (and dropped), never stopping the start', async () => {
    const local = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
      removeItem: (k: string) => void local.delete(k),
    };
    rescuePlay(newGame(), { gameId: 'g1' } as unknown as Session);
    const [key] = local.keys();
    // A stored entry with no game, and a copy of the session alone: there's no game to go with it.
    const stored = { session: { gameId: 'g1' }, savedAt: 1 };
    db.set('playSession', stored);
    for (const copy of [{ session: { gameId: 'g1' }, savedAt: 5 }, { session: 'g1', savedAt: 5 }, { game: 7, session: {}, savedAt: 5 }, 12, 'not a copy']) {
      local.set(key, typeof copy === 'string' ? copy : JSON.stringify(copy));
      expect(await loadPlay()).toEqual(stored);
      expect(local.size).toBe(0);
    }
    db.clear();
  });
});
