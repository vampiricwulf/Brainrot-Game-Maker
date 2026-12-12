// Who picks the next tile (Forge Phase 1): a board round's picker policy, the seat order, and who picks once a clue
// closes. Pure functions over Game and Session, unit-tested in picker.test.ts; play asks here (nothing else decides).
import type { MenuEntry } from './menustate.svelte';
import { isBoardGame, isRpg, type Game, type Id, type PickerPolicy, type Session } from './model';

/** What "up" means in the round being played: the board's pick (the picker), or a board game's turn. */
export type UpKind = 'pick' | 'turn';

/** A board game's turn while one is played (phase `boardgame`), else the pick: every other round has the game's picker. */
export function upKind(game: Game, session: Pick<Session, 'phase' | 'currentRound'>): UpKind {
  return session.phase === 'boardgame' && isBoardGame(game.rounds[session.currentRound]) ? 'turn' : 'pick';
}

/**
 * Who's up: the one player whose go it is now. In a board game, whose turn it is (its round's turn order); in every
 * other round, the picker. Undefined when nobody is (no picker yet), or they left. One read over the two stores, which
 * stay apart: buttons for "the picker", a wheel's score card, a shop's buyer, the lit plate and the phones' "Your turn!"
 * all go by it.
 */
export function whosUp(game: Game, session: Pick<Session, 'phase' | 'currentRound' | 'players' | 'currentPickerId' | 'boardgames'>): Id | undefined {
  let id: Id | undefined;
  if (upKind(game, session) === 'turn') {
    const bs = session.boardgames?.[game.rounds[session.currentRound]!.id];
    id = bs?.order[bs.turn];
  } else id = session.currentPickerId;
  return id && session.players.some((p) => p.id === id) ? id : undefined;
}

/**
 * Round `roundIdx`'s picker policy: its own (a board's `picker`), else ⚖ Game rules' Who picks next (`settings.picker`),
 * else whoever scores ('award'). Seat order and taking turns are for boards: a round that isn't one (or none) goes by
 * whoever scores under them, as ever.
 */
export function pickerPolicy(game: Game, roundIdx: number): PickerPolicy {
  const r = game.rounds[roundIdx];
  if (r?.mode === 'board' && r.picker) return r.picker;
  const p = game.settings.picker ?? 'award';
  return r?.mode === 'board' || p === 'stay' ? p : 'award';
}

/** Who picks next, in the words on the controls: ⚖ Game rules', ⚖ This round's rules', the ★ picker chip's note. */
export const PICKER_WORDS: Record<PickerPolicy, string> = {
  award: 'Whoever scores picks next',
  stay: 'The picker keeps the pick',
  seat: 'In seat order',
  alternate: 'Whoever scores, else the next seat',
};

/** The seats in turn order: the players (a team is one seat) as they're listed. */
export const turnOrderOf = (session: Pick<Session, 'players'>): Id[] => session.players.map((p) => p.id);

/** The seat after `current` in `order`, wrapping round; the first seat when `current` isn't one (or there's none). */
export function nextInTurn(order: readonly Id[], current: Id | null | undefined): Id | undefined {
  if (!order.length) return undefined;
  const i = current ? order.indexOf(current) : -1;
  return order[(i + 1) % order.length];
}

/** The seat before `current` in `order`, wrapping round; the last seat when `current` isn't one (or there's none). */
export function prevInTurn(order: readonly Id[], current: Id | null | undefined): Id | undefined {
  if (!order.length) return undefined;
  const i = current ? order.indexOf(current) : -1;
  return order[i < 0 ? order.length - 1 : (i - 1 + order.length) % order.length];
}

/** An adventure that takes turns (RpgRound.turns, HOST-UX-SPEC 3.4) is being played: whose turn it is is the picker. */
export function rpgTurns(game: Game, session: Pick<Session, 'phase' | 'currentRound'>): boolean {
  const r = game.rounds[session.currentRound];
  return session.phase === 'rpg' && isRpg(r) && !!r.turns;
}

