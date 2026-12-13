// When Shared Lists asks GitHub whether a newer version is out, and what it does about one: at start-up and then
// every hour (ⓘ About's box turns both off), and when ⓘ About is asked. Which release is offered is update.ts's (plain,
// tested); this is the state the page shows, and the desktop app's side (it updates itself in place, src-tauri's
// update.rs). Brainrot's src/lib/update.svelte.ts works the same way.
import { isNewer } from '../../../../src/shared/semver';
import { inTauri } from './net';
import { askGitHub, KEYS, lastHeard, networkError, offerKey, offers, type Found, type Release, type Store } from './update';

/** The page's storage, never throwing (storage can be off). The setting and Not now are kept here, not in the comparison. */
const store: Store & { removeItem(key: string): void } = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage off: kept until the page closes.
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // (As above.)
    }
  },
};

/** The page's own fetch (called as a function of the window, which some browsers insist on). */
const pageFetch = ((input, init) => fetch(input, init)) as typeof fetch;

export const update = $state<{
  status: 'idle' | 'checking' | 'current' | 'available' | 'failed' | 'installing';
  found: Found | null;
  /** The last check's failure, worded. */
  error: string;
  /** Why ⬆ Update failed: said in the notice and ⓘ About until the next try. */
  failed: string;
  /** The offerKey (update.ts) that Not now put away. */
  skipped: string;
  /** When GitHub last answered (ms; 0: not yet), shown in ⓘ About. */
  checkedAt: number;
  /** The version the desktop app already put in place (only the restart into it is left). */
  installed: string;
  /** The page: the version whose download was just opened (ⓘ About says what to do with it). */
  downloading: string;
  /** The offerKey the live region last spoke for. */
  said: string;
  /** Found by the hourly check: ⓘ About shows it at once, the notice waits for the hands to be still. */
  held: Found | null;
  /** The setting: it checks on its own (when it starts, then every hour). */
  auto: boolean;
}>({
  status: 'idle',
  found: null,
  error: '',
  failed: '',
  skipped: store.getItem(KEYS.skip) ?? '',
  checkedAt: 0,
  installed: '',
  downloading: '',
  said: '',
  held: null,
  auto: store.getItem(KEYS.off) !== 'off',
});

function settle(f: Found | null): void {
  update.found = f;
  update.status = offers(f, __APP_VERSION__) ? 'available' : 'current';
}

const busy = () => update.status === 'checking' || update.status === 'installing';

/** Only published releases check on their own (a test can turn it on with the "sl.updateCheck" storage key). */
export function checksOnItsOwn(): boolean {
  return update.auto && (__RELEASE__ || store.getItem(KEYS.test) === 'on');
}

/** A version is offered (shown in the notice unless put away; ⓘ About has it either way). */
export const offered = (): boolean => update.status === 'available' || update.status === 'installing';

/**
 * Asks GitHub, at start-up and when ⓘ About's button is pressed (`manual`). When GitHub can't be reached, the start-up
 * check goes by what it heard last; ⓘ About says so.
 */
export async function checkForUpdate(manual = false): Promise<void> {
  if (busy()) return;
  if (!manual && !checksOnItsOwn()) return;
  // A version already put in place, waiting for its restart, stays the one offered: ⟳ Restart stays (an ⬆ Update to a
  // newer one couldn't replace the program file before that restart).
  const pending = update.installed && update.found?.latest?.version === update.installed ? update.found : null;
  // (What was held for a still moment is known: this check goes on from it, and has the last word.)
  if (update.held) settle(takeHeld());
  update.status = 'checking';
  update.error = '';
  lastAsked = Date.now();
  try {
    const now = Date.now();
    const f = await askGitHub(pageFetch, store, __APP_VERSION__, now);
    update.checkedAt = now;
    settle(pending ?? f);
  } catch (err) {
    update.error = networkError(err);
    const heard = manual ? null : lastHeard(store);
    if (heard) {
      update.checkedAt = heard.at;
      settle(pending ?? heard.found);
    } else if (offers(update.found, __APP_VERSION__)) {
      // A newer version is still known from before: its notice stays (ⓘ About says the check failed).
      update.status = 'available';
    } else update.status = 'failed';
  }
}

/** How often an open copy asks again. */
export const RECHECK_MS = 60 * 60 * 1000;
/** When GitHub was last asked (ms; 0: not yet), by any check. */
let lastAsked = 0;
let rechecking = false;

/** An update is under way for this offer (its download open, or the new .exe in place, waiting for the restart). */
function underWay(f: Found): boolean {
  const v = f.latest?.version;
  return !!v && (update.downloading === v || update.installed === v);
}

/**
 * While the page is open, ask GitHub again every hour, quietly: nothing on screen changes while it asks, and a check
 * that fails changes nothing either. Only a new offer (a release that changed Shared Lists since the one offered)
 * brings up the notice, and not at once: it waits until the hands are still (holdUntilStill), so the notice never moves
 * the page under someone's click. It looks every minute whether an hour has gone by since the last check, so a
 * computer back from sleep asks within a minute. Started once.
 */
