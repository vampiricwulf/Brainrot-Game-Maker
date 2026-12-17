// The one right-click menu for a player, wherever they show up in the host's window: their avatar or piece, their card
// on the stats strip, their score plate (a token on these two opens its own menu: hostops.ts tokenMenu), their chip or card in the host panel, their button in any box there (who picked
// a partner clue, who found a Daily Double, who gets a 🤫 card or a 🎭 part, the Final's rows…), their chip in the turn
// order. Its heading is their name only (never a card's or a part's). Every change is one undoable step.
// One order everywhere: this moment's verbs for them (✔ Right / ✘ Wrong, who picked it, the partner…, the
// same list for every player, one that doesn't fit them greyed, so what follows starts at the same depth), then ↩ Take
// back their pass while anyone has passed on the open clue (not an undoable step, as their phone's seat lines aren't), a
// line, then
// Select · ★ Make the picker · ✎ Set the score… · ✎ Rename…, the round's extras and the line into their row (👥 Their
// sheet, or 👥 Their row in Players in a game with no tokens or stats), their phone's seat while the room is up, and
// last, in red, ⛔ Kick from phone (a team's ⛔ Kick all) and 🗑 Remove player (both ask first; 👥 Players can restore
// them). A 👥 row's own menu is rosterMenu, below.
import { app, toast } from '../lib/app.svelte';
import { teamsOn } from '../lib/buzz';
import { menuItem, menuOf, type MenuEntry, type MenuItem } from '../lib/menustate.svelte';
import { newId, type Game, type Session, type StatField } from '../lib/model';
import { partnerChoiceLabel, sideMoveLabel, sidesOn } from '../lib/partner';
import { nextInTurn, turnOrderOf } from '../lib/picker';
import { awardOpen, playerName, typedAnswer, wagerTile } from '../lib/session';
import { logged, setPicker, shopSells } from '../lib/toolset';
import { chipShown, heldTokens, liveGame, maskedTokenLabel, spendLabel, tokenCount, tokenFields, tokenHeading } from '../lib/tokens';
import { panelViewer, statSeenBy } from '../lib/visibility';
import { buzzerOn } from '../lib/remote.svelte';
import { boardNow, sendNow, setTurn } from './boardgame/bgops';
import { joinPartyNow, rpgNow, spendNow, splitOff, TOKEN_LINE_HINT, tokenLines, type TokenAskReq } from './rpg/hostops';
import { openShop } from './host/shopops';

/** What the menu needs from the host's screen. */
export interface PlayerMenuHost {
  game: Game;
  session: Session;
  selected: string[];
  /** Select or deselect them (as the 1–9 keys do). */
  toggle: (id: string) => void;
  /** Ask for their new score in the host panel. */
  setScore: (id: string) => void;
  /** Open the full map to send these players somewhere (`label`: who they are, for its buttons). */
  sendTo: (players: string[], label: string) => void;
  /** 👥 Players, open at their row (their tokens and stats under it, in a game that has some). */
  openCard: (id: string) => void;
  /** ✎ Rename…: 👥 Players, open at their row with their name selected to type over. */
  rename?: (id: string) => void;
  /** Teams, while the buzzer room is up: the team's ⛔ Kick all (2 min)… (it asks first). Null: no room. */
  team?: (id: string) => { on: boolean; down: boolean; kickAll: () => void } | null;
  /** ⏭ The next seat picks (Shift+P): offered on the picker's menu, under ☆ Clear the picker. */
  nextPicker?: () => void;
  /**
   * A token menu's question (✎ Set… its new value, how many to give, moving a one-of-a-kind token), asked in the panel's
   * strip (left out: no ✎ Set… lines, and no token's name opens its menu).
   */
  askToken?: (a: TokenAskReq) => void;
  /**
   * ＋ Give a token… (docs/HOST-UX-SPEC.md 2.6, in every game): the 🏦 Bank opened with them picked, or in a game with no
   * token yet its 💠 New token box, "For Bob" (left out: no such line).
   */
  giveToken?: (id: string) => void;
  /**
   * This moment's verbs for them, first in the menu: the boxes' own actions (✔ Right, ★ Ann picked it (PARTNER UP!, a Daily Double),
   * 📤 Send to Bob only…), the same list for every player in a moment (one that doesn't fit them greyed).
   */
  verbs?: (id: string) => MenuEntry[];
  /** While a buzzer room is up: their seat's phone (null: no room). */
  phone?: (id: string) => SeatPhone | null;
  /**
   * Phone buzzers, while someone has passed on the open clue: this player's pass. passed: they passed; why: the room
   * can't take it back now (in words: the line is greyed). Null: nobody has passed (no line).
   */
  pass?: (id: string) => { passed: boolean; why?: string; takeBack: () => void } | null;
  /** 🗑 Remove player… (team… with phone buzzer teams): it asks first, as the 👥 Players window does. */
  remove?: (id: string) => void;
  /**
   * One window (no audience window): the menu is on stream, so its token lines leave out a 🔒 one and its ▶ Spend lines
   * call it "🔒 Token 1". Never a value either way.
   */
  oneWindow?: boolean;
}