/**
 * Such an adventure's next turn (with -1, the turn before): the next seat's, from whoever's it is (the first seat when
 * it's nobody's, or theirs who left). Returns whose it is now (undefined: no players).
 */
export function rpgTurn(session: Pick<Session, 'players' | 'currentPickerId'>, delta: 1 | -1 = 1): Id | undefined {
  const order = turnOrderOf(session);
  const now = session.currentPickerId && order.includes(session.currentPickerId) ? session.currentPickerId : null;
  const id = now ? (delta > 0 ? nextInTurn(order, now) : prevInTurn(order, now)) : order[0];
  if (id) session.currentPickerId = id;
  return id;
}

/**
 * A right answer takes the pick in round `roundIdx` ('award', and 'alternate', where the scorer picks). Never in a board
 * game or an adventure that takes turns (RpgRound.turns): its turn is whose go it is, and a hidden pick in a board game
 * would carry into the next board round.
 */
export function awardMovesPicker(game: Game, roundIdx: number): boolean {
  const r = game.rounds[roundIdx];
  if (isBoardGame(r) || (isRpg(r) && r.turns)) return false;
  const p = pickerPolicy(game, roundIdx);
  return p === 'award' || p === 'alternate';
}

/**
 * Who picked the open tile, as one read over the three stores the ★ fills as it opens (each kept where it is): a Daily
 * Double's player, when one is open and names a player still in the game (the host can correct it: "Who picked it?");
 * else a 🤝 partner clue's picker, the same way ("Ann picked it · Change"); else the tile's own note (Session.tilePicker,
 * null: nobody was picking, which counts as an answer; it may name a player who has left since); else, in a save from
 * before the note was kept, the picker now. The close (pickerAfterClose) goes by it, and a tile card's "whoever picked
 * it" (sentcards.ts tileRecipients) too, except that a Daily Double with nobody named gives a card nobody.
 */
export function whoPickedTile(session: Pick<Session, 'players' | 'currentPickerId' | 'tilePicker' | 'dd' | 'partner'>): Id | null | undefined {
  const here = (id: Id | undefined): id is Id => !!id && session.players.some((p) => p.id === id);
  if (here(session.dd?.playerId)) return session.dd.playerId;
  if (here(session.partner?.pickerId)) return session.partner.pickerId;
  return session.tilePicker !== undefined ? session.tilePicker : session.currentPickerId;
}

/**
 * Who picks once the open clue closes (`anyRight`: someone got it right on it). 'seat': the seat after whoever picked
 * this tile (whoPickedTile: a Daily Double's or partner clue's player as the host named them, else the tile's note;
 * nobody: the seat after the picker now, the first seat with none). 'alternate': the scorer picks (the award moved the
 * pick already), and when nobody got it right, the seat after whoever picked it. 'award' and 'stay': the picker now.
 * Whoever picked it as it opened gone (removePlayer passed the pick on to the seat after them): the picker now, so no
 * seat is skipped.
 */
export function pickerAfterClose(
  game: Game,
  session: Pick<Session, 'players' | 'currentRound' | 'currentPickerId' | 'tilePicker' | 'dd' | 'partner'>,
  anyRight: boolean,
): Id | undefined {
  const policy = pickerPolicy(game, session.currentRound);
  if (policy !== 'seat' && !(policy === 'alternate' && !anyRight)) return session.currentPickerId;
  const order = turnOrderOf(session);
  // (Whoever picked it left while it was open: their leaving passed the pick to the seat after them already. The tile's
  // own note, not the read: a Daily Double given to another player since doesn't pass it on a second time.)
  if (session.tilePicker && !order.includes(session.tilePicker)) return session.currentPickerId;
  return nextInTurn(order, whoPickedTile(session) ?? session.currentPickerId);
}

/** Who picks first in round `roundIdx` when its policy says so (the first seat, in a 'seat' round), else nobody yet. */
export function firstPicker(game: Game, session: Pick<Session, 'players'>, roundIdx: number): Id | undefined {
  return pickerPolicy(game, roundIdx) === 'seat' ? turnOrderOf(session)[0] : undefined;
}

