// The rules in a line: ⚖ Game rules' gist on its closed fold, a round's ⚖ This round's rules on its (what it sets, and
// what it takes from the game), the ⚖ button's tooltip mid-game, and the notes in ⚖ Game rules beside a rule the round
// being played sets otherwise. In one window these are on stream: a token viewers can't see is never named.
import {
  formatPoints,
  roundName,
  ROUND_RULES,
  wagerFloor,
  WAGER_FLOOR,
  type Game,
  type GameSettings,
  type Round,
  type RoundRule,
  type RoundRules,
  type PickerPolicy,
} from './model';
import { PICKER_WORDS, pickerPolicy } from './picker';
import { PLACEMENT_DEFAULT, placementWords } from './rank';
import { STAGE_VIEWER, statSeenBy, tokenHeading } from './visibility';

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * ⚖ Game rules at a glance: the countdown, the most players, negative scores, then every rule that isn't the default
 * (misses, placement points, who picks next, the Classic Final, steals, the Daily Double's wager, the wager floor, the
 * points symbol, a countdown started by hand, with phone buzzers when they open and a final pass, the round intro, the
 * quick ✔/✘).
 */
export function gameRulesGist(s: GameSettings, o: { teams?: boolean; hasFinal?: boolean; phones?: boolean } = {}): string {
  const nouns = o.teams ? 'teams' : 'players';
  return [
    s.defaultTimerSeconds ? `${s.defaultTimerSeconds} s countdown` : 'No countdown',
    `${s.maxPlayers} ${nouns} at most`,
    s.allowNegativeScores ? 'Negative scores' : 'No negative scores',
    ...(s.missesFree ? ['Misses cost nothing'] : []),
    ...(s.placement ? [`🏅 ${placementWords(s.placement)}`] : []),
    ...(s.picker && s.picker !== 'award' ? [PICKER_WORDS[s.picker]] : []),
    ...(o.hasFinal && s.finalClassic ? ['Classic Final'] : []),
    ...(s.partnerSteal ? ['Partner steals'] : []),
    ...(s.ddShowWager ? ['Daily Double wager shown'] : []),
    ...(s.wagerFloor !== undefined && s.wagerFloor !== WAGER_FLOOR ? [`Wagers up to at least ${formatPoints(wagerFloor(s), s.currencySymbol)}`] : []),
    ...(s.currencySymbol !== '$' ? [s.currencySymbol.trim() ? `Points: ${formatPoints(100, s.currencySymbol)}` : 'Points: no symbol'] : []),
    ...(s.defaultTimerSeconds && !s.timerAutoStart ? ['Countdown started by hand'] : []),
    // (Phone buzzers on: when they open, if not with the clue.)
    ...(o.phones && s.buzzArm === 'host' ? ['Buzzers open on U'] : []),
    ...(o.phones && s.passFinal ? ['Passes are final'] : []),
    ...(s.roundIntro.titleCard && s.roundIntro.tileFill && s.roundIntro.categoryReveal === 'click' ? [] : ['Round intro changed']),
    ...(s.deductOnWrong ? [] : ['No quick ✔/✘']),
  ].join(' · ');
}

/** One of a round's rules, in words: what it is in this round, and whether the round sets it (else ⚖ Game rules do). */
export interface RoundRuleWords {
  key: RoundRule;
  own: boolean;
  words: string;
}

/** The token a round's plates show as the big number, by name only when viewers can see it (on stream in one window). */
function headlineName(game: Game, id: string): string {
  const f = game.statFields?.find((x) => x.id === id);
  if (!f) return '⚠ a deleted token';
  return f.type === 'number' && statSeenBy(f, STAGE_VIEWER) ? f.name : '⚠ a token viewers can’t see';
}

/**
 * What a round's own plates list carries, in words: the tokens and stats in it viewers see, by heading, in the game's
 * order ("🎟 Tickets, ❤ HP"), or "none picked". One gone or 🔒 is left out, never named (on stream in one window).
 */
export function platesListWords(game: Game, ids: readonly string[]): string {
  const names = (game.statFields ?? []).filter((f) => ids.includes(f.id) && statSeenBy(f, STAGE_VIEWER)).map(tokenHeading);
  return names.length ? names.join(', ') : 'none picked';
}

/** A round's own plates (RoundRules.plates) in words: "nothing but the score", or what its list carries. */
export const roundPlatesWords = (game: Game, plates: 'none' | readonly string[]): string =>
  plates === 'none' ? 'nothing but the score' : platesListWords(game, plates);

/**
 * Each rule round `round` has (ROUND_RULES), in words, as it plays: its own, or as ⚖ Game rules have it. The big number
 * on the plates, and what the plates show, are said only when the round sets them (the score, and what 💠 Tokens & stats
 * says, need no words).
 */