/** A player's seat in the buzzer room, for their menu: what their phone can have done now. */
export interface SeatPhone {
  /** The room can't be reached right now: nothing said to it would get there (all three greyed). */
  down?: boolean;
  /** A phone has their seat. */
  on: boolean;
  /** The room can free a seat (its server knows how). */
  canFree: boolean;
  /** Their phone was kicked a moment ago: it can be let back before its 2 minutes are up. */
  letBack: boolean;
  /** 📱 Free seat (new phone): they can tap their name on another phone. */
  free: () => void;
  /** ↩ Let back: the phone kicked off their seat may take it again now. */
  letIn: () => void;
  /** ⛔ Kick from phone: it asks first. */
  kick: () => void;
}

export function playerMenu(h: PlayerMenuHost, id: string): MenuEntry[] {
  const { session } = h;
  const p = session.players.find((x) => x.id === id);
  if (!p) return [];
  const phase = session.phase;
  // (Their number key, as on their chip: the first nine.)
  const n = session.players.indexOf(p) + 1;
  const key = n <= 9 ? String(n) : undefined;
  const pass = h.pass?.(id) ?? null;
  // (Their pass, after the moment's verbs: in every player's menu while anyone has passed, greyed for one it doesn't fit.)
  const verbs: MenuEntry[] = [
    ...(h.verbs?.(id) ?? []),
    ...(pass
      ? [
          {
            label: `↩ Take back ${p.name}’s pass`,
            disabled: !pass.passed || !!pass.why,
            hint: !pass.passed ? `${p.name} hasn’t passed on this clue` : (pass.why ?? 'They can buzz again on this clue (and pass again)'),
            onclick: pass.takeBack,
          },
        ]
      : []),
  ];
  // (Who picks after them: the picker's menu passes the pick on.)
  const next = session.players.find((x) => x.id === nextInTurn(turnOrderOf(session), id));
  // The toolset, in every round: their sheet, their tokens, what they can spend, a shop, their sheet in 👥
  // Players. (A plain game has none of it.)
  const own = phase === 'rpg' || phase === 'boardgame';
  const tools = !!(h.game.statFields?.length || session.madeUp?.length);
  // (Shift+I puts the first selected player's sheet up, else the first player's.)
  const sheetKey = (h.selected[0] ?? session.players[0]?.id) === id ? 'Shift+I' : undefined;
  const extras: MenuEntry[] = [
    ...(own || tools
      ? [{ label: '📺 Show their sheet', keys: sheetKey, onclick: () => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: id }) }]
      : []),
    ...counterItems(h, id),
    ...giveItems(h, id, p.name),
    ...useItems(h, id),
    ...shopItems(h, id, p.name),
    ...(phase === 'rpg' ? rpgItems(h, id, p.name) : phase === 'boardgame' ? boardItems(h, id, key) : []),
    // The line into their row in 👥 Players, in every game: their sheet under it where there is one.
    own || tools
      ? {
          label: THEIR_TOKENS,
          keys: 'I',
          hint: 'In 👥 Players, under their row: give, take, pass to someone, spend, show on the plates',
          onclick: () => h.openCard(id),
        }
      : {
          label: THEIR_ROW,
          keys: 'I',
          hint: 'In 👥 Players: their name, color, phone and score',
          onclick: () => h.openCard(id),
        },
  ];
  const phone = h.phone?.(id) ?? null;
  const team = h.team?.(id) ?? null;
  const noPhone = phone?.down ? 'The buzzer room isn’t reachable right now' : 'No phone has their seat';
  const danger: MenuEntry[] = [
    ...(phone
      ? [
          {
            label: '⛔ Kick from phone (2 min)…',
            danger: true,
            disabled: !phone.on || !!phone.down,
            hint: phone.on && !phone.down ? 'Takes their seat back from their phone, which can’t take it again for 2 minutes (it asks first)' : noPhone,
            onclick: phone.kick,
          },
        ]
      : []),
    ...(team
      ? [
          {
            label: '⛔ Kick all (2 min)…',
            danger: true,
            disabled: !team.on || team.down,
            hint: team.down
              ? 'The buzzer room isn’t reachable right now'
              : team.on
                ? 'Takes everyone off the team: those phones can’t join it again for 2 minutes (it asks first)'
                : 'Nobody is on it',
            onclick: team.kickAll,
          },
        ]
      : []),
    ...(h.remove ? [removeItem(h, id)] : []),
  ];
  return [
    { heading: p.name },
    ...(verbs.length ? [...verbs, { sep: true as const }] : []),
    // (Their number only where it selects: on PARTNER UP! it says who picked it or the partner, in the Final's reveals it
    // spotlights, and those lines show it.)
    {
      label: h.selected.includes(id) ? 'Deselect' : 'Select',
      disabled: !awardOpen(session),
      keys: numberSelects(session) ? key : undefined,
      onclick: () => h.toggle(id),
    },
    ...(phase === 'board' || phase === 'clue'
      ? [
          {
            label: session.currentPickerId === id ? '☆ Clear the picker' : '★ Make the picker',
            keys: key && session.currentPickerId !== id ? `P, ${key}` : undefined,
            onclick: () => setPicker(session, session.currentPickerId === id ? undefined : id),
          },
          ...(h.nextPicker && session.currentPickerId === id && next && next.id !== id
            ? [{ label: `★ Next seat picks (${next.name})`, keys: 'Shift+P', hint: 'The seat after them picks', onclick: h.nextPicker }]
            : []),
        ]
      : []),
    { label: '✎ Set the score…', onclick: () => h.setScore(id) },
    ...(h.rename ? [{ label: '✎ Rename…', hint: 'In 👥 Players, their name ready to type over', onclick: () => h.rename!(id) }] : []),
    ...(extras.length ? [{ sep: true as const }, ...extras] : []),
    ...(phone
      ? [
          { sep: true as const },
          {
            label: '📱 Free seat (new phone)',
            disabled: !phone.on || !phone.canFree || !!phone.down,
            hint: phone.on && !phone.down ? 'They’re on a new phone or browser: free the seat so they can tap their name there. Blocks nobody.' : noPhone,
            onclick: phone.free,
          },
          {
            label: '↩ Let back',
            disabled: !phone.letBack || !!phone.down,
            hint: phone.down
              ? noPhone
              : phone.letBack
                ? 'Let the phone you kicked take this seat again now'
                : 'For a phone kicked off their seat in the last 2 minutes',
            onclick: phone.letIn,
          },
        ]
      : []),
    ...(danger.length ? [{ sep: true as const }, ...danger] : []),
  ];
}

