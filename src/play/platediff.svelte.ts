// What changed on the score plates' thin rows (a token's count), in this window, kept across the plates coming and
// going: the board's plates are gone during a clue, and a count that changes then still says so (at the foot of the
// stage), and doesn't blip again when the board comes back. Built only from what viewers see (plateThings, the stage's
// eyes: never a host-only or holder-only token), so it's safe on stream and on a player's phone. A token the host shows
// on the plates mid-show (👁 Show on the plates) simply appears with its count: no "+3", and nothing on a phone.
import { untrack } from 'svelte';
import type { Pop } from '../lib/live';
import type { Game, Session } from '../lib/model';
import { barFields, plateThings } from '../lib/toolset';
import { revealedOnPlates } from '../lib/visibility';
import { moveWords, plateCounts, plateMoves, type PlateMove } from './flow';

/**
 * One player's plate changed: by chip (`moves`), in words ("🎟 +1", "Mario +1"), when (Date.now(), as a pop's `at`), and
 * an order. (Every chip, the round's headline token too: the plates leave that one out themselves, as their big
 * number counts it up, but the foot of the stage and a phone say it.)
 */
export interface PlateChange {
  playerId: string;
  moves: PlateMove[];
  parts: string[];
  at: number;
  key: number;
}

/** How long a change is kept to join a pop that comes with it (a pop is up 2.2 s). */
export const KEEP_MS = 2600;
/** How long a change says so on its own (no pop with it): the coin blip's time. */
export const BLIP_MS = 1400;
/**
 * A change this long before or after a pop came up is the same step's: it joins that pop. (One later, a purchase while
 * a win's pop is still up, is a step of its own: it never joins the win, which would read as the win's.)
 */
export const SAME_STEP_MS = 600;

/** Whether a change made at `changeAt` is the same step as a pop that came up at `popAt` (an older host's pop: any). */
export const sameStep = (popAt: number | undefined, changeAt: number): boolean => popAt === undefined || Math.abs(changeAt - popAt) <= SAME_STEP_MS;
/** How many of a player's changes are kept for their phone's result. */
const PAST_MAX = 20;

class PlateDiffs {
  /** The changes of the last KEEP_MS, oldest first. */
  recent = $state<PlateChange[]>([]);
  /**
   * Each player's last few changes, however long ago (a phone's result names those that came with it: the same ones
   * whatever changes after).
   */
  #past = new Map<string, PlateChange[]>();
  #last: Record<string, Record<string, number>> = {};
  /** The show's choices of tokens on the plates at the last feed (Session.shown, a copy: it changes in place). */
  #shown: Session['shown'] = undefined;
  /** The tokens and stats on the plates at the last feed (barFields: a new round, or ⚖ changed, can change them). */
  #set: Set<string> | undefined = undefined;
  #key = 0;

  /** The highest key so far: a watcher started now only says what comes after. */
  get key(): number {
    return this.#key;
  }

  /**
   * The plates as they are now (in an effect: it reads what the plates show). A player's first look is only taken
   * down, nothing said. Fed from more than one place in a window, the same plates say nothing new. A token shown on the
   * plates since the last feed (a reveal, or an Undo of a hide), or one the plates carry now that they didn't (a round
   * whose plates show others, or its ⚖ The plates show changed), is taken down as it is, nothing said.
   */
  feed(game: Game, session: Session): void {
    const lists = session.players.map((p) => [p.id, plateThings(game, session, p.id)] as const);
    const shown = session.shown ? { ...session.shown } : undefined;
    const set = new Set(barFields(game, session).map((f) => f.id));
    untrack(() => {
      const revealed = new Set(revealedOnPlates(game, { madeUp: session.madeUp, shown }, this.#shown));
      if (this.#set) for (const id of set) if (!this.#set.has(id)) revealed.add(id);
      this.#shown = shown;
      this.#set = set;
      const now = Date.now();
      const said: PlateChange[] = [];
      for (const [id, list] of lists) {
        const moves = plateMoves(this.#last[id], list).filter((m) => !revealed.has(m.id));
        this.#last[id] = plateCounts(list);
        const parts = moveWords(moves);
        if (!parts.length) continue;
        const c = { playerId: id, moves, parts, at: now, key: ++this.#key };
        this.#past.set(id, [...(this.#past.get(id) ?? []), c].slice(-PAST_MAX));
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

  /**
   * Player `id`'s changes that came with something done at `at` (Date.now()): within SAME_STEP_MS of it, else none.
   * The same whatever changes later.
   */
  near(id: string, at: number): string[] {
    // (Read in an effect, it runs again as a change comes in: one may come just after what it's asked about.)
    void this.recent;
    return moveWords((this.#past.get(id) ?? []).filter((c) => Math.abs(c.at - at) <= SAME_STEP_MS).flatMap((c) => c.moves));
  }

  /**
   * Forget everything: a new game (the pre-game screen, a 🔁 Rematch) starts from its own plates, never diffed against
   * the last game's, which may have the same players. (And the unit tests.)
   */
  reset(): void {
    untrack(() => {
      if (this.recent.length) this.recent = [];
      this.#past.clear();
      this.#last = {};
      this.#shown = undefined;
      this.#set = undefined;
    });
  }
}

/** This window's plate changes. */
export const plateDiffs = new PlateDiffs();

/**
 * What a player's score pop says after its points: the changes this window saw in the same step (popParts), as before;
 * in a window that saw none (one opened or reloaded after the award, the ▭ scores window), the 🎁 reward the host put on
 * it (Pop.moves). (What it saw wins: a change made with it that isn't the reward, or one turned off in 📜 Log while the
 * pop is up, is said as it is.) `skip`: a chip not said (on the plates, the round's headline token).
 */
export function popWords(pop: Pick<Pop, 'playerId' | 'at' | 'moves'>, recent: PlateChange[], skip?: string): string[] {
  if (!pop.playerId) return [];
  const seen = recent.some((c) => c.playerId === pop.playerId && sameStep(pop.at, c.at));
  return seen || !pop.moves ? popParts(pop.playerId, pop.at, recent, skip) : moveWords(pop.moves.filter((m) => m.id !== skip));
}

/**
 * The changes said with a pop that came up at `at` (Date.now(); an older host's pop has none: any kept change), made
 * in the same step (sameStep), each chip by all it moved (a ＋1 then its Ctrl+Z while the pop is up: nothing).
 */
export function popParts(playerId: string, at: number | undefined, recent: PlateChange[], skip?: string): string[] {
  return moveWords(
    recent
      .filter((c) => c.playerId === playerId && sameStep(at, c.at))
      .flatMap((c) => c.moves)
      .filter((m) => m.id !== skip),
  );
}

/**
 * A change's words, less a chip not said there (`skip`: on the plates, the round's headline token, which is their big
 * number, counting up itself).
 */
export function changeWords(c: PlateChange, skip?: string): string[] {
  return skip ? moveWords(c.moves.filter((m) => m.id !== skip)) : c.parts;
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
   * In an effect: what's new shows. `on` false: it's let go by, not shown later either. `popUp(id, at)`: that player
   * has a score pop up here of the same step as a change made at `at` (sameStep), which the change joins (popParts)
   * instead of a blip of its own, then or after the pop.
   */
  watch(on = true, popUp?: (playerId: string, at: number) => boolean): void {
    const list = plateDiffs.recent;
    untrack(() => {
      const all = list.filter((c) => c.key > this.#seen);
      if (!all.length) return;
      this.#seen = Math.max(...all.map((c) => c.key));
      const fresh = on ? all.filter((c) => !popUp?.(c.playerId, c.at)) : [];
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
