/**
 * Lines the phone page shows that come from numbers alone (no page here, so they're unit-tested: lines.test.ts).
 */

/**
 * Points as the game shows them: a word like "pts" goes after the number, $ or 🧠 in front. (A word joiner keeps a
 * minus on the amount's line.)
 */
export function money(n: number, sym: string): string {
  const pts = Math.abs(n).toLocaleString();
  return `${n < 0 ? '−\u2060' : ''}${/^\p{L}+\.?$/u.test(sym.trim()) ? `${pts} ${sym.trim()}` : sym + pts}`;
}

/** How long the host can be away before the note says how long (and that the player is still in). */
export const HOST_AWAY_SAY_MS = 60_000;

/**
 * The note while the host's connection is gone, `ms` after it went, the same on the names screen and the buzzer: at
 * first that it dropped, then (it may not come back: a closed tab, a show that's over) how long, in whole minutes, and
 * that nothing needs doing. `seated`: this phone plays as someone (only then does it say they're still in).
 */
export function hostAwayLine(ms: number, seated = true): string {
  if (ms < HOST_AWAY_SAY_MS) return 'The host’s connection dropped: waiting for them…';
  const min = Math.floor(ms / 60_000);
  const away = min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
  return `The host has been away ${away}. ${seated ? 'You’re still in: this' : 'This'} page picks up by itself when they’re back.`;
}

/**
 * A seat's latest result as a phone gets it (PhoneView.result): judged right or wrong, or 🏅 placed; `kind`, what was
 * ruled on (a partner clue's part reads "Got it" / "Missed"); `key`, which ruling.
 */
type Result = { right?: boolean; delta: number; place?: number; extra?: string[]; kind?: string; key?: string };

/**
 * This seat's latest result, once the stream shows it: "✔ Right! +$1,200", "✘ Wrong −$2,000" (no amount for 0); a
 * partner clue's part, how the pair did with its own share, "✔ Got it! +$200", "✘ Missed −$200"; or where 🏅 Rank
 * placed it, "🥈 2nd place · +$3" ("4th place" with no points); then what changed on its plate in the same step, as
 * the stream's pop says it: "✔ Right! +$200 · 🎟 +1". (A word joiner keeps the sign on the amount's line.)
 */
export function verdictLine(v: Result, sym: string, team = false): string {
  const more = v.extra?.length ? ` · ${v.extra.join(' · ')}` : '';
  // (The tiebreaker's winner: crowned, no points.)
  if (v.kind === 'tiebreak' && v.right) return `🏆 ${team ? 'Your team' : 'You'} won the tiebreaker!${more}`;
  if (v.place) {
    const medal = ['🥇', '🥈', '🥉'][v.place - 1];
    const pts = v.delta ? ` · ${v.delta > 0 ? '+' : '−'}⁠${money(Math.abs(v.delta), sym)}` : '';
    return `${medal ? `${medal} ` : ''}${ordinal(v.place)} place${pts}${more}`;
  }
  return `${verdictWords(v, sym)}${more}`;
}

/** The button's colour for a result: green right, red wrong; a place gold for 1st, green with points, else grey. */
export function verdictClass(v: Result): 'right' | 'wrong' | 'won' | 'off' {
  if (v.place) return v.place === 1 ? 'won' : v.delta > 0 ? 'right' : 'off';
  if (v.kind === 'tiebreak' && v.right) return 'won';
  return v.right ? 'right' : 'wrong';
}

/**
 * A verdict's words and points: "✔ Right! +$1,200", "✘ Wrong −$2,000" (no amount for 0); a partner part's "✔ Got it!"
 * / "✘ Missed".
 */
function verdictWords(v: Result, sym: string): string {
  const amount = v.delta ? ` ${v.delta > 0 ? '+' : '−'}\u2060${money(Math.abs(v.delta), sym)}` : '';
  const words = v.kind === 'partner' ? (v.right ? '✔ Got it!' : '✘ Missed') : v.right ? '✔ Right!' : '✘ Wrong';
  return `${words}${amount}`;
}

/**
 * What the soft nudge goes by for a result: which ruling (its key: a ranking placing the seat the same again is news),
 * and how it went. Never what changed on the plate (it may come a moment later: the same result, its line just longer)
 * or the buzzers' opening (open again for the others after a miss: the same result). None: ''.
 */
export function resultKey(r: Result | null | undefined): string {
  return r ? `${r.key ?? ''} ${r.right ?? ''} ${r.delta} ${r.place ?? ''}` : '';
}

