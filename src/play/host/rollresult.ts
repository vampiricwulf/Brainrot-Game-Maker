// A 🎲 Roll dice button's results in a show (HOST-UX-SPEC 3.4): once the dice land, the row its total falls in is the
// blue button's ("▶ 5 or more: Send to Bonus"), run as one step for whoever the roll was for, the dice put away; the
// board game's stage says what came of it ("Ann rolled 5: escape"; no row: "Ann rolled 3").
import { needsPlayers, panelWords, runAction, stepWords, type RunContext } from '../../lib/actions';
import type { Live, Overlay } from '../../lib/live';
import { logged } from '../../lib/toolset';
import { nameList, playerName } from '../../lib/session';
import { resultFor, type Game, type RollResult, type Session, type Who } from '../../lib/model';
import { currentPlayer } from '../../lib/boardgame';
import { boardNow, cutSaid, selfRuns } from '../boardgame/bgops';
import { rpgNow } from '../rpg/hostops';
import { offersIn } from './offered.svelte';

/** The totals a row is for, in words: "5 or more", "6", "2 or less", "3 to 4" (neither end: "any total"). */
export function resultHead(r: Pick<RollResult, 'min' | 'max'>): string {
  const { min, max } = r;
  if (min !== undefined && max !== undefined) return min === max ? String(min) : `${min} to ${max}`;
  if (min !== undefined) return `${min} or more`;
  if (max !== undefined) return `${max} or less`;
  return 'any total';
}

/**
 * A button's words as the panel may say them (`hush`: one window, and the stage's line); in a board round being played,
 * a secret space not shown yet is “? (secret)”, by the board's state (as the space's own line says it).
 */
function rowWords(game: Game, session: Session, a: RollResult['actions'][number], hush: boolean, teams: boolean): string {
  const { seen } = boardNow(game, session);
  return hush && seen ? stepWords(game, a, undefined, teams, seen, session) : panelWords(game, session, a, hush, teams);
}

/** What a row does, as the panel may say it (`hush`: one window): its words, else its buttons' ("Send to Bonus"). */
export function resultWords(game: Game, session: Session, r: RollResult, hush: boolean, teams = false): string {
  return r.label?.trim() || r.actions.map((a) => rowWords(game, session, a, hush, teams)).join(', ') || 'nothing';
}

/** The dice up with results, landed or not, and the row their total falls in (none: `row` undefined). */
export function rollRow(o: Overlay | null | undefined): { o: Extract<Overlay, { kind: 'dice' }>; total: number; row: RollResult | undefined } | null {
  if (o?.kind !== 'dice' || !o.results?.length || !o.roll) return null;
  return { o, total: o.roll.total, row: resultFor(o.results, o.roll.total) };
}

/** Its row runs by itself in a round whose spaces act by themselves: every button in it needs no judgment (selfRuns). */
export const rowSelfRuns = (game: Game, row: RollResult): boolean => row.actions.every((a) => selfRuns(a, game));

/** Where it runs: who for, the board and world as the round has them, the words' masks. */
export interface ResultWhere {
  game: Game;
  session: Session;
  live: Live;
  selected: string[];
  teams: boolean;
  /** An audience window is open (none: the panel is on stream, the words masked). */
  dual: boolean;
}

/**
 * The dice's row run (HOST-UX-SPEC 3.4): the dice go first (what the row puts up stays), then its buttons, one step,
 * for whoever the roll was for (else whose turn it is), and the stage's line says what came of it. No row: the dice go
 * and the line says the roll. Returns what to tell the host (null: no dice with results up).
 */
export function runRollResult(w: ResultWhere): string | null {
  const { game, session, live, selected, teams, dual } = w;
  const r = rollRow(live.overlay);
  if (!r) return null;
  const { o, total, row } = r;
  const { round, bs } = boardNow(game, session);
  const turn = bs ? currentPlayer(bs) : undefined;
  const who = o.tagged?.length ? [...o.tagged] : turn ? [turn] : [];
  // (A button for "Host picks who" or the selected players, and nobody it could go to: the dice stay up, so a player
  // picked and the same press runs it for them, HOST-UX-SPEC 4.3. The selected players' is for those picked only,
  // whoever the roll was for; "Host picks who" goes to whoever the roll was for, else those picked.)
  const nobodyFor = (a: RollResult['actions'][number]) => {
    const w = (a as { who?: Who }).who ?? 'ask';
    if (!needsPlayers(a, game)) return false;
    return w === 'selected' ? !selected.length : w === 'ask' && !who.length && !selected.length;
  };
  if (row?.actions.some(nobodyFor)) return 'Pick who it’s for first (1–9), then press again';
  live.overlay = null;
  const names = nameList(who.map((id) => playerName(session, id)));
  const say = (text: string) => {
    if (!bs) return;
    if (bs.last) bs.last.said = cutSaid(text);
    else bs.said = cutSaid(text);
  };
  const rolled = names ? `${names} rolled ${total}` : `Rolled ${total}`;
  if (!row) {
    say(rolled);
    return `${o.name}: ${total}, no result`;
  }
  const { world, st } = rpgNow(game, session);
  const ctx: RunContext = {
    game,
    session,
    live,
    world,
    st,
    ...(round && bs ? { board: round, bs } : {}),
    selected,
    chosen: who,
    teams,
    hide: !dual,
    ...offersIn(session, round ? 'land' : undefined, bs),
  };
  const head = `${o.name} → ${resultHead(row)}`;
  const [text, quiet] = [false, true].map((h) => `${head}: ${resultWords(game, session, row, h, teams)}`);
  let said: string[] = [];
  logged(
    session,
    text,
    () => {
      // (A one of a kind someone else holds isn't given, "Ann has Crown: not given": the line leaves it out, as a
      // space's does; nothing left, it says the roll.)
      const given: RollResult['actions'] = [];
      said = row.actions.map((a) => {
        const r = runAction(ctx, a, `${head}: ${panelWords(game, session, a, false, teams)}`, `${head}: ${rowWords(game, session, a, true, teams)}`);
        if (!r || !r.split(' · ').every((part) => part.endsWith(': not given'))) given.push(a);
        return r;
      });
      if (!given.length && row.actions.length) say(rolled);
      else say(`${rolled}: ${resultWords(game, session, given.length === row.actions.length ? row : { ...row, actions: given }, true, teams)}`);
    },
    undefined,
    quiet === text ? undefined : quiet,
  );
  return said.filter(Boolean).join(' · ') || (dual ? text : quiet);
}