export function recheckHourly(): void {
  if (rechecking) return;
  rechecking = true;
  watchHands();
  setInterval(() => {
    if (Date.now() - lastAsked < RECHECK_MS || busy() || !checksOnItsOwn()) return;
    const now = (lastAsked = Date.now());
    askGitHub(pageFetch, store, __APP_VERSION__, now).then(
      (f) => {
        // (A check from ⓘ About, or an ⬆ Update, started meanwhile has the last word.)
        if (busy()) return;
        update.error = '';
        update.checkedAt = now;
        const shown = update.status === 'available' ? update.found : null;
        if (shown && underWay(shown)) return;
        if (!offers(f, __APP_VERSION__)) {
          // Nothing offered: this can only put a notice away.
          takeHeld();
          return settle(f);
        }
        const known = update.held ?? shown;
        if (!known) return holdUntilStill(f);
        const key = offerKey(f);
        if (key === offerKey(known)) {
          // The same offer, with a newer release on top that changed Brainrot only: the version shown changes in place
          // (a notice put away stays away).
          if (update.held) update.held = f;
          else settle(f);
        } else if (isNewer(key, offerKey(known))) holdUntilStill(f);
        // (An older offer than the one known: nothing changes.)
      },
      () => {},
    );
  }, 60 * 1000);
}

/** How long without a key, a click or the wheel counts as still. */
export const STILL_MS = 4000;
let stillTimer: ReturnType<typeof setTimeout> | undefined;
/** A pointer is down, or something is being dragged: never still, however long it lasts. */
let pointerDown = false;
let dragging = false;

/**
 * Keep an offer the hourly check found until the page has been still for a few seconds: the notice is a row under the
 * header, and coming up it pushes the charts down, so it mustn't under a click. (The start-up check's shows at once.)
 */
function holdUntilStill(f: Found): void {
  const first = !update.held;
  update.held = f;
  if (first) waitAgain();
}

/** Follows the keys, the pointer, the wheel and drags from the start, on capture. */
function watchHands(): void {
  const down = (): void => {
    pointerDown = true;
    clearTimeout(stillTimer);
  };
  const up = (): void => {
    pointerDown = false;
    waitAgain();
  };
  // A release that never reaches the page (a native menu takes it, the window loses focus while a button is held) is
  // over once the page can tell.
  const lost = (): void => {
    pointerDown = dragging = false;
    waitAgain();
  };
  addEventListener('pointerdown', down, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
  addEventListener('pointermove', (e) => e.buttons === 0 && (pointerDown || dragging) && lost(), true);
  addEventListener('contextmenu', lost, true);
  // (Not on capture: an element's blur would come too.)
  addEventListener('blur', lost);
  addEventListener('dragstart', () => ((dragging = true), clearTimeout(stillTimer)), true);
  addEventListener('dragend', () => ((dragging = false), waitAgain()), true);
  addEventListener('keydown', waitAgain, true);
  addEventListener('wheel', waitAgain, { capture: true, passive: true });
}

/** (While an offer is held: the still moment starts again from now.) */
function waitAgain(): void {
  clearTimeout(stillTimer);
  if (update.held && !pointerDown && !dragging) stillTimer = setTimeout(still, STILL_MS);
}

function takeHeld(): Found | null {
  const f = update.held;
  update.held = null;
  clearTimeout(stillTimer);
  return f;
}

/** The page has been still: the held offer shows. It waits on while an update is under way, until the next still moment. */
function still(): void {
  if (!update.held || pointerDown || dragging || busy()) return;
  const shown = update.status === 'available' ? update.found : null;
  if (shown && underWay(shown)) return;
  settle(takeHeld());
}

/** ⓘ About acts on the held offer (⬆ Update, ⬇ Download): it's the one known from now on, and the notice names it. */
export function settleHeld(release: Release): void {
  if (update.held?.latest?.version === release.version) settle(takeHeld());
}

/** Not now: the notice is put away until a release changes Shared Lists again (`key` is the offer's offerKey). */
export function skipVersion(key: string): void {
  update.skipped = key;
  store.setItem(KEYS.skip, key);
}

/** The notice's ✕ Not now: puts away the offer shown (by its offerKey, so a release on top that changed Brainrot only keeps it away). */
export function notNow(): void {
  skipVersion(offerKey(update.found));
}

/** The notice under the header shows: a version is offered, and Not now didn't put its offer away. */
export function noticeShown(): boolean {
  return offered() && offerKey(update.found) !== update.skipped;
}

/** ⓘ About's box: check on its own (at start-up and every hour), or only when asked. */
export function setAuto(on: boolean): void {
  update.auto = on;
  if (on) store.removeItem(KEYS.off);
  else store.setItem(KEYS.off, 'off');
  if (on) void checkForUpdate();
}

// The desktop app's side (src-tauri's update.rs), loaded only inside it.

/** This copy can update itself in place: the desktop app, built with the key releases are signed with. */
export async function canSelfUpdate(): Promise<boolean> {
  if (!inTauri()) return false;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<boolean>('can_self_update');
  } catch {
    return false;
  }
}

/** Downloads the new .exe and its signature, checks them and puts the .exe in place. Throws Rust's words when it can't. */
export async function installUpdate(exeUrl: string, signatureUrl: string): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('install_update', { exeUrl, signatureUrl });
}

/** Restarts the app (into the version just put in place). */
export async function restartApp(): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('restart_app');
}