/** The small line under a judged Daily Double's result. */
export const ddResultLine = (team: boolean): string => (team ? 'Your team’s Daily Double' : 'Your Daily Double');

/** The small line for a seat not answering this one (a Final it sits out, the tiebreaker it isn't tied in). */
export const notInLine = (team: boolean): string => (team ? 'Your team isn’t in this one' : 'You’re not in this one');

/**
 * A seat locked out because it isn't in this one (notIn) that has a line of its own (`own`: the host's status for this
 * seat, statusMine): that line, with its small line or "You’re not in this one" under it. A partner clue's describer
 * reads "🗣️ You’re describing!" over "Ann buzzes in to guess". Null with no line of its own (the page's own words).
 */
export function notInLines(own: string | null | undefined, sub: string | null | undefined, team: boolean): { big: string; small: string } | null {
  return own ? { big: own, small: sub || notInLine(team) } : null;
}

/**
 * Where a seat came once the game is over (PhoneView.final): "You came 2nd of 6" / "with $700" ("🎉" for 1st), a tie
 * "You tied for 1st of 3"; teams, "Your team". Without `of` (a room from before), "You came 2nd".
 */
export function placeLines(f: { place: number; tied?: boolean; of?: number }, team: boolean, score: string): { big: string; small: string } {
  const who = team ? 'Your team' : 'You';
  const where = `${ordinal(f.place)}${f.of ? ` of ${f.of}` : ''}`;
  return { big: f.tied ? `${who} tied for ${where}` : `${who} came ${where}`, small: `with ${score}${f.place === 1 ? ' 🎉' : ''}` };
}

/** What a phone knows of passing on the clue (PhoneView.pass), and whether its seat is a team. */
type PassNow = { passed?: boolean; by?: string; byYou?: boolean; can?: boolean; all?: boolean; final?: boolean; who?: string[]; n?: number; of?: number };

/**
 * The Pass button's words: pass ("I won't buzz on this one"; a final pass says so before the tap), or take the pass
 * back (never shown for a final pass: the button is out of sight then).
 */
export function passButton(p: PassNow, team: boolean): string {
  if (p.passed) return team ? 'Take back the pass' : 'Take back my pass';
  if (p.final) return team ? 'Pass (final): our team is out' : 'Pass (final): I’m out of this one';
  return team ? 'Pass: our team won’t buzz on this one' : 'Pass: I won’t buzz on this one';
}

/**
 * Who passed on the open clue, on every phone: "Passed 3 of 8: you, Bob, Cat", the count first (so a line cut short
 * still says it), this seat first ("you", "your team"), then the others; " +5" for those the room didn't name (its cap).
 * Without `of`, "Passed 3: …". Nobody passed: ''.
 */
export function passedWho(p: PassNow, team: boolean): string {
  if (!p.n) return '';
  const names = [...(p.passed ? [team ? 'your team' : 'you'] : []), ...(p.who ?? [])];
  const more = p.n - (p.passed ? 1 : 0) - (p.who?.length ?? 0);
  return `Passed ${p.n}${p.of ? ` of ${p.of}` : ''}: ${names.join(', ')}${more > 0 ? ` +${more}` : ''}`;
}

/**
 * The buzzer's two lines once this seat passed: who did (a teammate, for a team) over what's going on (someone
 * answering, or everyone passed) or how to buzz after all. Everyone passed never says what comes next: the host may
 * reset the buzzers and give a hint.
 */
export function passedLines(p: PassNow, team: boolean, answering: string | null): { big: string; small: string } {
  const big = !team ? 'You passed' : p.by && !p.byYou ? `${p.by} passed for your team` : 'Your team passed';
  if (p.all && !answering) return { big, small: p.can ? 'Everyone passed · take the pass back to buzz' : 'Everyone passed' };
  if (answering) return { big, small: answering };
  if (p.can || !p.final) return { big, small: 'Take the pass back to buzz' };
  return { big, small: team ? 'A pass is final: your team is out of this one' : 'A pass is final: you’re out of this one' };
}

/** The small line for a seat out of the clue (it had its go), with "everyone else passed" once the rest did. */
export function hadGoLine(team: boolean, otherTeam: boolean, all: boolean): string {
  const line = otherTeam ? 'You were on another team for this one' : team ? 'Your team already answered this one' : 'You’ve had your go on this one';
  return all ? `${line} · everyone else passed` : line;
}

/** The host's countdown as a phone gets it (PhoneView.timer): running, when it ends on the room's clock; paused, ms left. */
type ClockNow = { endsAt: number } | { left: number };

