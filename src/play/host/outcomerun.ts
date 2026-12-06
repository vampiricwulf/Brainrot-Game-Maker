// A wheel slice's or a die face's buttons, run from the tool's box or from the row they wait in under the landing box
// once a ↔ Move put the tool away (MERGES-3-SPEC §B.5): one context and one set of words for both.
import { describeAction, isBoardMove, needsPlayers, panelWords, runAction, targets, type RunContext } from '../../lib/actions';
import type { Live } from '../../lib/live';
import type { Action, Game, Session } from '../../lib/model';
import { clampSteps, walk } from '../../lib/boardgame';
import { boardNow, offBoard } from '../boardgame/bgops';
import { rpgNow } from '../rpg/hostops';
import { offersIn } from './offered.svelte';

/** Where a slice's or a face's button runs. */
export interface OutcomeWhere {
  game: Game;
  session: Session;
  live: Live;
  /** The players the host has selected (1–9, the chips). */
  selected: string[];
  /** Who the spin was for (overlay.ts spinFor): its buttons start with them. */
  chosen: string[];
  /** Each player is a team (the 🎯 wheel is "Pick a team"). */
  teams: boolean;
  /** An audience window is open: with none, the host panel is on stream, so the words are masked (`hide`). */
  dual: boolean;
  /** Where a 🤫 card it offers waits: the tool's box ('tool'), or the landing box ('land') once the tool is away. */
  at: string;
}

/**
 * What it runs with: the RPG round's world, as ever. A board move (↔ Move ±N, ⏭ Skip next turn, 🔁 Roll again) gets the
 * board too, in a board-game round, as a space's button has it (BoardHost): it moves whoever the spin was for, else
 * whoever's turn it is, its landing masked in one window as a space's Move ±N is. Any other button runs without the
 * board, so a stat, token or Score button with Who "the party" is still for the picked players, else everyone.
 */
export function outcomeContext(w: OutcomeWhere, a: Action): RunContext {
  const { game, session, live, selected, chosen, teams, dual } = w;
  const { world, st } = rpgNow(game, session);
  const { round, bs } = isBoardMove(a) ? boardNow(game, session) : {};
  return {
    game,
    session,
    live,
    world,
    st,
    ...(round && bs ? { board: round, bs } : {}),
    selected,
    chosen,
    teams,
    hide: !dual,
    ...offersIn(session, w.at, boardNow(game, session).bs),
  };
}

/**
 * Why the button can't run now, said before anything is put away (null: it can). A ↔ Move for nobody on a space (in a
 * zone) says so, as ▶ Move does, and one that would take nobody anywhere (a dead end: no way on, or nothing behind
 * Start) says "Nowhere to go from here": the wheel stays, for its other buttons.
 */
export function outcomeRefused(w: OutcomeWhere, a: Action): string | null {
  // (A board move for Everyone or Whoever's up needs no tag: the runner finds them itself. In the kept row the tag chips
  // went with the wheel, so it says how to pick.)
  const tagless = isBoardMove(a) && (a.who === 'all' || a.who === 'picker');
  if (!tagless && needsPlayers(a, w.game) && !w.chosen.length && !w.selected.length)
    return w.at === 'land' ? 'Pick who it’s for first (1–9)' : 'Tag who it was for first';
  if (!isBoardMove(a)) return null;
  const ctx = outcomeContext(w, a);
  const { board, bs } = ctx;
  if (!board || !bs) return 'This works only in board-game rounds';
  const who = targets(ctx, a.who ?? 'party');
  if (!who.length) return 'Pick who it’s for first';
  if (a.do !== 'steps') return null;
  const off = who.map((id) => offBoard(w.session, board, bs, id));
  if (off.every(Boolean)) return off[0];
  const steps = clampSteps(Math.round(a.steps) || 0);
  const stuck = (id: string): boolean => {
    const way = walk(board, bs.positions[id]!.space!, steps, undefined, bs.prev?.[id]);
    return !way.path.length && !way.fork;
  };
  return steps !== 0 && who.every((id, i) => off[i] || stuck(id)) ? 'Nowhere to go from here' : null;
}

/**
 * Whether pressing it puts the wheel or dice away first (the owner's answer (b)): a ↔ Move ±N in a board-game round.
 * ⏭ Skip next turn and 🔁 Roll again leave the tool up; outside a board-game round it only says so.
 */
export const movesAway = (w: Pick<OutcomeWhere, 'game' | 'session'>, a: Action): boolean => a.do === 'steps' && !!boardNow(w.game, w.session).bs;

/**
 * Run a slice's or a face's button, logged under what it came to (`from`: "Chance → Back 3"). Its step says it both
 * ways: one window's words never name a 🔒 token, a secret space it lands on, nor a screen the party hasn't stood on. Returns what to tell the host.
 */
export function runOutcome(w: OutcomeWhere, a: Action, from: string): string {
  const why = outcomeRefused(w, a);
  if (why) return why;
  const text = `${from}: ${describeAction(w.game, a, undefined, w.teams)}`;
  const quiet = `${from}: ${panelWords(w.game, w.session, a, true, w.teams)}`;
  return runAction(outcomeContext(w, a), a, text, quiet === text ? undefined : quiet);
}