/**
 * The host panel's line for the picker and the rule: "Ann picks" (the scorer picks next, as ever), "Ann picks (keeps the
 * pick)", "Ann picks (in seat order: Bob next)", "Ann picks (a right answer takes the pick, else Bob)". Null with no picker.
 */
export function pickerSays(game: Game, session: Pick<Session, 'players' | 'currentRound' | 'currentPickerId'>): string | null {
  const id = session.currentPickerId;
  const name = session.players.find((p) => p.id === id)?.name;
  if (!name) return null;
  const next = session.players.find((p) => p.id === nextInTurn(turnOrderOf(session), id))?.name;
  const policy = pickerPolicy(game, session.currentRound);
  if (policy === 'stay') return `${name} picks (keeps the pick)`;
  if (policy === 'seat') return `${name} picks (in seat order${next && next !== name ? `: ${next} next` : ''})`;
  if (policy === 'alternate') return `${name} picks (a right answer takes the pick${next && next !== name ? `, else ${next}` : ''})`;
  return `${name} picks`;
}

/** What the ★ picker chip's menu does (the host's screen makes each a step). */
export interface PickerMenuHost {
  /** ★ Make them the picker. */
  make: (id: string) => void;
  /** ★ The next seat picks (Shift+P). */
  next: () => void;
  /** ☆ Nobody picks (the picker's own line). Left out: that line is greyed. */
  clear?: () => void;
  /** 🏁 Roll-off: who picks (O), where it can be used now. */
  roll?: () => void;
}

/**
 * The board's ★ picker chip's menu (the status line's "★ Ann picks"): ★ each player to make them the picker (P, their
 * number; the picker's own line clears it, where the host can), ★ Next seat picks (Bob) (Shift+P, in every policy;
 * with nobody picking yet, ★ First seat picks (Ann)), 🏁 Roll-off: who picks (O), and the round's rule as a note.
 */
export function pickerMenu(game: Game, session: Pick<Session, 'players' | 'currentRound' | 'currentPickerId'>, h: PickerMenuHost): MenuEntry[] {
  const next = session.players.find((p) => p.id === nextInTurn(turnOrderOf(session), session.currentPickerId));
  const policy = pickerPolicy(game, session.currentRound);
  const round = game.rounds[session.currentRound];
  const own = round?.mode === 'board' && !!round.picker;
  return [
    { heading: 'Who picks' },
    ...session.players.map((p, i): MenuEntry => {
      const now = p.id === session.currentPickerId;
      // (The picker's own line says what a click on it does: it clears the pick, as their menu's ☆ Clear the picker.)
      return now
        ? {
            label: h.clear ? `★ ${p.name} picks now · ☆ Clear` : `★ ${p.name} picks now`,
            disabled: !h.clear,
            hint: h.clear ? 'Clear the picker: nobody picks until you ★ someone' : undefined,
            onclick: () => h.clear?.(),
          }
        : { label: `★ ${p.name}`, keys: i < 9 ? `P, ${i + 1}` : undefined, hint: `Make ${p.name} the picker`, onclick: () => h.make(p.id) };
    }),
    { sep: true },
    {
      // (Nobody picks yet: there's nobody to pass from, so it starts with the first seat.)
      label: !next ? '★ Next seat picks' : session.currentPickerId ? `★ Next seat picks (${next.name})` : `★ First seat picks (${next.name})`,
      keys: 'Shift+P',
      disabled: !next || next.id === session.currentPickerId,
      hint: session.currentPickerId ? 'The seat after the picker picks (the last one wraps round to the first)' : 'Nobody picks yet: the first seat picks',
      onclick: h.next,
    },
    ...(h.roll ? [{ label: '🏁 Roll-off: who picks', keys: 'O', hint: 'Everyone rolls a die: the highest picks', onclick: h.roll }] : []),
    { sep: true },
    { heading: `Rule: ${PICKER_WORDS[policy].toLowerCase()} (${own ? 'this round' : '⚖ Game rules'})` },
  ];
}