/** At this many seconds left (or fewer) the countdown turns amber. */
export const CLOCK_SOON_S = 5;

/**
 * The countdown's line over an answer or wager box, `now` on the room's clock: "⏱️ 12 s left" (past a minute "⏱️ 1:30
 * left"), "· paused" while the host has it paused, and at 0 that the host may still take a late one (nothing locks at
 * 0: the host decides when answers lock). soon: CLOCK_SOON_S or fewer left; up: time's up.
 */
export function clockLine(t: ClockNow, now: number, what: 'answer' | 'wager'): { text: string; soon: boolean; up: boolean } {
  const paused = 'left' in t;
  const s = Math.max(0, Math.ceil((paused ? t.left : t.endsAt - now) / 1000));
  if (!s) return { text: `Time’s up: the host may still take a late ${what}`, soon: false, up: true };
  const left = s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return { text: `⏱️ ${left} left${paused ? ' · paused' : ''}`, soon: s <= CLOCK_SOON_S, up: false };
}

/** The countdown has run out (`now` on the room's clock): at 0 while it runs, or paused (or ended) with none left. */
export function clockUp(t: ClockNow | null | undefined, now: number): boolean {
  return !!t && ('left' in t ? t.left <= 0 : t.endsAt <= now);
}

/**
 * Words typed and not sent that the phone sent by itself (PhoneAnswer.auto): as time ran out (the box still open), or
 * as the answers locked (with no clock, before it ran out, or words typed on after it did). The host sees them marked
 * ⏱️, and so does the phone, in one pattern everywhere: "⏱️ Sent when time ran out, from Ann’s phone, unfinished", the
 * words after it (": “…”", the caller's). `by`: a teammate's phone ("Ann’s phone", "your phone"). `short`: without
 * when, where the locked line's 3 lines have less room: "⏱️ Sent, unfinished" (a partner guess's, under the status),
 * or whose they are in its place ("⏱️ Your team’s, unfinished": the Final's, after its wager). The words must still
 * show. `lower`: inside a sentence ("What the host has (⏱️ sent when time ran out, unfinished)").
 */
export function autoSentLine(why: 'time' | 'lock', { short, by, lower }: { short?: boolean | string; by?: string; lower?: boolean } = {}): string {
  const sent = lower ? 'sent' : 'Sent';
  const head = typeof short === 'string' ? short : short ? sent : `${sent} ${why === 'time' ? 'when time ran out' : 'as answers locked'}`;
  return `⏱️ ${head}${by ? `, from ${by}` : ''}, unfinished`;
}

/**
 * Where a buzz that came after the first stands in the queue (the big line): "You’re 2nd in line", "Your team is 3rd in
 * line" ("in line", so it never reads as a place in the game).
 */
export function inLine(rank: number, team: boolean): string {
  return `${team ? 'Your team is' : 'You’re'} ${ordinal(rank)} in line`;
}

/** 1st, 2nd, 3rd, 4th… */
export const ordinal = (n: number): string => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));

/**
 * Where this seat stands while the game is on (PhoneView.rank), over the wager box: "2nd of 6 · $400 behind" (the
 * leader), "1st of 6 · $200 ahead" (of the next), "Tied for 1st of 3".
 */
export function rankLine(r: { place: number; of: number; gap: number; tied?: boolean }, sym: string): string {
  const where = `${r.tied ? 'Tied for ' : ''}${ordinal(r.place)} of ${r.of}`;
  if (!r.gap) return where;
  return `${where} · ${money(r.gap, sym)} ${r.place === 1 ? 'ahead' : 'behind'}`;
}

/**
 * Where this seat stands, short, for the line under the name all game (PhoneView.rank): "2nd of 6", "tied for 1st of
 * 3". (The wager box's rankLine adds how far ahead or behind.)
 */
export function standing(r: { place: number; of: number; tied?: boolean }): string {
  return `${r.tied ? 'tied for ' : ''}${ordinal(r.place)} of ${r.of}`;
}