/**
 * 🗑 Remove player… (🗑 Remove team… with phone buzzer teams): removed from this game, as 👥 Players does (their points
 * can be restored there). The last one left can't be: a running game keeps at least one (its turns, parties and
 * scoreboard need someone).
 */
function removeItem(h: PlayerMenuHost, id: string): MenuEntry {
  const team = buzzerOn(h.game.settings) && teamsOn(h.game.settings);
  const noun = team ? 'team' : 'player';
  const last = h.session.players.length <= 1;
  return {
    label: `🗑 Remove ${noun}…`,
    danger: true,
    disabled: last,
    hint: last
      ? `The game needs at least one ${noun}: add another first`
      : `${team ? 'Its' : 'Their'} points leave the standings (it asks first; 👥 ${team ? 'Teams' : 'Players'} can restore ${team ? 'it' : 'them'})`,
    onclick: () => h.remove!(id),
  };
}

// ---------- This moment's verbs (each box's own actions, for one player) ----------

/**
 * A player's number selects them now (as the keys do): not on PARTNER UP!, where it marks who picked it, then the
 * partner, nor on a Daily Double's splash, where it marks who picked it (then types the wager), nor in the Final's
 * reveals, where it spotlights them.
 */
export function numberSelects(session: Pick<Session, 'phase' | 'partner' | 'dd' | 'finalStep' | 'final'>): boolean {
  if (session.phase === 'clue' && (session.partner?.stage === 'pick' || session.dd?.stage === 'splash')) return false;
  return !(session.phase === 'final' && session.finalStep === 'reveal' && session.final);
}