export function roundRuleWords(game: Game, round: Round): RoundRuleWords[] {
  const r = round as RoundRules & { picker?: PickerPolicy };
  const s = game.settings;
  const out: RoundRuleWords[] = [];
  for (const key of ROUND_RULES[round.mode] ?? []) {
    if (key === 'missesFree') {
      const own = r.missesFree !== undefined;
      out.push({ key, own, words: (own ? r.missesFree : !!s.missesFree) ? 'Misses cost nothing' : 'Misses cost points' });
    } else if (key === 'placement') {
      const table = r.placement ?? s.placement;
      out.push({ key, own: !!r.placement, words: `🏅 ${table ? placementWords(table) : PLACEMENT_DEFAULT}` });
    } else if (key === 'headline') {
      if (r.headline) out.push({ key, own: true, words: `Big number: ${headlineName(game, r.headline)}` });
    } else if (key === 'plates') {
      if (r.plates !== undefined) out.push({ key, own: true, words: `On the plates: ${roundPlatesWords(game, r.plates)}` });
    } else if (key === 'picker') {
      const idx = game.rounds.indexOf(round);
      const p = idx >= 0 ? pickerPolicy(game, idx) : (r.picker ?? s.picker ?? 'award');
      out.push({ key, own: !!r.picker, words: PICKER_WORDS[p] });
    } else if (key === 'nonPositive') {
      const own = r.nonPositive !== undefined;
      const plays = own ? r.nonPositive === 'play' : !s.finalClassic;
      out.push({ key, own, words: plays ? 'At 0 or less: can play' : 'At 0 or less: sit it out' });
    }
  }
  return out;
}

/**
 * A round's ⚖ This round's rules on its closed fold, as the round plays: what it sets, then the rest "as ⚖ Game rules"
 * ("Misses cost nothing · as ⚖ Game rules: 🏅 1 for last, +1 each place up · whoever scores picks next").
 */
export function roundRulesGist(game: Game, round: Round): string {
  const words = roundRuleWords(game, round);
  const own = words.filter((w) => w.own).map((w) => w.words);
  const rest = words.filter((w) => !w.own).map((w) => lower(w.words));
  if (!rest.length) return own.join(' · ');
  const inherited = `as ⚖ Game rules: ${rest.join(' · ')}`;
  return own.length ? `${own.join(' · ')} · ${inherited}` : inherited.charAt(0).toUpperCase() + inherited.slice(1);
}

/** What round `round` sets apart from ⚖ Game rules, for the ⚖ button's tooltip ("This round: misses cost nothing"). */
export function roundRulesTip(game: Game, round: Round | undefined): string {
  const own = round ? roundRuleWords(game, round).filter((w) => w.own) : [];
  return own.length ? `This round: ${own.map((w) => lower(w.words)).join(' · ')}` : 'This round: as ⚖ Game rules say';
}

/** Notes for beside the game rules a round sets otherwise, keyed by the setting. */
export type RuleNotes = Partial<Record<'missesFree' | 'placement' | 'picker' | 'finalClassic', string>>;

/**
 * The game rules round `round` sets otherwise, each with its note for beside it in ⚖ Game rules ("this round: misses
 * cost points"): keyed by the setting (the Final's own rule for 0 or less beside the Classic Final).
 */
export function roundOverrides(game: Game, round: Round | undefined): RuleNotes {
  const out: RuleNotes = {};
  if (!round) return out;
  for (const w of roundRuleWords(game, round)) {
    if (!w.own) continue;
    const note = `this round: ${lower(w.words)}`;
    if (w.key === 'missesFree' || w.key === 'placement' || w.key === 'picker') out[w.key] = note;
    else if (w.key === 'nonPositive') out.finalClassic = note;
  }
  return out;
}

/**
 * Before the game: under each game rule some rounds set otherwise, which ones, by name only ("Double Jeopardy! sets its
 * own", "Round 2 & Final Jeopardy! set their own"). Round names are public: nothing else of the round is said.
 */
export function roundsOwning(game: Game): RuleNotes {
  const by: Partial<Record<keyof RuleNotes, string[]>> = {};
  game.rounds.forEach((r, i) => {
    for (const k of Object.keys(roundOverrides(game, r)) as (keyof RuleNotes)[]) (by[k] ??= []).push(roundName(r, i));
  });
  const out: RuleNotes = {};
  for (const [k, names] of Object.entries(by) as [keyof RuleNotes, string[]][]) {
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0];
    out[k] = `${list} ${names.length > 1 ? 'set their own' : 'sets its own'}`;
  }
  return out;
}
