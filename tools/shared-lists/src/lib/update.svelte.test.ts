// The page's update state (update.svelte.ts): the start-up check, the hourly one, the still moment, Not now and the
// setting. GitHub, the storage, the window's listeners and the clock are all faked: nothing here reaches the network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEYS, offerKey } from './update';

type Mod = typeof import('./update.svelte');

// Versions above this copy's (CI stamps the real one into package.json before the tests run).
const MAJOR = Number(__APP_VERSION__.split('.')[0]) + 1;
const v = (n: number) => `${MAJOR}.0.${n}`;

/** A release as GitHub's list gives it: with a Shared Lists line (`ours`), or changing Brainrot only. */
function rel(n: number, ours?: string) {
  return {
    tag_name: `v${v(n)}`,
    html_url: `https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/tag/v${v(n)}`,
    body: ours ? `### Fixed\n- Shared Lists: ${ours} (abcdef0)` : '### Fixed\n- Final: a Brainrot change (abc1234)',
    assets: [],
  };
}

/** What the fake GitHub answers (newest first, as GitHub lists them), or 'offline'. */
let answer: unknown[] | 'offline' = [];
const net = vi.fn(async () => {
  if (answer === 'offline') throw new TypeError('Failed to fetch');
  const body = answer;
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
});
/** The window's listeners watchHands added, by event. */
let hands: Record<string, (e?: unknown) => void> = {};

/** A fresh page: its own module state, over this storage (the test switch on, so it checks on its own). */
async function open(map = new Map<string, string>([[KEYS.test, 'on']])): Promise<{ m: Mod; map: Map<string, string> }> {
  vi.resetModules();
  hands = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, val: string) => void map.set(k, String(val)),
    removeItem: (k: string) => void map.delete(k),
  });
  vi.stubGlobal('addEventListener', (type: string, fn: (e?: unknown) => void) => void (hands[type] = fn));
  vi.stubGlobal('fetch', net);
  return { m: await import('./update.svelte'), map };
}

/** Lets the fake GitHub's answer come through. */
async function settleDown(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}
/** Moves the clock on, the answers coming through. */
async function wait(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await settleDown();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  net.mockClear();
  answer = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the check at start-up and from ⓘ About', () => {
  it('goes by what GitHub said last when it can’t be reached at start-up', async () => {
    answer = [rel(2, 'a fix'), rel(1)];
    const first = await open();
    await first.m.checkForUpdate();
    const heardAt = first.m.update.checkedAt;
    vi.setSystemTime(Date.now() + 86_400_000);
    answer = 'offline';
    const { m } = await open(first.map);
    await m.checkForUpdate();
    expect(m.update.status).toBe('available');
    expect(m.update.found?.latest?.version).toBe(v(2));
    expect(m.update.checkedAt).toBe(heardAt);
    expect(m.update.error).not.toBe('');
  });

  it('a check from ⓘ About that fails keeps a newer version known, and never goes by the last answer', async () => {
    answer = [rel(2, 'a fix')];
    const { m, map } = await open();
    await m.checkForUpdate();
    answer = 'offline';
    await m.checkForUpdate(true);
    expect(m.update.status).toBe('available');
    expect(m.update.found?.latest?.version).toBe(v(2));
    expect(m.update.error).not.toBe('');
    // A new page knows nothing yet: ⓘ About's check says it failed rather than showing what was kept.
    const again = await open(map);
    await again.m.checkForUpdate(true);
    expect(again.m.update.status).toBe('failed');
  });

  it('a check while a version put in place waits for its restart keeps offering that one (⟳ Restart stays)', async () => {
    answer = [rel(2, 'a fix')];
    const { m } = await open();
    await m.checkForUpdate();
    // ⬆ Update put v2 in place; the restart waits (lists were being read).
    m.update.installed = v(2);
    answer = [rel(3, 'another fix'), rel(2, 'a fix')];
    await m.checkForUpdate(true);
    expect(m.update.status).toBe('available');
    expect(m.update.found?.latest?.version).toBe(v(2));
    expect(m.update.checkedAt).toBe(Date.now());
    // The same when it goes by what was heard last (the setting turned on while GitHub can't be reached).
    answer = 'offline';
    await m.checkForUpdate();
    expect(m.update.found?.latest?.version).toBe(v(2));
    // Without one in place, the newer one is offered.
    m.update.installed = '';
    answer = [rel(3, 'another fix'), rel(2, 'a fix')];
    await m.checkForUpdate(true);
    expect(m.update.found?.latest?.version).toBe(v(3));
  });
});

