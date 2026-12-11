// Every key a menu line shows is one the keys list (❔ Help, hostkeys.ts) gives, and a player's menu shows a key only on
// the line that key does right then: their number once (it selects them, or on PARTNER UP! says who picked it or the
// partner, or in the Final's reveals spotlights them), the verdict keys on the verdicts.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGame, newRound, type Game, type Session } from '../lib/model';
import { goToRound, newSession } from '../lib/session';
import { newStatField } from '../lib/toolset';
import type { MenuEntry } from '../lib/menustate.svelte';
import { hostKeys } from './hostkeys';
import { numberSelects, partnerUpVerbs, playerMenu, revealVerbs, verdictVerbs, type PlayerMenuHost } from './playermenu';

const ROOT = new URL('../../', import.meta.url);

/** The keys a key column (or a menu line's tag) names: "Enter in the check" is Enter, "1 – 9" each digit, "P then 1 – 9" P and each digit. */
function keysOf(col: string): string[] {
  return col
    .replace(/⇧⏎/g, 'Shift+Enter')
    .replace(/⏎/g, 'Enter')
    .replace(/(\d)\s*[–-]\s*(\d)/g, '#')
    .split(/\s*(?:\/|,|\bor\b|\bthen\b)\s*/)
    .map((p) => p.trim().split(' ')[0])
    .filter((k) => k && !/click|drag/i.test(k))
    .flatMap((k) => (k === '#' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9'] : [k]));
}

/** Each key the keys list names (in either list: the full game's, the player-only one's), with the words of its rows. */
const listed = new Map<string, string[]>();
for (const g of [false, true].flatMap((p) => hostKeys(p)))
  for (const [col, words] of g.keys) for (const k of keysOf(col)) listed.set(k, [...(listed.get(k) ?? []), words]);

/** The game screen's source files (not the keys list itself, nor tests). */
const sources = (readdirSync(new URL('src/play/', ROOT), { recursive: true }) as string[])
  .map((f) => f.replace(/\\/g, '/'))
  .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts') && f !== 'hostkeys.ts');

describe('menu key tags and the keys list', () => {
  it('every key written on a game screen menu line is a key the keys list has', () => {
    const missing: string[] = [];
    for (const f of sources) {
      const text = readFileSync(new URL(`src/play/${f}`, ROOT), 'utf8');
      for (const m of text.matchAll(/\bkeys: '([^']+)'/g)) for (const k of keysOf(m[1])) if (!listed.has(k)) missing.push(`${f}: ${m[1]} (${k})`);
    }
    expect(missing).toEqual([]);
  });

  /** A game of three on a Jeopardy board (Ann, Bob, Cat; tokens on, so the sheet lines show), and its player menus. */
  function playing() {
    const game: Game = newGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    game.rounds = [newRound('Jeopardy!')];
    game.statFields = [newStatField('Coins')];
    const session: Session = newSession(game);
    goToRound(session, game, 0);
    const host: PlayerMenuHost = { game, session, selected: [], toggle: () => {}, setScore: () => {}, sendTo: () => {}, openCard: () => {} };
    return { game, session, host };
  }
  /** Each tagged line: its label and its keys. */
  const tagged = (items: MenuEntry[]) =>
    items
      .flatMap((i): { label?: string; keys?: string }[] => ('row' in i ? i.items : 'label' in i ? [i] : []))
      .filter((i) => i.keys)
      .map((i) => ({ label: i.label!, keys: i.keys! }));

  /** What the keys list's row for each key must say, by the line's label (every tagged player-menu line is one of these). */
  const JOBS: [RegExp, RegExp][] = [
    [/^(Select|Deselect)$/, /Select/],
    [/Make the picker/, /picker/],
    [/^★ Next seat picks/, /Next seat picks/],
    [/picked it$/, /picked it/],
    [/the partner$|plays it alone|→|Leave .* out/, /partner/],
    [/^🔦 Spotlight$/, /spotlight/],
    [/^✔ (Right|Got it|Stole it)/, /right/i],
    [/^✘ (Wrong|Missed)/, /wrong|Wrong|Missed/],
    [/^📺 Show their sheet$/, /sheet/],
    [/^👥 Their sheet$/, /sheet/],
  ];

  /** Checks one menu: each key on one line at most, and each tag in the keys list, its row saying the line's job. */
  function checkMenu(items: MenuEntry[], where: string) {
    const lines = tagged(items);
    // (Each press a tag offers: "⏎ / C" is two, "P, 3" one, P then 3.)
    const presses = lines.flatMap((l) => l.keys.replace(/⇧⏎/g, 'Shift+Enter').replace(/⏎/g, 'Enter').split(' / '));
    expect(
      presses.filter((k, i) => presses.indexOf(k) !== i),
      `${where}: a key on two lines`,
    ).toEqual([]);
    for (const l of lines) {
      const job = JOBS.find(([label]) => label.test(l.label));
      expect(job, `${where}: “${l.label}” (${l.keys}) needs a row in JOBS`).toBeTruthy();
      for (const k of keysOf(l.keys)) {
        // (P, 3 for ★ Make the picker: P's row says it; the number is the player.)
        if (/^\d$/.test(k) && /picker/.test(l.label)) continue;
        expect(
          (listed.get(k) ?? []).some((w) => job![1].test(w)),
          `${where}: “${l.label}” shows ${k}, and the keys list’s ${k} says ${job![1]}`,
        ).toBe(true);
      }
    }
  }

  it('on the board, in a clue, on PARTNER UP!, on a Daily Double’s splash and in the Final’s reveals', () => {
    const { game, session, host } = playing();
    for (const id of ['a', 'b', 'c']) checkMenu(playerMenu(host, id), `the board, ${id}`);
    session.currentPickerId = 'a';
    checkMenu(playerMenu({ ...host, nextPicker: () => {} }, 'a'), 'the board, the picker');
    // A clue, Bob selected: ✔ Right ⏎ / ✘ Wrong ⇧⏎ on his, his number on Select.
    const v = { kind: 'clue' as const, gets: '+$200', loses: '−$200', enter: true, right: () => {}, wrong: () => {} };
    session.phase = 'clue';
    checkMenu(playerMenu({ ...host, selected: ['b'], verbs: (id) => verdictVerbs('Bob', { ...v, enter: id === 'b' }) }, 'b'), 'a clue');
    // PARTNER UP!: the number on who picked it, then on the partner; never on Select.
    session.partner = { clue: 'x', stage: 'pick' } as NonNullable<Session['partner']>;
    expect(numberSelects(session)).toBe(false);
    const act = { picked: () => {}, partner: () => {}, spinning: false };
    const pu = { ...host, verbs: (id: string) => partnerUpVerbs(session, id, act) };
    for (const id of ['a', 'b', 'c']) checkMenu(playerMenu(pu, id), `PARTNER UP!, ${id}`);
    session.partner.pickerId = 'a';
    for (const id of ['a', 'b', 'c']) checkMenu(playerMenu(pu, id), `PARTNER UP!, Ann picked it, ${id}`);
    const bob = tagged(playerMenu(pu, 'b'));
    expect(bob).toEqual([
      { label: '🤝 Make Bob the partner', keys: '2' },
      { label: '★ Make the picker', keys: 'P, 2' },
      { label: '👥 Their sheet', keys: 'I' },
    ]);
    // (While the wheel turns, nobody's number does anything: no number anywhere.)
    const spinning = { ...host, verbs: (id: string) => partnerUpVerbs(session, id, { ...act, spinning: true }) };
    expect(tagged(playerMenu(spinning, 'c')).some((l) => /^\d$/.test(l.keys))).toBe(false);
    delete session.partner;
    // A Daily Double's splash, nobody picked yet: the number on ★ Ann picked it (DDControls'), never on Select.
    session.dd = { stage: 'splash' };
    expect(numberSelects(session)).toBe(false);
    const ddVerbs = (id: string) => {
      const i = session.players.findIndex((p) => p.id === id);
      return [{ label: `★ ${session.players[i].name} picked it`, keys: String(i + 1), onclick: () => {} }];
    };
    for (const id of ['a', 'b', 'c']) checkMenu(playerMenu({ ...host, verbs: ddVerbs }, id), `a Daily Double's splash, ${id}`);
    expect(tagged(playerMenu({ ...host, verbs: ddVerbs }, 'a')).filter((l) => l.keys === '1')).toEqual([{ label: '★ Ann picked it', keys: '1' }]);
    session.dd = null;
    // The Final's reveals: the number on 🔦 Spotlight (not once it's on them), Enter / C and Shift+Enter / X on the spotlit.
    session.phase = 'final';
    session.finalStep = 'reveal';
    session.final = { players: ['a', 'b'], order: ['a', 'b'], wagers: {}, shown: {}, current: 'a' } as unknown as NonNullable<Session['final']>;
    expect(numberSelects(session)).toBe(false);
    const fa = { spotlight: () => {}, showAnswer: () => {}, showWager: () => {}, judge: () => {} };
    const fin = { ...host, verbs: (id: string) => revealVerbs(game, session, id, fa) };
    for (const id of ['a', 'b', 'c']) checkMenu(playerMenu(fin, id), `the Final, ${id}`);
    expect(tagged(playerMenu(fin, 'a')).map((l) => l.keys)).toEqual(['⏎ / C', '⇧⏎ / X', 'Shift+I', 'I']);
    expect(tagged(playerMenu(fin, 'b')).map((l) => l.keys)).toEqual(['2', 'I']);
  });
});
