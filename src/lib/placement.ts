// Tiles placed at random on a board, one rule for each kind of them: ⭐ Daily Doubles (session.ts randomizeDailyDoubles)
// and 🤝 partner clues (ops.ts randomizePartnerTiles), for 🔀 Randomize, Start game and Test this round.
import type { BoardRound, Clue } from './model';

/** A tile one may land on, by its place on the board. */
export interface Spot {
  cat: number;
  row: number;
}

/** A kind of tile placed at random: where it may land, which spot is next, and what its tile gets. */
export interface PlacedKind<S extends Spot = Spot> {
  /** The tile is one already. */
  is(clue: Clue): boolean;
  /** One may land on this tile. */
  mayLand(clue: Clue): boolean;
  /** 🔀 Randomize moves this one off: the tile goes back to a standard one. */
  takeOff(round: BoardRound, clue: Clue): void;
  /** A tile it may land on, with what `choose` goes by. */
  spot(cat: number, row: number, clue: Clue, round: BoardRound): S;
  /**
   * The next one's spot, of those still `open` (`perCat`: how many each category has by now), or null when none will do.
   * It asks `rand` once for a spot and not at all for none, so a seeded board stays the same one.
   */
  choose(open: readonly S[], state: { perCat: readonly number[] }, rand: () => number): S | null;
  /** The tile becomes one. */
  give(round: BoardRound, clue: Clue): void;
}

/**
 * Scatter tiles of `kind` over a board until it has `count` of them, or no spot is left. The ones on it stay and count
 * with `keepExisting`; without it they're taken off first. (One on an Empty tile doesn't play, so it never counts.)
 * Returns how many were placed.
 */
export function scatter<S extends Spot>(round: BoardRound, count: number, rand: () => number, kind: PlacedKind<S>, keepExisting: boolean): number {
  let have = 0;
  const perCat = round.categories.map(() => 0);
  round.categories.forEach((c, cat) =>
    c.clues.forEach((cl) => {
      if (!kind.is(cl)) return;
      if (!keepExisting) kind.takeOff(round, cl);
      else if (!cl.empty) {
        have++;
        perCat[cat]++;
      }
    }),
  );
  const open = round.categories.flatMap((c, cat) => c.clues.flatMap((cl, row) => (kind.mayLand(cl) ? [kind.spot(cat, row, cl, round)] : [])));
  let placed = 0;
  while (have + placed < count) {
    const pick = kind.choose(open, { perCat }, rand);
    if (!pick) break;
    open.splice(open.indexOf(pick), 1);
    kind.give(round, round.categories[pick.cat].clues[pick.row]);
    perCat[pick.cat]++;
    placed++;
  }
  return placed;
}
