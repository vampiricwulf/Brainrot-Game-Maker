// The turn of a player in a zone (HOST-UX-SPEC 3.4): whether its own roll was made this turn, by the blue button, D or
// its button in the turn box's zone row. The panel's memory (never saved: a reload offers the roll again).
import { turnKey } from '../../lib/boardgame';
import type { BoardGameState } from '../../lib/model';

/** The turn (turnKey) whose zone roll was made. */
export const zoneTurn = $state({ rolled: '' });

/** The zone's roll was made on this turn. */
export const zoneRolled = (round: number, bs: BoardGameState): boolean => zoneTurn.rolled === turnKey(round, bs);

/** Mark the zone's roll made on this turn. */
export const markZoneRolled = (round: number, bs: BoardGameState): void => void (zoneTurn.rolled = turnKey(round, bs));