/** Their number key (the first nine), as on their chip. */
const numberOf = (session: Pick<Session, 'players'>, id: string): string | undefined => {
  const n = session.players.findIndex((p) => p.id === id) + 1;
  return n && n <= 9 ? String(n) : undefined;
};

/** A clue's verdict for one player, as their chip's ✔ / ✘ give it (the host panel works it out). */
export interface Verdict {
  /** The pair's words: a clue's ✔ Right / ✘ Wrong, a 🤝 partner clue's ✔ Got it / ✘ Missed, a steal's ✔ Stole it / ✘ Wrong. */
  kind: 'clue' | 'partner' | 'steal';
  /** What's judged, in the hints: a clue (left out) or a question pop-up. */
  what?: 'clue' | 'question' | 'tiebreaker';
  /** What each gives them ("+$400", "−$200", "$0", "+ the wager"); null when this clue isn't theirs to judge. */
  gets: string | null;
  loses: string | null;
  /** Why it isn't theirs (with `gets` null): "Only Ann plays this Daily Double". */
  why?: string;
  /** How they're marked on this clue already (that verdict is greyed, as on their chip; the other one switches it). */
  marked?: boolean;
  /** They're the one selected, so Enter (⏎) and Shift+Enter (⇧⏎) do these. */
  enter?: boolean;
  /** Misses cost nothing: a ✘ takes nothing, and − Deduct no more (✎ Set the score… does). */
  free?: boolean;
  right: () => void;
  wrong: () => void;
}

/** ✔ Right +$400 ⏎ / ✘ Wrong −$400 ⇧⏎ (with their share in a partner clue), greyed where they don't fit `name`. */
export function verdictVerbs(name: string, v: Verdict): MenuEntry[] {
  const [yes, no] = v.kind === 'partner' ? ['✔ Got it', '✘ Missed'] : v.kind === 'steal' ? ['✔ Stole it', '✘ Wrong'] : ['✔ Right', '✘ Wrong'];
  if (v.gets === null || v.loses === null) {
    const hint = v.why ?? `${name} isn’t answering this ${v.what ?? 'clue'}`;
    return [
      { label: yes, disabled: true, hint, onclick: v.right },
      { label: no, disabled: true, hint, onclick: v.wrong },
    ];
  }
  return [
    {
      label: `${yes} ${v.gets}`,
      disabled: v.marked === true,
      ...(v.marked === true
        ? { hint: `${name} is marked right on this ${v.what ?? 'clue'} (＋ Give adds more)` }
        : v.marked === false
          ? { hint: `Changes ${name}’s ✘ to ✔ (the ✘ taken back)` }
          : {}),
      ...(v.enter ? { keys: '⏎' } : {}),
      onclick: v.right,
    },
    {
      label: `${no} ${v.loses}`,
      disabled: v.marked === false,
      ...(v.marked === false
        ? { hint: `${name} is marked wrong on this ${v.what ?? 'clue'} (${v.free ? '✎ Set the score… takes points' : '− Take takes more'})` }
        : v.marked === true
          ? { hint: `Changes ${name}’s ✔ to ✘ (the ✔ taken back)` }
          : {}),
      ...(v.enter ? { keys: '⇧⏎' } : {}),
      onclick: v.wrong,
    },
  ];
}

