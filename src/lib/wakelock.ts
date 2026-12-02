// The screen kept awake while a game is live (the host's play screen, the audience window showing the game), so a
// laptop or the stream's display doesn't dim or sleep mid-game. The browser lets the lock go when the page is hidden; it's
// asked for again when it shows. Where there's no wake lock (an old browser, no https) or it's refused (battery saver),
// the screen may sleep as before. Pure of the page: wakelock.test.ts drives it with a fake one.

/** What a wake lock gives (WakeLockSentinel's part used here). */
export interface WakeSentinel {
  readonly released: boolean;
  release(): Promise<void>;
}
/** The navigator's part used here (navigator.wakeLock, when the browser has it). */
export interface WakeNav {
  wakeLock?: { request(type: 'screen'): Promise<WakeSentinel> };
}
/** The document's part used here. */
export interface WakeDoc {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', f: () => void): void;
  removeEventListener(type: 'visibilitychange', f: () => void): void;
}

/** Keep the screen awake until the function it returns is called (and again each time the page shows). */
export function holdWakeLock(
  nav: WakeNav = typeof navigator === 'undefined' ? {} : (navigator as WakeNav),
  doc: WakeDoc | undefined = typeof document === 'undefined' ? undefined : document,
): () => void {
  let lock: WakeSentinel | null = null;
  let asking = false;
  let stopped = false;
  const ask = async (): Promise<void> => {
    if (stopped || asking || (lock && !lock.released) || !nav.wakeLock || (doc && doc.visibilityState !== 'visible')) return;
    asking = true;
    try {
      const got = await nav.wakeLock.request('screen');
      // (Left meanwhile: let it go at once.)
      if (stopped) void got.release().catch(() => {});
      else lock = got;
    } catch {
      // Not allowed right now (battery saver, no https, the page hidden meanwhile): the screen may sleep.
    } finally {
      asking = false;
    }
  };
  const shown = () => {
    if (doc?.visibilityState === 'visible') void ask();
  };
  doc?.addEventListener('visibilitychange', shown);
  void ask();
  return () => {
    stopped = true;
    doc?.removeEventListener('visibilitychange', shown);
    if (lock && !lock.released) void lock.release().catch(() => {});
    lock = null;
  };
}