describe('the hourly check', () => {
  /** A page that found v2 at start-up, checking every hour from now. */
  async function offering(): Promise<Mod> {
    answer = [rel(2, 'a fix'), rel(1)];
    const { m } = await open();
    await m.checkForUpdate();
    expect(m.update.found?.latest?.version).toBe(v(2));
    m.recheckHourly();
    return m;
  }

  it('a release on top that changed Brainrot only changes the version shown, in place', async () => {
    const m = await offering();
    answer = [rel(3), rel(2, 'a fix'), rel(1)];
    await wait(m.RECHECK_MS - 60_000);
    expect(net).toHaveBeenCalledTimes(1);
    await wait(60_000);
    expect(net).toHaveBeenCalledTimes(2);
    expect(m.update.found?.latest?.version).toBe(v(3));
    expect(offerKey(m.update.found)).toBe(v(2));
    expect(m.update.held).toBe(null);
  });

  it('a new offer waits until the page has been still for a few seconds, never while a pointer is down', async () => {
    const m = await offering();
    answer = [rel(3, 'another fix'), rel(2, 'a fix'), rel(1)];
    await wait(m.RECHECK_MS);
    expect(m.update.held?.latest?.version).toBe(v(3));
    expect(m.update.found?.latest?.version).toBe(v(2));
    await wait(m.STILL_MS - 100);
    hands.keydown();
    await wait(m.STILL_MS - 100);
    expect(m.update.found?.latest?.version).toBe(v(2));
    hands.pointerdown();
    await wait(m.STILL_MS * 3);
    expect(m.update.found?.latest?.version).toBe(v(2));
    hands.pointerup();
    await wait(m.STILL_MS);
    expect(m.update.found?.latest?.version).toBe(v(3));
    expect(m.update.held).toBe(null);
  });

  it('nothing offered any more puts the notice away', async () => {
    const m = await offering();
    answer = [];
    await wait(m.RECHECK_MS);
    expect(m.update.status).toBe('current');
    expect(m.offered()).toBe(false);
    expect(m.update.held).toBe(null);
  });

  it('an update under way is left as it is', async () => {
    const m = await offering();
    m.update.installed = v(2);
    answer = [rel(3, 'another fix'), rel(2, 'a fix'), rel(1)];
    await wait(m.RECHECK_MS + m.STILL_MS * 2);
    expect(net).toHaveBeenCalledTimes(2);
    expect(m.update.found?.latest?.version).toBe(v(2));
    expect(m.update.held).toBe(null);
  });
});

describe('the setting', () => {
  it('off: nothing asks GitHub on its own; on again: it asks at once', async () => {
    answer = [rel(2, 'a fix')];
    const { m, map } = await open();
    m.setAuto(false);
    expect(map.get(KEYS.off)).toBe('off');
    expect(m.checksOnItsOwn()).toBe(false);
    m.recheckHourly();
    await m.checkForUpdate();
    await wait(m.RECHECK_MS * 3);
    expect(net).not.toHaveBeenCalled();
    // (Kept: a new page starts with it off.)
    expect((await open(map)).m.update.auto).toBe(false);
    m.setAuto(true);
    await settleDown();
    expect(map.has(KEYS.off)).toBe(false);
    expect(net).toHaveBeenCalledTimes(1);
    expect(m.update.status).toBe('available');
  });
});

describe('Not now', () => {
  it('puts the offer away until a release changes Shared Lists again, however many come on top', async () => {
    // The newest release changed Brainrot only: the offer is the one before, with the Shared Lists line.
    answer = [rel(3), rel(2, 'a fix'), rel(1)];
    const { m, map } = await open();
    await m.checkForUpdate();
    m.recheckHourly();
    expect(m.noticeShown()).toBe(true);
    m.notNow();
    expect(m.noticeShown()).toBe(false);
    expect(map.get(KEYS.skip)).toBe(v(2));
    // Another release that changed Brainrot only: still away, and after a reload too.
    answer = [rel(4), rel(3), rel(2, 'a fix'), rel(1)];
    await wait(m.RECHECK_MS);
    expect(m.update.found?.latest?.version).toBe(v(4));
    expect(m.noticeShown()).toBe(false);
    const again = await open(map);
    await again.m.checkForUpdate();
    expect(again.m.offered()).toBe(true);
    expect(again.m.noticeShown()).toBe(false);
    // A new Shared Lists line brings it back (once the page is still).
    answer = [rel(5, 'another fix'), rel(4), rel(3), rel(2, 'a fix'), rel(1)];
    await wait(m.RECHECK_MS + m.STILL_MS);
    expect(m.noticeShown()).toBe(true);
  });
});
