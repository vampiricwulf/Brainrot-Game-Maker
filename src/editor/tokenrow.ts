// A token's or a stat's row in 💠 Tokens & stats, and the same row in ✎ This token…'s box (TokenRow.svelte,
// docs/HOST-UX-SPEC.md 2.5): who sees it, whether it's on the plates, one of a kind. Each a step of the editor's history.
import { step } from '../lib/history.svelte';
import type { Game, StatField } from '../lib/model';
import { setOwnStart } from '../play/roster';
import { setStatShows, statWhere, type StatShows } from '../lib/visibility';

export type Where = StatField['audience'];

/** A player's token's or stat's "Shows" choices, in its words (who sees it; where is its On the plates tick). */
export const SHOWS: [Where, string][] = [
  ['sheet', 'Everyone'],
  ['holder', '🔒 Only its holder'],
  ['hidden', '🔒 Host only'],
];
/** A game's or an opponent's: one value, no holder of its own. */
export const OWNED_SHOWS: [Where, string][] = [
  ['sheet', 'Everyone'],
  ['hidden', '🔒 Host only'],
];

/** Seen only by its holder or by the host: never on the plates, nor on ± Starting values in one window (on stream). */
export const locked = (f: StatField): boolean => statWhere(f) === 'hidden' || statWhere(f) === 'holder';

export const noun = (f: StatField): 'token' | 'stat' => (f.type === 'number' ? 'token' : 'stat');

/** Who sees it, as its Shows select has it (a game's or an opponent's: everyone, or host only). */
export const whereOf = (f: StatField): Where => (f.owner ? (statWhere(f) === 'hidden' ? 'hidden' : 'sheet') : statWhere(f));

/** Who sees it and whether it's on the plates, as visibility.ts's one choice (it keeps a 🔒 one off the plates). */
function showsOf(where: Where, plates: boolean): StatShows {
  if (where === 'hidden' || where === 'holder') return where;
  return plates ? 'plates' : 'sheet';
}

/** Its "Shows" picked (one step). */
export function setWhere(f: StatField, v: Where): void {
  if (v === whereOf(f)) return;
  const words = (f.owner ? OWNED_SHOWS : SHOWS).find(([k]) => k === v)?.[1] ?? v;
  step(`${noun(f) === 'token' ? 'Token' : 'Stat'} “${f.name}” shows: ${words.replace('🔒 ', '').toLowerCase()}`, () =>
    setStatShows(f, showsOf(v, !!f.onPlates)),
  );
}

/** Its "On the plates" tick (one step). A 🔒 one never goes there: the plates are on stream. */
export function setPlates(f: StatField, on: boolean): void {
  if (on === !!f.onPlates || locked(f)) return;
  step(`${noun(f) === 'token' ? 'Token' : 'Stat'} “${f.name}” ${on ? 'on' : 'off'} the plates`, () => setStatShows(f, showsOf(whereOf(f), on)));
}

/** One of a kind: one in the whole game, so no shop has more than 1 of it in stock (as loading the game makes it). */
export function setUnique(game: Game, f: StatField, on: boolean): void {
  step(on ? `Made “${f.name}” one of a kind` : `Made “${f.name}” a pile of tokens`, () => {
    if (!on) return void delete f.unique;
    f.unique = true;
    for (const s of game.shops ?? []) for (const x of s.stock) if (x.item === f.id && (x.qty === null || x.qty > 1)) x.qty = 1;
    // (It starts with nobody, or the one player first given it in ± Starting values: a Start of 1 would give everyone one.)
    delete f.start;
    let kept = false;
    for (const p of game.players) {
      const v = p.stats?.[f.id];
      if (v === undefined) continue;
      if (!kept && Number(v) >= 1) {
        p.stats![f.id] = 1;
        kept = true;
      } else if (Number(v) !== 0) setOwnStart(game.players, p.id, f.id, undefined);
    }
  });
}
