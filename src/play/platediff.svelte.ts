// What changed on the score plates' thin rows (a counter, an item held), in this window, kept across the plates coming
// and going: the board's plates are gone during a clue, and a count that changes then still says so (at the foot of the
// stage), and doesn't blip again when the board comes back. Built only from what viewers see (plateThings, the stage's
// eyes: never a host-only counter or a 🔒 secret item), so it's safe on stream and on a player's phone.
import { untrack } from 'svelte';
import type { Game, Session } from '../lib/model';
import { plateThings } from '../lib/toolset';
import { plateCounts, plateParts } from './flow';

/** One player's plate changed: in words ("🎟 +1", "Mario +1"), when (Date.now(), as a pop's `at`), and an order. */
export interface PlateChange {
  playerId: string;
  parts: string[];
  at: number;
  key: number;
}

/** How long a change is kept to join a pop that comes with it (a pop is up 2.2 s). */
export const KEEP_MS = 2600;
/** How long a change says so on its own (no pop with it): the coin blip's time. */
export const BLIP_MS = 1400;
/** A change this long before a pop (or any time after it came up) is the same step's: it joins that pop. */
export const SAME_STEP_MS = 600;

class PlateDiffs {
  /** The changes of the last KEEP_MS, oldest first. */
  recent = $state<PlateChange[]>([]);
  /** Each player's newest change, however long ago (a phone's result names the one that came with it). */
  #newest = new Map<string, PlateChange>();
  #last: Record<string, Record<string, number>> = {};
  #key = 0;

  /** The highest key so far: a watcher started now only says what comes after. */
  get key(): number {
    return this.#key;
  }

  /**
   * The plates as they are now (in an effect: it reads what the plates show). A player's first look is only taken
   * down, nothing said. Fed from more than one place in a window, the same plates say nothing new.
   */
  feed(game: Game, session: Session): void {
    const lists = session.players.map((p) => [p.id, plateThings(game, session, p.id)] as const);
    untrack(() => {
      const now = Date.now();
      const said: PlateChange[] = [];
      for (const [id, list] of lists) {
        const parts = plateParts(this.#last[id], list);
        this.#last[id] = plateCounts(list);
        if (!parts.length) continue;
        const c = { playerId: id, parts, at: now, key: ++this.#key };
        this.#newest.set(id, c);
        said.push(c);
      }
      if (!said.length) return;
      this.recent = [...this.recent.filter((c) => c.at > now - KEEP_MS), ...said];
      setTimeout(() => {
        const keys = new Set(said.map((c) => c.key));
        if (this.recent.some((c) => keys.has(c.key))) this.recent = this.recent.filter((c) => !keys.has(c.key));
      }, KEEP_MS);
    });
  }

  /** Player `id`'s change that came with something done at `at` (Date.now()): within SAME_STEP_MS of it, else none. */
  near(id: string, at: number): string[] {
    // (Read in an effect, it runs again as a change comes in: one may come just after what it's asked about.)
    void this.recent;
    const c = this.#newest.get(id);
    return c && Math.abs(c.at - at) <= SAME_STEP_MS ? c.parts : [];
  }

  /**
   * Forget everything: a new game (the pre-game screen, a 🔁 Rematch) starts from its own plates, never diffed against
   * the last game's, which may have the same players. (And the unit tests.)
   */
  reset(): void {
    untrack(() => {
      if (this.recent.length) this.recent = [];
      this.#newest.clear();
      this.#last = {};
    });
  }
}

/** This window's plate changes. */
export const plateDiffs = new PlateDiffs();

/** The changes said with a pop that came up at `at` (Date.now(); an older host's pop has none: any kept change). */
export function popParts(playerId: string, at: number | undefined, recent: PlateChange[]): string[] {
  return recent
    .filter((c) => c.playerId === playerId && c.at >= (at ?? 0) - SAME_STEP_MS)
    .flatMap((c) => c.parts)
    .slice(-2);
}

/**
 * The coin blips one place shows (the plates, the foot of the stage): each player's newest change for BLIP_MS, from
 * the time it's made on (none from before: the board coming back doesn't say again what changed during the clue).
 */
export class BlipWatch {
  shown = $state<Record<string, PlateChange>>({});
  #seen = plateDiffs.key;
  #timers = new Set<ReturnType<typeof setTimeout>>();

  /**
   * In an effect: what's new shows. `on` false: it's let go by, not shown later either. `popUp(id)`: that player has a
   * score pop up here, which the change joins (popParts) instead of a blip of its own, then or after the pop.
   */
  watch(on = true, popUp?: (playerId: string) => boolean): void {
    const list = plateDiffs.recent;
    untrack(() => {
      const all = list.filter((c) => c.key > this.#seen);
      if (!all.length) return;
      this.#seen = Math.max(...all.map((c) => c.key));
      const fresh = on ? all.filter((c) => !popUp?.(c.playerId)) : [];
      if (!fresh.length) return;
      this.shown = { ...this.shown, ...Object.fromEntries(fresh.map((c) => [c.playerId, c])) };
      const t = setTimeout(() => {
        this.#timers.delete(t);
        const gone = new Set(fresh.map((c) => c.key));
        if (Object.values(this.shown).some((c) => gone.has(c.key)))
          this.shown = Object.fromEntries(Object.entries(this.shown).filter(([, c]) => !gone.has(c.key)));
      }, BLIP_MS);
      this.#timers.add(t);
    });
  }

  /** Gone: no timers left over. */
  stop(): void {
    for (const t of this.#timers) clearTimeout(t);
    this.#timers.clear();
  }
}
