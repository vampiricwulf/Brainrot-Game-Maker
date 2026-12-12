import { describe, expect, it } from 'vitest';
import { hostKeys } from '../hostkeys';
import { CHECK, FLOW, VERBS, type Verb } from './verbs';

/** What the moment-dependent words are filled in with here (else a name). */
const SAMPLE: Record<string, unknown[]> = { revealCategory: [2, 5], nextSlideOf: [1, 3], move: [3], startClock: [45] };
/** Every step's words, the moment-dependent ones filled in. */
const all = (): [string, Verb][] =>
  Object.entries(VERBS).map(([name, v]) => [name, typeof v === 'function' ? (v as (...a: unknown[]) => Verb)(...(SAMPLE[name] ?? ['Ann'])) : v]);

describe('the host screen’s words for each step', () => {
  it('names each step as the host screen does today (a rename is a change here, on purpose)', () => {
    const words = Object.fromEntries(all().map(([name, v]) => [name, v.key ? `${v.label} [${v.key}]` : v.label]));
    expect(words).toMatchObject({
      nextSlide: 'Next slide ▶ [N]',
      prevSlide: '◀ Slide [⇧N]',
      reveal: '👁 Reveal answer [R]',
      hide: '🙈 Hide answer [R]',
      done: '▦ Done ▶ board [Esc]',
      putBack: '↩ Put back (keep tile) [⇧Esc]',
      openBuzzers: '🔔 Open the buzzers [U]',
      rollForIt: '🏁 Roll-off: who answers [O]',
      spin: '🎡 Spin! [W]',
      spinAgain: '↻ Spin again [W]',
      roll: '🎲 Roll! [D]',
      rollAgain: '↻ Roll again [D]',
      closeToolBox: '✕ Close [Esc]',
      showQuestion: 'Show question ▶',
      partnerSpin: '🎡 Spin for a partner [W]',
      describerSpin: '🎡 Spin for the describer [W]',
      spinAnyway: '🎡 Spin anyway [W]',
      pickerChange: 'Someone else picked it ▾',
      partnerChange: 'Another partner ▾',
      handOut: '📤 Hand out the cards',
      sendAndStart: '📤 Send and start [⏎]',
      sendCards: '📤 Send the cards (countdown running) [⏎]',
      startClock: '⏱️ Start the countdown (45 s) [⏎]',
      valueShow: '👁 Show value [V]',
      valueHide: '🙈 Hide value [V]',
      tiebreakerClue: '❓ Tiebreaker clue',
      rollOff: '🏁 Roll-off for the win [O]',
      keepPlaying: 'Keep playing',
      results: '🏆 Results ▶',
      boardRoll: '🎲 Roll [D]',
      boardSpin: '🎡 Spin to move [D]',
      nextTurn: 'Next turn ▶ [N]',
    });
    expect(VERBS.revealCategory(2, 5).label).toBe('Reveal category 2 of 5 ▶');
    expect(VERBS.nextSlideOf(1, 3).title).toBe('N: slide 2 of 3 (Shift+N: the slide before) · or click the slide');
    expect([VERBS.right('Ann').label, VERBS.wrong('Ann').label, VERBS.wrong('Ann').title]).toEqual(['✔ Right', '✘ Wrong', 'Shift+Enter or X: Ann is wrong']);
    expect([VERBS.move(3).label, VERBS.move(-2).label, VERBS.stepTo('Bonus').label]).toEqual(['▶ Move 3', '⤺ Move back 2', '→ Bonus']);
    expect(VERBS.goToRound('Double Jeopardy!').label).toBe('Go to Double Jeopardy! ▶');
    // (Going on to the next round has the blue button's name.)
    expect(VERBS.nextNamed('Double Jeopardy!').label).toBe(FLOW.nextNamed('Double Jeopardy!').label);
    // (A box's button says only its own key: N is the blue button's.)
    expect(
      all()
        .filter(([, v]) => /\bor N\b/.test(v.title ?? ''))
        .map(([name]) => name),
    ).toEqual([]);
    expect([VERBS.partnerSpin.title, VERBS.sendAndStart.title]).toEqual([
      'W: the wheel spins over the other players',
      'Enter: the cards not sent yet go to their phones, and the countdown starts',
    ]);
  });

  it('calls the T countdown the countdown, in a step’s words and its tooltip, and in the keys list (never the clock or a timer)', () => {
    const said = [...all().flatMap(([, v]) => [v.label, v.title ?? '']), ...[false, true].flatMap((p) => hostKeys(p).flatMap((g) => g.keys.flat()))];
    expect(said.filter((w) => /\bclock\b|\btimer\b/i.test(w))).toEqual([]);
  });

  it('says of Esc on a clue that a prize given uses the tile up, as points and a shown answer do', () => {
    const keys = hostKeys(false)
      .flatMap((g) => g.keys)
      .find(([key]) => key === 'Esc')!;
    for (const words of [FLOW.done.title, VERBS.done.title, keys[1]])
      expect(words).toMatch(/points or (a )?prize (were )?given,? (or|and) the answer (not )?shown/);
  });

  it('gives each step its own words, and a key cap a few signs long', () => {
    const fixed = all().filter(([name]) => typeof VERBS[name as keyof typeof VERBS] !== 'function');
    const labels = fixed.map(([, v]) => v.label);
    expect(labels.filter((l, i) => labels.indexOf(l) !== i)).toEqual([]);
    for (const [name, v] of all()) {
      expect(v.label.trim(), name).toBe(v.label);
      expect(v.label.length, name).toBeGreaterThan(0);
      if (v.key) expect(v.key.length, name).toBeLessThanOrEqual(4);
    }
  });

  it('the blue button’s words (FLOW) are a Next, a Reveal or the next screen, never a box’s action', () => {
    const fill: Record<string, unknown[]> = {
      revealCategory: [2, 5],
      nextSlide: [1, 3],
      nextNamed: ['Double Jeopardy!'],
      startReveals: ['player'],
      nextPlayer: ['team'],
    };
    const flow = Object.entries(FLOW).map(([name, v]) => (typeof v === 'function' ? (v as (...a: unknown[]) => Verb)(...fill[name]) : v).label);
    expect(flow).toEqual([
      'Next ▶',
      'Show board ▶',
      'Start the round ▶',
      'Reveal categories ▶',
      'Reveal category 2 of 5 ▶',
      'Next slide ▶',
      '👁 Reveal answer',
      '▦ Done ▶ board',
      'Next: Double Jeopardy! ▶',
      '🏆 Results ▶',
      'Show question ▶',
      'Start player reveals ▶',
      'Show their answer ▶',
      'Show their wager ▶',
      'Next team ▶',
      '↩ Back to results',
      'Next turn ▶',
    ]);
    // (Spec 1.2: never on the main button.)
    const never = /Spin|Roll|Move|Pick a way|Send|Start the countdown|Open the buzzers|Award|Deduct|✔|✘|Close|Tiebreaker|co-winners|Done editing|→/;
    for (const l of flow) expect(l, l).not.toMatch(never);
    // The blue button's key cap is the step's (N where N presses it), never a box's key.
    for (const v of Object.values(FLOW)) if (typeof v !== 'function') expect('key' in v, v.label).toBe(false);
  });

  it('the check names what it asks about plainly', () => {
    expect([CHECK.first, CHECK.loss, CHECK.nothing, CHECK.notYet]).toEqual(['First:', 'Before you go on', '✓ Nothing left', 'Not yet']);
    expect(CHECK.dontAsk(CHECK.quiet.buzzers)).toBe('Don’t ask about opening the buzzers again this game');
    // Landings' tick says what it costs, when ticked and at each skip (HOST-UX-SPEC 1.3); the others as ever.
    expect([CHECK.tick('landing'), CHECK.ticked('landing'), CHECK.tick('buzzers'), CHECK.ticked('roll')]).toEqual([
      'Don’t ask about landings again this game: Next turn ▶ will skip them',
      'Landings won’t be asked about: Next turn ▶ skips their actions',
      'Don’t ask about opening the buzzers again this game',
      'Won’t ask about rolling again this game',
    ]);
    expect([CHECK.skipped('Coin’s', true), CHECK.skipped('A space’s', true), CHECK.skipped('Start’s and Coin’s', false)]).toEqual([
      'Coin’s actions didn’t run (landings aren’t asked about). Ctrl+Z, then its buttons in the turn box',
      'A space’s actions didn’t run (landings aren’t asked about). Ctrl+Z, then its buttons in the turn box',
      'Start’s and Coin’s actions didn’t run (landings aren’t asked about). Ctrl+Z, then their buttons in the turn box',
    ]);
  });
});