/**
 * PARTNER UP!: ★ Ann picked it · 🤝 Make Ann the partner (the picker's: 🤝 Ann plays it alone (Solo)), by their number (who picked it first, then the partner), the
 * one that can't be greyed with why. None in any other moment.
 */
export function partnerUpVerbs(
  session: Session,
  id: string,
  a: { picked: (id: string) => void; partner: (id: string) => void; spinning: boolean },
): MenuEntry[] {
  const s = session.partner;
  if (session.phase !== 'clue' || !s || s.stage !== 'pick') return [];
  const name = playerName(session, id);
  const key = numberOf(session, id);
  const picker = s.pickerId;
  // Sides: what their chip would do (onto a side, moved on or left out), never "the partner": the same press.
  if (sidesOn(s)) {
    const no = !picker
      ? 'Who picked it comes first'
      : id === picker
        ? `${name} picked it: they’re on their own side`
        : a.spinning
          ? 'Still spinning: wait for it to land'
          : '';
    return [
      { label: `★ ${name} picked it`, disabled: picker === id, ...(!picker && key ? { keys: key } : {}), onclick: () => a.picked(id) },
      {
        label: `🤝 ${sideMoveLabel(s, id, name, picker ? playerName(session, picker) : '?')}`,
        disabled: !!no,
        ...(no ? { hint: no } : key ? { keys: key } : {}),
        onclick: () => a.partner(id),
      },
    ];
  }
  const why = !picker
    ? 'Who picked it comes first'
    : s.partnerId === id
      ? `${name} is the partner`
      : id === picker && !s.includePicker
        ? `${name} picked it (tick “${name} can be on the wheel” to make it Solo)`
        : a.spinning
          ? 'Still spinning: wait for it to land'
          : '';
  return [
    { label: `★ ${name} picked it`, disabled: picker === id, ...(!picker && key ? { keys: key } : {}), onclick: () => a.picked(id) },
    {
      label: partnerChoiceLabel(name, !!picker && id === picker),
      disabled: !!why,
      ...(why ? { hint: why } : key ? { keys: key } : {}),
      onclick: () => a.partner(id),
    },
  ];
}

/**
 * The Final's reveals: 🔦 Spotlight (their number) · Show answer · Show wager · ✔ Right ⏎ / C · ✘ Wrong ⇧⏎ / X (the keys while
 * they're spotlit). Greyed for one sitting this Final (or 💰 wager tile) out, so their menu keeps the same places.
 */
export function revealVerbs(
  game: Game,
  session: Session,
  id: string,
  a: { spotlight: (id: string) => void; showAnswer: (id: string) => void; showWager: (id: string) => void; judge: (id: string, right: boolean) => void },
): MenuEntry[] {
  const f = session.final;
  if (session.phase !== 'final' || session.finalStep !== 'reveal' || !f) return [];
  const plays = f.order.includes(id);
  const out = plays ? {} : { hint: `${playerName(session, id)} sits out ${wagerTile(session, game) ? 'this tile' : 'this Final'}` };
  const now = f.current === id;
  return [
    // (Their number while it would move the spotlight to them: not once it's on them.)
    { label: '🔦 Spotlight', disabled: !plays || now, ...out, ...(plays && !now ? { keys: numberOf(session, id) } : {}), onclick: () => a.spotlight(id) },
    ...(f.answers ? [{ label: 'Show answer', disabled: !plays || !typedAnswer(f, id) || !!f.answerShown?.[id], ...out, onclick: () => a.showAnswer(id) }] : []),
    { label: 'Show wager', disabled: !plays || !!f.shown[id], ...out, onclick: () => a.showWager(id) },
    { label: '✔ Right', disabled: !plays, ...out, ...(now ? { keys: '⏎ / C' } : {}), onclick: () => a.judge(id, true) },
    { label: '✘ Wrong', disabled: !plays, ...out, ...(now ? { keys: '⇧⏎ / X' } : {}), onclick: () => a.judge(id, false) },
  ];
}

// ---------- The toolset's lines (every round) ----------

/** The player menu's item that opens 👥 Players at their card (I does the same). */
export const THEIR_TOKENS = '👥 Their sheet';
/** A player's menu's line that gives them a token (the 🏦 Bank, or a new one's box), in every game. */
export const GIVE_A_TOKEN = '＋ Give a token…';
/** A player's menu's line into their row in 👥 Players, in a game with no tokens or stats (their sheet's line, else). */
export const THEIR_ROW = '👥 Their row in Players';

