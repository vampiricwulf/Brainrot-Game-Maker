// Scores on the stage count to their new value (the plates, the Final's spotlight card), over TICK_MS, rather than jump.
// With the stream's motion reduced (or, on the host's own copy, the computer asking for less) they change at once.
import { untrack } from 'svelte';

/** How long a score takes to count to its new value (ms). */
export const TICK_MS = 700;

/**
 * The number a plate last showed for each key, in this window (`p:<player id>`, a player's big number: the score or the
 * round's headline counter; `g:<counter id>`, a game or opponent counter's plate): a plate drawn again (the board back
 * after a clue, the Final's spotlight card) counts on from it, not from nothing. Not known (a window just opened, a game
 * resumed): it shows the number as it is.
 */
const lastShown = new Map<string, number>();

/** The score shown `t` ms into counting from `from` to `to` (eased out: fast, then settling), a whole number. */
export function tickAt(from: number, to: number, t: number, ms = TICK_MS): number {
  if (t >= ms || from === to) return to;
  const k = Math.max(0, t) / ms;
  return Math.round(from + (to - from) * (1 - (1 - k) ** 3));
}

/**
 * Each player's score as it's shown while it counts. `calm`: show new scores at once. Read with `at`; give it the
 * scores now with `to` (in an effect); `stop` when the plates go.
 */
export class ScoreTicker {
  #shown = $state<Record<string, number>>({});
  #runs = new Map<string, { from: number; to: number; start: number }>();
  #frame = 0;
  #calm: () => boolean;

  constructor(calm: () => boolean) {
    this.#calm = calm;
  }

  /** The score to show for this player now (`score`: theirs as it is; `snap`: as `to`'s). */
  at(id: string, score: number, snap = false): number {
    return this.#shown[id] ?? (snap ? score : (lastShown.get(id) ?? score));
  }

  /**
   * The scores as they are now: each that changed counts to its new value (at once when calm, or `snap`: nothing scored
   * yet in this game, so what a plate showed before is another game's).
   */
  to(scores: Record<string, number>, snap = false): void {
    // (In an effect: it follows the scores, not each frame's count.)
    untrack(() => this.#to(scores, snap));
  }
  #to(scores: Record<string, number>, snap: boolean): void {
    const now = performance.now();
    const calm = snap || this.#calm();
    for (const [id, score] of Object.entries(scores)) {
      const from = this.#shown[id] ?? lastShown.get(id) ?? score;
      const run = this.#runs.get(id);
      if (run?.to === score && !calm) continue;
      if (calm || from === score) {
        this.#runs.delete(id);
        this.#show(id, score);
      } else this.#runs.set(id, { from, to: score, start: now });
    }
    if (this.#runs.size && !this.#frame) this.#frame = requestAnimationFrame(this.#step);
  }

  #show(id: string, n: number): void {
    lastShown.set(id, n);
    if (this.#shown[id] !== n) this.#shown[id] = n;
  }

  #step = (now: number): void => {
    this.#frame = 0;
    for (const [id, r] of this.#runs) {
      const n = tickAt(r.from, r.to, now - r.start);
      this.#show(id, n);
      if (n === r.to && now - r.start >= TICK_MS) this.#runs.delete(id);
    }
    if (this.#runs.size) this.#frame = requestAnimationFrame(this.#step);
  };

  /** The plates are gone: no more frames (where it got to stays the last shown). */
  stop(): void {
    if (this.#frame) cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    // (Gone mid-count: the next plates count on from where this one got to, so the score it was going to is kept.)
    for (const [id, r] of this.#runs) lastShown.set(id, this.#shown[id] ?? r.from);
    this.#runs.clear();
  }
}
