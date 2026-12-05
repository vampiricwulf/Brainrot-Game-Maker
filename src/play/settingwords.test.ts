import { describe, expect, it } from 'vitest';
import { buzzStep, ruleStep, ruleTick, streamStep } from './settingwords';

describe('a mid-show settings change, as a 📜 Log step', () => {
  it('says what changed and what it is now, in plain words', () => {
    expect(ruleTick('Allow negative scores', true)).toBe('⚖ Allow negative scores: on');
    expect(ruleStep('Who picks next', 'In seat order')).toBe('⚖ Who picks next: In seat order');
    expect(streamStep('Be right back card text “Snack break”')).toBe('📺 Be right back card text “Snack break”');
    expect([buzzStep('phoneJoin', true), buzzStep('phoneJoin', undefined)]).toEqual([
      '📱 New players from their phone: on',
      '📱 New players from their phone: off',
    ]);
    // (phoneColorsOff set: they don't pick.)
    expect([buzzStep('phoneColorsOff', true), buzzStep('phoneColorsOff', undefined)]).toEqual([
      '📱 Players pick their color on their phone: off',
      '📱 Players pick their color on their phone: on',
    ]);
    expect([buzzStep('buzzArm', 'host'), buzzStep('buzzArm', undefined)]).toEqual([
      '📱 Open the buzzers: when I press U',
      '📱 Open the buzzers: when the clue opens',
    ]);
    expect([buzzStep('earlyBuzzLock', 1.5), buzzStep('earlyBuzzLock', undefined)]).toEqual(['📱 Early buzz wait: 1.5 s', '📱 Early buzz wait: 1 s']);
  });
});