/** How many masked ▶ Spend or use lines a player's menu has in one window (the rest are on their card). */
const USE_LINES = 3;

/**
 * Each of their tokens, one line a token (hostops.ts tokenLines, the same lines as their card in 👥 Players and the 🏦
 * Bank's "What Ann holds": docs/HOST-UX-SPEC.md 4.4): "🧪 Potion ×2", its ▶ Spend on the line when spending it does
 * something, the line opening its whole token menu in this one's place (− 1, ＋ 1, ✎ Set…, Wear, Give to…, ⬇ Drop
 * here, 👁, whose questions are asked in the panel's strip). A token held like a thing (a Potion, a Helmet, Mario) only
 * while they hold some; a plain count always, as its plate has it. In one window never a 🔒 one (useItems, below, stand
 * for those). Without a way to ask (no `askToken`) the line keeps − 1 · ＋ 1 instead of its menu.
 */
function counterItems(h: PlayerMenuHost, id: string): MenuEntry[] {
  const { game, session } = h;
  const viewer = panelViewer(!!h.oneWindow);
  const ask = h.askToken;
  const lines = tokenLines(game, session, id, {
    viewer,
    oneWindow: !!h.oneWindow,
    home: 'strip',
    pos: !!rpgNow(game, session).st?.positions[id],
    selected: h.selected,
    ask: (a) => ask?.(a),
  });
  return lines.map((l): MenuEntry => {
    const counts = ask ? [] : l.menu().filter((e): e is MenuItem => 'label' in e && (e.label === '− 1' || e.label === '＋ 1'));
    return {
      row: l.label,
      items: [...(l.spend ? [l.spend] : []), ...counts],
      ...(ask ? { onrow: l.menu, rowHint: TOKEN_LINE_HINT } : {}),
    };
  });
}

/**
 * ＋ Give a token…, after their token lines, in every game: with tokens in the game (tonight's too) the 🏦 Bank with them
 * picked, any token of the game or a new one; with none yet, the 💠 New token box, "For Bob" (HOST-UX-SPEC 2.6).
 */
function giveItems(h: PlayerMenuHost, id: string, name: string): MenuEntry[] {
  const give = h.giveToken;
  if (!give) return [];
  const any = tokenFields(h.game, h.session).length > 0;
  return [
    {
      label: GIVE_A_TOKEN,
      hint: any ? 'Any token of the game, or a new one' : `Make a token and give it to ${name}`,
      onclick: () => give(id),
    },
  ];
}

/** 🛒 Shop for Ann (a game with shops): the shop on the stage, with them buying (one line each with several shops). */
function shopItems(h: PlayerMenuHost, id: string, name: string): MenuEntry[] {
  // (Not one with nothing in stock: it would open empty on stream.)
  const live = liveGame(h.game, h.session);
  const shops = (h.game.shops ?? []).filter((s) => shopSells(live, s));
  return shops.map((s) => ({
    label: shops.length > 1 ? `🛒 Shop for ${name}: ${s.name}` : `🛒 Shop for ${name}`,
    hint: shops.length > 1 ? undefined : s.name,
    onclick: () => openShop(h.game, h.session, s.id, [id]),
  }));
}

/**
 * One window: a 🔒 token has no line of its own in their menu (its name would be on stream), so each reads "▶ Spend or
 * use 🔒 Token 1" (the first few), held or not and whatever it does, as its chip's menu says it. (A token viewers see
 * has its ▶ Spend in the menu its name opens.) None asks first: each is one step Ctrl+Z takes back (spending one they
 * don't have, or one that does nothing, says so in masked words). Outside an RPG round a move or a reveal says it
 * needs one.
 */
