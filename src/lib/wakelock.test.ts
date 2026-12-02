import { describe, expect, it } from 'vitest';
import { holdWakeLock, type WakeDoc, type WakeNav } from './wakelock';

/** A browser's wake lock and page visibility, to drive by hand. */
function fake({ refuse = false, none = false } = {}) {
  const asked: { released: boolean; release: () => Promise<void> }[] = [];
  let pending: ((s: (typeof asked)[number]) => void)[] = [];
  const sentinel = () => {
    const s = {
      released: false,
      release: async () => {
        s.released = true;
      },
    };
    return s;
  };
  const nav: WakeNav = none
    ? {}
    : {
        wakeLock: {
          request: () =>
            refuse
              ? Promise.reject(new Error('NotAllowedError'))
              : new Promise((ok) => {
                  pending.push((s) => (asked.push(s), ok(s)));
                }),
        },
      };
  const listeners = new Set<() => void>();
  const doc: WakeDoc & { visibilityState: DocumentVisibilityState } = {
    visibilityState: 'visible',
    addEventListener: (_t, f) => void listeners.add(f),
    removeEventListener: (_t, f) => void listeners.delete(f),
  };
  return {
    nav,
    doc,
    asked,
    /** The browser grants what was asked. */
    grant: async () => {
      const now = pending;
      pending = [];
      for (const p of now) p(sentinel());
      await Promise.resolve();
      await Promise.resolve();
    },
    waiting: () => pending.length,
    /** The page hidden (the browser lets the lock go) or shown again. */
    show: (on: boolean) => {
      doc.visibilityState = on ? 'visible' : 'hidden';
      if (!on) for (const s of asked) s.released = true;
      for (const f of listeners) f();
    },
    listening: () => listeners.size,
  };
}

describe('keeping the screen awake while a game is live', () => {
  it('asks for a wake lock, and lets it go when the game is left', async () => {
    const f = fake();
    const stop = holdWakeLock(f.nav, f.doc);
    expect(f.waiting()).toBe(1);
    await f.grant();
    expect(f.asked.length).toBe(1);
    stop();
    expect(f.asked[0].released).toBe(true);
    expect(f.listening()).toBe(0);
  });

  it('asks again when the page is shown after it was hidden (the browser lets the lock go then)', async () => {
    const f = fake();
    const stop = holdWakeLock(f.nav, f.doc);
    await f.grant();
    f.show(false);
    expect(f.waiting()).toBe(0);
    f.show(true);
    expect(f.waiting()).toBe(1);
    await f.grant();
    expect(f.asked.length).toBe(2);
    expect(f.asked[1].released).toBe(false);
    // (Shown again while it holds one: no second ask.)
    f.show(true);
    expect(f.waiting()).toBe(0);
    stop();
    expect(f.asked[1].released).toBe(true);
  });

  it('a lock granted after the game was left goes at once', async () => {
    const f = fake();
    const stop = holdWakeLock(f.nav, f.doc);
    stop();
    await f.grant();
    expect(f.asked[0].released).toBe(true);
  });

  it('a hidden page waits until shown; no wake lock, or one refused, is no error', async () => {
    const f = fake();
    f.doc.visibilityState = 'hidden';
    const stop = holdWakeLock(f.nav, f.doc);
    expect(f.waiting()).toBe(0);
    f.show(true);
    expect(f.waiting()).toBe(1);
    stop();
    expect(() => holdWakeLock(fake({ none: true }).nav, fake().doc)()).not.toThrow();
    const r = fake({ refuse: true });
    const stopR = holdWakeLock(r.nav, r.doc);
    await Promise.resolve();
    await Promise.resolve();
    stopR();
  });
});