/** Names as a list: "Cat", "Bob & Cat", "Ann, Bob & Cat". */
const nameList = (names: string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`);

/**
 * The Final's wagers (and a ✍ clue's or the Final's answers), under a seat's own once it's in: whom the question still
 * waits on ("Waiting on Bob & Cat…"); and on the phone of the last one missing a wager, that it's theirs everyone's
 * waiting on.
 */
export function waitingLine(w: { waiting?: string[]; last?: boolean }, team: boolean): string {
  if (w.last) return `Everyone’s waiting on ${team ? 'your team’s' : 'your'} wager.`;
  return w.waiting?.length ? `Waiting on ${nameList(w.waiting)}…` : '';
}

/**
 * What a phone says when its room ends (decision 17). The game's end on screen: where it came (`place`), or that the game
 * is over. Mid-game (`gameSeen`, the end not seen: the host closed the room, or it was lost): the room closed, with a box
 * for the new code (`code`) the host puts up, so nobody has to go back to the start. Before the game started: the host
 * closed the room (maybe to start another one).
 */
export function endedNotice(r: { place: { big: string; small: string } | null; over: boolean; gameSeen: boolean }): {
  title: string;
  text: string;
  code?: true;
} {
  if (r.place) return { title: `${r.place.big} ${r.place.small}`, text: 'Thanks for playing!' };
  if (r.over) return { title: 'The game is over', text: 'Thanks for playing!' };
  if (r.gameSeen) return { title: 'The room closed mid-game', text: 'If the game is still on, type the new code from the stream here.', code: true };
  return { title: 'The host closed this room', text: 'If the game is still on, ask for the new code.' };
}

/**
 * One row of this seat's sheet as a phone gets it (PhoneView.sheet): a token or a stat, as words. `holder`: only its
 * holder sees it (🔒), kept off the line under the name.
 */
type SheetRow = {
  kind: 'token' | 'stat';
  name: string;
  value: string;
  symbol?: string;
  qty?: number;
  worn?: number;
  thing?: true;
  group?: 'game';
  holder?: true;
};

/** A token's emoji and a space, or nothing. */
const sign = (r: SheetRow): string => (r.symbol ? `${r.symbol} ` : '');

/**
 * One row of the "Your sheet" list: a count, "🎟 Tickets 3", "❤️ HP 7 / 10"; one of a kind, "🍄 Mario"; a thing held,
 * "🧪 Potion", "🧪 Potion ×2"; a thing worn, "⛑ Helmet (worn)", "⛑ Helmet ×3 (1 worn)"; a stat, "Class: Bard".
 */
export function sheetRowText(r: SheetRow): string {
  if (r.kind === 'stat') return `${r.name}: ${r.value}`;
  if (!r.value) return `${sign(r)}${r.name}${r.worn ? ' (worn)' : ''}`;
  if (!r.worn) return r.thing ? `${sign(r)}${r.name}${r.qty === 1 ? '' : ` ×${r.value}`}` : `${sign(r)}${r.name} ${r.value}`;
  return r.qty === 1 ? `${sign(r)}${r.name} (worn)` : `${sign(r)}${r.name} ×${r.value} (${r.worn} worn)`;
}

/**
 * The one line under the player's name: their own tokens, short, "🎟 3 · 🪙 12 · ⛑ Helmet ×2 · 🍄 Mario" (a count's
 * emoji stands for its name; one with none is named, "Gold 12"). Not their stats, nor the game's tokens: those are in
 * the list. A 🔒 one only they see stays off this line, uncounted, as a neighbour can read it (it's in Your sheet).
 * Empty when they hold none (sheetGist says what's in the list then).
 */
export function sheetSummary(rows: readonly SheetRow[]): string {
  return rows
    .filter((r) => r.kind === 'token' && !r.group && !r.holder)
    .map((r) => {
      if (!r.value) return `${sign(r)}${r.name}`;
      if (r.worn || r.thing) return `${sign(r)}${r.name}${r.qty === 1 ? '' : ` ×${r.value}`}`;
      return r.symbol ? `${r.symbol} ${r.value}` : `${r.name} ${r.value}`;
    })
    .join(' · ');
}

/**
 * The line under the name when there's no token of their own to sum up (sheetSummary is empty): what Your sheet holds,
 * "Stats", "The game’s tokens" or "Stats · The game’s tokens", from rows everyone may see only. A 🔒 row only its holder
 * sees is never counted or named, so a seat whose only rows are 🔒 ones reads as one with none: empty (the line hides).
 */
export function sheetGist(rows: readonly SheetRow[]): string {
  const seen = rows.filter((r) => !r.holder);
  return [seen.some((r) => r.kind === 'stat') ? 'Stats' : '', seen.some((r) => r.group === 'game') ? 'The game’s tokens' : ''].filter(Boolean).join(' · ');
}

/** The mark on a row of Your sheet that only its holder sees (`holder`): the seat's phone, or its team's. */
export function holderMark(team: boolean): string {
  return team ? '🔒 only your team' : '🔒 only you';
}