function useItems(h: PlayerMenuHost, id: string): MenuEntry[] {
  const { game, session } = h;
  const viewer = panelViewer(!!h.oneWindow);
  const live = liveGame(game, session);
  // (A 🔒 one in one window: whether they hold any, what kind it is and whether spending it does anything never show.
  // ▶ Spending one they don't have says so in masked words. The ones seen first: sort keeps catalog order within each.)
  const masked = (f: StatField) => !statSeenBy(f, viewer, id);
  return heldTokens(game, session)
    .filter(masked)
    .slice(0, USE_LINES)
    .map((f) => ({
      label: `▶ Spend or use ${maskedTokenLabel(live, f, viewer, tokenHeading(f), id)}`,
      onclick: () => {
        const said = spendNow(game, session, id, f.id, { viewer, oneWindow: !!h.oneWindow, selected: h.selected });
        if (said) toast(said, 3000);
      },
    }));
}

// ---------- The round's extras ----------

/** RPG rounds: their avatar, their party, sending them somewhere. With several selected (them among them), all of those move. */
function rpgItems(h: PlayerMenuHost, id: string, name: string): MenuEntry[] {
  const { game, session, selected } = h;
  const { st } = rpgNow(game, session);
  const pos = st?.positions[id];
  if (!st || !pos) return [];
  const group = selected.includes(id) && selected.length > 1 ? selected : [id];
  const them = group.length > 1 ? `the ${group.length} selected` : name;
  const own = st.parties.find((pt) => pt.members.includes(id));
  const ownAlready = !!own && own.members.length === group.length && group.every((m) => own.members.includes(m));
  const say = (text: string | null) => text && toast(text);
  return [
    {
      label: pos.down ? '💫 Gets up' : '💫 Knocked out',
      onclick: () => logged(session, `${name} ${pos.down ? 'gets up' : 'is knocked out'}`, () => (st.positions[id].down = !pos.down)),
    },
    {
      label: pos.hidden ? '🫥 Show their avatar' : '🫥 Hide their avatar',
      onclick: () => logged(session, `${name} ${pos.hidden ? 'shown' : 'hidden'}`, () => (st.positions[id].hidden = !pos.hidden)),
    },
    { sep: true },
    { label: group.length > 1 ? `✂ Split off ${them}` : '✂ Split off (own party)', disabled: ownAlready, onclick: () => say(splitOff(game, session, group)) },
    { label: `📍 Send ${them} to…`, onclick: () => h.sendTo(group, them) },
    ...st.parties
      .filter((pt) => !group.every((m) => pt.members.includes(m)))
      .map((pt) => ({ label: `👥 Join ${pt.name}${group.length > 1 ? ` (${them})` : ''}`, onclick: () => say(joinPartyNow(game, session, group, pt.id)) })),
  ];
}

/** Board-game rounds: their turn (P then their number), sending them to a zone or back to Start. */
function boardItems(h: PlayerMenuHost, id: string, key: string | undefined): MenuEntry[] {
  const { game, session } = h;
  const { round, bs } = boardNow(game, session);
  if (!round || !bs) return [];
  const now = bs.order[bs.turn] === id;
  return [
    { label: '🎲 Make it their turn', disabled: now, keys: key && !now ? `P, ${key}` : undefined, onclick: () => setTurn(game, session, id) },
    ...round.zones.map((z) => ({ label: `🌀 Send to ${z.name}`, onclick: () => sendNow(game, session, [id], { zone: z.id }) })),
    { label: '📍 Send to Start', onclick: () => sendNow(game, session, [id], { space: round.start ?? round.spaces[0]?.id }) },
  ];
}

/** What a 👥 row's menu can do (▶ Play's list of players or teams, and 👥 Players in the game). Left out: not on this list. */
export interface RosterActs {
  rename: () => void;
  color: () => void;
  picture?: () => void;
  /** ± Start score… (before the game only: start scores are tonight's, set before the first clue). */
  startScore?: () => void;
  move: (d: -1 | 1) => void;
  remove: () => void;
  /**
   * While the buzzer room is up: their phone's lines, after the moves, as a player's menu has them. ⛔ Kick from phone
   * (2 min)… and a team's ⛔ Kick all (2 min)… ask first, under the row.
   */
  phone?: RosterPhone;
  /** 🗑 Delete player (before the game: at once, with the note's ↶ Undo), or 🗑 Remove player… (in the game: it asks). */
  removeLabel?: 'delete' | 'remove';
}

/** A 👥 row's phone, for its menu: what can be done to it now (a team's: ⛔ Kick all only). */
export interface RosterPhone {
  /** The room can't be reached: every line greyed. */
  down: boolean;
  /** A phone holds the seat (a team: someone is on it). */
  on: boolean;
  /** The room can free a seat. */
  canFree: boolean;
  /** The phone kicked off the seat in the last 2 minutes can be let back. */
  letBack: boolean;
  free: () => void;
  letIn: () => void;
  /** ⛔ Kick from phone (2 min)…: it asks first. */
  kick: () => void;
  /** Teams: ⛔ Kick all (2 min)… in place of the player's three lines (it asks first). */
  kickAll?: () => void;
}

/** A 👥 row's phone lines: 📱 Free seat (new phone) · ↩ Let back · ⛔ Kick from phone (2 min)…, or a team's ⛔ Kick all. */
function rosterPhone(ph: RosterPhone, noun: 'player' | 'team'): MenuItem[] {
  const noPhone = ph.down ? 'The buzzer room isn’t reachable right now' : noun === 'team' ? 'Nobody is on it' : 'No phone has their seat';
  if (ph.kickAll)
    return [
      {
        label: '⛔ Kick all (2 min)…',
        danger: true,
        disabled: !ph.on || ph.down,
        hint: ph.on && !ph.down ? 'Takes everyone off the team: those phones can’t join it again for 2 minutes (it asks first)' : noPhone,
        onclick: ph.kickAll,
      },
    ];
  return [
    {
      label: '📱 Free seat (new phone)',
      disabled: !ph.on || !ph.canFree || ph.down,
      hint: ph.on && !ph.down ? 'They’re on a new phone or browser: free the seat so they can tap their name there. Blocks nobody.' : noPhone,
      onclick: ph.free,
    },
    {
      label: '↩ Let back',
      disabled: !ph.letBack || ph.down,
      hint: ph.down ? noPhone : ph.letBack ? 'Let the phone you kicked take this seat again now' : 'For a phone kicked off their seat in the last 2 minutes',
      onclick: ph.letIn,
    },
    {
      label: '⛔ Kick from phone (2 min)…',
      danger: true,
      disabled: !ph.on || ph.down,
      hint: ph.on && !ph.down ? 'Takes their seat back from their phone, which can’t take it again for 2 minutes (it asks first)' : noPhone,
      onclick: ph.kick,
    },
  ];
}

/**
 * A 👥 row's menu (▶ Play's, and 👥 Players' in the game), in the editors' one order: what it's set to (its color,
 * picture and, before the game, start score), ✎ Rename, the moves, its phone while the room is up, then 🗑 Delete (before
 * the game) or 🗑 Remove player… (in it: it asks first). `at`: the row's place in `count`; `noun`: "player", or "team"
 * with Teams on.
 */
export function rosterMenu(name: string, at: number, count: number, noun: 'player' | 'team', acts: RosterActs): MenuEntry[] {
  const last = count <= 1;
  return menuOf({
    heading: name,
    verbs: [
      { label: '🎨 Color…', onclick: acts.color },
      ...(acts.picture ? [{ label: '🖼️ Picture…', onclick: acts.picture }] : []),
      ...(acts.startScore ? [{ label: '± Start score…', hint: 'For tonight only', onclick: acts.startScore }] : []),
    ],
    rename: menuItem.rename(acts.rename),
    move: [menuItem.up(() => acts.move(-1), { disabled: at === 0 }), menuItem.down(() => acts.move(1), { disabled: at === count - 1 })],
    extras: acts.phone ? rosterPhone(acts.phone, noun) : undefined,
    delete:
      acts.removeLabel === 'remove'
        ? {
            label: `🗑 Remove ${noun}…`,
            disabled: last,
            hint: last
              ? `The game needs at least one ${noun}: add another first`
              : `${noun === 'team' ? 'Its' : 'Their'} points leave the standings (it asks first; 👥 ${noun === 'team' ? 'Teams' : 'Players'} can restore ${noun === 'team' ? 'it' : 'them'})`,
            onclick: acts.remove,
          }
        : menuItem.delete(noun, acts.remove, { keys: false }),
  });
}
